// Every source file over 1,000 lines is listed here with its line count, and
// a count may only go down: a PR that grows one of these files, or adds a new
// file over 1,000 lines, fails here. A PR that shrinks a file leaves its number
// alone: scripts/tighten-ratchets.mjs lowers the numbers (and drops files under
// 1,000 lines) at each release, so two such PRs never conflict here. The split program
// (server/host/README.md) moves server/index.ts into modules of under 1,500
// lines; nothing new may exceed HARD_CAP, and the files listed above the cap
// are the ones that program takes apart. Tests, fixtures, goldens and
// vendored code are not counted.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const ROOT = new URL("../../", import.meta.url);
const HARD_CAP = 2000;
const LISTED_FROM = 1000;

const LINES: Record<string, number> = {
  "electron/data-dir-lease.node-test.mjs": 846,// the data-folder lease's own tests: many platform cases (Windows probes in data-dir-lease-windows.node-test.mjs)
  "electron/home-window.node-test.mjs": 1013, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "electron/main.mjs": 2997, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "packages/phone-protocol/src/wire.ts": 1002,// The driver wire contract: one shared file keeps every request and reply shape together.
  "scripts/ci-scope.mjs": 1017,// Linear quoted-list parsing avoids ReDoS on a PR diff.
  "scripts/mcp-server.ts": 1295, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/boat.ts": 1198, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/browser/viewers/core.ts": 1005,// Held-away-viewer screencast frame pipeline: viewer policy, buffer accounting and the cast lifecycle share per-frame state.
  "server/cli.ts": 1042, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/config.ts": 1151, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/container-computer.ts": 1139, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/drivers/acp/core.ts": 1511, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/drivers/claude.ts": 1771, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/drivers/codex.ts": 1551, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/index.ts": 14306, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/meetings/meetbot.ts": 1047, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/request-auth.ts": 1001,// Request authentication chain: session, loopback and service-token scoping all resolve through one shared gate.
  "server/routine-requests.ts": 1427, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/routines.ts": 1511, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/skills.ts": 1312, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/store.ts": 2222, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "server/vps-computer.ts": 1220, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "src/components/ComputerPanel.tsx": 1763, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "src/components/CursorAvatar.tsx": 1037, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "src/components/LocalComputerSection.tsx": 1310, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "src/components/PhoneSetupFlow.tsx": 1082, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "src/components/RoutineCalendarPage.tsx": 1397, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "src/components/Sidebar.tsx": 1582, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
  "src/state/store.tsx": 3168, // baseline after the 0.1.221 upstream integration; split or tighten in a focused follow-up
};

function sourceFiles(): string[] {
  const out = execFileSync("git", ["ls-files", "server", "shared", "packages", "src", "scripts", "evals", "electron", "companion"], { cwd: ROOT, encoding: "utf8" });
  return out.split("\n").filter((file) => /\.(ts|tsx|mjs|cjs)$/.test(file))
    .filter((file) => !file.includes(".test.") && !file.includes("/testing/") && !file.includes("goldens") && !file.startsWith("electron/vendor/"));
}

const count = (file: string) => readFileSync(new URL(file, ROOT), "utf8").split("\n").length - 1;

describe("source files stay a readable size", () => {
  it("no listed file grows, and no new file over 1,000 lines goes unlisted", () => {
    const problems: string[] = [];
    const seen = new Set<string>();
    for (const file of sourceFiles()) {
      const lines = count(file);
      const pinned = LINES[file];
      if (pinned !== undefined) {
        seen.add(file);
        if (lines > pinned) problems.push(`${file} grew to ${lines} lines (listed at ${pinned}): move code out, do not add here`);
      } else if (lines > LISTED_FROM) {
        problems.push(lines > HARD_CAP
          ? `${file} is ${lines} lines, over the ${HARD_CAP}-line cap: split it`
          : `${file} is ${lines} lines: a new file over ${LISTED_FROM} lines needs a line here and a reason in the PR`);
      }
    }
    expect(problems, "See server/host/README.md").toEqual([]);
  });
});
