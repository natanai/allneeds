<!-- Generated from docs/design-system.json. Edit the JSON and run pnpm docs:generate. -->

# Magnet behavior contract

This is the canonical interaction/physics specification for allneeds magnets. It is intentionally more detailed than the general design-language notes so future work has one place to check before changing `MagnetBoard`, magnet CSS, persistence, or related tests.

**Before changing magnet behavior, read this file and `AGENTS.md`.** If a later user decision supersedes anything here, update this document in the same PR that changes the implementation. Do not keep the old behavior dormant behind unused constants, selectors, flags, branches, or fallback paths.

## Core mental model

Magnets are physical objects on one shared surface, not cards with drag animations.

- Play/physics is on by default.
- A held magnet is conceptually lifted above the surface and stays attached to the pointer.
- While held, that magnet acts like a pressure source above the board: imagine air being pushed downward from it. Nearby resting magnets are accelerated radially away, and their normal coupling/collisions carry that disturbance outward through tightly packed magnets.
- Resting magnets remain part of the same physics system while another magnet is held. Their collisions and surface coupling must not be disabled merely to make drag handling easier.
- Motion should be clearly perceptible but self-damping, not explosive. Tune force, mass, damping, restitution, and coupling rather than clipping the visible effect with an artificial one-hop displacement or special lifted-neighbor speed cap.

Canonical implementation: `src/components/magnets/MagnetBoard.tsx`.

## Current physics tuning

These values are tuning anchors, not an invitation to duplicate physics in another layer. If they change, update this section in the same PR.

| Behavior | Current value / rule |
| --- | --- |
| Linear drag | `3.2` |
| Edge restitution | `0.16` |
| Magnet collision restitution | `0.07` |
| General surface influence radius | `170px` |
| General surface coupling | `0.14` |
| Held pressure reach | `1.9 ×` the interacting magnets' half-size reach on each axis |
| Held pressure acceleration | `1450`, divided by resting magnet mass |
| Held approach gain | up to `0.7` additional multiplier based on held-magnet approach speed |
| Surface coupling while a magnet is held | `0.34` |
| Rest contact correction | `0.2` |
| Release/drop wave speed | `235` |
| Release/drop wave impulse | `9` |
| Wobble spring / damping | `34` / `6.8` |

There is deliberately **no special held-neighbor velocity cap**. Normal engine damping and contact behavior dissipate the disturbance.

## Pickup and direct drag

- Pointer pickup is direct manipulation, not focus. Pointer pickup clears keyboard focus and must not create an extra circular/selection/focus ring. Keyboard `:focus-visible` remains for genuine keyboard navigation.
- A press marks the magnet as picked up immediately. Actual drag begins after the `6px` drag threshold.
- Drag geometry uses `clientX/clientY` in one viewport coordinate space, with the board scale snapshotted at pickup. Do not return to `pageX/pageY`; iOS Safari can make page coordinates inconsistent after pointer capture on deeply scrolled pages.
- The held magnet tracks its pickup origin plus pointer delta. Scroll depth must never become part of magnet displacement.
- Pickup position and pickup scale belong in one CSS transform chain. Current content-magnet pickup is a `-12px` lift and `1.065` scale with increased z-index/shadow. Do **not** reintroduce a separate CSS individual `scale:` property on an already translated magnet; that previously scaled the translation itself and caused deep-page magnets to jump vertically.
- Current transform order is position translation → wobble translation → rotation → scale. Preserve the fact that scaling does not alter board coordinates.
- Direct drag samples release velocity, then fling/release uses a `0.85` release scale, `780px/s` maximum release speed, and `7px/s` dead zone.
- Preserve the native tap on touch down. A drag claims pointer capture after crossing the movement threshold, so Safari can activate an ordinary word or navigation button on a stationary tap.
- A moved magnet suppresses its activation click for `320ms` so a drag does not accidentally navigate/activate the underlying link/button.

## Pressure propagation while held

The held-pressure effect is continuous, not a one-time shove.

1. For each resting magnet near the held magnet, calculate an elliptical influence area from the physical dimensions of both magnets.
2. Apply outward acceleration from the held magnet toward the resting magnet. Faster approach increases the force modestly.
3. Keep the held magnet pointer-attached; resting magnets yield to it rather than pushing it off the pointer.
4. Continue normal resting-resting surface coupling and hard AABB collision response during the hold.
5. Let those contacts propagate the disturbance through the board, so more than the immediate neighbor can move in a packed group.
6. Let normal damping, mass, edge restitution, and collision restitution settle the board naturally.

