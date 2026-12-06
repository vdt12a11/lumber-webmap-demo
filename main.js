// @ts-check
// Hillside Lumber Camp at Noon — 480x270 side-scrolling platformer built purely with pixelcore.
//
// Planes: sky -> far (alpine peaks + clouds) -> mid (pine hillside + pivoting timber derrick)
//         -> surface (terraced hillside, sawmill shed, stacked log pile, catwalk, creek) -> fore (corner boughs)
// Light:  high overhead noon sun (hard short cast shadows, cool sky fill, pale blue alpine haze, moving cloud shadows)
// Hero:   controllable lumberjack (createPlatformer + createHero) with ladders, one-way catwalks, log-hoist ride & sound.

import {
  createApp, STEP, withUrlEnv, mergeEnv, setFrame,
  bakeScene, parseGrid, layerStack, Z, OCC_CAST,
  rampFrom, buildPalette, registerPalette, hexToLinear, mixRamps,
  valueNoise, hash1, clamp, createSprite,
  shapeRect, shapePoly, shapeEllipse, shapeOp, shapeEdge, shapeFn, shapeMask, shapeProfile,
  formFlat, formPlane, formRound, formBevel, formRidged, formRelief,
  patternOf, paintSurface, createRecipe, stampSet, bakeOcclusion, bakeCast, keyLight,
  createParticles, createTilemap, createMoverWorld, createPlatformer, createRide, createPilot,
  createCamera, createHero, createWind, createLife, bridgeLife, createCollider,
  defineEmitters, createBlades, createAmbience, createCloudDrift,
  createField, createPart, createWarp, createReflection,
  createUiTheme, panel, uiText, FACE_MIN_H,
} from './engine/pixelcore.js';

const FRAME = {
  width: 480, height: 270, // px:size
};
const S = setFrame(FRAME.width, FRAME.height), px = S.px;

// ---- 1. Noon Alpine Lumber Camp Palette (<= 160 colors total, hue-shifted dark -> light) ----------------------
const EARTH = rampFrom([0x1a1410, 0x3f3024, 0x73563c, 0xa8825a, 0xd8b88c], 11); // ochre hillside dirt & rock
const GRASS = rampFrom([0x162418, 0x2c4b28, 0x527d36, 0x89b348, 0xc7dc74], 10); // sunlit alpine meadow grass
const TIMBER = rampFrom([0x24150c, 0x52311b, 0x8a5832, 0xc48a52, 0xebc388], 12); // warm sawn pine & cedar logs
const ROOF = rampFrom([0x181c24, 0x353e4d, 0x5d6a7c, 0x8e9cae, 0xc5d0dc], 9);  // weathered slate roof shingles
const PINE = rampFrom([0x0d1a18, 0x1a332d, 0x2d5446, 0x4b7862, 0x7ba38c], 9);  // cool alpine conifers
const SKY_PAL = rampFrom([0x285698, 0x4478b8, 0x6c9ed2, 0x9bc4e4, 0xc8e2f2, 0xf2f7fa], 14); // smooth noon sky & clouds
const IRON = rampFrom([0x101318, 0x2a313b, 0x535e6d, 0x8a97a8, 0xcbd5e0], 6);  // forged crane iron & saw steel
const SKIN = rampFrom([0x3b1f14, 0x854f34, 0xc78962, 0xf2c29b, 0xffe4cc], 6);  // hero skin
const FLANNEL = rampFrom([0x380d0e, 0x781c1a, 0xb83228, 0xe86048, 0xffa68a], 6);  // lumberjack crimson plaid shirt
const DENIM = rampFrom([0x0e1826, 0x203552, 0x385980, 0x6288b0, 0x9ec0dc], 6);  // overalls & jeans
const TARP = rampFrom([0x2a2418, 0x61543a, 0x9c8b64, 0xd1c29a, 0xf2ead2], 6);  // canvas camp awning

const SUN_COLOR = [1.0, 0.96, 0.88];
const COOL_FILL = [0.11, 0.14, 0.20];
// In-between sunlit & cool-shadowed steps so large noon surfaces never band or ring
const SUN_MIX = mixRamps(
  [TIMBER.slice(2, 10), EARTH.slice(2, 9), GRASS.slice(2, 8), PINE.slice(1, 7)],
  [[0.45, 0.48, 0.56], [1.15, 1.10, 0.98]],
  { fill: COOL_FILL, steps: 6 }
);
registerPalette('lumber', buildPalette({
  ramps: [EARTH, GRASS, TIMBER, ROOF, PINE, SKY_PAL, IRON, SKIN, FLANNEL, DENIM, TARP, ...SUN_MIX],
}));

// ---- 2. Layer Stack (Noon Alpine Haze) -----------------------------------------------------------------------
const STACK = layerStack({
  planes: [
    { name: 'mid', z: 0.78 }, // parallax 0.50: pine-forested hillside & timber derrick
    { name: 'far', z: 0.92 }, // parallax 0.25: distant alpine peaks & clouds
  ],
  near: 1,                    // 'fore' corner framing boughs (z .14, parallax 1.1)
  haze: { color: [0.42, 0.54, 0.68], near: [0.22, 0.30, 0.42], to: 0.68 },
});

