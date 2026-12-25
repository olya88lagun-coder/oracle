import { describe, expect, test } from "vitest";
import { homeNavigationGoal } from "./HomeNavigationAnalytics";

describe("homepage navigation events", () => {
  test("identifies fixed destinations by area", () => {
    expect(homeNavigationGoal("/lila", "catalog")).toEqual({ goal: "home_practice_click", params: { practice: "lila", area: "catalog" } });
    expect(homeNavigationGoal("/sovmestimost", "intent")).toEqual({ goal: "home_practice_click", params: { practice: "compat", area: "intent" } });
    expect(homeNavigationGoal("/arkan-2027", "seasonal")).toEqual({ goal: "home_year_click", params: { practice: "year_arcana" } });
    expect(homeNavigationGoal("/luna-segodnya", "daily")).toEqual({ goal: "home_daily_click", params: { practice: "moon" } });
    expect(homeNavigationGoal("/taro/karta-dnya", "daily")).toEqual({ goal: "home_daily_click", params: { practice: "taro_day" } });
  });

  test("ignores unknown destinations and unexpected data", () => {
    expect(homeNavigationGoal("/matrica-sudby?date=2000-01-01", "catalog")).toBeNull();
    expect(homeNavigationGoal("https://other.example/", "intent")).toBeNull();
    expect(homeNavigationGoal("/lila", "daily")).toBeNull();
    expect(homeNavigationGoal("constructor", "catalog")).toBeNull();
  });
});
