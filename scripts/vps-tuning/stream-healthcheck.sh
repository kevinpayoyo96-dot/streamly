#!/usr/bin/env bash
# Restart stream when the local health check keeps failing.
# A wedged Node process stays "active" in systemd and will not hit Restart=.
#
# /api/health is a SQLite ping on the same process that proxies streams.
# On 2026-12-08 a burst of slow provider fetches (many still open, 10–20s
# each) made that ping miss a 5s curl twice, 30s apart. The process was
# still logging, and the restart killed playback and ffmpeg. The probe now
# waits 15s (the upstream header budget) and restarts only after four
# misses in a row, about two minutes of the process not answering.
set -euo pipefail

URL="${STREAM_HEALTHCHECK_URL:-http://127.0.0.1:3000/api/health}"
CURL_MAX_TIME="${STREAM_HEALTHCHECK_MAX_TIME:-15}"
FAILS_BEFORE_RESTART="${STREAM_HEALTHCHECK_FAILS:-4}"
STATE_DIR=/run/stream-healthcheck
FAILS="$STATE_DIR/fails"
LOCK="$STATE_DIR/lock"

mkdir -p "$STATE_DIR"
exec 9>"$LOCK"
if ! flock -n 9; then
  exit 0
fi

state="$(systemctl show -p ActiveState --value stream || true)"
case "$state" in
  activating|deactivating)
    exit 0
    ;;
esac

body_file="$(mktemp)"
curl_rc=0
curl -fsS --max-time "$CURL_MAX_TIME" -o "$body_file" "$URL" || curl_rc=$?
if [ "$curl_rc" -eq 0 ] && grep -q '"ok":true' "$body_file"; then
  rm -f "$body_file"
  echo 0 >"$FAILS"
  exit 0
fi
rm -f "$body_file"

n=0
if [ -f "$FAILS" ]; then
  n="$(tr -cd '0-9' <"$FAILS")"
  n="${n:-0}"
fi
n=$((n + 1))
echo "$n" >"$FAILS"
echo "stream health check failed (${n}, curl_exit=${curl_rc})"

if [ "$n" -ge "$FAILS_BEFORE_RESTART" ]; then
  echo 0 >"$FAILS"
  echo "restarting stream.service"
  systemctl restart stream
fi
