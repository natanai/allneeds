<!-- Generated from docs/product-contract.json. Edit the JSON and run pnpm docs:generate. -->

# Full Need Audit Proposal Format

> Standing repository rule for the user-facing approval proposal at the end of a full Need content audit. This supplements `docs/content-evidence-review.md` and controls proposal presentation when the two documents address different concerns.

## Mandatory readiness and verification protocol

Every full Need audit is governed by `docs/need-audit-handshake.md`.

Before substantive audit conclusions, the agent must complete and report the H01–H18 readiness handshake. After research and drafting, the approval-ready response must begin with the H01–H18 **Need Audit Verification** matrix required by that document. Any `FAIL` means the draft must be revised before the official proposal is shown.

The verification matrix and the official proposal are two separate artifacts in the same approval-ready response:

1. **Need Audit Verification** is reviewer-facing audit metadata. It demonstrates exactly where the draft passed each repository invariant.
2. **The official proposal** begins at `# Need for {Need}` and is the clean site-facing artifact being approved.

There should be no conversational preface before the verification matrix, no commentary between the matrix and the official proposal, and no commentary after the proposal.

## Core distinction

The internal audit, the verification matrix, and the official proposal are different artifacts.

The **internal audit** may contain research notes, source-role analysis, limitations, provenance checks, strategy dispositions, rejected alternatives, implementation planning, and other material needed to reach a defensible result.

The **verification matrix** is a compact reviewer-facing proof that the finished draft was checked against the H01–H18 handshake invariants. It maps each invariant to the exact public-content location or audit step where it was verified. It is not site content and does not become canonical page copy.

The **official full Need audit proposal shown to the user for approval** is a clean snapshot of the final site-facing content being proposed. It is not an audit report and must not contain the reasoning that produced it.

## Hard rule: the official proposal artifact is site content only

From the first character of `# Need for {Need}` through the last line of the official proposal, include only content that is proposed to appear on the site, plus the links that content will use.

The required H01–H18 verification matrix may appear immediately before this artifact as specified above. No other surrounding commentary is allowed in an approval-ready response.

Inside or after the official proposal artifact, do not add:

- a preface, summary, recommendation, or explanation of the proposal;
- phrases such as `I recommend`, `here is the proposal`, `why this works`, `what changed`, or `for approval`;
- research commentary, source-role notes, evidence-strength discussion, or limitations that will remain internal;
- strategy-removal lists, rejected strategies, migration notes, or comparisons with the old page;
- slugs, evidence classifications, internal provenance labels, implementation scope, file paths, branch/PR plans, test plans, or other repository metadata;
- confidence statements, caveats addressed to the user, or an approval question after the content;
- any prose whose purpose is to explain the proposal rather than be part of the proposed site itself.

The official proposal therefore begins directly with the Need's site-facing content and ends directly with the last piece of proposed site-facing content.

## What the proposal must show

Show the complete final static audited state for every site-facing area owned by the audit. Use the same order and labels the Need page uses where practical.

For an ordinary Need without function lenses, the proposal contains:

1. the Need title;
2. the exact main Evidence copy as one tight paragraph, including enough concise conceptual clarification to make clear what the Need refers to in the site's model;
3. the exact Details copy, when present;
4. the exact public Supporting sources and raw human-facing URLs;
5. the final static Strategies deck in display order;
6. for each system strategy, its exact title, card wording, and `Supporting source ↗` link target;
7. for each protected repository-resident user strategy in that final static deck, its exact title, wording, and contributor text exactly as it will render.

For a Need with approved function lenses, also show the exact site-facing `This need can involve` content for every lens:

- lens title;
- recognition cue, when present;
- lens summary;
- lens Details copy, when present;
- lens Supporting sources and raw human-facing URLs.

Do not add an umbrella source section merely for proposal symmetry if the approved site structure does not contain one.

Dynamic community/profile strategies are not part of the canonical static audit proposal because they are loaded from community/profile storage rather than owned by the static Need audit. Repository-resident protected user strategies that are part of the static deck are included because they are part of the final site state.

