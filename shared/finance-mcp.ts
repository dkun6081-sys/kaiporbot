/** Finance systems get an explicit per-Bot grant. A null mcpServers list must not expose accounting data by default. */
export type FinanceMcpAppId = "kingdee-xingchen" | "yonyou";

export function financeMcpAppId(name: string, url = ""): FinanceMcpAppId | undefined {
  const value = `${name} ${url.split(/[?#]/, 1)[0]}`.toLowerCase();
  if (/kingdee|xingchen|星辰|金蝶|[./]jdy\.com(?:[/:]|$)/.test(value)) return "kingdee-xingchen";
  if (/yonyou|yonbip|yonsuite|用友|(?:^|[^a-z0-9])u[89](?:$|[^a-z0-9])/.test(value)) return "yonyou";
  return undefined;
}

export function isFinanceMcpServer(server: { name: string; url?: string }): boolean {
  return financeMcpAppId(server.name, server.url) !== undefined;
}

export function financeAccess(name: string, server: object, only?: readonly string[] | null): boolean {
  return only?.includes(name) ?? !financeMcpAppId(name, "url" in server && typeof server.url === "string" ? server.url : "");
}