The board should therefore feel like one small physics engine. A tightly packed arrangement is not a reason for the effect to disappear; packed magnets should transmit the disturbance.

## Empty-space pusher

Empty board space is also an interaction surface.

- Desktop mouse/pen: primary-button drag on empty board space immediately turns the pointer into a `44 × 44px` physical pusher/collider.
- Touch: ordinary vertical page scrolling must remain available. A stationary empty-space hold becomes a pusher after `240ms`; moving at least `8px` before the hold activates cancels the pusher and leaves the gesture to native scrolling.
- Once active, the pusher uses hard AABB contact, positional correction (`0.76`), velocity transfer (`0.82`), and a `520px/s` impulse ceiling.
- Do not solve touch arbitration by globally disabling scrolling on the board.

## Hover, tilt, collisions, wobble, and release waves

- An unpressed pointer can create a mild local surface influence; this is secondary to direct manipulation.
- Device tilt may bias resting magnet velocity when supported.
- Resting magnets collide physically with each other and board edges.
- Collision and release can move the physical magnets. The board finish stays still during taps, dragging, and collisions in every preset.
- Releasing a moved magnet emits a physical drop wave whose strength is related to release speed. This is distinct from the continuous held-pressure field and should remain so.
- Reduced-motion preference may remove decorative animation, but it must not silently break the core direct-manipulation semantics.

## Visual pickup treatment

Content and navigation magnets share interaction semantics but may have intentionally different rendering strategies.

- Content magnets: pickup uses the shared transform chain, higher z-index, lift/scale, shadow, and subtle saturation/brightness change.
- Desktop navigation magnets intentionally use a crisp resting `left/top` layout path to avoid Chromium text rasterization softness, switching to transforms only once actual dragging begins.
- Navigation route-active styling may change face/shadow presentation but must not change measured geometry or trigger repacking. The Inventory graphic retains the same measured dimensions in Play and rest; opening, closing, successful paper deposits and count changes affect its illustration only. The leather magnet plays registered full-bag drawings, with one fixed viewport, body scale and lower seam anchor throughout opening, closing and paper deposits. Closing plays the same poses in reverse; the actual number remains live and the saved folder filter controls the illustrated rise. The leather flap pivots up and stays fully raised while folders rise in front of the lining. Close in reverse. On an intentional magnet activation, the docked inventory case slides up during the latter part of the opening sequence without changing the magnet's measured size. Direct and history navigation and reduced motion skip the case entrance.
- The persistent top navigation board must remain visible and interactive on every routed page, including History, on mobile and desktop and in every preset. Never replace it with a route-specific menu or add a collapse control for the board. Preserve the user's enabled magnets, saved arrangement, and Play preference; normal scrolling remains unchanged. The immersive full-screen Journal is explicitly allowed to temporarily cover the board; other covering surfaces need individual approval. Existing modal usages are not precedent for new ones.
- Content toggles reserve a stable slot for the check, even when selected and default faces have identical colors. A selectable Need uses an empty box and a filled, checked box. Its selected face uses the Positive color and matching ink. The button owns the whole target and exposes its state through `aria-pressed`. Selection keeps the same measured dimensions and does not affect navigation, drag, focus or physics.
- A pointer-held magnet must never gain an extra focus/selection ring. Do not hide such a ring with a held-state CSS override; prevent pointer pickup from creating/retaining focus at the interaction source.

Canonical visual implementation: `src/components/magnets/MagnetBoard.module.css`.

## Layout, first paint, and persistence

