/**
 * Render the publication-style scenario figure.
 *
 * The renderer deliberately has no filesystem, model, or browser dependencies.
 * Hospitalization series are counts; the SVG displays them in thousands.
 *
 * @param {ScenarioFigureData} data
 * @returns {string}
 */
export function renderScenarioFigure(data) {
  const normalized = normalizeData(data);
  const {
    days,
    times,
    unmitigated,
    scenarios,
    windows,
  } = normalized;

  const width = 780;
  const height = 610;
  const plotLeft = 180;
  const plotRight = 740;
  const plotWidth = plotRight - plotLeft;
  const laneBaselines = [170, 290, 410, 530];
  const plotHeight = 102;
  const yMax = niceCeiling(
    Math.max(
      ...unmitigated,
      ...Object.values(scenarios).flat(),
    ) / 1000,
  );
  const dayToX = (day) => plotLeft + (day / days) * plotWidth;
  const yFor = (value, baseline) =>
    baseline - (Math.max(0, value) / 1000 / yMax) * plotHeight;
  const pathFor = (values, baseline) =>
    times
      .map((time, index) => `${index === 0 ? "M" : "L"}${fmt(dayToX(time))},${fmt(yFor(values[index], baseline))}`)
      .join(" ");
  const areaFor = (values, baseline, window) => {
    if (!window) return "";
    const points = clippedPoints(times, values, window.start, window.end);
    if (points.length < 2) return "";
    const path = points
      .map(([time, value], index) => `${index === 0 ? "M" : "L"}${fmt(dayToX(time))},${fmt(yFor(value, baseline))}`)
      .join(" ");
    return `${path} L${fmt(dayToX(window.end))},${baseline} L${fmt(dayToX(window.start))},${baseline} Z`;
  };

  const vaccineLabel = windowLabel("Vaccination active", windows.vaccine);
  const communityLabel = windowLabel("Social contact changed", windows.community);
  const xTicks = makeTicks(days);
  const title = "Daily hospitalizations (thousands)";

  const lanes = [
    {
      label: "Vaccination only",
      badge: "vaccine",
      color: COLORS.vaccine,
      values: scenarios.vaccine,
      windows: [{ color: COLORS.vaccine, opacity: 0.18, value: windows.vaccine }],
    },
    {
      label: "Social contact only",
      badge: "community",
      color: COLORS.community,
      values: scenarios.community,
      windows: [{ color: COLORS.community, opacity: 0.15, value: windows.community }],
    },
    {
      label: "Antivirals only",
      badge: "antivirals",
      color: COLORS.ink,
      values: scenarios.antivirals,
      windows: [],
    },
    {
      label: "All three",
      badges: ["vaccine", "community", "antivirals"],
      color: COLORS.ink,
      values: scenarios.all,
      windows: [
        { color: COLORS.vaccine, opacity: 0.18, value: windows.vaccine },
        { color: COLORS.community, opacity: 0.15, value: windows.community },
      ],
    },
  ];

  const svg = [];
  svg.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="'IBM Plex Sans','Segoe UI',Arial,sans-serif">`,
    `<title>Daily hospitalizations under influenza intervention scenarios</title>`,
    `<desc>Four intervention scenarios share a common hospitalization scale and a dashed no-interventions reference.</desc>`,
    `<rect width="${width}" height="${height}" fill="#fff"/>`,
    renderKey(vaccineLabel, communityLabel),
    `<text x="${plotLeft}" y="66" font-size="12" font-weight="600" fill="${COLORS.dark}">${title}</text>`,
  );

  lanes.forEach((lane, laneIndex) => {
    const baseline = laneBaselines[laneIndex];
    const isLast = laneIndex === lanes.length - 1;
    svg.push(`<g aria-label="${escapeXml(lane.label)}">`);
    svg.push(
      `<path d="M${plotLeft} ${baseline}H${plotRight}" stroke="#9CA3AF"/>`,
      `<path d="M${plotLeft} ${baseline - plotHeight}H${plotRight}" stroke="#E5E7EB" stroke-dasharray="2 3"/>`,
    );

    for (const section of lane.windows) {
      const area = areaFor(lane.values, baseline, section.value);
      if (area) {
        svg.push(`<path d="${area}" fill="${section.color}" fill-opacity="${section.opacity}"/>`);
      }
    }

    svg.push(
      `<path d="${pathFor(unmitigated, baseline)}" fill="none" stroke="#9CA3AF" stroke-width="1.6" stroke-dasharray="4 3"/>`,
      `<path d="${pathFor(lane.values, baseline)}" fill="none" stroke="${lane.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`,
      `<g font-size="10" fill="#6B7280" text-anchor="end"><text x="172" y="${baseline + 4}">0</text><text x="172" y="${baseline - plotHeight + 4}">${formatTick(yMax)}</text></g>`,
    );

    const badges = lane.badges ?? [lane.badge];
    badges.forEach((badge, index) => {
      svg.push(renderBadge(badge, 24 + index * 24, baseline - 78));
    });
    if (isLast) {
      svg.push(
        `<text x="14" y="${baseline - 54}" font-size="12.5" font-weight="600" fill="${COLORS.dark}">${escapeXml(lane.label)}</text>`,
        `<g font-size="10" fill="#6B7280" text-anchor="middle">${xTicks
          .map((tick) => `<text x="${fmt(dayToX(tick))}" y="${baseline + 18}">${formatTick(tick)}</text>`)
          .join("")}</g>`,
        `<text x="${plotLeft + plotWidth / 2}" y="${baseline + 38}" font-size="11" text-anchor="middle" fill="#374151">Simulation day</text>`,
      );
    } else {
      svg.push(
        `<text x="40" y="${baseline - 74}" font-size="12.5" font-weight="600" fill="${COLORS.dark}">${escapeXml(lane.label)}</text>`,
      );
    }
    svg.push("</g>");
  });

  svg.push("</svg>");
  return svg.join("\n");
}

