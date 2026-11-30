import {
  EXCEL_LABELS,
  LABEL_COLORS,
  labelOf,
  type AttendanceEntry,
  type ExcelLabel,
  type PolicySettings,
} from "./attendance";
import type { MeetingRow, PersonRow } from "@/lib/supabase/database.types";

export interface ExportMeeting {
  meeting: MeetingRow;
  attendance: Array<{
    personId: string;
    entry: AttendanceEntry;
  }>;
}

export interface ExportData {
  groupName: string;
  meetings: ExportMeeting[];
  people: PersonRow[];
  policy: PolicySettings;
}

export async function exportHistoryToExcel(data: ExportData): Promise<Blob> {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(data.groupName);

  const { meetings, people, policy } = data;
  if (meetings.length === 0 || people.length === 0) {
    const buf = await workbook.xlsx.writeBuffer();
    return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  const sortedMeetings = [...meetings].sort(
    (a, b) => a.meeting.date.localeCompare(b.meeting.date) || a.meeting.created_at.localeCompare(b.meeting.created_at),
  );

  // Header row: "שם" + meeting names
  const headerRow = sheet.addRow([
    "שם",
    ...sortedMeetings.map((m) => m.meeting.name),
  ]);
  headerRow.font = { bold: true, name: "Rubik", size: 11 };
  headerRow.alignment = { horizontal: "center", vertical: "middle" };
  sheet.getColumn(1).width = 20;
  for (let i = 2; i <= sortedMeetings.length + 1; i++) {
    sheet.getColumn(i).width = 18;
  }

  // Build a person→meeting attendance map
  const attendanceMap = new Map<string, Map<string, AttendanceEntry>>();
  for (const em of sortedMeetings) {
    for (const a of em.attendance) {
      let personMap = attendanceMap.get(a.personId);
      if (!personMap) {
        personMap = new Map();
        attendanceMap.set(a.personId, personMap);
      }
      personMap.set(em.meeting.id, a.entry);
    }
  }

  // Data rows: one per person
  for (const person of people) {
    const personAttendance = attendanceMap.get(person.id);
    const values: string[] = [person.name];
    for (const em of sortedMeetings) {
      const entry = personAttendance?.get(em.meeting.id);
      if (!entry || entry.status === "unset") {
        values.push("");
      } else {
        const label = entry.source_label || labelOf(entry, policy);
        values.push(label);
      }
    }
    const row = sheet.addRow(values);
    row.alignment = { horizontal: "center", vertical: "middle" };
    row.getCell(1).alignment = { horizontal: "right", vertical: "middle" };

    // Apply colors to each attendance cell
    for (let col = 2; col <= sortedMeetings.length + 1; col++) {
      const cellValue = row.getCell(col).value as string;
      if (cellValue && isExcelLabel(cellValue)) {
        const colors = LABEL_COLORS[cellValue as ExcelLabel];
        row.getCell(col).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: `FF${colors.fill}` },
        };
        row.getCell(col).font = {
          name: "Rubik",
          size: 10,
          color: { argb: `FF${colors.text}` },
        };
      }
    }
  }

  // Add an empty row then the legend
  sheet.addRow([]);
  const legendHeader = sheet.addRow(["מקרא:"]);
  legendHeader.font = { bold: true, name: "Rubik", size: 11 };

  for (const label of EXCEL_LABELS) {
    const colors = LABEL_COLORS[label];
    const row = sheet.addRow([label]);
    row.getCell(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: `FF${colors.fill}` },
    };
    row.getCell(1).font = {
      name: "Rubik",
      size: 10,
      color: { argb: `FF${colors.text}` },
    };
  }

  // RTL sheet
  sheet.views = [{ rightToLeft: true }];

  const buf = await workbook.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

function isExcelLabel(value: string): value is ExcelLabel {
  return (EXCEL_LABELS as readonly string[]).includes(value);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