// ---- 3. Hillside Level Layout (960 x 270 -> 120 x 34 tiles of 8 px) ------------------------------------------
function makeLayout(W, H) {
  const cols = 120, rows = 34; // 960 x 272 world px (2x 480 view)
  /** @type {string[][]} */
  const g = Array.from({ length: rows }, () => Array(cols).fill('.'));
  const fill = (x0, y0, x1, y1, ch) => {
    for (let y = Math.max(0, y0); y < Math.min(rows, y1); y++)
      for (let x = Math.max(0, x0); x < Math.min(cols, x1); x++) g[y][x] = ch;
  };

  // Stepped hillside descending left -> right:
  // Upper west ridge (cols 0..17, ground row 21 = 168px)
  fill(0, 21, 18, rows, '#');
  // Mid-west chopping terrace (cols 18..29, ground row 24 = 192px)
  fill(18, 24, 30, rows, '#');
  // Central sawmill yard (cols 30..75, ground row 27 = 216px)
  fill(30, 27, 76, rows, '#');
  // East runoff bank (cols 76..86, ground row 29 = 232px)
  fill(76, 29, 87, rows, '#');
  // Mountain runoff creek bed (cols 87..102, bottom row 31 = 248px, shallow water surface at row 29)
  fill(87, 31, 103, rows, '#');
  // East loading dock & crane bluff (cols 103..120, ground row 26 = 208px)
  fill(103, 26, cols, rows, '#');

  // Timber ladders ('H') and elevated one-way catwalks ('-'):
  // Short ladder from chopping terrace to upper ridge (col 18)
  fill(18, 21, 19, 24, 'H');
  // Sawmill upper catwalk (row 20 = 160px, cols 34..54) + ladder (col 46)
  fill(34, 20, 55, 21, '-');
  fill(46, 20, 47, 27, 'H');
  // Stacked log-pile jumpable deck (row 23 = 184px, cols 58..69)
  fill(58, 23, 70, 24, '-');
  // Timber footbridge over the mountain creek (row 27 = 216px, cols 86..103)
  fill(86, 27, 103, 28, '-');
  // Ladder up to east loading bluff (col 102)
  fill(102, 26, 103, 29, 'H');

  const grid = parseGrid(g.map((r) => r.join('')));
  return {
    grid,
    worldW: cols * 8,
    worldH: rows * 8,
    spawn: { x: 188, y: 24 * 8 - 20 }, // planted squarely on mid-west chopping terrace, sawmill right ahead
    yardY: 27 * 8,             // 216 px
    westY: 24 * 8,             // 192 px
    ridgeY: 21 * 8,            // 168 px
    bankY: 29 * 8,             // 232 px
    dockY: 26 * 8,             // 208 px
    catwalk: { x: 34 * 8, y: 20 * 8, w: 21 * 8 },
    shed: { x: 256, y: 112, w: 176, h: 104, doorX: 322, doorW: 38, doorH: 44 },
    logPile: { x: 58 * 8, y: 27 * 8, w: 12 * 8, topY: 23 * 8 },
    creek: { x: 87 * 8, y: 29 * 8 + 2, w: 16 * 8, h: 14 },
    ladders: [
      { x: 18 * 8, y0: 21 * 8, y1: 24 * 8 },
      { x: 46 * 8, y0: 20 * 8, y1: 27 * 8 },
      { x: 102 * 8, y0: 26 * 8, y1: 29 * 8 },
    ],
    ridePath: [[580, 172], [668, 172]], // suspended timber hoist shuttle between log pile and creek
    derrick: { x: 356, y: 164 },       // mid-layer px for crane tower
    wellX: Math.round((W + (cols * 8 - W) * 0.25) * 0.62),
  };
}

// ---- 4. Recipes & Procedural Surface Painters ----------------------------------------------------------------
const woodMat = (body, kind, cell, seed, more) => ({
  ramp: TIMBER, body, pattern: patternOf(kind, { cell, seed }), wear: 0.28, seed, ...more,
});

// Pine tree recipe: every tree varies in width, height, lean, tier droop and tone (never stamped twice)
const pineRecipe = createRecipe((v, R) => {
  const parts = [];
  const trunkW = 0.11;
  parts.push({
    shape: shapeRect(...R.box(-trunkW, 0, trunkW, 0.28)),
    form: formRound({ of: 'cylinder', box: R.box(-trunkW, 0, trunkW, 0.28) }),
    material: R.mat({ ramp: TIMBER, body: 2, occ: 0 }),
  });
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t0 = 0.16 + i * 0.20;
    const t1 = Math.min(1.0, t0 + 0.34);
    const hw = (0.50 - i * 0.10) * (0.9 + v.spread * 0.2);
    const droop = v.droop * 0.05;
    const poly = shapeEdge(
      shapePoly(R.pts([-hw, t0 - droop, 0, t1, hw, t0 - droop, 0, t0 + 0.04])),
      { kind: 'step', amp: 2, cell: 5, seed: Math.round(R.rnd('tier' + i) * 999) }
    );
    parts.push({
      shape: poly,
      form: formRound({ of: 'cone', box: [poly.x, poly.y, poly.w, poly.h], light: [-0.25, -0.97], tilt: [0.75, -0.45] }),
      material: R.mat({ ramp: PINE, body: 2 + (i > 1 ? 1 : 0), pattern: patternOf('clumps', { cell: [6, 5], seed: i + 11 }), occ: 0 }),
    });
  }
  return parts;
}, { spread: [-0.4, 0.6], droop: [0, 1] }, { size: [34, 74] });

/** Paint a 3D oblique wooden crate or timber block with formPlane top/side and OCC_CAST */
function paintCrate(pb, x, y, w, h, z, seed, occ = OCC_CAST) {
  const ex = Math.round(w * 0.30), ey = Math.round(w * 0.20);
  const front = shapeRect(x, y, w, h);
  paintSurface(pb, front, formBevel(front, { width: 1 }), woodMat(4, 'boards', [18, 4], seed, { occ }), { z });
  // Sunlit top face
  paintSurface(
    pb,
    shapePoly([x, y, x + w, y, x + w + ex, y - ey, x + ex, y - ey]),
    formPlane({ origin: [x, y], axes: [1, 0, -ex / w, ey / w], normal: [0, -0.9] }),
    woodMat(6, 'boards', [18, 4], seed + 1, { occ }),
    { z }
  );
  // Shaded right face
  paintSurface(
    pb,
    shapePoly([x + w, y, x + w + ex, y - ey, x + w + ex, y + h - ey, x + w, y + h]),
    formPlane({ origin: [x + w, y], axes: [ex / w, -ey / w, 0, 1], normal: [0.75, 0] }),
    woodMat(3, 'boards', [12, 4], seed + 2, { occ }),
    { z }
  );
}

