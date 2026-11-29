<!-- Generated from docs/product-contract.json. Edit the JSON and run pnpm docs:generate. -->

# System Strategy Evidence Standard

> Standing repository rule for research-backed system strategies.
>
> This standard supplements `docs/content-evidence-review.md` and applies whenever a system-authored strategy is proposed, audited, retained, rewritten, renamed, or newly associated with a Need.

## Core rule: clinical defensibility, not exact-card RCTs

System strategies should meet the level of quality a reputable psychological center could defend in professional practice and an academic reviewer could trace back to credible evidence.

The question is not whether the exact sentence on the card has been tested in a randomized trial. Evidence-based psychological practice integrates the best available research with clinical expertise and the person's characteristics, context, culture, and preferences. See the American Psychological Association policy statement: https://www.apa.org/practice/guidelines/evidence-based-statement.html

A system strategy is appropriate when a well-trained psychologist could reasonably recommend the same or a substantially equivalent low-risk supportive action for the problem the card is addressing, and when the card accurately represents what is known and what remains inference. A larger deck is never preferable to a less defensible deck, but lack of an exact micro-intervention trial is not by itself a reason to reject an established clinical practice.

## Acceptable evidence routes

A strategy may qualify through one or more of these routes. Stronger and more direct evidence should be preferred when available.

### 1. Direct intervention evidence

Examples include:

- a high-quality systematic review or meta-analysis of the same or substantially equivalent intervention;
- an evidence-based clinical or public-health guideline;
- a well-designed randomized or otherwise appropriately controlled human study;
- multiple strong, directly relevant controlled studies when no suitable synthesis exists.

This is the strongest route when the card is presenting a particular technique as producing a particular outcome.

### 2. Established evidence-based clinical practice

A low-risk strategy may also qualify when it is a recognizable component of established psychological care even if the exact card wording has not been separately trialed. Appropriate support can include:

- a reputable clinical practice guideline or treatment manual;
- guidance from an authoritative health system, academic medical center, government health service, or major professional organization;
- a strong scholarly review of the broader intervention or therapeutic principle in which the strategy is routinely used;
- converging evidence showing that the action is consistent with an established evidence-based approach.

This route is especially appropriate for brief coping, grounding, orientation, relaxation, behavioral activation, problem-solving, communication, or self-monitoring practices that clinicians commonly adapt to the individual rather than administer as fixed standalone treatments.

### 3. Clinically grounded translation

Sometimes the exact user-facing action is a simple translation of a well-supported clinical principle. It may still qualify when all of the following are true:

- the action is low risk and does not delay necessary care or increase danger;
- the clinical rationale is clear and would be professionally recognizable;
- there is credible research or authoritative clinical guidance supporting the underlying therapeutic principle;
- the card does not claim the translated exercise itself has been proven when it has not;
- the wording is modest and stays within the supported function;
- the internal audit explicitly records that the evidence is indirect or practice-based rather than direct intervention evidence.

A mechanism can contribute to the rationale here, but mechanism evidence alone is not enough to turn a novel exercise into a system strategy.

## What still does not qualify

Do not approve a system strategy when its support is primarily:

- pseudoscientific, discredited, or presented as settled despite substantial scientific controversy;
- a speculative exercise invented from Need-level theory with no recognizable clinical-practice basis;
- a single weak or poorly controlled study treated as definitive when stronger evidence is absent;
- a correlational association used as though it demonstrated treatment benefit;
- a neuroscience mechanism used as though it proved that a particular self-help instruction works;
- research on a materially different intervention with no credible clinical bridge;
- popularity on wellness websites without credible scholarly or professional support;
- evidence for a neighboring outcome combined with wording that makes a stronger claim.

For example, evidence that a breathing exercise can reduce anxiety or physiological arousal can support a card about regulating high arousal. It does not prove that the exercise determines whether the environment is objectively safe. Narrow the wording rather than stretching the source.

## Clinical-context and safety check

Before approving a card, ask whether the advice would still be responsible in the context in which the Need might arise.

- Do not tell someone to calm down, remain in place, confront a person, or reinterpret alarm when immediate danger may require protective action.
- Add a brief contextual qualifier when an otherwise useful technique is appropriate only when immediate physical action is not required.
- Do not present specialized treatment procedures as simple self-help when they normally require assessment, supervision, or individualized clinical planning.
- A strategy can support one part of a Need without claiming to resolve the whole Need.

## Wording must stay inside the evidence

Card instructions should be practical, but precision must be earned. Do not invent exact duration, frequency, sequence, breathing ratios, thresholds, or outcome claims unless they come from credible evidence or established clinical guidance.

When evidence supports a narrower function than the proposed card, narrow the card. Distinguish what the action is intended to help with from what it cannot establish.

## Internal evidence classification

For future audits, record the strategy's evidence basis internally when it is useful for review:

- **Direct evidence:** the same or substantially equivalent intervention is directly evaluated.
- **Established clinical practice:** reputable evidence-based clinical guidance or treatment literature supports clinicians using the strategy.
- **Clinically grounded translation:** a low-risk user-facing adaptation of a supported clinical principle; the inferential step is explicitly documented.
- **Official resource:** the strategy is accessing an authoritative service itself.

These labels are for reviewers. They do not need to appear on the public card.

## Supporting source link

Every approved system strategy must retain the standardized visible **`Supporting source ↗`** link.

Prefer one best human-verifiable source rather than accumulating weak citations. The source may be a scholarly article, evidence-based guideline, or authoritative clinical guidance appropriate to the evidence route. Source metadata and internal notes must accurately describe what kind of evidence it is. An official public service can use its authoritative service page and should be marked `official-resource`.

### Citation URL invariant

The stored URL itself is part of the evidence standard. It must point directly to the human-facing source, not merely resolve there through a search result, tracking link, redirect service, crawler endpoint, or AI-generated intermediary.

- Store the raw authoritative destination a person can copy into a normal browser and visit.
- Strip analytics and referral parameters such as `utm_*`, `gclid`, `fbclid`, `mc_cid`, `mc_eid`, and nonessential values such as `origin=crossref`.
- Preserve query parameters only when they are required to identify or render the source, such as a publisher's article `?id=...`.
- Never substitute ChatGPT/OpenAI links, search-result URLs, proxy/crawler URLs, or link shorteners for the publisher, DOI, PubMed/PMC, professional organization, government, health-system, or official-resource destination.
- Human reachability is authoritative. Automated crawler access is not.
- Audit records and canonical editorial data must agree on the human-facing URL before approval and merge.

## User submissions

This standard does not apply to genuine user-submitted strategy wording. Preserve contributor wording and provenance according to the user-strategy rules in `docs/content-evidence-review.md`. Do not retrofit academic citations onto user submissions to make them appear system-authored.

## Audit behavior

During every Need audit:

- ask whether the strategy would be professionally defensible in a high-quality psychological practice;
- verify the action and its claimed function against the best available research and reputable clinical guidance;
- distinguish direct evidence from established practice and clinically grounded translation;
- record important limitations or inferential steps internally;
- prefer a smaller defensible deck to filler, while not rejecting established clinical strategies merely because their exact card wording lacks an RCT;
- use **`Supporting source ↗`** for every approved system strategy;
- verify every supporting URL against the Citation URL invariant before approval;
- reassess grandfathered system strategies when a Need audit is reopened.

Historical approval does not make weak evidence stronger. This rule also does not authorize silent production edits: research-facing production changes still require the complete-package approval workflow in `docs/content-evidence-review.md`.
