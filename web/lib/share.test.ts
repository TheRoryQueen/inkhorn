import { describe, expect, it } from "vitest";
import { decodeShare, encodeShare, MAX_PAYLOAD_CHARS } from "./share";

describe("share round-trip", () => {
  it("encodes and decodes plain text", async () => {
    const text = "Four score and seven years ago";
    const payload = await encodeShare(text);
    expect(payload).toBeTypeOf("string");
    expect(await decodeShare(payload as string)).toBe(text);
  });

  it("handles unicode (curly quotes, accents, emoji)", async () => {
    const text = "don’t — café naïve 🕯️ Þorn";
    expect(await decodeShare((await encodeShare(text)) as string)).toBe(text);
  });

  it("payload is URL-safe base64url", async () => {
    const payload = (await encodeShare("hello world ".repeat(50))) as string;
    expect(payload).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("compresses repetitive text well below raw size", async () => {
    const text = "the king and the queen ".repeat(200);
    const payload = (await encodeShare(text)) as string;
    expect(payload.length).toBeLessThan(text.length / 4);
  });

  it("returns null when the encoded payload is too long", async () => {
    // random-ish text resists compression
    let text = "";
    let seed = 42;
    while (text.length < 60_000) {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      text += seed.toString(36) + " ";
    }
    expect(await encodeShare(text)).toBeNull();
  });

  it("MAX_PAYLOAD_CHARS is the documented bound", async () => {
    expect(MAX_PAYLOAD_CHARS).toBe(8000);
  });
});

describe("decodeShare garbage tolerance", () => {
  it.each([["!!!"], ["%%%"], ["abc(def"], [""], ["AAAA"], ["dGVzdA"]])(
    "never throws on %j",
    async (bad) => {
      await expect(decodeShare(bad)).resolves.toSatisfy(
        (v) => v === null || typeof v === "string",
      );
    },
  );

  it("returns null for truncated valid payloads", async () => {
    const payload = (await encodeShare("a perfectly reasonable sentence")) as string;
    expect(await decodeShare(payload.slice(0, 5))).toBeNull();
  });
});
