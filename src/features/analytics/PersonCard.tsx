import { Modal } from "@/components/ui/Modal";
import { usePerson } from "@/lib/data/queries";
import { usePersonRecords, usePolicy } from "@/lib/data/analysis";
import { computePersonStats } from "@/domain/analysis";
import { labelOf } from "@/domain/attendance";
import { formatDate } from "@/domain/dates";
import { isExcelLabel, LABEL_COLORS, type ExcelLabel } from "@/domain/attendance";

interface PersonCardProps {
  personId: string;
  groupId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PersonCard({ personId, groupId, open, onOpenChange }: PersonCardProps) {
  const person = usePerson(personId);
  const records = usePersonRecords(personId, groupId);
  const policy = usePolicy();

  if (!person || !records) return null;

  const stats = computePersonStats(records, policy);
  const sorted = [...records].sort((a, b) => b.meetingDate.localeCompare(a.meetingDate));

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={person.name}
    >
      <div className="flex flex-col gap-4">
        {/* Summary stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatBox label="ישיבות" value={stats.total} />
          <StatBox label="נוכחות" value={`${stats.comingPercent}%`} />
          <StatBox label="חיסורים" value={stats.absenceCount} />
          <StatBox label="רצף נוכחי" value={stats.currentUnjustifiedAbsenceStreak} />
        </div>

        {/* Breakdown */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs text-content-2">
          <div>
            <div className="text-lg font-bold text-green-600">{stats.present}</div>
            מגיע
          </div>
          <div>
            <div className="text-lg font-bold text-orange-500">{stats.late}</div>
            מאחר
          </div>
          <div>
            <div className="text-lg font-bold text-blue-500">{stats.earlyLeave}</div>
            יוצא מוקדם
          </div>
          <div>
            <div className="text-lg font-bold text-red-600">{stats.unjustifiedAbsenceCount}</div>
            חיסור לא מוצדק
          </div>
          <div>
            <div className="text-lg font-bold text-pink-500">{stats.justifiedAbsenceCount}</div>
            חיסור מוצדק
          </div>
          <div>
            <div className="text-lg font-bold text-gray-500">{stats.noAnswer}</div>
            אי מענה
          </div>
        </div>

        {/* All meetings */}
        <div>
          <h4 className="mb-2 text-sm font-medium text-content-2">כל הישיבות ({sorted.length})</h4>
          <div className="max-h-72 overflow-y-auto">
            {sorted.map((rec) => {
              const label = labelOf(rec.entry, policy);
              const chipStyle = label && isExcelLabel(label)
                ? { backgroundColor: `#${LABEL_COLORS[label as ExcelLabel].fill}`, color: `#${LABEL_COLORS[label as ExcelLabel].text}` }
                : undefined;

              return (
                <div
                  key={rec.meetingId}
                  className="flex items-center gap-2 border-b border-separator py-1.5 last:border-b-0"
                >
                  <span className="ltr text-xs text-content-3 w-20 shrink-0">
                    {formatDate(rec.meetingDate)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs text-content-2">
                    {rec.meetingName ?? ""}
                  </span>
                  {label && chipStyle ? (
                    <span
                      className="rounded-full px-2 py-0.5 text-xs font-medium shrink-0"
                      style={chipStyle}
                    >
                      {label}
                    </span>
                  ) : (
                    <span className="text-xs text-content-3 shrink-0">—</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-field bg-surface-2 p-3 text-center">
      <div className="text-xl font-bold">{value}</div>
      <div className="text-xs text-content-3">{label}</div>
    </div>
  );
}