/** Paint a horizontal stacked log with round bark body + bevelled cut-end grain */
function paintLog(pb, x, y, w, r, z, seed) {
  const body = shapeEdge(shapeRect(x, y - r, w, r * 2), { kind: 'wobble', amp: 1, cell: 12, seed });
  paintSurface(
    pb, body,
    formRound({ of: 'cylinderX', box: [x, y - r, w, r * 2], light: [-0.22, -0.97], tilt: [0.85, -0.6] }),
    { ramp: TIMBER, body: 3, pattern: patternOf('grain', { cell: [22, 3], seed }), wear: 0.25, occ: OCC_CAST, seed },
    { z }
  );
  // Bright pale cut end-grain disc on the right end
  const end = shapeEllipse(x + w, y, Math.max(2, Math.round(r * 0.55)), r);
  paintSurface(
    pb, end,
    formBevel(end, { width: 1 }),
    { ramp: TIMBER, body: 8, pattern: patternOf('clumps', { cell: [3, 3], seed: seed + 5 }), occ: OCC_CAST, seed },
    { z: z - 0.004 }
  );
}

/** Paint a vertical timber ladder matching the collision grid */
function paintLadder(pb, x, y0, y1) {
  pb.brush({ z: Z.PROP - 0.01, occ: 0 });
  pb.rect(x + 1, y0, 2, y1 - y0, TIMBER[3]);
  pb.rect(x + 6, y0, 2, y1 - y0, TIMBER[3]);
  for (let y = y0 + 3; y < y1 - 1; y += 6) {
    pb.rect(x + 2, y, 5, 2, TIMBER[6]);
  }
}

