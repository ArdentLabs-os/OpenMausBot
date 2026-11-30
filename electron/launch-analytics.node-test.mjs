import assert from "node:assert/strict";
import test from "node:test";
import { createLaunchAnalytics, launchAnalyticsAllowed } from "./launch-analytics.mjs";

const ON = { packaged: true, env: {} };

function launch({ choice = null, lastVersion = null, version = "0.1.170", packaged = true, env = {}, platform = "darwin" } = {}) {
  const sent = [];
  let clock = 1_000;
  const analytics = createLaunchAnalytics({
    fetch: async (url, init) => { sent.push({ url, init, body: JSON.parse(init.body) }); return { ok: true }; },
    choice: () => choice, lastVersion, version, platform, packaged, env, now: () => clock, id: "launch-id",
  });
  return { analytics, sent, tick: (ms) => { clock += ms; } };
}

test("launch stages do not send events", () => {
  const { analytics, sent, tick } = launch({ choice: true });
  analytics.stage("started", { hidden: false });
  tick(1500); analytics.stage("server_spawned"); analytics.stage("server_ready");
  analytics.stage("window_shown", { reason: "painted" });
  assert.deepEqual(sent, []);
});

test("server failure and renderer crashes do not send events", () => {
  const { analytics, sent } = launch({ choice: true, lastVersion: "0.1.169" });
  analytics.serverFailed("timeout"); analytics.stage("server_failed");
  analytics.crashed({ kind: "renderer", surface: "main-window", reason: "oom" });
  assert.deepEqual(sent, []);
});

test("nothing is sent with the switch off, in development, under the smoke tests or in CI", () => {
  for (const options of [{ choice: false }, { packaged: false }, { env: { OMB_SMOKE_TEST: "1" } }, { env: { CI: "true" } }]) {
    const { analytics, sent } = launch(options);
    analytics.stage("started");
    analytics.stage("server_failed");
    assert.equal(sent.length, 0, JSON.stringify(options));
  }
});

test("all stored choices and versions leave launch analytics disabled", () => {
  for (const choice of [true, false, null]) {
    for (const lastVersion of [null, "0.1.112", "0.1.113", "0.2.0", "garbage"]) {
      assert.equal(launchAnalyticsAllowed({ ...ON, choice, lastVersion }), false);
    }
  }
});

test("a send that throws or rejects never reaches the launch", async () => {
  for (const fetch of [() => { throw new Error("offline"); }, async () => { throw new Error("offline"); }]) {
    const analytics = createLaunchAnalytics({ fetch, choice: () => true, lastVersion: null, version: "1.0.0", platform: "win32", packaged: true, env: {} });
    assert.doesNotThrow(() => analytics.stage("started"));
  }
  await new Promise((resolve) => setImmediate(resolve));
});
