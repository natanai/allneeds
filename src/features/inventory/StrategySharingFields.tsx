import { useEffect, useId, useRef, useState } from 'react';
import { Action, ActionAnchor, SelectField, DisclosureTrigger, Disclosure, HiddenField, VisibilityMark, DisclosurePanel, Surface, CommandCopy, PrintedNote } from '../../ui';

import type { InventoryVisibility } from './inventoryRepository';
import { readInventory } from './inventoryRepository';
import {
  downloadStrategyForNat,
  personalStrategiesEmailHref,
} from './personalStrategiesExport';
import styles from './StrategySharingFields.module.css';

type StrategySharingFieldsProps = {
  signedIn: boolean;
  initialVisibility?: InventoryVisibility;
  showUtilityActions?: boolean;
  onVisibilityChange?: ((visibility: InventoryVisibility) => void) | undefined;
};

export function StrategySharingFields({
  signedIn,
  initialVisibility = 'private',
  showUtilityActions = true,
  onVisibilityChange,
}: StrategySharingFieldsProps) {
  const [visibility, setVisibility] = useState<InventoryVisibility>(initialVisibility);
  const [emailReady, setEmailReady] = useState(false);
  const sharingNoteId = useId();
  const formAnchorRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVisibility(initialVisibility);
  }, [initialVisibility]);

  useEffect(() => {
    const form = formAnchorRef.current?.form;
    if (!form) return undefined;

    const handleFormData = () => {
      // `formdata` fires after this submission has captured the selected audience.
      queueMicrotask(() => setVisibility('private'));
    };

    form.addEventListener('formdata', handleFormData);
    return () => form.removeEventListener('formdata', handleFormData);
  }, []);

  const updateVisibility = (nextVisibility: InventoryVisibility) => {
    setEmailReady(false);
    setVisibility(nextVisibility);
    onVisibilityChange?.(nextVisibility);
  };

  const shareCurrentStrategyWithNat = () => {
    const form = formAnchorRef.current?.form;
    const saveButton = form?.querySelector<HTMLButtonElement>('button[name="save-target"][value="bag"]');
    if (!form || !saveButton) return;

    setEmailReady(false);
    const existingIds = new Set(readInventory().map((strategy) => strategy.id));

    // Use the composer's real save path so required fields, duplicate handling,
    // persistence, and the selected audience state all remain canonical.
    saveButton.click();

    const savedStrategy = readInventory().find((strategy) => strategy.personal && !existingIds.has(strategy.id));
    if (!savedStrategy) return;

    const result = downloadStrategyForNat(savedStrategy);
    if (result.downloaded) setEmailReady(true);
  };

  const localStatus = visibility === 'public' ? 'Public export enabled' : 'Private';

  const audience = (
    <SelectField
      value={visibility}
      aria-label={signedIn ? 'Bluesky sharing audience' : 'Strategy sharing audience'}
      aria-describedby={signedIn && showUtilityActions ? sharingNoteId : undefined}
      onChange={(event) => updateVisibility(event.target.value as InventoryVisibility)}
    >
      <option value="private">Private</option>
      {signedIn ? <option value="followers">Followers</option> : null}
      {!signedIn && visibility === 'followers' ? (
        <option value="followers" disabled>Followers (sign in to change)</option>
      ) : null}
      <option value="public">Public</option>
    </SelectField>
  );

  return (
    <>
      <HiddenField ref={formAnchorRef} name="strategy-visibility" value={visibility} />
      <HiddenField name="share-with-nat" value="yes" disabled={visibility !== 'public'} />

      {showUtilityActions ? (
        <Surface material="printedSection" className={styles.utilityRow}>
          {signedIn ? audience : <PrintedNote as="span" size="caption" className={styles.localStatus}>{localStatus}</PrintedNote>}
          <Disclosure className={styles.actionMenu}>
            <DisclosureTrigger variant="icon" aria-label="More strategy actions" title="More strategy actions">
              <span aria-hidden="true">•••</span>
            </DisclosureTrigger>
            <DisclosurePanel className={styles.actionMenuPanel}>
              {signedIn ? (
                <PrintedNote id={sharingNoteId} size="caption">Your Bluesky audience applies after your profile syncs.</PrintedNote>
              ) : (
                <label className={styles.exportVisibility}>
                  <CommandCopy title="Export visibility" description="Advanced sharing setting" />
                  <SelectField
                    value={visibility === 'public' ? 'public' : 'private'}
                    aria-label="Strategy export visibility"
                    onChange={(event) => updateVisibility(event.target.value as InventoryVisibility)}
                  >
                    <option value="private">Private</option>
                    <option value="public">Public</option>
                  </SelectField>
                </label>
              )}
              <Action material="command" onClick={shareCurrentStrategyWithNat}>Share this strategy with Nat…</Action>
              {emailReady ? <ActionAnchor material="command" href={personalStrategiesEmailHref()}>Start email to Nat</ActionAnchor> : null}
            </DisclosurePanel>
          </Disclosure>
        </Surface>
      ) : (
        <label className={styles.profileSharing}>
          <VisibilityMark visibility={visibility} />
          <CommandCopy title={signedIn ? 'Bluesky sharing' : 'Sharing audience'} description={signedIn ? 'Audience after profile sync' : 'Export visibility'} />
          {audience}
        </label>
      )}
    </>
  );
}
