# Kingdee and Yonyou connections

Kaipor Bot uses the standard remote MCP setup flow for these finance systems. It does not treat an ordinary vendor OpenAPI URL as an MCP server and does not ship a vendor tenant endpoint or credential.

## Supported catalog entries

- **Kingdee AI Xingchen** links to the [Kingdee small-business developer portal](https://open.jdy.com/). Kingdee product APIs are available there; an official MCP endpoint for AI Xingchen has not been verified. A Kingdee tenant or an authorized provider must supply an MCP endpoint/configuration.
- **Yonyou** links to the [Yonyou developer center](https://developer.yonyou.com/). The owner chooses their product version (for example YonBIP, YonSuite, U8, or U9); OpenAPI access is product/tenant-specific. An MCP endpoint or an authorized MCP adapter is required by Kaipor Bot.

The Chanjet T+ connector is a separate product and is not labeled as Yonyou YonBIP. For example, the ChanWork T+ connector guide is at <https://cclaw.cjtmsp.com/docs/integrations/tplus>; it describes that service's own setup and data scope, not a Kaipor Bot built-in vendor endpoint.

## Connection and access flow

1. In **Apps**, search for Kingdee or Yonyou and choose **Add connection**.
2. Paste the tenant-specific MCP URL or MCP configuration from the vendor or a provider the owner authorized. The normal MCP editor stores credentials in the existing secret store and never returns saved secret values in listings.
3. Kaipor Bot checks the server's MCP tools before enabling it. An unsuccessful check stays an error and does not display as connected.
4. Open **Manage connection** and explicitly grant the enabled server to each Bot that needs access. Finance MCP servers are excluded from Bots whose server list still uses the default ambient-access policy.
5. Revoking the grant removes the service from that Bot's next turn. Vendor-side roles remain a separate limit; use read-only vendor permissions for initial validation.

## Acceptance checks

- Search shows the correct distinct products and official developer links.
- Add opens the existing editor with a product-specific suggested name and guidance.
- A fake MCP endpoint completes `tools/list`; an unresponsive or malformed endpoint is not reported as connected.
- A finance server is not mounted on a Bot by default. Explicit grant persists, and revoke removes it.
- Fake credentials do not appear in UI/server listings, logs, or other Bots' configuration.
- The complete data workflow is verified only after the owner supplies a tenant-authorized endpoint and the relevant product/account scope; this repository change cannot validate private accounting data without that access.

## Local candidate limits

- The catalog cards accept one remote MCP service each. Keep tenant credentials out of the URL. Use a clean HTTPS URL (loopback is for local fixtures), a protected Bearer token or a supported Vault reference. An inline OAuth client secret, a URL containing a query, or a raw custom key header is not supported. A pasted Bearer token requires the encrypted sign-in store; when it is locked, do not enter a real token.
- Detection of existing services is based on names and addresses. A vendor-neutral custom service with an unrelated alias cannot be identified as accounting software by that heuristic. Use the product card and review the exact service name before giving access.
- Vendor permissions are not inferred from the tool list. Use a read-only tenant role and validate the exact account and period against an independently exported report before relying on any figures. No periodic import is enabled.
- The supplied K and Y illustrations are original catalog identifiers, not official vendor marks.
