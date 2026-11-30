import { afterEach, expect, it, vi } from "vitest";
import { analyticsEnabled, initAnalytics, setAnalyticsEnabled, track } from "./analytics";

const posthog = vi.hoisted(() => ({ loaded: vi.fn() }));
vi.mock("posthog-js", () => {
  posthog.loaded();
  throw new Error("PostHog must not load in this build");
});

afterEach(() => vi.unstubAllGlobals());

it("never enables or loads analytics, including when an old preference opted in", async () => {
  vi.stubGlobal("localStorage", { getItem: () => "0", setItem: vi.fn() });
  vi.stubGlobal("window", { ogb: { desktopAnalytics: { enabled: () => true, set: vi.fn().mockResolvedValue(undefined) } } });
  expect(analyticsEnabled()).toBe(false);
  setAnalyticsEnabled(true);
  await initAnalytics();
  track("message_sent", { driver: "codex" });
  expect(analyticsEnabled()).toBe(false);
  expect(posthog.loaded).not.toHaveBeenCalled();
});
