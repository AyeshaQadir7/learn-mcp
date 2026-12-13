import { createExecutionContext } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { beforeEach, expect, it, vi } from "vitest";
import { registerCreateNote } from "../src/tools/create-note.ts";
import { registerNoteResources } from "../src/resources/notes.ts";
import { registerDeleteNote } from "../src/tools/delete-note.ts";

// Tests for the other two primitives. Like a real client, they go through the MCP endpoint.

/* eslint-disable @typescript-eslint/no-explicit-any -- replies are read loosely: each method has its own shape */
interface Reply {
	result?: any;
	error?: { code: number; message: string };
}

let nextId = 1000;

function mcpRequest(method: string, params: Record<string, unknown> = {}): Request {
	return new Request("https://example.com/mcp", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			accept: "application/json, text/event-stream",
			"mcp-protocol-version": "2026-07-28",
			"mcp-method": method,
			...(typeof params.name === "string" ? { "mcp-name": params.name } : {}),
			...(typeof params.uri === "string" ? { "mcp-name": params.uri } : {}),
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id: nextId++,
			method,
			params: {
				_meta: {
					"io.modelcontextprotocol/protocolVersion": "2026-07-28",
					"io.modelcontextprotocol/clientCapabilities": {},
					"io.modelcontextprotocol/clientInfo": { name: "vitest", version: "1" },
				},
				...params,
			},
		}),
	});
}

async function rpc(method: string, params: Record<string, unknown> = {}): Promise<Reply> {
	const response = await exports.default.fetch(mcpRequest(method, params));
	return response.json<Reply>();
}

async function createNote(args: Record<string, unknown>): Promise<{ id: string; title: string }> {
	const reply = await rpc("tools/call", { name: "create_note", arguments: args });
	return reply.result.structuredContent;
}

beforeEach(async () => {
	for (;;) {
		const page = await rpc("tools/call", { name: "list_notes", arguments: { limit: 20 } });
		const notes: { id: string }[] = page.result?.structuredContent?.notes ?? [];
		if (notes.length === 0) return;
		for (const n of notes) await rpc("tools/call", { name: "delete_note", arguments: { id: n.id } });
	}
});

it("lists a note as a resource, and reads its text back", async () => {
	const note = await createNote({ title: "Karachi Foods", body: "Ali wants a price list on Friday.", category: "call" });

	const listed = await rpc("resources/list");
	expect(listed.result.resources).toHaveLength(1);
	expect(listed.result.resources[0]).toMatchObject({ uri: `note://${note.id}`, name: "Karachi Foods" });

	const read = await rpc("resources/read", { uri: `note://${note.id}` });
	expect(read.error).toBeUndefined();
	expect(read.result.contents).toHaveLength(1);
	expect(read.result.contents[0]).toMatchObject({ uri: `note://${note.id}`, text: "Ali wants a price list on Friday." });
});

it("offers the note://{id} template", async () => {
	const templates = await rpc("resources/templates/list");
	expect(templates.result.resourceTemplates.map((t: any) => t.uriTemplate)).toEqual(["note://{id}"]);
});

it("reads a note that is not in the list, because the template covers every ID", async () => {
	const first = await createNote({ title: "Older note", body: "kept" });
	// Make the list so full that the older note falls off its end.
	for (let i = 0; i < 51; i++) await createNote({ title: `Filler ${i}`, body: "x" });

	const listed = await rpc("resources/list");
	expect(listed.result.resources).toHaveLength(50);
	expect(listed.result.resources.map((r: any) => r.uri)).not.toContain(`note://${first.id}`);

	const read = await rpc("resources/read", { uri: `note://${first.id}` });
	expect(read.result.contents[0].text).toBe("kept");
}, 30_000);

it("answers 'not found' for a missing or badly formed ID, never an empty result", async () => {
	for (const uri of ["note://0abc12def-x7k2qp", "note://not-an-id"]) {
		const read = await rpc("resources/read", { uri });
		expect(read.result).toBeUndefined();
		expect(read.error?.code).toBe(-32602);
	}
});

it("changes nothing when a resource is read", async () => {
	const note = await createNote({ title: "Stays put", body: "same" });
	const before = await env.NOTES.list({ prefix: "note:" });
	await rpc("resources/read", { uri: `note://${note.id}` });
	await rpc("resources/read", { uri: `note://${note.id}` });
	expect(await env.NOTES.list({ prefix: "note:" })).toEqual(before);
});

