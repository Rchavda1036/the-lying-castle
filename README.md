# The Lying Castle

A 100% offline 2D puzzle-platformer for **Android Phones, Tablets, Android TV, and Bluetooth Gamepads** — built with a native Kotlin WebView wrapper and a custom 60 FPS HTML5 Canvas + JavaScript engine.

Play as the **Lantern Explorer** escaping **10 sentient, sarcastic castles** where signs, traps, decoys, doors, HUD banners, and even the **Settings menu** constantly lie to you.

## Download APK (Direct — No ZIP)
Download **`TheLyingCastle.apk`** straight from the **[Releases (`latest`)](../../releases/latest)** page and install it directly on your Android phone or Android TV.

## Features
- **360-Stage Architecture (10 Castles × 36 Stages):**
  1. Castle 1: *The Welcome Keep* (Stages 1–36) — **Fully handcrafted + Stage 36 Boss: Sir Red Herring**
  2. Castles 2–10 (Stages 37–360) — Visible on the scrollable World Map (`Coming Next`)
- **Full Reusable Mechanic Library (`engine.js`):** Real & wobbly foam decoy spikes, crumbling floors, false walls, fake floors, pressure plates, real & decoy buttons, pushable arrow-blocking crates, wall arrow-shooters, shy & friendly ghosts, mimic chests, gravity flip, wind zones, ice floors, portals, lantern on/off secrets, mirror clones, HUD-block tricks, and interactive Settings-menu tricks.
- **4-Tier Progressive Hint & Skip System:** Every stage includes 4 handcrafted hints (Visual Tell → Mechanic Clue → Step-by-Step Solution → Skip & Go to Next Stage).
- **100% Offline Procedural Audio:** Multi-channel Web Audio synthesizer with 4 distinct looping themes (`Title`, `Adventure`, `Arcane`, `Boss`) and punchy SFX with separate volume sliders.
- **Universal Controls:**
  - Touch controls (auto-hidden on Android TV or when a gamepad is detected)
  - Gamepad / TV Remote: **D-Pad / Left Stick** Move & Navigate • **A / OK** Jump & Confirm • **X / B** Toggle Lantern • **Y** Hint • **Start** Settings • **Back** Menu

## Local Validation & Build
```bash
node scripts/validate-stages.mjs
./gradlew assembleDebug
```
