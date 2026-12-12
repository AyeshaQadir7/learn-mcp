import { defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		// Each bootcamp step deploys as its own Worker, so earlier steps stay live.
		name: "learn-mcp-step-01",
		// The UTC date this step was created. A local date ahead of UTC (Karachi is +5) is rejected.
		// No nodejs_compat flag: Node.js compatibility is on by default from 2026-08-04.
		compatibilityDate: "2026-12-11",
		entrypoint,
	},
});
