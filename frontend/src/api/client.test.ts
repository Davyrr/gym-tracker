import { describe, expect, it, vi } from "vitest";

import { api, ApiError, getCsrfToken } from "./client";

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(async () =>
    status === 204 ? new Response(null, { status }) : Response.json(body, { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("api client", () => {
  it("reads the CSRF token from cookies", () => {
    document.cookie = "csrftoken=abc123";
    expect(getCsrfToken()).toBe("abc123");
  });

  it("sends the CSRF token and JSON body on POST", async () => {
    document.cookie = "csrftoken=abc123";
    const fetchMock = stubFetch(201, { id: 1 });

    await api.post("/exercises/", { name: "Row" });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/exercises/");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ name: "Row" }));
    expect(init.headers).toMatchObject({
      "X-CSRFToken": "abc123",
      "Content-Type": "application/json",
    });
  });

  it("does not send a CSRF token on GET", async () => {
    document.cookie = "csrftoken=abc123";
    const fetchMock = stubFetch(200, []);

    await api.get("/exercises/");

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).not.toHaveProperty("X-CSRFToken");
  });

  it("returns undefined for 204 No Content", async () => {
    stubFetch(204, null);
    await expect(api.post("/auth/logout/")).resolves.toBeUndefined();
  });

  it("throws ApiError with the detail message and field errors", async () => {
    stubFetch(400, { name: ["Already exists."], detail: "Nope" });

    const error = await api.post("/exercises/", {}).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.message).toBe("Nope");
    expect(apiError.fieldErrors).toEqual({ name: ["Already exists."] });
  });
});
