import { appendFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const upstreamUrl = process.env.SYNC_UPSTREAM_URL ?? "https://github.com/milind-soni/OpenMausBot.git";
const upstreamBranch = "main";
const syncBranch = "automation/upstream-sync-main";
const repository = process.env.GITHUB_REPOSITORY;
const baseBranch = process.env.SYNC_BASE_BRANCH;

function run(command, args, { allowFailure = false } = {}) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.status !== 0 && !allowFailure) {
    const details = [result.stderr, result.stdout].filter(Boolean).join("\n").trim();
    throw new Error(`${command} ${args.join(" ")} failed${details ? `:\n${details}` : ""}`);
  }
  return result;
}

function git(args, options) {
  const result = run("git", args, options);
  return result.stdout.trim();
}

function isAncestor(ancestor, descendant) {
  const result = run("git", ["merge-base", "--is-ancestor", ancestor, descendant], { allowFailure: true });
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  throw new Error(`Could not verify commit ancestry: ${result.stderr.trim()}`);
}

function writeOutput(name, value) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

function gh(args) {
  return run("gh", args).stdout.trim();
}

function remoteBranchExists(ref) {
  const result = run("git", ["ls-remote", "--exit-code", "--heads", "origin", `refs/heads/${ref}`], { allowFailure: true });
  if (result.status === 0) return Boolean(result.stdout.trim());
  if (result.status === 2) return false;
  throw new Error(`Could not inspect the remote sync branch: ${result.stderr.trim()}`);
}

function merge(ref, message) {
  const result = run("git", ["merge", "--no-ff", "--no-edit", "--message", message, ref], { allowFailure: true });
  if (result.status === 0) return;
  const conflicts = git(["diff", "--name-only", "--diff-filter=U"], { allowFailure: true });
  throw new Error(`Merge stopped without resolving conflicts${conflicts ? ` in:\n${conflicts}` : "."}`);
}

