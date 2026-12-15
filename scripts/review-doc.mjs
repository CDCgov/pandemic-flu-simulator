import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";

const OUTPUT_DIR = "build/review";
const UI_TEXT = JSON.parse(readFileSync("src/config/ui-text.json", "utf8"));

// The scenario the charts and tables show: the defaults plus these parameters.
const SCENARIO_QUERY = "?vaccine_enabled=true";

// Narrow enough that every chart grid is a single column, so all figures
// share one width and their text is the same size in the document.
const VIEWPORT = { width: 1100, height: 1200 };

// Fails on a renamed or removed key, so it cannot reach the document as
// "undefined".
function uiText(key) {
  let value = UI_TEXT;
  for (const part of key.split(".")) value = value?.[part];
  if (typeof value !== "string") {
    throw new Error(`src/config/ui-text.json has no "${key}"`);
  }
  return value;
}

function clean(text) {
  return text.replace(/\s+/g, " ").trim();
}

function markdownRow(cells) {
  const escaped = cells.map((cell) => clean(cell).replaceAll("|", "\\|"));
  return `| ${escaped.join(" | ")} |`;
}

function markdownTable([head, ...body]) {
  const separator = head.map(() => "---");
  return [head, separator, ...body].map(markdownRow).join("\n");
}

async function captureCharts(page) {
  const charts = [];
  for (const chart of await page.locator("[data-review-chart]").all()) {
    const title = clean(await chart.locator("h2, h3").innerText());
    // The heading of the section a set of charts sits under, if it has one.
    const group = await chart.evaluate(
      (element) =>
        element.closest("section:has(> h1)")?.querySelector("h1").textContent,
    );
    const file = `figures/${await chart.getAttribute("data-review-chart")}.png`;
    await chart.locator(".line-chart-wrapper > svg").screenshot({
      path: `${OUTPUT_DIR}/${file}`,
      // Each heading overlaps the top few pixels of its chart.
      style: "h2, h3 { visibility: hidden }",
    });
    charts.push({ title, file, group });
  }
  return charts;
}

// The summary tab stays mounted while hidden, so its text is readable from
// the charts tab.
async function readNotes(page) {
  const notes = await page.locator(".summary > p").allTextContents();
  return notes.map(clean);
}

function readTables(page) {
  return page.locator(".summary__section").evaluateAll((sections) =>
    sections.map((section) => ({
      title: section.querySelector(".summary__title").textContent,
      rows: Array.from(section.querySelectorAll("tr"), (row) =>
        Array.from(row.children, (cell) => cell.textContent),
      ),
    })),
  );
}

async function readApp(url) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: VIEWPORT,
      deviceScaleFactor: 2,
      colorScheme: "light",
    });
    await page.goto(url + SCENARIO_QUERY);
    await page.locator("[data-review-chart]").first().waitFor();
    const app = {
      scenario: await page.locator(".results__header > *").allInnerTexts(),
      charts: await captureCharts(page),
      notes: await readNotes(page),
      tables: await readTables(page),
    };
    if (app.tables.length === 0) throw new Error("Found no summary tables");
    return app;
  } finally {
    await browser.close();
  }
}

function splitBeforeHeading(markdown, heading) {
  const marker = `\n${heading}\n`;
  const index = markdown.indexOf(marker);
  if (index === -1) {
    throw new Error(
      `docs/model.md has no "${heading}" at the expected position`,
    );
  }
  return [markdown.slice(0, index).trim(), markdown.slice(index + 1).trim()];
}

