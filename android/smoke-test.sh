#!/usr/bin/env bash
# Installs the APK on the running emulator, waits for the game to load, starts a game and presses Back.
# Leaves start-screen.png, missions.png, board.png and logcat.txt. Usage: smoke-test.sh app.apk
set -eu
APP=io.github.kdayotte.whiteout
shot() { adb exec-out screencap -p > "$1.png"; }
fail() { echo "$1"; shot failure; adb logcat -d > logcat.txt; grep -iE "chromium|AndroidRuntime|whiteout" logcat.txt | tail -40; exit 1; }
running() { adb shell pidof "$APP" > /dev/null || fail "The app is not running"; }
logged() { for _ in $(seq "$2"); do if adb logcat -d | grep "$1" > /dev/null; then return; fi; sleep 3; done; fail "Never logged: $1"; }

adb shell settings put global hide_error_dialogs 1   # a slow emulator's own apps freeze and cover the game
adb shell settings put secure immersive_mode_confirmations confirmed   # skip the "Viewing full screen" tip
quiet_launcher() { adb shell am force-stop com.google.android.apps.nexuslauncher; }   # it can freeze before the setting above applies; stopping it closes its dialog
quiet_launcher
adb install -r "$1"
adb logcat -c
adb shell am start -W -n "$APP/.MainActivity"
logged "whiteout: ready" 60
sleep 8; shot start-screen
# the Start button, by its place on a Pixel 6 held upright (Android's UI tools can't see inside web content)
for _ in 1 2 3 4 5; do
  quiet_launcher; sleep 3
  adb shell input tap 672 2192; sleep 5
  if adb logcat -d | grep "whiteout: game started" > /dev/null; then break; fi
done
logged "whiteout: game started" 1
sleep 8; running; shot missions
adb shell input keyevent KEYCODE_BACK      # closes the missions, not the app
sleep 8; running; shot board
adb logcat -d > logcat.txt
if grep -A2 "FATAL EXCEPTION" logcat.txt | grep "$APP"; then fail "The app crashed"; fi
if grep "ANR in $APP" logcat.txt; then fail "The app froze"; fi
adb shell dumpsys activity activities | grep -E "topResumedActivity.*$APP" || fail "Back closed the app"
echo "The game started"
