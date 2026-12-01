import { useState } from "react";
import { Link } from "react-router";
import { ChevronLeft, Merge } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Page } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { usePeople } from "@/lib/data/queries";
import { useMergeActions, type MergePreview } from "@/lib/data/merge";
import { normalizeForSearch } from "@/lib/text";
import type { PersonView } from "@/lib/data/queries";

function PersonSearch({
  label,
  value,
  exclude,
  onSelect,
}: {
  label: string;
  value: PersonView | null;
  exclude: string | null;
  onSelect: (p: PersonView | null) => void;
}) {
  const people = usePeople();
  const [query, setQuery] = useState("");

  const filtered = (() => {
    const all = (people ?? []).filter((p) => p.id !== exclude);
    if (!query.trim()) return all.slice(0, 20);
    const q = normalizeForSearch(query);
    return all.filter((p) => normalizeForSearch(p.name).includes(q));
  })();

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-content-2">{label}</label>
      {value ? (
        <div className="flex items-center gap-2 rounded-card border border-accent bg-accent-soft p-2 text-sm">
          <span className="flex-1 font-medium">{value.name}</span>
          <button
            type="button"
            onClick={() => { onSelect(null); setQuery(""); }}
            className="text-xs text-content-3 hover:text-content"
          >
            שנה
          </button>
        </div>
      ) : (
        <div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="חפש שם…"
            className="w-full rounded-card border border-separator bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
          {query && (
            <ul className="mt-1 max-h-40 overflow-y-auto rounded-card border border-separator bg-surface shadow-card">
              {filtered.length === 0 && (
                <li className="px-3 py-2 text-sm text-content-3">לא נמצא</li>
              )}
              {filtered.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => { onSelect(p); setQuery(""); }}
                    className="w-full px-3 py-2 text-start text-sm hover:bg-surface-2"
                  >
                    {p.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function PreviewCard({ preview }: { preview: MergePreview }) {
  return (
    <div className="rounded-card border border-separator bg-surface p-4 space-y-3 text-sm">
      <div className="font-medium">
        <bdi>{preview.loserName}</bdi>{" "}
        <span className="text-content-3">יתמזג אל</span>{" "}
        <bdi>{preview.winnerName}</bdi>
      </div>
      <ul className="space-y-1 text-content-2">
        {preview.attendanceCount > 0 && (
          <li>✓ {preview.attendanceCount} רשומות נוכחות יועברו</li>
        )}
        {preview.groupsToMove.length > 0 && (
          <li>✓ קבוצות שיועברו: {preview.groupsToMove.join(", ")}</li>
        )}
        {preview.rolesToMove.length > 0 && (
          <li>✓ תפקידים שיועברו: {preview.rolesToMove.join(", ")}</li>
        )}
        {preview.conflictingGroups.length > 0 && (
          <li className="text-warning">
            ⚠ קבוצות שבהן שניהם חברים (הכפול יוסר):{" "}
            {preview.conflictingGroups.join(", ")}
          </li>
        )}
        {preview.conflictingRoles.length > 0 && (
          <li className="text-warning">
            ⚠ תפקידים כפולים (הכפול יוסר): {preview.conflictingRoles.join(", ")}
          </li>
        )}
      </ul>
      <p className="text-xs text-danger">
        לאחר המיזוג, <bdi>{preview.loserName}</bdi> יימחק מהמערכת. לא ניתן לבטל.
      </p>
    </div>
  );
}

export function MergePeoplePage() {
  const toast = useToast();
  const actions = useMergeActions();

  const [winner, setWinner] = useState<PersonView | null>(null);
  const [loser, setLoser] = useState<PersonView | null>(null);
  const [preview, setPreview] = useState<MergePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [merging, setMerging] = useState(false);
  const [done, setDone] = useState(false);

  const handlePreview = async () => {
    if (!winner || !loser) return;
    setLoading(true);
    setPreview(null);
    try {
      const p = await actions.preview(winner.id, loser.id);
      setPreview(p);
    } catch (err) {
      toast({ message: (err as Error).message, tone: "danger" });
    } finally {
      setLoading(false);
    }
  };

  const handleMerge = async () => {
    if (!winner || !loser || !preview) return;
    setMerging(true);
    try {
      await actions.merge(winner.id, loser.id);
      setDone(true);
      toast({ message: `${loser.name} מוזג אל ${winner.name}`, tone: "success" });
    } catch (err) {
      toast({ message: (err as Error).message, tone: "danger" });
    } finally {
      setMerging(false);
    }
  };

  const reset = () => {
    setWinner(null);
    setLoser(null);
    setPreview(null);
    setDone(false);
  };

  if (done) {
    return (
      <Page title="מיזוג אנשים" description="המיזוג הושלם">
        <div className="rounded-card border border-separator bg-surface p-6 text-center space-y-3">
          <p className="text-success font-medium">המיזוג הושלם בהצלחה</p>
          <Button variant="secondary" onClick={reset}>
            מיזוג נוסף
          </Button>
        </div>
      </Page>
    );
  }

  return (
    <Page
      title="מיזוג אנשים"
      description="מזג שני רשומות של אותו אדם לרשומה אחת"
      actions={
        <Link
          to="/settings"
          className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-accent transition-colors duration-150 hover:bg-accent-soft"
        >
          <ChevronLeft size={16} />
          הגדרות
        </Link>
      }
    >
      <div className="space-y-4">
        <div className="rounded-card border border-separator bg-surface p-4 space-y-3">
          <PersonSearch
            label="השאר (הרשומה שתישאר)"
            value={winner}
            exclude={loser?.id ?? null}
            onSelect={(p) => { setWinner(p); setPreview(null); }}
          />
          <div className="flex items-center justify-center">
            <Merge size={20} className="text-content-3 rotate-90" />
          </div>
          <PersonSearch
            label="מחק (הרשומה שתימחק)"
            value={loser}
            exclude={winner?.id ?? null}
            onSelect={(p) => { setLoser(p); setPreview(null); }}
          />
        </div>

        {winner && loser && !preview && (
          <Button onClick={() => void handlePreview()} disabled={loading} className="w-full">
            {loading ? "טוען…" : "הצג תצוגה מקדימה"}
          </Button>
        )}

        {preview && (
          <>
            <PreviewCard preview={preview} />
            <div className="flex gap-2">
              <Button
                onClick={() => void handleMerge()}
                disabled={merging}
                className="flex-1"
              >
                {merging ? "מזג…" : "אשר מיזוג"}
              </Button>
              <Button variant="secondary" onClick={reset} disabled={merging}>
                ביטול
              </Button>
            </div>
          </>
        )}
      </div>
    </Page>
  );
}
