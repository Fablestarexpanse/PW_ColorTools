# PW Color Tools

Colour nodes for ComfyUI, built for artists, illustrators and photographers
rather than broadcast colourists. From **Promptwaffle / BotWaffle Studio**.

![Before and after](docs/images/before_after.png)

> **Status: 2.4.** Nine nodes, built and tested: PW Look, PW Curves, PW Grain,
> PW Optics, PW Match Source, PW Palette, PW Scopes, PW Look I/O and PW Review.

## Install

Clone into `ComfyUI/custom_nodes` and restart ComfyUI:

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/Fablestarexpanse/PW_ColorTools.git
```

The nodes appear under **PW Color** in the Add Node menu. For a graph that
already has the whole pack wired, open *Workflow → Browse Templates →
Extensions → PW_ColorTools*.

No dependencies beyond torch, numpy, Pillow and aiohttp — all of which ComfyUI
already has. The web bundle is committed, so a plain clone works with no node
toolchain.

**Requires** ComfyUI 0.27+ with frontend 1.40+. The colour nodes are tested on
frontend 1.47.11 and 1.49.6; everything in 2.4, PW Review included, is
verified on ComfyUI 0.34.0 with frontend 1.49.6 and on ComfyUI 0.50.0 with
frontend 1.62.3.

**Node design.** Panels are hosted on DOM widgets, so the pack looks and works
the same in the Classic node design and in *Modern Node Design (Nodes 2.0)*.

---

## Why another colour pack

The existing options are either one node per operation, or enormous film-science
suites. Neither offers a clean interactive UI over a coherent data model. Our
differentiator is **interaction quality and correctness**, not feature count.

**A live preview that matches the render.** Per-pixel operations bake into a 3D
LUT lattice that both the browser and the renderer sample. The preview is a
WebGL shader doing the same hand-written trilinear interpolation as the torch
code — hardware texture filtering is deliberately not used, because its
precision is not something we can pin across GPUs.

Measured, not claimed: the lattices are **byte-identical** between TypeScript
and torch, the CPU samplers agree **exactly at 8-bit**, and the shipped shader
lands **within one code value at 8-bit** (mean 0.03 over 12k pixels) against
the reference. `.cube` export falls out of the same lattice for free.

**Every control is a slider.** Anything with a range is a native ComfyUI
slider rather than an arrow-stepper, so a value's position is readable at a
glance and the nodes match the rest of the app. Seeds and output dimensions
stay as typed fields, because those are values you enter rather than drag
toward.

**Every node resets to a pass-through.** A `reset` chip in the panel header, or
the right-click menu, and the image comes out exactly as it went in — including
the parts the widgets do not hold, like the curve itself and the colour mixer.

Not "back to defaults": a few defaults are opinionated on purpose. Halation is
what makes PW Optics worth reaching for, and the dither floor exists to be
always on. Those are good defaults and bad reset targets, because reset has to
answer "is this node still affecting my image?" with a definite no. A test runs
each node with its reset values and asserts the output is unchanged, so that
answer stays true.

Seeds are left alone, since resetting one would change your grain rather than
neutralise a control.

**Preview controls**, on any node that has one:

| | |
|---|---|
| Hold **Alt** | compare against the input |
| **Drag** | pan |
| **Wheel** | zoom about the cursor, up to 16× |
| **Double-click** | back to fitting the whole image |
| **Shift-drag** | move the before/after wipe |

The default view fits the *whole* image, letterboxed — not a cropped
cover-fit, because a preview you cannot see all of is not much use for judging
a grade on a tall frame.

**Curves that cannot overshoot.** Monotone cubic interpolation
(Fritsch–Carlson), so no arrangement of control points can produce a ringing
halo or a tone reversal. Catmull-Rom, which most curve nodes use, can do both.

**`preserve hue`.** The luma curve drives OKLab lightness with chroma and hue
held, so raising contrast does not drag skin tones orange.

**The editor works before you run the graph.** Every other pack lists "preview
only works after the graph has run once" as a known limitation. Each node caches
its decoded input and serves it back on request, so the curve editor draws a
real histogram the moment you open it.

**Deterministic.** Same inputs, same output, every time. All randomness is
seeded, and clustering runs on the CPU because CUDA reductions are not
order-deterministic.

---

## The nodes

### PW Look

<img src="docs/images/pw_look.png" alt="PW Look" width="440">

The main grade panel, in plain language: exposure, contrast, highlights,
shadows, whites, blacks, warmth, tint, vibrance, saturation and glow. No
lift/gamma/gain — our audience thinks in Lightroom, not in colour science.

**Presets are rendered on your own image**, not on stock thumbnails. A strip of
someone else's photos tells you nothing about what a look will do to your frame,
so the node fetches its cached input and bakes each preset onto it with the same
lattice code the renderer uses. Presets lead, sliders follow.

Tone adjustments drive OKLab lightness with chroma and hue held, so pushing
shadows or highlights moves light without moving colour. `vibrance` lifts muted
colour far more than colour that is already saturated; `saturation` scales
everything equally.

A collapsible eight-band **colour mixer** (hue, saturation and lightness per
band) is gated on chroma, so it does not tug at near-neutral pixels whose hue is
numerically defined but visually meaningless — the usual cause of blotchy skies.

The **gradient map** accepts a `PALETTE` input and builds its ramp
automatically, ordered dark to light. Its `colour` mode keeps the image's own
lightness and takes only hue and chroma from the ramp, which is what makes it a
grading tool rather than a poster filter.

An optional `MASK` restricts the whole grade to a region (white is graded), and
an optional `reference` image is matched before any creative decision. Two
tiers: `mean_std` matches each channel's average and contrast, which is
predictable and enough for most references; `least_squares` fits a tone curve
plus a full 3×3 matrix in OKLab, so it can reproduce cross-channel looks — teal
shadows against neutral highlights — that per-channel statistics provably
cannot. The matrix is fitted on each image's *distribution*, not on pixel
correspondence, so the reference can be a different scene at a different size.

Everything above bakes into one lattice. **Glow is the exception** — it blurs,
so it cannot be baked, and the moment it is above zero the node's LOOK is no
longer `.cube`-exportable. That is stated rather than hidden.

### PW Curves

<img src="docs/images/pw_curves.png" alt="PW Curves" width="400">

Multi-channel curve editor. Luma, R, G and B tabs; the input histogram rendered
behind the grid; a dashed identity diagonal; a ghost of the pre-edit curve while
you drag.

Click to add a point, shift-click to remove one, shift-drag for fine adjustment,
double-click the canvas to reset the channel. The `strength` slider blends the
whole curve toward identity.

The `LUT` badge means this section bakes into a lattice and exports to `.cube`.
Sections that cannot are badged `render only` — we surface the split rather than
pretend it is seamless.

Presets: S-curve, faded, crush, matte, cool shadows, warm highlights. Each is
tested monotone and non-null.

### PW Grain

<img src="docs/images/pw_grain.png" alt="PW Grain" width="420">

Film grain with a **tonal response** — strongest in the midtones, weak in the
shadows, absent in pure black and pure white. Uniform noise across the frame is
the single biggest tell of fake grain, so the weighting is not optional. The
curve drawn in the node is the curve applied to your pixels, not an impression
of it; a test pins the two implementations together.

**Grain size is absolute.** 1.4px grain is 1.4px at 1024 and at 4096. The field
is generated at output resolution and never scaled, so a look keeps matching
itself across resolutions.

Procedural or plate-based; three plates ship, clearly labelled as generated
rather than scanned. Plates are **mean-centred** into a signed deviation field,
so a plate's own exposure never shifts your image, and **cropped, never
resized**, so grain size stays absolute. Per-channel amounts default the blue
channel slightly hotter, matching real stock.

A `chroma` control sets how coloured procedural grain is. It defaults low,
because fully independent channels read as digital sensor noise rather than
film — put the two side by side at any visible amount and the difference is
immediate.

An **always-on dither floor** adds sub-LSB noise before 8-bit quantisation, even
at zero grain. It costs a fraction of a code value and removes banding from
skies and soft gradients — the cheapest quality win in the pack.

### PW Palette

<img src="docs/images/pw_palette.png" alt="PW Palette" width="420">

K-means clustering **in OKLab**, so clusters land where the eye sees difference
rather than where RGB does. Cluster in RGB and a night scene returns five
near-identical browns while the one saturated accent gets absorbed.

Outputs a `PALETTE`, a hex string and a rendered swatch strip image. The node
shows colour blocks, hex, coverage bars and percentages. Click a swatch to copy
its hex.

`ignore near-black` and `ignore near-white` default on, because clusters go
where the pixels are and without them a night scene returns five blacks.
`weight by chroma` gives saturated pixels more pull so a 2% accent is not buried
— and deliberately does **not** change the reported coverage, which stays a true
pixel fraction.

Optional mask input, so you can pull the palette of a character rather than the
whole frame.

### PW Match Source

<img src="docs/images/pw_matchsource.png" alt="PW Match source" width="340">

Fixes the colour drift a VAE encode/decode introduces. On a full-frame img2img
nobody notices, because the whole frame shifts together. On an inpaint you
composite the decoded region back over pixels that never went through the VAE,
and the shift becomes a visible seam with a hard edge on the mask boundary.

This measures the drift where it *can* be measured — the region the model did
not paint, which exists in both images — and applies the same correction to the
whole frame, including the part where it could not be measured.

Matching happens in OKLab by default; linear and sRGB are available. A soft mask
weights rather than thresholds, so a feathered inpaint contributes
proportionally instead of falling off a cliff at 0.5.

### PW Optics

<img src="docs/images/pw_optics.png" alt="PW Optics" width="400">

Halation, vignette and chromatic aberration. Render-only, all of it — these read
pixel neighbourhoods, so none of it can be baked into a LUT, and the node says
so in the LOOK it emits.

**Halation** is the default and the reason to reach for this node. It is the
red-orange bleed around a bright window in a film frame, caused by light passing
through the emulsion, reflecting off the backing and re-exposing the
red-sensitive layer from underneath. That is why it is red, why it only appears
around highlights, and why it is soft. A neutral version of the same effect is
just bloom, which PW Look's glow already covers.

The **vignette** is applied as an exposure change in linear light, not as a
multiply in the sRGB encoding. A multiply crushes shadow detail and shifts
saturation, which is why so many vignettes look like a dirty filter rather than
like falloff. `roundness` moves it from an ellipse fitted to the frame toward a
rectangle, which suits wide crops.

**Chromatic aberration** scales red and blue oppositely about the centre, so
fringing grows toward the edges the way a real lens does. A uniform shift would
put fringing in the middle of the frame, where a lens has none.

Order is fixed: halation, then aberration, then vignette. Emulsion, then glass,
then falloff. Vignetting first would let its darkened corners bleed back out
through the halation pass.

### PW Scopes

<img src="docs/images/pw_scopes.png" alt="PW Scopes" width="340">

Histogram, waveform and RGB parade, rendered from the **full-resolution** image
and passed through untouched, so the node can sit anywhere in a chain.

![Scopes output](docs/images/scopes_output.png)

The parade is the fastest way to see a colour cast — on the sunset above, red
sits high and blue sits low at a glance. The waveform shows *where* in the frame
the tones are, which is the whole difference between it and a histogram: the
sun's bulge and the dark foreground ridge are both visible in position.

Scopes are rendered server-side rather than in the browser because a scope of a
downscaled proxy is not a scope of the image — resampling fills in exactly the
gaps that make posterisation and clipping visible. It also means the scope is an
IMAGE you can wire into a Save Image node and keep next to the frame it measured.

### PW Review

<img src="docs/images/pw_review.png" alt="PW Review with 25 images in its tray, 17 of them rated" width="480">

A tray for what the sampler makes. Every run drops its images into the node
and finishes straight away, so a queue of runs keeps generating while the tray
fills. Rate the ones worth keeping whenever you are ready, press release, and
only those carry on down the graph, best first. The frames above are 25 Krea-2
generations from a single prompt.

**Where it goes.** Between the decode and whatever saves or finishes the
images:

<img src="docs/images/pw_review_wired.png" alt="KSampler, then VAE Decode, then PW Review, then Save Image" width="720">

**Using it.**

- Queue as many runs as you like. Nothing downstream of the node runs while
  images are collecting, so nothing is saved until you choose.
- Click a thumbnail to see it large in the view above the grid. Drag the grip
  under the view to make it taller or shorter; dragging the node's corner out
  gives the view the extra room too. The height is saved with the workflow.
- Click a star under a thumbnail to rate it one to five. Click the same star
  again to clear it back to unrated. Ratings are kept as you go, even while
  new images keep arriving.
- Click the **R** after a frame's stars to re-run it: the same prompt, LoRAs
  and settings with a new seed, queued at the front. The new image lands right
  after the one it re-ran, marked with an R of its own. Click R again for
  another; each click queues one.
- Click **release** to send the rated images on. It queues one short run at
  the front of the queue that delivers them: it skips the sampler and runs
  only the nodes after PW Review.
- **rate all 5** gives every frame five stars, a starting point to knock
  individual frames down from. **send all** sends everything, rated frames
  first by rating and then the unrated ones in the order they arrived.
- Click **clear** to empty the tray without sending anything.

The header keeps count as you go: above, 25 in the tray and 17 kept.

**What comes out.** The rated images leave by the node's one image output as a
single batch, highest rating first; equal ratings keep the order they were
generated in. Unrated images are dropped — that is how you reject a frame, and
why there is no separate reject button to forget. Releasing with nothing rated
empties the tray and sends nothing.

**auto_pass** sends each new image straight through instead of collecting it,
for unattended runs. It takes effect at once, including for runs that were
already waiting in the queue when you flipped it. It is also what the node's
reset turns on.

**Good to know.**

- The tray lives in the server's memory. Reloading the page brings it back;
  restarting ComfyUI empties it.
- Images that finish after you press release were not part of that review, so
  they stay in the tray for the next one.
- A re-run changes every seed in the prompt: any `seed` or `noise_seed` input,
  and the node that feeds one when it is wired, such as a seed primitive. One
  seed node driving several inputs gives them all the same new seed. Nothing
  else changes, so a run that made a batch of four re-runs as a batch of four.
- A re-run goes through the node like any other run, so with auto_pass on it
  goes straight through instead of into the tray.
- Images from runs at different resolutions are resized to match the best-rated
  one, the same way core's Image Batch node does it.
- Widen the node for more thumbnails per row. The grid reflows, which is how 25
  images fit in five rows at the width shown.
- It is deliberately **not** in the drop-in workflow: a template that saves
  nothing on its first run until you rate it is the wrong first impression.

### PW Look I/O

<img src="docs/images/pw_lookio.png" alt="PW Look I/O" width="340">

Saves a LOOK to `output/looks` as a `.look`, loads one back, and bakes it to an
Adobe `.cube`.

The part that matters is what it tells you. A `.cube` can only carry per-pixel
operations, so grain, glow, halation and reference matching cannot be in it.
Rather than writing a file that quietly does less than your graph, the node
reports exactly what went in and what was left out:

```
source    input
ops       3
  - halation         render only
  - chromatic_aberration render only
  - vignette         render only
