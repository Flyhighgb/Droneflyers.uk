import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BETA_ALL_FEATURES_FREE, hasFeature, planLabel } from "@/lib/plans";

describe("free beta", () => {
  it("labels every account as the free beta while it is on", () => {
    expect(BETA_ALL_FEATURES_FREE).toBe(true);
    expect(planLabel("free")).toBe("Free beta");
    expect(planLabel("teams")).toBe("Free beta");
  });

  it("the database gives everyone the top tier during the beta, so every feature unlocks", () => {
    const sql = readFileSync("supabase/migrations/20261218000100_free_beta.sql", "utf8");
    expect(sql).toMatch(/when public\.beta_all_features\(\) then 'teams'::plan_tier/);
    expect(hasFeature("teams", "documents")).toBe(true);
    expect(hasFeature("teams", "multi_pilot")).toBe(true);
  });
});
