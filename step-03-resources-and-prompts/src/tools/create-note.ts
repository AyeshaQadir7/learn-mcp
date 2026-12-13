import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { NOTE_CATEGORIES, NoteFull } from "../notes-schema.ts";
import { createNote } from "../notes-store.ts";
import { notifyListChanged } from "../notify.ts";
import { storageError } from "../tool-errors.ts";

const CreateNoteInput = z.object({
	title: z
		.string("title is required and must be text")
		.trim()
		.min(1, "title must not be empty")
		.max(120, "title must be 120 characters or fewer")
		// list_notes shows one title per line, so a line break could fake an extra note.
		.regex(/^[^\r\n]*$/, "title must be one line")
		.describe("A short title, for example \"Karachi Foods: price list for Friday\"."),
	body: z
		.string("body is required and must be text")
		.trim()
		.min(1, "body must not be empty")
		.max(5000, "body must be 5000 characters or fewer; save a shorter summary")
		.describe("The note text: what happened, what was promised and by when."),
	category: z
		.enum(NOTE_CATEGORIES, `category must be one of: ${NOTE_CATEGORIES.join(", ")}`)
		.default("general")
		.describe("The kind of note: call, meeting, follow-up or general. Defaults to general."),
	tags: z
		.array(
			z
				.string()
				.trim()
				.toLowerCase()
				.min(1)
				.max(30)
				.regex(/^[a-z0-9-]+$/, "a tag may only use letters, digits and hyphens, for example \"karachi-foods\""),
		)
		.max(5, "at most 5 tags")
		.default([])
		.describe("Up to 5 short labels, such as a customer name in lower case with hyphens. Optional."),
});

export function registerCreateNote(server: McpServer, kv: KVNamespace, onNotesChanged?: () => void): void {
	server.registerTool(
		"create_note",
		{
			title: "Save a new note",
			description:
				"Save a new account note, for example about a call, a meeting or a follow-up with a customer. " +
				"Use this when the user asks to write down, save, add or remember something. " +
				"Returns the new note with its ID. " +
				"It always creates a new note and never edits an existing one; a note cannot be edited after it is saved.",
			inputSchema: CreateNoteInput,
			outputSchema: NoteFull,
			// Not read-only. Not destructive: it only adds. Not idempotent: calling twice saves two notes.
			annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
		},
		async (input) => {
			let note;
			try {
				note = await createNote(kv, input);
			} catch (error) {
				// The write may have gone through before the failure, so a blind retry could save it twice.
				return storageError(
					"create_note",
					error,
					"The notes storage had a problem, so the note may not have been saved. " +
						"Call list_notes to check whether it is there before you try create_note again. If it keeps failing, tell the user.",
				);
			}

			notifyListChanged(onNotesChanged);

			return {
				content: [{ type: "text", text: `Saved note ${note.id}: "${note.title}" [${note.category}].` }],
				structuredContent: note,
			};
		},
	);
}
