import { entryFromLabel, type AttendanceEntry } from "./attendance";
import { normalizeName, areNamesSimilar } from "@/lib/text";

export interface ParsedSheet {
  sheetName: string;
  meetings: ParsedMeeting[];
  people: ParsedPerson[];
  unrecognizedValues: UnrecognizedValue[];
}

export interface ParsedMeeting {
  name: string;
  date: string | null;
  columnIndex: number;
}

export interface ParsedPerson {
  name: string;
  normalizedName: string;
  attendance: Map<number, CellResult>;
}

export interface CellResult {
  raw: string;
  entry: AttendanceEntry | null;
}

export interface UnrecognizedValue {
  value: string;
  person: string;
  meeting: string;
  row: number;
  col: number;
}

export interface SimilarNamePair {
  name1: string;
  name2: string;
  source: "within" | "existing";
}

export interface ImportPreview {
  sheets: ParsedSheet[];
  similarNames: SimilarNamePair[];
  duplicateMeetings: Array<{ sheetName: string; meetingName: string }>;
}

const LEGEND_MARKER = /^מקרא/;

export function tryExtractDate(headerValue: string): string | null {
  const clean = headerValue.trim();

  // "5.3.2026" or "12.3.2026" or "26.2.26"
  const dotDate = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/.exec(clean);
  if (dotDate) {
    const [, d, m, y] = dotDate;
    const year = y!.length === 2 ? `20${y}` : y!;
    return `${year}-${m!.padStart(2, "0")}-${d!.padStart(2, "0")}`;
  }

  // "חזרה 25/2" or "ישיבה 5/3"
  const slashDate = /(\d{1,2})[/.](\d{1,2})/.exec(clean);
  if (slashDate) {
    const [, d, m] = slashDate;
    return null; // year is unknown, return null to ask the user
  }

  return null;
}

export async function parseExcelFile(file: File): Promise<ParsedSheet[]> {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const buffer = await file.arrayBuffer();
  await workbook.xlsx.load(buffer);

  const sheets: ParsedSheet[] = [];

  for (const worksheet of workbook.worksheets) {
    const sheet = parseSheet(worksheet);
    if (sheet) sheets.push(sheet);
  }

  return sheets;
}

function parseSheet(worksheet: { name: string; rowCount: number; columnCount: number; getRow: (n: number) => { getCell: (n: number) => { value: unknown } } }): ParsedSheet | null {
  const sheetName = worksheet.name;
  if (worksheet.rowCount < 2 || worksheet.columnCount < 2) return null;

  // Row 1: header
  const headerRow = worksheet.getRow(1);
  const firstCell = String(headerRow.getCell(1).value ?? "").trim();
  if (firstCell !== "שם") return null;

  // Parse meeting names from header
  const meetings: ParsedMeeting[] = [];
  for (let c = 2; c <= worksheet.columnCount; c++) {
    const val = headerRow.getCell(c).value;
    if (val === null || val === undefined) continue;
    const name = String(val).trim();
    if (!name) continue;
    meetings.push({
      name,
      date: tryExtractDate(name),
      columnIndex: c,
    });
  }

  if (meetings.length === 0) return null;

  // Find legend row
  let legendStart = worksheet.rowCount + 1;
  for (let r = 2; r <= worksheet.rowCount; r++) {
    const cell = worksheet.getRow(r).getCell(1);
    const val = String(cell.value ?? "").trim();
    if (LEGEND_MARKER.test(val)) {
      legendStart = r;
      break;
    }
  }

  // Parse people rows
  const people: ParsedPerson[] = [];
  const unrecognizedValues: UnrecognizedValue[] = [];

  for (let r = 2; r < legendStart; r++) {
    const row = worksheet.getRow(r);
    const nameCell = row.getCell(1).value;
    const name = String(nameCell ?? "").trim();
    if (!name) continue; // skip empty rows

    const attendance = new Map<number, CellResult>();
    for (const meeting of meetings) {
      const cellValue = row.getCell(meeting.columnIndex).value;
      const raw = String(cellValue ?? "").trim();

      if (!raw) {
        attendance.set(meeting.columnIndex, { raw: "", entry: { status: "unset" } });
        continue;
      }

      const entry = entryFromLabel(raw);
      attendance.set(meeting.columnIndex, { raw, entry });

      if (entry === null) {
        unrecognizedValues.push({
          value: raw,
          person: name,
          meeting: meeting.name,
          row: r,
          col: meeting.columnIndex,
        });
      }
    }

    people.push({
      name,
      normalizedName: normalizeName(name),
      attendance,
    });
  }

  return { sheetName, meetings, people, unrecognizedValues };
}

export function findSimilarNames(
  sheets: ParsedSheet[],
  existingNames: string[],
): SimilarNamePair[] {
  const pairs: SimilarNamePair[] = [];
  const seen = new Set<string>();

  // All imported names across sheets
  const allImported = new Map<string, string>();
  for (const sheet of sheets) {
    for (const person of sheet.people) {
      allImported.set(person.normalizedName, person.name);
    }
  }

  // Within imported names
  const importedList = [...allImported.entries()];
  for (let i = 0; i < importedList.length; i++) {
    for (let j = i + 1; j < importedList.length; j++) {
      const [norm1, name1] = importedList[i]!;
      const [norm2, name2] = importedList[j]!;
      if (norm1 !== norm2 && areNamesSimilar(name1, name2)) {
        const key = [name1, name2].sort().join("|");
        if (!seen.has(key)) {
          seen.add(key);
          pairs.push({ name1, name2, source: "within" });
        }
      }
    }
  }

  // Against existing names
  for (const existing of existingNames) {
    const normExisting = normalizeName(existing);
    for (const [normImported, importedName] of allImported) {
      if (normExisting === normImported) continue; // exact match, not similar
      if (areNamesSimilar(existing, importedName)) {
        const key = [existing, importedName].sort().join("|");
        if (!seen.has(key)) {
          seen.add(key);
          pairs.push({ name1: existing, name2: importedName, source: "existing" });
        }
      }
    }
  }

  return pairs;
}

export function findDuplicateMeetings(
  sheets: ParsedSheet[],
  existingMeetings: Array<{ groupName: string; meetingName: string }>,
): Array<{ sheetName: string; meetingName: string }> {
  const dupes: Array<{ sheetName: string; meetingName: string }> = [];

  for (const sheet of sheets) {
    for (const meeting of sheet.meetings) {
      const exists = existingMeetings.some(
        (em) => em.groupName === sheet.sheetName && em.meetingName === meeting.name,
      );
      if (exists) {
        dupes.push({ sheetName: sheet.sheetName, meetingName: meeting.name });
      }
    }
  }

  return dupes;
}
