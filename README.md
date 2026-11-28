# Career Pet

A Tamagotchi that looks after your LinkedIn profile. A glossy 3D handheld rendered in the browser, with a 1-bit pixel screen, three working buttons and a small life simulation inside. Your career history seeds the pet. Coffee, shipping, networking and naps keep it going.

Built with Three.js and plain JavaScript. No framework, no backend. Three free HDR photos ship with the repo, five more stream from Poly Haven on demand.

## Run it

```bash
npm install
npm run dev
```

Open the URL Vite prints. Chrome, Edge, Safari 17+ and Firefox all work. It needs WebGL2.

Keys: `A` next, `B` select, `C` previous or back, `T` cycle shell palette, `G` controls panel, `I` inspect mode. Drag to orbit. Click the physical buttons too.

Button tricks: hold `B` to repeat the last action. Hold `C` for the clock. Hold `A` for stats. `A`+`C` together mutes. `B`+`C` throws the ball. `B` with no menu open pokes him.

Pointer: his eyes follow your cursor over the screen. Grab the ball chain and drop it. Click Mark to poke him. Click Jack to hear from him. Click empty screen to throw the ball. Double-tap the shell to shake it. Click the keyring. Spin the camera fast and he gets dizzy.

## Make it yours

1. On LinkedIn: Settings, Data privacy, Get a copy of your data. Pick the larger archive.
2. Unzip it into a folder called `linkedin-export` inside this project. That folder is git-ignored.
3. `npm run convert -- ./linkedin-export`

This writes `src/data/profile.json`. Career years, skills, endorsements and prior roles seed the pet's starting XP and stage. Edit the JSON by hand if you'd rather not download the archive. Then draw yourself: see Sprites below.

## How it's built

Three layers. Each one is a small, replaceable file.

### 1. The physical object (`src/shell.js`)

A photoreal shell. The render budget goes here.

- Egg: a `SphereGeometry` with 19,000 vertices, pushed by hand into an egg. Tapered at the top, flattened at the front so the screen has somewhere to sit. `computeVertexNormals()` after.
- Materials: `MeshPhysicalMaterial`. Clearcoat makes the plastic look lacquered. Sheen adds a soft edge glow. Roughness controls how blurry the reflections are. Metalness 0 for plastic, 1 for the keyring.
- Faceplate: a `RoundedBoxGeometry` sunk into the front, glossy black.
- Screen glass: a plane with `transmission: 1` over the LCD. It adds one thin highlight.
- Buttons: cylinder plus a squashed sphere. A `Raycaster` finds them under the pointer. Tap, hold and two-button chords are resolved in `main.js`.
- Ball chain (`src/chain.js`): 110 beads in one `InstancedMesh`. Verlet integration with distance constraints, gravity, damping, an ellipsoid collider for the egg and a floor. One bead is pinned to the keyring. Grab any bead with the pointer. Sixty lines of physics, no library.

Every mesh carries a `userData.inspect` card. Press `I` and hover to read it in the app.

### 2. The screen (`src/lcd.js`, `src/font.js`, `src/sprites*.js`)

A lo-fi screen. The charm budget goes here.

- A 96 by 48 framebuffer in a `Uint8Array`. One byte per pixel, on or off.
- Draw primitives: `px`, `rect`, `frame`, `invert`, `text`, `sprite`, `bar`, `marquee`. All integer maths.
- Every frame is blitted to a 2D canvas at 6 screen pixels per LCD pixel with a 1 pixel gap, then uploaded as a `CanvasTexture` on the screen plane. 20 times a second.
- Font is 3 by 5, drawn as strings of `0` and `1`. Sprites are strings of `#` and `.`.
- Six LCD palettes: classic grey-green, stone, paper, Game Boy, amber on black, ice on black.

Why not a 3D character? A rigged, animated figure is most of the work on a project like this. A 24 by 34 pixel portrait took an hour and reads as intentional against the photoreal shell.

### 3. The life (`src/game.js`)

A state machine. Modes: `boot`, `idle`, `action`, `event`, `game`, `sleep`, `stats`, `profile`.

- Four stats: energy, morale, focus, network. They decay by wall-clock time, so the pet changes while the tab is closed. Sleep regenerates energy.
- Six actions: coffee, work (ship), connect, play, walk, rest. Each has an animation, a sound and stat trades.
- Jack, a labrador, lives on the screen too. He has his own stat. Walks and fetch keep him happy. Leave him too long and he begs, drags morale down and turns up at the door as an event. He lies at Mark's feet during work and sleep.
- XP and five stages: Egg, Junior, Specialist, Lead, Principal. Each stage adds a prop to the character.
- Play is a mini-game, Triage. Tickets fall into Bug, Ask or Pay lanes. Press A, B or C to route them before they land. Six tickets, speed ramps.
- Random events while idle: Slack ping, escalation, meeting invite, PR review, bug report. B accepts, C declines, eight second timer. Each has different stat trades.
- Reactions: he notices shell changes, fast camera spins, you returning to the tab, window resizes, inspect mode and a certain cheat code. About a third of what he says is Irish.
- Saves to `localStorage` every five seconds and on tab hide.

### Scene, lighting and the controls panel (`src/main.js`)

