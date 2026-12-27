# Interactive Spider Cursor Animation

> A procedural 8-legged spider driven by inverse kinematics that follows your cursor, casts interactive spiral webs, and responds with synthesized Web Audio effects.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Canvas 2D](https://img.shields.io/badge/Canvas_2D-0A0A0A?style=flat-square&logo=html5&logoColor=ff1e3c)

---

## Overview

A full-viewport dark Canvas 2D animation styled in obsidian, crimson (`#ff1e3c`), and royal blue (`#2563eb`). An articulated spider smoothly steers toward your pointer using analytical two-bone inverse kinematics and an alternating gait, trailing glowing silk behind it under a dual ambient spotlight. Clicking or pressing `Space` spins a vibrating spiral web tethered to the spider's spinneret that reacts whenever your cursor brushes past its spokes.

## Features

- **8-Legged Analytical Inverse Kinematics** — Each `SpiderLeg` solves femur/tibia joint angles via the law of cosines (`solveIK`), lifting feet along smooth sinusoidal step arcs with ground shadows in alternating gait groups.
- **Stylized Procedural Anatomy** — Features a breathing abdomen with a geometric spider emblem, trailing pedicel, mask-lined cephalothorax, angular glowing white eye lenses, pedipalps, and chelicerae.
- **Interactive Spiral Webs** — Click, tap, or press `Space` to spin a `16`-spoke, `11`-ring sagging web (up to `3` active webs on screen) tethered to the spider; moving across spokes physically plucks and oscillates them.
- **Ripples, Dust & Silk Trail** — Dual red/blue ambient spotlights illuminate `42` drifting dust specks that scatter from expanding web-cast ripples, paired with a glowing `26`-point silk trail and custom fine-pointer reticle.
- **Procedural Web Audio Engine** — Automatically unlocks on the first gesture and synthesizes filtered-noise crawling footstep clicks, downward-sweep web shoots, and soft spoke pluck tones (no external audio files).
- **Clean Minimal Stage** — Displays only a subtle top-left brand badge and a fade-out bottom-left hint pill (hidden on screens `<= 760px`), scaled crisply up to `2×` DPR.

## Controls & Interactions

| Input / Control | Action |
| :--- | :--- |
| Move pointer / drag | Guide the spider across the canvas, pluck web spokes, and unlock audio on first gesture |
| Click / tap canvas | Spin a new spiral web tethered to the spider and emit a dust-scattering ripple |
| `Space` | Cast a new spiral web and ripple at the current cursor position |

## Project Structure

```text
interactive-spider-cursor-animation/
├── index.html   # Full-viewport canvas, subtle brand pill, and fade-out interaction hint
├── style.css    # Dark obsidian/crimson/blue theme variables, pill styling, and cursor hiding
├── script.js    # IK spider engine, SpiralWeb physics, ripples, dust, trail, and Web Audio SoundEngine
└── README.md    # Project documentation
```

## Getting Started

No build step or package installation required.

1. **Open directly**: Open `index.html` in any modern browser.
2. **Via the [Playground](../../README.md) dashboard** (from the repository root): Run `node server.js` (or `start-playground.bat` on Windows) and open `http://localhost:8000/#interactive-spider-cursor-animation`.
3. **Standalone local server** (from this folder):
   ```bash
   python -m http.server 8000
   ```

## Tech Stack

- **HTML5** — Full-viewport `<canvas>`, semantic `<header>` badge, and `<kbd>` hint markup
- **CSS3** — CSS custom properties, `backdrop-filter` pills, safe-area inset positioning, fine-pointer cursor hiding, and `prefers-reduced-motion` support
- **JavaScript (ES6+)** — Canvas 2D API, two-bone analytical IK & gait controller, spring-damped web spoke physics, Pointer/Keyboard Events, and the Web Audio API (`AudioContext`)
