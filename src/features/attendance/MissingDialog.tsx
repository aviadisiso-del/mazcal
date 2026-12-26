import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { MISSING_FIELD_LABEL, type MissingField } from "@/domain/attendance";

export interface MissingPerson {
  id: string;
  name: string;
  missing: MissingField[];
}

interface MissingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  people: readonly MissingPerson[];
  onJump: (personId: string) => void;
  onSetAside: () => void;
}

/** אי אפשר לשמור ישיבה כשחסרים פרטי חובה — כאן רואים למי חסר מה. */
export function MissingDialog({ open, onOpenChange, people, onJump, onSetAside }: MissingDialogProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="חסרים פרטים"
      description={`צריך להשלים ${people.length === 1 ? "פרט אחד" : `${people.length} רשומות`} לפני השמירה, או לשמור בצד ולהשלים אחר כך`}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            סגירה
          </Button>
          <Button
            onClick={() => {
              onOpenChange(false);
              onSetAside();
            }}
          >
            שמור בצד והתחל שבוע חדש
          </Button>
        </>
      }
    >
      <ul className="flex flex-col">
        {people.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onJump(person.id);
              }}
              className="flex min-h-14 w-full items-center gap-3 rounded-field px-2 text-start transition-colors duration-150 hover:bg-surface-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  <bdi>{person.name}</bdi>
                </span>
                <span className="block text-xs text-danger">
                  חסר: {person.missing.map((field) => MISSING_FIELD_LABEL[field]).join(", ")}
                </span>
              </span>
              <ArrowLeft size={17} className="shrink-0 text-content-3" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
