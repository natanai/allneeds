<!-- Generated from docs/product-contract.json. Edit the JSON and run pnpm docs:generate. -->

# allneeds V2 agent contract

This file is the root-level implementation contract for automated coding agents working in `natanai/allneeds`. Read it before making changes. It applies to the entire repository unless a more specific `AGENTS.md` exists below a directory.

**Canonical machine-readable contracts:** `docs/product-contract.json` and `docs/design-system.json`. Read the applicable rule sets, component ownership registry and document sections before planning changes. This Markdown and the other generated documentation views are not independently editable sources. Change the JSON, run `pnpm docs:generate`, and commit the generated views. `pnpm check:contracts` verifies consistency and registered source ownership. Research evidence, historical approvals and audit records remain linked evidence, not competing product rules.

## STOP: full Need audits require the Need Audit Handshake first

**If the user asks you to audit, re-audit, research, or prepare an approval-ready package for a Need, your first Need-audit action is to read and complete `docs/need-audit-handshake.md`. Do not skip directly to research or drafting.**

The handshake is a proof-of-comprehension gate, not a reading acknowledgment. It tells you exactly which current repository contracts and reference audits must be read, which concepts must be carried forward as active constraints, and the H01–H18 checklist you must report back to the user before substantive audit conclusions.

You may not check a handshake item merely because you opened the named document. Each checked item must restate the rule in your own words and say what it changes about the audit you are about to perform. If you cannot do that, reread the source.

Before an approval-ready proposal, reuse the same H01–H18 IDs in the required verification matrix and show exactly where the draft passed each rule. The verification matrix is separate audit metadata. The official proposal artifact that follows it remains site-content only under `docs/need-audit-proposal-format.md`.

If you inherit or resume a Need audit after losing working context, rerun the handshake. Do not rely on remembered instructions from a previous Need.

## STOP: Need magnet identity work requires the Need Magnet Handshake first

**If the user asks you to mock up, redesign, review, refine, or promote the visual identity of a specific Need magnet, your first Need-magnet action is to read and complete `docs/need-magnet-handshake.md`. Do not skip directly to SVGs, icon selection, image generation, or lab candidates.**

The M01–M18 handshake is a proof-of-comprehension gate. It requires you to load the target Need's approved audited meaning, inspect the complete current Need-icon and approved-identity inventory, understand the shared magnet shell/physics and Customizer constraints, and report what each rule changes about the identity you are about to design.

Before claiming that `/design-lab/need-magnets` is ready for user review, reuse M01–M18 in the required **Need Magnet Verification** matrix and point to the actual lab candidates, preset/roundness checks, inventory comparison, and production boundary where each rule was verified. Any `FAIL` means the set is not review-ready.

If you inherit or resume magnet identity work after losing context, or your working branch predates newer `main` instructions, refresh current instructions and rerun the magnet handshake.

## Repository boundary

- Work only in `natanai/allneeds` for V2 changes.
- `natanai/nvc-app` is a read-only visual/product reference. Do not commit to it from V2 work.
- Use a dedicated branch and PR for meaningful changes. Do not patch `main` directly.
- Preserve user work already present on the branch. Do not overwrite parallel changes merely to simplify your task.

## Psychological content model

- **Before changing or auditing Need, Feeling, Observation, Strategy, or other psychological content, read `docs/psychological-model.md`.** It is the canonical product-model contract, not optional background.
- allneeds uses an NVC-informed Observation / situation → Feeling → Need / value / motivation → Strategy model. Needs are treated as normal and valid human values or motivations; Feelings can help people explore Needs without deterministically proving one exact Need; Strategies are concrete ways of tending Needs.
- **Needs themselves do not compete or conflict.** Apparent conflict belongs at the level of Strategies, circumstances, resources, timing, information, support, or currently available solutions. Do not write or design psychological content that frames one Need as the opponent of another.
- Need pages have a therapeutic/product purpose beyond factual description: help a reader recognize why the motivation can make sense, understand credible evidence for its possible function, reduce shame or self-rejection, separate the Need from one triggering situation or preferred outcome, and move toward practical Strategies for tending the Need.
- Accurate citations are necessary but not sufficient for approval. A Need audit that violates `docs/psychological-model.md` is not approval-ready even when every individual source is technically correct.

## Product and visual contract

