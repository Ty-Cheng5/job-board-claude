#!/usr/bin/env bash
# Smoke-test the running API server.
BASE="http://127.0.0.1:4000"
for i in $(seq 1 10); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/meta")
  [ "$code" = "200" ] && break
  sleep 1
done
echo "meta http: $code"
echo "--- meta ---"
curl -s "$BASE/api/meta" | head -c 500
echo
echo "--- fall_winter + embedded ---"
curl -s "$BASE/api/jobs?cycle=fall_winter&category=embedded&limit=2" | head -c 700
echo
echo "--- spring_summer + research + q=machine ---"
curl -s "$BASE/api/jobs?cycle=spring_summer&category=research&q=machine&limit=2" | head -c 700
echo
echo "--- term filter Summer 2026 + swe count ---"
curl -s "$BASE/api/jobs?term=Summer%202026&category=swe&limit=1" | head -c 300
echo
echo "--- static frontend ---"
curl -s -o /dev/null -w 'index http: %{http_code}\n' "$BASE/"