## Conceptual clarity without formal definition

The short Evidence copy should give the reader enough epistemological and ontological clarity to understand what the site is talking about when it uses the Need label.

This is **not** a requirement to formally define the Need. The standing rule in `docs/content-evidence-review.md` remains in force: do not present necessary-and-sufficient conditions, a scientific essence, or an authoritative taxonomy merely because the site uses a particular everyday label.

Instead, the short copy should usually include a concise phrase or sentence that helps establish:

- what kind of value, concern, or motivation the label is referring to within the site's psychological model;
- the rough conceptual territory the page intends to include;
- enough distinction from neighboring Needs or from particular Strategies that the reader can tell which concept is under discussion.

This clarification is an orientation point, not the central thesis of the description. It may be framework/editorial language constrained by the evidence rather than a quotation or consensus scientific definition. Avoid dictionary-style prose, circular definitions, unnecessary taxonomy, and attempts to eliminate every possible borderline case.

The goal is stable conceptual use across audits. Future readers and editors should be able to tell whether two pages are discussing genuinely different Needs even when neither Need has a formal definition.

## Short Evidence is one tight paragraph

The main Evidence copy for an ordinary Need must render as **one concise paragraph**. Do not split conceptual clarification, evolutionary grounding, present-day function, therapeutic meaning, or boundary distinctions into separate short-copy paragraphs. Those ideas should be integrated into a single coherent description.

That paragraph should accomplish all of the short description's jobs at once:

- orient the reader clearly enough to know what Need, value, or motivation is under discussion without offering a formal definition;
- help the reader understand why experiencing the Need can make sense and what useful human problem or function it may relate to;
- preserve motivational framing by showing what the Need may move a person toward noticing, seeking, protecting, expressing, changing, or doing;
- include only the conceptual distinctions necessary to keep the Need clear and distinct from neighboring concepts;
- introduce, in concise reader-facing language, every idea that earns a public Need-level citation.

The paragraph is not a compressed literature review. It should read as one natural explanation of the Need. Citation coverage must not force the prose into a source-by-source list, and conceptual clarity must not turn the opening into a dictionary entry. If the complete citation set cannot be meaningfully seeded in one tight paragraph, reduce or rethink the citation set rather than expanding the short description into multiple paragraphs.

## Citation traceability: every source starts in the short copy

Every public Need-level or lens-level citation must first have a visible conceptual foothold in the shorter description it supports.

- The short description does not need to summarize the study or name the authors, but it must express the idea, distinction, function, or relationship for which that citation is included.
- Details may expand, contextualize, or make that idea more precise by explaining the study or review. Details must not introduce an entirely new evidence-backed concept that was absent from the short description.
- If a source is valuable enough to keep but its contribution is not represented in the short description, revise the short description so the contribution appears there or remove the source from that section.
- A citation should therefore answer two questions cleanly: `Where does this idea appear in the short copy?` and `How does Details show where that idea came from?`
- This rule applies independently within each function lens. A source attached to one lens must have its foothold in that lens's short copy, not merely somewhere in the umbrella Need copy or another lens.
- Do not retain citations only because they are interesting, related to the topic, or useful background. Public citations exist to substantiate content the reader has already encountered in the short description.

The intended flow is **short description introduces the idea → Details explains the evidence behind it → Supporting sources lets the reader inspect the source directly**.

A conceptual foothold does **not** mean embedding a citation link in the short description. Need-level source URLs belong in the dedicated **Supporting sources** area. Do not insert parenthetical source links, ChatGPT/web citation wrappers, tracking links, or raw citation URLs into the short Evidence prose unless the production Need-page design is explicitly changed to include inline citations.

## Details: source-grounded explanation

The Details area exists for readers who want to understand the evidence underneath the shorter Need copy. Its primary job is to explain, in readable prose, what the cited research actually examined and found so that the shorter description feels traceable to its sources.

Write Details **from the citations outward**, not from a broad claim backward toward a citation.

