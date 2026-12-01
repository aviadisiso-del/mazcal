import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Users, Calendar, FileWarning, ChevronDown, ChevronUp } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Page } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { LABEL_COLORS, isExcelLabel, type ExcelLabel } from "@/domain/attendance";
import { findSimilarNames, type ParsedSheet } from "@/domain/excel-import";
import { useImportActions, type ImportResult } from "@/lib/data/import";
import { usePeople, useGroups } from "@/lib/data/queries";

interface ImportPreviewProps {
  sheets: ParsedSheet[];
  filename: string;
  onCancel: () => void;
  onDone: (result: ImportResult) => void;
}

export function ImportPreview({ sheets, filename, onCancel, onDone }: ImportPreviewProps) {
  const [importing, setImporting] = useState(false);
  const [nameMapping, setNameMapping] = useState<Map<string, string>>(() => new Map());
  const [meetingSkips, setMeetingSkips] = useState<Set<string>>(() => new Set());
  // "merge" = treat as same person; "separate" = keep as different people
  const [decisions, setDecisions] = useState<Map<string, "merge" | "separate">>(() => {
    try {
      const stored = localStorage.getItem("mazcal:name-decisions");
      if (stored) return new Map(JSON.parse(stored) as [string, "merge" | "separate"][]);
    } catch {}
    return new Map();
  });
  const [expandedSheet, setExpandedSheet] = useState<string | null>(sheets[0]?.sheetName ?? null);
  const toast = useToast();
  const actions = useImportActions();

  const people = usePeople();
  const groups = useGroups();

  const existingNames = useMemo(() => people?.map((p) => p.name) ?? [], [people]);
  void groups; // used at import time via dedup logic

  const similarNames = useMemo(
    () => findSimilarNames(sheets, existingNames),
    [sheets, existingNames],
  );

  // Whenever decisions change, persist them and rebuild nameMapping
  useEffect(() => {
    try {
      localStorage.setItem("mazcal:name-decisions", JSON.stringify([...decisions]));
    } catch {}
    const next = new Map<string, string>();
    for (const pair of similarNames) {
      const key = [pair.name1, pair.name2].sort().join("|");
      if (decisions.get(key) !== "merge") continue;
      if (pair.source === "existing") {
        // name1 is the existing person, name2 is from the import file
        next.set(pair.name2, pair.name1);
      } else {
        // both from import — map name2 to name1 (first alphabetically after sort)
        const [canonical, alias] = [pair.name1, pair.name2].sort();
        next.set(alias!, canonical!);
      }
    }
    setNameMapping(next);
  }, [decisions, similarNames]);

  const allUnrecognized = useMemo(() => {
    const all: Array<{ value: string; person: string; meeting: string; sheet: string }> = [];
    for (const sheet of sheets) {
      for (const u of sheet.unrecognizedValues) {
        all.push({ ...u, sheet: sheet.sheetName });
      }
    }
    return all;
  }, [sheets]);

  const totalPeople = useMemo(() => {
    const names = new Set<string>();
    for (const s of sheets) for (const p of s.people) names.add(p.normalizedName);
    return names.size;
  }, [sheets]);

  const totalMeetings = useMemo(() => {
    let count = 0;
    for (const s of sheets) {
      for (const m of s.meetings) {
        const key = `${s.sheetName}::${m.name}`;
        if (!meetingSkips.has(key)) count++;
      }
    }
    return count;
  }, [sheets, meetingSkips]);

  const toggleMeetingSkip = (sheetName: string, meetingName: string) => {
    const key = `${sheetName}::${meetingName}`;
    setMeetingSkips((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      const result = await actions.runImport(sheets, filename, nameMapping, meetingSkips);
      toast({ message: `יובאו ${result.stats.meetings} ישיבות ו-${result.stats.attendance} רשומות`, tone: "success" });
      onDone(result);
    } catch (err) {
      toast({ message: `שגיאה: ${(err as Error).message}`, tone: "danger" });
    } finally {
      setImporting(false);
    }
  };

  return (
    <Page
      title="תצוגה מקדימה"
      description={`${filename} — ${sheets.length} קבוצות, ${totalMeetings} ישיבות, ${totalPeople} אנשים`}
      actions={
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={importing}>
            ביטול
          </Button>
          <Button onClick={() => void handleImport()} disabled={importing}>
            {importing ? "מייבא…" : "אשר ייבוא"}
          </Button>
        </div>
      }
    >
      {/* Warnings */}
      {allUnrecognized.length > 0 && (
        <WarningSection
          icon={FileWarning}
          title={`${allUnrecognized.length} ערכים לא מוכרים`}
          description="ערכים שלא תואמים אף אחת מ-11 התוויות. הם יישמרו כתווית מקורית בלבד."
        >
          <ul className="text-sm space-y-1">
            {allUnrecognized.slice(0, 20).map((u, i) => (
              <li key={i} className="text-content-2">
                <bdi>{u.person}</bdi> · {u.meeting} · <span className="font-mono text-danger">&quot;{u.value}&quot;</span>
              </li>
            ))}
            {allUnrecognized.length > 20 && (
              <li className="text-content-3">ועוד {allUnrecognized.length - 20}…</li>
            )}
          </ul>
        </WarningSection>
      )}

      {similarNames.length > 0 && (
        <WarningSection
          icon={ArrowLeftRight}
          title={`${similarNames.length} שמות דומים`}
          description="האם מדובר באותו אדם?"
          defaultOpen
        >
          <ul className="space-y-3">
            {similarNames.map((pair) => {
              const key = [pair.name1, pair.name2].sort().join("|");
              const decision = decisions.get(key);
              return (
                <li key={key} className="text-sm">
                  <div className="flex flex-wrap items-center gap-1 mb-1.5">
                    {pair.source === "existing" ? (
                      <>
                        <bdi className="font-medium">{pair.name2}</bdi>
                        <span className="text-content-3 text-xs">(מהקובץ)</span>
                        <span className="text-content-3">↔</span>
                        <bdi className="font-medium">{pair.name1}</bdi>
                        <span className="text-accent text-xs">(קיים במערכת)</span>
                      </>
                    ) : (
                      <>
                        <bdi className="font-medium">{pair.name1}</bdi>
                        <span className="text-content-3">↔</span>
                        <bdi className="font-medium">{pair.name2}</bdi>
                      </>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDecisions((prev) => { const n = new Map(prev); n.set(key, "merge"); return n; })}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        decision === "merge"
                          ? "bg-accent text-white"
                          : "bg-surface-2 text-content-2 hover:bg-accent-soft hover:text-accent"
                      }`}
                    >
                      אותו אדם
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisions((prev) => { const n = new Map(prev); n.set(key, "separate"); return n; })}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        decision === "separate"
                          ? "bg-surface-3 text-content"
                          : "bg-surface-2 text-content-2 hover:bg-surface-3 hover:text-content"
                      }`}
                    >
                      אנשים שונים
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </WarningSection>
      )}

      {/* Sheet details */}
      <div className="space-y-3">
        {sheets.map((sheet) => (
          <SheetPreview
            key={sheet.sheetName}
            sheet={sheet}
            expanded={expandedSheet === sheet.sheetName}
            onToggle={() =>
              setExpandedSheet((prev) =>
                prev === sheet.sheetName ? null : sheet.sheetName,
              )
            }
            meetingSkips={meetingSkips}
            onToggleMeeting={toggleMeetingSkip}
          />
        ))}
      </div>
    </Page>
  );
}

function WarningSection({
  icon: Icon,
  title,
  description,
  children,
  defaultOpen = false,
}: {
  icon: React.ComponentType<{ size: number; className?: string }>;
  title: string;
  description: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-card border border-warning/30 bg-warning/5 p-4">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 text-start"
      >
        <Icon size={18} className="shrink-0 text-warning" />
        <span className="flex-1">
          <span className="font-medium">{title}</span>
          <span className="ms-2 text-xs text-content-3">{description}</span>
        </span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

function SheetPreview({
  sheet,
  expanded,
  onToggle,
  meetingSkips,
  onToggleMeeting,
}: {
  sheet: ParsedSheet;
  expanded: boolean;
  onToggle: () => void;
  meetingSkips: Set<string>;
  onToggleMeeting: (sheet: string, meeting: string) => void;
}) {
  const activeMeetings = sheet.meetings.filter(
    (m) => !meetingSkips.has(`${sheet.sheetName}::${m.name}`),
  );

  return (
    <div className="rounded-card border border-separator bg-surface shadow-card overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-3 p-4 text-start hover:bg-surface-2 transition-colors"
      >
        <Users size={18} className="shrink-0 text-accent" />
        <span className="flex-1">
          <span className="font-bold">{sheet.sheetName}</span>
          <span className="ms-2 text-sm text-content-3">
            {activeMeetings.length} ישיבות · {sheet.people.length} אנשים
          </span>
        </span>
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {expanded && (
        <div className="border-t border-separator px-4 pb-4">
          {/* Meeting toggles */}
          <div className="mt-3">
            <h4 className="mb-2 text-sm font-medium text-content-2">ישיבות</h4>
            <div className="flex flex-wrap gap-2">
              {sheet.meetings.map((m) => {
                const key = `${sheet.sheetName}::${m.name}`;
                const skipped = meetingSkips.has(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onToggleMeeting(sheet.sheetName, m.name)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      skipped
                        ? "bg-surface-3 text-content-3 line-through"
                        : "bg-accent-soft text-accent"
                    }`}
                  >
                    <Calendar size={12} className="inline-block me-1 align-[-2px]" />
                    {m.name}
                    {m.date && <span className="ms-1 text-content-3 no-underline">({m.date})</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* People list */}
          <div className="mt-3">
            <h4 className="mb-2 text-sm font-medium text-content-2">
              אנשים ({sheet.people.length})
            </h4>
            <div className="max-h-48 overflow-y-auto text-sm">
              {sheet.people.map((p) => (
                <div key={p.name} className="flex items-center gap-2 py-0.5">
                  <bdi className="text-content">{p.name}</bdi>
                  {/* Show first few statuses as colored dots */}
                  <span className="flex gap-0.5">
                    {sheet.meetings.slice(0, 8).map((m) => {
                      const cell = p.attendance.get(m.columnIndex);
                      const raw = cell?.raw;
                      if (!raw || !isExcelLabel(raw)) return <StatusDot key={m.columnIndex} color="#d4d4d8" />;
                      const colors = LABEL_COLORS[raw as ExcelLabel];
                      return <StatusDot key={m.columnIndex} color={`#${colors.fill}`} />;
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusDot({ color }: { color: string }) {
  return (
    <span
      className="inline-block size-2 rounded-full"
      style={{ backgroundColor: color }}
    />
  );
}
