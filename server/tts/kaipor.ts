import { createHash, randomUUID } from "node:crypto";
import type { Audio, Voice, VerifyResult } from "./elevenlabs.ts";
import { MAX_AUDIO_BYTES, readAudioBody } from "./audio-body.ts";

const ROOT = "https://api.kaipor.com/v1";
const MODEL = "volcano-tts-2.0";
const MAX_QUOTED_CNY = 0.5;
const POLL_MS = 500;
const POLL_LIMIT = 120;

function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => { signal?.removeEventListener("abort", abort); resolve(); };
    const abort = () => { clearTimeout(timer); reject(new Error("Speech was cancelled.")); };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", abort, { once: true });
  });
}

export const voices: Voice[] = [
  { id: "female", label: "女声" },
  { id: "male", label: "男声" },
];

type Quote = { price_quote: string; maximumAmount: string; currency: string; model?: string };
type Artifact = { url: string; mime: string; bytes: number; sha256: string };
type Generation = { id: string; status: string; artifacts?: Artifact[] };

export async function verifyKey(key: string): Promise<VerifyResult> {
  try {
    const response = await fetch(`${ROOT}/models/${MODEL}`, {
      headers: { authorization: `Bearer ${key}`, accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return { ok: false, message: "The Kaipor relay did not accept this key or model access." };
    const body = await response.json() as { endpoints?: unknown };
    return Array.isArray(body.endpoints) && body.endpoints.includes("media.generations")
      ? { ok: true }
      : { ok: false, message: "This Kaipor relay key cannot access the speech generation model." };
  } catch {
    return { ok: false, message: "Couldn't reach the Kaipor relay to check this key." };
  }
}

function jsonRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

async function jsonRequest(url: string, key: string, init: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${key}`, accept: "application/json", ...init.headers },
    redirect: "error",
    signal: AbortSignal.any([AbortSignal.timeout(30_000), ...(init.signal ? [init.signal] : [])]),
  });
  let body: unknown;
  try { body = await response.json(); } catch { body = null; }
  if (!response.ok) throw new Error(`Kaipor speech request failed (${response.status}).`);
  const record = jsonRecord(body);
  if (!record) throw new Error("Kaipor returned an invalid speech response.");
  return record;
}

function readArtifact(value: unknown): Artifact {
  const item = jsonRecord(value);
  if (!item || typeof item.url !== "string" || typeof item.mime !== "string" ||
      typeof item.bytes !== "number" || !Number.isSafeInteger(item.bytes) || item.bytes < 1 || item.bytes > MAX_AUDIO_BYTES ||
      typeof item.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(item.sha256)) {
    throw new Error("Kaipor returned an invalid audio artifact.");
  }
  const url = new URL(item.url);
  if (url.protocol !== "https:" || url.username || url.password || url.hostname === "localhost" || url.hostname.endsWith(".local")) {
    throw new Error("Kaipor returned an unsafe audio address.");
  }
  if (!/^audio\/[a-z0-9.+-]+$/i.test(item.mime)) throw new Error("Kaipor returned an unsupported audio format.");
  return { url: url.toString(), mime: item.mime, bytes: item.bytes, sha256: item.sha256 };
}

async function fetchAudio(artifact: Artifact, signal?: AbortSignal): Promise<Audio> {
  const response = await fetch(artifact.url, {
    headers: { accept: artifact.mime },
    redirect: "error",
    signal: AbortSignal.any([AbortSignal.timeout(30_000), ...(signal ? [signal] : [])]),
  });
  if (!response.ok) throw new Error("Kaipor's audio file could not be downloaded.");
  const mime = (response.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  if (mime !== artifact.mime.toLowerCase()) throw new Error("Kaipor returned an unexpected audio format.");
  const bytes = await readAudioBody(response, "Kaipor speech");
  if (bytes.byteLength !== artifact.bytes || createHash("sha256").update(bytes).digest("hex") !== artifact.sha256.toLowerCase()) {
    throw new Error("Kaipor's audio file did not match its declared size and checksum.");
  }
  return { bytes, mime: artifact.mime };
}

export async function synthesize(text: string, voice: string, key: string, signal?: AbortSignal): Promise<Audio> {
  if (!key.trim()) throw new Error("Add a Kaipor relay key in Voice settings to turn on speech.");
  if (!voices.some((item) => item.id === voice)) throw new Error("Choose a Kaipor voice before reading replies aloud.");
  if (signal?.aborted) throw new Error("Speech was cancelled.");
  const input = { service: "speech", input: text, voice };
  const quote = await jsonRequest(`${ROOT}/media/quotes`, key, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input), signal,
  }) as Quote;
  const amount = Number(quote.maximumAmount);
  if (!quote.price_quote || quote.currency !== "CNY" || !Number.isFinite(amount) || amount < 0 || amount > MAX_QUOTED_CNY) {
    throw new Error(`Kaipor speech quote exceeded the ¥${MAX_QUOTED_CNY.toFixed(2)} per-segment ceiling or was invalid.`);
  }
  const generation = await jsonRequest(`${ROOT}/media/generations`, key, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "idempotency-key": randomUUID(),
      "x-kaipor-media-price-quote": quote.price_quote,
    },
    body: JSON.stringify(input),
    signal,
  }) as Generation;
  if (typeof generation.id !== "string" || !generation.id) throw new Error("Kaipor returned no speech task ID.");
  let current: Generation = generation;
  for (let attempt = 0; current.status === "processing" && attempt < POLL_LIMIT; attempt++) {
    if (signal?.aborted) throw new Error("Speech was cancelled.");
    await pause(POLL_MS, signal);
    current = await jsonRequest(`${ROOT}/media/generations/${encodeURIComponent(generation.id)}`, key, { method: "GET", signal }) as Generation;
  }
  if (current.status !== "succeeded" || !Array.isArray(current.artifacts) || current.artifacts.length !== 1) {
    throw new Error(current.status === "processing" ? "Kaipor speech timed out while processing." : "Kaipor did not return one completed audio file.");
  }
  return fetchAudio(readArtifact(current.artifacts[0]), signal);
}
