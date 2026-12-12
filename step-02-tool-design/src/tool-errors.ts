import type { CallToolResult } from "@modelcontextprotocol/server";

// Errors are written for the model: say what went wrong, then what to do next.
// They are RETURNED with isError: true, never thrown, so the model can read them and recover.

/** A failed tool call with a message the model can act on. */
export function toolError(message: string): CallToolResult {
	return { isError: true, content: [{ type: "text", text: message }] };
}

/**
 * Workers KV itself failed. The real error goes to the Worker's log for the developer.
 * The model gets a plain message instead, because raw errors can leak internal details
 * and don't say what to do next.
 */
export function storageError(tool: string, error: unknown, message: string): CallToolResult {
	console.error(`${tool}: notes storage failed:`, error);
	return toolError(message);
}
