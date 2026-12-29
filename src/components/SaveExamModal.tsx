'use client';
import { useEffect, useState } from 'react';

const LEVEL_OPTIONS = [
  'أولى متوسط',
  'ثانية متوسط',
  'ثالثة متوسط',
  'رابعة متوسط',
] as const;

const OTHER_VAL = '__other__';

/** Current academic year in normal Algerian format, e.g. "2026/2027". */
export function currentSchoolYear(): string {
  const now = new Date();
  const y = now.getFullYear();
  return now.getMonth() >= 8 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}

type Props = {
  open: boolean;
  asCopy: boolean;
  defaultName: string;
  defaultYear: string;
  defaultLevel: string;
  hasExercises: boolean;
  busy?: boolean;
  onCancel: () => void;
  onSave: (meta: { name: string; year: string; level: string; asCopy: boolean }) => void;
};

export function SaveExamModal({
  open,
  asCopy,
  defaultName,
  defaultYear,
  defaultLevel,
  hasExercises,
  busy = false,
  onCancel,
  onSave,
}: Props) {
  const [name, setName] = useState(defaultName);
  const [year, setYear] = useState(defaultYear || currentSchoolYear());
  const [levelChoice, setLevelChoice] = useState<string>(LEVEL_OPTIONS[0]);
  const [customLevel, setCustomLevel] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(defaultName);
    setYear(defaultYear.trim() || currentSchoolYear());
    const trimmed = defaultLevel.trim();
    if (!trimmed) {
      setLevelChoice(LEVEL_OPTIONS[0]);
      setCustomLevel('');
    } else if ((LEVEL_OPTIONS as readonly string[]).includes(trimmed)) {
      setLevelChoice(trimmed);
      setCustomLevel('');
    } else {
      setLevelChoice(OTHER_VAL);
      setCustomLevel(trimmed);
    }
  }, [open, defaultName, defaultYear, defaultLevel]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const finalLevel = (levelChoice === OTHER_VAL ? customLevel : levelChoice).trim();
  const canSave = hasExercises && !!name.trim() && !busy;

  return (
    <div
      className="c-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-modal-title"
      onClick={() => { if (!busy) onCancel(); }}
    >
      <form
        className="c-dialog save-dialog"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!canSave) return;
          onSave({
            name: name.trim(),
            year: year.trim() || currentSchoolYear(),
            level: finalLevel,
            asCopy,
          });
        }}
      >
        <h3 id="save-modal-title">{asCopy ? 'حفظ كنسخة جديدة' : 'حفظ الاختبار'}</h3>

        <label>
          اسم الاختبار
          <input
            autoFocus
            type="text"
            value={name}
            placeholder="مثال: الفرض المحروس الأول"
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <label>
          السنة الدراسية
          <input
            type="text"
            dir="ltr"
            value={year}
            placeholder="2026/2027"
            onChange={(e) => setYear(e.target.value)}
          />
        </label>

        <label>
          المستوى
          <select value={levelChoice} onChange={(e) => setLevelChoice(e.target.value)}>
            {LEVEL_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>{lvl}</option>
            ))}
            <option value={OTHER_VAL}>+ مستوى آخر…</option>
          </select>
        </label>

        {levelChoice === OTHER_VAL && (
          <label>
            اكتب المستوى
            <input
              type="text"
              value={customLevel}
              placeholder="مثال: الأولى ثانوي"
              onChange={(e) => setCustomLevel(e.target.value)}
            />
          </label>
        )}

        {!hasExercises && (
          <p className="err" style={{ margin: 0, fontSize: 13 }}>
            لا يمكن الحفظ: يجب إضافة تمرين واحد على الأقل.
          </p>
        )}

        <div className="c-actions">
          <button type="button" onClick={onCancel} disabled={busy}>إلغاء</button>
          <button type="submit" className="primary" disabled={!canSave}>
            {busy ? 'جارٍ الحفظ…' : asCopy ? 'حفظ كنسخة' : 'حفظ'}
          </button>
        </div>
      </form>
    </div>
  );
}
