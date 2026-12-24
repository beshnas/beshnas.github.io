import { describe, expect, it } from "vitest";
import { getCurrentPeriodKey } from "./db";

describe("weekly period reset", () => {
  it("keeps Thursday morning in the previous period", () => {
    expect(getCurrentPeriodKey(new Date("2026-12-24T07:30:00.000Z"))).toBe("2026-12-17");
  });

  it("starts a new period at Thursday noon in Tehran", () => {
    expect(getCurrentPeriodKey(new Date("2026-12-24T08:30:00.000Z"))).toBe("2026-12-24");
  });

  it("keeps the current Thursday period through the following days", () => {
    expect(getCurrentPeriodKey(new Date("2026-12-27T08:30:00.000Z"))).toBe("2026-12-24");
  });
});
