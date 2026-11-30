import { useEffect, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";

import { RoleToggle } from "@/components/RoleChip";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { TextInput } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ROLE_KEYS, type RoleKey } from "@/domain/roles";
import { db } from "@/lib/db/local";
import { useDataActions } from "@/lib/data/actions";
import type { PersonView } from "@/lib/data/queries";
import { useDebouncedSave } from "@/lib/useDebouncedSave";

interface PersonEditorProps {
  /** null = הוספת אדם חדש */
  person: PersonView | null;
  open: boolean;
  onClose: () => void;
}

export function PersonEditor({ person, open, onClose }: PersonEditorProps) {
  const actions = useDataActions();
  const confirm = useConfirm();
  const toast = useToast();

  const isNew = person === null;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(person?.name ?? "");
    setPhone(person?.phone ?? "");
    setError(null);
  }, [open, person]);

  // שמירה תוך כדי הקלדה לאדם קיים, בלי כתיבה על כל תו
  const { schedule, flush, cancel } = useDebouncedSave<{ name: string; phone: string }>(
    async (value) => {
      if (!person) return;
      if (!value.name.trim()) return;
      await actions.updatePerson(person.id, { name: value.name, phone: value.phone });
    },
  );

  const manualGroups = useLiveQuery(
    async () =>
      (await db.groups.toArray())
        .filter((group) => !group.deleted_at && group.auto_rule === null)
        .sort((a, b) => a.sort_order - b.sort_order),
    [],
  );

  const memberships = useLiveQuery(async () => {
    if (!person) return new Set<string>();
    const rows = await db.group_members.where("person_id").equals(person.id).toArray();
    return new Set(rows.filter((row) => !row.deleted_at).map((row) => row.group_id));
  }, [person?.id]);

  const roles = useMemo(() => new Set<RoleKey>(person?.roles ?? []), [person?.roles]);

  const handleNameChange = (value: string) => {
    setName(value);
    setError(null);
    if (!isNew) schedule({ name: value, phone });
  };

  const handlePhoneChange = (value: string) => {
    setPhone(value);
    if (!isNew) schedule({ name, phone: value });
  };

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("צריך שם");
      return;
    }
    await actions.addPerson(trimmed, phone);
    toast({ message: `${trimmed} נוסף`, tone: "success" });
    onClose();
  };

  const handleDelete = async () => {
    if (!person) return;
    const ok = await confirm({
      title: `למחוק את ${person.name}?`,
      message:
        "ההיסטוריה של הישיבות נשמרת, והאדם ייעלם מהרשימות. אפשר לשחזר אותו אחר כך ממסך האנשים.",
      confirmLabel: "מחק",
      destructive: true,
    });
    if (!ok) return;

    cancel();
    await actions.deletePerson(person.id);
    onClose();
    toast({
      message: `${person.name} נמחק`,
      action: {
        label: "ביטול",
        onClick: () => void actions.restorePerson(person.id),
      },
    });
  };

  const handleClose = () => {
    if (!isNew) flush();
    onClose();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) handleClose();
      }}
      title={isNew ? "אדם חדש" : "עריכת אדם"}
      description={isNew ? undefined : "השינויים נשמרים תוך כדי הקלדה"}
      footer={
        isNew ? (
          <>
            <Button variant="secondary" onClick={handleClose}>
              ביטול
            </Button>
            <Button onClick={() => void handleCreate()}>הוסף</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={() => void handleDelete()} className="me-auto text-danger">
              <Trash2 size={16} aria-hidden />
              מחיקה
            </Button>
            <Button variant="secondary" onClick={handleClose}>
              סיום
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-5">
        <TextInput
          label="שם"
          value={name}
          onChange={(event) => handleNameChange(event.target.value)}
          error={error}
          autoFocus={isNew}
          autoComplete="off"
          enterKeyHint={isNew ? "done" : "enter"}
          onKeyDown={(event) => {
            if (event.key === "Enter" && isNew) void handleCreate();
          }}
        />

        <TextInput
          label="טלפון"
          hint="לא חובה"
          value={phone}
          onChange={(event) => handlePhoneChange(event.target.value)}
          type="tel"
          inputMode="tel"
          ltr
          autoComplete="off"
        />

        {!isNew && (
          <>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-content-2">תפקידים</p>
              <div className="flex flex-wrap gap-1.5">
                {ROLE_KEYS.map((role) => (
                  <RoleToggle
                    key={role}
                    role={role}
                    selected={roles.has(role)}
                    onToggle={() => void actions.setPersonRole(person.id, role, !roles.has(role))}
                  />
                ))}
              </div>
              <p className="text-xs text-content-3">
                מי שיש לו תפקיד נכנס אוטומטית למזכירות. בלי תפקיד הוא מופיע כנציג.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-content-2">קבוצות</p>
              <div className="flex flex-col gap-1.5">
                {(manualGroups ?? []).map((group) => {
                  const isMember = memberships?.has(group.id) ?? false;
                  return (
                    <label
                      key={group.id}
                      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-field px-3 transition-colors duration-150 hover:bg-surface-2"
                    >
                      <input
                        type="checkbox"
                        checked={isMember}
                        onChange={() =>
                          void actions.setGroupMembership(group.id, person.id, !isMember)
                        }
                        className="size-4 accent-[var(--accent)]"
                      />
                      <span className="text-sm">{group.name}</span>
                    </label>
                  );
                })}
              </div>
              <p className="text-xs text-content-3">
                מליאה ומזכירות מתעדכנות אוטומטית ואי אפשר לשייך אליהן ידנית.
              </p>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
