import { useCallback, useRef, useState } from "react";
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle, Undo2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Page, EmptyState } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";
import { parseExcelFile, findSimilarNames, findDuplicateMeetings, type ParsedSheet, type SimilarNamePair, type UnrecognizedValue } from "@/domain/excel-import";
import { EXCEL_LABELS, LABEL_COLORS, type ExcelLabel } from "@/domain/attendance";
import { useImportActions, useImportBatches, type ImportResult } from "@/lib/data/import";
import { usePeople, useGroups } from "@/lib/data/queries";
import { useMeetings } from "@/lib/data/history";
import { labelChipStyle } from "@/features/attendance/statusStyle";

import { ImportPreview } from "./ImportPreview";

type Stage = "pick" | "preview" | "done";

export function ImportPage() {
  const [stage, setStage] = useState<Stage>("pick");
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [filename, setFilename] = useState("");
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const confirm = useConfirm();
  const actions = useImportActions();
  const batches = useImportBatches();

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setParsing(true);
    try {
      const parsed = await parseExcelFile(file);
      if (parsed.length === 0) {
        setError("הקובץ לא מכיל גיליונות עם מבנה מוכר (שורה ראשונה: שם + כותרות ישיבות).");
        setParsing(false);
        return;
      }
      setSheets(parsed);
      setFilename(file.name);
      setStage("preview");
    } catch (err) {
      setError(`שגיאה בקריאת הקובץ: ${(err as Error).message}`);
    } finally {
      setParsing(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && (file.name.endsWith(".xlsx") || file.name.endsWith(".xls"))) {
      void handleFile(file);
    } else {
      setError("יש לגרור קובץ אקסל (.xlsx)");
    }
  }, [handleFile]);

  const handleImportDone = useCallback((res: ImportResult) => {
    setResult(res);
    setStage("done");
  }, []);

  const handleUndoBatch = useCallback(async (batchId: string) => {
    const ok = await confirm({
      title: "ביטול ייבוא",
      message: "כל הישיבות שיובאו בקבוצה הזו יימחקו. לא ניתן לבטל את הפעולה.",
      confirmLabel: "בטל ייבוא",
      danger: true,
    });
    if (!ok) return;
    await actions.undoImport(batchId);
    toast({ message: "הייבוא בוטל", tone: "success" });
  }, [confirm, actions, toast]);

  const handleReset = useCallback(() => {
    setStage("pick");
    setSheets([]);
    setFilename("");
    setResult(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }, []);

  if (stage === "preview") {
    return (
      <ImportPreview
        sheets={sheets}
        filename={filename}
        onCancel={handleReset}
        onDone={handleImportDone}
      />
    );
  }

  if (stage === "done" && result) {
    return (
      <Page title="ייבוא הושלם">
        <div className="flex flex-col items-center gap-4 py-8">
          <CheckCircle size={48} className="text-green-600" />
          <h2 className="text-lg font-bold">הייבוא הסתיים בהצלחה</h2>
          <div className="text-sm text-content-2 text-center space-y-1">
            <p>{result.stats.groups} קבוצות · {result.stats.meetings} ישיבות</p>
            <p>{result.stats.people} אנשים חדשים · {result.stats.attendance} רשומות נוכחות</p>
          </div>
          <div className="flex gap-2 mt-4">
            <Button variant="secondary" onClick={handleReset}>
              <Upload size={15} aria-hidden />
              ייבוא נוסף
            </Button>
          </div>
        </div>
      </Page>
    );
  }

  return (
    <Page title="ייבוא אקסל" description="העלאת היסטוריית נוכחות מקובץ אקסל קיים">
      {/* Drop zone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="flex flex-col items-center gap-4 rounded-card border-2 border-dashed border-separator-strong bg-surface p-8 text-center transition-colors hover:border-accent hover:bg-accent-soft/30"
      >
        <FileSpreadsheet size={40} className="text-content-3" />
        <div>
          <p className="font-medium">גרור קובץ אקסל לכאן</p>
          <p className="text-sm text-content-3">או לחץ לבחירה מהמחשב</p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        <Button
          variant="secondary"
          onClick={() => fileRef.current?.click()}
          disabled={parsing}
        >
          {parsing ? "קורא את הקובץ…" : "בחר קובץ"}
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-card border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Past imports */}
      {batches && batches.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-3 text-lg font-bold">ייבואים קודמים</h2>
          <ul className="overflow-hidden rounded-card border border-separator bg-surface shadow-card">
            {batches.map((b) => (
              <li key={b.id} className="flex items-center gap-3 border-b border-separator px-4 py-3 last:border-b-0">
                <FileSpreadsheet size={18} className="shrink-0 text-content-3" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{b.filename}</span>
                  <span className="text-xs text-content-3">
                    {new Date(b.created_at).toLocaleDateString("he-IL")}
                    {" · "}
                    {(b.stats as { meetings?: number })?.meetings ?? 0} ישיבות
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleUndoBatch(b.id)}
                >
                  <Undo2 size={14} aria-hidden />
                  בטל
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Page>
  );
}
