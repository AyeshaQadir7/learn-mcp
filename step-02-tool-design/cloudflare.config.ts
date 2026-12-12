import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		// Each bootcamp step deploys as its own Worker, so earlier steps stay live.
		name: "learn-mcp-step-02",
		// The UTC date this step was created. A local date ahead of UTC (Karachi is +5) is rejected.
		// No nodejs_compat flag: Node.js compatibility is on by default from 2026-08-04.
		compatibilityDate: "2026-12-12",
		entrypoint,
		env: {
			// The notes live in Workers KV, which every copy of the Worker can read.
			// This is the real namespace, learn-mcp-step-02-notes, created with
			// `npx cf kv namespaces create --title learn-mcp-step-02-notes`.
			// The id is an identifier, not a secret. Local dev and tests use a simulated namespace.
			NOTES: bindings.kv({ id: "c743877a9a424a3e8d41570b53823683" }),
		},
	},
});
