import { useEffect, useState } from "react";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useHistoryActions } from "@/lib/data/history";
import type { MeetingRow } from "@/lib/supabase/database.types";

interface EditMeetingDialogProps {
  meeting: MeetingRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditMeetingDialog({ meeting, open, onOpenChange }: EditMeetingDialogProps) {
  const [name, setName] = useState(meeting.name);
  const [date, setDate] = useState(meeting.date);
  const [notes, setNotes] = useState(meeting.notes ?? "");
  const actions = useHistoryActions();
  const toast = useToast();

  useEffect(() => {
    if (open) {
      setName(meeting.name);
      setDate(meeting.date);
      setNotes(meeting.notes ?? "");
    }
  }, [open, meeting.name, meeting.date, meeting.notes]);

  const handleSave = async () => {
    if (!name.trim()) return;
    await actions.updateMeeting(meeting.id, {
      name: name.trim(),
      date,
      notes: notes.trim() || null,
    });
    toast({ message: "הישיבה עודכנה", tone: "success" });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="עריכת ישיבה"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            ביטול
          </Button>
          <Button onClick={() => void handleSave()} disabled={!name.trim()}>
            שמור
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">שם הישיבה</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">תאריך</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="ltr rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">הערה</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="לא חובה"
            className="rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
          />
        </label>
      </div>
    </Modal>
  );
}
