# Sunlit Coastal Engineering Diorama 3D — Style Bible

> Tactile architectural scale-model realism set inside a living coastal world—weathered painted structural steel, marine-grade concrete, high-contrast directional sunlight, and precision physical force overlays floating cleanly over real engineering geometry.
> References (visual grammar only): architectural documentary photography, museum structural cutaway models, sunlit maritime cinema cinematography, and clean Swiss editorial technical diagramming.

## 1. Essence, and what it is not
- **Core Premise:** Ground complex structural physics in unmistakably heavy, weathered real-world materials bathed in directional natural light, then slice cleanly into the structure or illuminate invisible internal forces using razor-sharp high-chroma accents reserved strictly for physical vectors.
- **One-Glance Traits:**
  1. High-contrast directional coastal light with deep navy-teal shadows and warm lit metal/concrete faces—never washed-out studio flatness.
  2. Multi-part sculpted industrial silhouettes (riveted box sections, chamfered flanges, cast saddles, K-braced trusses, hexagonal wire strands) with subtle micro-bevels catching crisp specular highlights.
  3. Complete three-band living world (layered procedural clouds & sky above, hero structural engineering in mid-band, rippling maritime water / geological cutaway strata below).
  4. Exclusively reserved high-chroma energy hues (**Luminous Cyan `#22D3EE`** for tension / pull, **Molten Amber `#FF9F1C`** for compression / push) contrasting against desaturated coastal/industrial tones.
  5. Crisp floating Swiss editorial typography with hairline leader lines (`1.5px`) and micro anchor dots—zero heavy boxes or full-width dark subtitle bars.
- **What it is NOT:**
  - NOT flat low-poly toy art or glossy untextured plastic CGI.
  - NOT neon cyberpunk / dark-void hologram sci-fi floating in black empty space.
  - NOT cluttered dashboard HUD / PowerPoint callout cards blocking geometry.
  - NOT noisy grainy post-processed video with muddy shadows or bloom haze.

## 2. Materials & rendering
- **Medium & Render Pipeline:** Direct antialiased Three.js WebGL2 (`THREE.WebGLRenderer({ antialias: true })`, `SRGBColorSpace`, `ACESFilmicToneMapping`, `PCFSoftShadowMap` 2048px tight-frustum shadow map with `bias = -0.0004`, `normalBias = 0.025`, max 1 shadow-casting directional key light + baked `PMREMGenerator` procedural sky/ground IBL) stacked beneath a transparent 2D `<canvas>` HUD overlay for crisp vector leader lines and self-hosted typography. No heavy post-processing passes—clean, sharp, noise-free shading.
- **Scale & Form Construction:** Metric world scale (`1 unit = 1m`). Never leave raw unchamfered cubes as hero forms; construct steel members from tapered multi-tier flanged columns, `RoundedBoxGeometry` / beveled `ExtrudeGeometry` gussets, `CatmullRomCurve3` circular tubes, bolted clamp bands, and stepped concrete footings. Segment budgets: 32–48 radial segments for macro hero cables/saddles, 12–20 for mid-distance structural cylinders, 8–12 for `InstancedMesh` bolts/hangers/foliage.
- **Surface Finish & Textures:** Seeded 512–1024px offscreen `<canvas>` procedural PBR maps (`map` + `roughnessMap` + `bumpMap`):
  - *Painted Structural Steel:* fine rolled-plate grain, bolted panel seams, subtle darkened rainwater streaks beneath cross-beams, roughness `0.42–0.62`, metalness `0.35–0.50`.
  - *Marine Concrete:* multi-octave aggregate speckling, formwork tie-hole rows, damp darkened tidal band near waterline, roughness `0.78–0.94`, metalness `0.0`.
  - *Galvanized High-Tensile Steel Cable:* helical strand micro-grooves, subtle directional sheen, roughness `0.28–0.44`, metalness `0.78–0.88`.
  - *Asphalt & Roadway:* fine aggregate noise, subtle tire-track darkening, crisp worn lane markings, roughness `0.80–0.92`.
  - *Coastal Cliff & Bedrock Strata:* horizontal sedimentary bands, fractured stone normal relief, dark wet shoreline edge, roughness `0.85–0.96`.