const COLORS = {
  vaccine: "#0057B7",
  community: "#F59E0B",
  ink: "#1F2937",
  dark: "#111827",
};

function normalizeData(data) {
  if (!data || typeof data !== "object") {
    throw new TypeError("Scenario figure data must be an object");
  }
  const times = asFiniteArray(data.times, "times");
  const days = finiteNumber(data.days, "days");
  if (days <= 0) throw new RangeError("days must be greater than zero");
  if (times.length < 2) throw new RangeError("times must contain at least two points");
  if (times.some((time, index) => time < 0 || time > days || (index > 0 && time < times[index - 1]))) {
    throw new RangeError("times must be sorted and lie between 0 and days");
  }

  const unmitigated = series(data.unmitigated, times.length, "unmitigated");
  const source = data.scenarios;
  if (!source || typeof source !== "object") {
    throw new TypeError("scenarios must contain vaccine, community, antivirals, and all series");
  }
  const scenarios = Object.fromEntries(
    ["vaccine", "community", "antivirals", "all"].map((name) => [
      name,
      series(source[name], times.length, `scenarios.${name}`),
    ]),
  );
  const windows = data.windows ?? {};
  return {
    days,
    times,
    unmitigated,
    scenarios,
    windows: {
      vaccine: normalizeWindow(windows.vaccine, days, "windows.vaccine"),
      community: normalizeWindow(windows.community, days, "windows.community"),
    },
  };
}

function asFiniteArray(value, name) {
  if (!Array.isArray(value) || value.length === 0 || value.some((item) => !Number.isFinite(item))) {
    throw new TypeError(`${name} must be a non-empty array of finite numbers`);
  }
  return value;
}

function finiteNumber(value, name) {
  if (!Number.isFinite(value)) throw new TypeError(`${name} must be a finite number`);
  return value;
}

function series(value, length, name) {
  const values = asFiniteArray(value, name);
  if (values.length !== length) throw new RangeError(`${name} must have the same length as times`);
  return values;
}

function normalizeWindow(value, days, name) {
  if (value == null) return null;
  if (typeof value !== "object") throw new TypeError(`${name} must be null or an object`);
  const start = finiteNumber(value.start, `${name}.start`);
  const end = finiteNumber(value.end, `${name}.end`);
  if (start < 0 || end > days || end <= start) {
    throw new RangeError(`${name} must satisfy 0 <= start < end <= days`);
  }
  return { start, end };
}

