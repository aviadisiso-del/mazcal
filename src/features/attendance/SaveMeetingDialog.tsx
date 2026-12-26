import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { TextArea, TextInput } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";

interface SaveMeetingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultName: string;
  defaultDate: string;
  defaultNotes: string;
  comingCount: number;
  totalCount: number;
  onSave: (values: { name: string; date: string; notes: string }) => Promise<void>;
  onDateChange?: (date: string) => void;
  setAside?: boolean;
  incompleteCount?: number;
}

export function SaveMeetingDialog({
  open,
  onOpenChange,
  defaultName,
  defaultDate,
  defaultNotes,
  comingCount,
  totalCount,
  onSave,
  onDateChange,
  setAside = false,
  incompleteCount = 0,
}: SaveMeetingDialogProps) {
  const [name, setName] = useState(defaultName);
  const [date, setDate] = useState(defaultDate);
  const [notes, setNotes] = useState(defaultNotes);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(defaultName);
    setDate(defaultDate);
    setNotes(defaultNotes);
    setError(null);
    setSaving(false);
  }, [open, defaultName, defaultDate, defaultNotes]);

  const handleSave = async () => {
    if (!name.trim()) {
      setError("צריך שם לישיבה");
      return;
    }
    if (!date) {
      setError("צריך תאריך");
      return;
    }
    setSaving(true);
    try {
      await onSave({ name, date, notes });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={setAside ? "שמירה בצד" : "שמירת הישיבה"}
      description={
        setAside
          ? `${incompleteCount} חסרים יישארו פתוחים להשלמה בהיסטוריה. הרשימה תתאפס לשבוע הבא, ותקבל תזכורת כל יום עד שתשלים`
          : "התמונה הזאת תישמר בהיסטוריה, והרשימה תתאפס"
      }
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={saving}>
            ביטול
          </Button>
          <Button onClick={() => void handleSave()} disabled={saving}>
            {saving ? "שומר..." : "שמור"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <TextInput
          label="שם הישיבה"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          error={error}
          autoFocus
          autoComplete="off"
        />

        <TextInput
          label="תאריך"
          type="date"
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            onDateChange?.(event.target.value);
          }}
          ltr
        />

        <TextArea
          label="הערה לישיבה"
          hint="לא חובה"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />

        <p className="rounded-field bg-surface-2 px-3.5 py-3 text-sm text-content-2">
          נשמרים{" "}
          <span className="font-semibold text-content">
            {setAside ? totalCount - incompleteCount : totalCount}
          </span>{" "}
          סימונים, ומתוכם{" "}
          <span className="font-semibold text-content">{comingCount}</span> מגיעים/ות.
        </p>
      </div>
    </Modal>
  );
}
