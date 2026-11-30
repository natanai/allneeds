import { Field, WritingField, Surface, FieldCaption } from '../../ui';
import type { FormEventHandler } from 'react';

import { NeedCatalogPicker } from '../../components/forms/NeedCatalogPicker';
import { SaveControl } from '../../components/forms/SaveControl';
import type { NeedStrategyDraft } from '../../persistence/workflowDrafts';
import { StrategySharingFields } from './StrategySharingFields';
import styles from './StrategyForm.module.css';

type StrategyFormProps = {
  id: string;
  needsLabelId: string;
  titleInputId?: string;
  draft: NeedStrategyDraft;
  signedIn: boolean;
  onDraftChange: (draft: NeedStrategyDraft) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export function StrategyForm({
  id,
  needsLabelId,
  titleInputId,
  draft,
  signedIn,
  onDraftChange,
  onSubmit,
}: StrategyFormProps) {
  const update = <Key extends keyof NeedStrategyDraft>(key: Key, value: NeedStrategyDraft[Key]) => {
    onDraftChange({ ...draft, [key]: value });
  };

  return (
    <Surface as="form" id={id} className={styles.form} material="cardstock" onSubmit={onSubmit}>
      <label className={styles.formField}>
        <FieldCaption>Strategy name</FieldCaption>
        <Field material="writing" id={titleInputId} name="title" type="text" value={draft.title} onChange={(event) => update('title', event.target.value)} required />
      </label>
      <label className={styles.formField}>
        <FieldCaption>How do you put it into practice?</FieldCaption>
        <WritingField name="description" rows={4} value={draft.description} onChange={(event) => update('description', event.target.value)} required />
      </label>
      <div className={`${styles.formField} ${styles.needsFormField}`}>
        <FieldCaption id={needsLabelId}>Needs</FieldCaption>
        <span className={styles.inputCard}>
          <NeedCatalogPicker labelId={needsLabelId} selectedNeeds={draft.selectedNeeds} onChange={(value) => update('selectedNeeds', value)} />
        </span>
      </div>
      <div className={styles.formRow}>
        <label className={styles.formField}>
          <FieldCaption>First name (optional)</FieldCaption>
          <Field material="writing" name="name" type="text" value={draft.firstName} onChange={(event) => update('firstName', event.target.value)} />
        </label>
        <label className={styles.formField}>
          <FieldCaption>Location (optional)</FieldCaption>
          <Field material="writing" name="location" type="text" value={draft.location} onChange={(event) => update('location', event.target.value)} />
        </label>
      </div>
      <StrategySharingFields signedIn={signedIn} />
      <div className={`${styles.formActions} ${signedIn ? styles.twoActions : ''}`}>
        <SaveControl type="submit" name="save-target" value="device" target="device" />
        <SaveControl type="submit" name="save-target" value="profile" target="profile" disabled={!signedIn} />
      </div>
    </Surface>
  );
}
