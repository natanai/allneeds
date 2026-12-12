# Canonical UI on the migration branch

Start with the route you are changing. Open it, change a real Customizer setting, and follow the affected element back to its owner. Inspect its computed style and exercise its primary action. A role attribute alone cannot establish which stylesheet wins. The architecture lives in the application. The local checks below help identify regressions during ordinary development.

## Ownership

`src/ui/roles.json` registers the shared renderers and their styles. `src/ui/primitives.tsx` supplies actions, headings, fields, readouts, printed rows and common controls. `src/components/materials/materialSurfaces.css` paints paper, card stock, instrument casings, recessed displays and their edges. The magnet board owns packing, physical interaction and the word face. Home and opened instruments read the same housing swatches. Plots, clocks and sliders keep their own measurement geometry in their respective components.

`src/app/routeMaterials.ts` assigns one composition to each route template. The shared page frame reads the active site recipe. Feature styles arrange the resulting components. Domain artwork, graph coordinates, print pagination and drag calculations belong to the relevant specialist renderer. A page-specific background, ink or corner rule on an existing shared control belongs in its owner. Verify in the browser after changing the cascade, including ancestors that reset CSS custom properties.

## Page-by-page review

| Page | Shared pieces and interaction to check |
| --- | --- |
| Home | Enamel navigation and Home board, three matching instrument housings, caption magnets, native links and press/drag arbitration. |
| Observations | Observations housing, writable paper with visible empty prompts, editable text annotations, ordinary actions and information sheets. |
| Alexithymia support / Check-in | Feelings housing with one display and physical back/next keys. Check body and overall clues, word ratings, needs, review and return from the editor. At enlarged text the whole instrument can scroll. |
| Feelings | Feelings housing, search and shuffle controls, feeling artwork and word board. Check Play, drag and follow a word. |
| Feeling details | Reference paper, evidence disclosure, related word magnets and links to body cues or needs. |
| Body cues | Shared printed headings, range controls and readouts. Select a cue and check the resulting matches. |
| Emotions wheel | A shared interactive plot and focus targets. Preserve polar coordinates, category artwork and links. |
| Needs | Needs housing, shared search and shuffle, word board with Need artwork. Exercise a long label and both Play states. |
| Need details | Need mark, reference paper, strategy card deck and list, personal collection, edit and sharing actions. Check card containment after paging. |
| Faux feelings | Standard word board, reference copy, search and ordinary navigation. |
| Faux feeling details | Word and need magnets, evidence and navigation through the suggested vocabulary. |
| Inventory | Full-height mobile overlapping folder stack, slim absolute filing wheel, desktop folder grid, full-compartment open folder using shared StrategyDeck and StrategyDeckCard, blurred page reveal, swipe-down flap and explicit desktop close, fixed paper tab, one Add to bag control, post-write satchel deposit animation, account backup prompt, strategy cards, forms and inventory options. Open an empty folder and one holding a strategy filed under multiple needs. Check browser Back and the close button. On iPhone, rapidly reverse native folder swipes and drag the filing wheel both directions; ensure the thumb does not fight scrolling or queue obsolete positions. |
| History and Journal | E-ink plot and timeline, journal paper and writing fields, entry navigation, settings and print output. Data positions and print pagination retain their dedicated owners. |
| Shared strategies | Common strategy cards, feed controls and feedback. Include empty, populated and unavailable-feed states. |
| Need magnet design lab | Candidate artwork prints on the same MagnetSpecimen face used by the application. The fixed swatches come from the current three recipes. |
| Missing paths and catalog records | Route shell, navigation, heading and recovery action. Missing detail records use their catalog composition. |

Navigation, breadcrumbs, the Menu, Customizer, account and backup controls, journal composition, dialogs and boot UI also have owners. The initial loading screen uses the canonical boot stylesheet embedded by Vite. Open the Menu and Customizer from a real page, change a value, dismiss with Escape or touch, and verify the original task and focus survive.

## One Customizer

The plus button opens the same editor in every location. It shows Default, Classic and win95 and any personal presets. The navigation magnet switches sit immediately below the picker. Advanced shows one group at a time. Changes apply to the live UI and persist across routes. Home instrument colors also control their opened workspace. Check-in shares the Feelings housing. Each recipe can be reconstructed using the editor. Legacy saved profiles are read by the migration code in `src/features/customizer`.

## Local verification

- `pnpm check:ui` scans source ownership, including local CSS declarations and imperative styling. The report identifies files and lines. `scripts/audit-ui.test.mjs` has negative fixtures for fresh feature-level overrides.
- `pnpm check` runs the unit tests, checks the generated contracts, typechecks and builds the installable site.
- `pnpm audit:ui:routes` opens every route template with all three presets at phone and desktop widths on the production build. Set `ALLNEEDS_UI_AUDIT_BROWSER=webkit` for WebKit, `ALLNEEDS_CATALOG_SWEEP=1` for every real catalog detail link and missing-record case, or `ALLNEEDS_UI_SCREENSHOTS=1` for screenshots.
- `pnpm exec playwright test tests/e2e/page-materials.spec.ts tests/e2e/editable-presets.spec.ts` checks edits from Home and an open tool, actual rendered colors, saved edits and the preset recipes. `pnpm test:e2e` adds the rest of the browser workflows and the offline/reconnect checks.
- `docs/canonical-ui-setting-matrix.json` and `docs/canonical-ui-state-matrix.json` index optional diagnostic scenarios. The stage-by-stage tests and the route review can run locally without a branch-specific Actions pipeline.

The [earlier audit](https://github.com/natanai/allneeds/blob/e85720c881840076db97f787630b814fc0e13404/docs/canonical-ui-audit.md) and [append-only historical log](https://github.com/natanai/allneeds/blob/e85720c881840076db97f787630b814fc0e13404/docs/canonical-ui-handoff.json) retain the prior revisions, failed CI jobs and rollback evidence. Current verification and release status live in [the branch handoff](canonical-ui-handoff.json).