- Every empirical statement in Details must be completely supported by the citation attached to that passage.
- Prefer describing the study or review itself: what researchers examined, the population or setting when materially relevant, what they found, and the narrow distinction or function that finding helps illuminate.
- Let the connection between the cited evidence and the shorter Need description emerge through the explanation. Do not repeatedly announce `this supports our definition` or otherwise turn Details into internal audit commentary.
- Do not make a stronger or broader claim and then repair it with a sentence beginning `however`, `this does not show`, `this does not establish`, `because the evidence is correlational`, or similar walk-back language. If a qualification would be necessary to make the preceding claim accurate, narrow the preceding claim instead.
- Scope information may still be stated when it is itself useful for understanding what the citation studied. For example, saying that a meta-analysis concerned workplace role ambiguity or that an intervention study concerned health decisions can help a reader understand the evidence without first overstating it.
- Do not convert association into causation, a specific experimental result into a universal principle, a clinical construct into a definition of the Need, or processing ease into truth or understanding.
- Details should not contain uncited synthesis claims that go materially beyond the cited studies. If a synthesis statement is important enough to appear, it must be directly warranted by the cited evidence available in that section.
- Internal limitations, evidence classifications, reasons for rejecting broader wording, and source-to-claim policing belong in the internal audit record, not in the public Details prose.

A useful paragraph usually has this shape: **study/review context → actual finding → restrained conceptual implication**. The implication must remain inside what the evidence can bear.

## Final-state semantics

The proposal is a final-state snapshot, not a change log.

The Strategies section is the proposed final static deck. A grandfathered system strategy that is not shown there is not part of the proposed audited deck. Do not append a separate `Removed strategies` section to explain its absence.

Likewise, do not annotate unchanged retained content with labels such as `unchanged`, `kept`, or `existing`. If it is part of the final audited site state and belongs in the proposal, show the content itself.

Internal records must still preserve the complete-package approval information required by `docs/content-evidence-review.md`, including evidence roles and limitations, protected provenance, explicit removal/discard decisions, and implementation scope. Those records are not pasted into the official proposal.

## Allowed structure

Markdown may be used to make the proposal readable, but headings and labels should represent actual site information architecture or the proposed content itself rather than editorial commentary.

A normal non-lensed proposal should follow this shape:

```text
# Need for {Need}

## Evidence
{exact one-paragraph main copy, including concise conceptual clarification without formal definition and a conceptual foothold for every public Need-level citation}

### Details
{exact expanded copy}

### Supporting sources
1. {exact public citation description}
   {raw URL}
2. ...

## Strategies

### {strategy title}
{exact strategy card wording}
[Supporting source ↗]({raw supporting URL})

### {user strategy title}
{exact protected user wording}
{exact contributor text as rendered}
```

A lensed proposal should follow this shape where applicable:

```text
# Need for {Need}

## Evidence
{exact one-paragraph umbrella main copy, including concise conceptual orientation and citation footholds when the site has umbrella copy}

## This need can involve

### {lens title}
{recognition cue}

{lens summary}

#### Details
{lens narrative}

#### Supporting sources
1. {exact public citation description}
   {raw URL}

### {next lens title}
...

## Strategies
...
```

The placeholder text above documents structure only. Never include placeholder labels, internal annotations, or explanatory prose in an actual official proposal.

## Revision behavior

During collaborative drafting, the user may ask questions, compare alternatives, or request rationale. Normal discussion is allowed during that exploratory phase.

Once the assistant presents something as the **official**, **full**, **final**, or **approval-ready** Need audit response, the H01–H18 verification matrix is mandatory immediately before the official proposal. The proposal artifact itself must follow the site-content-only format above.

If the user asks for a revised official proposal, rerun the affected verification checkpoints and return the updated verification matrix followed by the revised site-content-only proposal. Do not wrap the proposal artifact itself in a recap of revisions.

After the user approves it, implementation/reporting messages may return to normal conversational form. The site-content-only restriction applies specifically to the official proposal artifact shown for approval.