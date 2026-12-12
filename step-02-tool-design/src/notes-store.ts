import type { z } from "zod";
import { NoteFull } from "./notes-schema.ts";

// All reading and writing of notes goes through Workers KV.
//
// Why not a variable (a Map) in the Worker's memory? Once the server is online,
// Cloudflare runs many copies of the Worker and may start or stop copies at any time.
// A note saved in one copy's memory is missing when another copy answers the next
// call, and it is lost for good when a copy stops. KV is shared by every copy.
//
// KV is eventually consistent: a write can take up to a minute to show in another
// location. That is fine for notes. Business data moves to Postgres in step 5.

/** The type comes from the schema, so the stored note and the tools' output can't drift apart. */
export type Note = z.infer<typeof NoteFull>;

export type NewNote = Omit<Note, "id" | "createdAt">;

const PREFIX = "note:";
const MAX_TIME = 36 ** 9;

/**
 * Makes an ID that sorts newest first. KV lists keys in alphabetical order, so the
 * timestamp is stored upside down (a later time gives a smaller text), which makes
 * list_notes return the newest notes first with no sorting.
 */
export function newNoteId(now: number = Date.now()): string {
	const upsideDown = (MAX_TIME - now).toString(36).padStart(9, "0");
	const random = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => (b % 36).toString(36)).join("");
	return `${upsideDown}-${random}`;
}

/**
 * Turns stored text back into a note. KV stores any text, so check it before trusting it.
 * A broken record counts as missing (and is logged), so it can't stop the good notes from loading.
 */
function parseNote(key: string, text: string | null): Note | null {
	if (text === null) return null;
	try {
		return NoteFull.parse(JSON.parse(text));
	} catch {
		console.warn(`Skipped ${key}: it is not a valid note.`);
		return null;
	}
}

async function readNote(kv: KVNamespace, key: string): Promise<Note | null> {
	return parseNote(key, await kv.get(key));
}

export async function createNote(kv: KVNamespace, input: NewNote): Promise<Note> {
	const now = Date.now();
	const note: Note = { id: newNoteId(now), ...input, createdAt: new Date(now).toISOString() };
	await kv.put(PREFIX + note.id, JSON.stringify(note));
	return note;
}

export async function getNote(kv: KVNamespace, id: string): Promise<Note | null> {
	return readNote(kv, PREFIX + id);
}

export interface NotePage {
	notes: Note[];
	nextCursor: string | null;
}

/** One page of notes, newest first. Pass the previous page's nextCursor to get the next page. */
export async function listNotes(kv: KVNamespace, limit: number, cursor?: string): Promise<NotePage> {
	const page = await kv.list({ prefix: PREFIX, limit, cursor });
	const found = await Promise.all(page.keys.map((key) => readNote(kv, key.name)));
	return {
		notes: found.filter((note): note is Note => note !== null),
		nextCursor: page.list_complete ? null : page.cursor,
	};
}

/** Deletes a note and returns it, or null if there was no such note. */
export async function deleteNote(kv: KVNamespace, id: string): Promise<Note | null> {
	const note = await getNote(kv, id);
	if (note === null) return null;
	await kv.delete(PREFIX + id);
	return note;
}
