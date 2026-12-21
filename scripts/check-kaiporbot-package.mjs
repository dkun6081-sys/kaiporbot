import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { findInheritedOpenMausBotPackageSettings } from "../electron/kaiporbot-package-safety.mjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const config = readFileSync(resolve(root, "electron-builder.yml"), "utf8");
const platform = process.argv[2] ?? "mac";
const problems = findInheritedOpenMausBotPackageSettings(config);

if (platform !== "mac") {
  problems.unshift("only macOS packaging is enabled for Phase 2 local validation");
}

if (problems.length > 0) {
  console.error("Kaipor Bot packaging is blocked until its identity and update policy are valid:");
  for (const problem of problems) console.error(`- ${problem}`);
  process.exitCode = 1;
} else {
  console.log("KaiporBot package identity and update target are isolated from OpenMausBot.");
}
