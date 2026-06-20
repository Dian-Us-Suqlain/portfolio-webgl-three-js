# 夜明け · Yoake

A real-time, **anime / cel-shaded** WebGL experience built with [Three.js](https://threejs.org) and Vite — inspired by Japanese 3D web showcases.

A torii gate at dusk, drifting sakura petals, spirit motes, and a sky that breathes.

## Features

- **Cel (toon) shading** with a stepped gradient ramp + inverted-hull outlines for that hand-drawn anime look
- **Custom GLSL dusk-sky shader** with a sun glow and faint drifting cloud bands
- **GPU-animated sakura** — 900 instanced petals that fall, sway, and tumble entirely on the GPU
- **Spirit motes** — additive, twinkling drift particles
- **UnrealBloom** post-processing for glowing light
- Cinematic camera: eased "shots" (click the nav / scroll to cycle), auto-orbit, and pointer parallax
- Live FPS readout and an auto-cam toggle

## Pages

- **`/`** — the full portfolio; the dusk scene is a live backdrop and the camera changes angle per section.
- **`/immersive.html`** — a text-free, cinematic view. No UI, no scrolling; the camera tours every angle on its own. Reachable from the **Immersive ↗** link in the nav.

The Three.js world lives in one shared module (`src/scene.js`) that both pages reuse.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle in dist/
```

## Controls

- **Drag / move pointer** — parallax look-around
- **Scroll** or **click the nav dots** (序章 / 鳥居 / 花吹雪) — cycle camera shots
- **⦿ auto-cam** — toggle the automatic orbit

## Stack

`three` · `vite` · vanilla ES modules + GLSL. No framework — fully static, deploys anywhere.
