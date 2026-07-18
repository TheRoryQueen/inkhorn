"""Resumable download of the kaikki dump (HTTP Range).

Usage:
    python -m xray_pipeline.download --out data/kaikki-en.jsonl.gz [--sample-mb 20]
"""

from __future__ import annotations

import argparse
import sys
import urllib.request
from pathlib import Path

from .ingest import KAIKKI_URL

CHUNK = 1 << 20  # 1 MiB


def download(url: str, out: Path, sample_mb: int | None = None) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    have = out.stat().st_size if out.exists() else 0
    headers = {"User-Agent": "etym-xray-pipeline/0.1"}
    if have:
        headers["Range"] = f"bytes={have}-"
    req = urllib.request.Request(url, headers=headers)
    try:
        from .ingest import _ssl_context

        resp = urllib.request.urlopen(req, context=_ssl_context())  # noqa: S310
    except urllib.error.HTTPError as e:
        if e.code == 416:  # already complete
            print(f"{out} already complete ({have:,} bytes)")
            return
        raise
    total = have + int(resp.headers.get("Content-Length", "0"))
    mode = "ab" if have else "wb"
    written = have
    limit = sample_mb * (1 << 20) if sample_mb else None
    with open(out, mode) as f:
        while True:
            chunk = resp.read(CHUNK)
            if not chunk:
                break
            f.write(chunk)
            written += len(chunk)
            if written % (50 * CHUNK) < CHUNK:
                print(f"  …{written / (1 << 20):,.0f} / {total / (1 << 20):,.0f} MiB",
                      file=sys.stderr)
            if limit and written >= limit:
                print(f"Stopped at sample limit {sample_mb} MiB", file=sys.stderr)
                break
    print(f"Downloaded {written:,} bytes -> {out}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--url", default=KAIKKI_URL)
    ap.add_argument("--out", default="data/kaikki-en.jsonl.gz")
    ap.add_argument("--sample-mb", type=int, default=None,
                    help="stop after this many MiB (gz prefix is still valid to stream-read)")
    args = ap.parse_args()
    download(args.url, Path(args.out), args.sample_mb)


if __name__ == "__main__":
    main()
