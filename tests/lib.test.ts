import { describe, expect, it } from "vitest";
import { activityByDrone, flightsByWeek, hoursByMonth, totals } from "@/lib/data/dashboard";
import { getPlan, hasFeature, PLANS } from "@/lib/plans";
import { formatDuration, safeNextPath } from "@/lib/utils";
import { signUpSchema } from "@/lib/validation/auth";

describe("safeNextPath", () => {
  it("allows same-origin paths", () => expect(safeNextPath("/app/settings")).toBe("/app/settings"));
  it("blocks open redirects", () => {
    expect(safeNextPath("https://evil.test")).toBe("/app");
    expect(safeNextPath("//evil.test")).toBe("/app");
    expect(safeNextPath("/\\evil.test")).toBe("/app");
    expect(safeNextPath(null)).toBe("/app");
  });
});

describe("plans", () => {
  it("has four tiers with the briefed prices", () => {
    expect(PLANS.map((p) => [p.tier, p.monthly])).toEqual([
      ["free", 0],
      ["pro", 9.99],
      ["professional", 24.99],
      ["teams", 59.99],
    ]);
  });
  it("gates features by tier", () => {
    expect(hasFeature("free", "missions")).toBe(false);
    expect(hasFeature("pro", "missions")).toBe(true);
    expect(hasFeature("pro", "customers")).toBe(false);
    expect(hasFeature("professional", "customers")).toBe(true);
    expect(hasFeature("professional", "multi_pilot")).toBe(false);
    expect(hasFeature("teams", "multi_pilot")).toBe(true);
  });
  it("limits free to one drone", () => expect(getPlan("free").limits.drones).toBe(1));
});

describe("dashboard metrics", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  const flights = [
    { id: "a", started_at: "2026-12-16T10:00:00Z", duration_min: 20, drone_id: "d1", location_label: null, purpose: null },
    { id: "b", started_at: "2026-12-01T10:00:00Z", duration_min: 40, drone_id: "d1", location_label: null, purpose: null },
    { id: "c", started_at: "2026-11-10T10:00:00Z", duration_min: 30, drone_id: "d2", location_label: null, purpose: null },
  ];
  it("totals", () => expect(totals(flights)).toEqual({ flights: 3, minutes: 90, average: 30 }));
  it("buckets by week", () => {
    const weeks = flightsByWeek(flights, 12, now);
    expect(weeks).toHaveLength(12);
    expect(weeks.reduce((s, w) => s + w.flights, 0)).toBe(3);
    expect(weeks.at(-1)!.flights).toBe(1);
  });
  it("hours by month", () => {
    const m = hoursByMonth(flights, 6, now);
    expect(m.at(-1)!.hours).toBe(1);
    expect(m.at(-2)!.hours).toBe(0.5);
  });
  it("activity by drone, most used first", () => {
    const a = activityByDrone({ flights, drones: [{ id: "d2", name: "B", model: "", class_mark: null, status: "active" }, { id: "d1", name: "A", model: "", class_mark: "UK0", status: "active" }] });
    expect(a.map((x) => [x.id, x.flights, x.minutes])).toEqual([["d1", 2, 60], ["d2", 1, 30]]);
  });
  it("formats durations", () => {
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(125)).toBe("2h 05m");
  });
});

describe("sign-up validation", () => {
  const base = { fullName: "A", email: "A@Example.com ", password: "abcdefghi1", pilotType: "recreational", terms: "on" };
  it("accepts valid input and normalises email", () => expect(signUpSchema.parse(base).email).toBe("a@example.com"));
  it("rejects weak passwords", () => expect(signUpSchema.safeParse({ ...base, password: "short1" }).success).toBe(false));
  it("requires terms", () => expect(signUpSchema.safeParse({ ...base, terms: undefined }).success).toBe(false));
});
