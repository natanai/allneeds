<!-- Generated from docs/design-system.json. Edit the JSON and run pnpm docs:generate. -->

# allneeds.app design language

This is the living visual/interaction design record for `allneeds` V2. Read it before changing UI presentation. It complements `AGENTS.md`: the agent contract governs implementation boundaries; this document records visual decisions the user has explicitly accepted.

## How to use this document

- Reuse an accepted pattern before inventing another treatment for the same job.
- Preserve behavior while improving presentation. A design pass must not remove, hide, disable, or silently relocate an existing function unless the user explicitly asks for that behavior change.
- When the user approves a new visual pattern, record it here in the same PR that implements it.
- When a later explicit decision supersedes an older one, update the older rule rather than accumulating contradictory variants.
- Consolidation is deletion-first: share only genuinely reused controls, remove their old implementations in the same change, and require a net reduction in production code. Otherwise match the canonical source closely instead of adding wrappers or configuration registries.

## Overall character

allneeds.app should feel tactile, calm, compact, and app-like rather than like a collection of generic web forms.

**Golden rule (explicitly clarified 2026-11-28):** The top navigation magnet board is the user's real-time personalized menu. Keep it visible, functional, and in the same app-shell position above every routed page, including History. Preserve the user-controlled individual magnets, arrangement, and Play preference. Page-level density changes must happen beneath it, never by hiding, collapsing, or replacing it. The board scrolls with the page. Covering it is exceptional: the immersive Journal is explicitly approved as a picked-up personal object. Do not assume a dialog or sheet is an approved exception merely because it is implemented by OverlayShell. Existing covering callsites require review; new exceptions require explicit approval and a recorded rationale.

- Preserve the playful magnet identity where magnets are the product interaction.
- For settings, feeds, utility controls, and secondary actions, favor compact native-app density: clear grouping, short labels, restrained borders, and less repeated explanatory copy.
- Space efficiency should come from hierarchy and grouping, not by making controls cryptic or removing capabilities.
- Use icons for familiar actions when they reduce reading load. Keep text when the icon alone would be ambiguous.
- Avoid oversized decorative buttons for routine utility actions.
- Use Customizer-owned theme tokens and derived `color-mix()` values rather than introducing independent hard-coded theme colors.

## Functional theme roles

**Accepted 2026-08-25.** The Customizer palette is defined by what each color does, not by the hue shipped in the default preset.

- The canonical editable roles are `Primary`, `Quiet`, `Text`, `Secondary`, `Action`, `Positive`, `Attention`, `Selection`, and `Outline`. Runtime code uses the corresponding `--primary`, `--quiet`, `--text`, `--secondary`, `--action`, `--positive`, `--attention`, `--selection`, and `--outline` custom properties.
- Default colors are only defaults. A role must keep the same semantic job when a preset or user customization changes its hue completely.
- Do not introduce hue-named runtime aliases for these roles. Older saved themes may still contain the former hue-keyed fields, but those names belong only in the persisted-theme migration/read boundary and must never be emitted by new saves.
- Presets, Customizer state, magnet tone props/classes, feature CSS, startup prepaint, and regression tests all use the functional role vocabulary.
- The Design Lab main and actual-size previews inherit the live Customizer palette and roundness from the page. The lab must not maintain duplicate live palette or roundness controls. Fixed preset-comparison swatches may render independent preset snapshots because their purpose is explicit side-by-side comparison.
- The semantic-vocabulary regression test is permanent and should fail if a removed hue-named CSS token or magnet tone is reintroduced into runtime source.

**Palette-independent choices requested 2026-10-15.** Selection must remain understandable when the person assigns the same color to several functional roles. Color may reinforce a choice, but cannot be its only visible confirmation.

- Content magnets reserve space for a check so a choice never moves the word. Selectable Need magnets show an empty box before selection and a filled box with a bold check afterward. Navigation, pointer pickup and keyboard focus keep their own cues.
- Check-in word magnets show the actual `Fits` or `Maybe` decision in Matches, search, My words, and partial-comparison views. Fits may use a small check; Maybe stays explicitly tentative. Not this time moves the word into the recoverable dismissed-word list for this check-in. A clue-match percentage or `From your observation` label is context, never confirmation of a choice.
- Body-area markers retain passive selection checks. In the check-in Body clues sheet, selected sensation toggles use the explicit Remove action described below. Decision/intensity buttons and emotional-map alternatives expose their selected response with a check as well as their existing semantic state. An untouched alternative does not acquire a check merely because it is available.
- Optional situation scales use an inset selection ring and explicit `Selected: N of 5` / `No rating selected` text. A restored in-between rating says `Previous rating retained`; never round it into a button the person did not choose. Their Not sure action clears the rating; it is not a separately persisted response and must not pretend to be a pressed choice on untouched scales.
- Current word-view tabs use an underline, and the desktop body-area rail uses an inset leading stroke. These are view markers, distinct from checks for chosen body cues. Keep their labels and normal keyboard/focus behavior.
- Checks and text inherit Customizer-owned foregrounds. Do not introduce fixed rescue colors or overwrite a person's saved palette. Identical fill roles must work; an arbitrary palette with unreadable text/foreground contrast is a separate constraint, not solved by a checkmark.
- Shared Need icon masks use the current foreground ink rather than fixed black, preserving the same glyph while remaining visible on dark faces. Approved identity-specific artwork and ink treatments keep their existing ownership.

## Paper default for allneeds.app

The default places glossy charcoal boards on a light paper canvas. A broad, cool daylight reflection and a dimmer warm reflection give the smooth coating depth. Board tint and enamel stay still during interaction. A band of the canvas separates persistent navigation from the lower home panel. Home shortcuts are matte molded ivory, red and mustard housings with shallow neutral artwork recesses, the existing eye, pulse and sprout, and a small rectangular START key. They share a baseline and use separate paper word captions. The device and caption are independent physical magnets and native destination links; tapping either depresses the associated key briefly before navigation. Positions reset on each home load and there is no physics toggle or explanatory copy. The smaller underlined alexithymia support link remains independent. The copy reads “Collect strategies for all your needs. Start anywhere.”

Across the site, reading surfaces stay light. Navigation and word magnets use close-trimmed lowercase typewriter lettering. Transparent space around ordinary word strips belongs to the physical control. Choosing a word, picking it up, changing an intensity, and focusing from the keyboard retain their distinct cues. The existing Need identities, Journal, graph, wheel, and check-in controls keep their own geometry and functional colors. Default uses compact shared magnet packing, editable under Word magnets; Classic and Win95 retain their former packing density. Home doorway captions are intrinsic-width word magnets centered below their housings, not full-width strips.

Fresh visits, Default and Reset use the molded shortcut recipe on the existing paper/enamel appearance. Untouched old Default records migrate; personal settings and saved arches retain their composition selection; both compositions share the same editable face and magnetic solver. The former paper arch can be reconstructed from the same controls. The prepaint and mounted app share the same reader. The installed icon continues to use the three-door mark.

The modular homepage is one uninterrupted magnetic panel. The prompt and support link are printed beneath the movable devices and captions; the entire panel is available for play without any extra affordance. The original resting design is restored on navigation, and direct manipulation should slide smoothly without resizing the objects.
The molded instruments are solid housings that physically bump one another instead of passing through as flat words. Their contact geometry governs direct manipulation; thin caption magnets can lift over them. Strong magnetic grip makes the housings settle promptly on release and resist incidental disturbances without hindering deliberate sliding or solid contact. Neither requires an affordance or a new user-facing setting.
## Built-in and personal presets

Default uses printed word magnets on black enamel, paper, cardstock and three molded instruments. Classic retains the violet raised controls and original panels. win95 uses a teal desktop, gray bevels, navy title bars and desktop lettering. Each is a saved combination of the same palette, corner range and appearance controls.

The three recipes appear in the preset picker. Personal recipes remain available. Older saved profiles can still load their palette and material values, including values from retired recipes. Preset selection preserves personal navigation magnets. Board gloss, paper stock, print, key relief and window treatment remain editable.

### Advanced appearance controls

Advanced opens one group at a time: Magnetic boards, Paper and canvas, Shared materials, Home instruments, Word magnets, Lettering, Page layout, or Windows and controls. Each group exposes only the controls applicable to the selected part. Color sources can link to the palette or take a custom hex value. A global instrument display choice applies to the open tool and the Customizer itself.

**Approved 2026-11-28.** Home shortcuts have independent silhouette, pigment, dimensions, edge relief, sheen, contact shadow, inset visibility/geometry, artwork ink/size/position, START visibility/geometry/ink, caption backing/type/spacing and press settings. The same material composition paints the homepage and Customizer sample in every preset; hiding the inset or key never changes the selected material or destination. Default uses solid matte pigment rather than polished LCD simulation. Colors accept arbitrary hex or linked semantic roles. Continuous values use sliders; small categorical sets use radio controls, and dropdowns in Advanced require at least four meaningful alternatives. Presets are editable recipes, not preset-name CSS branches. The normal native link preserves keyboard, modified-click and reduced-motion behavior.

Both saved shortcut compositions use independent physical housings and caption magnets on the same solver and the same editable face, caption, artwork, key and press lifecycle as the live preview. Original layout is migrated to Spaced columns; Customizable instruments is migrated to Compact group. Stored keys and other saved appearance values are unchanged. Arrangement changes initial spacing only; there is no separate stationary renderer, legacy paint, or physics toggle. Historical framed, arch and folded silhouettes remain editable shape recipes. Review the changed historic visuals against approved references before merging.

Shortcut press feedback uses one pointer/keyboard lifecycle shared by the homepage and Customizer sample. Press begins on pointer-down, remains held through native click, and navigates after only the remaining configured press duration; a long hold has no additional delay. Canceling a gesture releases without navigation. The key moves vertically without translating the housing or caption, its shadow layers interpolate continuously, and reduced motion bypasses the navigation delay. With the key hidden, the housing itself supplies the press cue.


Board sheen runs from brushed through matte to satin. The experimental Enamel gloss slider adjusts a fixed photographic reflection over the chosen board color. A single field of reflected light fades into the pigment on long boards. At zero the coating and its painted edge disappear. The Board sample, navigation, home and word boards share the same material. Paper texture runs from drafting grid through smooth paper to grain. Border width, shadow depth, inks and lettering accept intermediate values. Keyboard, touch and first paint use the same settings.

Default, Classic and win95 use the same controls as personal presets. Selecting another recipe applies its values immediately and after reload.

