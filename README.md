# Glyph Gyroscope

An educational, single-screen Canvas game about balancing ancient courts with a linked gyroscope. The game uses vanilla JavaScript and has no build step or external assets.

## Run

Open `index.html` in a modern browser. The canvas resizes with its frame and supports high-density displays.

## Controls

- **Move:** A / D or Left / Right Arrow
- **Select a gimbal:** click its center
- **Etch and release a glyph:** click just left or right of a ring
- **Adjust the selected gimbal:** hold Q / E
- **Release precession torque:** Space
- **Rapid reposition:** Shift (short burst; 2.1-second cooldown)
- **Restart the current trial:** R
- **Sound:** use the Sound button in the header

The ring direction matters: choose a gimbal angle that produces counter-torque for the platform's current tilt. The HUD shows each platform's stability, selected ring, gimbal angle, hold progress, and (in Trial II) wind direction.

## Trials

1. **Trial I — The Two Courts:** stabilize both linked platforms above 78% for 12 seconds. Desert tremors jolt the platforms, but there are no active winds.
2. **Trial II — The Eroding Court:** coordinate three linked platforms above 72% for 15 seconds. Active winds push the player and platforms. Unstable floor tiles begin a two-second countdown on first contact; cross before they collapse.

A platform falling below 12% stability or standing on a collapsed tile ends the trial. Retry from the result panel or press R at any time.

## Validation

Check JavaScript syntax with:

```sh
node --check game.js
```

There is no dependency installation or compilation step.
