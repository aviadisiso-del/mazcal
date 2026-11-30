import { useEffect, useState } from "react";
import { Lock, Trash2 } from "lucide-react";

import { NoRoleChip, RoleChip } from "@/components/RoleChip";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { SearchInput, TextInput } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { sortRoles } from "@/domain/roles";
import { useDataActions } from "@/lib/data/actions";
import { useManualMemberIds, usePeople } from "@/lib/data/queries";
import { normalizeForSearch } from "@/lib/text";
import { useDebouncedSave } from "@/lib/useDebouncedSave";
import type { GroupRow } from "@/lib/supabase/database.types";

interface GroupEditorProps {
  /** null = קבוצה חדשה */
  group: GroupRow | null;
  open: boolean;
  onClose: () => void;
}

const AUTO_RULE_TEXT: Record<string, string> = {
  all: "כל האנשים במועצה נמצאים כאן אוטומטית.",
  officers: "כל מי שיש לו תפקיד נמצא כאן אוטומטית, ויוצא מכאן כשמסירים ממנו את כל התפקידים.",
};

export function GroupEditor({ group, open, onClose }: GroupEditorProps) {
  const actions = useDataActions();
  const confirm = useConfirm();
  const toast = useToast();
  const people = usePeople();
  const memberIds = useManualMemberIds(group?.id);

  const isNew = group === null;
  const isSystem = Boolean(group?.system_key);
  const isAutomatic = Boolean(group?.auto_rule);

  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(group?.name ?? "");
    setQuery("");
    setError(null);
  }, [open, group]);

  const { schedule, flush, cancel } = useDebouncedSave<string>(async (value) => {
    if (!group || !value.trim()) return;
    await actions.updateGroup(group.id, { name: value });
  });

  const handleNameChange = (value: string) => {
    setName(value);
    setError(null);
    if (!isNew) schedule(value);
  };

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("צריך שם לקבוצה");
      return;
    }
    await actions.addGroup(trimmed);
    toast({ message: `הקבוצה ${trimmed} נוצרה`, tone: "success" });
    onClose();
  };

  const handleDelete = async () => {
    if (!group) return;
    const ok = await confirm({
      title: `למחוק את הקבוצה ${group.name}?`,
      message: "ההיסטוריה של הישיבות בקבוצה נשמרת. אפשר לשחזר את הקבוצה אחר כך.",
      confirmLabel: "מחק",
      destructive: true,
    });
    if (!ok) return;

    cancel();
    await actions.deleteGroup(group.id);
    onClose();
    toast({
      message: `הקבוצה ${group.name} נמחקה`,
      action: { label: "ביטול", onClick: () => void actions.restoreGroup(group.id) },
    });
  };

  const handleClose = () => {
    if (!isNew) flush();
    onClose();
  };

  const needle = normalizeForSearch(query);
  const visiblePeople = (people ?? []).filter(
    (person) => !needle || normalizeForSearch(person.name).includes(needle),
  );

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) handleClose();
      }}
      title={isNew ? "קבוצה חדשה" : group?.name ?? ""}
      description={isNew ? undefined : "השינויים נשמרים תוך כדי הקלדה"}
      footer={
        isNew ? (
          <>
            <Button variant="secondary" onClick={handleClose}>
              ביטול
            </Button>
            <Button onClick={() => void handleCreate()}>הוספה</Button>
          </>
        ) : (
          <>
            {!isSystem && (
              <Button
                variant="ghost"
                onClick={() => void handleDelete()}
                className="me-auto text-danger"
              >
                <Trash2 size={16} aria-hidden />
                מחיקה
              </Button>
            )}
            <Button variant="secondary" onClick={handleClose}>
              סיום
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-5">
        <TextInput
          label="שם הקבוצה"
          value={name}
          onChange={(event) => handleNameChange(event.target.value)}
          error={error}
          autoFocus={isNew}
          autoComplete="off"
          disabled={isSystem}
          hint={isSystem ? "זו קבוצה קבועה, ואי אפשר לשנות את שמה או למחוק אותה." : undefined}
          onKeyDown={(event) => {
            if (event.key === "Enter" && isNew) void handleCreate();
          }}
        />

        {!isNew && isAutomatic && (
          <div className="flex items-start gap-2.5 rounded-field bg-surface-2 px-3.5 py-3 text-sm text-content-2">
            <Lock size={16} className="mt-0.5 shrink-0 text-content-3" aria-hidden />
            <p>{AUTO_RULE_TEXT[group?.auto_rule ?? ""] ?? ""}</p>
          </div>
        )}

        {!isNew && !isAutomatic && (
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-medium text-content-2">מי בקבוצה</p>
              <p className="text-xs text-content-3">{memberIds?.size ?? 0} נבחרו</p>
            </div>

            {(people?.length ?? 0) > 6 && (
              <SearchInput value={query} onValueChange={setQuery} placeholder="חיפוש אדם" />
            )}

            {people?.length === 0 ? (
              <p className="rounded-field bg-surface-2 px-3.5 py-3 text-sm text-content-2">
                אין עדיין אנשים. אפשר להוסיף אותם במסך &quot;אנשים&quot;.
              </p>
            ) : (
              <ul className="flex flex-col">
                {visiblePeople.map((person) => {
                  const isMember = memberIds?.has(person.id) ?? false;
                  const roles = sortRoles(person.roles);
                  return (
                    <li key={person.id}>
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-field px-2 transition-colors duration-150 hover:bg-surface-2">
                        <input
                          type="checkbox"
                          checked={isMember}
                          onChange={() =>
                            group &&
                            void actions.setGroupMembership(group.id, person.id, !isMember)
                          }
                          className="size-4 shrink-0 accent-[var(--accent)]"
                        />
                        <span className="min-w-0 flex-1 truncate text-sm">
                          <bdi>{person.name}</bdi>
                        </span>
                        <span className="flex max-w-[45%] shrink-0 flex-wrap justify-end gap-1">
                          {roles.length > 0 ? (
                            roles.map((role) => <RoleChip key={role.key} role={role.key} />)
                          ) : (
                            <NoRoleChip />
                          )}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