function main() {
  if (!repository || !baseBranch) throw new Error("GitHub repository and default branch are required.");
  if (git(["status", "--porcelain"])) throw new Error("The checkout is not clean; refusing to include local changes.");

  const [owner] = repository.split("/");
  if (!owner) throw new Error("The GitHub repository owner is missing.");

  const remotes = git(["remote"]).split(/\s+/).filter(Boolean);
  if (!remotes.includes("upstream")) {
    git(["remote", "add", "upstream", upstreamUrl]);
  } else if (git(["remote", "get-url", "upstream"]) !== upstreamUrl) {
    throw new Error("The existing upstream remote does not match the configured OpenMausBot repository.");
  }

  git(["fetch", "--no-tags", "origin", `refs/heads/${baseBranch}:refs/remotes/origin/${baseBranch}`]);
  git(["fetch", "--no-tags", "upstream", `refs/heads/${upstreamBranch}:refs/remotes/upstream/${upstreamBranch}`]);

  const baseSha = git(["rev-parse", `refs/remotes/origin/${baseBranch}`]);
  const upstreamSha = git(["rev-parse", `refs/remotes/upstream/${upstreamBranch}`]);
  const mergeBase = git(["merge-base", baseSha, upstreamSha], { allowFailure: true });
  if (!mergeBase) throw new Error("KaiporBot and upstream have no proven common ancestor; refusing unrelated-history synchronization.");
  if (isAncestor(upstreamSha, baseSha)) {
    console.log(`No upstream changes: ${upstreamSha} is already contained in ${baseSha}.`);
    writeOutput("sync_branch", syncBranch);
    writeOutput("ci_needed", "false");
    return;
  }

  const prs = JSON.parse(gh([
    "pr", "list", "--repo", repository, "--head", `${owner}:${syncBranch}`, "--base", baseBranch,
    "--state", "all", "--limit", "100", "--json", "number,state,mergedAt,isDraft",
  ]) || "[]");
  const openPr = prs.find((pr) => pr.state === "OPEN");
  const closedUnmergedPr = prs.find((pr) => pr.state === "CLOSED" && !pr.mergedAt);
  if (closedUnmergedPr) throw new Error(`Sync PR #${closedUnmergedPr.number} was closed without merging; refusing to reopen or replace it automatically.`);
  if (openPr && !openPr.isDraft) throw new Error(`Sync PR #${openPr.number} is no longer a draft; refusing to update a PR under active review.`);

  const branchExists = remoteBranchExists(syncBranch);
  if (openPr && !branchExists) throw new Error(`Open sync PR #${openPr.number} has no remote branch; refusing to recreate it automatically.`);

  if (branchExists) {
    git(["fetch", "--no-tags", "origin", `refs/heads/${syncBranch}:refs/remotes/origin/${syncBranch}`]);
    git(["switch", "--create", syncBranch, "--track", `origin/${syncBranch}`]);
  } else {
    git(["switch", "--create", syncBranch, baseSha]);
  }

  git(["config", "user.name", "github-actions[bot]"]);
  git(["config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"]);

  const startHead = git(["rev-parse", "HEAD"]);
  if (!isAncestor(baseSha, startHead)) {
    if (isAncestor(startHead, baseSha)) {
      git(["merge", "--ff-only", baseSha]);
    } else {
      merge(baseSha, `chore(sync): update KaiporBot base to ${baseSha.slice(0, 12)}`);
    }
  }

  if (!isAncestor(upstreamSha, git(["rev-parse", "HEAD"]))) {
    merge(upstreamSha, `chore(upstream): sync OpenMausBot main ${upstreamSha.slice(0, 12)}`);
  }

  const headSha = git(["rev-parse", "HEAD"]);
  const changedPaths = git(["diff", "--name-only", `${baseSha}..${headSha}`]);
  if (!changedPaths) {
    console.log("The sync branch has no file changes relative to the current KaiporBot base.");
    writeOutput("sync_branch", syncBranch);
    writeOutput("ci_needed", "false");
    return;
  }

  const branchChanged = headSha !== startHead;
  if (branchChanged) git(["push", "--set-upstream", "origin", syncBranch]);
  if (openPr && !branchChanged) {
    console.log(`Draft sync PR #${openPr.number} already contains the latest upstream commit.`);
    writeOutput("sync_branch", syncBranch);
    writeOutput("ci_needed", "false");
    return;
  }

  const fileCount = changedPaths.split("\n").length;
  const diffSummary = git(["diff", "--stat", `${baseSha}..${headSha}`]).split("\n").at(-1)?.trim() || `${fileCount} files changed`;
  const title = `chore(upstream): review OpenMausBot sync ${upstreamSha.slice(0, 12)}`;
  const body = [
    "## Automated upstream synchronization — draft only",
    "",
    `- Upstream: \`milind-soni/OpenMausBot:main\` at \`${upstreamSha}\``,
    `- KaiporBot base: \`${baseSha}\``,
    `- Shared ancestor: \`${mergeBase}\``,
    `- Change summary: ${diffSummary}`,
    "",
    "This PR is prepared for review only. It is never merged automatically. A merge conflict stops preparation without pushing a partial branch.",
    "",
    "### Review before marking ready",
    "- [ ] Review dependency, security, licensing, workflow, updater, and data-path changes.",
    "- [ ] Confirm the KaiporBot desktop identity, icon, storage isolation, and update boundary remain intact.",
    "- [ ] Confirm the required `CI` check passes on this PR head.",
    "- [ ] Complete the maintainer review; do not treat this draft or CI as approval.",
  ].join("\n");

  if (openPr) {
    gh(["api", "--method", "PATCH", `repos/${repository}/pulls/${openPr.number}`, "-f", `title=${title}`, "-f", `body=${body}`]);
    console.log(`Updated existing draft sync PR #${openPr.number}.`);
  } else {
    gh(["pr", "create", "--repo", repository, "--draft", "--base", baseBranch, "--head", syncBranch, "--title", title, "--body", body]);
    console.log("Created the draft upstream sync PR.");
  }

  writeOutput("sync_branch", syncBranch);
  writeOutput("ci_needed", branchChanged || !openPr ? "true" : "false");
}

function writeFailureSummary(error) {
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  const baseRef = `refs/remotes/origin/${baseBranch}`;
  const upstreamRef = `refs/remotes/upstream/${upstreamBranch}`;
  const readRef = (ref) => {
    const result = run("git", ["rev-parse", "--verify", ref], { allowFailure: true });
    return result.status === 0 ? result.stdout.trim() : "unavailable";
  };
  const conflicts = run("git", ["diff", "--name-only", "--diff-filter=U"], { allowFailure: true }).stdout.trim();
  const details = error instanceof Error ? error.message : String(error);
  const lines = [
    "## Upstream sync preparation failed",
    "",
    `- KaiporBot base: \`${readRef(baseRef)}\``,
    `- OpenMausBot upstream main: \`${readRef(upstreamRef)}\``,
    "- Draft PR update: not completed",
    "- Required CI dispatch: not run because preparation failed",
    "",
    "### Failure",
    "",
    "```text",
    details,
    "```",
  ];
  if (conflicts) lines.push("", "### Unmerged paths", "", ...conflicts.split("\n").map((file) => `- \`${file}\``));
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
}

try {
  main();
} catch (error) {
  const details = error instanceof Error ? error.message : String(error);
  console.error(details);
  try {
    writeFailureSummary(error);
  } catch (summaryError) {
    console.error(`Could not write the GitHub Actions failure summary: ${summaryError instanceof Error ? summaryError.message : summaryError}`);
  }
  process.exitCode = 1;
}
