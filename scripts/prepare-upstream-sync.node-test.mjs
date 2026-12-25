import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";

const script = fileURLToPath(new URL("./prepare-upstream-sync.mjs", import.meta.url));

function command(executable, args, cwd, env = process.env) {
  const result = spawnSync(executable, args, { cwd, env, encoding: "utf8" });
  assert.equal(result.status, 0, `${executable} ${args.join(" ")} failed:\n${result.stderr}\n${result.stdout}`);
  return result.stdout.trim();
}

function git(cwd, ...args) {
  return command("git", args, cwd);
}

function commit(cwd, message) {
  git(cwd, "add", "--all");
  git(cwd, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "commit", "-m", message);
}

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), "kaipor-upstream-sync-"));
  const upstreamWork = path.join(root, "upstream-work");
  const upstreamBare = path.join(root, "upstream.git");
  const originBare = path.join(root, "origin.git");
  const ghBin = path.join(root, "bin");
  mkdirSync(upstreamWork);
  mkdirSync(ghBin);

  git(root, "init", "--initial-branch=main", upstreamWork);
  git(upstreamWork, "config", "user.name", "Fixture");
  git(upstreamWork, "config", "user.email", "fixture@example.test");
  writeFileSync(path.join(upstreamWork, "shared.txt"), "base\n");
  commit(upstreamWork, "upstream base");

  git(root, "init", "--bare", upstreamBare);
  git(upstreamWork, "remote", "add", "upstream-fixture", upstreamBare);
  git(upstreamWork, "push", "upstream-fixture", "main");

  git(root, "init", "--bare", originBare);
  git(upstreamWork, "remote", "add", "origin-fixture", originBare);
  git(upstreamWork, "push", "origin-fixture", "main:kaiporbot/develop");
  git(root, "--git-dir", originBare, "symbolic-ref", "HEAD", "refs/heads/kaiporbot/develop");

  const runner = path.join(root, "runner");
  git(root, "clone", originBare, runner);
  const ghPath = path.join(ghBin, "gh");
  writeFileSync(ghPath, "#!/bin/sh\nprintf '%s\\n' \"$*\" >> \"$GH_LOG\"\nif [ \"$1 $2\" = \"pr list\" ]; then printf '%s\\n' \"${GH_PR_LIST:-[]}\"; fi\n");
  chmodSync(ghPath, 0o755);

  return { root, upstreamWork, upstreamBare, originBare, runner, ghBin };
}

function runSync(state, name, prList = "[]") {
  const output = path.join(state.root, `${name}.output`);
  const log = path.join(state.root, `${name}.gh.log`);
  const summary = path.join(state.root, `${name}.summary.md`);
  const env = {
    ...process.env,
    PATH: `${state.ghBin}:${process.env.PATH}`,
    GITHUB_REPOSITORY: "fixture/kaiporbot",
    GITHUB_OUTPUT: output,
    GITHUB_STEP_SUMMARY: summary,
    GH_LOG: log,
    GH_PR_LIST: prList,
    SYNC_BASE_BRANCH: "kaiporbot/develop",
    SYNC_UPSTREAM_URL: state.upstreamBare,
    GH_TOKEN: "fixture-token",
  };
  const result = spawnSync(process.execPath, [script], { cwd: state.runner, env, encoding: "utf8" });
  return {
    ...result,
    output: existsSync(output) ? readFileSync(output, "utf8") : "",
    log: existsSync(log) ? readFileSync(log, "utf8") : "",
    summary: existsSync(summary) ? readFileSync(summary, "utf8") : "",
  };
}

test("does nothing when the upstream head is already in the downstream base", (t) => {
  const state = fixture();
  t.after(() => rmSync(state.root, { recursive: true, force: true }));

  const result = runSync(state, "no-change");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.output, /ci_needed=false/);
  assert.equal(result.log, "");
  const remoteRef = spawnSync("git", ["--git-dir", state.originBare, "show-ref", "--verify", "--quiet", "refs/heads/automation/upstream-sync-main"], { encoding: "utf8" });
  assert.notEqual(remoteRef.status, 0);
});

test("creates one review branch and draft PR for a new upstream commit", (t) => {
  const state = fixture();
  t.after(() => rmSync(state.root, { recursive: true, force: true }));

  writeFileSync(path.join(state.upstreamWork, "upstream.txt"), "new upstream behavior\n");
  commit(state.upstreamWork, "upstream feature");
  git(state.upstreamWork, "push", "upstream-fixture", "main");

  const result = runSync(state, "new-sync");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.output, /ci_needed=true/);
  assert.match(result.log, /pr create .*--draft/);
  assert.equal(git(state.root, "--git-dir", state.originBare, "show", "automation/upstream-sync-main:upstream.txt"), "new upstream behavior");
});

