import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ExerciseRecord, ProgressPoint } from "@/api/types";
import { bench, makePoint } from "@/test/fixtures";
import { mockApi, renderApp, testUser } from "@/test/utils";

const points = [
  makePoint({ workout_id: 1, date: "2026-12-01", estimated_1rm: "101.3" }),
  makePoint({
    workout_id: 2,
    date: "2026-12-05",
    weight_kg: "82.50",
    estimated_1rm: "104.5",
  }),
  makePoint({
    workout_id: 3,
    date: "2026-12-21",
    weight_kg: "85.00",
    reps: 6,
    estimated_1rm: "102.0",
  }),
];

const mostReps: ExerciseRecord = {
  kind: "reps",
  value: "12",
  set_id: 4,
  weight_kg: "0.00",
  reps: 12,
  workout_id: 4,
  date: "2026-12-21",
};

const records: ExerciseRecord[] = [
  {
    kind: "weight",
    value: "85.00",
    set_id: 3,
    weight_kg: "85.00",
    reps: 6,
    workout_id: 3,
    date: "2026-12-21",
  },
  {
    kind: "estimated_1rm",
    value: "104.5",
    set_id: 2,
    weight_kg: "82.50",
    reps: 8,
    workout_id: 2,
    date: "2026-12-05",
  },
];

function exerciseApi(progress: ProgressPoint[], bests: ExerciseRecord[] = records) {
  return mockApi({
    "GET /api/auth/me/": () => ({ body: { user: testUser } }),
    "GET /api/exercises/10/": () => ({ body: bench }),
    "GET /api/exercises/10/progress/": () => ({ body: { progress } }),
    "GET /api/exercises/10/records/": () => ({ body: { records: bests } }),
  });
}

const chart = () => screen.findByRole("group", { name: /^Estimated 1-rep max/ });

describe("exercise page", () => {
  beforeEach(() => {
    // jsdom has no layout, so give the chart a size: 400 px, 336 of them for the plot.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
  });

  it("shows the all-time bests, linked to their workouts", async () => {
    exerciseApi(points);
    renderApp("/exercises/10");

    expect(await screen.findByRole("heading", { name: "Bench Press" })).toBeVisible();
    const bests = await screen.findByRole("region", { name: "All-time bests" });
    const [weight, estimate] = within(bests).getAllByRole("link");
    expect(weight).toHaveTextContent("Heaviest weight85 kg21 Dec 2026");
    expect(weight).toHaveAttribute("href", "/workouts/3");
    expect(estimate).toHaveTextContent("Estimated 1RM104.5 kg82.5 kg × 8 · 5 Dec 2026");
  });

  it("describes the chart and lists the same numbers, newest first", async () => {
    exerciseApi(points);
    renderApp("/exercises/10");

    expect(await chart()).toHaveAccessibleName(
      "Estimated 1-rep max: 101.3 kg on 1 Dec 2026, 102 kg on 21 Dec 2026.",
    );
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      "21 Dec 202685 kg × 6102 kg",
      "5 Dec 202682.5 kg × 8104.5 kg",
      "1 Dec 202680 kg × 8101.3 kg",
    ]);
  });

  it("places workouts by date, so a break shows as a gap", async () => {
    exerciseApi(points);
    renderApp("/exercises/10");

    const dots = (await chart()).querySelectorAll("circle");
    // 4 of the 20 days in: 40 + 336 × 0.2
    expect([...dots].map((dot) => Number(dot.getAttribute("cx")))).toEqual([
      40,
      expect.closeTo(107.2),
      376,
    ]);
  });

  it("reads out the workout closest to the pointer", async () => {
    exerciseApi(points);
    renderApp("/exercises/10");
    const svg = (await chart()).getElementsByTagName("svg").item(0) as SVGSVGElement;

    fireEvent.pointerMove(svg, { clientX: 120, pointerType: "mouse" });
    expect(screen.getByRole("status")).toHaveTextContent("104.5 kg82.5 kg × 85 Dec 2026");

    fireEvent.pointerLeave(svg, { pointerType: "mouse" });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("can be read with the arrow keys", async () => {
    exerciseApi(points);
    const { user } = renderApp("/exercises/10");
    (await chart()).focus();

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("status")).toHaveTextContent("21 Dec 2026");
    await user.keyboard("{ArrowRight}{ArrowLeft}");
    expect(screen.getByRole("status")).toHaveTextContent("5 Dec 2026");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("asks for one more workout when there is only one", async () => {
    exerciseApi(points.slice(0, 1));
    renderApp("/exercises/10");
    expect(await screen.findByText(/one more workout to see a chart/)).toBeVisible();
    expect(screen.getAllByRole("row")).toHaveLength(2);
  });

  it("shows the most reps for an exercise without added weight", async () => {
    exerciseApi([], [mostReps]);
    renderApp("/exercises/10");
    expect(await screen.findByText("12 reps")).toBeVisible();
    expect(screen.getByText(/needs a finished workout with added weight/)).toBeVisible();
  });

  it("explains the empty state", async () => {
    exerciseApi([], []);
    renderApp("/exercises/10");
    expect(await screen.findByText(/haven't logged this exercise yet/)).toBeVisible();
  });

  it("says so when the exercise doesn't exist", async () => {
    mockApi({
      "GET /api/auth/me/": () => ({ body: { user: testUser } }),
      "GET /api/exercises/99/": () => ({ status: 404, body: { detail: "Not found." } }),
    });
    renderApp("/exercises/99");
    expect(await screen.findByText("Exercise not found.")).toBeVisible();
  });

  it("says so when the progress can't load", async () => {
    mockApi({
      "GET /api/auth/me/": () => ({ body: { user: testUser } }),
      "GET /api/exercises/10/": () => ({ body: bench }),
      "GET /api/exercises/10/progress/": () => ({ status: 502 }),
      "GET /api/exercises/10/records/": () => ({ body: { records } }),
    });
    renderApp("/exercises/10");
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your progress."),
    );
  });

  it("opens from the exercise list", async () => {
    const api = {
      "GET /api/auth/me/": () => ({ body: { user: testUser } }),
      "GET /api/exercises/": () => ({ body: [bench] }),
      "GET /api/exercises/choices/": () => ({
        body: { muscle_groups: [], equipment: [] },
      }),
      "GET /api/exercises/10/": () => ({ body: bench }),
      "GET /api/exercises/10/progress/": () => ({ body: { progress: points } }),
      "GET /api/exercises/10/records/": () => ({ body: { records } }),
    };
    mockApi(api);
    const { user } = renderApp("/exercises");
    await user.click(await screen.findByRole("link", { name: /Bench Press/ }));
    expect(await chart()).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/exercises/10");
  });
});
