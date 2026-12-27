import { readFileSync } from "node:fs";

const manifestPath = new URL("../connectors/kaiporbot-inventory.json", import.meta.url);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
if (manifest.schemaVersion !== 1 || manifest.candidateVersion !== "0.1.221" || !Array.isArray(manifest.connectors) || !Array.isArray(manifest.registries)) {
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
const baselineIds = manifest.sourceBaseline?.connectorIds;
if (!Array.isArray(baselineIds) || new Set(baselineIds).size !== baselineIds.length) {
  throw new Error("Connector inventory must list unique IDs from the source baseline.");
}
const baselineMissing = baselineIds.filter((id) => !byId.has(id));
const candidateAdditions = manifest.candidateAdditions;
if (!Array.isArray(candidateAdditions) || candidateAdditions.some((id) => !byId.has(id))) {
  throw new Error("Candidate additions are missing from the connector inventory.");
}
if (missing.length || stale.length || baselineMissing.length) {
  throw new Error(`Connector inventory mismatch. Missing: ${missing.join(", ") || "none"}; stale: ${stale.join(", ") || "none"}; baseline missing: ${baselineMissing.join(", ") || "none"}.`);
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
console.log(`KaiporBot connector inventory OK: ${baselineIds.length} baseline IDs retained, ${candidateAdditions.length} candidate additions, ${byId.size} concrete app IDs, and ${registries.size} runtime registries at ${manifest.candidateVersion}.`);
