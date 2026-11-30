import { describe, it, expect } from "vitest";
import { tryExtractDate, findSimilarNames, findDuplicateMeetings, type ParsedSheet, type ParsedPerson, type ParsedMeeting } from "@/domain/excel-import";

describe("tryExtractDate", () => {
  it("parses d.m.yyyy", () => {
    expect(tryExtractDate("5.3.2026")).toBe("2026-03-05");
  });

  it("parses dd.mm.yyyy", () => {
    expect(tryExtractDate("12.03.2026")).toBe("2026-03-12");
  });

  it("parses d.m.yy (2-digit year)", () => {
    expect(tryExtractDate("26.2.26")).toBe("2026-02-26");
  });

  it("returns null for event name", () => {
    expect(tryExtractDate("קמחא דפסחא")).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(tryExtractDate("")).toBeNull();
  });

  it("returns null for partial date without year", () => {
    expect(tryExtractDate("חזרה 25/2")).toBeNull();
  });
});

function makeSheet(name: string, people: string[], meetings: string[] = ["m1"]): ParsedSheet {
  return {
    sheetName: name,
    meetings: meetings.map((m, i) => ({ name: m, date: null, columnIndex: i + 2 })),
    people: people.map((p) => ({
      name: p,
      normalizedName: p.toLowerCase().replace(/\s+/g, " ").trim(),
      attendance: new Map(),
    })),
    unrecognizedValues: [],
  };
}

describe("findSimilarNames", () => {
  it("detects similar names within imported data", () => {
    const sheet = makeSheet("test", ["אבי כהן", "אבי כוהן"]);
    const result = findSimilarNames([sheet], []);
    expect(result.length).toBeGreaterThanOrEqual(1);
    expect(result[0]!.source).toBe("within");
  });

  it("detects similar names against existing", () => {
    const sheet = makeSheet("test", ["דני לוי"]);
    const result = findSimilarNames([sheet], ["דני לווי"]);
    expect(result.length).toBeGreaterThanOrEqual(1);
    expect(result[0]!.source).toBe("existing");
  });

  it("does not flag exact matches as similar", () => {
    const sheet = makeSheet("test", ["דני לוי"]);
    const result = findSimilarNames([sheet], ["דני לוי"]);
    expect(result).toHaveLength(0);
  });
});

describe("findDuplicateMeetings", () => {
  it("finds meetings that already exist", () => {
    const sheet = makeSheet("מליאה", ["אדם"], ["5.3.2026"]);
    const result = findDuplicateMeetings(
      [sheet],
      [{ groupName: "מליאה", meetingName: "5.3.2026" }],
    );
    expect(result).toHaveLength(1);
    expect(result[0]!.sheetName).toBe("מליאה");
  });

  it("does not flag meetings in different groups", () => {
    const sheet = makeSheet("מליאה", ["אדם"], ["5.3.2026"]);
    const result = findDuplicateMeetings(
      [sheet],
      [{ groupName: "דוברות", meetingName: "5.3.2026" }],
    );
    expect(result).toHaveLength(0);
  });
});
