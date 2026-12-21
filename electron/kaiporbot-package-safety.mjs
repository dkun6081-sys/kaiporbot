function scalar(config, key) {
  const match = config.match(new RegExp(`^${key}:\\s*([^\\s#]+)\\s*$`, "m"));
  return match?.[1]?.replace(/^['"]|['"]$/g, "") ?? null;
}

function indentedBlock(config, key) {
  return config.match(new RegExp(`^${key}:\\s*\\n((?:^[ \\t].*(?:\\n|$))*)`, "m"))?.[1] ?? null;
}

export function findInheritedOpenMausBotPackageSettings(config) {
  const problems = [];
  const appId = scalar(config, "appId");
  const productName = config.match(/^productName:\s*(.*?)\s*$/m)?.[1]?.replace(/^['"]|['"]$/g, "") ?? null;

  if (!appId) problems.push("appId is missing or cannot be read");
  else if (appId !== "com.kaiporbot.app") problems.push("appId must be com.kaiporbot.app");

  if (!productName) problems.push("productName is missing or cannot be read");
  else if (productName !== "Kaipor Bot") problems.push("productName must be Kaipor Bot");

  const protocols = indentedBlock(config, "protocols");
  if (!protocols?.toLowerCase().includes("kaiporbot")) problems.push("protocol registration must use kaiporbot");
  if (protocols?.toLowerCase().includes("openmausbot")) problems.push("protocol registration still uses OpenMausBot branding");

  const publish = indentedBlock(config, "publish");
  if (!publish?.includes("owner: dkun6081-sys") || !publish.includes("repo: kaiporbot")) problems.push("update metadata must point to dkun6081-sys/kaiporbot");
  if (!publish?.match(/^\s+publishAutoUpdate:\s*false\s*$/m)) problems.push("auto-update feed must remain disabled until Kaipor Bot releases are ready");

  return problems;
}
