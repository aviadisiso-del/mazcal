import { useState } from "react";
import { AlertTriangle, BarChart3, CheckCircle, Shield, User } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Page";
import { SearchInput } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { useGroupStats, useAlerts, useAnalysisActions, usePolicyRules } from "@/lib/data/analysis";
import { normalizeForSearch } from "@/lib/text";
import { RULE_TYPE_LABEL } from "@/domain/analysis";
import type { GroupRow, PersonRow } from "@/lib/supabase/database.types";
import { usePeople } from "@/lib/data/queries";

import { PersonCard } from "./PersonCard";
import { PolicyRulesPanel } from "./PolicyRulesPanel";

export function GroupAnalytics({ group }: { group: GroupRow }) {
  const stats = useGroupStats(group.id);
  const alerts = useAlerts(group.id);
  const rules = usePolicyRules();
  const people = usePeople();
  const actions = useAnalysisActions();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);

  const personMap = new Map((people ?? []).map((p) => [p.id, p]));

  const filteredStats = (() => {
    if (!stats) return undefined;
    const needle = normalizeForSearch(query);
    if (!needle) return stats;
    return stats.filter((s) =>
      normalizeForSearch(s.personName).includes(needle),
    );
  })();

  const unhandledAlerts = alerts?.filter((a) => !a.handled) ?? [];

  const handleMarkHandled = async (personId: string, ruleId: string) => {
    await actions.handleAlert(personId, ruleId, null);
    toast({ message: "סומן כטופל", tone: "success" });
  };

  if (!filteredStats) return null;

  return (
    <div className="flex flex-col gap-6">
      {/* Alerts */}
      {unhandledAlerts.length > 0 && (
        <div className="rounded-card border border-danger/30 bg-danger/5 p-4">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-danger">
            <AlertTriangle size={18} />
            {unhandledAlerts.length} התראות תקנון
          </h3>
          <ul className="space-y-2">
            {unhandledAlerts.map((alert) => (
              <li
                key={`${alert.personId}::${alert.ruleId}`}
                className="flex items-center gap-3 rounded-field bg-surface p-3"
              >
                <span className="min-w-0 flex-1">
                  <bdi className="font-medium">
                    {personMap.get(alert.personId)?.name ?? alert.personId}
                  </bdi>
                  <span className="ms-2 text-sm text-content-2">
                    {alert.ruleName}: {alert.currentValue}/{alert.threshold}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleMarkHandled(alert.personId, alert.ruleId)}
                >
                  <CheckCircle size={14} aria-hidden />
                  טופל
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <SearchInput value={query} onValueChange={setQuery} placeholder="חיפוש אדם" />
        </div>
        <Button variant="secondary" size="sm" onClick={() => setShowRules(!showRules)}>
          <Shield size={15} aria-hidden />
          כללי תקנון
        </Button>
      </div>

      {/* Policy rules panel */}
      {showRules && <PolicyRulesPanel />}

      {/* Stats table */}
      {filteredStats.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="אין נתונים"
          description={query ? "אפשר לנקות את החיפוש." : "ישיבות שנשמרו ימולאו כאן."}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-separator text-content-3">
                <th className="py-2 pe-4 text-start font-medium">שם</th>
                <th className="px-2 py-2 text-center font-medium">ישיבות</th>
                <th className="px-2 py-2 text-center font-medium">נוכחות %</th>
                <th className="px-2 py-2 text-center font-medium">חיסורים</th>
                <th className="px-2 py-2 text-center font-medium">רצף</th>
                <th className="px-2 py-2 text-center font-medium">פרטים</th>
              </tr>
            </thead>
            <tbody>
              {filteredStats.map((s) => {
                const hasAlert = unhandledAlerts.some((a) => a.personId === s.personId);
                return (
                  <tr
                    key={s.personId}
                    className={`border-b border-separator last:border-b-0 ${
                      hasAlert ? "bg-danger/5" : ""
                    }`}
                  >
                    <td className="py-2.5 pe-4">
                      <bdi className="font-medium">{s.personName}</bdi>
                      {hasAlert && (
                        <AlertTriangle
                          size={14}
                          className="ms-1 inline-block align-[-2px] text-danger"
                        />
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-center">{s.total}</td>
                    <td className="px-2 py-2.5 text-center">
                      <PercentBadge value={s.comingPercent} />
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <span className="text-content-2">
                        {s.unjustifiedAbsenceCount}
                        {s.justifiedAbsenceCount > 0 && (
                          <span className="text-content-3"> +{s.justifiedAbsenceCount}מ</span>
                        )}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      {s.currentUnjustifiedAbsenceStreak > 0 ? (
                        <span className={s.currentUnjustifiedAbsenceStreak >= 3 ? "font-bold text-danger" : ""}>
                          {s.currentUnjustifiedAbsenceStreak}
                        </span>
                      ) : (
                        <span className="text-content-3">—</span>
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedPerson(s.personId)}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-accent hover:bg-accent-soft transition-colors"
                      >
                        <User size={12} />
                        כרטיס
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-center text-xs text-content-3">
        {stats?.length ?? 0} אנשים
      </p>

      {selectedPerson && (
        <PersonCard
          personId={selectedPerson}
          groupId={group.id}
          open={Boolean(selectedPerson)}
          onOpenChange={(open) => { if (!open) setSelectedPerson(null); }}
        />
      )}
    </div>
  );
}

function PercentBadge({ value }: { value: number }) {
  const color =
    value >= 80
      ? "text-green-700 bg-green-100 dark:text-green-300 dark:bg-green-900/30"
      : value >= 60
        ? "text-yellow-700 bg-yellow-100 dark:text-yellow-300 dark:bg-yellow-900/30"
        : "text-red-700 bg-red-100 dark:text-red-300 dark:bg-red-900/30";

  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold ${color}`}>
      {value}%
    </span>
  );
}
