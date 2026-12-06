# Decisions — Hillside Lumber Camp (Noon Platformer)

- **Deliverable:** Side-scrolling 2D platformer game (`480×270` internal, integer-upscaled), single shareable HTML file (`dist/lumber-camp.html`) built via `build-single.mjs`, plus verified still shots and rigid-background check.
- **Budget:** 45 min focused build & look rounds.
- **Frame:** `480×270` (16:9-small, `S.k = 0.75`). Smallest thing that must read: the controllable lumberjack hero (`24 px` tall, ~8.9% of 270 px short side, with face, cap, plaid shirt, suspenders, boots, and swinging scarf/bandana) and timber plank courses (`4–5 px`). World width: `960×270` (2× screen wide) so the camera scrolls smoothly across the hillside camp.
- **Input:** Words only — *"A 480×270 side-scrolling platformer screen: a hillside lumber camp at noon with hard shadows, one controllable character, and a single HTML file I can share."*
- **Planes (back → front via `layerStack`):**
  1. `sky`: Bright crisp noon mountain sky (`#2f62a6` zenith → `#c4dff0` horizon). Lightest light belongs to sunlit clouds & sky horizon.
  2. `far` (`z: 0.92`, `parallax: 0.25`, high haze, low detail): Distant jagged alpine ridges & far conifer treeline silhouetted in pale blue-grey noon haze.
  3. `mid` (`z: 0.78`, `parallax: 0.50`, medium haze, medium detail): Mid-ground pine-forested hillside slopes, distant timber derrick / water tower silhouette, and a slow-pivoting crane jib arm (`createPart`) with a hanging log sling.
  4. `surface` (play plane, `z: 0.42–0.56`, `parallax: 1.0`, full detail, holds the darkest hard shadows): Stepped hillside terrain (earth & rocky cliff strata topped with sunlit grass/turf and woodchip yard), timber sawmill shed with pitched shingled roof & dark open doorway, elevated one-way timber catwalk & ladder, stacked cut-log piles (round cylinders), tree stumps with axe/chopping block, timber loading dock, and a shallow mountain runoff creek with live noon sky reflection (`createReflection`).
  5. `fore` (`z: 0.22`, `parallax: 1.12`, lit dark framing): Bottom-corner dark pine boughs and stacked foreground log ends framing the lower corners without obstructing the hero's action band.
- **Shapes:**
  - Terraced hillside earth & granite outcrop (stepped `parseGrid` collision terrain + broken `shapeEdge` wobble/step edges).
  - Sawmill shed: pitched timber roof (2 tilted `formPlane` faces + `formRidged` shingles), planked back wall (`occ: 0`) with dark open mill bay, support posts (`OCC_CAST`).
  - Stacked cut-log piles: clustered `shapeEllipse` / `shapeRect` horizontal & end-on logs (`formRound` cylinders, `OCC_CAST` so they cast hard noon shadows onto the ground & walls).
  - Elevated timber catwalk (`-` one-way tiles) + wooden ladder (`H` tiles) + stacked crates (`OCC_CAST`).
  - Mid-ground & far-ground jagged pine ridges (`shapeFn` + `createRecipe` pine trees with `stampSet` so no two pines are identical).
  - Foreground corner framing log/pine silhouettes (`shapePoly` + `shapeEdge`).
- **Forms:**
  - Ground earth: `formRelief` + top grass/soil crust `formPlane({ pitch: 62 })` so the high noon key lights tops brightly while rock faces stay in crisp half-light/shade.
  - Sawmill roof & crates: `formPlane` (tilted faces) + `formRidged` (corrugated/shingled roof) + `formBevel` (plank ends).
  - Logs & tree trunks & posts: `formRound({ of: 'cylinder' | 'cylinderX' })` for cylindrical noon highlights and hard underside shadow.
  - Back timber walls: `formFlat` with `courses`/`boards` pattern (`occ: 0`) so cast shadows from eaves, posts, and crates land sharply on them.