function bake(L, seed, view) {
  const baked = bakeScene({
    seed, view, grid: L.grid,
    layers: STACK.layers,
    stages: [
      // ---- FAR PLANE: Distant Alpine Peaks & High Conifer Ridge (rigid in far-layer px) ----
      {
        name: 'far', paint(ctx) {
          const F = ctx.layers.far, detail = STACK.planes[1].detail;
          // Back alpine peaks (higher on left to echo the hillside slope)
          const peakTop = new Int16Array(F.w);
          for (let x = 0; x < F.w; x++) {
            const slope = 0.56 - (x / F.w) * 0.18;
            const n1 = 0.16 * valueNoise(x * 0.009, 1, seed);
            const n2 = 0.06 * valueNoise(x * 0.032, 4, seed);
            peakTop[x] = Math.round(F.h * (1 - (slope + n1 + n2)));
          }
          const peaks = shapeFn(0, 0, F.w, F.h, (x, y) => (y >= peakTop[x] ? 1 : 0));
          paintSurface(
            F, peaks,
            formRelief({ shape: peaks, round: 28, bumps: [[0.014, 12], [0.045, 5]], seed }),
            { ramp: ROOF, body: 4, detail, seed }
          );
          // Closer forested ridge band on the far plane
          const treeTop = new Int16Array(F.w);
          for (let x = 0; x < F.w; x++) {
            const slope = 0.36 - (x / F.w) * 0.14;
            const jagged = 0.04 * valueNoise(x * 0.18, 9, seed); // jagged pine crown line
            treeTop[x] = Math.round(F.h * (1 - (slope + 0.07 * valueNoise(x * 0.02, 2, seed) + jagged)));
          }
          const ridge = shapeFn(0, 0, F.w, F.h, (x, y) => (y >= treeTop[x] ? 1 : 0));
          paintSurface(
            F, ridge,
            formRelief({ shape: ridge, round: 16, bumps: [[0.025, 8]], seed: seed + 3 }),
            { ramp: PINE, body: 4, detail, seed: seed + 3 },
            { z: STACK.planes[1].z - 0.02 }
          );
        },
      },

      // ---- MID PLANE: Pine-forested Hillside Slopes & Timber Derrick Tower ----
      {
        name: 'mid', paint(ctx) {
          const M = ctx.layers.mid, detail = STACK.planes[0].detail;
          // Rolling hillside slope descending left -> right
          const hillTop = new Int16Array(M.w);
          for (let x = 0; x < M.w; x++) {
            const slope = 0.42 - (x / M.w) * 0.19;
            const bump = 0.06 * valueNoise(x * 0.016, 7, seed) + 0.025 * valueNoise(x * 0.055, 2, seed);
            hillTop[x] = Math.round(M.h * (1 - (slope + bump)));
          }
          const hill = shapeFn(0, 0, M.w, M.h, (x, y) => (y >= hillTop[x] ? 1 : 0));
          paintSurface(
            M, hill,
            formRelief({ shape: hill, round: 20, bumps: [[0.02, 10], [0.06, 4]], seed: seed + 12 }),
            { ramp: GRASS, body: 3, pattern: patternOf('clumps', { cell: [16, 10], seed: seed + 12 }), detail, seed: seed + 12 }
          );
          // Scattered mid-ground pine trees via recipe (each instance uniquely varied)
          const places = [];
          for (let x = 18; x < M.w - 20; x += 30 + Math.round(hash1(x, seed) * 26)) {
            if (Math.abs(x - L.derrick.x) < 32) continue; // keep derrick silhouette clean
            places.push({ x, y: hillTop[Math.min(M.w - 1, x)] + 10 });
          }
          stampSet(M, pineRecipe, places, { seed: seed + 20, z: STACK.planes[0].z - 0.015, detail });

          // Mid-ground timber derrick / crane mast (the pivoting boom arm attaches to this in createWorld)
          const dx = L.derrick.x, dy = L.derrick.y;
          const mast = shapeRect(dx - 3, dy - 72, 6, 86);
          paintSurface(M, mast, formRound({ of: 'cylinder', box: [dx - 3, dy - 72, 6, 86] }),
            woodMat(3, 'boards', [6, 16], seed + 30, { detail, occ: 0 }), { z: STACK.planes[0].z - 0.025 });
          // A-frame support struts
          const strutL = shapePoly([dx - 18, dy + 14, dx - 3, dy - 42, dx, dy - 42, dx - 14, dy + 14]);
          const strutR = shapePoly([dx + 18, dy + 14, dx + 3, dy - 42, dx, dy - 42, dx + 14, dy + 14]);
          paintSurface(M, strutL, formFlat(), woodMat(2, 'none', [8, 8], seed + 31, { detail, occ: 0 }), { z: STACK.planes[0].z - 0.024 });
          paintSurface(M, strutR, formFlat(), woodMat(2, 'none', [8, 8], seed + 32, { detail, occ: 0 }), { z: STACK.planes[0].z - 0.024 });
          // Distant log-cabin bunkhouse silhouette on the left mid-hill
          const cx = 112, cy = hillTop[112] + 4;
          paintSurface(M, shapeRect(cx, cy - 22, 46, 26), formFlat(),
            woodMat(3, 'boards', [18, 4], seed + 40, { detail, occ: 0 }), { z: STACK.planes[0].z - 0.02 });
          paintSurface(M, shapePoly([cx - 5, cy - 20, cx + 23, cy - 35, cx + 51, cy - 20]),
            formPlane({ origin: [cx + 23, cy - 35], pitch: 48 }),
            { ramp: ROOF, body: 3, detail, occ: 0 }, { z: STACK.planes[0].z - 0.022 });

          bakeOcclusion(M);
          bakeCast(M, { dir: [0.22, 0.97], reach: 16 });
        },
      },

      // ---- PLAY PLANE: Terraced Hillside, Sawmill Shed, Log Piles, Catwalks & Creek ----
      {
        name: 'surface', paint(ctx) {
          const P = ctx.layers.surface, s = /** @type {NonNullable<typeof ctx.surface>} */ (ctx.surface);

          // 1. Terraced hillside earth & granite rock body (occ 255 -> solid ground)
          const body = shapeMask(s.solid, s.w, s.h);
          paintSurface(
            P, body,
            formRelief({ surface: s, round: 7, bumps: [[0.024, 9], [0.07, 4]], seed }),
            { ramp: EARTH, body: 4, pattern: patternOf('clumps', { cell: [18, 8], seed: seed + 1 }), wear: 0.3, occ: 255, seed: seed + 1 },
            { z: Z.SURFACE }
          );
          // Sunlit alpine grass & sawdust-dusted top crust (faces UP toward the noon sun!)
          const crust = shapeFn(0, 0, s.w, s.h, (x, y) => (s.solid[y * s.w + x] && s.up[y * s.w + x] <= 3 ? 1 : 0));
          paintSurface(
            P, crust,
            formPlane({ pitch: 64 }),
            { ramp: GRASS, body: 6, pattern: patternOf('clumps', { cell: [10, 4], seed: seed + 2 }), occ: 255, seed: seed + 2 },
            { z: Z.SURFACE, ztest: false }
          );
          // Sawdust & woodchip yard patch right in front of the sawmill (warm pale timber floor)
          const yardDust = shapeRect(248, L.yardY, 210, 4);
          paintSurface(
            P, yardDust, formPlane({ pitch: 66 }),
            { ramp: TIMBER, body: 7, pattern: patternOf('clumps', { cell: [8, 3], seed: seed + 4 }), occ: 255, seed: seed + 4 },
            { z: Z.SURFACE, ztest: false }
          );
          // Timber retaining walls at the hillside step drops (x=140 and x=236)
          for (const [rx, ry, rh] of [[140, L.ridgeY, 28], [236, L.westY, 28], [820, L.dockY, 32]]) {
            paintSurface(
              P, shapeRect(rx, ry, 6, rh),
              formRidged(formFlat(), { along: 'v', period: 5, profile: 'round' }),
              woodMat(3, 'boards', [6, 5], seed + rx, { occ: 255 }),
              { z: Z.SURFACE - 0.005 }
            );
          }

          // 2. Shallow mountain runoff creek (reflective water strip in the east hollow)
          const C = L.creek;
          paintSurface(
            P, shapeRect(C.x, C.y, C.w, C.h), formFlat(),
            { ramp: SKY_PAL, body: 2, occ: 0, light: { reflect: 0.72, receive: 0.55, gloss: 0.45 } },
            { z: Z.SURFACE - 0.002, ztest: false }
          );

          // 3. Standing background pine trees on the west ridge (Z.WALL, occ 0 so they frame the hillside)
          stampSet(P, pineRecipe, [
            { x: 34, y: L.ridgeY + 2 },
            { x: 86, y: L.ridgeY + 2 },
            { x: 132, y: L.ridgeY + 2 },
            { x: 890, y: L.dockY + 2 },
          ], { seed: seed + 55, z: Z.WALL + 0.02, detail: 0.9 });

          // 4. Timber Sawmill Shed (centerpiece of the camp)
          const sh = L.shed;
          // Back plank wall (occ 0 so hard noon shadows from the eaves & posts land right on it!)
          const backWall = shapeOp(
            shapeRect(sh.x + 6, sh.y + 24, sh.w - 12, sh.h - 24),
            shapeRect(sh.doorX, sh.y + sh.h - sh.doorH, sh.doorW, sh.doorH),
            'sub'
          );
          paintSurface(
            P, backWall,
            formFlat({ origin: [sh.x, sh.y] }),
            woodMat(5, 'boards', [22, 6], seed + 60, { occ: 0 }),
            { z: Z.WALL }
          );
          // Dark shadowed sawmill interior bay
          P.brush({ z: Z.WALL + 0.03, occ: 0 });
          P.rect(sh.doorX, sh.y + sh.h - sh.doorH, sh.doorW, sh.doorH, TIMBER[0]);
          // Circular steel saw blade peeking inside the mill bay
          const saw = shapeEllipse(sh.doorX + 18, sh.y + sh.h - 10, 10, 10);
          paintSurface(P, saw, formBevel(saw, { width: 1 }),
            { ramp: IRON, body: 3, occ: 0, light: { gloss: 0.5 } }, { z: Z.WALL + 0.01 });
          // Heavy timber support posts along the shed front (OCC_CAST -> cast hard noon shadows onto the wall!)
          for (const pxPost of [sh.x + 8, sh.x + 56, sh.x + 114, sh.x + sh.w - 14]) {
            const postBox = [pxPost, sh.y + 24, 6, sh.h - 24];
            paintSurface(
              P, shapeRect(postBox[0], postBox[1], postBox[2], postBox[3]),
              formRound({ of: 'cylinder', box: postBox }),
              woodMat(4, 'grain', [6, 18], seed + pxPost, { occ: OCC_CAST }),
              { z: Z.PROP }
            );
          }
          // Pitched Shingled Sawmill Roof (2 tilted formPlane faces + formRidged courses + OCC_CAST for crisp eave shadow!)
          const ridgeX = sh.x + Math.round(sh.w * 0.48), ridgeY = sh.y;
          const roofL = shapeEdge(
            shapePoly([sh.x - 10, sh.y + 26, ridgeX, ridgeY, ridgeX, sh.y + 26]),
            { kind: 'step', amp: 2, cell: 8, sides: 'bottom', seed: seed + 61 }
          );
          const roofR = shapeEdge(
            shapePoly([ridgeX, ridgeY, sh.x + sh.w + 10, sh.y + 26, ridgeX, sh.y + 26]),
            { kind: 'step', amp: 2, cell: 8, sides: 'bottom', seed: seed + 62 }
          );
          paintSurface(
            P, roofL,
            formRidged(formPlane({ origin: [ridgeX, ridgeY], pitch: 52, yaw: 18 }), { along: 'v', period: 5, profile: 'step' }),
            { ramp: ROOF, body: 5, pattern: patternOf('courses', { cell: [14, 5], seed: seed + 61 }), occ: OCC_CAST, seed: seed + 61 },
            { z: Z.PROP - 0.02 }
          );
          paintSurface(
            P, roofR,
            formRidged(formPlane({ origin: [ridgeX, ridgeY], pitch: 50, yaw: -24 }), { along: 'v', period: 5, profile: 'step' }),
            { ramp: ROOF, body: 4, pattern: patternOf('courses', { cell: [14, 5], seed: seed + 62 }), occ: OCC_CAST, seed: seed + 62 },
            { z: Z.PROP - 0.02 }
          );
          // Sunlit fascia timber beam right under the eaves
          paintSurface(
            P, shapeRect(sh.x - 8, sh.y + 24, sh.w + 16, 4),
            formBevel(shapeRect(sh.x - 8, sh.y + 24, sh.w + 16, 4), { width: 1 }),
            woodMat(5, 'boards', [24, 4], seed + 63, { occ: OCC_CAST }),
            { z: Z.PROP - 0.025 }
          );

          // 5. Elevated One-Way Timber Catwalk & Footbridge planks
          const cw = L.catwalk;
          paintSurface(
            P, shapeRect(cw.x, cw.y, cw.w, 4),
            formPlane({ pitch: 55 }),
            woodMat(6, 'boards', [16, 4], seed + 70, { occ: OCC_CAST }),
            { z: Z.PROP - 0.015 }
          );
          // Catwalk handrail posts (occ 0)
          P.brush({ z: Z.WALL - 0.02, occ: 0 });
          for (let rx = cw.x + 4; rx <= cw.x + cw.w - 4; rx += 24) P.rect(rx, cw.y - 12, 2, 12, TIMBER[3]);
          P.rect(cw.x + 4, cw.y - 11, cw.w - 8, 2, TIMBER[5]);

          // Footbridge over the mountain creek (cols 86..103, y = 216)
          const bx = 86 * 8, by = 27 * 8, bw = 17 * 8;
          paintSurface(
            P, shapeRect(bx, by, bw, 4),
            formPlane({ pitch: 58 }),
            woodMat(6, 'boards', [12, 4], seed + 72, { occ: OCC_CAST }),
            { z: Z.PROP - 0.015 }
          );
          // Bridge pier pilings into the creek
          for (const pxPier of [bx + 10, bx + 64, bx + bw - 14]) {
            paintSurface(
              P, shapeRect(pxPier, by + 4, 5, 30),
              formRound({ of: 'cylinder', box: [pxPier, by + 4, 5, 30] }),
              woodMat(3, 'grain', [5, 14], seed + pxPier, { occ: 0 }),
              { z: Z.WALL }
            );
          }

          // 6. Massive Stacked Cut-Log Pile (right of sawmill, x = 464..560)
          const lp = L.logPile;
          // Bottom row (3 long logs)
          paintLog(P, lp.x + 2, lp.y - 6, 38, 6, Z.PROP, seed + 80);
          paintLog(P, lp.x + 44, lp.y - 6, 42, 6, Z.PROP, seed + 81);
          // Second row
          paintLog(P, lp.x + 6, lp.y - 17, 42, 6, Z.PROP - 0.006, seed + 82);
          paintLog(P, lp.x + 50, lp.y - 17, 36, 6, Z.PROP - 0.006, seed + 83);
          // Top row (forms the jumpable one-way deck at y = 184)
          paintLog(P, lp.x + 12, lp.y - 27, 70, 5, Z.PROP - 0.012, seed + 84);

          // 7. Chopping Stump, Crates & West/East Camp Props (OCC_CAST -> crisp noon shadows!)
          // Wide tree stump on west chopping terrace (x = 166, y = 192)
          const stump = shapeProfile(174, L.westY - 13, 13, (t) => 7 + 4 * t * t);
          paintSurface(P, stump, formRound({ of: 'cylinder', box: [stump.x, stump.y, stump.w, stump.h] }),
            woodMat(4, 'grain', [8, 12], seed + 90, { occ: OCC_CAST }), { z: Z.PROP });
          // Pale fresh-cut stump top
          paintSurface(P, shapeEllipse(174, L.westY - 13, 7, 2), formPlane({ pitch: 70 }),
            { ramp: TIMBER, body: 9, occ: OCC_CAST }, { z: Z.PROP - 0.005 });

          // Stacked supply crates on west terrace, yard, and east loading dock
          paintCrate(P, 206, L.westY - 14, 14, 14, Z.PROP, seed + 91);
          paintCrate(P, 434, L.yardY - 18, 18, 18, Z.PROP, seed + 92);
          paintCrate(P, 846, L.dockY - 18, 20, 18, Z.PROP, seed + 93);
          paintCrate(P, 870, L.dockY - 14, 16, 14, Z.PROP, seed + 94);
          paintCrate(P, 852, L.dockY - 32, 14, 14, Z.PROP - 0.006, seed + 95);

          // 8. Ladders matching collision 'H' tiles
          for (const lad of L.ladders) paintLadder(P, lad.x, lad.y0, lad.y1);

          // 9. Contact & crevice ambient occlusion across the play plane
          bakeOcclusion(P, { reach: 6 });
        },
      },

      // ---- FOREGROUND FRAMING: Dark Pine Boughs tucked into bottom corners ----
      {
        name: 'fore', paint(ctx) {
          const N = ctx.layers.fore;
          const w = Math.round(N.w * 0.11), tall = Math.round(N.h * 0.19);
          for (const [x0, x1] of [[-4, w], [N.w + 4, N.w - w]]) {
            const bough = shapeEdge(
              shapePoly([x0, N.h, x0, N.h - tall, (x0 + x1) * 0.5, N.h - tall * 0.55, x1, N.h - 4, x1, N.h]),
              { kind: 'step', sides: 'top', amp: 6, cell: 7, seed: seed + 120 }
            );
            paintSurface(N, bough, formFlat(), { ramp: PINE, body: 0, light: { unlit: true } });
          }
        },
      },
    ],
  });

  // Moving painted sprites (lifted/moved in whole px inside their own layers):
  // 1. Mid-plane crane boom arm & hanging log bundle
  const zM = STACK.planes[0].z - 0.028;
  const boom = createSprite(48, 5, { z: zM });
  paintSurface(boom, shapeRect(0, 0, boom.w, boom.h), formRound({ of: 'cylinderX', box: [0, 0, boom.w, boom.h] }),
    woodMat(5, 'boards', [16, 3], seed + 130, { occ: 0 }));
  const sling = createSprite(14, 10, { z: zM });
  paintSurface(sling, shapeRect(0, 4, 14, 6), formRound({ of: 'cylinderX', box: [0, 4, 14, 6] }),
    woodMat(4, 'grain', [14, 3], seed + 131, { occ: 0 }));
  sling.brush({ z: zM, occ: 0 }); sling.rect(6, 0, 2, 5, IRON[1]);

  // 2. Canvas camp tarp / awning hanging under the sawmill catwalk (warps in wind + reacts to hero)
  const tarp = createSprite(36, 26, { z: Z.WALL - 0.015 });
  const cloth = shapeEdge(shapeRect(0, 0, tarp.w, tarp.h), { kind: 'scallop', sides: 'bottom', amp: 3, cell: 9, seed: seed + 132 });
  paintSurface(tarp, cloth, formRidged(formFlat(), { along: 'v', period: 7, profile: 'round' }),
    { ramp: TARP, body: 3, pattern: patternOf('streaks', { cell: [3, 18], seed: seed + 132 }), wear: 0.15, occ: 0, light: { transl: 0.35 } });

  return { baked, art: { boom, sling, tarp } };
}