exported  .../output/looks/my grade.cube  (33³, 0 ops)
WARNING   the .cube does not include: halation, chromatic_aberration, vignette
          those are spatial or image-dependent and cannot be a LUT
```

That works because every op in a LOOK records whether it is LUT-safe as it is
created, rather than the exporter guessing after the fact.

`.look` files are canonical JSON, so an unchanged look writes a byte-identical
file and diffs stay readable. Seven presets ship as `.look` files, generated
from the same data the node's preset strip uses, so Look I/O is useful before
you have saved anything of your own.

---

## How it connects

```mermaid
flowchart LR
  subgraph gen [Generation]
    KS[KSampler] --> VD[VAE Decode]
  end

  VD -- IMAGE --> MS
  ORIG[Original image] -- IMAGE --> MS
  MASK[Inpaint mask] -. MASK .-> MS

  subgraph grade [PW Color]
    direction LR
    MS[PW Match source]:::pw -- IMAGE --> LK[PW Look]:::pw
    LK -- IMAGE --> CU[PW Curves]:::pw
    CU -- IMAGE --> OP[PW Optics]:::pw
    OP -- IMAGE --> GR[PW Grain]:::pw
    MS -- LOOK --> LK
    LK -- LOOK --> CU
    CU -- LOOK --> OP
    OP -- LOOK --> GR
    LK -. IMAGE .-> PA[PW Palette]:::pw
    PA -. PALETTE .-> LK
  end

  GR -- IMAGE --> SC[PW Scopes]:::pw
  SC -- IMAGE --> SAVE[Save image]
  SC -- scope IMAGE --> SCOUT[(Histogram<br/>waveform, parade)]
  GR -- LOOK --> LIO[PW Look I/O]:::pw
  LIO -- .look + .cube --> DISK[(output/looks)]
  PA -- PALETTE --> PALOUT[(PALETTE<br/>+ hex + swatch strip)]

  classDef pw fill:#272433,stroke:#7F77DD,stroke-width:1px,color:#F0EEF8;
