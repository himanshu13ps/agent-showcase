# 3D Mountain Lake Cabin — spec

One alpine scene, one static site, three.js only (loaded from a CDN import map). No build step, no asset files:
terrain, trees, cabin, water and sound are all generated in code.

## In scope
- **Phase 1 – scene:** procedural mountains (snow line, rock, forest), a lake with a shader surface and shoreline,
  instanced pines swaying in the wind, a log cabin with a dock, a boat, chimney smoke and a lit window,
  a waterfall with mist, a low golden-hour sun, haze. Orbit controls.
- **Phase 2 – drone take:** a smooth ~60 s guided flight (key `T`) that banks into turns and never clips the terrain,
  synthesised wind / water / bird sound (Web Audio), and a `Record` button (key `R`) that saves a WebM
  of the flight with sound, straight from the browser (MediaRecorder).

## Out of scope
- True-scale realism, close-up (< 3 m) detail, photoreal materials, video export pipeline (ffmpeg), mobile tuning,
  multiple scenes, a time-of-day system, physics.

## Budget rules
- Stylised look: flat-shaded low-poly props, smooth terrain, strong lighting and fog do the work.
- ~1,500 lines in total. Target 60 fps on a mid-range laptop.
- Visual review: at most 3 screenshots per phase. One commit per phase.

## Controls
drag = orbit, wheel = zoom, `T` = drone flight, `R` = record the flight, `M` = mute, `H` = hide hints.
