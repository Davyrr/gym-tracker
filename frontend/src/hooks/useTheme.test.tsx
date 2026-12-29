import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { mockApi, renderApp } from "@/test/utils";

const pageTheme = () => document.documentElement.dataset.theme;

describe("theme", () => {
  afterEach(() => {
    delete document.documentElement.dataset.theme;
  });

  it("switches to light and back, and remembers it", async () => {
    mockApi({ "GET /api/auth/me/": () => ({ body: { user: null } }) });
    const { user } = renderApp("/login");

    await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
    expect(pageTheme()).toBe("light");
    expect(localStorage.getItem("theme")).toBe("light");

    await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));
    expect(pageTheme()).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("starts from the theme already on the page", () => {
    document.documentElement.dataset.theme = "light";
    mockApi({ "GET /api/auth/me/": () => ({ body: { user: null } }) });
    renderApp("/login");

    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeVisible();
  });
});
