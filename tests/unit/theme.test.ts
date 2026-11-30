import { beforeEach, describe, expect, it } from "vitest";

import { THEME_STORAGE_KEY, readStoredPreference, resolveTheme } from "@/lib/theme";

describe("resolveTheme", () => {
  it('"בהיר" ו"כהה" מתעלמים מהעדפת המערכת', () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it('"לפי המערכת" עוקב אחרי העדפת המערכת', () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});

describe("readStoredPreference", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("בלי ערך שמור — לפי המערכת", () => {
    expect(readStoredPreference()).toBe("system");
  });

  it("קורא ערך שמור תקין", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    expect(readStoredPreference()).toBe("dark");
  });

  it("ערך שמור פסול לא מפיל ולא נבחר", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "neon");
    expect(readStoredPreference()).toBe("system");
  });
});
