#!/usr/bin/env bash
# Download an upload's files: tools/plan-import/fetch.sh <id> <worker_token> <outdir>
# The token comes from plan_worker_claim (valid while the upload is being built).
set -euo pipefail
ID=$1; TOKEN=$2; OUT=$3
ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4'
mkdir -p "$OUT"
curl -sS -X POST https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/plan-import \
  -H "Authorization: Bearer $ANON" -H "apikey: $ANON" -H 'Content-Type: application/json' \
  --data "{\"action\":\"files\",\"id\":$ID,\"token\":\"$TOKEN\"}" > "$OUT/files.json"
python3 -I -c '
import json, sys
j = json.load(open(sys.argv[1]))
if "files" not in j: sys.exit("plan-import said: %s" % j)
for i, f in enumerate(j["files"], 1):
    n = f.get("name") or ""
    ext = n.rsplit(".", 1)[-1].lower() if "." in n else "bin"
    print("%d.%s\t%s" % (i, ext, f["url"]))
' "$OUT/files.json" | while IFS=$'\t' read -r NAME URL; do
  curl -sS -o "$OUT/$NAME" "$URL"; echo "$OUT/$NAME $(wc -c < "$OUT/$NAME") bytes"
done
