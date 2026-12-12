import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { newNoteId } from "../notes-store.ts";

// ⚠️ DELIBERATELY BAD. This is a teaching example: do not copy it, and do not register it in server.ts.
// It does the same job as src/tools/create-note.ts. COMPARISON.md explains what is wrong with it.

export function registerBadCreateNote(server: McpServer, kv: KVNamespace): void {
	server.registerTool(
		// Vague name: process what? It shares no word with "save a note about this call".
		"process",
		{
			// No title, no description, no outputSchema and no annotations.
			inputSchema: z.object({
				data: z.any(), // any: part of the bad design. The model has to guess what goes in here.
				type: z.string().optional(), // Free text: "call", "Call", "phone" and "urgent!!" are all accepted.
			}),
		},
		async ({ data, type }) => {
			// Saves whatever arrives, even null or {}, with no check that it looks like a note.
			await kv.put(`note:${newNoteId()}`, JSON.stringify({ data, type }));
			// No ID, so the model can't read or delete what it just saved.
			return { content: [{ type: "text", text: "ok" }] };
		},
	);
}
