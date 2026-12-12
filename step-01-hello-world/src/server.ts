import { McpServer } from "@modelcontextprotocol/server";
import { registerGetTime } from "./tools/get-time.ts";
import { registerGreet } from "./tools/greet.ts";

/**
 * Builds a brand-new MCP server. The handler in index.ts calls this once for
 * EVERY request, so no two requests (or users) ever share a server object.
 * Tools are registered here, inside the factory, never at module level.
 */
export function createServer(): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-01",
		version: "0.1.0",
	});

	registerGreet(server);
	registerGetTime(server);

	return server;
}