// ---- 5. Noon Sun Light Environment (High overhead key, hard short shadows, cool alpine sky fill) --------------
const KEY = keyLight({ azimuth: 76, elevation: 72 }); // high noon sun slightly from left-overhead; short hard shadows fall right-down
const ENV = withUrlEnv(STACK.apply(mergeEnv({
  palette: 'lumber',
  sky: { top: hexToLinear(0x285698), bottom: hexToLinear(0xc8e2f2) },
  ambient: { near: [0.11, 0.13, 0.17], far: [0.18, 0.22, 0.29] },
  sun: {
    color: SUN_COLOR,
    intensity: 1.44,
    wrap: 0.85,
    face: 0.50, // faces looking at camera get half-light so sunlit tops & hard shadows pop!
    cast: { floor: 0.14, floorFar: 0.46 }, // hard, deep noon cast shadows
    cookie: { kind: 'cloud', contrast: 0.20, scale: 220, speed: 5 },
  },
  gi: { sky: [0.09, 0.12, 0.17], skyBelow: 0.15, emissiveGain: 1.4 },
  rim: { plane: true, width: 2, color: [1.0, 0.96, 0.85], gain: 0.9 },
  areas: [],
  fog: { near: [0.22, 0.29, 0.40], far: [0.46, 0.56, 0.70], start: 0.48, density: 0.86, form: 0.62 },
  bloom: { threshold: 1.05, intensity: 0.65, radius: S.len(6), halo: 0.08, quant: 0.05 },
  grade: { dither: 0.035, ditherFar: 0 },
  frame: [0.025, 0.038, 0.035],
  toe: [0.018, 0.022, 0.032, 5],
  actorLight: [0.18, 0.20, 0.24],
  litClamp: 1.08,
}, KEY)));
Object.assign(ENV.sun.cookie, { scale: S.len(ENV.sun.cookie.scale), speed: S.len(ENV.sun.cookie.speed) });
const makeEnv = (wellX) => Object.assign(ENV, { well: { x: wellX, parallax: STACK.depth.PARALLAX.FAR } });

