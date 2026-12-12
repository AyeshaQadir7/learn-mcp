# A bad tool and a good one

Both tools save a note. Only their design differs.

- **Good:** [`create_note`](src/tools/create-note.ts), which is live on the server
- **Bad:** [`process`](src/examples/bad-create-note.ts), a teaching example that is never registered in `server.ts`

## What the model sees

The model never sees the code. It chooses from the definition the server sends in `tools/list`. This is everything it gets for the bad tool:

```json
{
  "name": "process",
  "inputSchema": {
    "type": "object",
    "properties": { "data": {}, "type": { "type": "string" } },
    "required": ["data"]
  }
}
```

Imagine the user says: *"Save a note that Ali from Karachi Foods wants a price list on Friday."* Nothing above mentions notes, saving or customers.

## Side by side

| | Bad: `process` | Good: `create_note` | Why it matters |
| --- | --- | --- | --- |
| **Name** | Could mean anything | Says the action and the thing | Some clients search tools by the user's words. "Note" matches `create_note` and never matches `process` |
| **Description** | None | Says what it does, when to use it and what it won't do | The model knows when to pick it, and that it can't edit a note |
| **Input** | `data` can be anything | Title and body required, with length limits and an example | The model fills in named fields instead of guessing a shape |
| **Category** | Any text | One of four choices | The model picks from a list it can see |
| **Result** | `"ok"` | The saved note with its ID, plus a short summary | The model can go on to read or delete that note |
| **Annotations** | None | Not read-only, not destructive | Without them, the spec's defaults say the tool may be destructive |

## What happened when I ran both

| Call | `process` | `create_note` |
| --- | --- | --- |
| Category `"urgent!!"` | Saved it and replied `ok` | Refused: "category must be one of: call, meeting, follow-up, general" |
| No input at all | "data: Invalid input: expected nonoptional, received undefined" | "title is required and must be text, body is required and must be text" |

The bad tool also did damage. It saved a note with no title or body, and after that `list_notes` failed for **every** note, because it expected each one to have text. The model had been told `ok`, so it had no reason to think anything was wrong.

`list_notes` has since been fixed to skip broken records. The bad tool's note is still lost, though: it can't be listed, read or deleted.

## Why the good version should be called correctly more often

1. **It gets found.** Its name and description use the words people use.
2. **It gets filled in correctly.** The schema shows the exact fields, limits and choices.
3. **Mistakes get fixed.** A wrong call is refused with a message that says how to correct it. The bad tool accepts the mistake, so nobody finds out.

These reasons come from the definitions and the calls above. I haven't measured how often a real model picks each tool. Testing the live server in Claude and ChatGPT shows how well the good tools get picked.
