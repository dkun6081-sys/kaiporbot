import path from "node:path";

export function resolveDesktopDataDir({ env = {}, home }) {
  return env.OMB_DATA_DIR ? path.resolve(env.OMB_DATA_DIR) : path.join(home, ".kaiporbot");
}

export function resolveDesktopLogsDir(userDataDir) {
  return path.join(userDataDir, "logs");
}