- **When starting or resuming the canonical UI migration or full-site UI audit, read `docs/canonical-ui-handoff.json` first and follow `auditWorkOrder`.** Work on `migration/canonical-ui`, not main. The 2026-12-02 rollback supersedes all earlier release authorization. Do not merge, deploy or reactivate release automation without fresh explicit user approval. Audit source and actual rendered state, including winning CSS and custom-property chains, setting propagation, physical composition and usability. Record exact occurrence-level evidence, uncovered contexts and P01–P06 status. Repair only demonstrated violations of approved rules; preserve specialist geometry, content, behavior and user data; ask before new design/product decisions. Never weaken tests or grant blanket exemptions.
- V2 began as an implementation rewrite. Deliberately approved redesigns supersede its reference appearance; otherwise preserve the existing visual language, wording, proportions, tactile magnet treatment, and information architecture unless the user explicitly requests a design change.
- Reuse the canonical component or shared native-control style for every recurring UI job. The registry in `docs/design-system.json` distinguishes actual shared owners from known duplication. A token alone does not constitute component reuse. Feature CSS owns layout, not duplicate control chrome. Modify the shared owner once; migrate existing duplicates and remove superseded implementations. A new owner or exception requires a distinct purpose, recorded approval, and cross-route tests.
- **Before UI/design work, read `docs/design-language.md`.** Reuse accepted patterns recorded there before inventing a new treatment for the same job. When the user explicitly approves a new or superseding visual decision, update that document in the same PR.
- Magnets are a core product interaction, not decorative cards.
- **Golden rule: the persistent top navigation magnet board must always be present, visible, and usable at the top of every routed page, on every viewport and in every preset.** It is the person's live, personalized navigation surface, not expendable page chrome. Keep the same app-shell board, saved geometry, enabled magnets, Play preference, and active-route indication. Never collapse, hide, replace with a route-specific header/menu, or require an extra action to reveal the board to save space. It scrolls naturally with the page; this does not require sticky positioning. Covering it is a rare exception, not the normal modal pattern: the immersive full-screen Journal is explicitly approved because it is like picking up a real book. Other covering interactions require a separately documented purpose and explicit user approval; existing modal callsites are a review backlog, not blanket approval. Never cover the board merely to recover space. Do not replace or unmount it when an approved overlay is open. Individual optional magnets remain user-configurable; the board itself and its Menu magnet do not.
- **Before changing magnet behavior, physics, layout, persistence integration, or magnet styling, read `docs/magnet-behavior.md` and any nested magnet `AGENTS.md`.** That document is the canonical detailed magnet contract; update it in the same PR when an explicit user decision changes the behavior.
- **Do not retain superseded magnet behavior as dormant code.** When a magnet interaction is replaced, delete obsolete constants, state flags, branches, CSS selectors, comments, and tests rather than hiding or disabling the old implementation. Git history is the archive. The removed mechanisms listed in `docs/magnet-behavior.md` must not be resurrected accidentally.
- **Play/physics is ON by default for magnet surfaces.** This is intentional. Do not "optimize" by changing the default to static/resting mode or by reducing the physical interaction to a hover animation.
- Play may be made cheaper internally (sleep/wake, broadphase collision, cached measurements, fewer unnecessary frames), but it must remain instantly responsive and feel continuously available.
- Navigation magnets are allowed to have intentional navigation-specific styling. Their typography, sizing, shadows, crisp-rendering strategy, hover/focus/pick-up treatment, or compact presentation do not have to be identical to content magnets when the difference is purposeful.
- Do not interpret "shared magnet behavior" as "identical CSS." What must remain consistent are the physical interaction semantics, drag/fling correctness, persistence, accessibility, and lifecycle guarantees unless the user explicitly asks for a behavioral difference.
- Navigation-specific presentation must not make route-active, menu, ARIA, or other semantic state change the measured magnet geometry or cause the persistent nav to repack. Physics-state styling may visually move/lift a magnet as part of interaction; semantic/presentation state must stay dimension-neutral.
- The Menu magnet is the only non-removable navigation magnet. Home and Customizer are enabled by default but must remain user-toggleable through Navigation magnets settings.
- Saved compact and wide magnet layouts remain independent. Do not collapse them into one cross-viewport coordinate set.

## Startup and native-app continuity

The first branded loading surface is a real application readiness boundary, not merely a download spinner.