// ---- 6. Controllable Lumberjack Hero + Living World ----------------------------------------------------------
const HERO_H = Math.max(FACE_MIN_H, px(30)); // 24 px tall: readable face, flannel shirt, overalls, boots & bandana
const HERO_RIG = createHero({
  H: HERO_H,
  skin: SKIN,
  top: FLANNEL,
  legs: DENIM,
  hair: EARTH.slice(0, 4),
  brow: EARTH[0],
  outline: EARTH[0],
  head: 0.30,
  belt: true,
  z: Z.HERO,
  name: 'lumberjack',
  face: true,
  states: { runSpeed: S.len(85) },
  cloth: { joint: 'neck', ramp: TARP, n: 6 },
  ground: () => HERO_GROUND_Y,
});
let HERO_GROUND_Y = 192;
const HEAD_PT = new Float64Array(2);

// World reaction table (dust & woodchips on jumps, landings, turns)
const BRIDGE = {
  jump: { puff: [px(20), S.len(55), 0.25], burst: ['leaves', 6, -90] },
  land: { puff: [px(26), S.len(70), 0.30], burst: ['dust', 8, -90] },
  step: { disturb: [px(8), S.len(50)] },
};

function createWorld(L, B, seed, W, H, events) {
  const wind = createWind({ x: S.len(9), gust: S.len(14), seed });
  const ps = createParticles({ capacity: 384, seed });
  const emit = defineEmitters(ps, {
    dust: { colors: [EARTH[8], EARTH[6], TIMBER[8]] },
    leaves: { colors: [TIMBER[10], TIMBER[8], TIMBER[6]] },
  });
  const tilemap = createTilemap(L.grid, { walls: false });
  const col = createCollider({ tilemap, rects: [[L.shed.x, L.shed.y + 24, L.shed.w, 4]] });
  const life = createLife({ wind, particles: ps, events, collider: col, emit, view: [W, H], seed });

  const mid = B.baked.buffers.mid, play = B.baked.buffers.surface;
  const air = life.add(createField('wind', { amp: 2 }));
  const creekRipple = life.add(createField('ripple', { x: L.creek.x, w: L.creek.w, y: L.creek.y, swell: 1 }));

  // Mid-plane pivoting timber derrick boom & hanging log sling (rigid on mid plane)
  const boom = life.add(createPart({
    layer: mid, name: 'mid', art: B.art.boom,
    x: L.derrick.x, y: L.derrick.y - 68, pivot: [4, 2], angles: 24, plane: STACK.planes[0],
  }));
  boom.follow((/** @type {number} */ t) => 12 * Math.sin(t * 0.55) - 10, { f: 0.7, z: 0.5 });
  const sling = life.add(createPart({
    layer: mid, name: 'mid', art: B.art.sling,
    parent: boom, at: [42, 2], pivot: [7, 0], angles: 16, inherit: false,
  }));
  sling.follow(air, { f: 0.85, z: 0.16, gain: 4.5, drag: 0.25 });

  // Waving canvas camp awning pinned under the sawmill catwalk (reacts to hero passing underneath)
  const tarp = life.add(createWarp({
    layer: play, name: 'surface', art: B.art.tarp,
    x: L.catwalk.x + 8, y: L.catwalk.y + 4, field: air, pin: 'top', amp: 3, gain: 1.3, react: { reach: 16 },
  }));

  // Live reflection in the mountain runoff creek
  const C = L.creek;
  const mirror = life.add(createReflection({
    line: C.y, x: C.x, y: C.y, w: C.w, h: C.h, onMat: true, field: creekRipple, alpha: 0.75, fade: 0.35, seed,
  }));

  // Swaying sunlit alpine grass tufts along the hillside terraces
  life.add(createBlades({ x: 16, y: L.ridgeY, w: 112, colors: GRASS.slice(4, 9), preset: 'grass', seed: seed + 1 }));
  life.add(createBlades({ x: 148, y: L.westY, w: 84, colors: GRASS.slice(4, 9), preset: 'grass', seed: seed + 2 }));
  life.add(createBlades({ x: 564, y: L.yardY, w: 42, colors: GRASS.slice(4, 9), preset: 'grass', seed: seed + 3 }));
  life.add(createBlades({ x: 616, y: L.bankY, w: 72, colors: GRASS.slice(4, 9), preset: 'grass', seed: seed + 4 }));

  // Floating sunlit sawdust motes around the sawmill yard
  const amb = life.add(createAmbience(ps, [
    { source: 'box', x: 256, y: 120, w: 220, h: 92, emit: 'motes', colors: [TIMBER[10], TARP[4]], rate: 6 },
  ], { seed }));

  // Bright cumulus noon clouds drifting across the far alpine sky
  life.add(createCloudDrift({
    x: 0, y: 12, w: W * 2, h: 52, count: 10, speed: S.len(5), kind: 'mix', size: [26, 62],
    colors: [SKY_PAL[3], SKY_PAL[4], SKY_PAL[6]], plane: STACK.planes[1], seed,
  }));

  const bridge = bridgeLife(events, life, BRIDGE);
  const dispose = () => { bridge.dispose(); sling.remove(); boom.remove(); tarp.remove(); };
  return { wind, ps, col, life, amb, creekRipple, mirror, dispose };
}

