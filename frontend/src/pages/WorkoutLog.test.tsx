import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { bench, makeSet, makeWorkout, squat } from "@/test/fixtures";
import { mockApi, renderApp, testUser } from "@/test/utils";

const me = { "GET /api/auth/me/": () => ({ body: { user: testUser } }) };
const library = {
  "GET /api/exercises/": (url: URL) => {
    const q = (url.searchParams.get("q") ?? "").toLowerCase();
    return { body: [bench, squat].filter((e) => e.name.toLowerCase().includes(q)) };
  },
};

describe("starting a workout", () => {
  it("starts a workout from the dashboard and opens it", async () => {
    const fetchMock = mockApi({
      ...me,
      "GET /api/workouts/": () => ({ body: [] }),
      "GET /api/workouts/active/": () => ({ body: { workout: null } }),
      "POST /api/workouts/": () => ({ status: 201, body: makeWorkout() }),
    });
    const { user } = renderApp("/dashboard");

    await user.click(await screen.findByRole("button", { name: "Start workout" }));

    expect(
      await screen.findByRole("heading", { name: "Workout in progress" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/workouts/7");
    // The new workout came from the POST, so no extra GET was needed.
    expect(fetchMock.mock.calls.some(([u]) => String(u) === "/api/workouts/7/")).toBe(
      false,
    );
  });

  it("goes to the workout already in progress if the API says there is one", async () => {
    mockApi({
      ...me,
      "GET /api/workouts/": () => ({ body: [] }),
      "GET /api/workouts/active/": () => ({ body: { workout: null } }),
      "POST /api/workouts/": () => ({
        status: 409,
        body: { detail: "You already have a workout in progress.", active_workout_id: 3 },
      }),
      "GET /api/workouts/3/records/": () => ({ body: { records: [] } }),
      "GET /api/workouts/3/": () => ({ body: makeWorkout({ id: 3 }) }),
    });
    const { user } = renderApp("/dashboard");

    await user.click(await screen.findByRole("button", { name: "Start workout" }));

    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("/workouts/3"),
    );
  });

  it("offers to resume a workout in progress", async () => {
    const active = makeWorkout({ sets: [makeSet(), makeSet({ id: 101, order: 2 })] });
    mockApi({
      ...me,
      "GET /api/workouts/": () => ({ body: [] }),
      "GET /api/workouts/active/": () => ({ body: { workout: active } }),
      "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
      "GET /api/workouts/7/": () => ({ body: active }),
    });
    const { user } = renderApp("/dashboard");

    const resume = await screen.findByRole("link", { name: /resume workout/i });
    expect(resume).toHaveTextContent("2 sets logged");
    expect(
      screen.queryByRole("button", { name: "Start workout" }),
    ).not.toBeInTheDocument();

    await user.click(resume);
    expect(
      await screen.findByRole("region", { name: "Bench Press" }),
    ).toBeInTheDocument();
  });
});

describe("workout screen", () => {
  it("shows logged sets grouped by exercise", async () => {
    mockApi({
      ...me,
      "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
      "GET /api/workouts/7/": () => ({
        body: makeWorkout({
          sets: [
            makeSet({ id: 1, order: 1, weight_kg: "82.50", reps: 6, rpe: "8.5" }),
            makeSet({ id: 2, order: 2, exercise: squat.id, exercise_name: squat.name }),
          ],
        }),
      }),
    });
    renderApp("/workouts/7");

    const benchCard = await screen.findByRole("region", { name: "Bench Press" });
    expect(benchCard).toHaveTextContent("82.5 kg × 6 @ 8.5");
    expect(screen.getByRole("region", { name: "Back Squat" })).toBeInTheDocument();
  });

  it("adds an exercise with the picker", async () => {
    mockApi({
      ...me,
      ...library,
      "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
      "GET /api/workouts/7/": () => ({ body: makeWorkout() }),
    });
    const { user } = renderApp("/workouts/7");

    expect(await screen.findByText(/add your first exercise/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "+ Add exercise" }));

    const picker = await screen.findByRole("dialog", { name: "Choose an exercise" });
    await user.type(within(picker).getByLabelText("Search exercises"), "squat");
    await waitFor(() =>
      expect(within(picker).queryByText("Bench Press")).not.toBeInTheDocument(),
    );
    await user.click(within(picker).getByRole("button", { name: /back squat/i }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Back Squat" })).toHaveTextContent(
      "No sets yet.",
    );
  });

  it("closes the picker with Escape", async () => {
    mockApi({
      ...me,
      ...library,
      "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
      "GET /api/workouts/7/": () => ({ body: makeWorkout() }),
    });
    const { user } = renderApp("/workouts/7");

    await user.click(await screen.findByRole("button", { name: "+ Add exercise" }));
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not offer to add exercises to a finished workout", async () => {
    mockApi({
      ...me,
      "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
      "GET /api/workouts/7/": () => ({
        body: makeWorkout({
          is_active: false,
          finished_at: "2026-12-21T18:00:00Z",
          sets: [makeSet()],
        }),
      }),
    });
    renderApp("/workouts/7");

    expect(await screen.findByRole("heading", { name: "Workout" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "+ Add exercise" }),
    ).not.toBeInTheDocument();
  });

  it("shows a message for a workout that doesn't exist", async () => {
    mockApi({
      ...me,
      "GET /api/workouts/999/records/": () => ({ body: { records: [] } }),
      "GET /api/workouts/999/": () => ({ status: 404, body: { detail: "Not found." } }),
    });
    renderApp("/workouts/999");
    expect(await screen.findByText("Workout not found.")).toBeInTheDocument();
  });
});