- Magnets remain hidden until the board has valid measured geometry (`data-ready=true`). Users should not see magnets animate outward from the top-left during initial load.
- Layout measurement and packing happen at the component/lifecycle source; do not patch first paint with runtime-injected CSS.
- Saved magnet layouts are viewport-class specific. Compact/mobile and wide/desktop coordinates remain independent. In a fresh default navigation layout, Inventory comes after all other enabled magnets. Wide packing places the bag against the available right edge of its row, clearing the Play switch; compact packing retains its existing order. Restored Play coordinates and user-defined order remain authoritative.
- Play restores positions all the way to the board edge. Packing uses an inset. A width change restores the matching coordinates before physics resumes and discards impulses from the previous layout. Navigation also restores its visual order.
- Turning off an optional navigation magnet must not erase its saved compact/wide coordinates or its place in the order. Hidden magnets are not part of physics/layout measurement but keep their last persisted positions for when enabled again; any restored position is still clamped to the live board bounds.
- Semantic/presentation changes such as active route, ARIA state, menu state, or callback identity must not repack navigation when geometry did not change.
- In the thin word strip shape, transparent space around a word is part of its physical button. Board measurement uses the full hit target. A font or preset change can resize ordinary and compound magnets; coalesce those size notifications on the next frame, after the browser delivers them. First layout remains synchronous when fonts are ready.
- The complete Feeling symbol can print beside the word or span the face. The shared Need renderer applies approved artwork by Need slug on every board. Word backing, printed stock, illustration strength, typeface, weight, case, and strip geometry are editable separately. Compact Words rating strips retain their reserved slider and action spaces.
- Long need labels must remain inside the board and may wrap; do not restore global `white-space: nowrap` behavior that lets a long need overflow its container.
- Compact rows share the catalog definition, renderer and word face with movable magnets. Explore links and saved Journal Needs open catalog entries. Inventory Needs open folders. Check-in preview and add buttons retain their local actions. Leave swipes to scrolling on fixed rows and keep full labels. Omit pickup, Play and stored positions on these rows.
- Magnets with action/detail text or role badges cap their minimum width at the available surface width. Their label, icon and role badge can wrap onto separate rows as text grows; badges must not cover the detail text or disappear to make the magnet fit. Layout measures that resulting geometry normally.
- Initial packing measures the physics control's live bounds. A first magnet too wide to share that row starts below the control, and a wrapped row clears its full measured height. In Play, a saved word that intersects the switch moves into the nearest free space. Other saved words keep their positions. A board with insufficient space or a rest layout obstructing the switch uses its measured packing. Ordinary navigation and content packing share a preset-controlled density; explicit spacing edits repack the current board, while saved arrangements are restored on entry. Touch target geometry and switch clearance remain unchanged.


- The modular home surface is always interactive, has no Play toggle, and never reads or writes saved positions. Its devices and captions are independent physical objects with paired initial columns on every route mount/reload; the existing solver owns drag, pressure, empty-space pushing, collisions and release. Unlike word boards, pickup waits for the existing movement threshold so an ordinary START press stays stationary; crossing the threshold cancels the key press and suppresses navigation. Passive hover and tilt do not disturb the home resting arrangement. Preserve original preset layouts during this migration.
- The home physics surface spans the entire inner panel, including the printed prompt and support link. Stationary printing is not an obstacle; objects may cover it and travel to every edge. Printed links remain native links when exposed. Initial placement measures the printing and shared padding. Home device housings stay rigid (no pickup scaling, lifting or rocking); they slide until solid contact, transmit the shove through adjacent housings, and stop at packed edges. Thin captions may lift over objects with a small held-state cue; the same solver uses damping (5.2), 0.62 pressure multiplier, 0.58 release scale and 0.04 edge restitution for this surface, with final contacts constrained before paint. Solid housings have stronger magnetic grip: damping 18, release scale 0.22, and a 12px/s resting-speed dead zone before integration and at frame end. Direct sliding and solid contact remain pointer-driven; a deliberate fast release still carries a short residual slide. Caption magnets and other surfaces retain their existing tuning.
- Solid home devices use swept positional contact constraints in the canonical magnet math and solver for direct drag, empty-space pushes, resting motion and corrections. They cannot interpenetrate or tunnel through another housing even on a large pointer sample. A blocked drag stops at contact; moving away or around the neighboring device resumes sliding. Device-device contact replaces the lifted-pressure branch only for pairs of solid housings; other word interactions retain ordinary pressure and collisions.
## Accessibility and gesture ownership

- Ordinary magnets remain real links/buttons with normal accessible names and keyboard activation. Words-stage compound magnets are accessible groups with a real label/drag-handle button and separate native action buttons. Feelings also have a native slider. Never nest a slider or button inside the handle button.
- Keyboard focus must remain visibly indicated when reached by keyboard.
- Pointer pickup must not manufacture keyboard focus.
- Touches beginning directly on an ordinary magnet or a compound magnet’s label handle belong to that magnet drag once the drag threshold is crossed and must not scroll the document during the active drag. Compound sliders and action buttons own their input independently: do not prevent their native pointer defaults, capture their pointer for magnet dragging, or suppress their keyboard focus. A slider retains the shared native range’s vertical-scroll arbitration.
- Touches beginning on empty board space remain scroll gestures unless the stationary pusher hold activates.