- **Lighting & Shadows:** Single strong directional key light (sun) calibrated to time-of-day elevation and temperature (key intensity `2.6–3.4`), paired with cool sky/bay `HemisphereLight` (`0.55–0.85`), restrained PMREM IBL (`envMapIntensity = 0.55–0.75`), and subtle cool rim fill (`0.4–0.7`). Ground structural bases, vehicles, and pier entries with clean soft baked contact shadow planes or texture-darkened base gradients—zero speckled SSAO.
- **Effects in This Medium:**
  - *Force Vectors:* Smooth animated `ShaderMaterial` energy flow rings/pulses hugging actual 3D structural geometry (additive blending with fresnel falloff so underlying metal texture remains readable).
  - *Water & Weather:* Custom `ShaderMaterial` maritime bay surface with multi-wave Gerstner/sine swells, crisp sun glint path, depth absorption tint, and animated streamline ribbons for airflow/vortex physics.
  - *Cutaway Reveals:* Clean animated architectural cross-section peels/slices with sharp beveled cut faces and distinct internal structural hatching/materials—never jagged boolean glitches.

## 3. Colour logic
- **Color Relationships:** Coastal sky, bay water, weathered concrete, dark roadway, and cliff rock remain grounded in controlled, slightly desaturated maritime/mineral values (`20–45%` saturation). Hero oxide-vermilion painted steel acts as the warm structural anchor against cool deep bay teal. High-chroma luminous cyan (`#22D3EE`) and molten amber (`#FF9F1C`) are **strictly reserved** for live structural force visualizations (tension vs. compression) and twilight beacons so they pop immediately on screen.
- **Palette:**

| Role | Hex | Usage & Coverage |
| :--- | :--- | :--- |
| Primary Background / Sky | `#78A9CE` -> `#E8C9A3` -> `#1E2B42` | Evolves smoothly from crisp coastal morning to clear noon, stormy slate dusk, and twilight |
| Shadow / Dark Anchor | `#0F2230` | Deep maritime shadow tones, underwater depth, dark slate road/steel undersides |
| Midtone / Structure | `#C9C2B6` / `#2E3640` | Weathered marine concrete piers/anchorages (`#C9C2B6`) and gunmetal deck/truss (`#2E3640`) |
| Hero Subject | `#C4452B` / `#9BA7B2` | Oxide-vermilion steel towers (`#C4452B`) and brushed galvanized steel cables (`#9BA7B2`) |
| Focal Accent — Tension | `#22D3EE` | Exclusively tension pulses, pull vectors, and laminar airflow highlights |
| Focal Accent — Compression | `#FF9F1C` | Exclusively compression bands, downward load arrows, and turbulent vortex warning |
| Typography / Caption | `#F8FAFC` / `#0A1622` | Crisp off-white text (`#F8FAFC`) with soft layered drop-shadow & hairline leaders (`#0A1622` backing halo only, never solid bars) |

## 4. Type & subtitles
- **Self-Hosted Fonts:** `Plus Jakarta Sans` (`400/600/700/800`) for display titles, engineering callouts, and floating captions; `JetBrains Mono` (`500/700`) for metric figures, units, and force badges (`assets/fonts/`).
- **Medium-Native Treatment:**
  - *Opening Title:* Sculpted editorial typography tucked cleanly into open upper-sky breathing space (`Plus Jakarta Sans 800`, crisp tracking, subtle uppercase mono kicker above).
  - *Engineering Callouts:* Precision `1.5px` white/accent hairline leader line from a `4px` ringed anchor dot pinned directly to a 3D world-space projected coordinate (`Vector3.project(camera)`), terminating in a clean two-line label (bold title + light mono descriptor, soft text shadow, zero bulky filled card boxes).
  - *Subtitles:* Clean floating 1–2 line lower-third captions (`y ~ 83–89%` of vertical frame, safe above TikTok/Shorts UI edges) with smooth fade transitions, crisp white fill, and tight soft dark shadow—never full-width dark bars cutting across the frame.

## 5. Motion quality
- **Cadence & Weight:** Smooth `24 fps` physical inertia with heavy structural mass. Massive steel towers and concrete anchorages stay planted and rock-solid; road decks deflect subtly with damped elasticity under live traffic loads; vehicles glide with stride/wheel-locked rotation (`angle = dist / radius`); cutaway casings peel and settle with crisp critically damped cubic easing (`easeInOutCubic` / spring settle).
- **Contrast Between Layers:** Fast kinetic force pulses and drifting airflow streamlines contrast sharply against slow, deliberate heavy civil infrastructure and calm ambient ocean swells / drifting cloud layers.