- Keep the route graph and local reference content aggressively warm/eager so normal internal navigation does not introduce route-loading UI or first-visit fetch delays.
- Mount React underneath the boot overlay while preparation is happening. Do not delay the initial React mount until after preload work.
- The boot overlay may disappear only after the visible shell has a valid first geometry (especially navigation magnets), or after the documented maximum fallback deadline. `app ready` should mean the mounted interface is visually usable, not just that JavaScript finished importing.
- Hidden-under-overlay layout is allowed; `display: none` preflight is not, because geometry must remain measurable.
- Do not make normal route changes reconstruct or visibly re-pack the persistent navigation surface.
- Separate **geometry-affecting state** from **presentation/semantic state**. Route-active state, `aria-*` state, menu open/closed state, callback identity, and similar presentation changes must not trigger magnet layout when dimensions did not change.
- Active navigation styling must be dimension-neutral. Do not change font metrics, padding, gap, or other measured size merely to show the active route.

## Network boundary

- Basic app startup must not **depend** on Cloudflare/backend, Bluesky, third-party modules, analytics, or other remote services. The documented maximum boot fallback deadline must still release a fully usable local app when remote services are slow or unavailable.
- During the branded boot preload, resolve the recent public shared-strategy snapshot so Need pages can be warm before first navigation. A successfully checked browser snapshot may satisfy that boundary for one hour without a Worker request; otherwise start one best-effort request. Reuse the persistent snapshot, memory cache, and in-flight promise rather than fetching once per Need page or full-page reload. Explicit Shared Strategies refresh bypasses freshness.
- A failed public-feed request must not be stored as the successful feed cache. Later Need-page opens or explicit refreshes must be able to retry. If the boot request is still pending when the interface opens, feature consumers should join that same in-flight request rather than duplicate it.
- Bluesky/OAuth network work is allowed only when required by an explicit sign-in/OAuth return, an explicitly requested profile action, or a genuinely remembered active account/session that must be restored.
- The verified browser session is intentionally persistent across browser and installed-iOS app restarts. Its secure HttpOnly cookie lifetime and its D1 session lifetime share one canonical duration; sign-out must expire the cookie immediately.
- Shared/public strategy data may be opportunistically warmed during boot, but it must remain an optional enhancement: local/system strategies and basic navigation must work without Cloudflare.
- Local assets/data fetched from the app origin are part of the eager local-runtime preload contract and are distinct from remote account/feed work.

## CSS and runtime behavior

- Use CSS Modules for component/feature styling and the shared token layer for global design values.
- **Intentional UI color roles are Customizer-owned.** Do not introduce a standalone themed surface, accent, text, outline, or similar feature color that the Customizer cannot change. Reuse an existing theme token, derive from Customizer-owned tokens with `color-mix()`/opacity, or add a new `ThemeValues` role and wire it through the Customizer, presets, saved-theme prepaint, and regression coverage before consuming it. Fixed black/white is reserved for accessibility contrast, masks, asset/data visualization, or safe pre-CSS fallback—not independent themed surfaces or accents.
- **The canonical editable theme vocabulary is functional, not hue-named:** `primary`, `quiet`, `text`, `secondary`, `action`, `positive`, `attention`, `selection`, and `outline`, exposed as matching CSS custom properties. Do not add runtime aliases such as hue names for these roles. Historical hue-keyed theme fields may appear only at the persisted-data migration/read boundary so existing saved themes continue to load. New saves, presets, component props, tests, and CSS must use the functional role names.
- Do not solve layout defects with runtime-injected CSS, page-specific style tags, JavaScript style monkey-patches, or accumulating override layers.
- Imperative CSS custom-property writes are appropriate for high-frequency magnet physics positions; do not route per-frame physics through React state.
- Fix ownership at the component/layout source. If a defect comes from lifecycle or measurement timing, repair the lifecycle rather than hiding the symptom with CSS.
- Avoid global CSS growth. Global styles are for reset/base/tokens; feature behavior belongs with the owning component.

## Canonical data and legacy retirement

Legacy data is a temporary migration source, not a permanent second source of truth.