```

**Order matters.** `PW Match Source` goes first, immediately after the VAE
decode, because it is a repair: it puts the image back where it should have
been before anything creative happens. Grading a drifted image bakes the drift
in.

`PW Look` then `PW Curves` is the useful order — set the look, then shape the
tone response on top of it. Both bake to lattices, so stacking them costs one
extra resample and nothing else.

`PW Optics` then `PW Grain` go last, in that order: halation is light spreading
through the emulsion, grain is the emulsion itself, and anything applied after
grain would filter the grain you just added. Neither can be baked into a LUT.

`PW Scopes` passes the image through untouched, so it can sit anywhere; at the
end is simply where you usually want to read the result.

The dashed `PW Palette` loop is optional but worth knowing: extract a palette
from the graded frame, feed it back into `PW Look`'s gradient map, and the ramp
is built from the image's own colours.

**The `LOOK` wire is optional.** It carries the accumulated grade stack so that
downstream nodes — and eventually `PW Look I/O` — can inspect, save or bake the
whole chain to a `.cube`. Images flow whether or not you connect it.

### Start from the example workflow

You do not have to build any of that by hand. The pack ships the whole chain
already wired:

**Workflow → Browse Templates → Extensions → PW_ColorTools**, or drag
[`example_workflows/pw_color_basic.json`](example_workflows/pw_color_basic.json)
onto the canvas.

![The example workflow](docs/images/example_workflow.png)

It loads with every node at pass-through, so dropping it in changes nothing
until you move a control — you are grading up from your own image rather than
undoing someone else's taste. There is a test that runs the shipped file
through the real nodes and fails if any of them touches the image on load.

To use it on a generation, delete `Load Image` and wire your `VAE Decode` into
`PW Match Source`'s `processed` input instead. Everything downstream follows.

Three things worth knowing before you start turning knobs:

- Every node has a `reset` chip in its header. It returns that node to
  pass-through, not to its defaults — the two are different, and the one you
  want when you have lost your way is pass-through.
- Hold **Alt** over any preview to see the input underneath it.
- The notes on the canvas say the same, so you can delete this page.

### Data types

| Type | Carries |
|---|---|
| `LOOK` | The full grade stack as versioned JSON. Every colour node emits one; each op records whether it is LUT-exportable, so a `.cube` export can tell you what it had to drop. |
| `PALETTE` | An ordered list of `{hex, oklab, coverage}` plus a source hash, so a downstream node can tell "this palette is stale" from "the user locked it". |

Both round-trip losslessly through workflow JSON and survive a save/reload
cycle. There are tests for that.

---

## Keeping a palette you liked

A colour combination you hit on in a generation should not disappear with the
workflow.

**Two ways to save.** Set `save_as` and the palette is written on every run to
`output/palettes` — right for a repeatable workflow. Or click **export** on the
node and pick a format, which downloads immediately with no run needed — right
for when you just liked what you saw.

| Format | Reopens here | Goes to |
|---|---|---|
| `.json` | **yes, losslessly** | our own format — keeps coverage and OKLab |
| `.ase` | colours only | Photoshop, Illustrator, InDesign, Affinity |
| `.gpl` | colours only | GIMP, Krita, Inkscape, Aseprite |
| `.txt` | colours only | anything, one hex per line |
| `.css` | — | CSS custom properties (export button only) |

`.ase`, `.gpl` and `.txt` carry colours but not coverage. Reloading one splits
coverage evenly and records that it was reconstructed, rather than inventing
numbers a downstream node would read as measurements.

To bring one back, pick it in the `load` dropdown; refresh the browser after
saving for a new file to appear there. A loaded palette wins over a locked one,
which wins over extracting from the image.

---

## Development

```bash
python -m pytest tests -q
```

The node tests need ComfyUI importable. `tests/conftest.py` finds it in the
usual `custom_nodes` layout or a sibling checkout, or from `COMFYUI_PATH`; it
prints which at the top of the run, and says so if it found nothing — in which
case a third of the suite skips while still reporting green, so look for that
line. Run with ComfyUI's own interpreter if your system Python's `av` package
is not the one ComfyUI's `comfy_api` expects.

```bash
cd web && npm install && npm run typecheck && npm run build && npm test
```

`npm test` runs the frontend's own tests under node's built-in runner — no
bundler, no framework. Node 22.6+ is needed for `--experimental-strip-types`,
which the parity harnesses use too. CI runs the whole suite and fails if any
test skipped that was not expected to.

The test suite includes a cross-language parity harness: it runs the TypeScript
colour maths under bare `node --experimental-strip-types` and asserts it agrees
with the torch implementation byte for byte after quantisation. If the two ever
drift, the build goes red before a user sees a preview that lies.

Read [ARCHITECTURE.md](ARCHITECTURE.md) before touching `pw_color/lattice.py` or
`web/src/core/` — it records what the parity contract guarantees, what it does
not, and which approaches were measured and rejected.

---

## Not built yet

- **Hue-range tabs on PW Curves.** Deliberately not built: PW Look's eight-band
  colour mixer already covers hue-selective adjustment, and a second way to do
  the same thing in a different node is how a pack starts feeling incoherent.

## Not in scope

Deliberately not built, with reasons:

- **A LUT-apply node.** Four good ones already exist; `PW Look` will read
  `.cube` directly.
- **A film stock library.** ComfyUI-Darkroom has 161 measured stocks. We are not
  going to out-research that.
- **Sharpening, clarity, denoise, upscaling, face restoration.** Not colour.
- **ACES / OCIO / working-space selection.** The input is a display-referred
  VAE-decoded tensor; pretending otherwise adds surface area this audience does
  not want. The internals are structured so a working-space transform could be
  inserted later without a rewrite.

---

## Licence

MIT.
