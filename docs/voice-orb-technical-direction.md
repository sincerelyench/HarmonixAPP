# Voice Orb Technical Direction

## Objective

Define a practical implementation direction for the iOS voice orb while the team does not yet have a high-quality cloud-material asset.

This note separates two questions that were getting conflated:

- where the orb's material quality comes from
- how the orb responds to live voice activity

## Current Context

- Active client target is native iOS.
- Scope remains limited to the live voice orb in `VoiceChatView`.
- The overall voice page layout should stay intact.
- The orb must preserve three semantic states:
  - idle / listening
  - user speaking
  - AI speaking
- The orb already receives live activity signals through `inputLevel` and `outputLevel`.

## Problem Statement

The current implementation is no longer blocked on state linkage.

What is still missing is material quality.

The main failure mode is not "the orb does not move." The main failure mode is that the orb still tends to read like:

- a flat white disk
- a procedural texture
- or a weak glow badge on a bright background

The target reference instead reads like:

- soft volumetric cloud material
- broad white veil in the upper half
- denser blue deposit in the lower half
- soft edge loss instead of a hard filled circle

## Key Technical Clarification

Material source and voice reactivity are independent concerns.

### Material Source

This determines whether the orb visually feels like high-quality cloud volume.

Possible sources:

- pure procedural shader
- prerendered animated material
- hybrid material base with procedural modulation

### Voice Reactivity

This determines whether the orb visibly responds to mic input or AI playback.

Possible controls:

- whole-orb breathing
- local distortion
- flow speed
- density shift
- contrast shift
- state-specific motion cadence

Conclusion:

- an orb can be asset-driven and still respond to sound
- an orb can be fully procedural and still fail to look like premium material
- matching the reference requires solving both material quality and motion language

## Constraints

- There is currently no confirmed high-quality cloud-material asset available.
- The voice page background is bright, so subtle low-contrast material gets visually washed out.
- The orb should not regress into:
  - glass sphere styling
  - energy-core styling
  - orbit/ribbon effects
  - watercolor/noisy blob styling

## Option Review

## Option A: Pure Procedural Shader

### Pros

- No external asset dependency.
- Full runtime control.
- State-driven motion integrates naturally.
- Easy to tune by parameter once the structure is right.

### Cons

- Hard to reach premium cloud-material quality.
- Easy to produce repetitive noise or visible procedural patterning.
- Easy to fall back into the "flat white orb" failure mode.
- Iteration cost is high because quality lives in subtle structure, not obvious feature toggles.

### Best Fit

- No usable asset exists.
- The team accepts an iterative path.
- The goal is "close to target" rather than exact reproduction.

## Option B: Pure Asset-Driven Material

### Pros

- Fastest path to stable premium texture.
- Best visual controllability.
- Most likely to match a polished reference if the asset is strong.

### Cons

- Blocked today by missing asset quality.
- Without procedural modulation, live voice response may feel superficial.
- Replacing or recoloring the asset later can be awkward.

### Best Fit

- A high-quality looping material already exists.
- Visual fidelity is more important than interaction richness.

## Option C: Hybrid Structure

Definition:

- one layer provides the material body
- another layer provides live motion response

The material body can come from:

- a stronger shader
- a video material
- a frame sequence
- a future asset not yet available today

The motion response layer can control:

- breathing
- local distortion
- flow speed
- density bias
- state cadence

### Pros

- Separates quality from interaction.
- Keeps the current audio-reactive contract useful.
- Allows future asset replacement without redesigning interaction behavior.
- Best long-term engineering shape even if the first version remains procedural.

### Cons

- Slightly more structure than a one-layer implementation.
- Requires discipline so the presentation shell does not overpower the material.

### Best Fit

- The team wants high responsiveness and high material quality.
- Good assets may arrive later but work should continue now.

## Recommended Direction

Use a hybrid architecture.

