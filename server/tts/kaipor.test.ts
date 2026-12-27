import { afterEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { synthesize, verifyKey } from "./kaipor.ts";

const audio = new Uint8Array([73, 68, 51, 4, 5, 6]);
const artifact = {
  url: "https://media.kaipor.com/clip?id=fixture",
  mime: "audio/mpeg",
  bytes: audio.byteLength,
  sha256: createHash("sha256").update(audio).digest("hex"),
};
const quote = { price_quote: "fixture-quote", maximumAmount: "0.00216", currency: "CNY", model: "volcano-tts-2.0" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

afterEach(() => vi.unstubAllGlobals());

describe("Kaipor relay speech", () => {
  it("verifies the speech model without generating media", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ endpoints: ["media.generations"] }));
    vi.stubGlobal("fetch", fetcher);
    await expect(verifyKey("relay-key")).resolves.toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("/models/volcano-tts-2.0");
  });

  it("quotes, submits once with the quote and idempotency key, then verifies the downloaded audio", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json(quote))
      .mockResolvedValueOnce(json({ id: "generation-1", status: "succeeded", artifacts: [artifact] }))
      .mockResolvedValueOnce(new Response(audio, { headers: { "content-type": "audio/mpeg" } }));
    vi.stubGlobal("fetch", fetcher);

    await expect(synthesize("你好，欢迎。", "female", "relay-key")).resolves.toMatchObject({ bytes: audio, mime: "audio/mpeg" });
    expect(fetcher).toHaveBeenCalledTimes(3);
    const generation = fetcher.mock.calls[1];
    expect(String(generation?.[0])).toContain("/media/generations");
    expect(generation?.[1]?.headers).toMatchObject({ "x-kaipor-media-price-quote": "fixture-quote" });
    expect(generation?.[1]?.headers).toHaveProperty("idempotency-key");
    expect(String(fetcher.mock.calls[2]?.[0])).toBe(artifact.url);
  });

  it("queries the original generation id when the first response is processing", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json(quote))
      .mockResolvedValueOnce(json({ id: "generation-2", status: "processing" }))
      .mockResolvedValueOnce(json({ id: "generation-2", status: "succeeded", artifacts: [artifact] }))
      .mockResolvedValueOnce(new Response(audio, { headers: { "content-type": "audio/mpeg" } }));
    vi.stubGlobal("fetch", fetcher);

    await expect(synthesize("你好，欢迎。", "male", "relay-key")).resolves.toMatchObject({ mime: "audio/mpeg" });
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(String(fetcher.mock.calls[2]?.[0])).toContain("/media/generations/generation-2");
    expect(fetcher.mock.calls.filter(([url]) => String(url).endsWith("/media/generations"))).toHaveLength(1);
  });

  it("does not submit a generation above the per-segment ceiling", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ ...quote, maximumAmount: "0.51" }));
    vi.stubGlobal("fetch", fetcher);
    await expect(synthesize("x", "female", "relay-key")).rejects.toThrow("¥0.50");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("rejects a mismatched artifact without passing it to playback", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json(quote))
      .mockResolvedValueOnce(json({ id: "generation-3", status: "succeeded", artifacts: [{ ...artifact, sha256: "0".repeat(64) }] }))
      .mockResolvedValueOnce(new Response(audio, { headers: { "content-type": "audio/mpeg" } }));
    vi.stubGlobal("fetch", fetcher);
    await expect(synthesize("x", "female", "relay-key")).rejects.toThrow("did not match");
  });
});
