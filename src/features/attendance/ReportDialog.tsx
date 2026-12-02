import { useMemo, useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buildReport, whatsappLink, type ReportPerson } from "@/domain/report";
import type { PolicySettings } from "@/domain/attendance";

interface ReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  people: readonly ReportPerson[];
  policy: PolicySettings;
  title: string;
  date: string;
  notes: string | null;
  defaultShowTotals: boolean;
}

export function ReportDialog({
  open,
  onOpenChange,
  people,
  policy,
  title,
  date,
  notes,
  defaultShowTotals,
}: ReportDialogProps) {
  const [showTotals, setShowTotals] = useState(defaultShowTotals);
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  const text = useMemo(
    () => buildReport(people, policy, { title, date, notes, showTotals }),
    [people, policy, title, date, notes, showTotals],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ message: "ההעתקה נחסמה בדפדפן. אפשר לסמן ולהעתיק ידנית.", tone: "danger" });
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="דוח הגעה"
      description="להעתקה או לשליחה בוואטסאפ"
      footer={
        <>
          <Button variant="secondary" onClick={() => void handleCopy()}>
            {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
            {copied ? "הועתק" : "העתקה"}
          </Button>
          <a
            href={whatsappLink(text)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover"
          >
            <MessageCircle size={16} aria-hidden />
            שליחה בוואטסאפ
          </a>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={showTotals}
            onChange={(event) => setShowTotals(event.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          הצגת שורת סיכום &quot;מגיעים: X מתוך Y&quot;
        </label>

        <textarea
          readOnly
          value={text}
          rows={14}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full resize-y rounded-field border border-separator-strong bg-surface-2 px-3.5 py-3 font-mono text-xs leading-relaxed"
        />
      </div>
    </Modal>
  );
}
