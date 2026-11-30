import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Phone } from "lucide-react";

import { NoRoleChip, RoleChip } from "@/components/RoleChip";
import { cn } from "@/lib/cn";
import { sortRoles } from "@/domain/roles";
import type { PersonView } from "@/lib/data/queries";

interface PersonListItemProps {
  person: PersonView;
  onOpen: () => void;
  /** בזמן חיפוש אין גרירה: הסדר שמוצג אינו הסדר האמיתי */
  draggable: boolean;
}

export function PersonListItem({ person, onOpen, draggable }: PersonListItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: person.id,
    disabled: !draggable,
  });

  const roles = sortRoles(person.roles);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "flex items-stretch border-b border-separator last:border-b-0",
        isDragging && "relative z-10 rounded-field bg-surface-2 shadow-card",
      )}
    >
      {draggable && (
        <button
          type="button"
          aria-label={`שינוי מיקום של ${person.name}`}
          className="grid w-9 shrink-0 cursor-grab touch-none place-items-center text-content-3 active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical size={17} aria-hidden />
        </button>
      )}

      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-14 flex-1 items-center gap-3 px-2 py-2 text-start transition-colors duration-150 hover:bg-surface-2"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            <bdi>{person.name}</bdi>
          </span>
          {person.phone && (
            <span className="mt-0.5 flex items-center gap-1 text-xs text-content-3">
              <Phone size={11} aria-hidden />
              <bdi dir="ltr" className="tabular-nums">
                {person.phone}
              </bdi>
            </span>
          )}
        </span>

        <span className="flex max-w-[55%] shrink-0 flex-wrap justify-end gap-1">
          {roles.length > 0 ? (
            roles.map((role) => <RoleChip key={role.key} role={role.key} />)
          ) : (
            <NoRoleChip />
          )}
        </span>
      </button>
    </li>
  );
}
