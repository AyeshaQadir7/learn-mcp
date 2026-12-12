import { McpServer } from "@modelcontextprotocol/server";
import { env } from "cloudflare:workers";
import { registerCreateNote } from "./tools/create-note.ts";
import { registerDeleteNote } from "./tools/delete-note.ts";
import { registerGetNote } from "./tools/get-note.ts";
import { registerListNotes } from "./tools/list-notes.ts";

/**
 * Builds a brand-new MCP server. The handler in index.ts calls this once for
 * EVERY request, so no two requests (or users) ever share a server object.
 * Tools are registered here, inside the factory, never at module level.
 *
 * The notes are not kept here. They are in the NOTES Workers KV namespace, which
 * every copy of the Worker can read.
 */
export function createServer(): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-02",
		version: "0.2.0",
	});

	registerListNotes(server, env.NOTES);
	registerGetNote(server, env.NOTES);
	registerCreateNote(server, env.NOTES);
	registerDeleteNote(server, env.NOTES);

	return server;
}
