import path from "node:path";

const iconPath = (dirname, platform, dark) => path.join(dirname, `resources/kaiporbot-app-icon-${platform === "darwin" ? "macos-" : ""}${dark ? "dark" : "light"}.png`);

export function installThemeAppIcon({ app, nativeTheme, platform, dirname, appWindows, setIconPath }) {
  nativeTheme.on("updated", () => {
    const icon = iconPath(dirname, platform, nativeTheme.shouldUseDarkColors);
    setIconPath(icon);
    if (!app.isReady()) return;
    if (platform === "darwin") app.dock.setIcon(icon);
    else for (const window of appWindows()) window.setIcon(icon);
  });
  return iconPath(dirname, platform, nativeTheme.shouldUseDarkColors);
}
