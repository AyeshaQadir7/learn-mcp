# Step 00: Readiness Check Notes

## Tool versions

These versions are from running `node --version`, `npm --version`, `git --version` and
`npx wrangler --version` in a terminal on my own PC.

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | v26.14.0 | Meets the required minimum of **24.22.1**. |
| npm | 11.21.3 | |
| git | 2.56.1.windows.2 | |
| Wrangler | 4.173.0 | From `npx wrangler --version`. |

## The seven checks

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | Yes | Learned to review changes using the Changes tab, commit changes, create tags, and push commits to GitHub using GitHub Desktop. |
| 2. The terminal | Yes | Learned how to use environment variables and that variables set in a PowerShell session are not automatically available in a new session. |
| 3. Reading TypeScript | Yes | Learned how to validate data with Zod. A quantity of 2.5 fails because the schema requires a positive whole number. `await` waits for a promise to resolve. A 404 response returns `Stock service answered 404`. |
| 4. HTTP, JSON and APIs | Yes | Learned how HTTP requests and responses work. A successful GitHub API request returns HTTP 200, while a missing repository returns HTTP 404. |
| 5. SQL basics | No | Learned about tables, rows, JOIN, WHERE, GROUP BY and SUM. The example query returns Karachi Foods with a total of 500 because its two qualifying orders are 300 and 200. |
| 6. Keeping secrets safe | Yes | Learned to store local secrets in `.dev.vars`, keep that file out of Git using `.gitignore`, and configure production secrets using `wrangler secret put NEON_URL`. If a real key is exposed, rotate it and revoke the old key immediately. |
| 7. Working with Claude in a Claude project | Yes | Learned how Claude Projects, local repository access, GitHub context, permissions, threads and skills work. Claude can help inspect and modify files, but I must review changes and perform commits and pushes myself. |

## Reflection

1. **What I learned:**

   I learned the basic tools and concepts needed for this bootcamp, including Git, terminal commands, TypeScript, APIs, SQL and keeping secrets safe.

2. **What was hard and how I got past it:**

   Connecting my local repository to Claude was challenging. I worked through the folder access and project setup until Claude could access my actual repository.

3. **What I will learn next on my own:**

   I will continue improving my TypeScript, Git and command-line skills while learning how to build MCP servers and AI-powered applications.