- Lighting is one HDR image and one directional light. The HDR image lights everything: diffuse, reflections and the blurred backdrop. The directional light only casts the shadow. See the crash course below.
- Post-processing: `EffectComposer` with a light `UnrealBloomPass`. Kept subtle. Strong bloom reads as cheap.
- Controls panel: lil-gui, ships inside three. Shell, Environment, Lighting, Camera, Bloom, Inspect and Game folders. Every folder has a reset. Reset everything at the top. Settings persist in `localStorage`.
- Low power: pixel ratio capped at 1.5, the render loop pauses when the tab is hidden and drops to 30 fps after 20 seconds without input.

### Build-time facts (`vite.config.js`)

Vite counts the source lines and reads library versions into `__BUILD_INFO__`. The BUILD page on the pet shows real numbers.

## A short crash course on what you're looking at

If you're new to real-time 3D, these are the ideas in play.

**Where is the Tamagotchi?** Nowhere, really. It floats in an empty scene. The reflections and the soft backdrop come from an HDRI: a 360 degree photo of a real place, stored with a high dynamic range so bright lights stay bright. The default one is a photo studio. "Living room" is a real living room. "Lounge" is a room with a lit fire and a vaulted brick ceiling. "Pub" is a pub. "Outdoors" is a field in South Africa. The pet isn't in those rooms. It's wrapped in a photo of them.

**Why use a photo to light a 3D object?** Because real objects are lit by everything around them, not by two spotlights. Image-based lighting gets that for free. Three.js runs the HDRI through `PMREMGenerator`, which pre-blurs it at several levels so a rough surface can look up a blurry reflection and a glossy one a sharp reflection. That's why the matte Sage shell and the chrome keyring look right under the same light.

**How do I change it?** Controls, Environment, Scene. Rotate to swing the highlight round the shell. Backdrop controls how much of the photo you see behind the object. Three scenes are in the repo. The rest download from Poly Haven the first time you pick them, about 1.5 MB each, then stay cached for the session. To add one: drop a 1k `.hdr` into `public/hdr/` or paste a Poly Haven URL, and add a line to `ENVS` in `main.js`.

**Where do these assets come from?** Poly Haven (polyhaven.com) for HDRIs, textures and models, all CC0, no attribution required. ambientCG for textures and some HDRIs, also CC0. Sketchfab for models, mixed licences. For HDRIs, 1k resolution is plenty for lighting. 2k or 4k only if the backdrop is sharp and visible.

**Is that a shader?** Not what you've been changing, no. A shader is a small program that runs on the GPU for every vertex and every pixel. Three.js writes them for you when you pick a material. `MeshPhysicalMaterial` is a shader that implements physically based rendering: how light bounces off a surface given its colour, roughness, metalness and clearcoat. You'd write your own shader for effects three doesn't ship: a holographic sticker, a heat shimmer, a custom screen glitch. This project has none. Everything is stock materials with tuned numbers.

**What's tone mapping?** The HDR scene has brightness values well above 1.0. Your monitor can't show those. Tone mapping squashes them into displayable range. `ACESFilmic` is the film-like curve most renderers default to. Exposure scales the whole image before the squash.

**What's bloom?** A post-process that blurs the brightest pixels and adds them back, so highlights glow a little. Real lenses do it. A little is luxurious. A lot is a 2008 Xbox game.

**Why does the 3D look good and the screen look deliberately bad?** Because that's a Tamagotchi. The contrast is the design. It also means the fun part, the character and the game, is a text file you can edit without touching any 3D.

## Sprites

The character is `src/sprites-mark.js`. Each frame is an array of strings, `#` for a lit pixel. The face and body are shared; hair, eyes, mouth and feet vary per frame and pose.

Preview any sprite as a PNG:

```bash
npm run sprite -- MARK_A MARK_B --out .shots/me.png --scale 12
```

To draw yourself: duplicate the file, keep the 24 by 34 size, redraw, and swap the import in `game.js`. Keep it to one bit. Suggest outlines for light features (hair, skin) and fills for dark ones (beard, glasses frames).

## Testing

```bash
npm run smoke          # 13 checks, summary only
npm run smoke -- --all # also prints every LCD frame as ASCII
```

Runs the whole game loop in Node with a fake LCD. No browser, no dependencies. Exits 1 on failure. Catches layout and state bugs in seconds.

If you script a headless browser against it, pass `?noaudio` in the URL. The AudioContext can crash headless Chromium.

## Layout

```
src/
  main.js          scene, renderer, environments, controls panel, pointer input, loop
  shell.js         the physical object and its inspect cards
  chain.js         ball chain, Verlet physics
  lcd.js           framebuffer, palettes, draw primitives
  font.js          3x5 pixel font
  sprites.js       icons and props
  sprites-mark.js  the character, with poses
  sprites-jack.js  the dog, with poses
  game.js          state machine, stats, actions, mini-game, drawing per mode
  audio.js         square-wave bleeps
  profile.js       loads profile.json and derives XP, stage, tenure
  build-info.js    build-time constants
scripts/
  convert-linkedin-export.mjs
  smoke.mjs
  preview-sprite.mjs
public/hdr/        three HDRIs from Poly Haven; five more stream on demand
```

## Credits

- Three.js, MIT.
- HDRIs from Poly Haven, CC0: brown_photostudio_02, studio_small_09, neon_photostudio, lebombo, kloofendal_48d_partly_cloudy_puresky, moonless_golf, fireplace, warm_bar.
- Pixel art, font and sounds drawn and written by hand for this project.
- Built by Mark Roche with an AI pair programmer, November 2026.
