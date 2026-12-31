import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Suggestion, WorkoutSet } from "@/api/types";
import { bench, makePlan, makeSet, makeWorkout } from "@/test/fixtures";
import { mockApi, renderApp, testUser } from "@/test/utils";

const me = { "GET /api/auth/me/": () => ({ body: { user: testUser } }) };
const lists = {
  "GET /api/workouts/": () => ({ body: [] }),
  "GET /api/workouts/active/": () => ({ body: { workout: null } }),
};
const noHistory = {
  [`GET /api/exercises/${bench.id}/last-performance/`]: () => ({ body: { last: null } }),
  [`GET /api/exercises/${bench.id}/suggestion/`]: () => ({ body: { suggestion: null } }),
};
const lastTime = {
  workout_id: 3,
  date: "2026-12-18",
  sets: [12, 12, 12].map((reps) => ({ weight_kg: "80.00", reps, rpe: null })),
};
const addWeight: Suggestion = {
  weight_kg: "82.50",
  reps: 8,
  kind: "increase",
  reason: "You hit 12+ reps on every set at 80 kg last time, so go up to 82.5 kg.",
};
const history = {
  "GET /api/exercises/": () => ({ body: [bench] }),
  [`GET /api/exercises/${bench.id}/last-performance/`]: () => ({
    body: { last: lastTime },
  }),
  [`GET /api/exercises/${bench.id}/suggestion/`]: () => ({
    body: { suggestion: addWeight },
  }),
};

/** A fake API for one workout that stores sets like the real one. */
function workoutApi(
  initial: WorkoutSet[] = [],
  extra: Parameters<typeof mockApi>[0] = {},
) {
  const sets = [...initial];
  return mockApi({
    ...me,
    ...lists,
    ...noHistory,
    "GET /api/workouts/7/records/": () => ({ body: { records: [] } }),
    "GET /api/workouts/7/": () => ({ body: makeWorkout({ sets }) }),
    "POST /api/workouts/7/sets/": (_url, init) => {
      const body = JSON.parse(String(init.body)) as Partial<WorkoutSet>;
      const saved = makeSet({
        ...body,
        id: 200 + sets.length,
        order: sets.length + 1,
        weight_kg: Number(body.weight_kg).toFixed(2),
      });
      sets.push(saved);
      return { status: 201, body: saved };
    },
    [`PUT /api/workouts/7/exercises/${bench.id}/`]: () => ({
      status: 201,
      body: makePlan(),
    }),
    ...extra,
  });
}

const benchCard = () => screen.findByRole("region", { name: "Bench Press" });
async function pickBench(user: ReturnType<typeof renderApp>["user"]) {
  await user.click(await screen.findByRole("button", { name: "+ Add exercise" }));
  await user.click(await screen.findByRole("button", { name: /bench press/i }));
  const add = await screen.findByRole("button", { name: "Add exercise" });
  await waitFor(() => expect(add).toBeEnabled());
  await user.click(add);
  return benchCard();
}
const loggedSets = (card: HTMLElement) =>
  within(card)
    .queryAllByRole("listitem")
    .map((li) => li.textContent);
const postedBodies = (fetchMock: ReturnType<typeof mockApi>) =>
  fetchMock.mock.calls
    .filter(([url, init]) => String(url).endsWith("/sets/") && init?.method === "POST")
    .map(([, init]) => JSON.parse(String(init?.body)) as unknown);

