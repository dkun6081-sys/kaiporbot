import { readFileSync } from "node:fs";

const REQUIRED_IDS = [
  "feishu",
  "douyin",
  "channels",
  "xiaohongshu",
  "gitee",
  "kingdee-xingchen",
  "yonyou",
];
const manifestPath = new URL("../connectors/kaiporbot-inventory.json", import.meta.url);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
if (manifest.schemaVersion !== 1 || manifest.candidateVersion !== "0.1.221" || !Array.isArray(manifest.connectors)) {
  throw new Error("KaiporBot connector inventory schema or candidate version is invalid.");
}
const byId = new Map();
for (const entry of manifest.connectors) {
  if (!entry || typeof entry.id !== "string" || byId.has(entry.id)) throw new Error(`Missing or duplicate connector id: ${entry?.id ?? "<unknown>"}`);
  byId.set(entry.id, entry);
  if (typeof entry.source !== "string" || typeof entry.marker !== "string" || !entry.marker) throw new Error(`Connector ${entry.id} has no implementation reference.`);
  const source = readFileSync(new URL(`../${entry.source}`, import.meta.url), "utf8");
  if (!source.includes(entry.marker)) throw new Error(`Connector ${entry.id} is absent from ${entry.source}.`);
}
const missing = REQUIRED_IDS.filter((id) => !byId.has(id));
if (missing.length) throw new Error(`Protected KaiporBot connectors are missing: ${missing.join(", ")}`);
console.log(`KaiporBot connector inventory OK: ${manifest.connectors.length} protected entries at ${manifest.candidateVersion}.`);