## 6. Camera grammar
- **Lenses & Framing:** Vertical `9:16` (`720x1280`) cinema framing purposefully filling top, middle, and bottom thirds. Wide dramatic vertical establishing shots (`24–28mm`) emphasize soaring tower height over water; natural architectural tracking (`42–50mm`) reads structural proportions honestly; tight macro/telephoto (`75–95mm`) isolates bolted clamps, parallel wire strands, and tower saddles.
- **Movement Vocabulary:** Motivated architectural crane rises, steady tracking dollies along roadways/cables, deliberate waterline cutaway plunges, smooth slow push-ins on reveals, and locked tripod beats during high-action physics demonstrations (never aimless continuous orbiting). Maintain `>= 30°` angle or clear shot-size shifts between consecutive shots.

## 7. Sound palette
- **Foley & Material Texture:** Layered hybrid coastal-industrial acoustics—real CC0 ocean swells, maritime wind gusts, highway/truck rumble, distant harbor ship horn, and stressed metal creaks paired with custom Python DSP physical models (`plucked()` + `modal()` for high-tension steel wire harmonics, phase-integrated sub-bass `sweep()` + metallic `modal()` for compressed tower load, `swept_bp()` for crosswind aerodynamics).
- **Space, Voice & Silence:** Natural outdoor maritime stereo space (`room(size=0.38, mix=0.18, damp=0.52)`), muffled low-pass underwater acoustics during submerged caisson cutaways, calm authoritative documentary voice ducking ambience smoothly (`amount=0.52`), and 1–2 deliberate `0.5–0.7s` acoustic drops right before key structural solutions.

## 8. Native moves
- **Waterline Split Cutaway:** Camera glides seamlessly across `y = 0` from sparkling sunlit waves into a crisp geological cross-section revealing submerged concrete foundations seated on layered bedrock.
- **Mechanical Peel-Away:** Outer protective casing smoothly slides/peels open along its axial axis to expose internal multi-strand or chamber assemblies without hard jarring swaps.
- **Geometry-Locked Force Pulse:** Luminous directional energy bands travel directly along deformed 3D cables and structural columns, translating abstract vector diagrams into tactile physical motion.
- **Cliffside Earth-Slice:** Solid rock and concrete wall cross-sections retract cleanly to unveil hidden buried anchor hardware while keeping surface terrain context intact.
- **Airflow Streamline Comparison:** Translucent 3D ribbon shaders stream across a live cross-section—splitting cleanly into smooth cyan streamlines around an airfoil profile versus curling into amber Karman vortices behind a blunt wall.

## 9. Pitfalls of this medium
- **Floating / Detached Cables & Vehicles** -> Derive deck `y(x, t)`, suspender endpoints, cable parabola points, and truck wheel heights from one shared parametric function in `src/timeline.js`.
- **Dead Empty Vertical Sky / Water Void (9:16 Trap)** -> Compose every shot across all 3 vertical bands (clouds/cables/tower crown top, hero deck/mechanism mid, bay/ship/cutaway rock bottom).
- **Z-Fighting on Cutaway Faces, Road Markings & Clamps** -> Offset coplanar surfaces by `>= 0.02m` (or `polygonOffset`) and keep `camera.near >= 0.3` with tight `camera.far`.
- **Plastic Untextured CGI Surfaces** -> Paint multi-octave 512–1024px procedural diffuse + roughness + bump canvas maps for steel, concrete, asphalt, cable strands, and rock; never ship raw untextured `MeshStandardMaterial` on hero surfaces.
- **Callout / Subtitle Collisions** -> Project 3D anchor coordinates into normalized screen space, place leader text into verified open quadrants away from subtitle lower-third (`y < 0.78`), and cap callout labels to `<= 2` active at once.
- **Camera Clipping Through Towers, Water Plane, or Cliffs** -> Clamp all camera positions inside documented spatial clearance corridors and render dedicated cutaway front planes cleanly only during cutaway shots.
- **Static Slideshow Syndrome** -> Ensure every shot has live moving vehicles/water/clouds, active physical deformation or cutaway motion, and animated force/airflow elements even on a locked camera.