describe("logging sets", () => {
  it("logs a set and shows it in the list", async () => {
    const fetchMock = workoutApi([makeSet({ id: 1, weight_kg: "60.00", reps: 10 })]);
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    const weight = within(card).getByLabelText("Weight (kg)");
    await user.clear(weight);
    await user.type(weight, "62,5"); // a comma works too
    await user.clear(within(card).getByLabelText("Reps"));
    await user.type(within(card).getByLabelText("Reps"), "8");
    await user.type(within(card).getByLabelText("RPE"), "8");
    await user.click(within(card).getByRole("button", { name: "Log set" }));

    await waitFor(() => expect(loggedSets(card)).toHaveLength(2));
    expect(loggedSets(card)[1]).toContain("62.5 kg × 8 @ 8");
    expect(postedBodies(fetchMock)).toEqual([
      { exercise: bench.id, weight_kg: "62.5", reps: 8, rpe: "8" },
    ]);
  });

  it("starts from the set you just did", async () => {
    workoutApi([makeSet({ weight_kg: "82.50", reps: 6 })]);
    renderApp("/workouts/7");
    const card = await benchCard();

    expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("82.5");
    expect(within(card).getByLabelText("Reps")).toHaveValue("6");
  });

  it("shows last time's sets, and starts from them if there's no suggestion", async () => {
    workoutApi([], {
      ...history,
      [`GET /api/exercises/${bench.id}/suggestion/`]: () => ({ status: 500 }),
      [`GET /api/exercises/${bench.id}/last-performance/`]: (url) => {
        expect(url.searchParams.get("exclude_workout")).toBe("7");
        return {
          body: {
            last: {
              workout_id: 3,
              date: "2026-12-18",
              sets: [8, 8, 7].map((reps) => ({ weight_kg: "80.00", reps, rpe: null })),
            },
          },
        };
      },
    });
    const { user } = renderApp("/workouts/7");
    const card = await pickBench(user);

    expect(
      await within(card).findByText(/Last time \(Fri 18 Dec\): 80 kg × 8, 8, 7/),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("80"),
    );
    expect(within(card).getByLabelText("Reps")).toHaveValue("8");
  });

  it("changes weight in 2.5 kg steps and reps by one", async () => {
    workoutApi([makeSet({ weight_kg: "80.00", reps: 8 })]);
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    await user.click(within(card).getByRole("button", { name: "Increase weight" }));
    await user.click(within(card).getByRole("button", { name: "Increase weight" }));
    await user.click(within(card).getByRole("button", { name: "Decrease reps" }));

    expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("85");
    expect(within(card).getByLabelText("Reps")).toHaveValue("7");
  });

  it("never steps below the minimum", async () => {
    workoutApi([makeSet({ weight_kg: "0.00", reps: 1 })]);
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    await user.click(within(card).getByRole("button", { name: "Decrease weight" }));
    await user.click(within(card).getByRole("button", { name: "Decrease reps" }));

    expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("0");
    expect(within(card).getByLabelText("Reps")).toHaveValue("1");
  });

  it("repeats the last set with one tap", async () => {
    const fetchMock = workoutApi([makeSet({ weight_kg: "80.00", reps: 8, rpe: "7.5" })]);
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    await user.click(within(card).getByRole("button", { name: "Same again" }));

    await waitFor(() => expect(loggedSets(card)).toHaveLength(2));
    expect(postedBodies(fetchMock)).toEqual([
      { exercise: bench.id, weight_kg: "80", reps: 8, rpe: "7.5" },
    ]);
  });

  it("explains what's wrong instead of sending a bad set", async () => {
    const fetchMock = workoutApi([makeSet()]);
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    await user.clear(within(card).getByLabelText("Weight (kg)"));
    await user.click(within(card).getByRole("button", { name: "Log set" }));

    expect(within(card).getByRole("alert")).toHaveTextContent("Enter a weight");
    expect(postedBodies(fetchMock)).toHaveLength(0);
  });

  it("takes the set off the list again if saving fails", async () => {
    workoutApi([makeSet()], {
      "POST /api/workouts/7/sets/": () => {
        throw new Error("offline");
      },
    });
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    await user.click(within(card).getByRole("button", { name: "Same again" }));

    expect(await within(card).findByRole("alert")).toHaveTextContent(
      "Couldn't save that set",
    );
    expect(loggedSets(card)).toHaveLength(1);
  });
});

