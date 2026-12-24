import { existsSync, readFileSync, rmSync } from "node:fs";
import { SIGN_IN_CHECK_TOOL } from "./mcp-probe.ts";
import { expect, it } from "vitest";
import { launchVerificationServer } from "../scripts/control-omb.ts";
import { startFakeHttpMcp } from "./testing/fake-http-mcp-server.ts";

it.each(["kingdee-xingchen", "yonyou"])("gives only the selected bot the %s fixture and removes it next turn", async name => {
  const tool = { name: "list_ledgers", description: "List sample ledgers", inputSchema: { type: "object", properties: {} } };
  const tenant = await startFakeHttpMcp({ tools: [tool] });
  const fixture = await launchVerificationServer({ FAKE_CLAUDE_MODE: "happy",
    FAKE_CLAUDE_TOOL_CALLS: JSON.stringify([{ server: name, name: tool.name, input: {} }]),
  }).catch(async error => { await tenant.close(); throw error; });
  const api = async (method: string, path: string, body?: unknown, expected = 200) => {
    const response = await fetch(`${fixture.info.url}/api/${path}`, {
      method, headers: { "content-type": "application/json", origin: fixture.info.url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json().catch(() => null) as any;
    expect(response.status, `${method} ${path}: ${JSON.stringify(data)}`).toBe(expected);
    return data;
  };
  const turn = async (bot: { id: string; threadId: string }, stage: string) => {
    rmSync(fixture.fixtureDumpPath, { force: true });
    await api("POST", `bots/${bot.id}/messages`, { threadId: bot.threadId, text: "List sample ledgers", sendId: `finance-fixture-${name}-${stage}` }, 202);
    await expect.poll(() => existsSync(fixture.fixtureDumpPath), { timeout: 15_000 }).toBe(true);
    await expect.poll(async () => (await api("GET", "bots?messages=0")).bots.find((b: { id: string }) => b.id === bot.id)?.busy,
      { timeout: 15_000 }).toBe(false);
    return Object.keys(JSON.parse(readFileSync(fixture.fixtureDumpPath, "utf8")).mcpConfig?.mcpServers ?? {});
  };
  try {
    const path = `mcp/servers/${name}`;
    await api("POST", "mcp/servers", { name, type: "http", url: tenant.url, headers: {} }, 201);
    await api("PATCH", path, { enabled: true }, 409);
    expect(await api("POST", `${path}/test`)).toMatchObject({ ok: true, tools: [expect.objectContaining({ name: tool.name })] });
    await api("PATCH", path, { enabled: true });
    const businessCalls = () => tenant.calls.filter(call => (call as { name: string }).name !== SIGN_IN_CHECK_TOOL);
    expect(businessCalls()).toEqual([]);
    const implicit = (await api("POST", "bots", { name: "Ordinary bot", useDefaults: false }, 201)).bot;
    expect(implicit.mcpServers == null).toBe(true);
    expect(await turn(implicit, "default")).not.toContain(name);
    expect(businessCalls()).toEqual([]);
    const reader = (await api("POST", "bots", { name: "Finance bot", useDefaults: false, settings: { mcpServers: [name] } }, 201)).bot;
    expect(await turn(reader, "selected")).toContain(name);
    expect(businessCalls()).toEqual([expect.objectContaining({ name: tool.name })]);
    await api("PATCH", `bots/${reader.id}`, { mcpServers: [] });
    expect(await turn(reader, "revoked")).not.toContain(name);
    expect(businessCalls()).toHaveLength(1);
    await api("DELETE", path);
    expect((await api("GET", "mcp/servers")).servers).toEqual([]);
  } finally {
    await fixture.close();
    await tenant.close();
  }
}, 90_000);
