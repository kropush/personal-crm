import { connection } from "next/server";
import { expect, it, vi } from "vitest";

import { getAuth } from "./auth";
import { getCurrentUser } from "./session";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ cookie: "better-auth.session_token=test-session" }),
}));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("./auth", () => ({
  getAuth: vi.fn(() => ({ api: { getSession: async () => null } })),
}));

it("waits for an incoming request before checking whether a session has expired", async () => {
  const prerenderStop = new Error("No incoming request");
  vi.mocked(connection).mockRejectedValueOnce(prerenderStop);

  await expect(getCurrentUser()).rejects.toBe(prerenderStop);
  expect(getAuth).not.toHaveBeenCalled();
});
