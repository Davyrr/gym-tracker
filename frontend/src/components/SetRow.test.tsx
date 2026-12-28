import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { WorkoutSet } from "@/api/types";
import { bench, makeSet, makeWorkout } from "@/test/fixtures";
import { mockApi, renderApp, testUser } from "@/test/utils";

/** A fake API for one workout whose sets can be edited and deleted. */
function workoutApi(options: { finished?: boolean; failDelete?: boolean } = {}) {
  let sets: WorkoutSet[] = [
    makeSet({ id: 1, order: 1, weight_kg: "80.00", reps: 8 }),
    makeSet({ id: 2, order: 2, weight_kg: "800.00", reps: 8 }),
  ];
  const workout = () =>
    makeWorkout({
      sets,
      ...(options.finished
        ? { is_active: false, finished_at: "2026-12-21T18:00:00Z" }
        : {}),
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
    "GET /api/workouts/7/": () => ({ body: workout() }),
    "PATCH /api/sets/2/": (_url, init) => {
      const changes = JSON.parse(String(init.body)) as Partial<WorkoutSet>;
      sets = sets.map((s) =>
        s.id === 2
          ? { ...s, ...changes, weight_kg: Number(changes.weight_kg).toFixed(2) }
          : s,
      );
      return { body: sets[1] };
    },
    "DELETE /api/sets/2/": async () => {
      await new Promise((resolve) => setTimeout(resolve, 50)); // a real request takes a moment
      if (options.failDelete) return { status: 500, body: { detail: "Server error" } };
      sets = sets.filter((s) => s.id !== 2);
      return { status: 204 };
    },
  });
}

const card = () => screen.findByRole("region", { name: "Bench Press" });
const setTexts = (c: HTMLElement) =>
  within(within(c).getByRole("list"))
    .getAllByRole("listitem")
    .map((li) => li.textContent);

describe("editing and deleting sets", () => {
  it("fixes a typo in a set", async () => {
    const fetchMock = workoutApi();
    const { user } = renderApp("/workouts/7");
    const c = await card();

    await user.click(within(c).getByRole("button", { name: "Edit set 2" }));
    const editor = within(c).getByRole("form", { name: "Editing set 2" });
    const weight = within(editor).getByLabelText("Weight (kg)");
    expect(weight).toHaveValue("800");
    await user.clear(weight);
    await user.type(weight, "80");
    await user.type(within(editor).getByLabelText("RPE"), "9");
    await user.click(within(editor).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(setTexts(c)[1]).toContain("80 kg × 8 @ 9"));
    expect(
      within(c).queryByRole("form", { name: "Editing set 2" }),
    ).not.toBeInTheDocument();
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({
      weight_kg: "80",
      reps: 8,
      rpe: "9",
    });
  });

  it("does not save an invalid edit", async () => {
    const fetchMock = workoutApi();
    const { user } = renderApp("/workouts/7");
    const c = await card();

    await user.click(within(c).getByRole("button", { name: "Edit set 2" }));
    const editor = within(c).getByRole("form", { name: "Editing set 2" });
    await user.clear(within(editor).getByLabelText("Reps"));
    await user.click(within(editor).getByRole("button", { name: "Save" }));

    expect(within(editor).getByRole("alert")).toHaveTextContent("Reps must be");
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(false);
  });

  it("cancels without saving", async () => {
    workoutApi();
    const { user } = renderApp("/workouts/7");
    const c = await card();

    await user.click(within(c).getByRole("button", { name: "Edit set 2" }));
    await user.click(within(c).getByRole("button", { name: "Cancel" }));

    expect(setTexts(c)[1]).toContain("800 kg × 8");
  });

  it("deletes a set", async () => {
    workoutApi();
    const { user } = renderApp("/workouts/7");
    const c = await card();

    await user.click(within(c).getByRole("button", { name: "Edit set 2" }));
    await user.click(within(c).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(setTexts(c)).toHaveLength(1));
    expect(setTexts(c)[0]).toContain("80 kg × 8");
  });

  it("keeps the set and explains if deleting fails", async () => {
    workoutApi({ failDelete: true });
    const { user } = renderApp("/workouts/7");
    const c = await card();

    await user.click(within(c).getByRole("button", { name: "Edit set 2" }));
    await user.click(within(c).getByRole("button", { name: "Delete" }));

    // The set is still there, with its editor open and an explanation.
    expect(await within(c).findByRole("alert")).toHaveTextContent(
      "Couldn't delete the set",
    );
    expect(setTexts(c)).toHaveLength(2);
    const editor = within(c).getByRole("form", { name: "Editing set 2" });
    expect(within(editor).getByLabelText("Weight (kg)")).toHaveValue("800");
  });

  it("lets you correct sets of a finished workout too", async () => {
    workoutApi({ finished: true });
    const { user } = renderApp("/workouts/7");
    const c = await card();

    expect(within(c).queryByRole("button", { name: "Log set" })).not.toBeInTheDocument();
    await user.click(within(c).getByRole("button", { name: "Edit set 2" }));
    expect(within(c).getByRole("form", { name: "Editing set 2" })).toBeInTheDocument();
  });
});
