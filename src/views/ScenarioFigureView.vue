<script setup lang="ts">
import { ref, shallowRef } from "vue";
import {
  ChartFacets,
  LineChart,
  type AreaSection,
  type Series,
} from "cfasim-ui/charts";
import { runModel } from "../composables/useModelRun";
import {
  createParamsStore,
  type OutputItemGrouped,
  type Parameters,
} from "../composables/useParams";
import {
  LEGEND_STYLE,
  TICK_LABEL_STYLE,
  Y_GRID_STYLE,
  pickScale,
  scaledTickFormat,
  type Scale,
} from "../utils/chartScale";
import {
  communityWindow,
  formatDayRange,
  vaccineWindow,
  type DayWindow,
} from "../utils/interventionWindows";

type Intervention = "vaccine" | "community" | "antivirals";

interface Scenario {
  title: string;
  interventions: Intervention[];
}

interface WindowStyle {
  label: string;
  fillColor: string;
  lineColor: string;
  opacity: number;
}

interface Panel extends Scenario {
  series: Series[];
  areaSections: AreaSection[];
  /** Largest daily value drawn in the panel. */
  peak: number;
}

interface Figure {
  panels: Panel[];
  scale: Scale;
}

const VACCINE_WINDOW: WindowStyle = {
  label: "Vaccination",
  fillColor: "#0057b7",
  lineColor: "#0057b7",
  opacity: 0.18,
};
// The line is darker than the fill, which is too light for a line on white.
const COMMUNITY_WINDOW: WindowStyle = {
  label: "Changes in social contact",
  fillColor: "#f59e0b",
  lineColor: "#b45309",
  opacity: 0.15,
};
const REFERENCE_COLOR = "#9ca3af";
const TITLE_STYLE = { fontSize: 19, lineHeight: 24 };
// Space between the "No interventions" key and the first panel.
const LEGEND_GAP = 20;
// Focus the figure on the main hospitalization wave while retaining the full
// 365-day simulation in the underlying data.
const X_MIN = 0;
const X_MAX = 300;
const X_TICKS = 100;
const MITIGATED_SERIES_INDEX = 1;
const MITIGATED_STROKE_WIDTH = 2.4;

const SCENARIOS: Scenario[] = [
  { title: "Vaccination only", interventions: ["vaccine"] },
  { title: "Social contact only", interventions: ["community"] },
  {
    title: "Antiviral treatment only",
    interventions: ["antivirals"],
  },
  {
    title: "All three interventions",
    interventions: ["vaccine", "community", "antivirals"],
  },
];

const figure = shallowRef<Figure | null>(null);
const error = ref<string | null>(null);

function totals(rows: OutputItemGrouped[]): number[] {
  return rows.map((row) =>
    row.grouped_values.reduce((sum, value) => sum + value, 0),
  );
}

// The scenario's line takes the window's color for as long as the window
// lasts. Where two windows overlap, the later section in the list wins.
function windowSection(
  style: WindowStyle,
  window: DayWindow | null,
): AreaSection[] {
  if (!window) return [];
  const start = Math.max(window.start, X_MIN);
  const end = Math.min(window.end, X_MAX);
  if (end <= start) return [];
  return [
    {
      seriesIndex: MITIGATED_SERIES_INDEX,
      startX: start,
      endX: end,
      color: style.fillColor,
      opacity: style.opacity,
      lineColor: style.lineColor,
      strokeWidth: MITIGATED_STROKE_WIDTH,
      label: `${style.label} (days ${formatDayRange(window)})`,
      legend: "inline",
    },
  ];
}

function clipSeries(
  x: number[],
  y: number[],
): { x: number[]; y: number[] } {
  const visible = x
    .map((value, index) => ({ value, index }))
    .filter(({ value }) => value >= X_MIN && value <= X_MAX);
  return {
    x: visible.map(({ value }) => value),
    y: visible.map(({ index }) => y[index]),
  };
}

// Antivirals have no shaded window, but their label belongs in the same
// inline legend row as the two time-limited interventions. The transparent
// section contributes only that label and does not add visible chart marks.
function antiviralSection(days: number[]): AreaSection[] {
  return [
    {
      startX: days[0],
      endX: days[days.length - 1],
      color: "#1f2937",
      opacity: 0,
      strokeWidth: 0,
      barOpacity: 0,
      label: "Antiviral treatment (all days)",
      legend: "inline",
    },
  ];
}

