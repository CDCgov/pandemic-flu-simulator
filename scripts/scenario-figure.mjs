// Saves the scenario comparison figure as an SVG, through the chart's own
// "Save SVG" menu item. Usage: plz scenario-figure [output.svg] [?query]
// The query sets parameters as in a shared link, e.g. "?r0=2".

import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

const [outputPath = "build/scenario-figure.svg", query = ""] =
  process.argv.slice(2);

async function saveFigure(url) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1000, height: 1200 },
      colorScheme: "light",
    });
    await page.goto(`${url}${query}#scenario-figure`);
    await page.getByRole("button", { name: "Chart options" }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: "Save SVG" }).click();
    await (await download).saveAs(outputPath);
  } finally {
    await browser.close();
  }
}

mkdirSync(dirname(outputPath), { recursive: true });
const server = await createServer({
  server: { host: "127.0.0.1", port: 0 },
  logLevel: "warn",
});
try {
  await server.listen();
  await saveFigure(server.resolvedUrls.local[0]);
} finally {
  await server.close();
}
console.log(`Wrote ${outputPath}`);
