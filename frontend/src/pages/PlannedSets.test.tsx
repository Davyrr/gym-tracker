import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { WorkoutDetail } from "@/api/types";
import { bench, makePlan, makeSet, makeWorkout, squat } from "@/test/fixtures";
import { mockApi, renderApp, testUser } from "@/test/utils";

type User = ReturnType<typeof renderApp>["user"];
type Routes = Parameters<typeof mockApi>[0];

const benchPlan = `/api/workouts/7/exercises/${bench.id}/`;

/** A fake API for one workout; `lastSets` is how many bench sets you did last time. */
function workoutApi(
  workout: Partial<WorkoutDetail> = {},
  extra: Routes = {},
  lastSets = 0,
) {
  const sets = Array.from({ length: lastSets }, () => ({
    weight_kg: "80.00",
    reps: 8,
    rpe: null,
  }));
  return mockApi({
    "GET /api/auth/me/": () => ({ body: { user: testUser } }),
    "GET /api/workouts/": () => ({ body: [] }),
    "GET /api/workouts/active/": () => ({ body: { workout: null } }),
    "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
    "GET /api/workouts/7/": () => ({ body: makeWorkout(workout) }),
    "GET /api/exercises/": (url) => {
      const q = (url.searchParams.get("q") ?? "").toLowerCase();
      return { body: [bench, squat].filter((e) => e.name.toLowerCase().includes(q)) };
    },
    [`GET /api/exercises/${bench.id}/last-performance/`]: () => ({
      body: {
        last: sets.length ? { workout_id: 3, date: "2026-12-18", sets } : null,
      },
    }),
    [`GET /api/exercises/${bench.id}/suggestion/`]: () => ({
      body: { suggestion: null },
    }),
    [`PUT ${benchPlan}`]: (_url, init) => ({
      body: makePlan(JSON.parse(String(init.body)) as { target_sets: number }),
    }),
    [`DELETE ${benchPlan}`]: () => ({ status: 204 }),
    "POST /api/workouts/7/sets/": () => ({
      status: 201,
      body: makeSet({ id: 200, order: 9 }),
    }),
    ...extra,
  });
}

const benchCard = () => screen.findByRole("region", { name: "Bench Press" });
const more = (container: HTMLElement) =>
  within(container).getByRole("button", { name: "Plan one set more" });
const less = (container: HTMLElement) =>
  within(container).getByRole("button", { name: "Plan one set less" });

async function openPlan(user: User) {
  await user.click(await screen.findByRole("button", { name: "+ Add exercise" }));
  await user.click(await screen.findByRole("button", { name: /bench press/i }));
  const dialog = screen.getByRole("dialog", { name: "Choose the number of sets" });
  await waitFor(() =>
    expect(within(dialog).getByRole("button", { name: "Add exercise" })).toBeEnabled(),
  );
  return dialog;
}

const plannedTargets = (fetchMock: ReturnType<typeof mockApi>) =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === "PUT")
    .map(([, init]) => JSON.parse(String(init?.body)) as unknown);

