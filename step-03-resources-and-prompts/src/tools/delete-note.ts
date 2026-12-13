import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { NoteId } from "../notes-schema.ts";
import { deleteNote } from "../notes-store.ts";
import { notifyListChanged } from "../notify.ts";
import { storageError, toolError } from "../tool-errors.ts";

const DeleteNoteInput = z.object({ id: NoteId });

const DeleteNoteOutput = z.object({
	deleted: z.object({ id: z.string(), title: z.string() }).describe("The note that was removed."),
});

export function registerDeleteNote(server: McpServer, kv: KVNamespace, onNotesChanged?: () => void): void {
	server.registerTool(
		"delete_note",
		{
			title: "Delete a note",
			description:
				"Permanently delete one saved note by its ID. This cannot be undone. " +
				"Use this only when the user asks to delete or remove a specific note. " +
				"If you only have a topic or a customer name, call list_notes first and check the ID is the right note. " +
				"Returns the title of the note that was deleted.",
			inputSchema: DeleteNoteInput,
			outputSchema: DeleteNoteOutput,
			// destructiveHint: hosts use it to ask the user before this runs.
			// idempotentHint: deleting an already-deleted note changes nothing more.
			annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
		},
		async ({ id }) => {
			let note;
			try {
				note = await deleteNote(kv, id);
			} catch (error) {
				return storageError(
					"delete_note",
					error,
					`The notes storage had a problem, so the note "${id}" may not have been deleted. ` +
						"It is safe to try delete_note once more with the same ID. If it fails again, tell the user.",
				);
			}

			if (note === null) {
				// Apps sometimes repeat a call, so a second delete of the same note ends up here.
				return toolError(
					`No note has the ID "${id}", so nothing was deleted this time. It may already have been deleted. Call list_notes to see the notes that exist.`,
				);
			}

			notifyListChanged(onNotesChanged);

			return {
				content: [{ type: "text", text: `Deleted note ${note.id}: "${note.title}".` }],
				structuredContent: { deleted: { id: note.id, title: note.title } },
			};
		},
	);
}
