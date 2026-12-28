import { readFileSync } from "node:fs";

const manifestPath = new URL("../connectors/kaiporbot-inventory.json", import.meta.url);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
if (manifest.schemaVersion !== 1 || manifest.candidateVersion !== "0.1.223" || !Array.isArray(manifest.connectors) || !Array.isArray(manifest.registries)) {
  throw new Error("KaiporBot connector inventory schema or candidate version is invalid.");
}
const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const matches = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);
const hostedIds = matches(source("src/lib/hosted-mcp-apps.ts"), /\bid:\s*"([^"]+)"/g);
const financeIds = matches(source("src/lib/finance-mcp-apps.ts"), /\bid:\s*"([^"]+)"/g);
const nativeIds = matches(source("src/components/PluginsPanel.tsx"), /data-native-card="([^"]+)"/g);
const expectedIds = new Set([...hostedIds, ...financeIds, ...nativeIds, "telegram"]);
const byId = new Map();
for (const entry of manifest.connectors) {
  if (!entry || typeof entry.id !== "string" || byId.has(entry.id)) throw new Error(`Missing or duplicate connector id: ${entry?.id ?? "<unknown>"}`);
  byId.set(entry.id, entry);
  for (const field of ["name", "kind", "authMethod", "permissions", "access", "status", "source", "marker", "evidence"]) {
    if (typeof entry[field] !== "string" || !entry[field]) throw new Error(`Connector ${entry.id} has no ${field}.`);
  }
  if (entry.status !== "included_candidate") throw new Error(`Connector ${entry.id} is not marked included_candidate.`);
  if (!source(entry.source).includes(entry.marker)) throw new Error(`Connector ${entry.id} is absent from ${entry.source}.`);
}
const missing = [...expectedIds].filter((id) => !byId.has(id));
const stale = [...byId.keys()].filter((id) => !expectedIds.has(id));
if (manifest.sourceBaseline?.version !== "0.1.218" || manifest.sourceBaseline?.packageVersion !== "0.1.218"
  || manifest.sourceBaseline?.commit !== "1ce53a3d762b085f0de5bf14168a1119036e88fb") {
  throw new Error("Connector inventory does not name the verified 0.1.218 product baseline.");
}
const baselineIds = manifest.sourceBaseline?.connectorIds;
if (!Array.isArray(baselineIds) || new Set(baselineIds).size !== baselineIds.length) {
  throw new Error("Connector inventory must list unique IDs from the 0.1.218 baseline.");
}
const baselineMissing = baselineIds.filter((id) => !byId.has(id));
const supplemental = manifest.supplementalLocalSources;
const candidateAdditions = manifest.candidateAdditions;
if (!Array.isArray(supplemental) || supplemental.length !== 1
  || supplemental[0]?.ref !== "feature/finance-app-onboarding"
  || supplemental[0]?.commit !== "73c2516d2a29f5314aa5d9825cde43b6cee53de6"
  || !Array.isArray(supplemental[0]?.connectorIds)) {
  throw new Error("Connector inventory does not list the verified supplemental local source.");
}
const supplementalIds = supplemental[0].connectorIds;
if (JSON.stringify([...supplementalIds].sort()) !== JSON.stringify(["gitee", "kingdee-xingchen", "yonyou"])) {
  throw new Error("The supplemental local connector IDs differ from the reviewed source.");
}
if (!Array.isArray(candidateAdditions) || JSON.stringify([...candidateAdditions].sort()) !== JSON.stringify([...supplementalIds].sort())) {
  throw new Error("Candidate additions must equal the supplemental local connector IDs.");
}
const expectedBaselineUnion = new Set([...baselineIds, ...supplementalIds]);
const unaccounted = [...expectedIds].filter((id) => !expectedBaselineUnion.has(id));
const unexpected = [...expectedBaselineUnion].filter((id) => !expectedIds.has(id));
if (missing.length || stale.length || baselineMissing.length || unaccounted.length || unexpected.length) {
  throw new Error(`Connector inventory mismatch. Missing: ${missing.join(", ") || "none"}; stale: ${stale.join(", ") || "none"}; baseline missing: ${baselineMissing.join(", ") || "none"}; unaccounted source IDs: ${unaccounted.join(", ") || "none"}; source IDs absent from app registrations: ${unexpected.join(", ") || "none"}.`);
}

const expectedRegistries = new Map([
  ["composio-toolkit-catalog", ["src/lib/app-catalog-cache.ts", 'api("/api/connectors/catalog")']],
  ["custom-mcp-server-registry", ["src/components/PluginsPanel.tsx", "<McpServersPanel"]],
]);
const registries = new Map();
for (const entry of manifest.registries) {
  if (!entry || typeof entry.id !== "string" || registries.has(entry.id)) throw new Error(`Missing or duplicate registry id: ${entry?.id ?? "<unknown>"}`);
  registries.set(entry.id, entry);
  if (typeof entry.name !== "string" || !entry.name || typeof entry.kind !== "string" || !entry.kind || entry.status !== "registry-path-preserved") {
    throw new Error(`Registry ${entry.id} has incomplete metadata.`);
  }
  if (typeof entry.limitation !== "string" || !entry.limitation) throw new Error(`Registry ${entry.id} must state runtime inventory limits.`);
  if (!source(entry.source).includes(entry.marker)) throw new Error(`Registry ${entry.id} is absent from ${entry.source}.`);
}
const missingRegistries = [...expectedRegistries.keys()].filter((id) => !registries.has(id));
const staleRegistries = [...registries.keys()].filter((id) => !expectedRegistries.has(id));
if (missingRegistries.length || staleRegistries.length) {
  throw new Error(`Registry inventory mismatch. Missing: ${missingRegistries.join(", ") || "none"}; stale: ${staleRegistries.join(", ") || "none"}.`);
}
for (const [id, [path, marker]] of expectedRegistries) {
  const entry = registries.get(id);
  if (entry.source !== path || entry.marker !== marker) throw new Error(`Registry ${id} has a mismatched source marker.`);
}
console.log(`KaiporBot 0.1.223 inventory OK (0.1.218 baseline): ${baselineIds.length} release IDs retained, ${candidateAdditions.length} supplemental local IDs preserved, ${byId.size} concrete app IDs, and ${registries.size} runtime registries in 0.1.223.`);