function createSim(L, B, app) {
  const W = app.width, H = app.height, seed = app.seed;
  const demoMode = Boolean(app.param('demo', false));
  const EV = { x: 0, y: 0, dir: 1 };

  const sim = {
    world: /** @type {ReturnType<typeof createWorld>} */ (/** @type {any} */ (null)),
    moverWorld: /** @type {any} */ (null),
    hero: /** @type {any} */ (null),
    hoist: /** @type {any} */ (null),
    pilot: /** @type {any} */ (null),
    cam: createCamera({ viewW: W, viewH: H, seed }),
    stepDist: 0,
    lastX: L.spawn.x,

    reset() {
      if (sim.world) sim.world.dispose();
      ENV.areas.length = 0;
      sim.world = createWorld(L, B, seed, W, H, app.events);

      const tilemap = createTilemap(L.grid, { walls: true });
      sim.moverWorld = createMoverWorld(tilemap);
      // Moving timber hoist platform between the stacked log pile and the creek bank
      sim.hoist = createRide(sim.moverWorld, {
        path: L.ridePath, w: 28, h: 5, speed: 34, wait: 0.9, start: 'auto',
        bob: { amp: 1, period: 2.8 }, dip: 1.5,
      });

      sim.hero = createPlatformer(sim.moverWorld, L.spawn.x, L.spawn.y, {
        feel: {
          BODY_W: 10, BODY_H: 20,
          RUN_MAX: 95, RUN_ACCEL: 680, RUN_DECEL: 760,
          JUMP_SPEED: 225, GRAVITY: 680, FALL_GRAVITY: 880,
        },
        onEvent: (type, e) => {
          app.events.emit(type, e);
          if (app.audio) {
            if (type === 'jump') app.audio.play('jump', { x: e.x, y: e.y, gain: 0.45 });
            else if (type === 'land') app.audio.play('step', { x: e.x, y: e.y, gain: e.hard ? 0.55 : 0.3 });
          }
        },
      });

      // Autopilot route when running with ?demo=1
      sim.pilot = createPilot(sim.hero, [
        { to: 268 },
        { to: 372 },
        { climb: 'up', x: 372 },
        { to: 310 },
        { wait: 0.4 },
        { to: 492 },
        { to: 620 },
      ]);

      // Idle input for settling frame 0 so hero.anim has valid world coordinates immediately
      const IDLE_INPUT = { down: () => false, pressed: () => false, buffered: () => false, consume: () => { }, axisX: () => 0, axisY: () => 0 };
      sim.hero.update(STEP, IDLE_INPUT);

      HERO_GROUND_Y = sim.hero.anim.y;
      HERO_RIG.reset(sim.hero.anim.x, sim.hero.anim.y, 1);
      HERO_RIG.update(STEP, sim.hero.anim, sim.world.wind.sample);
      sim.stepDist = 0;
      sim.lastX = sim.hero.anim.x;
      sim.cam.setScene({ pxW: L.worldW, pxH: L.worldH });
      sim.cam.snap(sim.hero.body);
    },

    step(dt, input, audio) {
      const { life, ps, col, wind, creekRipple } = sim.world;
      sim.moverWorld.update(dt);
      sim.hoist.update(dt);
      if (demoMode) sim.pilot.update(dt);

      const ctrl = demoMode ? sim.pilot.input : input;
      if (ctrl) sim.hero.update(dt, ctrl);

      const A = sim.hero.anim;
      HERO_GROUND_Y = A.grounded ? A.y : Math.min(L.yardY, A.y + 36);
      HERO_RIG.update(dt, A, wind.sample);
      HERO_RIG.R.at(HERO_RIG.R.J.headU, HERO_RIG.R.J.headV + HERO_RIG.R.J.headR, HEAD_PT);

      // Footstep dust & creek splash
      if (A.grounded && Math.abs(A.vx) > 15) {
        sim.stepDist += Math.abs(A.x - sim.lastX);
        if (sim.stepDist >= 16) {
          sim.stepDist = 0;
          EV.x = A.x; EV.y = A.y - 1; EV.dir = A.facing;
          app.events.emit('step', EV);
          if (audio) audio.play('step', { x: A.x, y: A.y, gain: 0.25 });
          creekRipple.splash(A.x, 70);
        }
      }
      sim.lastX = A.x;

      life.actor(sim.hero.body, A.vx, A.vy);
      life.update(dt, sim.cam);
      ps.update(dt, col, wind.sample);
      sim.cam.update(dt, sim.hero.body);
    },

    draw(r) {
      const { life, ps, amb } = sim.world;
      const b = r.batch;
      life.draw(b, 0, r.camera);

      // Draw moving timber hoist deck + overhead pulley cable
      const hx = sim.hoist.x, hy = sim.hoist.y;
      b.style({ z: Z.PROP - 0.02, occ: 0, emis: 0, outline: null, shade: 'flat' });
      b.rect(hx + 13, 108, 2, hy - 108, IRON[1]); // hoist cable
      b.style({ z: Z.PROP - 0.015, occ: OCC_CAST, emis: 0, outline: null, shade: 'bevel' });
      b.rect(hx, hy, 28, 5, TIMBER[6]);            // sunlit timber platform

      // Draw controllable lumberjack hero
      HERO_RIG.draw(r);

      life.draw(b, 1);
      ps.drawInto(b, r.fx, amb.styles);
      life.drawFx(r.fx);
      life.lights(r);
      life.areas(ENV);
    },
  };

  sim.reset();
  return sim;
}

