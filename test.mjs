import test from "node:test";
import assert from "node:assert/strict";
import { stats, quant, grade, advice } from "./model.ts";
test("Median und interpoliertes P95", () => {
  assert.equal(quant([12, 10, 20, 18]), 15);
  assert.equal(quant([0, 100], 0.95), 95);
  assert.ok(Number.isNaN(quant([])));
});
test("Grenzen der Qualitätsklassen", () => {
  assert.deepEqual([0, 29, 30, 50, 70, 85, 95, 100].map(grade), [
    "Critical",
    "Critical",
    "Poor",
    "Moderate",
    "Good",
    "Excellent",
    "Outstanding",
    "Outstanding",
  ]);
});
const idle = [10, 20, 10].map((p) => ({ p, phase: "idle" }));
test("Latenz, Lastanstieg, Ausfälle und Jitter getrennt", () => {
  const s = stats([
    ...idle,
    { p: 35, phase: "down" },
    { p: 65, phase: "up" },
    { p: null, phase: "up" },
  ]);
  assert.equal(s.bloat, 55);
  assert.equal(s.jitter, 10);
  assert.equal(s.lost, 1);
  assert.equal(s.spikes.length, 1);
  assert.ok(advice(s, {}).length >= 3);
  assert.ok(s.scores.Gaming < stats(idle).scores.Gaming);
});
test("Kein Score ohne Messung", () => {
  for (const n of Object.values(stats([]).scores)) assert.ok(Number.isNaN(n));
});
test("Zeitgewichteter Durchsatz und unabhängige Gaming-Eignung", () => {
  const s = stats([
    ...idle,
    { phase: "down", mean: 50, dt: 1000 },
    { phase: "down", mean: 150, dt: 3000 },
  ]);
  assert.equal(s.down, 125);
  assert.equal(s.game(), stats(idle).game());
});
test("Jitter überbrückt weder Messausfälle noch getrennte Durchgänge", () => {
  const series = [
    { p: 10, round: 1 },
    { p: 11, round: 1 },
    { p: null, round: 1 },
    { p: 50, round: 1 },
    { p: 100, round: 2 },
    { p: 103, round: 2 },
  ].map((e) => ({ ...e, phase: "idle" }));
  assert.equal(stats(series).jitter, 2);
});
test("Aufwärmphase bleibt draußen, echte Nullintervalle zählen", () => {
  const s = stats([
    { phase: "down", rate: 999, warmup: true },
    { phase: "down", rate: 0 },
    { phase: "down", rate: 12 },
  ]);
  assert.deepEqual(s.d.samples, [0, 12]);
});
import { level, missing, servers, serverName } from "./model.ts";
test("Farben und Grenzwerte der Score-Ringe", () => {
  assert.equal(level(NaN), missing);
  assert.deepEqual(
    [0, 29, 30, 49, 50, 69, 70, 84, 85, 94, 95, 100].map((n) => level(n).hue),
    [
      "Rot",
      "Rot",
      "Orange",
      "Orange",
      "Gelb",
      "Gelb",
      "Grün",
      "Grün",
      "Türkis",
      "Türkis",
      "Violett",
      "Violett",
    ],
  );
  assert.equal(level(30).name, "Schlecht");
});
test("Alle Internetserver eindeutig benannt", () => {
  assert.equal(
    new Set(servers.slice(1).map((s) => serverName(s, true))).size,
    5,
  );
});
