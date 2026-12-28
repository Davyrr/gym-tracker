import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { WorkoutDetail } from "@/api/types";
import { bench, makeSet, makeWorkout } from "@/test/fixtures";
import { mockApi, renderApp, testUser } from "@/test/utils";

function workoutApi(
  initial: Partial<WorkoutDetail> = {},
  extra: Parameters<typeof mockApi>[0] = {},
) {
  let workout = makeWorkout({
    sets: [makeSet({ id: 1 }), makeSet({ id: 2, order: 2 })],
    ...initial,
  });
  return mockApi({
    "GET /api/auth/me/": () => ({ body: { user: testUser } }),
    "GET /api/workouts/": () => ({ body: [] }),
    "GET /api/workouts/active/": () => ({ body: { workout: null } }),
    [`GET /api/exercises/${bench.id}/suggestion/`]: () => ({
      body: { suggestion: null },
    }),
    [`GET /api/exercises/${bench.id}/last-performance/`]: () => ({
      body: { last: null },
    }),
    "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
    "GET /api/workouts/7/": () => ({ body: workout }),
    "PATCH /api/workouts/7/": (_url, init) => {
      workout = {
        ...workout,
        ...(JSON.parse(String(init.body)) as Partial<WorkoutDetail>),
      };
      return { body: workout };
    },
    "POST /api/workouts/7/finish/": () => {
      workout = {
        ...workout,
        is_active: false,
        finished_at: "2026-12-21T18:00:00Z",
        duration_seconds: 55 * 60,
      };
      return { body: workout };
    },
    "DELETE /api/workouts/7/": () => ({ status: 204 }),
    ...extra,
  });
}

const calls = (fetchMock: ReturnType<typeof mockApi>, method: string) =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === method)
    .map(([url, init]) => [
      String(url),
      init?.body ? JSON.parse(String(init.body)) : null,
    ]);

describe("finishing a workout", () => {
  it("saves the notes, finishes, and shows a summary", async () => {
    const fetchMock = workoutApi();
    const { user } = renderApp("/workouts/7");

    await user.type(await screen.findByLabelText(/notes/i), "  Felt strong  ");
    await user.click(screen.getByRole("button", { name: "Finish workout" }));

    expect(await screen.findByRole("heading", { name: "Workout" })).toBeInTheDocument();
    expect(screen.getByLabelText("Workout summary")).toHaveTextContent(
      "55 min · 2 sets · 1,280 kg",
    );
    expect(screen.getByText("Felt strong")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log set" })).not.toBeInTheDocument();
    expect(calls(fetchMock, "PATCH")).toEqual([
      ["/api/workouts/7/", { notes: "Felt strong" }],
    ]);
    expect(calls(fetchMock, "POST")).toEqual([["/api/workouts/7/finish/", null]]);
  });

  it("skips saving notes when there are none", async () => {
    const fetchMock = workoutApi();
    const { user } = renderApp("/workouts/7");

    await user.click(await screen.findByRole("button", { name: "Finish workout" }));

    await screen.findByLabelText("Workout summary");
    expect(calls(fetchMock, "PATCH")).toEqual([]);
  });

  it("can't finish without any sets", async () => {
    workoutApi({ sets: [] });
    renderApp("/workouts/7");

    expect(await screen.findByRole("button", { name: "Finish workout" })).toBeDisabled();
    expect(screen.getByText("Log at least one set to finish.")).toBeInTheDocument();
  });

  it("shows an error if finishing fails", async () => {
    workoutApi(
      {},
      {
        "POST /api/workouts/7/finish/": () => ({ status: 500, body: { detail: "Oops" } }),
      },
    );
    const { user } = renderApp("/workouts/7");

    await user.click(await screen.findByRole("button", { name: "Finish workout" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't finish the workout",
    );
    expect(
      screen.getByRole("heading", { name: "Workout in progress" }),
    ).toBeInTheDocument();
  });
});

describe("discarding a workout", () => {
  it("asks first, then deletes and goes back to the dashboard", async () => {
    const fetchMock = workoutApi();
    const { user } = renderApp("/workouts/7");

    await user.click(await screen.findByRole("button", { name: "Discard workout" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "Discard this workout and its 2 sets?",
    );
    expect(calls(fetchMock, "DELETE")).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Yes, discard" }));

    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("/dashboard"),
    );
    expect(calls(fetchMock, "DELETE")).toEqual([["/api/workouts/7/", null]]);
  });

  it("keeps the workout if you change your mind", async () => {
    const fetchMock = workoutApi();
    const { user } = renderApp("/workouts/7");

    await user.click(await screen.findByRole("button", { name: "Discard workout" }));
    await user.click(screen.getByRole("button", { name: "Keep it" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(calls(fetchMock, "DELETE")).toEqual([]);
  });
});
