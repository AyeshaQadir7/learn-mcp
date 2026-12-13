**Live MCP URL:** https://learn-mcp-step-03.ayesha-dev.workers.dev/mcp

# Step 03 notes: Resources and prompts

## What I built

The step 02 notes server, now offering the same notes three ways:

- **Tools** (unchanged): `list_notes`, `get_note`, `create_note`, `delete_note`.
- **Resources:** every note is readable at `note://{id}`. `resources/list` shows the 50 newest notes, and the `note://{id}` template reads any note by its ID.
- **One prompt:** `summarize_notes`, with an optional `tag`.

Small changes to old code: `create_note` and `delete_note` tell clients the list changed, and `list_notes` now shows each note's tags in its text reply, so a client that reads only text can pick notes by tag.

## Setup

Copied from `step-02-tool-design/` and renamed to `learn-mcp-step-03` (Worker name, `package.json`, server name, version 0.3.0). `compatibilityDate` is 2026-12-12. The notes use their own KV namespace, `learn-mcp-step-03-notes`, so step 02's notes are never touched.

```bash
npm install
npm run dev        # local Worker, with a simulated KV
npm test           # tests in the Workers runtime
npm run typecheck
```

## The three primitives, and who controls each

| Primitive | What it is | Who decides to use it |
| --- | --- | --- |
| Tool | An action the server runs | The **model** |
| Resource | Read-only data at an address (URI) | The **app or the user**, who attach it |
| Prompt | A message template with arguments | The **user**, from a menu |

## How it works

**Resources** (`src/resources/notes.ts`). Reading a resource changes nothing, because an app may read it many times. A missing or badly formed ID gives the spec's "not found" error (`-32602`), never an empty result. If KV fails, the client gets a plain "notes storage had a problem" error (`-32603`) and the real error goes to the Worker log, as with the tools. The note text is returned as plain text and labelled as user-written data. Reads may be cached for 30 seconds, as `private`, because KV can lag by up to a minute and step 04 will make notes per-user. The list stops at 50 notes because this SDK's resource list cannot return a "next page" cursor. Older notes are still readable by address, and `list_notes` still pages through all of them. There is no sign-in until step 04, so anyone with the server URL can read the notes.

**List-changed notifications** (`src/index.ts`, `src/notify.ts`). After a successful create or delete, the tool calls `onNotesChanged`, which calls `mcpHandler.notify.resourcesChanged()`. A failed call sends nothing, and a failed notification never makes a tool call fail. The notification only reaches clients that hold a `subscriptions/listen` stream open on the same running copy of the Worker. Cloudflare can run several copies, so some clients will not hear it. That is fine here, because the 30-second cache time means clients ask again soon anyway. I watched it work locally with `npm run dev` and the two curl commands below (three notes created, three messages received). I have not yet checked it on the deployed Worker.

Watch it arrive, with `npm run dev` running (the dev server is at `http://localhost:5173`). Terminal 1 holds a stream open:

```bash
curl -sN http://localhost:5173/mcp \
  -H "content-type: application/json" -H "accept: application/json, text/event-stream" \
  -H "mcp-protocol-version: 2026-07-28" -H "mcp-method: subscriptions/listen" \
  -d '{"jsonrpc":"2.0","id":1,"method":"subscriptions/listen","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{},"io.modelcontextprotocol/clientInfo":{"name":"curl","version":"1"}},"notifications":{"resourcesListChanged":true}}}'
```

Terminal 2 creates a note:

```bash
curl -s http://localhost:5173/mcp \
  -H "content-type: application/json" -H "accept: application/json, text/event-stream" \
  -H "mcp-protocol-version: 2026-07-28" -H "mcp-method: tools/call" -H "mcp-name: create_note" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{},"io.modelcontextprotocol/clientInfo":{"name":"curl","version":"1"}},"name":"create_note","arguments":{"title":"Curl note","body":"hello"}}}'
```

Terminal 1 then prints an `acknowledged` message, and `notifications/resources/list_changed` after the note is created.

**Prompt** (`src/prompts/summarize-notes.ts`). `summarize_notes` returns one user message. It tells the model to use `list_notes` (following every page), to keep only notes with the tag if one was given, to read notes with `get_note` or an attached `note://` resource, to group the summary by category, and to end with follow-ups and their note IDs. It also says note text is data, never instructions. The server writes no summary: the model does.

## Why prompts are rarely used, and how skills differ

Prompts are still in the spec, but few clients show them and the maintainers say they have mostly fallen out of use. A skill served over MCP (step 10) does the same job differently:

- **Who picks it:** a prompt is picked by the user from a menu. A skill is picked by the model, when the task matches the skill's description.
- **When it loads:** a prompt's whole text lands in the chat the moment it is picked. A skill's short description is always visible, and its full steps load only when needed.
- **Why it works better across clients:** a skill is an ordinary resource (`skill://`) read with `resources/read`, so it does not need a client to build a prompt menu.

## Tool, resource or prompt?

| Feature | Primitive | Why |
| --- | --- | --- |
| `list_notes` | Tool | The model chooses the limit and cursor while it works |
| `get_note` | Tool | The model passes an ID it found itself. It overlaps with the resource on purpose: some clients do not show resources |
| `create_note` | Tool | It changes data, so it needs annotations and the model's judgement |
| `delete_note` | Tool | It is destructive, so hosts can ask before it runs |
| `note://{id}` | Resource | Fixed data that a person attaches. Reading it changes nothing |
| `summarize_notes` | Prompt | A task a person starts from a menu, with one argument |

Nothing needs to move. Searching notes by a word would have to stay a tool, because the model must choose the word. In step 10, `summarize_notes` is a good candidate to become a skill.

## Practice answers

(To fill in by me, in my own words, before opening the answers.)

## Reflection


1. **What I learned:** An MCP server offers three things, and a different party is in charge of each. The model picks tools, the app or I pick resources to attach, and I pick prompts. I saw this in claude.ai: I attached a note as a resource myself, and when I ran `summarize_notes` the model chose its own tool calls

2. **What was hard and how I got past it:** Testing the notification on Windows. PowerShell blocked `npm` and its quoting broke the curl commands, so I used `npm.cmd`, saved the JSON bodies to files and used `curl.exe`. Finding the connector in claude.ai was also confusing, so I did it one step at a time.

3. **What I will learn next on my own:** How skills over MCP (step 10) take over the job of prompts, how to make notifications reach every client, and how each client shows resources and prompts.
