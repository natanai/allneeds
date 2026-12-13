import { Field, WritingField, Surface, FieldCaption } from '../../ui';
import { useLayoutEffect, useRef, type FormEventHandler } from 'react';

import { NeedCatalogPicker } from '../../components/forms/NeedCatalogPicker';
import { SaveControl } from '../../components/forms/SaveControl';
import { StrategyCardTitle } from '../../components/materials/StrategyCard';
import type { NeedStrategyDraft } from '../../persistence/workflowDrafts';
import { StrategySharingFields } from './StrategySharingFields';
import type { InventoryVisibility } from './inventoryRepository';
import cardStyles from '../../ui/StrategyDeck.module.css';
import styles from './StrategyForm.module.css';

type StrategyFormProps = {
  id: string;
  needsLabelId: string;
  titleInputId?: string;
  fit?: boolean;
  draft: NeedStrategyDraft;
  signedIn: boolean;
  initialVisibility?: InventoryVisibility;
  onVisibilityChange?: (visibility: InventoryVisibility) => void;
  onDraftChange: (draft: NeedStrategyDraft) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export function StrategyForm({
  id, needsLabelId, titleInputId, fit = false, draft, signedIn, initialVisibility = 'private', onVisibilityChange, onDraftChange, onSubmit,
}: StrategyFormProps) {
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const update = <Key extends keyof NeedStrategyDraft>(key: Key, value: NeedStrategyDraft[Key]) => {
    onDraftChange({ ...draft, [key]: value });
  };

  // The paper grows with the description, including after a draft is restored.
  useLayoutEffect(() => {
    const input = descriptionRef.current;
    if (!input) return;
    const size = () => {
      if (!input.clientWidth) return;
      // Measure intrinsic text height rather than the stretched card body.
      input.style.flex = 'none';
      input.style.height = '0px';
      input.style.minHeight = '0px';
      const height = input.scrollHeight + input.offsetHeight - input.clientHeight;
      input.style.removeProperty('height');
      input.style.removeProperty('flex');
      input.style.minHeight = `${Math.max(128, height)}px`;
    };
    size();
    let previousWidth = input.clientWidth;
    const observer = new ResizeObserver(() => {
      if (input.clientWidth !== previousWidth) { previousWidth = input.clientWidth; size(); }
    });
    observer.observe(input);
    return () => observer.disconnect();
  }, [draft.description]);

  return (
    <Surface as="form" id={id} className={`${cardStyles.strategyCard} ${styles.form}`} material="cardstock" data-fit={fit || undefined} onSubmit={onSubmit}>
      <StrategyCardTitle as="span">
        <Field material="writing" id={titleInputId} name="title" type="text" aria-label="Strategy name" placeholder="Strategy name" value={draft.title} onChange={(event) => update('title', event.target.value)} required />
      </StrategyCardTitle>
      <div className={`${cardStyles.cardBody} ${styles.writingBody}`}>
        <WritingField ref={descriptionRef} name="description" aria-label="How do you put it into practice?" placeholder="How do you put it into practice?" rows={4} value={draft.description} onChange={(event) => update('description', event.target.value)} required />
      </div>
      <div className={`${cardStyles.cardActions} ${styles.attribution}`} aria-label="Optional strategy contributor">
        <Field material="writing" name="name" type="text" aria-label="First name (optional)" placeholder="First name" value={draft.firstName} onChange={(event) => update('firstName', event.target.value)} />
        <span aria-hidden="true">•</span>
        <Field material="writing" name="location" type="text" aria-label="Location (optional)" placeholder="Location" value={draft.location} onChange={(event) => update('location', event.target.value)} />
      </div>
      <div className={styles.filingRow}>
        <div className={styles.needsFormField}>
          <FieldCaption id={needsLabelId}>Needs</FieldCaption>
          <NeedCatalogPicker labelId={needsLabelId} selectedNeeds={draft.selectedNeeds} onChange={(value) => update('selectedNeeds', value)} />
        </div>
        <StrategySharingFields signedIn={signedIn} initialVisibility={initialVisibility} {...(onVisibilityChange ? { onVisibilityChange } : {})} />
        <div className={`${cardStyles.cardActions} ${styles.formActions}`}>
          <SaveControl compact type="submit" name="save-target" value="bag" />
        </div>
      </div>
    </Surface>
  );
}
