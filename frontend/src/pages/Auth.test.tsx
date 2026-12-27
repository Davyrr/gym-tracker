import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { mockApi, renderApp, testUser } from "@/test/utils";

const loggedOut = { "GET /api/auth/me/": () => ({ body: { user: null } }) };
const noWorkouts = {
  "GET /api/workouts/": () => ({ body: [] }),
  "GET /api/workouts/active/": () => ({ body: { workout: null } }),
};

describe("authentication", () => {
  it("shows the landing page to logged-out visitors", async () => {
    mockApi(loggedOut);
    renderApp("/");
    expect(
      await screen.findByRole("heading", { name: /lift smarter/i }),
    ).toBeInTheDocument();
  });

  it("sends logged-out users from protected pages to login", async () => {
    mockApi(loggedOut);
    renderApp("/exercises");
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/login");
  });

  it("logs in and goes to the dashboard", async () => {
    const fetchMock = mockApi({
      ...loggedOut,
      ...noWorkouts,
      "POST /api/auth/login/": () => ({ body: { user: testUser } }),
    });
    const { user } = renderApp("/login");

    await user.type(await screen.findByLabelText("Username"), "lifter");
    await user.type(screen.getByLabelText("Password"), "secret-pass");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(
      await screen.findByRole("heading", { name: /welcome, lifter/i }),
    ).toBeInTheDocument();
    const loginCall = fetchMock.mock.calls.find(([url]) => String(url).includes("login"));
    expect(JSON.parse(String(loginCall?.[1]?.body))).toEqual({
      username: "lifter",
      password: "secret-pass",
    });
  });

  it("returns to the page that required login", async () => {
    mockApi({
      ...loggedOut,
      "GET /api/exercises/": () => ({ body: [] }),
      "GET /api/exercises/choices/": () => ({
        body: { muscle_groups: [], equipment: [] },
      }),
      "POST /api/auth/login/": () => ({ body: { user: testUser } }),
    });
    const { user } = renderApp("/exercises");

    await user.type(await screen.findByLabelText("Username"), "lifter");
    await user.type(screen.getByLabelText("Password"), "secret-pass");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "Exercises" })).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/exercises");
  });

  it("shows the error for a wrong password", async () => {
    mockApi({
      ...loggedOut,
      "POST /api/auth/login/": () => ({
        status: 400,
        body: { detail: "Wrong username or password." },
      }),
    });
    const { user } = renderApp("/login");

    await user.type(await screen.findByLabelText("Username"), "lifter");
    await user.type(screen.getByLabelText("Password"), "nope");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Wrong username or password.",
    );
  });

  it("checks that the sign-up passwords match before calling the API", async () => {
    const fetchMock = mockApi(loggedOut);
    const { user } = renderApp("/signup");

    await user.type(await screen.findByLabelText("Username"), "newlifter");
    await user.type(screen.getByLabelText("Password"), "S3cure-pass-123");
    await user.type(screen.getByLabelText("Confirm password"), "different");
    await user.click(screen.getByRole("button", { name: "Sign up" }));

    expect(await screen.findByText("Passwords don't match.")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("signup"))).toBe(
      false,
    );
  });

  it("shows server-side sign-up errors next to the right field", async () => {
    mockApi({
      ...loggedOut,
      "POST /api/auth/signup/": () => ({
        status: 400,
        body: { username: ["A user with that username already exists."] },
      }),
    });
    const { user } = renderApp("/signup");

    await user.type(await screen.findByLabelText("Username"), "lifter");
    await user.type(screen.getByLabelText("Password"), "S3cure-pass-123");
    await user.type(screen.getByLabelText("Confirm password"), "S3cure-pass-123");
    await user.click(screen.getByRole("button", { name: "Sign up" }));

    expect(
      await screen.findByText("A user with that username already exists."),
    ).toBeInTheDocument();
    // Screen readers hear the error when the field is focused.
    const username = screen.getByLabelText("Username");
    expect(username).toBeInvalid();
    expect(username).toHaveAccessibleDescription(/already exists/);
  });

  it("logs out", async () => {
    let user: typeof testUser | null = testUser;
    mockApi({
      "GET /api/auth/me/": () => ({ body: { user } }),
      ...noWorkouts,
      "POST /api/auth/logout/": () => {
        user = null;
        return { status: 204 };
      },
    });
    const { user: u } = renderApp("/dashboard");

    await u.click(await screen.findByRole("button", { name: "Log out" }));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/));
    expect(await screen.findByRole("link", { name: "Sign up" })).toBeInTheDocument();
  });

  it("says so when the server can't be reached, instead of asking to log in", async () => {
    let online = false;
    mockApi({
      "GET /api/auth/me/": () =>
        online ? { body: { user: testUser } } : { status: 502, body: null },
      ...noWorkouts,
    });
    const { user } = renderApp("/dashboard");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't reach the server",
    );
    expect(screen.getByTestId("location")).toHaveTextContent("/dashboard");

    online = true;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: /welcome, lifter/i }),
    ).toBeInTheDocument();
  });

  it("goes to login when the session has expired, and back afterwards", async () => {
    let loggedIn = true;
    const exercises = () =>
      loggedIn
        ? { body: [] }
        : {
            status: 403,
            body: { detail: "Authentication credentials were not provided." },
          };
    mockApi({
      "GET /api/auth/me/": () => ({ body: { user: loggedIn ? testUser : null } }),
      "GET /api/exercises/": exercises,
      "GET /api/exercises/choices/": () => ({
        body: { muscle_groups: [{ value: "chest", label: "Chest" }], equipment: [] },
      }),
      "POST /api/auth/login/": () => {
        loggedIn = true;
        return { body: { user: testUser } };
      },
    });
    const { user } = renderApp("/exercises");
    await screen.findAllByRole("option", { name: "Chest" });

    loggedIn = false;
    await user.selectOptions(screen.getByLabelText("Filter by muscle group"), "chest");

    await user.type(await screen.findByLabelText("Username"), "lifter");
    await user.type(screen.getByLabelText("Password"), "secret-pass");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("heading", { name: "Exercises" })).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/exercises?muscle=chest");
  });

  it("forgets the previous user's data when someone logs in", async () => {
    mockApi({
      ...loggedOut,
      ...noWorkouts,
      "POST /api/auth/login/": () => ({ body: { user: testUser } }),
    });
    const { user, queryClient } = renderApp("/login");
    queryClient.setQueryData(["workouts", 7], { notes: "someone else's" });

    await user.type(await screen.findByLabelText("Username"), "lifter");
    await user.type(screen.getByLabelText("Password"), "secret-pass");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    await screen.findByRole("heading", { name: /welcome, lifter/i });
    expect(queryClient.getQueryData(["workouts", 7])).toBeUndefined();
  });

  it.each([
    ["/login", "Log in"],
    ["/signup", "Sign up"],
  ])("explains a lost connection on %s", async (path, button) => {
    const offline = () => {
      throw new TypeError("Failed to fetch");
    };
    mockApi({
      ...loggedOut,
      "POST /api/auth/login/": offline,
      "POST /api/auth/signup/": offline,
    });
    const { user } = renderApp(path);

    await user.type(await screen.findByLabelText("Username"), "lifter");
    for (const input of screen.getAllByLabelText(/password/i)) {
      await user.type(input, "S3cure-pass-123");
    }
    await user.click(screen.getByRole("button", { name: button }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't reach the server",
    );
  });
});