function clippedPoints(times, values, start, end) {
  const points = [[start, interpolate(times, values, start)]];
  times.forEach((time, index) => {
    if (time > start && time < end) points.push([time, values[index]]);
  });
  points.push([end, interpolate(times, values, end)]);
  return points;
}

function interpolate(times, values, target) {
  if (target <= times[0]) return values[0];
  const last = times.length - 1;
  if (target >= times[last]) return values[last];
  for (let index = 1; index < times.length; index++) {
    if (target > times[index]) continue;
    const fraction = (target - times[index - 1]) / (times[index] - times[index - 1]);
    return values[index - 1] + fraction * (values[index] - values[index - 1]);
  }
  return values[last];
}

function niceCeiling(value) {
  const target = Math.max(value, 0.001) / 4;
  const exponent = Math.floor(Math.log10(target));
  const scale = 10 ** exponent;
  const mantissa = target / scale;
  const nice = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((candidate) => candidate >= mantissa) ?? 10;
  return nice * scale * 4;
}

function makeTicks(days) {
  const ticks = [0];
  for (let tick = 100; tick < days; tick += 100) ticks.push(tick);
  if (days !== 365 && days > 0 && ticks.at(-1) !== days) ticks.push(days);
  return ticks;
}

function windowLabel(prefix, window) {
  return `${prefix} (${window ? `days ${formatTick(Math.round(window.start))}–${formatTick(Math.round(window.end))}` : "none"})`;
}

function renderKey(vaccineLabel, communityLabel) {
  return `<g font-size="11" fill="#374151"><rect x="14" y="14" width="22" height="12" rx="2" fill="${COLORS.vaccine}" fill-opacity="0.18"/><text x="42" y="24">${escapeXml(vaccineLabel)}</text><rect x="250" y="14" width="22" height="12" rx="2" fill="${COLORS.community}" fill-opacity="0.15"/><text x="278" y="24">${escapeXml(communityLabel)}</text><path d="M520 20H546" stroke="#9CA3AF" stroke-width="1.6" stroke-dasharray="4 3"/><text x="552" y="24">No interventions</text></g><text x="14" y="44" font-size="10" fill="#6B7280">Antivirals are available the whole period, so they have no shading.</text>`;
}

function renderBadge(kind, x, y) {
  const fill = kind === "vaccine" ? COLORS.vaccine : kind === "community" ? COLORS.community : COLORS.ink;
  const icon = kind === "vaccine" ? renderVaccineIcon() : kind === "community" ? renderCommunityIcon() : renderAntiviralIcon();
  return `<g transform="translate(${x},${y})"><circle r="8.5" fill="${fill}" stroke="#fff" stroke-width="1.5"/>${icon}</g>`;
}

function renderVaccineIcon() {
  return `<g transform="rotate(-45)" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"><rect x="-3.5" y="-2" width="7" height="4" rx="0.8"/><path d="M3.5 0H6.5M-3.5 0H-5.5M-5.5 -2.5V2.5"/></g>`;
}

function renderCommunityIcon() {
  return `<circle cx="0" cy="-2.4" r="2.1" fill="#1F2937"/><path d="M-4.4 5.2a4.4 4.4 0 0 1 8.8 0Z" fill="#1F2937"/>`;
}

function renderAntiviralIcon() {
  return `<g transform="rotate(-45)" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"><rect x="-5.5" y="-2.4" width="11" height="4.8" rx="2.4"/><path d="M0 -2.4V2.4"/></g>`;
}

function formatTick(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function fmt(value) {
  return Number(value.toFixed(2));
}

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
  })[character]);
}

/**
 * @typedef {{ start: number, end: number } | null} ScenarioWindow
 * @typedef {{ days: number, times: number[], unmitigated: number[], scenarios: { vaccine: number[], community: number[], antivirals: number[], all: number[] }, windows?: { vaccine?: ScenarioWindow, community?: ScenarioWindow } }} ScenarioFigureData
 */
