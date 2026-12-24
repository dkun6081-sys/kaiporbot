import { giteeHeaders, isGitee } from "../shared/gitee.ts";
import type { McpServerSpec, RemoteMcpSpec } from "./contracts.ts";
import { isRemoteMcpServer } from "./mcp-registry.ts";

export function giteeMcpConfig(name: string, server: McpServerSpec, only?: readonly string[]): RemoteMcpSpec | null | undefined {
  if (!isRemoteMcpServer(server) || !isGitee(server)) return undefined;
  if (!only?.includes(name)) return null;
  return { type: server.type, url: server.url, headers: giteeHeaders(server.headers) };
}