describe("adding an exercise", () => {
  it("starts at 3 sets for a new exercise", async () => {
    const fetchMock = workoutApi();
    const { user } = renderApp("/workouts/7");
    expect(await screen.findByText(/add your first exercise/i)).toBeInTheDocument();
    const dialog = await openPlan(user);
    expect(dialog).toHaveTextContent("3 sets");

    await user.click(more(dialog));
    await user.click(within(dialog).getByRole("button", { name: "Add exercise" }));

    const card = await benchCard();
    expect(card).toHaveTextContent("Set 1 of 4");
    expect(card).toHaveTextContent("No sets yet.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(plannedTargets(fetchMock)).toEqual([{ target_sets: 4 }]);
  });

  it("starts at the number of sets from last time", async () => {
    workoutApi({}, {}, 5);
    const { user } = renderApp("/workouts/7");
    const dialog = await openPlan(user);

    expect(dialog).toHaveTextContent("Last time: 5 sets");
    await user.click(within(dialog).getByRole("button", { name: "Add exercise" }));

    expect(await benchCard()).toHaveTextContent("Set 1 of 5");
  });

  it("can go back to pick another exercise, keeping the search", async () => {
    workoutApi();
    const { user } = renderApp("/workouts/7");
    await user.click(await screen.findByRole("button", { name: "+ Add exercise" }));
    await user.type(screen.getByLabelText("Search exercises"), "bench");
    await waitFor(() => expect(screen.queryByText("Back Squat")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: /bench press/i }));

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByRole("dialog", { name: "Choose an exercise" })).toBeVisible();
    expect(screen.getByLabelText("Search exercises")).toHaveValue("bench");
  });

  it("stays open with a message if it can't be saved", async () => {
    workoutApi({}, { [`PUT ${benchPlan}`]: () => ({ status: 500 }) });
    const { user } = renderApp("/workouts/7");
    const dialog = await openPlan(user);

    await user.click(within(dialog).getByRole("button", { name: "Add exercise" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Couldn't add the exercise",
    );
  });

  it("doesn't ask again for an exercise that's already in the workout", async () => {
    const fetchMock = workoutApi({ exercises: [makePlan()] });
    const { user } = renderApp("/workouts/7");
    await user.click(await screen.findByRole("button", { name: "+ Add exercise" }));
    const picker = screen.getByRole("dialog");
    await user.click(await within(picker).findByRole("button", { name: /bench press/i }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(plannedTargets(fetchMock)).toEqual([]);
  });
});

describe("working towards the planned sets", () => {
  it("counts up and says when you're done, but lets you do more", async () => {
    workoutApi({
      exercises: [makePlan({ target_sets: 2 })],
      sets: [makeSet({ id: 1, order: 1 })],
    });
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();
    expect(card).toHaveTextContent("Set 2 of 2");

    await user.click(within(card).getByRole("button", { name: "Log set" }));

    expect(await within(card).findByText("Done, 2 sets")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Log extra set" })).toBeEnabled();
  });

  it("saves quick taps on plus in order", async () => {
    const fetchMock = workoutApi({ exercises: [makePlan({ target_sets: 3 })] });
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    await user.click(more(card));
    await user.click(more(card));

    expect(card).toHaveTextContent("Set 1 of 5");
    await waitFor(() =>
      expect(plannedTargets(fetchMock)).toEqual([{ target_sets: 4 }, { target_sets: 5 }]),
    );
    expect(card).toHaveTextContent("Set 1 of 5");
  });

  it("goes back to the saved number if a change fails", async () => {
    workoutApi(
      { exercises: [makePlan({ target_sets: 3 })] },
      { [`PUT ${benchPlan}`]: () => ({ status: 500 }) },
    );
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    await user.click(less(card));

    expect(await within(card).findByRole("alert")).toHaveTextContent(
      "Couldn't change the number of sets",
    );
    expect(card).toHaveTextContent("Set 1 of 3");
  });

  it("stays between 1 and 20 sets", async () => {
    workoutApi({
      exercises: [
        makePlan({ target_sets: 1 }),
        makePlan({ exercise: squat.id, exercise_name: squat.name, target_sets: 20 }),
      ],
    });
    renderApp("/workouts/7");

    expect(less(await benchCard())).toBeDisabled();
    expect(more(screen.getByRole("region", { name: "Back Squat" }))).toBeDisabled();
  });

  it("can remove an exercise that has no sets", async () => {
    workoutApi({ exercises: [makePlan()] });
    const { user } = renderApp("/workouts/7");
    await user.click(await screen.findByRole("button", { name: "Remove Bench Press" }));

    expect(await screen.findByText(/add your first exercise/i)).toBeInTheDocument();
  });

  it("leaves skipped exercises and targets out of a finished workout", async () => {
    workoutApi({
      is_active: false,
      finished_at: "2026-12-21T18:00:00Z",
      exercises: [
        makePlan({ target_sets: 4 }),
        makePlan({ exercise: squat.id, exercise_name: squat.name }),
      ],
      sets: [makeSet()],
    });
    renderApp("/workouts/7");

    expect(await benchCard()).not.toHaveTextContent(/of 4/);
    expect(screen.queryByRole("region", { name: "Back Squat" })).not.toBeInTheDocument();
  });
});
