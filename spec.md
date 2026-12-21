# Trickstep Tower — specification

A solo precision platformer: guide a wind-up climber up a clockwork tower to each floor's exit door,
learning deterministic traps (trick steps, vanishing platforms, spikes, springs, moving platforms)
through instant retries. It is a StarHermit engine script game (engine 1.72.0, host API 1.57,
`engine.minor=71`), played natively by the StarHermit client and in browsers by the engine's web
runtime from one package.

## Rules
- `src/rules.js` (unchanged from the browser build): a 20 Hz fixed step (`TICK_MS` 50), gravity,
  walking at 6 tiles/s, a jump only from the ground (a mid-air jump is an invalid action, −5),
  deaths on spikes and falls respawn at the last checkpoint (−40 each), gears +150, completion 1000
  plus time and move bonuses. Vanish platforms and movers follow seeded cycles; trick steps (`~`)
  look solid and are never solid, shimmering once touched. Move and time limits end a run.
- The client runs one rules step every third 60 Hz fixed step; jumps are edge-triggered (one press,
  one jump); Practice keeps an undo stack (U steps back two seconds).

## Content and modes (`src/content.js`, unchanged)
- **Learn**: five lessons (walk, jump, gears, vanishing steps, trick steps); Next → plays the next.
- **Journey**: 40 stages (three authored, the rest generated), mastery every eighth; clearing a stage unlocks the next.
  Generated stages climb one tile per floor (a jump rises about 1.96 tiles under the 20 Hz physics), floors set beside
  one another with 1–3 tiles between, and spring pads for the taller climbs. `tools/solve.mjs` searches the rules for a
  winning route to prove a stage winnable.
- **Daily**: one stage per UTC day from the platform clock (`serverNow`, the device clock offline).
- **Daily Tower**: one tall tower (a dozen or more floors, with spring pads for the big climbs) reshuffled each UTC day from the platform clock; every trap
  appears, with a checkpoint every fifth floor. Ranked on the Daily board; the day's best clear is kept
  (`progress.bestTower`) and earns the Daily Tower badge.
- **Practice**: any stage, Relaxed / Standard / Strict (a move limit of 1.2 × par); unranked, undo.
- **Challenge**: nine ranked stages: four with move or time limits, **The Long Fall** (stage 20; a miss
  returns the climber to the foot of the tower instead of the last checkpoint — Journey checkpoints stay) and
  four **Second Movement** stages, which add one trap rule: ice.
- **Score Chase**: the leaderboards.
Journey, Daily and Challenge are ranked.

## Floor rules and traps (`src/rules.js`, `src/content.js`)
Walking and jumping are the only verbs. Later floors add rules around them, drawn from their own seed so
earlier layouts never change:
- **Belts** (`>` `<`, Journey stage 26+): a climber standing on one is carried 3 tiles/s along it.
- **Ice** (`i`, Second Movement and Daily Tower): standing on ice keeps momentum (12% of the change toward the
  walking speed per step).
- **Hidden stairs** (`$`, from stage 7): a green gear on a side nook two floors up that a seemingly useless
  jump reaches; the nook drops back to the tower. It scores like a gear and bursts green.
- **Clockwork figures** (`f`, from stage 10): silent scenery that sways; some stand on real steps and some
  (from stage 13) on trick steps.

## Scout badges and looks
Clearing a ranked floor or lesson earns a badge for each trap type on it (vanishing, trick steps, springs,
moving platforms, spikes, belts, ice, hidden stairs, clockwork figures), for each Journey exit reached (stages
8, 16, 24, 32, 40) and for the Daily Tower: 15 in all, stored as `badge-*` keys beside the achievements and
merged across devices. The Profile lists them. Badge milestones unlock a look for the climber, chosen in
Settings (`climberLook`, synced): Plain, Scarf (3 badges), Cap (6), Crown (10), Halo (14).

## Screens
Title (Play, Daily, Daily Tower, Journey n/40, Settings, Help & Rules, Profile, Sign in / Invite, Resume paused
run), Choose a Mode (seven cards; compact on phone portrait and short landscape), Learn, Journey grid,
Practice, Challenges, Score Chase (Daily / Journey / Challenge tabs), Settings, Profile (guest name,
sync line, stats, achievements, scout badges), Help (ten rule cards with the current key bindings), Pause
(Resume, Retry, Settings, Help, Leave level), Results (score breakdown, reason, achievements, the
leaderboard line, Next / Retry, Replay, Scores, Leave). Escape on a screen takes its Back route.
The HUD shows the objective and lesson, score / gears / deaths / time and any limit in reserved
widths, the cloud-sync line, Pause and (Practice) Undo; groups wrap to the window and stack on
phone portrait. A 3-2-1-GO countdown starts each run; captions (♪ …) follow sound events.

## Controls
- Keys: ←/A, →/D walk; Space/↑/W jump; Esc/P pause; R retry; U undo (Practice); C reset camera.
- Gamepad: left stick / D-pad walk, South jump, Start pause, West retry, North undo, right stick
  press camera (the browser build had only walk, jump and pause on the pad).
- Touch: the runtime's on-screen ◀ ▶ and JUMP buttons during play, mirrored by the
  left-handed option. Screens take taps and clicks. All keys and pads are rebindable in Options.

## Settings
The runtime's Options own volumes and mute, graphics level and frame rate, language (nine locales),
larger text, high contrast and reduced motion. The game's own (engine `settings`, synced): the
colour-vision palette (Default, Deuteranopia, Protanopia, Tritanopia, Monochrome — UI accents),
the climber's look, left-handed touch controls, haptics (`vibrate` on deaths and gears), and the Climb ghost toggle.

