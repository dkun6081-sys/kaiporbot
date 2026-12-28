import { describe, expect, it } from "vitest";
import { FINANCE_MCP_APPS, financeMcpAppOf, financeMcpSearchText } from "./finance-mcp-apps";

describe("finance MCP app directory", () => {
  it("uses stable distinct ids and official setup guides without hard-coding tenant MCP URLs", () => {
    expect(FINANCE_MCP_APPS.map(app => app.id)).toEqual(["kingdee-xingchen", "yonyou"]);
    expect(FINANCE_MCP_APPS.map(app => app.setupUrl)).toEqual([
      "https://open.jdy.com/",
      "https://developer.yonyou.com/",
    ]);
    expect(FINANCE_MCP_APPS.every(app => !app.setupUrl.endsWith("/mcp"))).toBe(true);
  });

  it.each([
    ["kingdee-xingchen", { name: "kingdee-xingchen", type: "http", url: "https://tenant.example/mcp" }],
    ["kingdee-xingchen", { name: "星辰财务", type: "http", url: "https://tenant.example/mcp" }],
    ["yonyou", { name: "yonyou-bip", type: "http", url: "https://tenant.example/mcp" }],
    ["yonyou", { name: "用友财务", type: "http", url: "https://tenant.example/mcp" }],
    ["yonyou", { name: "U8 finance", type: "http", url: "https://tenant.example/mcp" }],
  ] as const)("recognizes an imported %s MCP config", (id, server) => {
    expect(financeMcpAppOf(server)?.id).toBe(id);
  });

  it("does not label unrelated MCP servers as financial integrations", () => {
    expect(financeMcpAppOf({ name: "notes", url: "https://example.com/mcp" })).toBeUndefined();
  });

  it("includes localized service, accounting and product terms in catalog search", () => {
    for (const app of FINANCE_MCP_APPS) expect(financeMcpSearchText(app)).toContain(app.label);
    expect(financeMcpSearchText(FINANCE_MCP_APPS[1]!)).toContain("YonBIP");
    expect(financeMcpSearchText(FINANCE_MCP_APPS[0]!)).toContain("会计");
  });

  it("does not mislabel Chanjet T+ as Yonyou YonBIP", () => {
    expect(financeMcpAppOf({ name: "TPlusAPI", url: "https://tenant.example/mcp" })).toBeUndefined();
    expect(financeMcpAppOf({ name: "chanjet-tplus", url: "https://tenant.example/mcp" })).toBeUndefined();
  });
});
