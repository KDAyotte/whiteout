#!/usr/bin/env bash
# Installs the APK on the running emulator, waits for the game to load, starts a game and presses Back.
# Leaves start-screen.png, missions.png, board.png and logcat.txt. Usage: smoke-test.sh app.apk
set -eu
APP=io.github.kdayotte.whiteout
shot() { adb exec-out screencap -p > "$1.png"; }
fail() { echo "$1"; shot failure; adb logcat -d > logcat.txt; grep -iE "chromium|AndroidRuntime|whiteout" logcat.txt | tail -40; exit 1; }
running() { adb shell pidof "$APP" > /dev/null || fail "The app is not running"; }
# Taps the button with this label, found through the accessibility tree.
tap() {
  for _ in 1 2 3 4 5; do
    adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true
    at=$(adb shell cat /sdcard/ui.xml | grep -oE "(text|content-desc)=\"$1\"[^>]*bounds=\"[^\"]*\"" | head -1 | grep -oE "[0-9]+" | tail -4 | tr '\n' ' ') || true
    if [ -n "$at" ]; then set -- $at; adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2)); return; fi
    sleep 3
  done
  fail "No button called $1"
}

adb shell settings put global hide_error_dialogs 1   # a slow emulator's own apps freeze and cover the game
adb shell settings put secure immersive_mode_confirmations confirmed   # skip the "Viewing full screen" tip
adb install -r "$1"
adb logcat -c
adb shell am start -W -n "$APP/.MainActivity"
for _ in $(seq 60); do
  if adb logcat -d | grep "whiteout: ready" > /dev/null; then ready=1; break; fi
  sleep 3
done
[ -n "${ready:-}" ] || fail "The game did not load"
sleep 8; shot start-screen
tap Start
sleep 8; running; shot missions
adb shell input keyevent KEYCODE_BACK      # closes the missions, not the app
sleep 8; running; shot board
adb logcat -d > logcat.txt
if grep -A2 "FATAL EXCEPTION" logcat.txt | grep "$APP"; then fail "The app crashed"; fi
if grep "ANR in $APP" logcat.txt; then fail "The app froze"; fi
adb shell dumpsys activity activities | grep -E "topResumedActivity.*$APP" || fail "Back closed the app"
echo "The game started"
