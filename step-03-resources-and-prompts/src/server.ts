import { McpServer } from "@modelcontextprotocol/server";
import { env } from "cloudflare:workers";
import { registerSummarizeNotes } from "./prompts/summarize-notes.ts";
import { registerNoteResources } from "./resources/notes.ts";
import { registerCreateNote } from "./tools/create-note.ts";
import { registerDeleteNote } from "./tools/delete-note.ts";
import { registerGetNote } from "./tools/get-note.ts";
import { registerListNotes } from "./tools/list-notes.ts";

export interface ServerOptions {
	/** Called after a note is created or deleted, so clients can be told the list changed. */
	onNotesChanged?: () => void;
}

/**
 * Builds a brand-new MCP server. The handler in index.ts calls this once for
 * EVERY request, so no two requests (or users) ever share a server object.
 * Tools are registered here, inside the factory, never at module level.
 *
 * Tools, resources and prompts are the three MCP primitives: the model calls tools,
 * the app or user attaches resources, and the user picks prompts.
 *
 * The notes are not kept here. They are in the NOTES Workers KV namespace, which
 * every copy of the Worker can read.
 */
export function createServer({ onNotesChanged }: ServerOptions = {}): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-03",
		version: "0.3.0",
	});

	registerListNotes(server, env.NOTES);
	registerGetNote(server, env.NOTES);
	registerCreateNote(server, env.NOTES, onNotesChanged);
	registerDeleteNote(server, env.NOTES, onNotesChanged);

	// The same notes, offered two more ways: as resources the app can attach, and as one prompt.
	registerNoteResources(server, env.NOTES);
	registerSummarizeNotes(server);

	return server;
}