describe("weight suggestions", () => {
  it("starts from the suggestion and says why", async () => {
    const fetchMock = workoutApi([], {
      ...history,
      [`GET /api/exercises/${bench.id}/suggestion/`]: (url) => {
        expect(url.searchParams.get("exclude_workout")).toBe("7");
        return { body: { suggestion: addWeight } };
      },
    });
    const { user } = renderApp("/workouts/7");
    const card = await pickBench(user);

    expect(await within(card).findByText("Suggested: 82.5 kg × 8")).toBeInTheDocument();
    expect(within(card).getByText(addWeight.reason)).toBeInTheDocument();
    expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("82.5");
    expect(within(card).getByLabelText("Reps")).toHaveValue("8");

    await user.click(within(card).getByRole("button", { name: "Log set" }));

    await waitFor(() => expect(loggedSets(card)).toHaveLength(1));
    expect(postedBodies(fetchMock)).toEqual([
      { exercise: bench.id, weight_kg: "82.5", reps: 8, rpe: null },
    ]);
  });

  it("goes back to the suggestion after a warm-up set", async () => {
    workoutApi([makeSet({ weight_kg: "40.00", reps: 12 })], history);
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    const use = await within(card).findByRole("button", { name: "Use suggestion" });
    expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("40");
    expect(within(card).queryByText(addWeight.reason)).not.toBeInTheDocument();
    await user.click(use);

    expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("82.5");
    expect(within(card).getByLabelText("Reps")).toHaveValue("8");
    expect(
      within(card).queryByRole("button", { name: "Use suggestion" }),
    ).not.toBeInTheDocument();
  });

  it("doesn't fill in last time's weight while the suggestion is loading", async () => {
    let answer: () => void = () => undefined;
    workoutApi([], {
      ...history,
      [`GET /api/exercises/${bench.id}/suggestion/`]: async () => {
        await new Promise<void>((resolve) => (answer = resolve));
        return { body: { suggestion: addWeight } };
      },
    });
    const { user } = renderApp("/workouts/7");
    const card = await pickBench(user);

    await within(card).findByText(/Last time/);
    expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("");
    answer();

    await waitFor(() =>
      expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("82.5"),
    );
  });

  it("keeps what you typed when the suggestion arrives", async () => {
    let answer: () => void = () => undefined;
    workoutApi([], {
      ...history,
      [`GET /api/exercises/${bench.id}/suggestion/`]: async () => {
        await new Promise<void>((resolve) => (answer = resolve));
        return { body: { suggestion: addWeight } };
      },
    });
    const { user } = renderApp("/workouts/7");
    const card = await pickBench(user);

    await user.type(within(card).getByLabelText("Weight (kg)"), "60");
    answer();

    await within(card).findByText("Suggested: 82.5 kg × 8");
    expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("60");
  });

  it("only talks about reps for a bodyweight exercise", async () => {
    workoutApi([], {
      ...history,
      [`GET /api/exercises/${bench.id}/suggestion/`]: () => ({
        body: { suggestion: { ...addWeight, weight_kg: "0.00", reps: 15 } },
      }),
    });
    const { user } = renderApp("/workouts/7");
    const card = await pickBench(user);

    expect(await within(card).findByText("Suggested: 15 reps")).toBeInTheDocument();
    expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("0");
  });

  it("shows nothing for an exercise you haven't done before", async () => {
    workoutApi([makeSet()]);
    renderApp("/workouts/7");
    const card = await benchCard();
    await waitFor(() =>
      expect(within(card).getByLabelText("Weight (kg)")).toHaveValue("80"),
    );
    expect(within(card).queryByText(/Suggested/)).not.toBeInTheDocument();
  });
});

describe("logging sets quickly on a slow connection", () => {
  it("keeps the second set when the first one fails", async () => {
    let failFirst: () => void = () => undefined;
    let requests = 0;
    workoutApi([makeSet({ weight_kg: "80.00", reps: 8 })], {
      "POST /api/workouts/7/sets/": async () => {
        requests += 1;
        if (requests === 1) {
          await new Promise<void>((resolve) => (failFirst = resolve));
          return { status: 500, body: { detail: "Server error" } };
        }
        return { status: 201, body: makeSet({ id: 201, order: 2, weight_kg: "80.00" }) };
      },
    });
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();

    await user.click(within(card).getByRole("button", { name: "Same again" }));
    await user.click(within(card).getByRole("button", { name: "Same again" }));
    expect(loggedSets(card)).toHaveLength(3);
    // Finishing now would leave the unsaved sets behind.
    expect(screen.getByRole("button", { name: "Finish workout" })).toBeDisabled();
    failFirst();

    expect(await within(card).findByRole("alert")).toHaveTextContent(
      "Couldn't save that set",
    );
    await waitFor(() =>
      expect(
        within(card).getByRole("button", { name: "Edit set 2" }),
      ).toBeInTheDocument(),
    );
    expect(loggedSets(card)).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Finish workout" })).toBeEnabled();
  });
});

describe("rest timer", () => {
  it("starts after you log a set, and can be skipped", async () => {
    workoutApi([makeSet({ weight_kg: "80.00", reps: 8 })]);
    const { user } = renderApp("/workouts/7");
    const card = await benchCard();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: "Same again" }));

    const timer = await screen.findByRole("timer", { name: "Rest timer" });
    expect(timer).toHaveTextContent(/1:(30|29)/);
    await user.click(within(timer).getByRole("button", { name: "15 seconds more" }));
    expect(timer).toHaveTextContent(/1:(45|44)/);

    await user.click(within(timer).getByRole("button", { name: "Skip" }));
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });
});
