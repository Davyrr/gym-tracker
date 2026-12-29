import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { NewRecord, WorkoutSet } from "@/api/types";
import { bench, makeRecord, makeSet, makeWorkout, squat } from "@/test/fixtures";
import { mockApi, renderApp, testUser } from "@/test/utils";

/**
 * A fake API for one workout with an old best of 80 kg: the heaviest set above
 * that is a record. `extra` replaces any of its answers.
 */
function workoutApi(
  options: { sets: WorkoutSet[]; finished?: boolean },
  extra: Parameters<typeof mockApi>[0] = {},
) {
  let sets = options.sets;
  let finished = options.finished ?? false;
  const workout = () =>
    makeWorkout({
      sets,
      ...(finished
        ? {
            is_active: false,
            finished_at: "2026-12-21T18:00:00Z",
            duration_seconds: 55 * 60,
          }
        : {}),
    });
  const records = (): NewRecord[] => {
    const [heaviest] = [...sets].sort(
      (a, b) => Number(b.weight_kg) - Number(a.weight_kg) || a.id - b.id,
    );
    if (!heaviest || Number(heaviest.weight_kg) <= 80) return [];
    return [makeRecord({ set_id: heaviest.id, value: heaviest.weight_kg })];
  };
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
    "GET /api/workouts/7/": () => ({ body: workout() }),
    "GET /api/workouts/7/records/": () => ({ body: { records: records() } }),
    "POST /api/workouts/7/sets/": (_url, init) => {
      const body = JSON.parse(String(init.body)) as Partial<WorkoutSet>;
      const saved = makeSet({ ...body, id: 200 + sets.length, order: sets.length + 1 });
      sets = [...sets, saved];
      return { status: 201, body: saved };
    },
    "DELETE /api/sets/2/": () => {
      sets = sets.filter((s) => s.id !== 2);
      return { status: 204 };
    },
    "POST /api/workouts/7/finish/": () => {
      finished = true;
      return { body: workout() };
    },
    ...extra,
  });
}

const benchCard = () => screen.findByRole("region", { name: "Bench Press" });
/** Which sets in a card have a PR badge, e.g. [false, true]. */
const badges = (card: HTMLElement) =>
  within(card)
    .getAllByRole("listitem")
    .map((li) => within(li).queryByText("PR") !== null);

const warmUp = makeSet({ id: 1, order: 1, weight_kg: "60.00" });
const heavy = makeSet({ id: 2, order: 2, weight_kg: "82.50" });

describe("PR badges", () => {
  it("marks only the set that broke a record", async () => {
    workoutApi({ sets: [warmUp, heavy] });
    renderApp("/workouts/7");
    const card = await benchCard();

    await waitFor(() => expect(badges(card)).toEqual([false, true]));
    expect(within(card).getByText("PR")).toHaveAttribute(
      "title",
      "Personal record: Heaviest weight",
    );
  });

  it("shows one badge for a set that broke two records", async () => {
    workoutApi(
      { sets: [warmUp, heavy] },
      {
        "GET /api/workouts/7/records/": () => ({
          body: {
            records: [
              makeRecord({ set_id: 2 }),
              makeRecord({ set_id: 2, kind: "estimated_1rm" }),
            ],
          },
        }),
      },
    );
    renderApp("/workouts/7");
    const card = await benchCard();

    expect(await within(card).findByText("PR")).toHaveAttribute(
      "title",
      "Personal record: Heaviest weight, Estimated 1RM",
    );
  });

  it("appears after logging a record, and moves to a better set", async () => {
    workoutApi({ sets: [makeSet({ id: 1, weight_kg: "80.00" })] });
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();
    const logHeavier = async () => {
      await user.click(within(card).getByRole("button", { name: "Increase weight" }));
      await user.click(within(card).getByRole("button", { name: "Log set" }));
    };

    await logHeavier();
    await waitFor(() => expect(badges(card)).toEqual([false, true]));

    await logHeavier();
    await waitFor(() => expect(badges(card)).toEqual([false, false, true]));
  });

  it("goes away when the set is deleted", async () => {
    workoutApi({ sets: [warmUp, heavy], finished: true });
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();
    await within(card).findByText("PR");

    await user.click(within(card).getByRole("button", { name: "Edit set 2" }));
    await user.click(within(card).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(badges(card)).toEqual([false]));
    expect(
      screen.queryByRole("region", { name: "New personal record" }),
    ).not.toBeInTheDocument();
  });
});

describe("record banner", () => {
  const banner = () => screen.queryByText(/New personal record, Bench Press/);

  it("shows the old and new best right after the set is logged", async () => {
    workoutApi({ sets: [makeSet({ id: 1, weight_kg: "80.00" })] });
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    await user.click(within(card).getByRole("button", { name: "Increase weight" }));
    await user.click(within(card).getByRole("button", { name: "Log set" }));

    await waitFor(() =>
      expect(banner()).toHaveTextContent("Heaviest weight: 82.5 kg, was 80 kg."),
    );
  });

  it("stays away for records that were there when the screen opened", async () => {
    workoutApi({ sets: [warmUp, heavy] });
    renderApp("/workouts/7");
    await within(await benchCard()).findByText("PR");

    expect(banner()).not.toBeInTheDocument();
  });
});

describe("records in the workout summary", () => {
  it("shows them with the old best once the workout is finished", async () => {
    workoutApi({ sets: [warmUp, heavy] });
    const { user } = renderApp("/workouts/7");
    await within(await benchCard()).findByText("PR");
    expect(screen.queryByText(/new personal record/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Finish workout" }));

    const summary = await screen.findByRole("region", { name: "New personal record" });
    expect(summary).toHaveTextContent("Bench Press");
    expect(summary).toHaveTextContent("Heaviest weight 82.5 kg (was 80 kg)");
  });

  it("lists the records of every exercise", async () => {
    workoutApi(
      { sets: [heavy], finished: true },
      {
        "GET /api/workouts/7/records/": () => ({
          body: {
            records: [
              makeRecord({ kind: "estimated_1rm", value: "104.5", previous: "101.3" }),
              makeRecord({
                kind: "reps",
                value: "15",
                previous: "12",
                exercise: squat.id,
                exercise_name: squat.name,
              }),
            ],
          },
        }),
      },
    );
    renderApp("/workouts/7");

    const summary = await screen.findByRole("region", { name: "New personal records" });
    expect(
      within(summary)
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(["Bench Press", "Back Squat"]);
    expect(summary).toHaveTextContent("Estimated 1RM 104.5 kg (was 101.3 kg)");
    expect(summary).toHaveTextContent("Most reps 15 reps (was 12 reps)");
  });

  it("still shows the workout when the records can't be loaded", async () => {
    workoutApi(
      { sets: [heavy], finished: true },
      { "GET /api/workouts/7/records/": () => ({ status: 500 }) },
    );
    renderApp("/workouts/7");

    expect(await benchCard()).toHaveTextContent("82.5 kg × 8");
    expect(
      await screen.findByText("Couldn't load the records from this workout."),
    ).toBeInTheDocument();
  });
});
