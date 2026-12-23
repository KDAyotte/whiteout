#!/usr/bin/env bash
# Installs the APK on the running emulator and checks that the game really starts. Usage: smoke-test.sh app.apk
set -eu
APP=io.github.kdayotte.whiteout
adb install -r "$1"
adb logcat -c
adb shell am start -W -n "$APP/.MainActivity"
for _ in $(seq 60); do
  if adb logcat -d | grep -q "whiteout: ready"; then ready=1; break; fi
  sleep 3
done
sleep 10
adb exec-out screencap -p > start-screen.png
adb logcat -d > logcat.txt
if [ -z "${ready:-}" ]; then echo "The game did not start"; grep -iE "chromium|AndroidRuntime|whiteout" logcat.txt | tail -40; exit 1; fi
adb shell pidof "$APP"
echo "The game started"
