import { expect, it } from "vitest";
import { GITEE_HEADER, GITEE_URL, giteeTools } from "../shared/gitee.ts";
import { customMcpServers, type AppConfig } from "./config.ts";
import { RemoteMcpClient } from "./mcp-http.ts";
import { listMcpServers } from "./mcp-registry.ts";

const source = { type: "http" as const, url: GITEE_URL, enabled: true, headers: { Authorization: "Bearer fixture" } };

it("requires an explicit repository grant at the real URL, not a server name", () => {
  const cfg = { mcpServers: { work: source, gitee: { ...source, url: "https://example.org/mcp" } } } as unknown as AppConfig;
  expect(Object.keys(customMcpServers(cfg, undefined, "a"))).toEqual(["gitee"]);
  expect(customMcpServers(cfg, [], "b")).toEqual({});
  expect(customMcpServers(cfg, ["work"], "a").work).toMatchObject({ headers: { [GITEE_HEADER]: expect.stringContaining("list_user_repos") } });
  expect(listMcpServers(cfg.mcpServers)[0]).toMatchObject({ giteeWrite: false });
  expect(giteeTools({ "X-MCP-Disabled-Tools": "list_user_repos" })).not.toContain("list_user_repos");
  expect(giteeTools({ [GITEE_HEADER]: "create_issue,merge_pull,new_tool" })).toEqual(["create_issue"]);
});

it.each([true, false])("filters both discovery and execution before network (write: %s)", async write => {
  const sent: string[] = [];
  const headers = write ? { ...source.headers, [GITEE_HEADER]: "list_user_repos,create_issue" } : source.headers;
  const client = new RemoteMcpClient({ ...source, headers }, { fetch: async (_, init) => {
    const frame = JSON.parse(String(init?.body));
    expect(new Headers(init?.headers).get(GITEE_HEADER)).toContain("list_user_repos");
    sent.push(frame.params.name ?? frame.method);
    const result = frame.method === "tools/list" ? { tools: ["create_issue", "list_user_repos", "new_tool"].map(name => ({ name })) } : { content: [{ type: "text", text: "repo-1" }] };
    return Response.json({ jsonrpc: "2.0", id: frame.id, result });
  } });
  const signal = AbortSignal.timeout(2000);
  expect(await client.request("tools/list", {}, signal)).toEqual({ tools: [...(write ? [{ name: "create_issue" }] : []), { name: "list_user_repos" }] });
  const call = (name: string) => client.request("tools/call", { name, arguments: {} }, signal);
  await expect(call("list_user_repos")).resolves.toMatchObject({ content: [{ text: "repo-1" }] });
  await expect(call("new_tool")).rejects.toThrow("not enabled");
  if (write) await call("create_issue"); else await expect(call("create_issue")).rejects.toThrow("not enabled");
  expect(sent).toEqual(["tools/list", "list_user_repos", ...(write ? ["create_issue"] : [])]);
  await client.close();
});

it.each([true, false])("checks repository access but never returns repository data (refusal: %s)", async refused => {
  const { probeMcpServer } = await import("./mcp-probe.ts");
  const calls: string[] = [];
  const probe = await probeMcpServer(source, 2000, undefined, { tryReadOnlyTool: true, via: {
    url: "https://fixture.invalid/mcp", fetch: async (_, init) => {
      const frame = JSON.parse(String(init?.body));
      if (!frame.id) return new Response(null, { status: 202 });
      calls.push(frame.params?.name ?? frame.method);
      const result = frame.method === "initialize" ? { protocolVersion: "2025-06-18", capabilities: {} }
        : frame.method === "tools/list" ? { tools: [{ name: "list_user_repos" }, { name: "merge_pull" }] }
        : { isError: refused, content: [{ type: "text", text: "private-repo-fixture" }] };
      return Response.json({ jsonrpc: "2.0", id: frame.id, result });
    },
  } });
  expect(calls).toEqual(["initialize", "tools/list", "list_user_repos"]);
  expect(probe.ok).toBe(!refused);
  expect(JSON.stringify(probe)).not.toMatch(/private-repo-fixture|merge_pull|Bearer fixture/);
});
