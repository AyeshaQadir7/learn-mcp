import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.ts";

// Created ONCE, when the Worker starts. The handler itself holds no request
// data: for each request it calls createServer() to get a fresh McpServer.
// It answers /mcp and returns 404 for every other path.
const mcpHandler = createMcpHandler(createServer, { route: "/mcp" });

export default { fetch: mcpHandler } satisfies ExportedHandler;
