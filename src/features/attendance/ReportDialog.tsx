import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, MessageCircle } from "lucide-react";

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
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(people.map((p) => p.id)));
  const toast = useToast();

  // Reset selection when dialog opens
  useEffect(() => {
    if (open) {
      setSelectedIds(new Set(people.map((p) => p.id)));
      setFilterOpen(false);
    }
  }, [open, people]);

  const filteredPeople = useMemo(
    () => people.filter((p) => selectedIds.has(p.id)),
    [people, selectedIds],
  );

  const text = useMemo(
    () => buildReport(filteredPeople, policy, { title, date, notes, showTotals }),
    [filteredPeople, policy, title, date, notes, showTotals],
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

  const togglePerson = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = selectedIds.size === people.length;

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

        {/* Person filter */}
        <div className="rounded-field border border-separator">
          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium hover:bg-surface-2 transition-colors"
          >
            <span>
              בחר אנשים לדוח
              {!allSelected && (
                <span className="mr-1.5 text-xs font-normal text-content-3">
                  ({selectedIds.size} מתוך {people.length})
                </span>
              )}
            </span>
            {filterOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {filterOpen && (
            <div className="border-t border-separator px-3 pb-2 pt-1">
              <div className="mb-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set(people.map((p) => p.id)))}
                  className="text-xs text-accent hover:underline"
                >
                  כולם
                </button>
                <span className="text-xs text-content-3">·</span>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="text-xs text-content-3 hover:underline"
                >
                  ניקוי
                </button>
              </div>
              <ul className="max-h-40 overflow-y-auto">
                {people.map((person) => (
                  <li key={person.id}>
                    <label className="flex cursor-pointer items-center gap-2 py-1 text-sm hover:bg-surface-2 rounded px-1">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(person.id)}
                        onChange={() => togglePerson(person.id)}
                        className="size-4 accent-[var(--accent)]"
                      />
                      {person.name}
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <textarea
          readOnly
          value={text}
          rows={12}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full resize-y rounded-field border border-separator-strong bg-surface-2 px-3.5 py-3 text-sm leading-relaxed"
        />
      </div>
    </Modal>
  );
}
