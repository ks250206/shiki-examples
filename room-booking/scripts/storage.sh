#!/usr/bin/env bash
# Start MinIO for the room photos and create the bucket.
# Usage: storage.sh [ADDRESS] [DIRECTORY]
set -euo pipefail
cd "$(dirname "$0")/.."
address=${1:-127.0.0.1:9000}
folder=${2:-data/photos}
: "${S3_ACCESS_KEY:?}" "${S3_SECRET_KEY:?}"
mkdir -p "$folder"
MINIO_ROOT_USER=$S3_ACCESS_KEY MINIO_ROOT_PASSWORD=$S3_SECRET_KEY MINIO_BROWSER=off \
  "${MINIO:-minio}" server "$folder" --address "$address" &
server=$!
trap 'kill "$server" 2>/dev/null || true; wait "$server" || true' EXIT
trap 'exit 0' INT TERM
# MinIO answers 503 until it is ready, and 409 if the bucket exists.
for _ in {1..100}; do
  kill -0 "$server"
  status=$(curl -s --noproxy '*' -o /dev/null -w '%{http_code}' -X PUT --aws-sigv4 "aws:amz:${S3_REGION:-us-east-1}:s3" \
    --user "$S3_ACCESS_KEY:$S3_SECRET_KEY" "http://$address/${S3_BUCKET:-hare-rooms}" || true)
  if [[ $status == 200 || $status == 409 ]]; then
    echo "photo storage ready"
    wait "$server"
    exit
  fi
  sleep 0.2
done
echo "MinIO did not start" >&2
exit 1