test("updates the existing PR branch without force-pushing", (t) => {
  const state = fixture();
  t.after(() => rmSync(state.root, { recursive: true, force: true }));

  writeFileSync(path.join(state.upstreamWork, "upstream.txt"), "first upstream change\n");
  commit(state.upstreamWork, "upstream feature one");
  git(state.upstreamWork, "push", "upstream-fixture", "main");
  const first = runSync(state, "first-sync");
  assert.equal(first.status, 0, first.stderr);

  writeFileSync(path.join(state.upstreamWork, "later.txt"), "second upstream change\n");
  commit(state.upstreamWork, "upstream feature two");
  git(state.upstreamWork, "push", "upstream-fixture", "main");
  const secondRunner = path.join(state.root, "runner-two");
  git(state.root, "clone", state.originBare, secondRunner);
  const originalRunner = state.runner;
  state.runner = secondRunner;
  const updated = runSync(state, "second-sync", '[{"number":12,"state":"OPEN","mergedAt":null,"isDraft":true}]');
  state.runner = originalRunner;

  assert.equal(updated.status, 0, updated.stderr);
  assert.match(updated.output, /ci_needed=true/);
  assert.match(updated.log, /pr list .*--head fixture:automation\/upstream-sync-main/);
  assert.match(updated.log, /api --method PATCH repos\/fixture\/kaiporbot\/pulls\/12/);
  assert.doesNotMatch(updated.log, /--force/);
  assert.equal(git(state.root, "--git-dir", state.originBare, "show", "automation/upstream-sync-main:later.txt"), "second upstream change");
});

test("does not rewrite or redispatch an unchanged open draft PR", (t) => {
  const state = fixture();
  t.after(() => rmSync(state.root, { recursive: true, force: true }));

  writeFileSync(path.join(state.upstreamWork, "upstream.txt"), "new upstream behavior\n");
  commit(state.upstreamWork, "upstream feature");
  git(state.upstreamWork, "push", "upstream-fixture", "main");
  assert.equal(runSync(state, "first-sync").status, 0);

  state.runner = path.join(state.root, "runner-two");
  git(state.root, "clone", state.originBare, state.runner);
  const unchanged = runSync(state, "unchanged-draft", '[{"number":12,"state":"OPEN","mergedAt":null,"isDraft":true}]');

  assert.equal(unchanged.status, 0, unchanged.stderr);
  assert.match(unchanged.output, /ci_needed=false/);
  assert.match(unchanged.stdout, /already contains the latest upstream commit/);
  assert.doesNotMatch(unchanged.log, /api --method PATCH|pr create|push/);
});

test("stops before changing an open PR that is no longer a draft", (t) => {
  const state = fixture();
  t.after(() => rmSync(state.root, { recursive: true, force: true }));

  writeFileSync(path.join(state.upstreamWork, "upstream.txt"), "new upstream behavior\n");
  commit(state.upstreamWork, "upstream feature");
  git(state.upstreamWork, "push", "upstream-fixture", "main");
  assert.equal(runSync(state, "first-sync").status, 0);

  state.runner = path.join(state.root, "runner-two");
  git(state.root, "clone", state.originBare, state.runner);
  const activeReview = runSync(state, "active-review", '[{"number":12,"state":"OPEN","mergedAt":null,"isDraft":false}]');

  assert.notEqual(activeReview.status, 0);
  assert.match(activeReview.stderr, /no longer a draft/);
  assert.doesNotMatch(activeReview.log, /api --method PATCH|pr create|push/);
});

test("stops on merge conflicts without pushing a branch or opening a PR", (t) => {
  const state = fixture();
  t.after(() => rmSync(state.root, { recursive: true, force: true }));

  const downstream = path.join(state.root, "downstream");
  git(state.root, "clone", state.originBare, downstream);
  git(downstream, "config", "user.name", "Fixture");
  git(downstream, "config", "user.email", "fixture@example.test");
  writeFileSync(path.join(downstream, "shared.txt"), "downstream version\n");
  commit(downstream, "downstream change");
  git(downstream, "push", "origin", "HEAD:kaiporbot/develop");

  writeFileSync(path.join(state.upstreamWork, "shared.txt"), "upstream version\n");
  commit(state.upstreamWork, "upstream conflict");
  git(state.upstreamWork, "push", "upstream-fixture", "main");

  const result = runSync(state, "conflict");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /shared\.txt/);
  assert.equal(result.log.includes("pr create"), false);
  assert.match(result.summary, /Upstream sync preparation failed/);
  assert.match(result.summary, /KaiporBot base: `[^`]+`/);
  assert.match(result.summary, /OpenMausBot upstream main: `[^`]+`/);
  assert.match(result.summary, /Required CI dispatch: not run because preparation failed/);
  assert.match(result.summary, /`shared\.txt`/);
  const remoteRef = spawnSync("git", ["--git-dir", state.originBare, "show-ref", "--verify", "--quiet", "refs/heads/automation/upstream-sync-main"], { encoding: "utf8" });
  assert.notEqual(remoteRef.status, 0);
});
