# Systemic material migration (review branch)

Base: c98c85ebf24d01ee8c9fada8b6f56714caff781d. Keep main and Pages unchanged until a single squash merge is explicitly approved.

## Review gates
- [x] Shared physical recipe and surface arrangement; explicit Original panels compatibility.
- [x] Shared cardstock article and surface/word/key/recess roles.
- [x] First-pass route adoption: catalogs, detail, strategies, observation, check-in, body cues, wheel, journal/history, menu and overlays.
- [ ] Capture baseline and candidate screenshots for every preset at mobile and desktop sizes; compare old compositions.
- [ ] Run pnpm check and full browser validation; verify keyboard, touch, narrow layouts, low-contrast palettes, saved presets and prepaint.
- [ ] Audit remaining control chrome and nested colors, remove duplicate implementations only when parity is verified.
- [ ] Reproduce Classic and Default through visible controls; consolidate redundant geometry settings after confirming migration fidelity.
- [ ] Review menu/overlay navigation availability (do not change focus or modality without regression coverage).
- [ ] Confirm site-wide paper/board balance and actual iPhone feel before release. User will test after the one approved merge.

The persisted legacy door-prefixed keys remain to preserve custom presets, but their shared material settings now live in Materials. The six non-Default recipes keep their original panels. No new clinical or psychological content.

Shared shadow strength now drives the existing general shadow tokens and new physical surface tokens; the original panel shadow is exposed only for preserved layouts. Object spacing governs both home packing and page flows. The redundant read-only strategy-card paint was removed from three feature stylesheets and put in the shared owner. Original panel-specific mobile and deck geometry remains.
