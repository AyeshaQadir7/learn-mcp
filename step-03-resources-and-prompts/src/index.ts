import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.ts";

// Created ONCE, when the Worker starts. The handler itself holds no request
// data: for each request it calls createServer() to get a fresh McpServer.
// It answers /mcp and returns 404 for every other path.
//
// onNotesChanged lets the create and delete tools say "the notes list changed" without
// importing the handler. It reaches clients that hold a subscriptions/listen stream open
// on this same running copy of the Worker; other clients see the change when they next ask.
const mcpHandler = createMcpHandler(
	() => createServer({ onNotesChanged: () => mcpHandler.notify.resourcesChanged() }),
	{ route: "/mcp" },
);

export default { fetch: mcpHandler } satisfies ExportedHandler;
