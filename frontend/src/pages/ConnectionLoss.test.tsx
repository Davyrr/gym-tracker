import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { bench, makeSet, makeWorkout } from "@/test/fixtures";
import { mockApi, renderApp, testUser } from "@/test/utils";

const me = { "GET /api/auth/me/": () => ({ body: { user: testUser } }) };
const serverError = { status: 502, body: null };

describe("losing the connection at the gym", () => {
  it("keeps showing the workout when a refresh fails", async () => {
    let online = true;
    mockApi({
      ...me,
      "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
      "GET /api/workouts/7/": () =>
        online ? { body: makeWorkout({ sets: [makeSet()] }) } : serverError,
      [`GET /api/exercises/${bench.id}/suggestion/`]: () => ({
        body: { suggestion: null },
      }),
      [`GET /api/exercises/${bench.id}/last-performance/`]: () => ({
        body: { last: null },
      }),
    });
    const { queryClient } = renderApp("/workouts/7");
    await screen.findByRole("region", { name: "Bench Press" });

    online = false;
    await queryClient.invalidateQueries({ queryKey: ["workouts", 7] });

    await waitFor(() =>
      expect(queryClient.getQueryState(["workouts", 7])?.status).toBe("error"),
    );
    expect(screen.getByRole("region", { name: "Bench Press" })).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load this workout.")).not.toBeInTheDocument();
  });

  it("says so when the exercise picker can't load", async () => {
    mockApi({
      ...me,
      "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
      "GET /api/workouts/7/": () => ({ body: makeWorkout() }),
      "GET /api/exercises/": () => serverError,
    });
    const { user } = renderApp("/workouts/7");

    await user.click(await screen.findByRole("button", { name: "+ Add exercise" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load exercises");
  });
});