## Graphics (`native/render.ts`, `native/quality.ts`)
The browser build's three.js r185 scene on `starhermit:scene`: brick tower wall, background gears
and columns, clock face, glowing windows, light shafts, instanced stone/brass blocks (rounded and
textured when detailed), the climber with its marker ring, sparks and dust motes, a damped follow
camera with shake. Low / Balanced / High / Ultra follow the runtime's quality tier with gfx.js's
presets and budgets (Lambert → Standard → clear-coat Physical, texture sizes, segments, particle
budgets), and the engine's level (`levelSettings()`) sets the shadow size, GTAO, bloom resolution
(0.45/0.45/0.9), the display-space grade and vignette, and the anti-aliasing. Minor 23 is r185 parity: the page's own light intensities,
shadow camera, bias and normal bias; RoomEnvironment (r183+ room, y −3.5) at
`environmentIntensity` 0.3 as the page set it.

## Sound (`native/audio.ts`)
Authored one-shots in `sfx/`, the clockwork ambience and the arpeggio rendered once into clips; the
ambience plays on the music bus. A pause silences everything.

## Saves and platform (`src/save.js`, `native/platform.ts`)
The engine save (device + cloud) holds progress (stars, best dailies, achievements, streak, clears),
the paused-run snapshot, the guest name, the local casual boards, and recent clear routes. Two devices merge on conflict.
The most recent clear for each floor and ruleset supplies a translucent replay on the next attempt.
The replay follows the live attempt's tick clock and has no collision, scoring, or trap effects.
New pause snapshots retain the route recorded so far. Resuming an older snapshot starts recording from the saved position.
The browser build's cloud slot (`game:<slug>`) is merged once as a foreign save; its settings KV
gives the palette, left-handed and haptics options, then its keys are removed.
Won ranked runs go on the local board and, signed in, post their total to the `high-score` board
through `score-script.js` (range-checked client total — the solo-score policy), with the rank shown.
Score Chase shows the StarHermit board when signed in, else the local board for the tab.

## Checks
- `npm run test:unit`: rules, dev server, i18n (every key in every shipped locale), save model, the floor rules/tower/badges (`features.test.mjs`), and
  `plays.test.mjs` (each scripted level is won at every phase of the script's jump rhythm).
- `npm run test:native` (`tests/native.mjs`): web index, tsc, `starhermit check` with no warnings,
  and render-check play scripts: the five lessons by keys (desktop), Journey 1–2 on a DPR-3 phone
  with the Score Chase board, the menus/practice/pause/resume/daily in short landscape.
- `npm run test:browser` (`tools/browser-play.mjs`): the packaged game in GPU Chrome — desktop
  stage 1 by keys, phone stage 1 on the touch controls, landscape menus and a practice run.
- `npm run package` regenerates `index.html` + `starhermit-files.json`; `npm run css` the styles.

## Known limitations
- Guests' old browser localStorage progress does not migrate (cloud saves do).
- The browser build played synthesized stand-ins while a sample loaded; here a loading clip is silent.
  As before, there is no jump sound (the rules emit no jump event).
- The old Graphics panel's per-category overrides and render-scale slider are replaced by Options.
- Help or Settings opened from Pause return to Pause (the old Help returned to the title).
- The Score Chase subtitle texts are the browser build's ("replay-validated…"); scores are
  range-checked only, as before.

<!-- regional-localization:start -->

### Regional interface languages

The string tables include complete regional variants for `fr-BE`, `de-BE`, `en-SG`, `en-HK`, `en-BQ`, `es-CO`, `de-IT`, `fr-IT`, `es-CL`, `es-AR`, `es-EC`, `de-BR`. These reuse the corresponding existing translations in their language family. The runtime can resolve the exact regional tag. Language selection is available from the game’s Options panel or F2 and is saved per player in `ui.language`. Changes apply during play. Additional national, regional and indigenous language packs are only shipped once every English message has a translation with intact placeholders and markup. Complete additional language tables: `ja-JP`, `nl-BE`, `zh-SG`, `nl-NL`, `fi-FI`, `sv-FI`, `id-ID`, `ms-SG`, `ta-SG`, `zh-HK`, `yue-HK`, `et-EE`, `vi-VN`, `da-DE`, `lb-BE`, `eu-FR`, `oc-FR`, `oc-IT`, `ru-FI`, `eu-ES`, `gl-ES`, `ru-EE`, `su-ID`, `km-VN`, `co-FR`, `ca-FR`, `sl-IT`, `fur-IT`, `ca-IT`, `ca-ES`, `bew-ID`.

<!-- regional-localization:end -->

## Engine 1.72.0

Browser play uses the StarHermit 1.72.0 web runtime on WebGPU, or WebGL 2 where WebGPU is missing. Automatic ray-traced shadows are enabled on supported Vulkan devices, with mapped-shadow fallbacks elsewhere. Packaging creates block-compressed runtime textures and compressed glTF copies, retaining original image fallbacks.

The help screen replays through retained native UI while its contents, options, layout and key bindings are unchanged.

Browser rendering uses the engine's asynchronous pipeline creation so newly encountered materials do not stall the page. Native play retains the engine's synchronous pipeline behavior.

Higher graphics tiers use native per-object motion blur for moving pieces and effects. Camera motion stays sharp, lower tiers omit the effect, and the runtime's Motion blur and Reduce motion preferences remain authoritative.

On engine 1.53.0 and later, browser play through WebGL 2 compiles a frame's shader programs together and holds that frame until they are linked, blends skinned meshes in one pass, reuses the window pass's depth, and uses a hardware WebGL 2 context when WebGPU's adapter is software.

Options uses the engine's Auto and Custom graphics profiles. The tower's scene follows the engine's selected level and device effects budget.
