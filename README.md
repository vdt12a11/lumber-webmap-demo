# Hillside Lumber Camp (`lumber-webmap-demo`)

A procedural `480×270` 2D side-scrolling pixel-art platformer & interactive web map demo built with the **PixelCore** WebGL2 engine — featuring real-time noon hard shadows, 5-plane parallax depth, dynamic wind/water reflections, procedural Web Audio SFX, and a single-file shareable HTML build.

## Highlights
- **Real-Time 2D Lighting & Hard Noon Shadows:** Overhead noon sun key light (`elevation: 74°`) casting sharp contact occlusion and cast shadows across terraced hillside cliffs, sawmill eaves, stacked cut-log cylinders, and timber catwalks.
- **5-Plane Parallax World (`960×270`):**
  1. Crisp alpine noon sky & drifting cumulus clouds (`sky`).
  2. Pale blue-hazed distant mountain ridges (`far`).
  3. Pine-forested hillside with pivoting timber crane jib & hanging log sling (`mid`).
  4. Playable hillside camp with sawmill shed, one-way catwalk, ladder, stacked logs, and reflective runoff creek (`surface`).
  5. Foreground dark pine boughs & log-end framing (`fore`).
- **Playable Lumberjack Hero:** Controllable `24 px` character with left/right movement, jump, drop-through catwalks, ladder climbing, footstep sawdust bursts, and procedural Web Audio synth sound effects.
- **Single-File Distribution:** Includes a self-contained bundle at `dist/lumber-camp.html` with zero external image or audio dependencies.

## Running Locally
- **Quickest (Single File):** Open `dist/lumber-camp.html` directly in any WebGL2-capable browser (Chrome, Edge, Firefox).
- **Dev Mode (ES Modules):** Serve the project root with any local static server (e.g., `npx serve .` or `python -m http.server 8080`) and open `http://localhost:8080/`.
- **Autopilot Demo Mode:** Append `?demo=1` to the URL to watch the built-in autopilot traverse the camp.

## Controls
| Key | Action |
| :--- | :--- |
| `A` / `D` or `←` / `→` | Run Left / Right |
| `W` / `↑` / `Space` | Jump / Climb Ladder |
| `S` / `↓` | Climb Down / Drop Through One-Way Catwalk |

## Project Structure
```text
lumber-camp/
├── index.html               # Dev entry point
├── main.js                  # Hillside Lumber Camp scene, lighting, and hero setup
├── DECISIONS.md             # Art direction, lighting, and material design log
├── dist/
│   └── lumber-camp.html     # Self-contained single-file HTML build
├── engine/                  # PixelCore WebGL2 2D engine (paint, phys, anim, audio, world)
└── shots/                   # Rendered verification shots (albedo, normal, shadow, light)
```
