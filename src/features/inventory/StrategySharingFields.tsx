import { useEffect, useRef, useState } from 'react';
import { Action, ActionAnchor, SelectField, DisclosureTrigger, Disclosure, HiddenField, VisibilityMark, DisclosurePanel } from '../../ui';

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
  onVisibilityChange?: (visibility: InventoryVisibility) => void;
};

export function StrategySharingFields({
  signedIn,
  initialVisibility = 'private',
  showUtilityActions = true,
  onVisibilityChange,
}: StrategySharingFieldsProps) {
  const [visibility, setVisibility] = useState<InventoryVisibility>(initialVisibility);
  const [emailReady, setEmailReady] = useState(false);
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
    const saveButton = form?.querySelector<HTMLButtonElement>('button[name="save-target"][value="device"]');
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

  const localStatus = signedIn
    ? 'Also stored on this device'
    : visibility === 'public'
      ? 'Public export enabled'
      : 'Private on this device';

  return (
    <div className={styles.sharingArea}>
      <HiddenField ref={formAnchorRef} name="strategy-visibility" value={visibility} />
      <HiddenField name="share-with-nat" value="yes" disabled={visibility !== 'public'} />

      {signedIn || !showUtilityActions ? (
        <label className={styles.profileSharing}>
          <VisibilityMark visibility={visibility} />
          <span className={styles.sharingCopy}>
            <strong>{signedIn ? 'Bluesky sharing' : 'Sharing audience'}</strong>
            <small>{signedIn ? 'Audience after profile sync' : 'Export visibility'}</small>
          </span>
          <SelectField
            value={visibility}
            aria-label={signedIn ? 'Bluesky sharing audience' : 'Strategy sharing audience'}
            onChange={(event) => updateVisibility(event.target.value as InventoryVisibility)}
          >
            <option value="private">Private</option>
            {signedIn ? <option value="followers">Followers</option> : null}
            {!signedIn && visibility === 'followers' ? (
              <option value="followers" disabled>Followers (sign in to change)</option>
            ) : null}
            <option value="public">Public</option>
          </SelectField>
        </label>
      ) : null}

      {showUtilityActions ? <div className={styles.utilityRow}>
        <span className={styles.localStatus}>{localStatus}</span>
        <Disclosure className={styles.actionMenu}>
          <DisclosureTrigger variant="icon" aria-label="More strategy actions" title="More strategy actions">
            <span aria-hidden="true">•••</span>
          </DisclosureTrigger>
          <DisclosurePanel className={styles.actionMenuPanel}>
            {!signedIn ? (
              <label className={styles.exportVisibility}>
                <span>
                  <strong>Export visibility</strong>
                  <small>Advanced sharing setting</small>
                </span>
                <SelectField
                  value={visibility === 'public' ? 'public' : 'private'}
                  aria-label="Strategy export visibility"
                  onChange={(event) => updateVisibility(event.target.value as InventoryVisibility)}
                >
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </SelectField>
              </label>
            ) : null}
            <Action material="command" onClick={shareCurrentStrategyWithNat}>Share this strategy with Nat…</Action>
            {emailReady ? <ActionAnchor material="command" href={personalStrategiesEmailHref()}>Start email to Nat</ActionAnchor> : null}
          </DisclosurePanel>
        </Disclosure>
      </div> : null}
    </div>
  );
}