- **Materials:**
  - `TIMBER`: warm sun-bleached pine & cedar planks/logs (`boards` / `grain`), matte, `OCC_CAST` for solids/logs, `occ: 0` for back walls.
  - `ROOF`: weathered slate/cedar shingles (`courses`/`tiles`, `formRidged`), `OCC_CAST` so the eaves cast a crisp hard noon shadow down the shed wall.
  - `EARTH`: warm ochre dirt & grey-brown granite (`clumps`/`grain`, `occ: 255` for terrain).
  - `GRASS`: sunlit alpine meadow green (`clumps`, top crust of terrain + live `createBlades`).
  - `PINE`: deep cool forest evergreen (`clumps`/`streaks`, far/mid conifers).
  - `IRON`: dark forged steel for crane hooks, saw blade, hardware (`gloss: 0.35`).
  - `CREEK`: shallow reflective water strip (`reflect: 0.65, receive: 0.55, gloss: 0.45`).
- **Light (Noon Sun — OPEN):**
  - Key: high overhead noon sun (`keyLight({ azimuth: 78, elevation: 74 })`, crisp warm-white `[1.0, 0.96, 0.88]`, `intensity: 1.65`, `face: 0.48`, `cast: { floor: 0.16, floorFar: 0.48 }` for **hard, short, high-contrast noon shadows**!).
  - Fill: cool sky ambient (`near: [0.10, 0.12, 0.16]`, `far: [0.22, 0.26, 0.34]`) so shadows read cool blue-slate against warm sunlit wood and grass.
  - GI sky bounce (`gi.sky: [0.10, 0.13, 0.18]`, `skyBelow: 0.15`).
  - Fog: pale blue alpine noon haze (`fog.form: 0.6`) keeping far ridges modelled.
  - `litClamp: 1.08` so sunlit pale wood and clouds stay crisp without greying out.
  - Moving cloud cookie (`sun.cookie: { kind: 'cloud', contrast: 0.22, scale: 220, speed: 5 }`) for gentle living noon sunlight.
  - Baked contact occlusion (`bakeOcclusion`) on play and mid planes + baked cast shadow (`bakeCast`) on mid plane.
- **Motion:**
  - Shared wind field (`createWind` + `createField('wind')`) driving:
    - `far`: `createCloudDrift` bright noon cumulus clouds drifting across the sky.
    - `mid`: pivoting timber crane jib (`createPart`) + hanging log cable (`createPart` child).
    - `surface`: waving camp tarp/awning under the catwalk (`createWarp`, pinned top, reacts to hero), swaying alpine grass tufts (`createBlades`), shimmering runoff creek reflection (`createReflection` + ripple field), drifting sawdust motes (`createAmbience`), and woodchip/dust bursts on hero footsteps/landings/jumps (`bridgeLife` + `createFeel`).
  - Hero: full controllable platformer (`createPlatformer` + `createHero` lumberjack with red flannel shirt, denim overalls, wool cap, axe on back/belt, responsive left/right/jump/drop-through/ladder climb, plus `?demo=1` autopilot via `createPilot`).
- **Palette:** ≤ 128 colours total: `EARTH`, `GRASS`, `TIMBER`, `ROOF`, `PINE`, `IRON`, `SKIN`, `FLANNEL`, `SKY_CLOUD`, plus `mixRamps` for sunlit wood/earth/grass under cool fill so gradients never ring.
- **Sound:** Procedural Web Audio synth (`audio: { manifest: {} }`) for footsteps, jumps, landings, and ladder climbs.
- **Regions to check:**
  1. Sawmill shed roof & wall (hard noon eave shadow on plank wall).
  2. Stacked log pile & timber catwalk (cylindrical form + hard ground shadow).
  3. Hillside terraced earth & sunlit grass crust (top/face value separation).
  4. Far/mid alpine pine ridges (cool blue atmospheric depth & rigid parallax).
  5. Controllable lumberjack hero (readable at 1× and 4×, clear face/silhouette against sunlit background).
- **Out of scope:** Enemies, combat, dialogue, multi-level progression, external image/audio files.
