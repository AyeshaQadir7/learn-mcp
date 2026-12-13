/**
 * Tells clients the notes list changed. This is only a courtesy, so it must never make a
 * tool call fail: the note is already saved (or deleted) by the time this runs.
 */
export function notifyListChanged(onNotesChanged: (() => void) | undefined): void {
	try {
		onNotesChanged?.();
	} catch (error) {
		console.warn("Could not send the list-changed notification:", error);
	}
}