async function buildPanel(
  scenario: Scenario,
  parameters: Parameters,
): Promise<Panel> {
  const enabled = (intervention: Intervention) =>
    scenario.interventions.includes(intervention);
  const { output } = await runModel({
    ...parameters,
    vaccine_enabled: enabled("vaccine"),
    community_enabled: enabled("community"),
    antivirals_enabled: enabled("antivirals"),
  });
  const reference = output.Unmitigated?.HospitalIncidence;
  const mitigated = output.Mitigated?.HospitalIncidence;
  if (!reference || !mitigated) {
    throw new Error(`No hospitalization output for "${scenario.title}"`);
  }
  const days = reference.map((row) => row.time);
  const referenceTotals = totals(reference);
  const mitigatedTotals = totals(mitigated);
  const referenceSeries = clipSeries(days, referenceTotals);
  const mitigatedSeries = clipSeries(days, mitigatedTotals);
  return {
    ...scenario,
    peak: Math.max(...referenceSeries.y, ...mitigatedSeries.y),
    series: [
      {
        x: referenceSeries.x,
        y: referenceSeries.y,
        color: REFERENCE_COLOR,
        dashed: true,
        legend: "No interventions",
      },
      {
        x: mitigatedSeries.x,
        y: mitigatedSeries.y,
        strokeWidth: MITIGATED_STROKE_WIDTH,
        // One name in the CSV for every panel; the panel title says which.
        legend: "With interventions",
        showInLegend: false,
      },
    ],
    areaSections: [
      ...windowSection(
        VACCINE_WINDOW,
        enabled("vaccine") ? vaccineWindow(parameters) : null,
      ),
      ...windowSection(
        COMMUNITY_WINDOW,
        enabled("community") ? communityWindow(parameters) : null,
      ),
      ...(enabled("antivirals") ? antiviralSection(referenceSeries.x) : []),
    ],
  };
}

async function buildFigure(parameters: Parameters): Promise<Figure> {
  const panels: Panel[] = [];
  for (const scenario of SCENARIOS) {
    panels.push(await buildPanel(scenario, parameters));
  }
  const peak = Math.max(...panels.map((panel) => panel.peak));
  return { panels, scale: pickScale(peak) };
}

// The parameters come from the query string, as in the app, and nothing on
// this page edits them, so the figure is built once. The three `*_enabled`
// flags are set per scenario, whatever the link says.
buildFigure(createParamsStore().exportParams()).then(
  (built) => {
    figure.value = built;
  },
  (cause) => {
    error.value = cause instanceof Error ? cause.message : String(cause);
  },
);

function figureTitle(scale: Scale): string {
  const unit = scale.unit.toLowerCase();
  return `Example results: Daily hospitalizations${unit ? ` (${unit})` : ""}`;
}
</script>

<template>
  <main class="scenario-figure">
    <p v-if="error" role="alert">Error: {{ error }}</p>
    <p v-else-if="!figure">Running model…</p>
    <ChartFacets v-else :facets="figure.panels" :columns="1" :title="figureTitle(figure.scale)"
      :title-style="TITLE_STYLE" :legend-gap="LEGEND_GAP" filename="scenario-figure">
      <template #default="{ facet, index }">
        <LineChart :title="facet.title" :series="facet.series" :area-sections="facet.areaSections" :x-label="index === figure.panels.length - 1 ? 'Simulation day' : undefined
          " :x-min="X_MIN" :x-max="X_MAX" :x-ticks="X_TICKS" :y-min="0"
          :y-tick-format="scaledTickFormat(figure.scale.divisor)" :y-grid="Y_GRID_STYLE" y-tick-label-position="above"
          :tick-label-style="TICK_LABEL_STYLE" :legend-style="LEGEND_STYLE" :height="170" />
      </template>
    </ChartFacets>
  </main>
</template>

<style scoped>
/* Always the light scheme, with colour re-resolved under it, so the saved
   figure does not depend on the viewer's theme. */
.scenario-figure {
  max-width: 780px;
  margin: 0 auto;
  padding: var(--space-6);
  color-scheme: light;
  color: var(--color-text);
  background: var(--color-bg-0);
}

/* ChartFacets fixes 16px under its title, inline. The key belongs to the
   title, so it sits close under it. The saved image follows the page. */
.scenario-figure :deep(.chart-facets-frame > .chart-facets-text:first-child) {
  margin-bottom: 6px !important;
}
</style>
