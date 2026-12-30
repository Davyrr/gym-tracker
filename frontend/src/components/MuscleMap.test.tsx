import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { makeSet, makeWorkout } from "@/test/fixtures";
import { mockApi, renderApp, testUser } from "@/test/utils";

function dashboardApi(muscles: unknown) {
  mockApi({
    "GET /api/auth/me/": () => ({ body: { user: testUser } }),
    "GET /api/workouts/": () => ({ body: [] }),
    "GET /api/workouts/active/": () => ({ body: { workout: null } }),
    "GET /api/muscles/week/": () => (muscles ? { body: { muscles } } : { status: 500 }),
  });
}

describe("muscles on the dashboard", () => {
  it("lists this week's sets per muscle", async () => {
    dashboardApi([
      { muscle_group: "chest", label: "Chest", sets: 6 },
      { muscle_group: "quads", label: "Quads", sets: 1 },
    ]);
    renderApp("/dashboard");

    const section = await screen.findByRole("region", {
      name: "Muscles trained this week",
    });
    expect(await within(section).findByText("Chest")).toBeInTheDocument();
    expect(section).toHaveTextContent("Chest 6 sets");
    expect(section).toHaveTextContent("Quads 1 set");
  });

  it("says so when nothing was trained yet", async () => {
    dashboardApi([]);
    renderApp("/dashboard");
    expect(await screen.findByText(/Nothing yet since Monday/)).toBeInTheDocument();
  });

  it("shows an error when it can't be loaded", async () => {
    dashboardApi(null);
    renderApp("/dashboard");
    expect(
      await screen.findByText("Couldn't load this week's muscles."),
    ).toBeInTheDocument();
  });
});

it("shows the muscles a finished workout trained", async () => {
  mockApi({
    "GET /api/auth/me/": () => ({ body: { user: testUser } }),
    "GET /api/workouts/7/": () => ({
      body: makeWorkout({
        is_active: false,
        finished_at: "2026-12-21T18:00:00Z",
        sets: [makeSet({ id: 1 }), makeSet({ id: 2, order: 2 })],
      }),
    }),
    "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
  });
  renderApp("/workouts/7");

  const section = await screen.findByRole("region", { name: "Muscles trained" });
  expect(section).toHaveTextContent("Chest 2 sets");
});
