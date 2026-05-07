# Voice Orb Redesign Spec

## Objective

Rebuild the iOS voice orb in a Doubao-like soft gradient style, prioritizing stable visual quality and state readability over ChatGPT-style volumetric imitation, while preserving the existing voice screen layout and current voice activity pipeline.

## Approved Direction

- Visual target: Doubao-like soft pastel orb (low contrast, low saturation, no overexposure).
- Core form: layered gradients and soft diffusion, not hard volumetric simulation.
- User speaking: more agile and reactive motion.
- AI speaking: smoother and more organized rhythmic motion.
- Motion language is primary; color variation stays subtle.

Current motion mapping for iOS voice orb:

- Listening (user speaking): rotate-only visual language, no obvious vertical bounce.
- Speaking (assistant playback): bounce amplitude follows realtime playback audio energy, with cadence only used as a secondary density hint.
- A single primary visual mode determines ownership when user and assistant signals overlap.

## Required Behavior

- Keep the current three-state semantics: idle/listening, user speaking, AI speaking.
- Keep the current `inputLevel` / `outputLevel` driven animation contract.
- The orb must feel alive even at low activity, without relying on whole-orb scaling alone.

## Required Visual Traits

- Stable center of mass.
- Soft outer diffusion and gentle halo.
- No pure-white core; avoid over-bright center at all states.
- Pastel blue-violet layering with restrained highlight.
- State differences should come primarily from motion language, with color as a secondary cue.
- Listening state should feel stable and attentive via rotation, not jumping.
- Speaking state should feel audio-synced: louder syllables -> larger bounce, pauses -> quick settle, faster utterance pace -> slightly denser pulse frequency.

## Forbidden Traits

- Glass sphere reflections.
- Hard outer rings.
- Decorative specular highlights.
- Energy-ribbon or orbit styling.
- Candy-like pink gradients.
- Watercolor blob noise.
- Live-stream gift-effect styling.
- Flat white disk appearance.
- High-luminance glowing white ball appearance.

## Implementation Notes

- Current implementation route: `TimelineView` plus layered SwiftUI gradients and blur (no dependency on Metal shader output quality).
- Keep the orb readable against the existing bright pink/blue background.
- Keep the change scoped to the iOS voice orb implementation unless a later review requires broader UI changes.
