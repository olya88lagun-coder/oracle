import { describe, expect, test } from "vitest";
import { SOLAR_PATH } from "@/app/natalnaya-karta/solyar/content";
import { ECLIPSE_PATH } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import { homeNavigationGoal } from "./HomeNavigationAnalytics";

describe("homepage navigation events", () => {
  test("identifies fixed destinations by area", () => {
    expect(homeNavigationGoal("/lila", "catalog")).toEqual({ goal: "home_practice_click", params: { practice: "lila", area: "catalog" } });
    expect(homeNavigationGoal("/sovmestimost", "intent")).toEqual({ goal: "home_practice_click", params: { practice: "compat", area: "intent" } });
    expect(homeNavigationGoal("/arkan-2027", "seasonal")).toEqual({ goal: "home_year_click", params: { practice: "year_arcana" } });
    expect(homeNavigationGoal("/luna-segodnya", "daily")).toEqual({ goal: "home_daily_click", params: { practice: "moon" } });
    expect(homeNavigationGoal("/taro/karta-dnya", "daily")).toEqual({ goal: "home_daily_click", params: { practice: "taro_day" } });
  });

  test("counts eclipse entry points without mixing in arcana clicks, queries or unrelated links", () => {
    for (const area of ["catalog", "seasonal", "search", "menu", "observatory"] as const) {
      expect(homeNavigationGoal(ECLIPSE_PATH, area)).toEqual({ goal: "home_practice_click", params: { practice: "eclipse", area } });
    }
    expect(homeNavigationGoal(ECLIPSE_PATH + "?date=2000-01-01", "search")).toBeNull();
    expect(homeNavigationGoal("/natalnaya-karta", "observatory")).toBeNull();
    expect(homeNavigationGoal("/lila", "menu")).toBeNull();
  });

  test("tracks only the fixed solar link and keeps its placement separate from seasonal clicks", () => {
    for (const area of ["highlight", "menu", "search"] as const) {
      expect(homeNavigationGoal(SOLAR_PATH, area)).toEqual({ goal: "home_practice_click", params: { practice: "solar", area } });
      expect(homeNavigationGoal(SOLAR_PATH + "?city=test", area)).toBeNull();
    }
    expect(homeNavigationGoal(SOLAR_PATH, "seasonal")).toBeNull();
    expect(homeNavigationGoal("/arkan-2027", "highlight")).toBeNull();
  });

  test("ignores unknown destinations and unexpected data", () => {
    expect(homeNavigationGoal("/matrica-sudby?date=2000-01-01", "catalog")).toBeNull();
    expect(homeNavigationGoal("https://other.example/", "intent")).toBeNull();
    expect(homeNavigationGoal("/lila", "daily")).toBeNull();
    expect(homeNavigationGoal("constructor", "catalog")).toBeNull();
  });
});
