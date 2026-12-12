import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

// The part of a tools/call reply that this test reads.
interface ToolCallReply {
	id: number;
	result: { isError?: boolean; structuredContent: { greeting: string } };
}

// Builds one MCP tools/call request, the way a client sends it to /mcp.
// Spec 2026-07-28: no initialize handshake, so each request carries its own
// protocol version and client info in _meta, plus matching headers.
function toolCall(id: number, name: string, args: Record<string, unknown>): Request {
	return new Request("https://example.com/mcp", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			accept: "application/json, text/event-stream",
			"mcp-protocol-version": "2026-07-28",
			"mcp-method": "tools/call",
			"mcp-name": name,
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id,
			method: "tools/call",
			params: {
				_meta: {
					"io.modelcontextprotocol/protocolVersion": "2026-07-28",
					"io.modelcontextprotocol/clientCapabilities": {},
					"io.modelcontextprotocol/clientInfo": { name: "vitest", version: "1" },
				},
				name,
				arguments: args,
			},
		}),
	});
}

it("keeps no state between requests: 20 concurrent greet calls each get their own name", async () => {
	const names = Array.from({ length: 20 }, (_, i) => `Person${i + 1}`);

	// Fire all 20 requests at the same time, without waiting for any of them.
	const responses = await Promise.all(
		names.map((name, i) => exports.default.fetch(toolCall(i + 1, "greet", { name }))),
	);
	const bodies = await Promise.all(responses.map((r) => r.json<ToolCallReply>()));

	bodies.forEach((body, i) => {
		expect(body.id).toBe(i + 1);
		expect(body.result.isError).toBeUndefined();
		// The reply must be exactly this request's own greeting, never another request's.
		expect(body.result.structuredContent.greeting).toBe(
			`Hello, ${names[i]}! Welcome to Stockroom's MCP server.`,
		);
	});
});

// A client that still speaks an older protocol version sends no _meta envelope,
// and the server answers it as a short event stream (text) instead of plain JSON.
function olderClientCall(id: number, name: string): Request {
	return new Request("https://example.com/mcp", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			accept: "application/json, text/event-stream",
			"mcp-protocol-version": "2025-06-18",
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id,
			method: "tools/call",
			params: { name: "greet", arguments: { name } },
		}),
	});
}

// This test fails if the McpServer is created once at module level. With a shared
// server, overlapping requests from older clients are refused with HTTP 500.
// (greet is too quick for the first test to catch that mistake on its own.)
it("serves 20 concurrent older-protocol greet calls, each with its own name", async () => {
	const names = Array.from({ length: 20 }, (_, i) => `Person${i + 1}`);

	const responses = await Promise.all(
		names.map((name, i) => exports.default.fetch(olderClientCall(i + 1, name))),
	);

	for (const [i, response] of responses.entries()) {
		expect(response.status, `request ${i + 1} should succeed`).toBe(200);
		const text = await response.text();
		expect(text).toContain(`Hello, ${names[i]}! Welcome to Stockroom's MCP server.`);
	}
});
