import { existsSync, readFileSync, rmSync } from "node:fs";
import { expect, it } from "vitest";

import { launchVerificationServer } from "../scripts/control-omb.ts";
import { startFakeHttpMcp } from "./testing/fake-http-mcp-server.ts";

const PAT = "gitee-pat-fixture-never-leak";
const TOOL = { name: "list_user_repos", description: "List Gitee repositories", inputSchema: { type: "object", properties: {} } };

type Dump = {
  mcpConfig?: { mcpServers?: Record<string, { args?: string[]; env?: Record<string, string>; url?: string; headers?: Record<string, string> }> };
};

it("connects fake Gitee, scopes it per bot, revokes it, and keeps the PAT out of exposed data", async () => {
  const gitee = await startFakeHttpMcp({
    tools: [TOOL],
    requireHeader: { name: "authorization", value: `Bearer ${PAT}` },
    serverTitle: "Gitee MCP fixture",
  });
  const fixture = await launchVerificationServer({ FAKE_CLAUDE_MODE: "happy",
    FAKE_CLAUDE_TOOL_CALLS: JSON.stringify([{ server: "gitee", name: TOOL.name, input: {} }]),
  }).catch(async error => { await gitee.close(); throw error; });
  const api = async (method: string, path: string, body?: unknown, expected = 200) => {
    const response = await fetch(`${fixture.info.url}${path}`, {
      method,
      headers: { "content-type": "application/json", origin: fixture.info.url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json().catch(() => null) as any;
    expect(response.status, `${method} ${path}: ${JSON.stringify(data)}`).toBe(expected);
    return data;
  };
  const dump = (): Dump => JSON.parse(readFileSync(fixture.fixtureDumpPath, "utf8")) as Dump;
  const exposed = (value: unknown) => JSON.stringify(value);
  const sendAndReadDump = async (bot: { id: string; threadId: string }, text: string, sendId: string) => {
    rmSync(fixture.fixtureDumpPath, { force: true });
    await api("POST", `/api/bots/${bot.id}/messages`, { threadId: bot.threadId, text, sendId }, 202);
    await expect.poll(() => existsSync(fixture.fixtureDumpPath), { timeout: 15_000 }).toBe(true);
    await expect.poll(async () => (await api("GET", "/api/bots?messages=0")).bots.find((b: { id: string }) => b.id === bot.id)?.busy,
      { timeout: 15_000 }).toBe(false);
    return dump();
  };

  try {
    await api("POST", "/api/mcp/servers", {
      name: "gitee",
      type: "http",
      url: gitee.url, enabled: false,
      headers: { Authorization: `Bearer ${PAT}` },
    }, 201);


    const tested = await api("POST", "/api/mcp/servers/gitee/test");
    expect(tested).toMatchObject({ ok: true, tools: [expect.objectContaining({ name: TOOL.name })] });
    expect(gitee.toolsLists).toBeGreaterThan(0);
    expect(gitee.seenHeaders.some((headers) => headers.authorization === `Bearer ${PAT}`)).toBe(true);

    await api("PATCH", "/api/mcp/servers/gitee", { enabled: true });
    const listed = await api("GET", "/api/mcp/servers");
    expect(exposed(listed)).not.toContain(PAT);

    const authorized = (await api("POST", "/api/bots", { name: "Gitee authorized", useDefaults: false, settings: { mcpServers: ["gitee"] } }, 201)).bot;
    expect(authorized.mcpServers).toEqual(["gitee"]);
    const authorizedTurn = await sendAndReadDump(authorized, "List my Gitee repositories.", "gitee-app-authorized");
    expect(gitee.calls).toEqual([expect.objectContaining({ name: TOOL.name })]);
    expect(authorizedTurn.mcpConfig?.mcpServers).toHaveProperty("gitee");
    expect(exposed(authorizedTurn.mcpConfig?.mcpServers?.gitee?.args ?? [])).not.toContain(PAT);

    const unauthorized = (await api("POST", "/api/bots", { name: "Gitee unauthorized", useDefaults: false, settings: { mcpServers: [] } }, 201)).bot;
    expect(unauthorized.mcpServers).toEqual([]);
    const unauthorizedTurn = await sendAndReadDump(unauthorized, "List my Gitee repositories.", "gitee-app-unauthorized");
    expect(unauthorizedTurn.mcpConfig?.mcpServers).not.toHaveProperty("gitee");
    expect(exposed(unauthorizedTurn.mcpConfig?.mcpServers)).not.toContain(PAT);

    await api("PATCH", `/api/bots/${authorized.id}`, { mcpServers: [] });
    const revokedTurn = await sendAndReadDump(authorized, "List my Gitee repositories again.", "gitee-app-revoked");
    expect(revokedTurn.mcpConfig?.mcpServers).not.toHaveProperty("gitee");
    expect(exposed(revokedTurn.mcpConfig?.mcpServers)).not.toContain(PAT);
    expect(gitee.calls).toHaveLength(1);
    expect(readFileSync(fixture.info.logPath, "utf8")).not.toContain(PAT);
    expect(exposed(await api("GET", "/api/bots"))).not.toContain(PAT);
    await api("DELETE", "/api/mcp/servers/gitee");
    expect((await api("GET", "/api/mcp/servers")).servers).toEqual([]);
  } finally {
    await fixture.close();
    await gitee.close();
  }
}, 90_000);
