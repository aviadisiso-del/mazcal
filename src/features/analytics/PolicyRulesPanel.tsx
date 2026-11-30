import { useState } from "react";
import { Plus, Trash2, ToggleLeft, ToggleRight } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";
import { usePolicyRules, useAnalysisActions } from "@/lib/data/analysis";
import { RULE_TYPE_LABEL, WINDOW_KIND_LABEL } from "@/domain/analysis";
import type { PolicyRuleType, PolicyWindowKind } from "@/lib/supabase/database.types";

const RULE_TYPES = Object.keys(RULE_TYPE_LABEL) as PolicyRuleType[];
const WINDOW_KINDS = Object.keys(WINDOW_KIND_LABEL) as PolicyWindowKind[];

export function PolicyRulesPanel() {
  const rules = usePolicyRules();
  const actions = useAnalysisActions();
  const toast = useToast();
  const confirm = useConfirm();
  const [showAdd, setShowAdd] = useState(false);

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "מחיקת כלל",
      message: "הכלל יימחק לצמיתות.",
      confirmLabel: "מחק",
      destructive: true,
    });
    if (!ok) return;
    await actions.deleteRule(id);
    toast({ message: "הכלל נמחק", tone: "success" });
  };

  const handleToggle = async (id: string, active: boolean) => {
    await actions.updateRule(id, { active: !active });
    toast({ message: active ? "הכלל הושבת" : "הכלל הופעל", tone: "success" });
  };

  return (
    <div className="rounded-card border border-separator bg-surface p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-bold">כללי תקנון</h3>
        <Button variant="ghost" size="sm" onClick={() => setShowAdd(true)}>
          <Plus size={15} aria-hidden />
          הוסף כלל
        </Button>
      </div>

      {!rules || rules.length === 0 ? (
        <p className="text-sm text-content-3">
          אין כללים פעילים. הוסף כלל כדי לקבל התראות כשמישהו חורג מהמותר בתקנון.
        </p>
      ) : (
        <ul className="space-y-2">
          {rules.map((rule) => (
            <li
              key={rule.id}
              className="flex items-center gap-3 rounded-field bg-surface-2 p-3"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{rule.name}</span>
                <span className="text-xs text-content-3">
                  {RULE_TYPE_LABEL[rule.type]} · סף: {rule.threshold}
                  {" · "}
                  {rule.window_value} {WINDOW_KIND_LABEL[rule.window_kind]}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void handleToggle(rule.id, rule.active)}
                className="text-content-3 hover:text-accent transition-colors"
                title={rule.active ? "השבת" : "הפעל"}
              >
                {rule.active ? (
                  <ToggleRight size={22} className="text-accent" />
                ) : (
                  <ToggleLeft size={22} />
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(rule.id)}
                className="text-content-3 hover:text-danger transition-colors"
                title="מחק"
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {showAdd && (
        <AddRuleDialog
          open={showAdd}
          onOpenChange={setShowAdd}
        />
      )}
    </div>
  );
}

function AddRuleDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<PolicyRuleType>("unjustified_absence_streak");
  const [threshold, setThreshold] = useState(3);
  const [windowKind, setWindowKind] = useState<PolicyWindowKind>("meetings");
  const [windowValue, setWindowValue] = useState(10);
  const actions = useAnalysisActions();
  const toast = useToast();

  const handleSave = async () => {
    if (!name.trim()) return;
    await actions.addRule({
      name: name.trim(),
      description: null,
      type,
      threshold,
      windowKind,
      windowValue,
      active: true,
    });
    toast({ message: "הכלל נוסף", tone: "success" });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="הוספת כלל תקנון"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            ביטול
          </Button>
          <Button onClick={() => void handleSave()} disabled={!name.trim()}>
            הוסף
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">שם הכלל</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="למשל: 3 חיסורים ברצף"
            className="rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">סוג</span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as PolicyRuleType)}
            className="rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
          >
            {RULE_TYPES.map((t) => (
              <option key={t} value={t}>{RULE_TYPE_LABEL[t]}</option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">סף</span>
          <input
            type="number"
            min={1}
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="ltr rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
          />
        </label>

        <div className="flex gap-3">
          <label className="flex flex-1 flex-col gap-1.5">
            <span className="text-sm font-medium">חלון</span>
            <select
              value={windowKind}
              onChange={(e) => setWindowKind(e.target.value as PolicyWindowKind)}
              className="rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
            >
              {WINDOW_KINDS.map((k) => (
                <option key={k} value={k}>{WINDOW_KIND_LABEL[k]}</option>
              ))}
            </select>
          </label>
          <label className="flex w-24 flex-col gap-1.5">
            <span className="text-sm font-medium">ערך</span>
            <input
              type="number"
              min={1}
              value={windowValue}
              onChange={(e) => setWindowValue(Number(e.target.value))}
              className="ltr rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
            />
          </label>
        </div>
      </div>
    </Modal>
  );
}
