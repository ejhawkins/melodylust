import { readFileSync } from "node:fs";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, isRedirect, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { Route as IndexRoute } from "@/routes/index";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
const make = (at = "/") => createRouter({ routeTree, context: { queryClient: new QueryClient() }, history: createMemoryHistory({ initialEntries: [at] }) });
const page = (path: string) => make().matchRoutes(path).at(-1)?.routeId;

/** Where the plain address sends a visitor, "?" and "#" included. */
function sentTo(from: string): string {
  const router = make(from);
  try {
    (IndexRoute.options.beforeLoad as unknown as (c: { search: unknown }) => void)({ search: router.latestLocation.search });
  } catch (thrown) {
    if (isRedirect(thrown)) return router.buildLocation({ ...thrown.options, _fromLocation: router.latestLocation } as never).href;
    throw thrown;
  }
  throw new Error("no redirect");
}

describe("App routing", () => {
  it("has the home page at /home and the Listening Room at /listening-room", () => {
    expect(page("/")).not.toBe(rootRouteId);
    expect(page("/home")).toBe("/home");
    expect(page("/listening-room")).toBe("/listening-room");
  });

  it("opens the home page from the plain address, keeping what sign-in emails add", () => {
    expect(sentTo("/")).toBe("/home");
    expect(sentTo("/#access_token=abc&type=recovery")).toBe("/home#access_token=abc&type=recovery");
    expect(sentTo("/?code=abc")).toBe("/home?code=abc");
  });

  it("still opens runway songs shared before the move in the Listening Room", () => {
    const song = encodeURIComponent("https://open.spotify.com/track/abc");
    expect(sentTo(`/?runway=${song}`)).toBe(`/listening-room?runway=${song}`);
  });

  it("starts the phone app on the home page without becoming a second app", () => {
    expect(JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"))).toMatchObject({ id: "/", start_url: "/home", scope: "/" });
  });
});
