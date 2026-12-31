import { useMemo, useState } from 'react';
import type { UlistEntry, UlistLabel } from '../../api/types';
import { diffEntry, toDraft, type EntryDraft } from '../../list/diff';
import { useList } from '../../list/useList';
import { useSession } from '../../session/SessionProvider';
import { Dialog } from '../../ui/Dialog';
import styles from './EditEntryDialog.module.css';

export interface EditEntryDialogProps {
  vn: { id: string; title: string };
  entry: UlistEntry | null;
  open: boolean;
  onClose: () => void;
}

const BUILTIN_LABELS: UlistLabel[] = [
  { id: 1, private: false, label: 'Playing' },
  { id: 2, private: false, label: 'Finished' },
  { id: 3, private: false, label: 'Stalled' },
  { id: 4, private: false, label: 'Dropped' },
  { id: 5, private: false, label: 'Wishlist' },
  { id: 6, private: false, label: 'Blacklist' },
];

const BUILTIN_IDS = new Set(BUILTIN_LABELS.map((l) => l.id));
/** Playing, Finished, Stalled and Dropped replace each other, as they do on vndb.org. */
const STATUS_IDS = new Set([1, 2, 3, 4]);
const VOTES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function labelOptions(apiLabels: UlistLabel[]): UlistLabel[] {
  const byId = new Map(apiLabels.map((l) => [l.id, l]));
  const builtins = BUILTIN_LABELS.map((b) => byId.get(b.id) ?? b);
  const customs = apiLabels
    .filter((l) => l.id !== 0 && l.id !== 7 && !BUILTIN_IDS.has(l.id))
    .sort((a, b) => a.id - b.id);
  return [...builtins, ...customs];
}

function today(): string {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

function DateField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string | null;
  disabled: boolean;
  onChange: (value: string | null) => void;
}) {
  return (
    <div className={styles.dateField}>
      <small>{label}</small>
      <div className={styles.dateRow}>
        <input
          type="date"
          aria-label={label}
          value={value ?? ''}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value || null)}
        />
        {!value && !disabled && (
          <button
            type="button"
            className={styles.today}
            aria-label={`${label} today`}
            onClick={() => onChange(today())}
          >
            Today
          </button>
        )}
      </div>
    </div>
  );
}

function EditEntryDialogInner({ vn, entry, onClose }: EditEntryDialogProps) {
  const session = useSession();
  const list = useList();
  const canWrite = session.canWrite;

  const initial = useMemo(() => toDraft(entry), [entry]);
  const [draft, setDraft] = useState<EntryDraft>(initial);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const diff = diffEntry(initial, draft);
  const options = useMemo(() => labelOptions(list.labels ?? []), [list.labels]);

  function toggleLabel(id: number) {
    setDraft((d) => ({
      ...d,
      labels: d.labels.includes(id)
        ? d.labels.filter((x) => x !== id)
        : [...d.labels.filter((x) => !(STATUS_IDS.has(id) && STATUS_IDS.has(x))), id],
    }));
  }

  async function handleSave() {
    if (!diff || !canWrite || saving) return;
    setSaving(true);
    try {
      await list.save(vn.id, initial, draft);
      onClose();
    } catch {
      // useList already surfaced the error via toast and rolled back.
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (!canWrite || removing) return;
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    setRemoving(true);
    try {
      await list.remove(vn.id);
      onClose();
    } catch {
      // useList already surfaced the error via toast and rolled back.
    } finally {
      setRemoving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      nameplate={entry ? 'Save slot' : 'New save slot'}
      title={vn.title}
      footer={
        <div className={styles.foot}>
          {entry && (
            <button
              type="button"
              className={styles.remove}
              disabled={!canWrite || removing}
              onClick={() => void handleRemove()}
            >
              {confirmRemove ? 'Confirm: really remove from list?' : 'Remove from list…'}
            </button>
          )}
          {confirmRemove && (
            <button
              type="button"
              className={styles.keep}
              onClick={() => setConfirmRemove(false)}
            >
              Keep it
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn main"
            disabled={!canWrite || !diff || saving}
            onClick={() => void handleSave()}
          >
            {saving ? 'Saving…' : 'Save ✓'}
          </button>
        </div>
      }
    >
      <p className={styles.sub}>
        {entry
          ? 'Changes save to your VNDB list immediately.'
          : 'Adds this visual novel to your VNDB list.'}
      </p>
      {!canWrite && (
        <p className={styles.readonly} role="note">
          Your token can read but not edit your list
        </p>
      )}

      <div className={styles.group}>
        <h6 className={styles.groupTitle}>Labels</h6>
        <div className="toggles">
          {options.map((label) => {
            const on = draft.labels.includes(label.id);
            return (
              <button
                key={label.id}
                type="button"
                className={`tg ${on ? 'on' : ''}`}
                aria-pressed={on}
                disabled={!canWrite}
                onClick={() => toggleLabel(label.id)}
              >
                {label.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.group}>
        <h6 className={styles.groupTitle}>
          Your vote
          {draft.vote != null && !Number.isInteger(draft.vote) && `: ${draft.vote}`}
        </h6>
        <div className={styles.votes} role="group" aria-label="Your vote">
          {VOTES.map((n) => {
            const on = draft.vote === n;
            return (
              <button
                key={n}
                type="button"
                className={`${styles.voteBtn} ${on ? styles.voteOn : ''}`}
                aria-pressed={on}
                disabled={!canWrite}
                onClick={() => setDraft((d) => ({ ...d, vote: n }))}
              >
                {n}
              </button>
            );
          })}
          <button
            type="button"
            className={`${styles.voteBtn} ${styles.clearBtn}`}
            disabled={!canWrite}
            onClick={() => setDraft((d) => ({ ...d, vote: null }))}
          >
            clear
          </button>
        </div>
      </div>

      <div className={styles.group}>
        <h6 className={styles.groupTitle}>Dates</h6>
        <div className={styles.dates}>
          <DateField
            label="Started"
            value={draft.started}
            disabled={!canWrite}
            onChange={(started) => setDraft((d) => ({ ...d, started }))}
          />
          <DateField
            label="Finished"
            value={draft.finished}
            disabled={!canWrite}
            onChange={(finished) => setDraft((d) => ({ ...d, finished }))}
          />
        </div>
      </div>

      <div className={styles.group}>
        <h6 className={styles.groupTitle}>Notes</h6>
        <textarea
          className={styles.notes}
          aria-label="Notes"
          placeholder="Private notes about this one…"
          value={draft.notes}
          disabled={!canWrite}
          onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
        />
      </div>
    </Dialog>
  );
}

export function EditEntryDialog(props: EditEntryDialogProps) {
  if (!props.open) return null;
  return <EditEntryDialogInner {...props} />;
}
