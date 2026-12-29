import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { WorkoutSummary } from "@/api/types";
import { makeWorkout } from "@/test/fixtures";
import { mockApi, renderApp, testUser } from "@/test/utils";

function summary(overrides: Partial<WorkoutSummary>): WorkoutSummary {
  return {
    id: 1,
    date: "2026-12-21",
    notes: "",
    started_at: "2026-12-21T17:00:00Z",
    finished_at: "2026-12-21T17:55:00Z",
    duration_seconds: 55 * 60,
    set_count: 12,
    total_volume: "4820.00",
    exercise_names: ["Bench Press", "Back Squat"],
    ...overrides,
  };
}

function historyApi(workouts: WorkoutSummary[]) {
  return mockApi({
    "GET /api/auth/me/": () => ({ body: { user: testUser } }),
    "GET /api/workouts/": () => ({ body: workouts }),
    "GET /api/workouts/active/": () => ({ body: { workout: null } }),
    "GET /api/workouts/1/records/": () => ({ body: { records: [] } }),
    "GET /api/workouts/1/": () => ({
      body: makeWorkout({ id: 1, is_active: false, finished_at: "2026-12-21T17:55:00Z" }),
    }),
  });
}

describe("history page", () => {
  it("lists finished workouts with their details", async () => {
    historyApi([
      summary({ id: 1, notes: "Felt strong" }),
      summary({ id: 2, date: "2026-12-18", set_count: 1, duration_seconds: 75 * 60 }),
      summary({ id: 3, finished_at: null, duration_seconds: null }), // in progress
    ]);
    renderApp("/history");

    expect(await screen.findByText("2 workouts")).toBeInTheDocument();
    const items = within(screen.getByRole("list")).getAllByRole("link");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Mon 21 Dec");
    expect(items[0]).toHaveTextContent("55 min · 12 sets");
    expect(items[0]).not.toHaveTextContent("kg");
    expect(items[0]).toHaveTextContent("Bench Press, Back Squat");
    expect(items[0]).toHaveTextContent("Felt strong");
    expect(items[1]).toHaveTextContent("1 h 15 min · 1 set");
  });

  it("opens a workout when you tap it", async () => {
    historyApi([summary({ id: 1 })]);
    const { user } = renderApp("/history");

    await user.click(await screen.findByRole("link", { name: /Mon 21 Dec/ }));

    expect(await screen.findByLabelText("Workout summary")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/workouts/1");
  });

  it("explains the empty state", async () => {
    historyApi([]);
    renderApp("/history");
    expect(await screen.findByText(/no finished workouts yet/i)).toBeInTheDocument();
  });

  it("is in the navigation, and the dashboard links to all workouts", async () => {
    historyApi(Array.from({ length: 7 }, (_, i) => summary({ id: i + 1 })));
    const { user } = renderApp("/dashboard");

    await user.click(await screen.findByRole("link", { name: "See all 7 workouts" }));
    expect(await screen.findByRole("heading", { name: "History" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "History" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