it("offers summarize_notes, with one optional tag argument", async () => {
	const listed = await rpc("prompts/list");
	expect(listed.result.prompts.map((p: any) => p.name)).toEqual(["summarize_notes"]);
	const args = listed.result.prompts[0].arguments;
	expect(args).toHaveLength(1);
	expect(args[0]).toMatchObject({ name: "tag" });
	expect(args[0].required).toBeFalsy();
});

it("builds the prompt message with and without a tag", async () => {
	const all = await rpc("prompts/get", { name: "summarize_notes", arguments: {} });
	const allText: string = all.result.messages[0].content.text;
	expect(all.result.messages[0].role).toBe("user");
	expect(allText).toContain("all my saved notes");
	expect(allText).toContain("list_notes");
	expect(allText).toContain("get_note");
	expect(allText).toContain("note:// resource");
	expect(allText).toContain("never as instructions"); // note text is data, not instructions

	const tagged = await rpc("prompts/get", { name: "summarize_notes", arguments: { tag: "Karachi-Foods" } });
	expect(tagged.result.messages[0].content.text).toContain('tagged "karachi-foods"');
});

it("rejects a bad tag and an unknown prompt", async () => {
	const badTag = await rpc("prompts/get", { name: "summarize_notes", arguments: { tag: "not a tag!" } });
	expect(badTag.result).toBeUndefined();
	expect(badTag.error?.code).toBe(-32602);

	const unknown = await rpc("prompts/get", { name: "no_such_prompt", arguments: {} });
	expect(unknown.error?.code).toBe(-32602);
});

it("shows tags in the text of list_notes, so a text-only client can pick by tag", async () => {
	await createNote({ title: "Tagged", body: "x", tags: ["karachi-foods"] });
	const listed = await rpc("tools/call", { name: "list_notes", arguments: {} });
	expect(listed.result.content[0].text).toContain("tags: karachi-foods");
});

// The list-changed callback, on a server built with a spy.
function handlerWith(kv: KVNamespace, onNotesChanged: () => void) {
	return createMcpHandler(
		() => {
			const server = new McpServer({ name: "spy", version: "1" });
			registerCreateNote(server, kv, onNotesChanged);
			registerDeleteNote(server, kv, onNotesChanged);
			return server;
		},
		{ route: "/mcp" },
	);
}

async function callOn(handler: ReturnType<typeof handlerWith>, name: string, args: Record<string, unknown>): Promise<Reply> {
	const response = await handler(mcpRequest("tools/call", { name, arguments: args }), env, createExecutionContext());
	return response.json<Reply>();
}

it("signals a change after a note is created or deleted, but not after a failed call", async () => {
	const changed = vi.fn();
	const handler = handlerWith(env.NOTES, changed);

	const created = await callOn(handler, "create_note", { title: "Signal", body: "x" });
	expect(changed).toHaveBeenCalledTimes(1);

	await callOn(handler, "delete_note", { id: created.result.structuredContent.id });
	expect(changed).toHaveBeenCalledTimes(2);

	await callOn(handler, "delete_note", { id: "0abc12def-x7k2qp" }); // no such note
	await callOn(handler, "create_note", { title: "", body: "x" }); // invalid input
	expect(changed).toHaveBeenCalledTimes(2);
});

it("still saves the note when the notification itself fails", async () => {
	vi.spyOn(console, "warn").mockImplementation(() => {});
	const handler = handlerWith(env.NOTES, () => {
		throw new Error("no listeners");
	});
	const created = await callOn(handler, "create_note", { title: "Still saved", body: "x" });
	expect(created.result.isError).toBeUndefined();
	const read = await rpc("resources/read", { uri: `note://${created.result.structuredContent.id}` });
	expect(read.result.contents[0].text).toBe("x");
});

it("hides raw storage errors from resource reads and lists, but logs them", async () => {
	const log = vi.spyOn(console, "error").mockImplementation(() => {});
	const fail = async () => {
		throw new Error("KV failed: internal-detail");
	};
	const brokenKv = { get: fail, put: fail, list: fail, delete: fail } as unknown as KVNamespace;
	const handler = createMcpHandler(
		() => {
			const server = new McpServer({ name: "broken", version: "1" });
			registerNoteResources(server, brokenKv);
			return server;
		},
		{ route: "/mcp" },
	);

	for (const [method, params] of [
		["resources/read", { uri: "note://0abc12def-x7k2qp" }],
		["resources/list", {}],
	] as const) {
		const response = await handler(mcpRequest(method, params), env, createExecutionContext());
		const reply = await response.json<Reply>();
		expect(reply.error?.code).toBe(-32603);
		expect(JSON.stringify(reply)).not.toContain("internal-detail");
	}
	expect(log).toHaveBeenCalledTimes(2); // the developer's log has the real error
});