In Windows, title bars, field color, bevel strength, keyboard focus, taskbar placement and browser bar color can be edited independently. The taskbar opens the existing menu and can focus the current page. Layout also offers a compact desktop menu with a vertical app label and highlighted commands. The menu accepts arrow keys, Home, End and Escape alongside its usual Tab navigation. Paper sets the canvas color. Doorways offers an open desktop and icon shortcuts. Lettering offers classic system sans. The design references the original [Windows 95 desktop](https://www.computerhistory.org/revolution/artifact/303/1205) and [Microsoft’s usability study of the Start button and taskbar](https://chi1996.acm.org/proceedings/desbrief/Sullivan/kds_txt.html).


Approved systemic material direction: Surface arrangement (Original panels, Attached to board, Lifted sheets, Match the activity) is a single editable recipe property. Match the activity places catalogs and reference objects on the board while sustained writing and reading use lifted sheets. The same palette, stock, edges, depth, recess and key settings govern material roles across routes. Existing named and custom recipes retain original panels unless explicitly migrated; untouched former Default upgrades. Material paint is centralized rather than preset-specific. Actions alongside paper use word magnets; measurement controls use physical keys. Preserve the persistent navigation, native actions, data semantics and special Journal behavior. Review the whole migration before a single release merge.
A physical reference sheet groups its title and evidence as one paper face with a printed divider; its legacy panel composition uses the same semantic children without a wrapper box. A lifted writing sheet uses unframed sheet bodies and printed sections, with a subtle writing-field rule and native focus feedback. These composition roles share the material engine, not route-specific color and shadow recipes.
## Need magnet identities

**Accepted 2026-08-25; refined 2026-08-27.** Need magnets may develop distinct full-face identities while preserving the shared physical magnet shell.

- Identity work must not change shared shell padding, border/shadow semantics, physics, pickup behavior, or Customizer roundness. Visual identity belongs inside the existing shell. Explicitly approved icon content may change a particular magnet's measured intrinsic width, as with a two-sided icon treatment, but the shared board must measure that real geometry normally rather than patching or faking dimensions.
- Full-face art should use Customizer-owned functional roles and remain legible across every real preset, including near-monochrome Refrigerator. Do not hard-code rescue colors for one design.
- Primary Need icons should remain visually distinct across the site. Before proposing a new Need identity, compare its primary glyph with the full existing Need-icon inventory and approved identities. Do not reuse another Need’s primary glyph as the main symbol. A familiar motif may appear only as a subtle secondary echo when relatedness is intentional, unless the user explicitly approves stronger reuse.
- Multiple visible icons on one Need magnet require an approved conceptual reason, such as distinct function lenses. A unified Need without lenses should default to one primary icon, with additional meaning carried by full-face artwork rather than extra glyphs.
- The live Design Lab at `/design-lab/need-magnets` is the canonical approval surface. Main/actual-size candidates inherit the site-wide Customizer, fixed rows show every preset, and candidates should be judged through the full 0–200% roundness range.
- Standalone mockup HTML is not the normal audit path. Put previews into the live lab unless the user explicitly asks for an offline artifact.
- Production controls are optional comparison aids. Remove them when the direction has narrowed or they waste review space. Once a candidate is approved and promoted, remove it from the active lab set; Git history is the archive.
- If a concept intentionally removes the visible icon while keeping its label offset, preserve the real icon slot and hide only the glyph rather than faking the spacing with audit-only padding.
- Artwork intended to meet a magnet edge must reach the true SVG/view-box edge, especially at 0% roundness where accidental gaps become obvious.
- **Connection · Constellation is the first approved Need identity.** It retains the existing Connection link icon, uses a networked path-and-node mask across the full face, and derives its icon/art fade from `Positive` to `Primary` over a `Selection`/`Quiet` face. Canonical production references are `src/features/needs/NeedsPage.module.css` and `public/icons/needs/art/connection-constellation.svg`.
- **Safety · Layered Cover is approved.** It replaces the generic shield with an umbrella icon and uses three overlapping full-face cover layers to communicate buffered protection rather than security-software branding. Its face mixes `Quiet` with `Selection`; the umbrella fades from `Primary` toward `Positive`; and the layered artwork blends `Primary`/`Positive` into `Action`/`Primary`. Canonical production references are `src/features/needs/NeedsPage.module.css`, `public/icons/needs/safety.svg`, and `public/icons/needs/art/safety-layered-cover.svg`.
- **Understanding · Converging Map (U4D) is approved.** It pairs a route-map icon on the left with a perspective-pair icon on the right so the magnet gestures toward the approved `Making sense` and `Understanding between people` lenses without splitting the Need. Two full-face fields converge toward the center to communicate one workable picture built from distinct orientations. The face blends `Quiet`/`Selection` into `Selection`/`Action`; the route-map uses `Primary`, the perspective-pair uses `Secondary`, and the converging art fades from `Primary` to `Action` at restrained opacity. Canonical production references are `src/features/needs/NeedsPage.module.css`, `public/icons/needs/understanding.svg`, `public/icons/needs/understanding-perspective.svg`, and `public/icons/needs/art/understanding-converging-map.svg`.
- **Clarity · Pulse (C4B) is approved.** It pairs a Focus icon on the left for `Making things explicit` with a Compass icon on the right for `Getting clear within yourself`. A continuous pulse runs across the face to show both lenses as ways of reading or locating relevant distinctions more clearly. The face blends `Quiet`/`Selection` into `Selection`/`Positive`; the Focus icon derives from `Primary`/`Text`, the Compass from `Positive`/`Text`, and the pulse art fades from `Primary` toward `Positive`/`Text`. Canonical production references are `src/features/needs/NeedsPage.module.css`, `public/icons/needs/clarity.svg`, `public/icons/needs/clarity-compass.svg`, and `public/icons/needs/art/clarity-pulse.svg`.

- **Honesty · Heart to Honesty (H1) is approved.** It uses one Honesty-specific heart-and-voice icon, with a corrected-path field behind it. A faint abandoned route ends before the label area while the stronger route resolves toward the `Honesty` label, making the Need itself read as the destination rather than something being crossed through. The face blends `Quiet`/`Selection` into `Selection`/`Quiet`; the icon derives from `Primary`/`Text`; and the corrected-path art fades from `Primary`/`Text` toward `Action`/`Text`. Canonical production references are `src/features/needs/NeedsPage.module.css`, `public/icons/needs/honesty.svg`, and `public/icons/needs/art/honesty-corrected-destination.svg`.

- **Accountability · Responsibility Mosaic (A1) is approved.** It replaces the former clipboard/checkmark compliance metaphor with one Accountability-specific four-piece mosaic icon and a larger field of contributing pieces. The composition represents recognizing the part that is ours without claiming the whole outcome, matching the audited distinction between responsibility and totalizing blame. The face blends `Quiet`/`Selection` into `Selection`/`Positive`; the icon derives from `Primary`/`Text`; and the mosaic art fades from `Primary`/`Text` toward `Action`/`Text` at restrained opacity. Canonical production references are `src/features/needs/NeedsPage.module.css`, `public/icons/needs/accountability.svg`, and `public/icons/needs/art/accountability-responsibility-mosaic.svg`.

## Magnet physics

**Accepted 2026-08-25; superseded and expanded 2026-08-25.** A magnet being actively held behaves like a pressure source above the shared magnet surface. Think of lifting it as pushing air down into the board: nearby resting magnets are forced radially away, then their own motion, coupling, and collisions carry that disturbance outward through the packed container.

- This is an enhancement to the existing physics, not a replacement: preserve pickup alignment, direct drag tracking, fling/release behavior, collisions, wobble, empty-space pushing, persistence, and Play/rest semantics.
- The held magnet remains attached to the pointer and is conceptually above the surface, so resting magnets yield to its pressure rather than pushing the held magnet off the pointer.
- Pressure reach scales from the physical sizes of the interacting magnets instead of using a separate displacement target. The held interaction applies acceleration/force; normal damping, mass, edge restitution, and collision response dissipate the energy.
- Do not impose a special held-state speed cap on neighboring magnets. The board is one physics system: while one magnet is held, all resting magnets must continue their ordinary surface coupling and hard-contact response so motion can propagate beyond the first neighbor through several tightly packed magnets.
- The response should be clearly perceptible on both desktop and touch without becoming an unbounded explosion; tune force, damping, mass, and restitution rather than stopping propagation with an artificial per-neighbor cap or by disabling resting-resting collisions.
- Pointer pickup is direct manipulation, not a focus treatment. A pointer-held magnet must not acquire an extra focus/selection ring; keyboard focus remains visibly indicated when navigating without pointer pickup. Do not implement this by hiding a held-state focus ring in CSS—prevent pointer pickup from creating/retaining that focus state at the interaction source.

## Touch and control sizing

- Important direct touch controls should retain an approximately 44px touch target even when their visible treatment is compact.
- Compact controls can use smaller typography and tighter internal padding, but should not become difficult to tap.
- Disabled/unavailable actions should remain understandable through state and context rather than simply disappearing when the function still matters to the user.

## Body-cue match language

**Accepted 2026-08-27.** Preserve Body Cues as a first-class tactile experience and use one shared body-clue scorer wherever its authored associations appear.

- Display a whole-number `Clue match` as fit to the cues the person entered, not as probability, confidence, certainty, accuracy, diagnosis, or a share of all possible Feelings.
- Candidate matches are independent. They do not have to sum to 100, and the first-ranked candidate must not become 100 merely because it ranks first.
- Body Cues and the body channel within Alexithymia Support read the same forward association strengths and use the same formula. Do not restore the legacy per-emotion-normalized reverse weights as a scoring path.
- Compass candidates do not display percentages until that clue channel has its own approved numerator, denominator, and missing-data behavior.
- `Not this time` is a current-check-in choice outside the score. It must not create a device-wide penalty for that Feeling in unrelated situations.

## Alexithymia Support check-in


**Subtractive check-in pass approved 2026-12-11.** The active workflow shows one compact progress indicator in the device bar, no site branding or repeated step captions, and only task-relevant visible headings and instructions. Semantic headings and accessible control names stay available. One forward action advances with or without choices; it preserves earlier explicit selections. Keep explanations in Info or contextual disclosures, retain clear action labels, selected states, source attribution, and the explicit Journal handoff. Preserve canonical materials, magnet behavior, and data.
**Accepted 2026-08-28; expanded 2026-10-28.** Alexithymia Support is a five-stage, present-moment working surface: `What happened?`, `Clues`, `Words`, `Needs`, and `Your words`. It is not a lesson, detached practice mode, diagnostic test, treatment, or strategy library.

**Needs and recap refinement accepted 2026-10-28.** Need selection is its own skippable stage before the final composer. It opens with possible Needs from the existing canonical Feeling-to-Need cross-references for the person's `Fits` choices. Suggestions name their source Feelings and require an explicit selection; they do not create a Need in the sentence or Journal by themselves. Deduplicate shared Needs without treating frequency or Feeling intensity as a probability or priority. Keep observation-derived possibilities separately labeled, and keep the complete Need catalog available through Add Needs above the suggestions. `Maybe`, rejected words, Faux Feelings, and unbridged working words do not acquire invented maps.

- When there are suggestions, put “Tap any needs you connect with.” above them. Show the selection count beside Add Needs. Use the space on each suggestion for the checkbox and the source Feelings. Tapping anywhere on the magnet selects or deselects it. The full Need picker shares this cue. Recap magnets still open the Need page.
- Continue preserves prior explicit choices whether a stage is answered or left empty. The final page is a recap and sentence-building surface, not a second Feeling assessment or a ranking task.
- **Recap magnets requested 2026-10-28.** Both chosen feeling words and Needs reuse the shared `MagnetBoard`, with Play on by default and independent persisted layouts. Feeling magnets show the existing Fits/Maybe decision, any reported intensity, the correct role badge, and canonical Feeling artwork where available. Tapping opens the existing read-only word preview; full references retain the saved-check-in return. Physical positions never change sentence order, ratings, or choices. The earlier plain recap list is retired. Keep the former left/right ordering and row-level removal controls absent; do not introduce another prioritization task or sort by intensity. A secondary Edit feelings action returns to Words; Edit Needs returns to the dedicated Needs stage.
- Saved four-stage v2 drafts move the old final composer to step five while retaining all choices and personal text. New drafts use schema v3. Earlier stages keep their meaning; migrated final-page scroll resets for the new recap geometry.

**Plain-language addendum accepted 2026-08-29; naming refined 2026-10-11.** The public doorway and in-product label are `Alexithymia support`; an Info disclosure defines alexithymia without requiring the user to identify with it. `Overall feeling` replaces the public label `Feeling shape`, and `Other emotion word` / `Your word` replace the internal-sounding `Working term`. These display labels do not change routes, scoring roles, fixed catalogs, or persistence values.

**Disclosure hierarchy refined 2026-08-30.** The Alexithymia support landing page has one explanatory disclosure affordance: the Info button beside the primary check-in action. Do not duplicate the same safety/matching explanation in a persistent landing-page card. The Info sheet may lead to `How matching works`, and that friendly in-app explanation may then offer the deeper technical methods and sources document. Public methods documents that are intentionally served directly from `public/docs` must remain readable as raw browser text without depending on Markdown rendering; avoid Markdown heading markers, inline-code/backtick notation, Markdown link syntax, and table syntax on those public copies, and show human-reachable source URLs directly.

- At compact widths, use a full-bleed mobile stage with a compact app bar, safe-area padding, one immediate job, and a persistent next action. Do not restore the legacy stack of outlined region cards or expand every option into the page.
- Body and Overall feeling are optional peer clue cards. Body opens one canonical region at a time in a bottom sheet and returns selections to a compact clue tray. A labeled mobile area chooser exposes all nine areas, and `All body cues` expands the full list inside the same sheet. Desktop retains its region rail. The separately disclosed full Body Cues tool has an explicit apply-and-return action and keeps its check-in work separate from the independent tool draft.
- Feeling and Need choices reuse the shared `MagnetBoard`. Feeling selection/rating happens directly on the Words magnets; optional word details, score explanations, and full Need browsing open in focus-managed sheets so research copy does not displace the working task.
- Use familiar icon-only controls for Back, Close, Info, Copy, and Read aloud when context supplies the label; retain accessible names and approximately 44px targets. Keep text for semantic choices such as `Fits`, `Maybe`, and `Not this time`. The Journal handoff is `Continue in Journal`, with a nearby explanation that review and Save happen there.
- `Clue match` is a compatibility estimate derived only from clues the person chose. Candidate decisions and selected Needs remain direct user choices outside the score.
- **Words magnets.** Catalog Feelings use wide, thin word strips with a hairline under the label and the two actions beside it. Use the shared `IntensitySlider` with its line appearance and a 24px native hit area. The options sheet offers the full-size slider. A 1–10 setting keeps the Feeling as Fits and shows a check and small chosen value. Zero clears the choice. Reserve artwork for recap and reference surfaces.
- Word magnets have separate native controls beside a real label/drag-handle button. The label area moves the magnet; slider gestures rate it without picking it up. The edited magnet remains steady during native control input. Its selection/value updates must not reset the board, hide controls, or repack unchanged geometry. Other magnet physics remain on by default.
- The per-word × means Not this time and hides the word from all Words-stage views and search for this check-in. Undo is immediately available in the persistent Words action area; Show dismissed words restores a candidate without inventing a selection or rating. The catalog is unchanged and a new check-in starts without those dismissals.
- On mobile, the Words app bar, scrollable content, and Continue footer are separate rows inside the same viewport. The footer takes the space required by the selected count, Continue, and Undo, including at enlarged text sizes. Back returns to Clues. On the Home Screen, leave room below the bottom keys and sheet actions even when the phone reports no safe-area inset. Desktop keeps the selected summary and actions in its side rail.
- The per-word thin black magnifying glass opens the options sheet for definitions, role, clue match, and manual choices. A Feeling's label also opens options, which keep the same immediate 0–10 slider. Maybe remains tentative and clears a reported intensity; show it only when chosen. Other emotion words, Faux Feelings, and personal words keep their roles and use a one-tap toggle without a rating. They live under Other words, which starts collapsed and opens for matching search results and selected words in My words. Closing the sheet preserves changes. Recap word previews remain read-only.
- A rated canonical Feeling transfers through the normal Journal `JournalFeelingRating` intensity schema and may be graphed in History. Unrated Feelings retain `ratingSource: 'unknown'`, and `Maybe`/rejection clears a previously reported intensity. Other emotion words and Faux Feelings retain their distinct guided-support roles and must not silently become catalog Feelings.
- The final composer may use only the person's observation, selected words, and selected Needs. It must not infer a Need, generate a request, or offer a lane-local care recommendation. Selected Need magnets route to the canonical Need pages and their strategy decks.
- Intentional reference handoffs provide a dedicated return to the same stage, word view/search, and scroll position. The return action remains available while following further reference routes in that visit. Browser Back and Forward follow the check-in stages. Independent visits and reloads offer fresh/continue with the saved step and last-edited time; they do not force an old check-in to reopen. `Start over` is the explicit whole-check-in discard boundary.
- First-use text defines unfamiliar terms. Match details use ordinary labels before research terms, and percentages are explained as similarity to chosen clues rather than probability. Observation guidance must never present a person's interpretation, identity, report of harm, or report of coercion as unreal.

**Responsive hierarchy accepted 2026-08-29; expanded 2026-10-28.** The same five-stage journey must read as a guided workspace rather than a stack of equal cards.

- The app bar uses the same compact progress indicator at every width. Only task-relevant visible headings and instructions remain; accessible stage headings retain focus and navigation semantics.
- Desktop stages use available width for a task-and-context layout: the active work stays in the main column while selected clues, word choices, or the next action stay in a quieter side rail. Do not render a widened mobile stack or abandon the persistent next action.
- Mobile remains a single-column, full-bleed flow. Avoid horizontal document panning. Body-area discovery must not depend on discovering a horizontally scrolling strip; use the labeled full-width area chooser and show the area count.
- In the Body-clue sheet, desktop uses a body-region navigation rail and a separate sensation workspace. Selected sensations may expand to reveal intensity, but unselected sensations should remain compact.
- Overall feeling groups `Pleasant or unpleasant` and `Energy` as the first, broadest place to start. `Ability to influence what happens` and `Familiar or surprising` remain optional situation detail. These groups establish sequence without implying that any input is required or more diagnostically valid.
- Do not box every element. Use spacing, dividers, type scale, restrained surface color, and one clearly emphasized action to distinguish primary work from reference material.
- Generated statements repeat the grammatical frame for each selected term (`I feel anxiety and I might feel overwhelmed`) so official Feelings, Faux Feelings, and working terms can coexist without silently renaming or reclassifying any word. `Maybe` uses tentative wording and retains its decision in Journal context; older entries do not acquire invented decisions.

**Audit repairs accepted 2026-10-13.** Navigation, answer replacement, and reference handoffs must have distinct meanings.

- Each stage has one primary continuation. `Continue to words` works with any available clues or none; Words offers `Continue` when words are kept and `Continue without a word` when none are kept. Continuing and skipping never clear earlier answers.
- Observation help and recognized-word previews stay in the check-in. Full canonical references are deliberate exits with a return action. Canonical Need pages continue to own strategy decks.
- **Observation-help refinement accepted 2026-10-14.** Keep the first-step writing prompt on the page; its optional help is the existing compact dialog with one Writing tips heading, a brief concrete-writing prompt, one example, and the standard Close control. It has no sheet handle, internal subheadings, or duplicate footer return button. Use a quiet Observations guide link with the visible and accessible description Leaves check-in. The normal guarded reference handoff saves the check-in and provides Return to check-in at the destination; its separate Observations draft remains independent. Do not duplicate a tip rail or describe Quick Check as though it were inside the check-in. Sheet gestures follow the shared rule below, not this dialog treatment.
- **Phone feedback accepted 2026-10-14.** A placed emotional-map point displays `Point selected`. Group `Mixed feelings` and `Not sure` visibly under `Instead of a point`; neither is another confirmation step. Keep Clear beside the current choice as a quieter action rather than another full-width choice. This shared presentation applies to the check-in and Journal without changing coordinates or mood meanings.
- Read aloud becomes `Stop reading`, with a stop icon, from the moment reading is requested. A second activation cancels rather than restarts speech. Completion and error restore Read aloud; editing the statement, changing steps, or leaving the check-in cancels its current utterance. Delayed events from an old utterance cannot change a newer reading's state.
- Clearing observations, body clues, kept words, or selected Needs is explicit and offers immediate Undo. Done and leaving an optional chooser preserve its current choices.
- On the final step, show the editable sentence above the recap on phones. With an observation, use ‘When …, I felt … because I was needing …’ and ‘I might have felt …’ for Maybe. Without one, keep the present tense. Changes to the observation, chosen words or Needs refresh the draft until the person edits it. Keep personal edits, including an intentionally empty field, through Journal handoff. Offer a preview and Undo when replacing personal wording.
- An uncertainty-only check-in can continue into Journal and be saved without invented prose, Feelings, Needs, or ratings. An occupied Journal draft has a direct recovery action and is never overwritten by the incoming check-in.
- Word search stays within Matches, All words, or My words, with truthful empty states and full radio arrow-key behavior. Custom words use Unicode-safe identities and do not display unavailable comparison instructions.
- Stage changes focus the new task heading and reset the owning mobile workspace scroller. Reference returns restore context. Need browsing initially focuses a non-input control, and optional scales expose their endpoint meanings to assistive technology.
- Draft write failures are visible. A failed persistence boundary must not navigate away and imply the check-in is safely retained.

**Remaining sheet repairs accepted 2026-10-17.** Expanded guidance must not squeeze the task label, and completing an optional chooser must not require reaching the end of a long list.

- **Body-clue action clarity requested 2026-10-28.** The selected sensation's existing toggle says Remove rather than showing an actionable checkmark that resembles completion. An unselected row keeps its plus. Accessible names state add/remove and retain the sensation's description. The selected surface and open slider still convey inclusion; intensity changes are retained as they are made, and Done or closing the sheet preserves them. Keep one toggle per row and the same removal behavior, without another confirmation or completion step.

- Rating Info keeps the existing native disclosure and unchanged explanation. The heading retains its full row; expanded text appears below it in regular body type. The fieldset's accessible name remains the rating label, not the expanded paragraph.
- Overall feeling and the check-in Need picker place their existing Done action in the shared overlay footer, outside the scrolling body. Need selection count remains visible there; Clear is a quiet secondary action shown only when there are choices to clear. Done with no choices is the same leave-without-choosing path, not a requirement to select something.
- Need search occupies a shared toolbar outside the scrolling results so it stays reachable without covering choices. The picker keeps a stable workspace height while searching so the field does not jump down or crowd out a result after filtering. Clear uses a short visible label with the full accessible name Clear selected Needs. The unchanged Need explanation moves into the shared About Needs disclosure; the magnet board loses its redundant outer frame. Keep every Need, the shared tactile magnets, selection checks, and physics-on default. Do not reinterpret this cleanup as permission to redesign individual Need identities.
- A mobile sheet's handle/header supports direct downward drag-to-dismiss. A long downward drag or short deliberate downward flick closes it through the same Close path, preserving choices and restoring focus. Short, upward, sideways, and cancelled gestures return to rest. The gesture starts only on noninteractive header/handle space, never on the body, controls, map, or magnets. Desktop dialogs and fullscreen Journal do not acquire this gesture; Close, Done, Escape, and backdrop behavior remain available.

**Guided Journal entry accepted 2026-10-14.** `Check-in` is the activity performed by the existing Alexithymia support lane, including for people who do not identify with alexithymia. Do not introduce a second guided-entry feature.

- Observations offers `Continue with check-in` once text exists, before or after Explore, with a quieter `Write directly in Journal` alternative. The existing first step opens prefilled and editable; Clues, Words, Your words, and Journal review/save follow normally. Body clues and overall-feeling ratings remain optional.
- Persist the Observation suggestion snapshot with the check-in. Feeling/Faux Feeling possibilities keep their canonical roles and appear on the existing word surface labeled `From your observation`; after the person revises the check-in text, use `From your earlier observation`. Body-clue scores remain independent. Need suggestions remain optional additions in the existing Need section. Suggestions never select themselves, acquire an intensity, or populate Journal/History as reported choices.
- A guide visit from the current check-in offers `Use in this check-in`. It updates that same check-in's observation while retaining body/overall clues, word decisions, ratings, custom words, selected Needs, and personal wording. Merely returning does not apply anything. An unrelated saved check-in requires an explicit continue-or-replace choice; stale tabs cannot overwrite a newer check-in.
- Handoffs durably write the destination before navigation and retain the independent source Observation draft. Direct writing opens a prefilled Journal draft only when the new-entry draft is unoccupied; otherwise offer the existing unfinished Journal without appending to it or replacing it.
- Direct writing during an active check-in uses the same canonical Journal transfer as the guided continuation: preserve explicit choices and personal wording, and complete that same check-in on a matching Journal save. It must not leave a second unfinished check-in behind after saving the entry.
- History's `New entry` first offers a compact standard dialog, with `Guided check-in` emphasized and `Write directly in Journal` immediately available. A checkbox can explicitly remember the chosen starting method on this device. Never infer that preference from usage. Existing Journal drafts resume first, and editing saved pages stays direct.
- The menu's `New journal entry` and optional Journal navigation magnet use that same entry doorway and preference. Explicit direct-writing and check-in-review handoffs continue opening the composer directly.
- The entry-doorway URL is consumed when a writing method opens, so browser Back returns to the originating page without reopening an already completed method choice.
- Route-landmark focus yields while a modal owns focus. Switching from the entry choice into Journal must keep focus inside the new writing surface rather than move it to the background when the URL update finishes.
- A remembered starting method opens directly on subsequent New entry actions. A quiet alternate-method shortcut remains beside New entry, and `New entry preference` can restore `Choose each time` or change the explicit preference. The writing/reading Journal surface retains its accepted full-screen design and conditional page turns.

**Navigation refinement 2026-10-12.** `Check-In` is an optional Customizer navigation magnet, off by default, that leads directly to `/alexithymia-support`. The icon reuses the exact homepage Feelings doorway pulse asset (`public/icons/feature-feelings.svg`) as a Customizer-colored mask using the doorway's `contain` sizing inside the existing magnet icon slot; no separate pulse SVG is maintained. The approved shared mark is a single continuous, gently balanced signal trace with a central high peak, smaller neighboring deviations, rounded stroke joins, and flat lead-in/out. Its `2.5` SVG stroke width exactly matches the Observations eye and Needs sprout doorway marks; keep the shared SVG stroke rather than separately scaling either usage. It has no detached circle, heart, or endpoint ornament, and is legible at approximately 20–22px. Its accessible name remains `Feeling check-in`. It uses the normal physical navigation board and preserves independent compact/wide layouts. Overall-feeling coordinates selected in the support lane transfer to the Journal's optional `mood` field, without inventing unselected ratings or claiming to identify a feeling.

## Canonical utility controls

### Shuffle

**Accepted 2026-08-24.** The canonical Shuffle treatment is the icon-only crossed-arrows control used on the Feelings and Needs magnet browsers.

Canonical references:
- `src/components/forms/ShuffleButton.tsx`
- `src/components/forms/ShuffleButton.module.css`

Visual/interaction contract:
- crossed-arrows shuffle SVG, not a circular refresh arrow;
- icon-only when surrounding context makes Shuffle clear;
- accessible `aria-label` remains required;
- roughly square 44px touch target;
- white/light surface, strong theme outline, `var(--radius-lg)` corners;
- small tactile downward shadow and a slight lifted hover/focus state;
- do not create a separate pink text-pill Shuffle variant for another page.

### View mode / card arrangement

**Accepted 2026-08-24.** A view-mode icon should preview the arrangement the action will produce.

- **View all:** show multiple cards arranged vertically, matching the expanded strategy list.
- **View one at a time:** show overlapping/stacked cards, matching the deck presentation.
- Do not use a generic table/grid glyph when the resulting layout is specifically a vertical card list.
- Keep the text label where it meaningfully disambiguates the mode.

## Compact settings language

**Accepted 2026-08-24.** The Customizer is the canonical reference for dense settings UI.

References:
- `src/features/customizer/CustomizerPanel.tsx`
- `src/features/customizer/CustomizerPanel.module.css`

Rules:
- Prefer compact settings rows over large stacked form cards.
- Lead with a small recognizable icon, a short title/status, and a trailing control.
- Avoid repeating the same explanation in both a heading and helper paragraph.
- Group related settings into visually coherent sections that contribute their full intrinsic height to the scroll layout; never allow compacting to collapse a functional section out of view.
- Device capability controls should remain visible as an explicit Device section even when a capability is unavailable.
- Native browser controls should be used directly when platform behavior depends on a trusted user gesture (for example the color picker on iOS Safari).

## Color editing

**Accepted 2026-08-24.** Customizer color swatches support two gestures:

- drag the swatch to adjust color quickly;
- tap the native color-input swatch to open the platform picker.

The visible swatch itself is the native `input[type=color]`; do not replace it with a button that programmatically clicks a hidden color input on iOS Safari.

## Account sign-in recovery

**Accepted 2026-08-25.** Bluesky username mistakes should be recoverable inside the Account & data panel.

- Check that a syntactically valid Bluesky username resolves before navigating away to Bluesky authorization.
- Keep a missing/invalid username in the panel and show a concise inline message directly beneath the Sign in control so the person can correct it immediately.
- Distinguish an unresolvable username from a temporary Bluesky/network failure; do not tell someone their username is wrong when availability is the actual problem.
- Error notices use the existing functional theme roles and an accessible alert announcement rather than a browser/Worker JSON error surface.

## Profile sync and shared-strategy refresh

**Accepted 2026-08-26.** Account and update actions should expose their real stages instead of collapsing several network operations into one indefinite busy state.

- The account action is now labeled **Back up profile**. It first saves the browser snapshot, then reconciles Public/Followers strategies. Once the snapshot succeeds, report its exact local save time while strategy sync continues; completion reports its own exact time and the number of browser strategies reconciled.
- A persistent receipt in Account & data shows the last server-confirmed backup time (with the calendar date), included journal/strategy counts, what changed in the latest backup, and any subsequent local journal, inventory, or Customizer changes that still need backing up. The receipt is local-only, account-specific, and excluded from exports; an older remote backup without a local receipt must not be presented as confirmed.
- When a verified signed-in person saves, edits, or deletes a completed Journal entry or strategy in their bag, attempt an automatic profile backup after the local write. Do not upload draft keystrokes, block the local save, or reset the last-successful timestamp when offline. Recover after reopening or reconnecting and serialize overlapping save requests. Reconcile current account data and require a conditional server write. Preserve cloud-only entries and settings; compare confirmed strategy versions before propagating edits or deletions, and stop on ambiguous conflicts instead of overwriting. A manual Back up profile and explicit profile review remain available in Account & data.
- Do not describe the whole operation as merely “Saving…” after the profile snapshot is already durable. A later strategy-sync failure must preserve and report the successful snapshot-save fact.
- Profile save uses one streamed Worker request. The browser sends a complete authoritative strategy snapshot, while the Worker compares it with one owner read and writes only changed/new strategies, changed Need relationships, and strategies that must be unpublished. Do not rely on a browser-only change log for profile correctness across restores or multiple devices.
- During startup, begin loading the recent public strategies or reuse a fresh snapshot. Local tools can open immediately. Need pages reuse this request and use a filtered page only if the shared snapshot is incomplete.
- Shared Strategies includes a visible **Refresh shared strategies** action for installed iOS use. It performs one explicit refresh of the current scope and reports the exact local completion time without reloading the app shell.
- Sort loaded strategies locally. When more results are available, label the scope of Most saved and offer Load more strategies on the feed and Need pages. The signed-in Following scope requests its own results.
- Persist the successfully checked Public/Most recent snapshot for one hour. A full reload may satisfy the branded preload from that complete browser snapshot with no Worker request, while the page reports when it was last refreshed. This is a bounded freshness claim, not proof that the server has not changed; manual Refresh always bypasses it.
- A recently verified account may be reused from session-scoped browser storage for the same one-hour window so repeated reloads do not call `/api/me`. Private/profile operations remain server-enforced, and a new browser-app session validates normally.

## Primary feature marks

**Testing on `site-test` beginning 2026-10-11.** The home threshold uses three original marks: an unframed eye for Observations, the approved uninterrupted signal trace for Feelings (superseding its former ending node), and sprout for Needs.

The app bundles the three small marks from their canonical SVGs so a fresh visit paints every doorway immediately. The optional Check-In magnet and the Feelings doorway use the same bundled pulse.

- These marks identify the app's three primary doorways. They do not create a mandate to illustrate every route or navigation magnet.
- Each mark uses one 64 × 64 safe area and the same 2.5-unit rounded feature stroke, but is optically centered rather than forced into identical visual dimensions. The Observations eye has no viewfinder corners, and the Needs sprout has no geometric stand or decorative root base.
- Each drawing sits in the same small framed-art composition rather than floating as a utility icon. Its ink, field, border, and background shapes are mixtures of its doorway role (`Primary`, `Action`, or `Positive`) with `Outline` and `Surface`; the assets contain no independent palette.
- Body Cues remains text-only. Its route does not receive a new icon merely to complete a set.
- The capture magnet is labeled `Journal`, not the ambiguous `New Entry`, and uses one filled open-book mark. The paired navigation magnet is simply `History`; its book-and-clock mark supplies the journal context while the destination page is titled `History` and centers on emotional history.
- Inventory uses the chosen storage material. The leather bag shows the saved strategy count on the white card hanging from the upper right strap clip.

## App identity and social sharing imagery

**Testing on `site-test` beginning 2026-10-11.** The three empty doors remain the canonical public identity; feature marks stay inside the product rather than entering the master logo.

- App icons and social/header imagery use the Open Monochrome three-door mark so the public identity remains stable across personalized themes. Role-colored feature artwork remains inside the product and does not enter the master identity.
- Keep one SVG source for the framed app icon, one small-format favicon source, and only the raster sizes required by iOS, Android/PWA, legacy browser, and Windows metadata. A single safe Android export can declare both `any` and `maskable`; Open Graph and Twitter can share one identical card.
- The document head must advertise format fallbacks and platform-specific icons explicitly; do not rely on a browser inventing a letter tile from the page title.
- Open Graph and Twitter sharing metadata use the Open Monochrome social cards and accessible image text.

## Destructive / advanced actions

**Accepted 2026-08-24.** Rare destructive maintenance actions should not compete visually with normal tasks.

- `Delete local storage` is deliberately tiny, low-prominence footer text in the Customizer rather than a large colored button.
- It should remain findable to someone intentionally looking for it and retain confirmation before deletion.
- Reset is secondary utility UI, not a dominant CTA.

## Need pages

**Accepted 2026-08-24.** Mobile Need pages should use the available screen like a compact native reading interface while preserving every disclosure, source, strategy, save, navigation, and form function.

### Need detail mobile hierarchy

- The need icon/title is an identity header, not a hero banner: keep it clear but compact, with restrained gaps and mobile title sizing.
- Evidence is supporting reading content rather than a giant standalone card. On mobile use tighter padding, lighter borders/shadows, and compact section spacing while keeping the claim fully readable.
- `Details` and `Citations` are secondary disclosure controls. Their visible treatment should be small and quiet while retaining an approximately 44px touch target and the existing expand/collapse behavior.
- Supporting-source labels and numbered source links may share one row on ordinary phone widths; narrow screens fall back to a single-column flow rather than clipping content.
- Expanded citation rows use compact numbering and typography but must retain the full description and external link.
- Strategy cards remain tactile/prominent, but mobile card padding and border weight should be restrained. In stacked mode, do not fake depth with repeated heavy drop shadows; the visible rear cards themselves provide the depth cue. View-all cards may retain only a subtle lift.
- Do not shrink or reintroduce instability into the stable-viewport one-at-a-time strategy deck merely to save space; density improvements should come from surrounding chrome and card padding first.
- Add-a-strategy forms keep every existing field and save capability. Related short fields such as optional name/location may share a row on normal phone widths, with a one-column fallback on very narrow screens.

### Function lenses within a Need

**Accepted 2026-08-26.** When a Need has approved function lenses under `docs/need-function-lenses.md`, the page should teach the distinction without turning one Need into competing mini-pages.

- Keep the canonical Need title and umbrella claim above the lenses.
- Introduce the group with the compact heading **This need can involve** or an approved equivalent.
- Keep all lenses readily visible at the same time. Do not use tabs or another default interaction that hides one function behind another.
- Each lens uses a restrained reading card with a plain-language title, optional first-person recognition cue, short explanation, quiet `Details` disclosure, and its own source/citation disclosures.
- Citation numbering restarts within each lens because the evidence sets are locally owned by that lens.
- Stack lenses on narrow screens. Wider screens may place them side by side when the text remains comfortably readable.
- Lens surfaces and borders derive only from functional Customizer roles. Do not assign fixed semantic colors to individual lenses or create Need-specific lens chrome.
- The component is generic and data-driven. A Need with no lenses retains the existing Need-page presentation unchanged.
- Canonical production references are `src/features/needs/NeedFunctionLenses.tsx` and `src/features/needs/NeedFunctionLenses.module.css`.

### Needs index mobile hierarchy

- Keep Search + the canonical Shuffle control in one compact toolbar.
- Search should use a normal mobile touch height (about 44px), restrained border/shadow, and should not visually outweigh the magnet board.
- Reduce ornamental gaps around the title, toolbar, and board rather than removing magnet interaction or browse functions.

## Strategy UI

**Accepted 2026-08-24.** Strategy browsing should be information-first with compact controls.

### Need detail strategy cards

- Keep strategy cards themselves tactile and prominent.
- Strategy browsing controls should be lighter than the cards.
- Strategy cards use a small paper-and-bag icon with a subtle directional arrow. Tap to file or withdraw; the paper slides in or out after a successful local write. Keep accessible Add to bag / Remove from bag names, a stable touch target, and confirmation for removing original personal strategies or multiple copies. The composer retains a labeled Add to bag submit action. Do not expose storage destinations on strategy cards.
- Strategy-specific supporting evidence is a reference link, not a second paragraph of card content. Present it as a small, subdued, recognizably underlined external-link treatment for people who want the source; keep the full source description available through accessible labeling/title metadata.
- Previous/next deck navigation uses compact circular arrow controls with the position count between them.
- In one-at-a-time mode, the active card tracks a single-finger drag. In a folder or when a deck grows taller than the viewport, a vertical swipe scrolls the surrounding content and a horizontal swipe still moves the card.
- Direct manipulation is the canonical one-at-a-time gesture: the active card must track the pointer horizontally while held, with a small restrained rotation/vertical follow so it feels physically attached to the thumb. Releasing beyond the distance/velocity threshold carries that card off-screen and advances in the drag direction; an incomplete drag springs the same card back into place.
- Left drag reveals and advances to the **next** strategy. Right drag reveals and returns to the **previous** strategy. The rear-card stacking order must switch with drag direction so the card being revealed is the card the gesture will actually select.
- Interactive controls inside a strategy card (links, buttons, inputs) remain normal controls and do not initiate card dragging.
- The focused deck also supports Left/Right Arrow navigation as a non-pointer alternative.
- The shared StrategyDeck uses the open Inventory folder as the reference for mobile paper width and minimum height. The same strategy should fit the same paper on a Need page. Use the stable viewport so browser controls do not resize the paper while scrolling. Let the active card grow to fit long descriptions.
- In one-at-a-time mode, keep the deck metaphor visibly legible and legacy-inspired: when enough cards exist, the two rear cards should peek beneath **and slightly to opposite sides** of the active card with small opposing rotations. Create the side peeks inside an inset deck gutter and horizontally clip the stack so the transforms can never widen the page or create horizontal scrolling.
- Stacked cards should not each cast a large downward shadow. Use borders, offsets, and the physical rear-card layers for depth; repeated shadow bands make the stack look artificially thick.
- Need pages display community strategies. Named contributors appear first. Preserve the original order within each group until the user presses Shuffle, then keep the shuffled order until the deck is reinitialized.
- Shuffle uses the canonical Shuffle control above.
- View-all/view-one icons follow the destination-arrangement rule above.
- All existing save, profile, shuffle, view-mode, previous/next, swipe, and keyboard functionality must remain present during visual cleanup.

### Strategy inventory

Each need has a tabbed paper folder with its name, familiar symbol and exact saved strategy count, including zero. Opening the folder brings its cards forward. A card can be filed under several needs. The badge on the bag counts that card once. In All strategies, show every associated Need as a tightly packed, stationary catalog magnet. Tapping it opens its folder.

On mobile, use the full available bag compartment for vertically overlapping folders, with no artificial trailing blank page, redundant navigation arrows or gesture instructions. A discreet narrow filing-wheel on the right maps to the true scroll position, top to bottom, and stays synchronized with touch and keyboard browsing. Native scrolling is the sole position authority when rummaging; while dragging the wheel, the thumb owns the requested position until release. Coalesce rapid seeks to the latest animation frame, never drive inventory React renders from scroll events, and avoid per-folder filter surfaces or full-screen backdrop blur while scrolling folders. On desktop, use a compact multi-column folder grid; no filing wheel is needed. On every viewport, opening a folder replaces the browsing compartment with the opened manila jacket immediately beneath the bag flap. Hide search and the other folders until the user puts the folder back; restore its browsing position and focus. Render the exact shared StrategyDeck, StrategyDeckCard and browsing toolbar used on Need pages, not a second preview-card grid. Saved cards keep inventory management available. The active card in a bounded folder grows to its full text height; allow vertical folder scrolling instead of clipping descriptions or shrinking type. Omit redundant browsing controls when the folder contains just one card. The icon is printed beside its need name on the same folder label; the count remains distinct. The previous page remains visible and out of focus above the bag, so its lined flap and small grip imply closing by swiping down. The close action remains accessible by tap, keyboard, and a visible desktop label. Dragging the flap moves the whole bag vertically with the pointer. Keep the revealed page blurred until the bag closes, including when the user reverses the drag. Release after a downward swipe to finish closing, or bring it back up and release to keep the bag open. Cancelled gestures return to the top. Reduced motion skips the settling animation. Folder and editor gestures stay local. Match the bag magnet's soft leather edges, stitching, cloth lining, snap details and layered front pocket using shared Customizer materials. Use photographic leather and gold cloth from the reference bag, textured manila folder stock, stitched edges and subtle folds. The exposed Add a strategy sheet shares the exact cardstock paint of the writing form and saved strategy cards, and its lower edge sits behind the zipper lip rather than looking like a sewn label. Stocked folders come first, alphabetized within each group. Search and the stacked-bars options remain available; a small piece of paper visibly tucked behind the fixed front-pocket lip opens the existing writing form and saving returns to the first selected folder. Keep every folder name and count readable.

Default draws its leather and lined cover from Nat’s shoulder bag. Classic uses a card file and Win95 a parts tray. All three share the material settings for the case, lining, folder paper and texture. On a fresh intentional opening, the entire inventory case slides up from below the viewport, coordinated with the latter part of the magnet's opening animation. Direct and history navigation and reduced motion open the case immediately. Closing by tap, keyboard or navigation remains immediate; the flap drag retains its existing behavior. The navigation magnet, Journal shortcut and Customizer preview show the chosen inventory material. The closed leather magnet has a full front flap and a long shoulder strap that loops back on the left. The leather bag retains its slight three-quarter angle, visible side seam, body size and position throughout opening and closing. The leather magnet uses sixteen complete, individually illustrated poses registered to one transparent viewport; the fully raised flap and painted folder stack fit within that viewport. The live count is printed on the illustrated badge and the shared folder filter and order control the folder preview. The angled white count badge hangs from the right clip. Its live number uses bold, narrow, high-contrast printed digits. The original painted card remains its normal size for one digit, enlarges by 20% for two digits and 25% for longer counts around its registered hanging point, with the same fixed magnet footprint. Longer numbers fit the enlarged card. When opened, the entire cloth-lined flap stays upright with a leather band and two snaps across the top. The first few manila folders rise from behind the curved zipper pocket and overlap vertically in inventory order, respecting the saved folder filter. The open case and magnet share the pocket curve, fasteners and editable materials. Classic has a rounded card file with colored tabs. Win95 has a pixelated carrying case with a lift-up lid and parts tray. All three display the live count in the same fixed footprint. The magnet starts its reversible opening sequence before navigation, and the case rises during the remaining poses; returning to the originating board plays the closing sequence. Direct and history navigation do not wait for the preview; reduced motion skips both animations. Play never changes the bag's physical size. The fullscreen bag preserves the originating tool and uses the same cardstock as Need pages and Shared strategies. After an explicit successful addition, the navigation magnet briefly opens, receives a piece of paper and closes; the real count updates, without navigation, geometry changes, or an animation for restores or deletions. Respect reduced motion. Signed-out browsing inside the bag shows a quiet browser-storage note with a direct Account & data sign-in action.

### Personal strategy composer and sharing

**Accepted 2026-08-24; superseded and refined 2026-08-24.** The composer is **local/private first**. Bluesky is an optional enhancement for people who are already signed in, not part of the default mental model for adding a strategy.

Canonical references:
- `src/features/inventory/InventoryPage.tsx`
- `src/features/inventory/StrategySharingFields.tsx`
- `src/features/inventory/StrategySharingFields.module.css`
- `src/features/inventory/personalStrategiesExport.ts`
- `src/features/needs/NeedDetailPage.tsx`

Rules:
- The Add Strategy experience is a simple form: strategy name, description, Needs, optional contributor information, and one Add to bag action for all users.
- Do not show Bluesky-oriented audience controls while signed out. Do not show separate device/profile save controls at all.
- In both Add forms, keep the current audience and the ellipsis on one line. When signed in, tap the audience to choose `Private`, `Followers`, or `Public` directly. Keep the sync explanation in the ellipsis menu and available to screen readers. Adding a strategy to the bag and choosing its audience remain separate actions. Automatic profile backup follows durable local changes.
- `Private` remains the default. `Public` remains the canonical saved state that makes a personal strategy eligible for the bulk **Share your strategies with Nat…** export.
- Signed-out users must not lose that export capability: advanced Public/Private export visibility remains available inside the composer overflow menu rather than occupying the main form.
- The composer form should use clean, restrained native-app field chrome. Avoid a large colored legacy-style panel, oversized textareas, or disabled secondary actions that consume equal visual weight with the primary save task.
- Keep the roughly 44px **ellipsis action menu** as the final bottom-right utility control in the composer. Do not place it in the title/header row.
- The composer ellipsis includes **Share this strategy with Nat…**. It must use the composer's normal Add to bag path first so required fields, duplicate handling, persistence, and the selected sharing state remain canonical; only a strategy that was actually saved may then be exported.
- Composer one-off sharing downloads a file containing only the newly saved strategy and exposes the pre-addressed email follow-up. It must not change the selected or saved sharing state.
- Keep the existing strategy name, description, Needs picker, optional contributor fields, Add to bag, automatic profile backup (when available), direct Nat share, and bulk-export eligibility functions.
- Personal strategy cards show a quiet `Private`, `Followers`, or `Public` status; sharing state should be legible without becoming the visual focus of the card.
- Secondary and maintenance actions belong behind a roughly 44px ellipsis control on personal strategy cards.
- The card ellipsis includes **Share this strategy with Nat…** as an immediate one-off action. It downloads a file containing only that strategy and offers the pre-addressed email follow-up.
- A one-off Nat share is an explicit action, not a privacy mutation: sharing a Private strategy once must not silently make it Public or include it in later bulk exports.
- Edit and Remove remain secondary actions in the card ellipsis. Do not add a second always-visible Nat-export eligibility toggle there.
- Bulk Nat export includes only personal strategies whose saved sharing state is `Public`.

### Shared strategy feed

**Accepted 2026-08-26.** Shared Strategy cards belong to the same visual family as strategy cards on Need pages; the feed adds browsing controls, not a competing social-network card language.

- Use the Need-page strategy-card hierarchy as the canonical visual reference: `Positive` strategy surface, strong `Outline`, rounded tactile card geometry, title/body first, compact utility actions, and restrained lift rather than generic white social-post cards.
- Feed cards are content-sized rather than fixed-height decks, but their title, body, save-action, and utility-control treatment should remain recognizably related to Need-page strategy cards.
- Place contributor attribution at the **bottom-right** of the card as quiet metadata rather than leading the card with an avatar/profile header.
- Public feed attribution is contributor-controlled. Show only the explicit contributor **name** and **location** supplied with the strategy. Do not expose or synthesize a visible identity from Bluesky display name, handle, DID, or other account metadata when those contributor fields were not provided.
- A timestamp may follow the contributor line as quiet feed metadata; it should not outweigh the strategy content.
- Filters stay easy to scan but should use restrained labels, borders, and vertical space. Explicit Refresh is a compact utility control with its accessible name preserved.
- Signed-in card utilities should compress according to meaning rather than expanding every state into a text pill: visibility is an icon-only status (`Public` globe, `Followers` people, `Private` lock, moderation-hidden eye-slash) with an accessible label/title; owner Edit is icon-only; an already-saved strategy is a check-only status; the Needs disclosure keeps the short visible label `Needs`; an unsaved `Save` keeps text because it is an important action rather than passive state.
- On ordinary phone widths, the signed-in utility row should remain on one line when those compact controls fit. Do not widen the document or introduce horizontal scrolling to force the row; very narrow screens may wrap as a fallback.
- Feed scope, sort, Bluesky sign-in gating for Following, refresh/cache behavior, Needs-supported details, owner Edit, moderation controls, and inventory-save behavior must not be lost during visual cleanup.

## Cross-page visual grammar

**Accepted 2026-10-10.** Repetition is a maintenance defect when two screens perform the same job with different markup, behavior, or styling. Prefer deleting a local implementation and using the smallest existing shared primitive. A wrapper that only renames markup is not a useful abstraction.


Approved direction: paper normally rests on the refrigerator; some sustained reading/writing pages and menus may feel like a sheet lifted from the surface, while persistent navigation remains present and accessible. Actions next to paper use word magnets, not a new button material. Material and geometry should be shared, broadly effective Customizer properties rather than per-page skins.
### Canonical recurring elements

| UI job | Canonical implementation | Contract |
| --- | --- | --- |
| Catalogue search and browse controls | `CatalogToolbar` | Search is the dominant field; adjacent utilities use the shared control height and do not introduce a second toolbar language. |
| Shuffle | `ShuffleButton` | One crossed-arrows icon, accessible name, shared tactile surface, and shared target size everywhere. |
| Need selection | `NeedCatalogPicker` | One searchable Need vocabulary and selection state. Full-screen support flows may change layout, not the Need data or selection meaning. |
| Writing on paper | `Field` and `WritingField` | The Inventory writing fields supply the inset, border and type treatment. Strategy descriptions grow with their contents. Check-in and Journal use the same controls at the height available in each tool. |
| Strategy composition | `StrategyForm` | One field order, validation path, persistence path, and signed-in sharing extension. |
| Add to bag | `SaveControl` | Compact reversible paper-and-bag control; storage and backup belong to Account & data. |
| Dialog, sheet, or full-screen task | `OverlayShell` | The shared grip and drag behavior let users pull a sheet down, return it or release it to close. The strategy satchel uses its own case and lining. Both use the Customizer backdrop blur. Keep the close action, focus trap and Escape behavior. App navigation, the nonmodal Customizer, and explicitly browser-native profile replacement confirmations are intentional shell-level exceptions. |
| Expandable supporting content | `DisclosureRow` | One summary-row rhythm, chevron, target size, and open-state treatment. Native semantic `details` behavior remains intact. |
| Browser data backup | `browserBackup` | Menu and Journal call one capture/download/restore implementation with one version and transient-key policy. |
| Strategy result card | Shared strategy tokens | `Positive` surface, strong `Outline`, `radius-3xl`, `shadow-small`, content-first hierarchy, and compact utilities across Need, Inventory, and Feed. |

### Page-family rules

| Routes | Primary visual language | Allowed specific identity |
| --- | --- | --- |
| `/` | One route heading and three equal navigation choices using functional color roles. | The three-door mark and fixed upper arch are protected brand geometry; lower corners still use Customizer roundness. |
| `/feelings`, `/needs`, `/faux-feelings` | Shared catalogue hierarchy: title, compact toolbar, then browse surface. | Need and Feeling content may use their canonical magnet/icon artwork, but not separate control chrome. |
| `/feelings/:slug`, `/needs/:slug`, `/faux-feelings/:slug` | Route heading precedes related content; evidence is secondary; actions use shared utilities. | Need strategy decks retain their approved direct-manipulation behavior. |
| `/observations`, `/feelings/body-cues`, `/alexithymia-support` | One task heading, progressively disclosed guidance, and a clearly dominant next action. | Specialized editors and clue workspaces may own internal layout, while overlays and disclosures remain shared. |
| `/inventory`, `/feed`, Need-page strategies | One strategy-card family and one save-destination language. | Feed filters, inventory editing, and deck navigation remain task-specific utilities. |
| `/inventory/journal` | `History` names the graph workspace; `Journal` names the full-screen writing and reading surface. Need selection, disclosures, overlays, and backup are shared. | A tactile journal page and one configurable emotional-history chart give these two tasks distinct identities. |
| `/feelings/emotions-wheel` | Normal app navigation plus a readable grouped list available beside the graphic. | The radial wheel is a visualization, not a replacement navigation system. |
| App menu, Customizer, Design Lab, not-found | Shell vocabulary, functional tokens, standard targets, and explicit route names. | App menu is navigation; Customizer is nonmodal; Design Lab may expose audit-only detail without creating production patterns. |

### Token and hierarchy rules

- Every route has one visible `h1` that names the page or current task. Nested regions begin at `h2`; card titles do not impersonate page headings.
- Ordinary surfaces, text, outlines, semantic states, radii, spacing, shadows, type sizes, motion, and interactive minimum heights derive from Customizer-backed tokens. Shared components or shared native-control styles own recurring implementations; token reuse alone does not satisfy that requirement. Feature CSS composes layout and genuinely unique visualization geometry, never a parallel control language. The machine-readable ownership registry is the implementation index; known duplicates remain migration work, not approved patterns.
- The default interactive minimum is 44px. Smaller marks are allowed only when they are noninteractive status or artwork.
- Fixed colors are limited to asset masks, mathematically derived contrast endpoints, and explicitly approved identity artwork. The Home arch, Need art, and emotion-wheel geometry are not permission to hard-code surrounding UI.
- Choice groups use native radio semantics or an equivalent named `radiogroup`; selected state uses the shared selection roles. Do not add a component merely to hide already-readable native markup.
- A visually unique implementation is justified only by a unique task or protected identity. Record the exception here when it is introduced.

## Journal and emotional history

**Approved 2026-10-11 for implementation and live `site-test` review; entry doorway refined 2026-10-14 above.** The Journal remains the full-screen writing, review, and saved-page surface, reached through guided check-in or direct writing. History becomes primarily one configurable time graph; its entry log is secondary.

- The full-screen shared `OverlayShell` owns focus, Escape, and close. The original `main` composer is the layout source of truth: a large, unruled reflection sheet dominates; on wide screens its secondary controls occupy the original right sidebar, and on phones they follow below the writing sheet. The opening viewport contains a genuinely blank page rather than notebook rules, prompts, page-status copy, or navigation instructions.
- Page turning adds only conditional arrows at the bottom edge. The blank newest page is the far-right page and is the normal Journal opening state. A left arrow exists only when an older page exists; a right arrow exists only while a newer saved page or the blank newest page is to the right. There is no New entry button, page counter, date jump, or disabled arrow in the Journal footer. Alt plus left/right arrows remain an additional keyboard path, and reduced motion disables page arrival animation.
- Saved pages are read only until Edit entry. New-entry drafts and per-entry edit drafts persist independently. Returning to a fresh page restores its draft. Saving an edit returns to that saved page; saving a new entry returns to History.
- The full-screen Journal's optional emotional map is a two-dimensional valence–arousal plane. Dragging or tapping records pleasantness from −5 (very unpleasant) to +5 (very pleasant) and arousal from −5 (very low activation) to +5 (very high activation); the numerical pair remains visible beneath the moving point. The **entire plane** changes color with the current coordinates, using a blend of Customizer roles instead of four fixed-color quadrant patches. The same exact map is reused for Alexithymia Support's `Overall feeling` (the first two matching dimensions); the additional situation-detail ratings remain separate. Mixed feelings, Not sure, and Not rated remain distinct, and neither coordinate is inferred from a feeling label or intensity.
- Journal metadata is one quiet, divider-led form section rather than a card nested inside the Journal sidebar. Feeling and Need selection use the site's standard modal sheet on all viewports, with a stable title, concise instructions, restrained rows, persistent Clear/Done actions, and no automatic mobile-keyboard invocation. Tags remain a direct comma-separated field in the same row system.
- The default graph focuses recent meaningful recorded activity through today and shows two time-series lines: Pleasantness and Arousal, both on a fixed −5 to +5 scale. Older valence-only pages remain valid and contribute no Arousal point. The graph never invents historical coordinates.
- Mood, feeling intensity, and feeling frequency are alternative measures on the same chart. Up to three feeling series use labels, solid/dashed/dotted strokes, and circle/square/diamond marks in addition to token-derived ink colors. Axes retain their declared domains when filters change.
- **Time-navigation enhancement approved 2026-10-13.** The History graph supports one-finger horizontal dragging, two-finger pinch-to-zoom on touch devices, desktop horizontal trackpad scrolling and pinch, and keyboard-operable zoom and period controls. Graph ticks, filters, summaries, and plotted data respond to an elapsed-time viewport as it changes. The vertical measurement scale remains fixed. A one-day or narrower visible span reveals individual reported moments rather than calculating daily averages. Normal vertical page scrolling remains available on iOS; a real drag must not open a journal page. Reuse the chart's own time geometry rather than creating a competing pan/zoom layer or external charting system. Returning to a preset or Reset zoom restores the calendar-aligned view; chart exploration is session-local.
- **Daily drill-down approved 2026-10-13.** A graph window longer than one local calendar day automatically summarizes reported ratings by day, by week over 45 days, and by month over 180 days, using arithmetic means. The subsequent graph-first refinement replaces the earlier date-pill callouts with a compact activity strip and full-history overview. Pleasantness and Arousal use independent means; a missing coordinate cannot become zero. Date-labeled count markers (for example, `Oct 13 · 2 entries`) attach directly to their local date on the graph when space permits, not just the subset with numeric ratings. Count labels must be understandable without decoding a standalone number. On narrow viewports, an offset date pill must have a clear guide descending to its true x-coordinate on the plot; its displaced position is never itself treated as the date. A two-finger pinch measures both horizontal and vertical separation, regardless of angle. iOS Safari's native page pinch is prevented only while two fingers or a native pinch gesture are interacting with the chart, preserving normal one-finger vertical scrolling elsewhere. When an entry was saved on a different local day than the experience, its day list identifies the original saved date rather than silently changing the plotted date. An accessible label always states the full count. One day's point or its badge opens that day, showing all matching journal entries and a time-based graph of the individual recorded moments. The overview shows only means, without vertical min/max whiskers: those unexplained lines are visually mistaken for trajectories on mobile. On opening a day, a compact, clearly worded range (for example, `Arousal: −4 to +4 across 2 recorded ratings`) is shown only when at least two reported ratings differ. Ranges remain present in the data model and accessible descriptions of affected aggregate points; averages must not imply identical moments. Choosing an entry opens its existing full-screen Journal page. A compact Back action returns to the preceding period without resetting the chosen measure or filters. The graph no longer needs a manual grouping selector.
- Dates use elapsed time rather than equal spacing by entry. Multiple entries on one day survive, including coincident timestamps; overlapping individual marks offer the matching pages. Each series connects nearby recorded observations in chronological order. Dotted connectors may span 8–30 days; longer gaps remain disconnected. These segments are visual guides, not imputed measurements. Unscored pages remain reachable in the day list and below the plot.
- Daily points use reported-rating means; the accessible point detail and the opened day's range summary retain the reported min/max and rating denominator. Frequency shows daily mentions divided by logged entries; an unmentioned feeling is not treated as proof it was absent.
- **Graph-first mobile refinement approved 2026-11-28.** The persistent personalized top navigation magnet board stays visible and usable above History at every width, as on every other routed page. The compact History header below it contains the title, History settings and entry actions only. Do not replace or collapse the navigation board to recover vertical space. The main chart starts at recent meaningful activity through today, with a slim full-history overview showing all recorded dates, including gaps. The outlined viewport can be moved or resized by dragging, tapping outside it recenters it, and keyboard handles provide the same range control. Explicit periods, measure, zoom buttons, filters, comparisons, statistics, notes, export and backup remain in the in-flow settings. The main plot is unshaded, has smaller distinguishable series markers, and connects gaps of eight to thirty days with faint dotted lines; longer gaps remain disconnected. Weekly means over 45 days and monthly means over 180 days remain centered on actual recorded dates. The latest visible day's recap is compact and opens the day to show its records. No streaks, reminders, inferred ratings or new data collection.
- A compact recap reports matching entries, logged days, rating counts, medians, ranges, or mention counts with explicit denominators. Context notes supply dates for discussion and do not imply causes. Supporting Journal History disclosures must preserve their content-width padding at narrow iOS viewports: native date inputs, selects and text fields use border-box widths within minmax(0, 1fr) grid tracks; do not let the shared disclosure overflow mask clipped controls. An empty context-note list contributes no blank block, and the lower New entry preference uses the same shared card treatment as adjacent supporting panels.
- Print/export is local and deliberate. Written reflections are excluded by default. CSV preserves the chosen period and filters; print includes the graph, recap, settings, optional context markers, and optional reflections. No account or clinician access is introduced.

See `docs/journal-history.md` for persistence, calculations, and review checks.

## Decision log

### 2026-10-14 — Approved Observation guide integration (production release authorized)

- The approved short introduction, research introduction, eight guide topics and 18-reference library supersede the earlier preview copy and source set. The [approved package](./observation-research-guide-proposal-2026-10-14.md) owns the wording; the [implementation record](./observation-research-implementation-2026-10-14.md) records foundation, browser and visual verification.
- Preserve one topic at a time, the existing three-column desktop topic index and native mobile Research topic picker. All screen sizes read one complete canonical dataset.
- Research reads as the approved explanatory paragraphs with inline numbered citations, rather than separate method/finding/relevance/limit cards. Source-library entries show bibliographic wording and raw publisher or official-resource URLs; internal appraisal notes remain outside the UI.
- Reference activation selects the library and focuses the matching source. Plain text rendering, Customizer-owned citation targets, focus treatment and wrapping preserve readable, accessible research without introducing a separate control language.
- Page and Quick Check grids must not impose a wider minimum than the available phone width. Let titles, guide words and Quick Check status rows reflow with enlarged text, preserving labels and Info targets. The strict 320-pixel doubled-text regression covers document and reference-link containment.

### 2026-10-11

- Approved the distinct page-turning Journal and graph-first History workspace, with a Customizer-colored valence–arousal map in the restored full-screen composer, independent drafts, two default coordinate lines, gap-aware plotting, recurrence, comparisons, context notes, and local print/export. Built from current `main` for `site-test` phone and desktop review.

- Began live `site-test` evaluation of the three role-colored home feature artworks, the shared Journal mark, the Inventory count bag, and the Open Monochrome identity. Body Cues remains text-only and ordinary site icons remain unchanged.
- Consolidated public identity assets onto the monochrome three-door system and removed superseded color variants, duplicate platform exports, and unreferenced legacy artwork.
- Leveled the three framed home artworks to restore deliberate symmetry and split the introductory copy at sentence boundaries on narrow screens.
- Renamed the public feature to `Alexithymia support` everywhere user-facing. A shared product-language constant prevents route, menu, home, page, and accessibility labels from drifting again.
- The former count pouch was superseded by the storage designs described under Strategy inventory.
- Profile replacement decisions use genuine browser-native `window.confirm()` dialogs, not an allneeds-styled `alertdialog`. Routine differences require one Load/Cancel confirmation. When local Journal or Inventory records would be removed, one confirmation offers merge; canceling it opens a second confirmation offering discard; canceling both changes nothing. Browser-native dialogs cannot rename their generic OK/Cancel controls, so the complete action and consequence must be stated in each prompt. The secure installed-iOS six-digit handoff remains unchanged; custom account UI remains only for its required code field, active progress, and recoverable errors.

### 2026-10-11 — Observation guidance consolidation

- Observations starts with one question on a distinct writing sheet. Show editing actions once there is text. Observation details opens on request on phones and starts open in the desktop side column. Each of its four detected-detail rows keeps its Info circle and example. The former separate Observation recipe disclosure is retired; the example sentence and deeper research guide remain available.
- One canonical Observation guide is rendered identically on mobile and desktop, with one active research topic, a unified source library, and consecutively numbered first-use citations. Smaller screens stack worked examples; wide screens place pairs side by side. The old separate desktop/mobile JSON copies, repetitive writing recipe, and misidentified citations were retired after the source-to-claim review in `docs/observation-guide-evidence-review.md`.
- `Found` describes local pattern detection, not a truth or completeness score. The additional guidance does not demand removal of feelings or interpretations.

### 2026-10-10

- Sign-in and `Load saved profile` inspect both copies before changing browser data. Merging uses saved profile settings, retains local-only and profile-only records, deduplicates unchanged IDs, keeps both versions of conflicting edits, and immediately saves the merged result to the profile. Existing browser drafts always survive. A device-local recovery copy of both originals is written before either replacement or merging. The warning presentation recorded here was superseded by the browser-native confirmation decision on 2026-10-11.
- Installed-iOS sign-in preserves the originating storage boundary. Safari completes Bluesky verification and shows a six-digit confirmation code; the home-screen app combines that code with its short-lived private claim secret before receiving the verified session in its own website-data container. Safari never presents a misleading Safari/profile reconciliation. The code/secret split prevents either a copied sign-in link or Safari alone from claiming the account, and only the originating app performs the data comparison.
- Journal and Account & data show local saving and account sign-in as separate states; remembered Customizer settings are not evidence of an active account.
- Consolidated repeated shuffle, save, overlay, disclosure, Need-picker, strategy-form, and browser-backup implementations into the canonical elements above.
- Restored route-heading consistency, normal navigation on the emotions wheel, a readable wheel-list alternative, and Customizer ownership of ordinary feature surfaces and controls.
- Added derived accessible foreground roles for Primary and Text colors so user-selected palettes retain readable high-emphasis content without adding more Customizer settings.

### 2026-08-30

- Alexithymia support uses the Info button as the sole landing-page explanatory disclosure. The previous persistent `You stay in charge` / `How matching works` card is removed as redundant; matching details remain available through Info, and deeper methods remain one disclosure level further in.
- Public Alexithymia support and Body Cues methods documents are written to remain readable when a browser serves the `.md` files as raw text rather than rendered Markdown. They use ordinary text headings/formulas/lists and direct human-reachable URLs instead of visible Markdown syntax.
- Observation editing uses one compact primary `Explore` control while Clear remains a quiet maintenance action with the same accessible meaning but much less visual weight.
- Explore shows Possible Needs and Possible Feelings immediately after the editor, with a Browse all link for each. Results and recognized words use the catalog magnets. Keep Met/Unmet below the Feeling words, its explanation in Why these?, and the Check-in and Journal actions available before and after exploring.

### 2026-08-28

- Observation text uses one plain-text editing surface. CSS Custom Highlight ranges paint directly on the same DOM text that receives the caret, selection, wrapping, scrolling, and zoom. Do not restore a mirrored overlay, duplicate text renderer, scroll synchronizer, or pixel-offset positioning.
- The Observation Quick Check, inline formula/entity/faux/guidance/cue styling, immediate detected-word links, caret explanations, and possible Feeling/Need results all consume the same analysis and exact-range ledger.
- Formula highlights remain visually distinct from Feeling, Need, Faux Feeling, guidance, and broad cue treatments. Do not use percentages or confidence meters for Observation suggestions.
- Detected Feeling, Need, and Faux Feeling words remain directly navigable. The page also keeps the research guide, Clear action, met/unmet choice, and Journal handoff; writing guidance lives in the Quick Check Info controls.
- On narrow screens the editor keeps a stable working height while explanations expand below it, so annotation help never overlaps the following controls.

### 2026-08-27

- Clarity's **Pulse (C4B)** became the approved production Need-magnet identity: Focus for `Making things explicit`, Compass for `Getting clear within yourself`, and one continuous pulse spanning both sides. The treatment remains Customizer-owned, uses the existing shared two-sided magnet pattern, and does not alter shared shell or physics behavior.

### 2026-08-26

- Understanding's **Converging Map (U4D)** became the approved production Need-magnet identity: route-map for `Making sense`, perspective-pair for `Understanding between people`, and two full-face fields converging toward one center. The treatment remains Customizer-owned and preserves the shared physical magnet shell and physics while allowing the explicitly approved second icon to participate in normal measured width.
- Need function lenses became an accepted optional Need-page pattern: approved lenses remain visible together under `This need can involve`, own their local Details/citations, stack on narrow screens, and use generic Customizer-owned chrome rather than tabs or Need-specific rendering. Understanding is the first approved use.
- Signed-in Shared Strategy card chrome was compacted by meaning: visibility, owner Edit, and already-Saved states use familiar icon-only treatments with accessible names, while Needs and unsaved Save retain short text where the action would otherwise be ambiguous.
- Shared Strategies now reuse the Need-page strategy-card language instead of a separate social-post card treatment; contributor name/location sit quietly at bottom-right and visible feed attribution never falls back to Bluesky handles/display names/DIDs.
- Profile snapshot save and shared-strategy reconciliation now share one streamed request, report separate stages and exact local times, and write only server-side strategy deltas. Shared Strategies provides the explicit installed-iOS refresh action while sort and page navigation reuse the eager startup snapshot.
- Repeated reloads now reuse a one-hour public-feed snapshot and session-scoped account verification instead of repeatedly invoking the Worker; public-feed misses also skip the irrelevant signed-in session query.

### 2026-08-25

- Bluesky sign-in now verifies the entered username before leaving allneeds, reports typos inline beside the control, and distinguishes username mistakes from temporary lookup failures.
- The legacy three-door app identity is explicitly restored across Safari/iOS favorites, Apple touch icons, favicon fallbacks, pinned tabs, Android/maskable icons, Windows tiles, and Open Graph/Twitter sharing cards.
- Safety's Layered Cover treatment became an approved production Need-magnet identity: the generic shield is replaced with an umbrella icon, the face uses overlapping protective layers, and the palette remains entirely derived from functional Customizer roles without changing the shared magnet shell or physics.
- Connection's Constellation treatment became the first approved Need-magnet identity: full-face node/path artwork with the existing link icon, all derived from functional Customizer roles without changing the shared magnet shell or physics.
- Need-magnet concept work now belongs in the deployed Design Lab rather than standalone preview HTML by default; controls are removed when no longer useful, and approved designs leave the active review set after promotion.
- Theme internals now use functional Customizer roles site-wide instead of hue-named runtime tokens. Legacy hue-keyed saved themes are migrated only at the read/prepaint boundary, and the Design Lab inherits the live Customizer palette and roundness rather than maintaining duplicate controls.
- Held magnets now act as pressure sources above a single shared physics surface: local force pushes nearby magnets outward, resting-resting coupling and collisions remain active so physical contact can travel through a packed board, and the former lifted-neighbor speed cap/suppression code is removed. Pointer pickup continues to suppress pointer-created focus at the interaction source rather than hiding a held focus ring.

### 2026-08-24

- Customizer redesigned toward compact iOS-settings-like density while preserving every control.
- Local-storage deletion demoted to low-prominence destructive footer text.
- Customizer sections must remain intrinsically sized in the scroll grid so Appearance and Device cannot collapse away.
- Native color swatch is the actual color input: drag adjusts; tap opens the platform picker.
- Shared strategy feed and Need-detail strategy controls moved toward denser app-like presentation without behavior changes.
- Shuffle standardized on the existing crossed-arrows icon-only browser control.
- Strategy view-mode icons standardized to depict the destination card arrangement.
- Need-detail one-at-a-time strategy decks now use direct manipulation: the active card owns its touch gesture, follows the thumb, springs back when incomplete, and exits to select the next/previous card when completed. Vertical page scrolling is intentionally suppressed for touches that start on the active card face.
- Need-detail mobile strategy cards use stable viewport sizing and more available screen height so iOS browser chrome does not resize them during page scrolling.
- Need-detail mobile title/evidence/sources/form chrome was compacted so supporting information consumes less screen before Strategies without hiding any content or controls.
- Needs index mobile search/title spacing was tightened while retaining the canonical Shuffle control and full magnet behavior.
- Personal strategy composers are now local/private first: Bluesky sharing appears only for active sessions, signed-out public-export status moves to advanced overflow, disabled profile-save ghosts disappear, and the composer ellipsis lives at the bottom right.
- Need-detail one-at-a-time strategy decks use legacy-inspired opposing side peeks/rotation inside a clipped inset gutter so the deck feels playful without reintroducing horizontal page overflow.
- Strategy-card evidence links were demoted to compact underlined `Supporting source ↗` references so evidence does not compete with the strategy itself.
- Stacked strategy decks use the rear cards themselves for depth rather than repeated heavy drop shadows; View All retains only a subtle card lift.
- Fresh strategy decks prioritize named contributors. Shuffle temporarily overrides that ordering.

## E-ink journal surface (approved 2026-11-28)

History is the opening readout of the chronological Journal, not a drawing of a notebook. The permanent navigation magnet board stays above it. The reusable EInkDisplay inherits existing Customizer field, quiet, ink and edge settings. Within the display, the graph, timeline, togglable legend and compact expandable controls retain the existing range, metric, filtering, comparison, context and export capabilities. History controls and export are in flow, not overlays. The latest recorded date and the most-mentioned words in the visible range are descriptive, not a clinical assessment. A single-entry point opens its page directly; multi-entry aggregates retain drill-down. Swipe right outside the chart to older pages and left to return to History; explicit new-entry drafts keep their separate blank page. Accessible arrows duplicate page turns. Never capture graph, text editing, vertical-scroll or browser-edge gestures.

## One Customizer and shared instruments

Open one site-wide Customizer from any route, including immersive Check-in. Show Default, Classic and win95, followed immediately by the personal navigation magnets. Each material or control has one editable recipe across its consumers. Show advanced controls by material and a live example only when its effect is otherwise out of view. Home and opened tools share the same housing swatches.

Home housing, the opened tool and immersive Check-in take pigment, edges, recess and keys from the same material owner. Check-in uses the Feelings housing. Its body clues and overall-feeling choices live inside the same display. Restoring an older profile folds compatible housing and display values into the corresponding global controls.
