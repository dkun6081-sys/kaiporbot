# App-market connector onboarding and verification

Use this checklist whenever an integration is added to the Apps catalog, whether it uses a connected-app service, a hosted MCP server or a first-party adapter.

## App definition

- Give it a stable, unique ID, official service label, exact HTTPS MCP URL, useful search terms and a real category.
- State how authentication works. Keep API keys in the established credential header path, never in the URL, logs, bot prompts or listing response.
- Link to the official key or account page only when it is the right place to create credentials.
- Add concise localized descriptions and a notice covering what the service can do, who controls its approvals, and any meaningful account or data effects.
- Use a vendored brand mark only when its source and redistribution terms are recorded. Otherwise use a neutral icon. Never fetch a logo from a user's browser at runtime as a substitute for a reviewed asset.

## Connection architecture

- Record which connection system the app uses. Connected-app services, hosted MCP servers and first-party adapters can have different authorization mechanics, but the catalog must present the same clear account state, bot permission and next action.
- Map the user-facing app to the real permission field (`connectorScopes`/tool grants or the bot’s `mcpServers` list). Do not route one integration through another system just because their cards share a page.

## Connection and health

- A new service is stored disabled until authentication and `tools/list` succeed.
- Show connecting, checking, ready, failed and disconnected states. A saved server configuration alone is not a successful connection.
- A failure explains the safe cause and offers the established retry, replace-credential or disconnect path.
- Disconnect removes the credential and leaves no enabled server behind. Reconnect rechecks the tool list.

## Bot access

- Show account/service connection separately from a particular bot's authorization.
- Bot access is explicit: adding an account must not silently expand every bot's tools.
- Creating a bot with the service selected must carry that selection in the create request and persist it server-side. Verify both the returned bot and its first turn's MCP configuration.
- Verify a bot without access never receives the service tools, and removing access removes them from its next turn.
- Keep normal tool approval behavior in force; do not present service authentication as approval for every action.

## Regression evidence

Use an isolated fixture and a fake MCP server. Do not verify writes against a person's live app or credentials.

- Connect with a fake credential and prove `tools/list` is called with the expected auth header.
- Prove credentials are absent from listings, user-facing status, bot context, launch arguments and logs.
- Cover connection failure, service disabled, bot allowed, bot not allowed, bot creation, revocation and reconnect.
- Include a real UI test for the catalog and the bot Access control, then run focused connector tests, typecheck and lint.
- If packaging is part of the change, verify the isolated candidate's app identity and startup separately from UI and service behavior.

## Gitee implementation notes

Gitee uses a hosted MCP server, so its global connection is separate from the per-bot MCP server list. Its mark is vendored from Simple Icons 16.31.0 and the metadata points to Gitee’s official brand page. The entry has no per-icon license field; see `src/assets/gitee/README.md` for the verified source and release caveat. The Gitee name and mark remain Gitee’s; use them only to identify the connector.

### Gitee desktop checks

1. Use `pnpm vitest run server/gitee-app.e2e.test.ts server/gitee-policy.test.ts src/components/McpServersPanel.hosted.test.ts src/components/bot-settings/AccessSection.test.ts src/lib/create-configured-bot.test.ts src/lib/mcp-servers.test.ts` in an isolated checkout. The first fixture uses a local service and a scripted engine, not a Gitee account. The second simulates replies at the exact official address and tests the request filter.
2. Check the official [Gitee implementation](https://gitee.com/oschina/mcp-gitee) against `shared/gitee.ts` before expanding its reviewed tools. The normal connection defaults to read only. Optional connection-wide writes cover issue and pull request creation and editing and comments, not merging, review, forking, repo creation or releases. The token, app policy, bot tool selection and normal approvals can narrow that list. Existing wildcard bot selections do not receive Gitee; explicitly select the connection. Review named grants before reconnecting a different account.
3. In a disposable profile, verify the Gitee mark on both themes, search for 码云, open the developer category and confirm the card. In a draft, connect and verify the original name and access list survive. Test with a dedicated read-only account only after confirming credential storage. The connection test requests `list_user_repos` and discards the response body. Never paste a token in the report. Use a separate bot with no grant, then grant and revoke using the card. Verify first and next turn access as well as failure paths. Record the app version, architecture and outcome without private repository names.
4. Roll back by closing the local candidate and returning to the previous build. An earlier version may treat a missing server list as all services; disable Gitee before downgrading an active environment. Never remove unrelated connections.

### Secure storage gate for Gitee

The key card must not collect a new PAT unless the sign-in store reports a working encrypted backing. Exercise locked and plain modes, encrypted restart/read-back, replacement and removal with synthetic data (`server/host/mcp-config.test.ts`). Previously configured headers are not migrated by this change. Check real desktop secure storage separately. Rejected probes must not count as connected and must allow retry without exposing the raw response. The per-bot view must agree with the first-turn selection even when the server list is absent (`server/routes/mcp-servers.test.ts`).
