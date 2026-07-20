/**
 * Share-link encoding: the leaf's text travels in the URL fragment, so a
 * shared link needs no backend and nothing is ever sent to a server (the
 * fragment never leaves the browser in an HTTP request).
 *
 * Format: #t=<base64url(deflate-raw(utf8 text))>
 */

/** Encoded payloads longer than this make unwieldy, breakage-prone URLs. */
export const MAX_PAYLOAD_CHARS = 8_000;

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function pipe(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/**
 * Encode text for the share fragment. Returns null when the result would be
 * too long to make a sane link.
 */
export async function encodeShare(text: string): Promise<string | null> {
  const compressed = await pipe(
    new TextEncoder().encode(text),
    new CompressionStream("deflate-raw"),
  );
  const payload = toBase64Url(compressed);
  return payload.length > MAX_PAYLOAD_CHARS ? null : payload;
}

/**
 * Decode a share fragment (the part after "#t="). Tolerant of garbage:
 * returns null on any malformed input, never throws.
 */
export async function decodeShare(fragment: string): Promise<string | null> {
  try {
    const bytes = await pipe(
      fromBase64Url(fragment),
      new DecompressionStream("deflate-raw"),
    );
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}
