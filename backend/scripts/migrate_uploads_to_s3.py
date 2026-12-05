"""One-off: copy existing files from backend/uploads/ to the configured S3 bucket.

Usage (from backend/, with the S3_* variables set):
    python scripts/migrate_uploads_to_s3.py            # copy only
    python scripts/migrate_uploads_to_s3.py --delete   # copy, then remove local copies

Safe to re-run: files already in the bucket with the same size are skipped.
"""
import argparse
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.core.config import settings  # noqa: E402
from app.core.storage import UPLOAD_ROOT, _s3_client, _upload_file_to_s3, object_key  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--delete", action="store_true", help="remove local files after a verified upload")
    args = parser.parse_args()
    if not settings.s3_enabled:
        print("Set S3_BUCKET and S3_PUBLIC_BASE_URL (and credentials) first.")
        return 1

    client = _s3_client()
    copied = skipped = failed = 0
    for path in sorted(p for p in UPLOAD_ROOT.rglob("*") if p.is_file()):
        key = object_key(path)
        try:
            try:
                head = client.head_object(Bucket=settings.s3_bucket, Key=key)
                if head["ContentLength"] == path.stat().st_size:
                    skipped += 1
                    if args.delete:
                        path.unlink()
                    continue
            except client.exceptions.ClientError:
                pass  # not there yet
            _upload_file_to_s3(path)
            copied += 1
            if args.delete:
                path.unlink()
            print("uploaded", key)
        except Exception as exc:
            failed += 1
            print("FAILED", key, exc)
    print(f"done: {copied} uploaded, {skipped} already present, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
