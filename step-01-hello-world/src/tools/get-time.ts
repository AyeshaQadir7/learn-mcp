import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const GetTimeInput = z.object({
	timezone: z
		.string()
		.trim()
		.min(1)
		.max(64)
		.optional()
		.describe(
			"Optional IANA time zone name, for example \"Asia/Karachi\", \"Europe/London\" or \"America/New_York\". Defaults to \"UTC\".",
		),
});

const GetTimeOutput = z.object({
	timezone: z.string().describe("The IANA time zone used."),
	iso: z.string().describe("The current moment as an ISO 8601 UTC timestamp."),
	local: z.string().describe("The current date and time in that time zone, in readable form."),
});

/** True if the runtime knows this IANA time zone name. */
function isValidTimeZone(timeZone: string): boolean {
	try {
		new Intl.DateTimeFormat("en-US", { timeZone });
		return true;
	} catch {
		return false;
	}
}

export function registerGetTime(server: McpServer): void {
	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				"Get the current date and time, either in UTC or in a given IANA time zone. " +
				"Use this when the user asks what time or date it is, anywhere in the world. " +
				"For a city, pass its IANA zone (Lahore or Karachi: \"Asia/Karachi\"). " +
				"It only gives the time now: it does not convert past or future times.",
			inputSchema: GetTimeInput,
			outputSchema: GetTimeOutput,
			// readOnlyHint: the tool only reads the clock and changes nothing.
			annotations: { readOnlyHint: true, openWorldHint: false },
		},
		async ({ timezone }) => {
			const zone = timezone ?? "UTC";

			// A clear, recoverable error: the model can read it and retry with a valid zone.
			if (!isValidTimeZone(zone)) {
				return {
					isError: true,
					content: [
						{
							type: "text",
							text: `"${zone}" is not a valid IANA time zone. Try a name like "Asia/Karachi" or "Europe/London".`,
						},
					],
				};
			}

			const now = new Date();
			const local = new Intl.DateTimeFormat("en-GB", {
				timeZone: zone,
				dateStyle: "full",
				timeStyle: "long",
			}).format(now);
			const result = { timezone: zone, iso: now.toISOString(), local };

			return {
				content: [{ type: "text", text: `It is ${local} (${zone}).` }],
				structuredContent: result,
			};
		},
	);
}
