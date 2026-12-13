import assert from "node:assert/strict";
import test from "node:test";
import { normalizeStoredCalendarDate } from "./calendarDates.js";

test("normalizes model-style month-first dates before calendar display", () => {
  assert.equal(normalizeStoredCalendarDate("December 19, 2026"), "2026-12-19");
});

test("normalizes ordinal day-first dates before calendar display", () => {
  assert.equal(normalizeStoredCalendarDate("19th of December, 2026"), "2026-12-19");
});

test("preserves ISO dates and leaves invalid text untouched", () => {
  assert.equal(normalizeStoredCalendarDate("2026-12-19"), "2026-12-19");
  assert.equal(normalizeStoredCalendarDate("31st of February, 2026"), "31st of February, 2026");
});
