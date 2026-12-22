import assert from "node:assert/strict";
import test from "node:test";
import { renderScenarioFigure } from "./scenario-figure-renderer.mjs";

const data = {
  days: 365,
  times: [0, 100, 200, 300, 365],
  unmitigated: [0, 1000, 5000, 1000, 0],
  scenarios: {
    vaccine: [0, 900, 4000, 800, 0],
    community: [0, 950, 4500, 900, 0],
    antivirals: [0, 800, 3500, 700, 0],
    all: [0, 600, 2500, 500, 0],
  },
  windows: {
    vaccine: { start: 100, end: 225 },
    community: { start: 80, end: 122 },
  },
};

test("renders the four scenarios with plain inline SVG shapes", () => {
  const svg = renderScenarioFigure(data);
  assert.match(svg, /Daily hospitalizations \(thousands\)/);
  assert.match(svg, /Vaccination active \(days 100–225\)/);
  assert.match(svg, /Social contact changed \(days 80–122\)/);
  assert.match(svg, /All three/);
  assert.doesNotMatch(svg, /<use|<marker|<defs/);
  assert.match(svg, /fill-opacity="0\.18"/);
  assert.match(svg, /fill-opacity="0\.15"/);
});

test("uses one common maximum for every lane", () => {
  const svg = renderScenarioFigure(data);
  assert.equal((svg.match(/>5<\/text>/g) ?? []).length, 4);
});

test("accepts disabled intervention windows", () => {
  const svg = renderScenarioFigure({ ...data, windows: { vaccine: null, community: null } });
  assert.match(svg, /Vaccination active \(none\)/);
  assert.match(svg, /Social contact changed \(none\)/);
});
