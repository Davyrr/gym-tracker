import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Exercise } from "@/api/types";
import { mockApi, renderApp, testUser } from "@/test/utils";

const library: Exercise[] = [
  {
    id: 1,
    name: "Back Squat",
    muscle_group: "quads",
    muscle_group_label: "Quads",
    equipment: "barbell",
    equipment_label: "Barbell",
    is_custom: false,
  },
  {
    id: 2,
    name: "Bench Press",
    muscle_group: "chest",
    muscle_group_label: "Chest",
    equipment: "barbell",
    equipment_label: "Barbell",
    is_custom: false,
  },
];

const choices = {
  muscle_groups: [
    { value: "chest", label: "Chest" },
    { value: "quads", label: "Quads" },
  ],
  equipment: [
    { value: "barbell", label: "Barbell" },
    { value: "cable", label: "Cable" },
  ],
};

/** A fake exercises API that filters like the real one. */
function exercisesApi(extra: Record<string, Parameters<typeof mockApi>[0][string]> = {}) {
  const exercises = [...library];
  return mockApi({
    "GET /api/auth/me/": () => ({ body: { user: testUser } }),
    "GET /api/exercises/choices/": () => ({ body: choices }),
    "GET /api/exercises/": (url) => {
      const q = (url.searchParams.get("q") ?? "").toLowerCase();
      const muscle = url.searchParams.get("muscle") ?? "";
      return {
        body: exercises.filter(
          (e) =>
            e.name.toLowerCase().includes(q) && (!muscle || e.muscle_group === muscle),
        ),
      };
    },
    "POST /api/exercises/": (_url, init) => {
      const data = JSON.parse(String(init.body)) as Exercise;
      const created: Exercise = {
        ...data,
        id: 99,
        muscle_group_label: "Chest",
        equipment_label: "Cable",
        is_custom: true,
      };
      exercises.push(created);
      return { status: 201, body: created };
    },
    ...extra,
  });
}

const rows = () => within(screen.getByRole("list")).getAllByRole("listitem");

describe("exercises page", () => {
  it("lists the exercise library", async () => {
    exercisesApi();
    renderApp("/exercises");

    expect(await screen.findByText("Back Squat")).toBeInTheDocument();
    expect(screen.getByText("Bench Press")).toBeInTheDocument();
    expect(screen.getByText("2 exercises")).toBeInTheDocument();
  });

  it("searches as you type and keeps the query in the URL", async () => {
    const fetchMock = exercisesApi();
    const { user } = renderApp("/exercises");
    await screen.findByText("Back Squat");

    await user.type(screen.getByLabelText("Search exercises"), "squat");

    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(rows()[0]).toHaveTextContent("Back Squat");
    expect(screen.getByTestId("location")).toHaveTextContent("/exercises?q=squat");
    // Debounced: one request for the full word, not one per letter.
    const searches = fetchMock.mock.calls.filter(([url]) => String(url).includes("q="));
    expect(searches).toHaveLength(1);
  });

  it("filters by muscle group", async () => {
    exercisesApi();
    const { user } = renderApp("/exercises");
    await screen.findByText("Back Squat");

    await user.selectOptions(
      await screen.findByLabelText("Filter by muscle group"),
      "chest",
    );

    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(rows()[0]).toHaveTextContent("Bench Press");
  });

  it("adds a custom exercise and shows it in the list", async () => {
    exercisesApi();
    const { user } = renderApp("/exercises");
    await screen.findByText("Back Squat");

    await user.type(screen.getByLabelText("Name"), "Cable Fly");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Equipment" }),
      "cable",
    );
    await user.click(screen.getByRole("button", { name: "Add exercise" }));

    expect(await screen.findByText("Added “Cable Fly”.")).toBeInTheDocument();
    expect(await screen.findByText("Cable Fly")).toBeInTheDocument();
    expect(screen.getByText("custom")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("");
  });

  it("shows the API's validation error for a duplicate name", async () => {
    exercisesApi({
      "POST /api/exercises/": () => ({
        status: 400,
        body: { name: ["You already have an exercise with this name."] },
      }),
    });
    const { user } = renderApp("/exercises");
    await screen.findByText("Back Squat");

    await user.type(screen.getByLabelText("Name"), "bench press");
    await user.click(screen.getByRole("button", { name: "Add exercise" }));

    expect(
      await screen.findByText("You already have an exercise with this name."),
    ).toBeInTheDocument();
  });
});