- Follow the Bedrock ownership rule: **one canonical source → one deterministic compiler/owner → the final production asset.** Do not keep a legacy record as a shadow fallback once current ownership has moved elsewhere.
- `src/data/generated/legacyData.json` is an imported historical snapshot. Do not author, rewrite, repair, or improve current production content inside it. Reviewed Need content belongs in the current canonical editorial source and genuine repository-resident user strategies belong in their protected canonical registry.
- The prohibition on authoring in legacy does **not** prohibit migration cleanup. Once an entity has a complete approved canonical owner outside legacy, and the deterministic compiler no longer requires the legacy copy to construct or identify that entity, delete the superseded legacy record and obsolete legacy references rather than merely hiding them forever.
- Never delete a legacy record first and rely on a runtime repair layer to recreate it. Move ownership first, make the compiler consume the canonical source directly, add regression coverage for the ownership boundary, then remove the obsolete legacy input.
- A user-approved global strategy discard is eligible for physical deletion from legacy after confirming no protected user content or surviving canonical association depends on it. A Need-specific strategy rejection removes only that association unless a separate global discard is approved.
- Protected user-authored content remains protected during legacy retirement. If a legacy user submission is represented in `src/data/userStrategies.json`, that registry is authoritative; if profile-owned content has moved to D1/profile storage, do not reconstruct it from legacy.
- The intended end state is **no production dependency on legacy content**. As migrations are completed safely, legacy files should shrink toward empty and then be removed when nothing legitimately consumes them.

## Performance rules

- Optimize unnecessary work, not intentional product behavior.
- Avoid rerender/re-layout cascades caused by object identity when the geometry is unchanged.
- Avoid repeated DOM reads inside hot loops when a value can be measured once per frame/pass.
- Large magnet boards should not remain permanently O(n²) when a spatial broadphase can preserve identical collision behavior.
- Play mode may sleep when physically settled only if all relevant input paths wake it immediately (pointer influence, drag/fling, device orientation, drop waves, resize/layout changes, etc.). A sleeping engine is still logically Play-on.
- Prefer build-time transformation for canonical data that otherwise performs the same legacy-to-runtime mapping on every cold start.
- "Preload the whole app" means the complete usable local runtime, not redundant copies of identical assets or build debris.

## Persistence and privacy

- Personal data stays device-local by default and goes through repository/storage boundaries rather than direct storage calls in presentation components.
- Do not add telemetry containing journal, inventory, observation, search, route-content, or other personal content.
- Performance diagnostics must remain local-only unless the user explicitly chooses otherwise.

## Verification and workflow discipline

For behavior-affecting work, add or update regression coverage at the same layer as the risk.

- `pnpm check` is the minimum foundation gate when the environment can run it.
- Use `pnpm check:all` for release-level/browser-sensitive work when Playwright is available.
- Startup/navigation changes should cover boot-overlay readiness, persistent nav geometry across route/menu state changes, and a visible, usable top navigation board on every route at mobile and desktop widths. Never accept a regression test that expects a routed page to hide the board.
- Magnet changes should preserve drag/click suppression, compact/wide persistence, Play/rest transitions, and frame-level first-paint stability, plus the interaction invariants enumerated in `docs/magnet-behavior.md`.
- If connector-only work cannot run the local suite, rely on an existing repository validation path or one intentionally scoped branch validation and report that limitation explicitly; do not claim local validation that was not run.
- Do not create a push- or pull-request-triggered workflow merely to validate every small agent commit. Prefer the repository's existing CI, a manual `workflow_dispatch` validation, or a single deliberately scoped run before merge.
- Validation workflows should be permanent only when they represent a durable repository need. Temporary agent-only workflows must not remain configured to fire on every synchronization or commit.

## Documentation priority

`AGENTS.md` is the concise implementation contract. **`docs/need-audit-handshake.md` is the mandatory entry protocol for every full Need audit and must be completed before substantive audit work. `docs/need-magnet-handshake.md` is the mandatory entry protocol for every Need magnet identity review and must be completed before creating or promoting candidates.** `docs/psychological-model.md` is the canonical psychological-content model and is mandatory before Need, Feeling, Observation, or Strategy work. `docs/design-language.md` is the living record of accepted visual/interaction decisions and is required reading for UI work. `docs/magnet-behavior.md` is the canonical detailed magnet interaction/physics contract and is mandatory before magnet work. **Before changing explanatory, psychological, behavioral, health, or research-facing copy, read `docs/content-evidence-review.md` and follow its approval ledger.** `docs/architecture.md` and `docs/ux-stability-roadmap.md` provide the deeper rationale and measurable targets. When older prose conflicts with an explicit later product decision recorded here or in the design-language record, update the older documentation rather than following the stale sentence.
