#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "smol-toml";
import { renderScenarioFigure } from "./scenario-figure-renderer.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const defaultOutput = join(repoRoot, "build/scenario-figure.svg");
const uiParamsPath = join(repoRoot, "src/config/ui-params.toml");
const defaultWasm = join(
  repoRoot,
  "public/wasm/pandemic-flu-simulator/pandemic_flu_simulator.js",
);
const defaultWasmBinary = join(
  repoRoot,
  "public/wasm/pandemic-flu-simulator/pandemic_flu_simulator_bg.wasm",
);

const args = parseArgs(process.argv.slice(2));
if (args.help) printUsage(0);

const params = await defaultParameters();
const outputPath = resolve(args.output ?? defaultOutput);
const wasm = await loadWasm(defaultWasm, defaultWasmBinary);
const figureData = runScenarios(wasm, params);
const svg = renderScenarioFigure(figureData);

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, svg, "utf8");

console.error(`Wrote ${outputPath}`);

async function defaultParameters() {
  const config = parse(await readFile(uiParamsPath, "utf8"));
  const params = Object.fromEntries(
    Object.entries(config).flatMap(([key, value]) =>
      value && typeof value === "object" && "default" in value
        ? [[key, value.default]]
        : [],
    ),
  );

  for (const value of Object.values(config)) {
    if (!value || typeof value !== "object" || !value.range_with) continue;
    params[value.range_with] = value.range_upper_default;
  }

  params.vaccine_enabled = true;
  return params;
}

async function loadWasm(modulePath, binaryPath) {
  try {
    const module = await import(pathToFileURL(resolve(modulePath)).href);
    await module.default({ module_or_path: await readFile(resolve(binaryPath)) });
    return module;
  } catch (error) {
    throw new Error(
      `Could not load the WASM bundle. Run the app build first with \"plz build\".\n${error.message}`,
      { cause: error },
    );
  }
}

function runScenarios(wasm, input) {
  const days = finiteNumber(input.days, "days");
  const allParams = toModelParams(input);
  const windowParams = {
    ...allParams,
    vaccine_enabled: true,
    antivirals_enabled: true,
    community_enabled: true,
  };
  const configurations = [
    ["vaccine", { vaccine_enabled: true, antivirals_enabled: false, community_enabled: false }],
    ["community", { vaccine_enabled: false, antivirals_enabled: false, community_enabled: true }],
    ["antivirals", { vaccine_enabled: false, antivirals_enabled: true, community_enabled: false }],
    ["all", { vaccine_enabled: true, antivirals_enabled: true, community_enabled: true }],
  ];
  const scenarios = {};
  let times;
  let unmitigated;

  for (const [name, flags] of configurations) {
    const params = { ...allParams, ...flags };
    const model = new wasm.SEIRModelUnified(params);
    try {
      const output = model.run();
      const baselineRows = output.output.Unmitigated?.HospitalIncidence;
      const mitigatedRows = output.output.Mitigated?.HospitalIncidence;
      if (!baselineRows || !mitigatedRows) {
        throw new Error(`WASM output for ${name} is missing HospitalIncidence data`);
      }
      const currentTimes = baselineRows.map((row) => row.time);
      if (!times) {
        times = currentTimes;
        unmitigated = sumGroupedValues(baselineRows);
      } else if (JSON.stringify(times) !== JSON.stringify(currentTimes)) {
        throw new Error(`WASM output for ${name} uses a different time grid`);
      }
      scenarios[name] = sumGroupedValues(mitigatedRows);
    } finally {
      model.free();
    }
  }

  return {
    days,
    times,
    unmitigated,
    scenarios,
    windows: {
      vaccine: vaccineWindow(windowParams),
      community: communityWindow(windowParams),
    },
  };
}

function toModelParams(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Parameter JSON must contain an object");
  }
  const params = { ...input };
  if (Number.isFinite(params.initial_infections_per_million)) {
    params.initial_infections =
      params.population * (params.initial_infections_per_million / 1_000_000);
    delete params.initial_infections_per_million;
  }
  if (!Number.isFinite(params.initial_infections)) {
    throw new TypeError(
      "Parameter JSON must contain initial_infections_per_million (app export) or initial_infections",
    );
  }
  return params;
}

function sumGroupedValues(rows) {
  return rows.map((row) => row.grouped_values.reduce((sum, value) => sum + value, 0));
}

function vaccineWindow(params) {
  if (
    !params.vaccine_enabled ||
    params.vaccine_administration_rate <= 0 ||
    params.vaccine_doses_available <= 0
  ) return null;
  const end = Math.min(
    params.days,
    params.vaccine_start + params.vaccine_doses_available / params.vaccine_administration_rate,
  );
  return end > params.vaccine_start ? { start: params.vaccine_start, end } : null;
}

function communityWindow(params) {
  if (!params.community_enabled || params.community_duration <= 0) return null;
  const end = Math.min(params.days, params.community_start + params.community_duration);
  return end > params.community_start ? { start: params.community_start, end } : null;
}

function finiteNumber(value, name) {
  if (!Number.isFinite(value)) throw new TypeError(`${name} must be a finite number`);
  return value;
}

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") result.help = true;
    else if (arg === "--output") result.output = argv[++index];
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return result;
}

function printUsage(code) {
  console.error("Usage: node scripts/scenario-figure.mjs [--output FIGURE.svg]");
  console.error("Defaults come from src/config/ui-params.toml with vaccination enabled.");
  console.error("The default output is build/scenario-figure.svg.");
  process.exit(code);
}
