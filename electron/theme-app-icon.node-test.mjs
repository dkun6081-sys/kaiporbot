import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import { installThemeAppIcon } from "./theme-app-icon.mjs";

test("updates the dock icon when the macOS appearance changes", () => {
  let onUpdated;
  let currentIcon;
  let dockIcon;
  const nativeTheme = {
    shouldUseDarkColors: true,
    on: (event, callback) => { assert.equal(event, "updated"); onUpdated = callback; },
  };
  const app = { isReady: () => true, dock: { setIcon: (icon) => { dockIcon = icon; } } };
  const current = installThemeAppIcon({ app, nativeTheme, platform: "darwin", dirname: "/app", appWindows: () => [], setIconPath: (icon) => { currentIcon = icon; } });
  assert.equal(current, path.join("/app", "resources", "kaiporbot-app-icon-macos-dark.png"));
  nativeTheme.shouldUseDarkColors = false;
  onUpdated();
  assert.equal(currentIcon, path.join("/app", "resources", "kaiporbot-app-icon-macos-light.png"));
  assert.equal(dockIcon, currentIcon);
});

test("updates open non-macOS windows after the app is ready", () => {
  let onUpdated;
  let currentIcon;
  const icons = [];
  const nativeTheme = {
    shouldUseDarkColors: false,
    on: (_event, callback) => { onUpdated = callback; },
  };
  const app = { isReady: () => true };
  installThemeAppIcon({ app, nativeTheme, platform: "win32", dirname: "/app", appWindows: () => [{ setIcon: (icon) => icons.push(icon) }], setIconPath: (icon) => { currentIcon = icon; } });
  nativeTheme.shouldUseDarkColors = true;
  onUpdated();
  assert.equal(currentIcon, path.join("/app", "resources", "kaiporbot-app-icon-dark.png"));
  assert.deepEqual(icons, [currentIcon]);
});
