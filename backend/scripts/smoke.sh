#!/usr/bin/env bash
# Smoke test against a running backend. Usage: scripts/smoke.sh [API_URL]
# Creates 2 test reports (not at the demo point). Run `npm run seed` + restart the server afterwards for a clean demo.
set -u
API="${1:-http://localhost:4000}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
PHOTO="${PHOTO:-$DIR/uploads/seed/pothole-2.jpg}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0; fail=0
check() { # name expected_status actual_status
  if [ "$2" = "$3" ]; then echo "PASS $1 ($3)"; pass=$((pass+1)); else echo "FAIL $1 expected $2 got $3"; fail=$((fail+1)); fi
}
req() { # method path [user] [body-file]
  local args=(-s -o "$TMP/out" -w '%{http_code}' -X "$1" "$API$2" -H 'Content-Type: application/json')
  [ -n "${3:-}" ] && args+=(-H "X-User-Id: $3")
  [ -n "${4:-}" ] && args+=(--data-binary "@$4")
  curl "${args[@]}"
}
json() { node -e "let d=JSON.parse(require('fs').readFileSync('$TMP/out','utf8'));console.log($1)"; }

echo '{"role":"resident"}' > "$TMP/login.json"
check "login resident" 200 "$(req POST /login '' "$TMP/login.json")"; json 'd.user.id'
echo '{"role":"gov"}' > "$TMP/login.json"
check "login gov" 200 "$(req POST /login '' "$TMP/login.json")"; json 'd.user.name'

check "list newest" 200 "$(req GET /reports)"; json 'd.reports.length + " reports, first " + d.reports[0].createdAt + ", voterIds leaked: " + ("voterIds" in d.reports[0])'
check "list by votes" 200 "$(req GET '/reports?sort=votes' u_res)"; json 'd.reports.slice(0,3).map(r=>r.votes).join(",") + " hasVoted any: " + d.reports.some(r=>r.hasVoted)'
check "get one" 200 "$(req GET /reports/r_seed01 u_res)"; json 'd.report.address + " " + d.report.milestone + " " + d.report.votes'
check "get missing" 404 "$(req GET /reports/nope)"; json 'd.error'

node -e "const fs=require('fs');fs.writeFileSync('$TMP/check.json',JSON.stringify({photoBase64:fs.readFileSync('$PHOTO').toString('base64'),location:{lat:41.8789,lng:-87.6359},address:'300 S Wacker Dr',category:'pothole',description:'Big pothole'}))"
start=$(date +%s)
check "check" 200 "$(req POST /reports/check '' "$TMP/check.json")"; json 'JSON.stringify({dup:d.duplicate&&{id:d.duplicate.report.id,c:d.duplicate.confidence,r:d.duplicate.reason},emergency:d.emergency,token:d.photoToken})'
echo "  check took $(( $(date +%s) - start ))s"
TOKEN=$(json 'd.photoToken')

echo "{\"photoToken\":\"$TOKEN\",\"location\":{\"lat\":41.9,\"lng\":-87.7},\"address\":\"Test St\",\"category\":\"pothole\"}" > "$TMP/create.json"
check "create guest via token" 201 "$(req POST /reports '' "$TMP/create.json")"; json 'd.report.reporterName + " " + d.report.reporterId + " votes=" + d.report.votes + " " + d.report.photoUrl'
PHOTO_URL=$(json 'd.report.photoUrl'); NEW_ID=$(json 'd.report.id')
node -e "const fs=require('fs');const b=JSON.parse(fs.readFileSync('$TMP/check.json'));b.location={lat:41.95,lng:-87.72};b.address='Smoke Test Ave';fs.writeFileSync('$TMP/create2.json',JSON.stringify(b))"
check "create resident via base64" 201 "$(req POST /reports u_res "$TMP/create2.json")"; json 'd.report.reporterName + " hasVoted=" + d.report.hasVoted'
echo '{"photoToken":"../../package","location":{"lat":41.9,"lng":-87.7},"address":"x","category":"pothole"}' > "$TMP/bad.json"
check "create bad token" 400 "$(req POST /reports '' "$TMP/bad.json")"; json 'd.error'
echo '{"photoToken":"x","location":{"lat":"a","lng":-87.7},"address":"x","category":"volcano"}' > "$TMP/bad.json"
check "create invalid" 400 "$(req POST /reports '' "$TMP/bad.json")"; json 'd.error'

echo '{}' > "$TMP/empty.json"
check "upvote guest" 401 "$(req POST /reports/$NEW_ID/upvote '' "$TMP/empty.json")"; json 'd.error'
check "upvote unknown user" 401 "$(req POST /reports/$NEW_ID/upvote u_hacker "$TMP/empty.json")"
check "upvote gov" 403 "$(req POST /reports/$NEW_ID/upvote u_gov "$TMP/empty.json")"; json 'd.error'
check "upvote resident" 200 "$(req POST /reports/$NEW_ID/upvote u_res "$TMP/empty.json")"; json 'd.report.votes + " hasVoted=" + d.report.hasVoted'
check "upvote again" 409 "$(req POST /reports/$NEW_ID/upvote u_res "$TMP/empty.json")"; json 'd.error'

echo '{"milestone":"in_progress"}' > "$TMP/ms.json"
check "milestone resident" 403 "$(req PATCH /reports/$NEW_ID/milestone u_res "$TMP/ms.json")"; json 'd.error'
check "milestone gov" 200 "$(req PATCH /reports/$NEW_ID/milestone u_gov "$TMP/ms.json")"; json 'd.report.milestone + " " + d.report.milestoneUpdatedAt'
echo '{"milestone":"teleported"}' > "$TMP/ms.json"
check "milestone invalid" 400 "$(req PATCH /reports/$NEW_ID/milestone u_gov "$TMP/ms.json")"

check "static photo" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$API$PHOTO_URL")"
check "static seed photo" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$API/uploads/seed/pothole-1.jpg")"
check "static traversal" 404 "$(curl -s -o /dev/null -w '%{http_code}' --path-as-is "$API/uploads/../package.json")"

echo "passed=$pass failed=$fail"
[ "$fail" = 0 ]
