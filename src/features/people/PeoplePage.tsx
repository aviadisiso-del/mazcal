import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Merge, Plus, RotateCcw, UserPlus, Users } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/Field";
import { EmptyState, Page } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { useDataActions } from "@/lib/data/actions";
import { useDeletedPeople, usePeople, type PersonView } from "@/lib/data/queries";
import { normalizeForSearch } from "@/lib/text";

import { PersonEditor } from "./PersonEditor";
import { PersonListItem } from "./PersonListItem";

export function PeoplePage() {
  const people = usePeople();
  const deleted = useDeletedPeople();
  const actions = useDataActions();
  const toast = useToast();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<PersonView | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // במגע: לחיצה ארוכה קצרה, כדי שגלילה רגילה לא תזיז אנשים בטעות
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const filtered = useMemo(() => {
    if (!people) return undefined;
    const needle = normalizeForSearch(query);
    if (!needle) return people;
    return people.filter(
      (person) =>
        normalizeForSearch(person.name).includes(needle) ||
        (person.phone ?? "").includes(query.trim()),
    );
  }, [people, query]);

  const searching = query.trim().length > 0;

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !people) return;

    const ids = people.map((person) => person.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;

    const next = [...ids];
    const [moved] = next.splice(from, 1);
    if (moved) next.splice(to, 0, moved);
    void actions.reorderPeople(next);
  };

  const openNew = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const openPerson = (person: PersonView) => {
    setEditing(person);
    setEditorOpen(true);
  };

  // השומר על זהות האדם הפתוח גם אחרי שהנתונים מתעדכנים
  const editingLive = editing ? (people?.find((p) => p.id === editing.id) ?? editing) : null;

  return (
    <Page
      title="אנשים"
      description={people ? `${people.length} במועצה` : undefined}
      actions={
        <>
          {people && people.length >= 2 && (
            <Button variant="secondary" onClick={() => navigate("/merge-people")}>
              <Merge size={18} aria-hidden />
              מיזוג
            </Button>
          )}
          <Button onClick={openNew}>
            <Plus size={18} aria-hidden />
            הוספה
          </Button>
        </>
      }
    >
      {people && people.length > 0 && (
        <SearchInput value={query} onValueChange={setQuery} placeholder="חיפוש לפי שם או טלפון" />
      )}

      {filtered === undefined ? null : filtered.length === 0 ? (
        searching ? (
          <EmptyState icon={Users} title="לא נמצא אף אחד" description={`אין תוצאות עבור "${query}"`} />
        ) : (
          <EmptyState
            icon={UserPlus}
            title="אין עדיין אנשים"
            description="אפשר להוסיף אותם אחד-אחד, או לייבא אותם מקובץ אקסל קיים."
            action={
              <Button onClick={openNew}>
                <Plus size={18} aria-hidden />
                הוספת אדם ראשון
              </Button>
            }
          />
        )
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={filtered.map((person) => person.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="overflow-hidden rounded-card border border-separator bg-surface shadow-card">
              {filtered.map((person) => (
                <PersonListItem
                  key={person.id}
                  person={person}
                  draggable={!searching}
                  onOpen={() => openPerson(person)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      {searching && filtered && filtered.length > 0 && (
        <p className="text-xs text-content-3">כדי לשנות סדר, צריך לנקות את החיפוש.</p>
      )}

      {deleted && deleted.length > 0 && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setShowDeleted((value) => !value)}
            className="self-start text-sm font-medium text-content-2 hover:text-content"
          >
            {showDeleted ? "הסתר" : "הצג"} אנשים שנמחקו ({deleted.length})
          </button>

          {showDeleted && (
            <ul className="overflow-hidden rounded-card border border-separator bg-surface">
              {deleted.map((person) => (
                <li
                  key={person.id}
                  className="flex min-h-14 items-center gap-3 border-b border-separator px-4 last:border-b-0"
                >
                  <span className="min-w-0 flex-1 truncate text-content-2">
                    <bdi>{person.name}</bdi>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      void actions.restorePerson(person.id);
                      toast({ message: `${person.name} שוחזר`, tone: "success" });
                    }}
                  >
                    <RotateCcw size={15} aria-hidden />
                    שחזור
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <PersonEditor
        person={editingLive}
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
      />
    </Page>
  );
}
