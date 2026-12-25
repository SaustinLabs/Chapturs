#!/usr/bin/env python3
"""Upload a Chapturs DB backup dump to Cloudflare R2 and prune old offsite copies.

Usage: chapturs-r2-upload.py /var/backups/chapturs/chapturs-YYYYMMDD-HHMM.sql.gz
Reads R2_* credentials from /opt/chapturs/.env.production. Exits non-zero on failure.
"""
import os
import sys
from datetime import datetime, timedelta, timezone

ENV_FILE = "/opt/chapturs/.env.production"
PREFIX = "backups/chapturs/"
RETENTION_DAYS = 21


def getenv(key: str) -> str:
    val = ""
    with open(ENV_FILE, "r", encoding="utf-8") as fh:
        for line in fh:
            if line.startswith(key + "="):
                val = line.split("=", 1)[1].strip()
                if len(val) >= 2 and val[0] == val[-1] and val[0] in "'\"":
                    val = val[1:-1]
    return val


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: chapturs-r2-upload.py <file>", file=sys.stderr)
        return 2
    path = sys.argv[1]
    if not os.path.isfile(path):
        print(f"no such file: {path}", file=sys.stderr)
        return 2

    account = getenv("R2_ACCOUNT_ID")
    key_id = getenv("R2_ACCESS_KEY_ID")
    secret = getenv("R2_SECRET_ACCESS_KEY")
    bucket = getenv("R2_BUCKET_NAME")
    if not (account and key_id and secret and bucket):
        print("R2_* env vars missing — skipping offsite upload", file=sys.stderr)
        return 3

    import boto3
    from botocore.config import Config

    s3 = boto3.client(
        "s3",
        endpoint_url=f"https://{account}.r2.cloudflarestorage.com",
        aws_access_key_id=key_id,
        aws_secret_access_key=secret,
        region_name="auto",
        config=Config(signature_version="s3v4", retries={"max_attempts": 3}),
    )

    name = os.path.basename(path)
    size = os.path.getsize(path)
    s3.upload_file(path, bucket, PREFIX + name)
    head = s3.head_object(Bucket=bucket, Key=PREFIX + name)
    if int(head.get("ContentLength", 0)) != size:
        print(f"upload size mismatch for {name}: local {size} remote {head.get('ContentLength')}", file=sys.stderr)
        return 1
    print(f"uploaded {name} ({size} bytes) to r2://{bucket}/{PREFIX}{name}")

    # Prune offsite copies older than retention
    cutoff = datetime.now(timezone.utc) - timedelta(days=RETENTION_DAYS)
    listed = s3.list_objects_v2(Bucket=bucket, Prefix=PREFIX)
    for obj in listed.get("Contents", []):
        key = obj["Key"]
        if not key.endswith(".sql.gz"):
            continue
        last = obj.get("LastModified")
        if last and last < cutoff:
            s3.delete_object(Bucket=bucket, Key=key)
            print(f"pruned old offsite backup {key}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
