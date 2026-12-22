import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { resolveDesktopDataDir, resolveDesktopLogsDir } from "./desktop-data-dir.mjs";

test("uses an isolated KaiporBot directory by default", () => {
  assert.equal(resolveDesktopDataDir({ home: "/Users/example" }), path.join("/Users/example", ".kaiporbot"));
});

test("preserves the explicit OMB_DATA_DIR override", () => {
  assert.equal(resolveDesktopDataDir({ home: "/Users/example", env: { OMB_DATA_DIR: "/data/kaipor" } }), path.resolve("/data/kaipor"));
});

test("resolves a relative OMB_DATA_DIR to an absolute path", () => {
  assert.equal(resolveDesktopDataDir({ home: "/Users/example", env: { OMB_DATA_DIR: "kaipor-data" } }), path.resolve("kaipor-data"));
});

test("treats an empty OMB_DATA_DIR as unset", () => {
  assert.equal(resolveDesktopDataDir({ home: "/Users/example", env: { OMB_DATA_DIR: "" } }), path.join("/Users/example", ".kaiporbot"));
});

test("keeps desktop logs under the selected app data directory", () => {
  assert.equal(resolveDesktopLogsDir("/tmp/kaiporbot/data"), path.join("/tmp/kaiporbot/data", "logs"));
});

test("the entry selects the isolated profile before the first compile-cache lookup or main import", () => {
  const boot = readFileSync(new URL("./boot.mjs", import.meta.url), "utf8");
  const profile = boot.indexOf('app.setPath("userData", resolveDesktopDataDir(');
  const logs = boot.indexOf('app.setPath("logs", resolveDesktopLogsDir(');
  const cache = boot.indexOf("mainCompileCacheDir({");
  assert.ok(profile >= 0 && profile < logs && logs < cache && cache < boot.indexOf('await import("./main.mjs")'));
});

test("an isolated profile never takes over the installed application's links", () => {
  const main = readFileSync(new URL("./main.mjs", import.meta.url), "utf8");
  assert.match(main, /if \(app\.isPackaged && !process\.env\.OMB_DATA_DIR\) app\.setAsDefaultProtocolClient\("kaiporbot"\)/);
});
