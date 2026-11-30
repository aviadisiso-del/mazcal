import { useState } from "react";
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
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronLeft, GripVertical, Lock, Plus } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Page } from "@/components/ui/Page";
import { cn } from "@/lib/cn";
import { useDataActions } from "@/lib/data/actions";
import { useGroups, type GroupView } from "@/lib/data/queries";
import type { GroupRow } from "@/lib/supabase/database.types";

import { GroupEditor } from "./GroupEditor";

function GroupListItem({ group, onOpen }: { group: GroupView; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: group.id,
  });

  const rule =
    group.auto_rule === "all"
      ? "כולל את כולם אוטומטית"
      : group.auto_rule === "officers"
        ? "כולל את בעלי התפקידים אוטומטית"
        : "שיוך ידני";

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "flex items-stretch border-b border-separator last:border-b-0",
        isDragging && "relative z-10 rounded-field bg-surface-2 shadow-card",
      )}
    >
      <button
        type="button"
        aria-label={`שינוי מיקום של ${group.name}`}
        className="grid w-9 shrink-0 cursor-grab touch-none place-items-center text-content-3 active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={17} aria-hidden />
      </button>

      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-16 flex-1 items-center gap-3 px-2 py-2 text-start transition-colors duration-150 hover:bg-surface-2"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-medium">{group.name}</span>
            {group.system_key && (
              <Lock size={12} className="shrink-0 text-content-3" aria-label="קבוצה קבועה" />
            )}
          </span>
          <span className="block text-xs text-content-3">{rule}</span>
        </span>

        <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-content-2 tabular-nums">
          {group.memberCount}
        </span>
        <ChevronLeft size={18} className="shrink-0 text-content-3" aria-hidden />
      </button>
    </li>
  );
}

export function GroupsPage() {
  const groups = useGroups();
  const actions = useDataActions();

  const [editing, setEditing] = useState<GroupRow | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !groups) return;

    const ids = groups.map((group) => group.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;

    const next = [...ids];
    const [moved] = next.splice(from, 1);
    if (moved) next.splice(to, 0, moved);
    void actions.reorderGroups(next);
  };

  const editingLive = editing ? (groups?.find((g) => g.id === editing.id) ?? editing) : null;

  return (
    <Page
      title="קבוצות"
      description="חמש הקבוצות הקבועות וקבוצות משלך"
      actions={
        <Button
          onClick={() => {
            setEditing(null);
            setEditorOpen(true);
          }}
        >
          <Plus size={18} aria-hidden />
          קבוצה חדשה
        </Button>
      }
    >
      {groups && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={groups.map((group) => group.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="overflow-hidden rounded-card border border-separator bg-surface shadow-card">
              {groups.map((group) => (
                <GroupListItem
                  key={group.id}
                  group={group}
                  onOpen={() => {
                    setEditing(group);
                    setEditorOpen(true);
                  }}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      <p className="text-xs text-content-3">
        חמש הקבוצות הקבועות מסומנות במנעול ואי אפשר למחוק אותן. את הסדר אפשר לשנות בגרירה, גם במגע.
      </p>

      <GroupEditor
        group={editingLive}
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
      />
    </Page>
  );
}
