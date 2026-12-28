/** Reviewed against https://gitee.com/oschina/mcp-gitee on 2026-12-24. Unknown tools stay out. */
export const GITEE_URL = "https://api.gitee.com/mcp";
export const GITEE_HEADER = "X-MCP-Enabled-Tools";
export const GITEE_READ = ["list_user_repos", "get_file_content", "list_releases", "search_open_source_repositories",
  "search_files_by_content", "compare_branches_tags", "list_repo_pulls", "get_pull_detail", "get_diff_files",
  "list_comments", "get_repo_issue_detail", "list_repo_issues", "get_user_info", "search_users"];
export const GITEE_WRITE = ["create_issue", "update_issue", "create_comment", "create_pull", "update_pull"];

export function isGitee(server: { type?: string; url?: string }): boolean {
  if (server.type !== "http" || !server.url) return false;
  try {
    const url = new URL(server.url);
    return url.href === GITEE_URL || url.href === `${GITEE_URL}/`;
  } catch { return false; }
}

export function giteeTools(headers: Record<string, string>): string[] {
  const lists = (key: string) => Object.entries(headers).filter(([name]) => name.toLowerCase() === key.toLowerCase())
    .map(([, value]) => new Set(value.split(",").map((s) => s.trim())));
  const allow = lists(GITEE_HEADER), deny = lists("X-MCP-Disabled-Tools");
  const known = allow.length ? [...GITEE_READ, ...GITEE_WRITE] : GITEE_READ;
  return known.filter(name => allow.every(list => list.has(name)) && !deny.some(list => list.has(name)));
}

export function giteeHeaders(headers: Record<string, string>): Record<string, string> {
  const result = Object.fromEntries(Object.entries(headers).filter(([name]) => name.toLowerCase() !== GITEE_HEADER.toLowerCase()));
  return { ...result, [GITEE_HEADER]: giteeTools(headers).join(",") || "kaipor_no_tools" };
}