// ---- 7. Scene & App Bootstrap --------------------------------------------------------------------------------
const theme = createUiTheme();
let lifeStats = () => /** @type {any} */(null);

function campScene(app) {
  const W = app.width, H = app.height, L = makeLayout(W, H);
  const B = bake(L, app.seed, [W, H]);
  const sim = createSim(L, B, app);
  lifeStats = () => sim.world.life.stats;

  return {
    camera: sim.cam,
    enter() {
      app.renderer?.setEnvironment(makeEnv(L.wellX));
      app.renderer?.preloadPalette('lumber');
      app.renderer?.setAutoQuality(true);
      app.setLayers(B.baked);
    },
    update(/** @type {number} */ dt) { sim.step(dt, app.input, app.audio); },
    time(/** @type {number} */ t) {
      sim.reset();
      for (let i = 0, n = Math.round(t / STEP); i < n; i++) sim.step(STEP, null);
    },
    render(/** @type {any} */ r) { sim.draw(r); },
    drawUi(/** @type {any} */ ui) {
      panel(ui, 6, 6, 224, 15, theme.panels.tag);
      uiText(ui, 'PINE RIDGE CAMP - WASD/ARROWS + SPACE', 11, 9, theme);
    },
    inspect() {
      const A = sim.hero.anim;
      return {
        x: Math.round(A.x), y: Math.round(A.y), vx: Math.round(A.vx), vy: Math.round(A.vy),
        state: A.state, grounded: A.grounded,
        pilot: sim.pilot.report(),
        life: { ...sim.world.life.stats },
      };
    },
    boxes() {
      const b = sim.hero.body;
      return [{
        name: 'lumberjack', role: 'hero', state: sim.hero.anim.state,
        x: b.x - 4, y: sim.hero.anim.y - HERO_H - 4, w: b.w + 8, h: HERO_H + 6,
      }];
    },
  };
}

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const app = await createApp({
  canvas, ...FRAME, seed: 7,
  scenes: { camp: campScene },
  initial: 'camp',
  input: { preset: 'platformer' },
  rendererOptions: { depth: STACK.depth, nopasses: 'gi,shafts' },
  audio: { manifest: {}, storageKey: 'lumbercamp.audio' },
});
if (/** @type {any} */ (globalThis).__px) /** @type {any} */ (globalThis).__px.life = () => lifeStats();
app.start();
canvas.focus();
