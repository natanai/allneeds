# Systemic material migration (review branch)

Base: c98c85ebf24d01ee8c9fada8b6f56714caff781d. Keep main and Pages unchanged until a single squash merge is explicitly approved.

## Review gates
- [x] Shared physical recipe and surface arrangement; explicit Original panels compatibility.
- [x] Shared cardstock article and surface/word/key/recess roles.
- [x] First-pass route adoption: catalogs, detail, strategies, observation, check-in, body cues, wheel, journal/history, menu and overlays.
- [x] Capture baseline and candidate screenshots for every preset at mobile and desktop sizes; compare old compositions (validated candidate tree b49001e).
- [x] Run pnpm check and full browser validation; verify keyboard, touch, narrow layouts, low-contrast palettes, saved presets and prepaint (final run 46237395371).
- [x] Review remaining control chrome and nested colors; unify ordinary material roles where practical, retaining original-panel compatibility and specialized native input/gesture geometry.
- [x] Reproduce all seven presets through visible controls (browser test passed on b49001e).
- [x] Review menu/overlay navigation availability; preserve existing modal focus, Escape and dismissal contracts. Nonmodal redesign is a separate potential improvement, not an untested change in this release.
- [x] Review site-wide paper/board balance using rendered mobile and desktop screenshots; final material changes verified in Chromium and WebKit.
- [ ] Explicit release approval and one squash merge, then verify Pages publication and user testing on actual iPhone.

The persisted legacy door-prefixed keys remain to preserve custom presets, but their shared material settings now live in Materials. The six non-Default recipes keep their original panels. No new clinical or psychological content.

Shared shadow strength now drives the existing general shadow tokens and new physical surface tokens; the original panel shadow is exposed only for preserved layouts. Object spacing governs both home packing and page flows. The redundant read-only strategy-card paint was removed from three feature stylesheets and put in the shared owner. Original panel-specific mobile and deck geometry remains.

## Visual comparison procedure
Build and serve the base revision and this branch at separate local URLs (not Pages). With the project's Playwright browsers installed, run:

```sh
node scripts/capture-material-matrix.mjs http://127.0.0.1:4173 http://127.0.0.1:4174 test-results/material-matrix
```

The script captures matching viewport screenshots for both revisions, all seven presets, two viewport sizes and representative routed templates; it records page titles and horizontal overflow in a JSON manifest. It uses fresh browser contexts and does not modify existing user profiles. Review the captured pairs and run the existing full repository validation workflow on this branch before merging. The first capture and browser validation were executed through isolated GitHub Actions runs; later revisions need fresh validation.

## Static audit follow-up
Registered this implementation record in the canonical reference index. Restored the existing stable card-deck dimensions and gesture geometry rather than changing interaction semantics in this release. Isolated the original palette ink within independent magnet surfaces, kept selected and save destination cues, and attached status feedback to its own semantic stock. Browser validation of the subsequent revisions remains outstanding.

## Validation policy
Protect functionality, not historic implementation syntax. Retain checks for accessibility, semantic states, navigation, pointer behavior, persistence, and original preset appearance. Scope exact old layout expectations to an explicitly selected original recipe. Replace literal paint and selector-order assertions with checks for shared token ownership, meaningful output, geometry invariants, and before/after preset comparisons. Do not remove a failing test merely to pass CI. The navigation CSS test now matches whole selectors and checks shared token use instead of fixed color-mix proportions.

Route composition now has a single activity classifier with route tests. App Menu has one paper surface instead of paper inside paper, account actions share word stock, and the Feeling inference and Faux Feeling templates share material roles. Existing modal focus and Escape behavior are intentionally retained pending validation of a nonmodal navigation design.

## Browser regression triage (first full run)
The first full browser run reported 240 passed / 13 failed; offline checks were skipped. Updated test interactions for the earlier History settings disclosure, modular home symbol, and permanent Customizer navigation magnet without deleting data or navigation assertions. Replaced the old relative support-link font-size constraint with a readable minimum and maximum plus the existing native touch target and underline assertions. Fixed physical word-action color ownership for the Emotion wheel and Feeling inference control; restored crisp desktop strip navigation by removing the conflicting whole-element filter. Flat physical recipes now also remove navigation extrusion and tactile hover shadows. All these changes require a new run. The earlier visual matrix captured all seven presets, two viewport sizes and twelve representative routes with no reported horizontal overflow; screenshot capture is not proof of visual parity.

## Visual review follow-up
Retrieved and inspected the first screenshot artifact. All 336 route/viewport/preset captures reported no horizontal overflow, but some were taken before lazy route content settled, so the apparent visual differences cannot all be attributed to the material migration. The capture harness now waits for app readiness, route headings, and representative graph/deck/feed content, uses synthetic records, includes detail pages, and captures actual strategy decks and saved cards. The Need title and evidence are one attached paper sheet in physical recipes (original panels still render their historic layout), and the Observation worksheet uses printed sections rather than repeated paper framing. The latest foundation and independent offline verification passed before this follow-up; revalidate the changes and inspect the replacement screenshot matrix.

## Validated visual matrix and shared control follow-up
Run 46235248846 on tree b49001e: 418 unit tests and all 254 browser tests passed (one speech cancellation assertion retried), production/contracts/control audit and independent outage verification passed. Baseline rerun with a real build reproduced ten of the original thirteen failures; the other three (desktop navigation and two Default contrast checks) passed on baseline and are repaired on candidate. Run 46235248842 produced 420 rendered route records, no horizontal overflow. Inspected Default phone and desktop comparison sheets and compared baseline/candidate PNG pixels across all six original presets; the nondefault viewport screenshots were nearly identical (largest mean absolute RGB channel difference under 1/255 among the primary and additional state images). The audit identified a real disconnected property: e-ink pigment was derived from old fields rather than the Display and field color control. The physical recipes now share one display pigment with home instruments and fields; preserved recipes retain their prior display colors. Feed selects, observation choices and check-in word choices use the same shared roles, including checked states. The speech assertion now waits for committed cleanup without relaxing the exact cancellation count. Revalidate this follow-up. Retain native range, text editing and specialist gesture geometry, and modal focus/Escape semantics; do not replace those for cosmetic uniformity.

## Release candidate sign-off
Final code tree e34739a6fb6a898e68a145d75130aa5d6b5a7907 was tested via run https://github.com/natanai/allneeds/actions/runs/46237395371: all seven jobs succeeded; 419/419 unit tests, 255/255 Chromium tests without retries, 4/4 phone WebKit material smoke tests, production build, documentation and control audits, and offline/reconnection checks. Prior rendered comparison run 46235248842 covered 420 configurations without horizontal overflow; the final display-color and ordinary-choice refinements were validated by the new browser tests, not a second complete screenshot matrix. Existing panel paint and special interaction geometry intentionally remain where needed for preset or behavior parity. Physical iPhone testing remains the user's post-publication acceptance step. No temporary workflow files remain. The branch is ready for a single squash merge when release is approved. Do not treat any automated check as evidence of real-device tactile quality.
