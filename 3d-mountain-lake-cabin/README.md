# Mountain Lake Cabin

A small stylised alpine scene in one static page, built with three.js only. Terrain, trees, cabin, water and sound are
all generated in code. There are no model, texture or audio files. See [SPEC.md](SPEC.md) for the scope.

![controls: drag, wheel, T, R, M, H](https://img.shields.io/badge/keys-T%20flight%20%C2%B7%20R%20record%20%C2%B7%20M%20mute%20%C2%B7%20H%20hide-444)

## Run it

Just double-click `index.html` (or drag it into Chrome). It is a single bundled file, so it works from disk.
three.js 0.180.0 is loaded from jsDelivr through an import map, so you need to be online.

## Develop

The readable source is in `js/` and `index.src.html`. `index.html` is generated from them:

```bash
npm install
npm run build      # esbuild: js/*.js -> inlined into index.html (three.js stays on the CDN)
```

Commit the rebuilt `index.html` with your changes. To work on `js/` directly, serve the folder
(`python3 -m http.server`) and open `index.src.html`.

## Controls

| Input | Action |
|---|---|
| drag / wheel | orbit / zoom |
| `T` | start or stop the ~70 s drone flight (any click or scroll takes over) |
| `R` | record the flight, with sound, to `mountain-lake-flight.webm` (downloads when it ends; `R` again stops early) |
| `M` / `H` | mute / hide the hint panel |

## What is in it

- **Terrain** (`terrain.js`): one height function (bowl + ridged-noise mountains + a cliff ledge + a flat pad for the cabin),
  coloured per vertex by height and slope: shore sand, grass, forest, meadow, rock, snow.
- **Water** (`water.js`): a shader with Fresnel reflection of a fake sky, a sun glint, ripples and a foam line.
  Shore fade comes from a baked 256x256 depth texture.
- **Forest** (`trees.js`): ~3,600 instanced low-poly pines that sway in the wind (vertex shader), plus boulders.
- **Cabin** (`cabin.js`): log walls from a canvas texture, gable roof, chimney with smoke, a porch lamp and window glow
  (point lights), firewood, a dock and a bobbing rowboat.
- **Waterfall** (`waterfall.js`): a ribbon that follows the terrain down a cliff, scrolling foam shader, mist sprites at the foot.
- **Flight** (`flight.js`): Catmull-Rom path through 14 keyframes. The camera follows it with damping, banks into turns
  (max ~9 degrees) and stays at least 9 m above terrain and treetops using a smoothed look-ahead floor.
- **Sound** (`audio.js`): Web Audio wind, lake, waterfall (louder as you approach) and random bird chirps.
- **Recording** (`recorder.js`): `canvas.captureStream` + `MediaRecorder` with the audio graph mixed in. Output is WebM,
  at the window's resolution (maximise the window or use a 1080p-sized window for 1080p video).

## Measured (headless simulation of the whole flight at 30 fps)

- minimum clearance above terrain: 10.7 m; frames inside a tree: 0
- max bank 8.6 degrees, max turn rate 66 degrees/s, peak vertical speed 26 m/s

## Known limits

- Stylised, not photoreal. Close to the ground (< 3 m) surfaces are plain, and the water is a shader, not a simulation.
- No mobile tuning. Shadows use a 4096 map that follows the view, so far shadows are soft.
- Tested in headless Chromium (software GL) only. The frame rate on a real GPU has not been measured.
- The sound is synthesised and has not been judged by ear.
