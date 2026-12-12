**Live MCP URL:** https://learn-mcp-step-02.ayesha-dev.workers.dev/mcp

# Step 02 notes: Designing good tools

## What I built

A remote MCP server on Cloudflare Workers that keeps account notes for a sales team. It has four tools:

- `list_notes`: lists saved notes, newest first, as short summaries. It returns up to 20 at a time, with a cursor for the next page.
- `get_note`: returns one whole note by its ID.
- `create_note`: saves a new note with a title, a body, a category and up to 5 tags.
- `delete_note`: permanently deletes one note by its ID.

## Setup

Copied from `step-01-hello-world/` and renamed to `learn-mcp-step-02` (Worker name, `package.json`, server name). `compatibilityDate` is 2026-12-12. The step 01 demo tools are gone: the notes tools in `src/tools/` replaced them.

To run it, from inside `step-02-tool-design/`:

```bash
npm install
npm run dev        # local Worker, with a simulated KV
npm test           # tests in the Workers runtime
npm run typecheck
```

## How it works

**Storage.** Notes are saved in a Workers KV namespace, `learn-mcp-step-02-notes`, which the code reaches through the `NOTES` binding in `cloudflare.config.ts`. I didn't keep them in a variable, because Cloudflare runs many copies of the Worker and can stop any of them, so notes in memory would go missing. KV can take up to a minute to show a new note in another location, which is fine for notes.

**Names and descriptions.** Each name says the action and the thing, such as `create_note`. Each description says what the tool does and when to use it. Most also say what the tool doesn't do, or which tool to call first. For example, `delete_note` tells the model to call `list_notes` if it doesn't have the ID.

**Input validation.** Every input has a Zod schema. Titles are one line of up to 120 characters, bodies are up to 5,000 characters, and the category must be `call`, `meeting`, `follow-up` or `general`. Bad input is refused before the tool's code runs. Notes read back from KV are checked too, so one broken record can't stop the others from loading.

**Structured output.** A successful call returns JSON that matches the tool's output schema, plus a short text summary.

**Annotations.** These tell the app what a tool does, but they don't block anything.

| Tool | `readOnlyHint` | `destructiveHint` |
| --- | --- | --- |
| `list_notes` | true | not set (it only reads) |
| `get_note` | true | not set (it only reads) |
| `create_note` | false | false |
| `delete_note` | false | true |

**Errors.** Tools return `isError: true` with a message that says what went wrong and what to do next. If a note isn't found, the message tells the model to call `list_notes`. If KV fails, the real error goes to the Worker's log and the model gets a plain message.

**Stateless server.** `src/index.ts` creates the MCP handler once, and the handler builds a new `McpServer` for every request. Nothing about a request or a user is kept in memory between calls.

## A bad tool to compare with

`src/examples/bad-create-note.ts` does the same job as `create_note`, badly on purpose. It isn't registered, so it isn't on the live server.

| | Bad: `process` | Good: `create_note` |
| --- | --- | --- |
| Name and description | Vague name, no description | Says what it does and when to use it |
| Input | `data` can be anything | Named fields with limits and fixed categories |
| Category `"urgent!!"` | Saved it and replied "ok" | Refused it and listed the valid categories |
| Result | "ok", with no ID | The saved note with its ID |

The full comparison is in [COMPARISON.md](COMPARISON.md).

## Testing

**Automated tests.** All 18 tests in `test/notes.test.ts` pass, and so does the typecheck. They cover the four tools, bad input, missing and broken notes, KV failures, paging, and 20 requests at the same time.

**Claude** ([claude.png](claude.png)). Claude picked `create_note` for a call and for a meeting, and `list_notes` when I asked what I had written down. When I asked it to remove the Lahore Traders note, it picked `delete_note`, but the call failed because no note had that ID any more. It then listed the notes and told me the note was already gone.

**ChatGPT** ([chatgpt.png](chatgpt.png)). ChatGPT saved both notes, listed them, and deleted the Lahore Traders note without touching the Karachi Foods ones.

Neither screenshot shows `get_note`. The automated tests and a direct call to the live server show that it works.

## Known gap

There is no sign-in yet, so everyone with the URL shares one notebook and can read, add or delete any note. Use made-up notes only. Sign-in and per-user notes come in step 4.

## Key things from this step

- The model chooses a tool from its name, description and schema. It never sees the code.
- A tight schema stops mistakes early. A loose one lets them through without anyone noticing.
- A good error message tells the model what to do next.
- Annotations are hints, not security.
- Anything that has to last between requests belongs in storage, not in memory.

## Practice answers

Practice: _(write your 15 answers on one line, for example `1 B, 2 D, ...`, before opening the answers in the README)_

## Reflection

1. **What I learned:**

   I learned that designing a tool is mostly about writing clearly for the model. It only sees the name, the description and the schema, so those decide whether it picks the right tool and fills it in properly. Comparing `create_note` with the bad version made this clear, because the bad one said "ok" even when the input was wrong.

2. **What was hard and how I got past it:**

   Error handling took more work than I expected. In Claude, a delete failed because the note was already gone, and the message didn't make that clear. One broken note could also stop the whole list from loading. I got past both by writing tests that showed each problem first, then fixing the code with Claude until they passed.

3. **What I will learn next on my own:**

   I want to learn how sign-in works on an MCP server, so that each person sees only their own notes. Right now anyone with the URL can read or delete everything, and I want to understand how to fix that properly.
