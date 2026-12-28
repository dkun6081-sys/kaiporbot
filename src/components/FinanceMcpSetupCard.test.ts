// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FINANCE_MCP_APPS } from "@/lib/finance-mcp-apps";

const fixture = vi.hoisted(() => ({
  bots: [] as Array<{ id: string; name: string; hidden: boolean; mcpServers: string[] | null; toolScope?: unknown }>,
  dispatch: vi.fn(),
  flushBotPatches: vi.fn(),
}));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => true }));
vi.mock("@/state/store-select", () => ({
  useStoreActions: () => ({ dispatch: fixture.dispatch, flushBotPatches: fixture.flushBotPatches }),
  useStoreSelector: (select: (state: { bots: typeof fixture.bots }) => unknown) => select({ bots: fixture.bots }),
}));

import { FinanceMcpSetupCard } from "./FinanceMcpSetupCard";

let host: HTMLDivElement;
let root: Root;
const server = { name: "kingdee-xingchen", type: "http" as const, url: "https://tenant.example/mcp", headerKeys: [], enabled: true };

async function mount(currentServer = server) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(createElement(FinanceMcpSetupCard, { app: FINANCE_MCP_APPS[0]!, server: currentServer, servers: [currentServer], onOpenMcp: vi.fn() })));
}

beforeEach(() => {
  fixture.bots = [{ id: "reader", name: "Reader", hidden: false, mcpServers: null }];
  fixture.dispatch.mockReset();
  fixture.flushBotPatches.mockImplementation(async (id: string) => fixture.bots.find(bot => bot.id === id));
  fixture.dispatch.mockImplementation((action: { type: string; botId?: string; patch?: { mcpServers: string[] | null } }) => {
    if (action.type === "updateBot" && action.botId) {
      fixture.bots = fixture.bots.map(bot => bot.id === action.botId ? { ...bot, ...action.patch } : bot);
    }
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("FinanceMcpSetupCard", () => {
  it("opens the MCP connection setup from the app card", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onOpenMcp = vi.fn();
    await act(async () => root.render(createElement(FinanceMcpSetupCard, { app: FINANCE_MCP_APPS[0]!, servers: [], onOpenMcp })));
    const button = [...host.querySelectorAll("button")].find(element => element.textContent?.includes("Add connection"));
    await act(async () => button?.click());
    expect(onOpenMcp).toHaveBeenCalledOnce();
  });

  it("keeps finance access off by default, persists a grant, and persists revocation", async () => {
    await mount();
    const grant = host.querySelector<HTMLButtonElement>('[role="switch"]')!;
    expect(grant.getAttribute("aria-checked")).toBe("false");

    await act(async () => grant.click());
    expect(fixture.dispatch).toHaveBeenLastCalledWith({ type: "updateBot", botId: "reader", patch: { mcpServers: [server.name] } });
    expect(fixture.flushBotPatches).toHaveBeenCalledWith("reader");
    expect(host.querySelector('[role="switch"]')?.getAttribute("aria-checked")).toBe("true");

    await act(async () => host.querySelector<HTMLButtonElement>('[role="switch"]')!.click());
    expect(fixture.dispatch).toHaveBeenLastCalledWith({ type: "updateBot", botId: "reader", patch: { mcpServers: [] } });
    expect(host.querySelector('[role="switch"]')?.getAttribute("aria-checked")).toBe("false");
  });

  it("does not offer a Bot grant until the MCP connection test has enabled the server", async () => {
    await mount({ ...server, enabled: false });
    const grant = host.querySelector<HTMLButtonElement>('[role="switch"]')!;
    expect(grant.getAttribute("aria-checked")).toBe("false");
    expect(grant.disabled).toBe(true);
    expect(fixture.dispatch).not.toHaveBeenCalled();
  });
});
