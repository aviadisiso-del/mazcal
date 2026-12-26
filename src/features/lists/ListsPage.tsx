import { useState } from "react";
import { Link, useParams } from "react-router";
import { CheckSquare, ChevronLeft, Plus, Trash2, Copy, Square, CheckCircle, Pin, PinOff } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Page, EmptyState } from "@/components/ui/Page";
import { Modal } from "@/components/ui/Modal";
import { SearchInput } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";
import {
  useChecklists,
  useChecklistPeople,
  useChecklistActions,
  type ChecklistView,
} from "@/lib/data/checklists";
import { useGroup, useGroups } from "@/lib/data/queries";
import { normalizeForSearch } from "@/lib/text";

function GroupPicker() {
  const groups = useGroups();

  return (
    <Page title="רשימות" description="בחר קבוצה כדי לראות ולנהל רשימות">
      <ul className="overflow-hidden rounded-card border border-separator bg-surface shadow-card">
        {(groups ?? []).map((group) => (
          <li key={group.id}>
            <Link
              to={`/lists/${group.system_key ?? group.id}`}
              className="flex min-h-16 items-center gap-3 border-b border-separator px-4 transition-colors duration-150 last:border-b-0 hover:bg-surface-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{group.name}</span>
              </span>
              <ChevronLeft size={18} className="shrink-0 text-content-3" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}

export function ListsPage() {
  const { groupKey } = useParams();
  const group = useGroup(groupKey);

  if (!groupKey) return <GroupPicker />;
  if (group === undefined) return null;

  return <GroupListsView groupId={group.id} groupName={group.name} />;
}

function GroupListsView({
  groupId,
  groupName,
}: {
  groupId: string;
  groupName: string;
}) {
  const checklists = useChecklists(groupId);
  const actions = useChecklistActions();
  const toast = useToast();
  const confirm = useConfirm();
  const [selected, setSelected] = useState<ChecklistView | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "מחיקת רשימה",
      message: "הרשימה תימחק לצמיתות.",
      confirmLabel: "מחק",
      destructive: true,
    });
    if (!ok) return;
    await actions.deleteChecklist(id);
    toast({ message: "הרשימה נמחקה", tone: "success" });
  };

  return (
    <Page
      title={groupName}
      description="רשימות מעקב"
      actions={
        <>
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus size={15} aria-hidden />
            רשימה חדשה
          </Button>
          <Link
            to="/lists"
            className="press inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-sm font-semibold text-accent hover:bg-accent-soft"
          >
            כל הקבוצות
          </Link>
        </>
      }
    >
      {!checklists || checklists.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="אין רשימות"
          description="צור רשימה חדשה כדי לעקוב אחרי מי עשה מה."
        />
      ) : (
        <ul className="overflow-hidden rounded-card border border-separator bg-surface shadow-card">
          {checklists.map((list) => (
            <li
              key={list.id}
              className="flex items-center gap-3 border-b border-separator px-4 py-3 last:border-b-0"
            >
              <button
                type="button"
                onClick={() => setSelected(list)}
                className="flex min-w-0 flex-1 items-center gap-3 text-start"
              >
                <CheckSquare size={18} className="shrink-0 text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{list.name}</span>
                    {list.pinnedAt && (
                      <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[0.6875rem] font-semibold text-accent">
                        מוצמדת
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-content-3">
                    {list.checkedCount} מתוך {list.totalCount}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => void actions.setPinned(list.id, !list.pinnedAt)}
                aria-label={list.pinnedAt ? "ביטול הצמדה" : "הצמד למעלה"}
                title={list.pinnedAt ? "ביטול הצמדה" : "הצמד למעלה"}
                className={`transition-colors ${list.pinnedAt ? "text-accent" : "text-content-3 hover:text-accent"}`}
              >
                {list.pinnedAt ? <PinOff size={16} /> : <Pin size={16} />}
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(list.id)}
                className="text-content-3 hover:text-danger transition-colors"
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {showAdd && (
        <AddChecklistDialog
          open={showAdd}
          onOpenChange={setShowAdd}
          groupId={groupId}
        />
      )}

      {selected && (
        <ChecklistDetail
          checklist={selected}
          groupId={groupId}
          open={Boolean(selected)}
          onOpenChange={(open) => { if (!open) setSelected(null); }}
        />
      )}
    </Page>
  );
}

function AddChecklistDialog({
  open,
  onOpenChange,
  groupId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupId: string;
}) {
  const [name, setName] = useState("");
  const actions = useChecklistActions();
  const toast = useToast();

  const handleSave = async () => {
    if (!name.trim()) return;
    await actions.addChecklist(name.trim(), groupId);
    toast({ message: "הרשימה נוצרה", tone: "success" });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="רשימה חדשה"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>ביטול</Button>
          <Button onClick={() => void handleSave()} disabled={!name.trim()}>צור</Button>
        </>
      }
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">שם הרשימה</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder='למשל: "קיבלו הודעה"'
          className="rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
          autoFocus
        />
      </label>
    </Modal>
  );
}

function ChecklistDetail({
  checklist,
  groupId,
  open,
  onOpenChange,
}: {
  checklist: ChecklistView;
  groupId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const people = useChecklistPeople(checklist.id, groupId);
  const actions = useChecklistActions();
  const toast = useToast();
  const [query, setQuery] = useState("");

  const filtered = (() => {
    if (!people) return undefined;
    const needle = normalizeForSearch(query);
    if (!needle) return people;
    return people.filter((p) => normalizeForSearch(p.personName).includes(needle));
  })();

  const checkedCount = people?.filter((p) => p.checked).length ?? 0;
  const unchecked = people?.filter((p) => !p.checked) ?? [];

  const handleCopyUnchecked = () => {
    const names = unchecked.map((p) => p.personName).join("\n");
    void navigator.clipboard.writeText(names);
    toast({ message: `${unchecked.length} שמות הועתקו`, tone: "success" });
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={checklist.name}
      footer={
        <div className="flex w-full items-center justify-between">
          <span className="text-sm text-content-3">
            {checkedCount} מתוך {people?.length ?? 0}
          </span>
          <div className="flex gap-2">
            {unchecked.length > 0 && (
              <Button variant="ghost" size="sm" onClick={handleCopyUnchecked}>
                <Copy size={14} aria-hidden />
                העתק חסרים
              </Button>
            )}
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              סגור
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <SearchInput value={query} onValueChange={setQuery} placeholder="חיפוש" />

        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void actions.checkAll(checklist.id, groupId)}
          >
            <CheckCircle size={14} aria-hidden />
            סמן הכל
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void actions.uncheckAll(checklist.id, groupId)}
          >
            <Square size={14} aria-hidden />
            נקה הכל
          </Button>
        </div>

        <ul className="max-h-80 overflow-y-auto">
          {(filtered ?? []).map((person) => (
            <li key={person.personId}>
              <button
                type="button"
                onClick={() =>
                  void actions.togglePerson(checklist.id, person.personId, !person.checked)
                }
                className="flex w-full items-center gap-3 py-2 text-start hover:bg-surface-2 transition-colors rounded-field px-2"
              >
                {person.checked ? (
                  <CheckSquare size={18} className="shrink-0 text-accent" />
                ) : (
                  <Square size={18} className="shrink-0 text-content-3" />
                )}
                <bdi className={person.checked ? "text-content-3 line-through" : ""}>
                  {person.personName}
                </bdi>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
