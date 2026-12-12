# Step 01 notes: Hello World MCP server

**Live MCP URL:** https://learn-mcp-step-01.ayesha-dev.workers.dev/mcp

A minimal remote MCP server on Cloudflare Workers with two tools:

- `greet`: takes a required `name` and returns a friendly greeting.
- `get_time`: takes an optional IANA `timezone` (default `UTC`) and returns the current time.

## How it works

- `src/index.ts` creates Cloudflare's stateless `createMcpHandler` **once**, when the Worker starts. It serves `/mcp` and answers 404 on every other path.
- `src/server.ts` is the factory. The handler calls it on **every request**, so each request gets a brand-new `McpServer`, and nothing about a request is kept between calls.
- `src/tools/greet.ts` and `src/tools/get-time.ts` define the tools, each with a Zod schema for its input and output.
- `cloudflare.config.ts` names the Worker `learn-mcp-step-01` and sets `compatibilityDate` to the UTC date the step was created.

## Run it locally

Run all commands from inside `step-01-hello-world/`.

```bash
npm install
npm run dev        # starts the Worker, usually at http://localhost:5173
```

The MCP endpoint is then `http://localhost:5173/mcp`. To try the tools, open the MCP Inspector against it:

```bash
npx @modelcontextprotocol/inspector --server-url http://localhost:5173/mcp --transport http
```

In the Inspector, set **Protocol Era** to `modern`, connect, open **Tools**, pick a tool and click **Execute Tool**. Use `localhost`, not `127.0.0.1`.

## Test it

```bash
npm test             # Vitest in the Workers runtime
npm run typecheck    # cf workers types && tsc
```

`test/stateless.test.ts` sends 20 concurrent `greet` calls with different names and checks that each reply has its own name. It runs twice: once as a current-protocol client and once as an older-protocol client. The second run is the one that fails if the `McpServer` is ever created once at module level instead of inside the factory.

## Deploy it

```bash
npx cf auth login    # approve the sign-in in your browser
npm run deploy       # cf deploy
```

The first deploy needs a workers.dev subdomain on your Cloudflare account (a one-time choice in the dashboard). To redeploy after a change, run `npm run deploy` again: the URL stays the same. `npx cf auth logout` removes the saved sign-in from this computer.

There is no sign-in on the server yet, so anyone with the URL can call these two tools. Neither holds private data.

## Connect it from a client

- **Claude:** Customize → Connectors → + Add → Add custom connector, paste the URL, choose **No sign-in**, then turn it on in the chat from the **+** menu.
- **ChatGPT:** chatgpt.com/plugins → + → Add custom MCP server, paste the URL, choose **No authentication**, create and install it, then `@`-mention it in a chat.

Test prompt: `Use the greet tool to say hello to Ayesha.` The reply should read "Hello, Ayesha! Welcome to Stockroom's MCP server."

Screenshots of the model calling `greet`: `claude.png` and `chatgpt.png` in this folder.


## Reflection

1. **What I learned:**

   I learned how to build and deploy a remote MCP server using TypeScript and Cloudflare Workers. I also learned how MCP tools work, how to expose them through a Streamable HTTP endpoint, and how to connect the server to AI clients like Claude and ChatGPT.

2. **What was hard and how I got past it:**

   Understanding the MCP server setup. I worked through it by reading the documentation, following the implementation step by step.
   
3. **What I will learn next on my own:**

   I want to explore how to build more advanced MCP servers, create tools that interact with external APIs and databases, and learn how to add authentication and handle real-world use cases.