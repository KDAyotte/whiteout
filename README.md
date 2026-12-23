# Whiteout — Kessel Ridge Station

An original solo survival board game, played on a 3D tabletop in the browser.
A blizzard has cut off a mountain research station, the staff are now walking dead,
and you have to escape by helicopter or snowcat before the storm buries you.

## Play

**Online (computer, phone or tablet): https://kdayotte.github.io/whiteout/**

Or open **`index.html`** in a browser (double-click it). Everything is bundled into that one file,
so it works offline. Games save automatically in the browser.

Every game deals a new board, new location positions and a new pair of escape routes.

**Android app:** on your phone or tablet, download
[whiteout.apk](https://github.com/KDAyotte/whiteout/releases/latest/download/whiteout.apk), open it, and allow the install
when Android asks. It runs full screen and offline, on Android 8 or newer. New versions install over the old one and keep your saved game.

**On a phone, in the browser:** use the online link. The layout switches to touch controls automatically (see RULES.md).
The site updates itself a minute or two after each push to `main`.

Full rules and controls: **[RULES.md](RULES.md)**.

## Build from source

The Android app is built by GitHub Actions (`.github/workflows/android.yml`), which also starts it on an emulator.
Every push to `main` publishes a new APK. To build it yourself you need the Android SDK and Java 17+:

```
npm ci && npm run build:android
cd android && ./gradlew assembleRelease     # app/build/outputs/apk/release/app-release.apk
```

`android/sideload.keystore` is a public key, only good for installing by hand. The Play Store would need a private one.

### The game

Requires Node.js 22+.

```
npm install
node prep-art.mjs     # only after adding or changing art in assets/meshy_output/art
node build.mjs        # bundles src/ + assets into index.html
npm test              # rules, board and mission checks
node test/balance.js  # optional: win rates of an automatic player
node serve.mjs        # optional: preview at http://localhost:5317
```

| Path | What it is |
|---|---|
| `src/data.js` | all cards, locations, survivors and numbers |
| `src/board.js` | random board generator |
| `src/missions.js` | escape routes and how they vary |
| `src/game.js` | rules engine |
| `src/scene.js` | 3D table (three.js) |
| `src/art.js` | card, tile and mat drawing |
| `src/main.js` | panels, prompts and wiring |
| `android/` | the Android app around the game |
| `assets/` | textures (Poly Haven, CC0), miniatures and art (generated with Meshy) |
| `assets/meshy_output/` | full-size originals of the generated art and miniatures |
