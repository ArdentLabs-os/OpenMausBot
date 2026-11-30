import assert from "node:assert/strict";
import test from "node:test";
import { createLaunchAnalytics } from "./launch-analytics.mjs";

test("launch and crash events never send, even with a stored opt-in", () => {
  for (const choice of [true, false, null]) {
    let sends = 0;
    const analytics = createLaunchAnalytics({
      fetch: () => { sends++; }, choice: () => choice, lastVersion: null,
      version: "0.1.187", platform: "linux", packaged: true, env: {},
    });
    analytics.stage("started");
    analytics.stage("server_failed");
    analytics.crashed({ kind: "renderer", surface: "main-window", reason: "oom" });
    assert.equal(sends, 0);
  }
});