## Compound word controls

- `MagnetBoardItem.actions` and `controls` provide separate native header actions and a control area inside the existing physical shell. The original button/link path remains the owner of ordinary content and navigation magnets.
- Measure the complete compound shell, including its controls, through the existing packing owner. A rated word strip puts its label above a thin line, with options and dismiss beside them. An action-only magnet keeps its word and actions in a single row when space allows. Recaps use canonical artwork.
- A control’s pointer/focus interaction holds its own magnet steady. It remains a surface obstacle, with normal collisions and mass response for other magnets, rather than becoming a lifted pressure source. Do not disable other magnets’ collisions, pressure, tilt, or play semantics.
- A compound label stays a native tap target until the drag threshold. Capture and lift on a touch drag; leave taps on the button so they activate normally in mobile WebKit.
- Native value/status changes do not reset layout readiness or reconstruct the physics map. Compound dimension changes, including enlarged-text reflow, are observed and measured normally; viewport-specific layouts remain independent.
- The Words strip uses the line appearance of the shared native `IntensitySlider`. Its hit area and the label are separate so rating can start close to the label without picking up the magnet. The full-size slider is available in the options sheet.
- Regression coverage includes mouse and native touch rating versus header dragging, keyboard adjustment, stable geometry while rating, compact layout, direct toggling of other words, dismissal/Undo/restore, enlarged text, and the exact reported rating through Journal.

## Removed/superseded mechanisms — do not resurrect

The following mechanisms were deliberately removed after causing real regressions. They should not exist as dormant code, CSS overrides, compatibility paths, or commented-out alternatives.

1. **Page-coordinate drag math (`pageX/pageY`)** for direct magnet dragging. It produced scroll-depth-dependent displacement on iOS Safari.
2. **Separate individual CSS `scale:` on a translated magnet.** It composed with the transform in a way that scaled board translation and made deeply positioned magnets jump on pickup.
3. **Programmatic pointer `.focus()` plus a held-state `outline: none` workaround.** Pointer pickup now clears/prevents focus at the interaction source; keyboard focus remains intentional.
4. **One-hop lifted-neighbor “escape target” logic** that only nudged the immediate neighbor.
5. **Special lifted-neighbor velocity caps** such as the former `LIFTED_NEIGHBOR_MAX_SPEED` path.
6. **Disabling resting-resting collisions/coupling while a magnet is held** (the former lifted-state suppression path). That prevented pressure from propagating through a packed board.
7. **Runtime CSS/JS patches that merely hide magnet defects.** Fix the owning transform, coordinate, lifecycle, or physics code instead.

When replacing a magnet behavior, delete the superseded implementation in the same PR: remove old constants, state flags, branches, CSS selectors, comments, and tests that encode the old model. Do not leave an inactive implementation “just in case.” Git history is the archive.

## Regression coverage that must remain meaningful

Primary browser coverage lives in `tests/e2e/magnet-surface-interactions.spec.ts` and related magnet/navigation tests. At minimum, magnet changes must continue to cover:

- deep-scroll mobile drag alignment;
- pickup geometry that does not scale board translation;
- pointer pickup clearing focus rather than covering a focus ring;
- visible local held-pressure response on desktop and touch;
- pressure propagation through multiple resting magnets on mobile;
- empty-space desktop pushing and touch scroll/pusher arbitration;
- long-label containment;
- navigation order/geometry stability;
- compact/wide persistence separation;
- drag/click suppression and fling/release behavior;
- Play/rest semantics and first-paint stability.

Run `pnpm check` at minimum for magnet changes, and use the browser/repository validation path for interaction-sensitive changes as required by root `AGENTS.md`.

## Source ownership

Current source-of-truth files:

- `src/components/magnets/MagnetBoard.tsx` — lifecycle, drag, pressure, collisions, pusher, release waves, persistence integration.
- `src/components/magnets/MagnetBoard.module.css` — magnet rendering and pickup presentation.
- `src/components/magnets/magnetMath.ts` — packing, collision/math helpers, coordinate scaling.
- `src/persistence/magnetLayoutStore.ts` — viewport-specific saved layouts.
- `tests/e2e/magnet-surface-interactions.spec.ts` — direct interaction regressions.
- `tests/e2e/magnet-nav-order.spec.ts` and related navigation tests — navigation layout/order invariants.

If magnet behavior is implemented somewhere else, first ask whether that logic belongs in one of these owning layers rather than creating a second physics or presentation system.