function readModelSections() {
  // Reuse the generated parameter cards, including defaults, ranges,
  // presets, and references, without changing the standalone model docs.
  const markdown = readFileSync("docs/model.md", "utf8");
  const parameterHeading = "## Parameter values";
  const [model, parameters] = splitBeforeHeading(markdown, parameterHeading);
  const [, durationAndGroups] = splitBeforeHeading(
    parameters,
    "#### Simulation duration (days)",
  );
  const [duration, populationAndGroups] = splitBeforeHeading(
    durationAndGroups,
    "#### Population size",
  );
  const [population, viralAndInterventions] = splitBeforeHeading(
    populationAndGroups,
    "#### Pandemic severity presets",
  );
  const [viral, interventions] = splitBeforeHeading(
    viralAndInterventions,
    "### Vaccination",
  );
  const [vaccineSetup, vaccineEffectiveness] = splitBeforeHeading(
    interventions,
    "#### Vaccine effectiveness against infection",
  );
  const [vaccineComponents, otherInterventions] = splitBeforeHeading(
    vaccineEffectiveness,
    "### Antiviral treatment",
  );
  const contactPresetHeading = "#### Contact pattern presets";
  const [otherControls, contactPresets] = splitBeforeHeading(
    otherInterventions,
    contactPresetHeading,
  );

  const { ve_symptomatic_label, ve_symptomatic_hint, contact_preset_hint } =
    UI_TEXT.sidebar.groups.interventions;
  const sidebar = [
    "# [Sidebar]",
    uiText("sidebar.intro"),
    duration.replace(/^#### /, "## "),
    `## ${uiText("sidebar.groups.population.heading")}`,
    uiText("sidebar.groups.population.preset_hint"),
    population.replace(/^#### /gm, "### "),
    `## ${uiText("sidebar.groups.viral.heading")}`,
    uiText("sidebar.groups.viral.preset_hint"),
    viral.replace(/^#(#{3,4} )/gm, "$1"),
    `## ${uiText("sidebar.groups.interventions.heading")}`,
    vaccineSetup,
    `#### ${ve_symptomatic_label}`,
    ve_symptomatic_hint,
    vaccineComponents,
    otherControls,
    contactPresetHeading,
    contact_preset_hint,
    contactPresets.slice(contactPresetHeading.length).trimStart(),
  ];
  return {
    sidebar,
    model: [
      model,
      parameterHeading,
      "[Parameter values, listed earlier in this packet for purposes of review, go here.]",
    ],
  };
}

function toMarkdown({ scenario, charts, notes, tables }, { sidebar, model }) {
  const blocks = [
    ...sidebar,
    `# [${uiText("tabs.charts")} pane] ${uiText("title")}`,
    uiText("intro"),
    ...scenario.map(clean),
    "[Note to reviewers: To facilitate commentary, these images show vaccination on but otherwise default values.]",
  ];
  let currentGroup;
  for (const { title, file, group } of charts) {
    if (group && group !== currentGroup) blocks.push(`## ${clean(group)}`);
    currentGroup = group;
    blocks.push(`${group ? "###" : "##"} ${title}`, `![${title}](${file})`);
  }
  blocks.push(`# ${uiText("tabs.summary")}`, ...notes);
  for (const { title, rows } of tables) {
    blocks.push(`## ${clean(title)}`, markdownTable(rows));
  }
  blocks.push(...model);
  return blocks.join("\n\n") + "\n";
}

const modelSections = readModelSections();
rmSync(OUTPUT_DIR, { recursive: true, force: true });
mkdirSync(`${OUTPUT_DIR}/figures`, { recursive: true });

const server = await createServer({
  server: { host: "127.0.0.1", port: 0 },
  logLevel: "warn",
});
let app;
try {
  await server.listen();
  app = await readApp(server.resolvedUrls.local[0]);
} finally {
  await server.close();
}

writeFileSync(`${OUTPUT_DIR}/review.md`, toMarkdown(app, modelSections));

const commit = execFileSync("git", ["describe", "--always", "--dirty"], {
  encoding: "utf8",
}).trim();
const today = new Date().toISOString().slice(0, 10);

// Extra arguments customize the DOCX, e.g. --reference-doc=template.docx.
execFileSync(
  "pandoc",
  [
    `${OUTPUT_DIR}/review.md`,
    "--from=gfm+tex_math_dollars",
    `--resource-path=${OUTPUT_DIR}`,
    `--metadata=title:${uiText("title")}`,
    `--metadata=subtitle:${uiText("links.source_code")} at ${commit}`,
    `--metadata=date:${today}`,
    `--output=${OUTPUT_DIR}/review.docx`,
    ...process.argv.slice(2),
  ],
  { stdio: "inherit" },
);
console.log(`Wrote ${OUTPUT_DIR}/review.docx`);