Because no high-quality cloud asset is currently available, the first implementation phase should still use a procedural material base. But the code structure should be treated as hybrid from the start.

That means:

- do not hard-code the orb around "shader-only forever"
- do not block work waiting for an external asset
- keep the motion-response layer conceptually separate from the material layer

This gives the team a usable path now and a clean upgrade path later.

## Recommended Layering

## Layer 1: Material Base

Responsibilities:

- establish the orb's cloud body
- create upper white veil and lower blue deposit
- preserve stable center of mass
- make the edge dissolve softly

Current candidate:

- Metal shader in `VoiceOrbMaterial.metal`

Future replaceable candidates:

- looping video material
- frame sequence
- stronger volumetric shader

## Layer 2: Motion Response

Responsibilities:

- translate `inputLevel` and `outputLevel` into visible motion differences
- make user speaking more agile and reactive
- make AI speaking smoother and more rhythmic
- preserve subtle life at idle

Suggested controls:

- flow speed
- warp amplitude
- density offset
- contrast offset
- breathing amplitude

## Layer 3: Presentation Shell

Responsibilities:

- apply the circular presentation boundary
- keep aura and shadow subordinate to the material body
- preserve readability against the existing bright page background

Rule:

- if outer glow becomes the first thing the eye sees, the shell is overpowering the material

## State Guidance

## Idle / Listening

Target feel:

- calm
- alive
- not visually static

Suggested motion language:

- slow internal movement
- very low breathing
- readable but restrained top/bottom mass split

## User Speaking

Target feel:

- reactive
- quicker
- more sensitive to bursts

Suggested motion language:

- faster local disturbance
- stronger internal motion
- limited whole-orb scale change

## AI Speaking

Target feel:

- smoother
- more organized
- more rhythmic than user input

Suggested motion language:

- even cadence
- stable body shape
- stronger but cleaner movement than idle

## Short-Term Plan

### Phase 1: Improve the Procedural Base

Near-term goal:

- remove the flat white disk look
- reduce obvious procedural patterning
- strengthen upper/lower mass separation
- improve edge loss against the current background

### Phase 2: Enforce Layer Separation

Refine the implementation around three concerns:

- material base
- motion response
- presentation shell

This is a structural goal even if all three layers still live in the same view initially.

### Phase 3: Replace the Material Base if Better Assets Appear

If a high-quality dynamic cloud material becomes available later:

- swap only the material base
- keep the voice-driven motion logic and state semantics intact

## Success Criteria

The direction is working when all of the following are true:

- the orb does not read as a flat white circle
- internal cloud structure is readable at a glance
- the upper white and lower blue regions feel intentional
- the orb remains visible on the current bright background
- user speaking and AI speaking differ mainly by motion language rather than only color
- the implementation remains replaceable if better material inputs become available later

## Final Decision

Do not pause work waiting for a cloud asset.

Execution fallback has been activated for the current phase:

- use a Doubao-like layered gradient orb as the active rendering strategy
- keep state-driven motion semantics (`idle/listening`, user speaking, AI speaking)
- avoid bright volumetric simulation attempts that regress into a white glowing ball

Motion semantics for the active strategy:

- `listening`: rotation-driven (attentive, stable), no explicit pulse bounce
- `speaking`: playback-audio-driven, vertical bounce directly follows realtime output energy with EMA smoothing; no sinusoidal carrier — amplitude and timing derive from actual PCM peak+RMS blend
- cadence estimation remains a local helper from streaming delta timing and text chunk density; it is no longer the primary driver of AI speaking motion

State ownership rule:

- orb uses a single primary visual owner (`idle` / `userActive` / `assistantActive` / `processing` / `error`)
- mic capture is treated as an activity signal, not as the owner selector
- assistant events (`assistantDelta` / playback) have priority over recorder activity during overlap

The hybrid architecture remains valid long-term, but current implementation priority is visual reliability and consistency on-device.
