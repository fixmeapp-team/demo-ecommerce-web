import assert from "node:assert/strict";
import { test } from "node:test";
import type { RunReport, ScreenRun, TestCase } from "./report-data.ts";
import { renderReportPage } from "./report-page.ts";

const makeScreenRun = (runChanges: Partial<ScreenRun> = {}): ScreenRun => ({
  screenName: "Desktop",
  screenDetail: "1280 × 720, vi-VN",
  runResult: "passed",
  runSeconds: 1.25,
  stepRecords: [],
  errorTexts: [],
  skipReason: "",
  pictureUrls: [],
  ...runChanges,
});

const makeCase = (caseTitle: string, runChanges?: Partial<ScreenRun>): TestCase => ({
  caseTitle,
  screenRuns: [makeScreenRun(runChanges)],
});

const renderPage = (reportChanges: Partial<RunReport>) =>
  renderReportPage({
    startTime: new Date("2026-12-25T02:00:00Z"),
    runSeconds: 65,
    backendAddress: "http://localhost:8000",
    testScenarios: [],
    runErrors: [],
    ...reportChanges,
  });

const countMatches = (reportPage: string, searchPattern: RegExp) =>
  [...reportPage.matchAll(searchPattern)].length;

test("every scenario has a link to its section, and every case a tab", () => {
  const reportPage = renderPage({
    testScenarios: [
      { appName: "Shop", scenarioName: "Buying", testCases: [makeCase("pays"), makeCase("cancels")] },
      { appName: "Shop", scenarioName: "Orders", testCases: [makeCase("ships"), makeCase("delivers")] },
    ],
  });
  for (const scenarioId of ["scenario-1", "scenario-2"]) {
    assert.ok(reportPage.includes(`<a href="#${scenarioId}">`));
    assert.ok(reportPage.includes(`<section id="${scenarioId}"`));
  }
  assert.equal(countMatches(reportPage, /role="tab"/g), 4);
  assert.equal(countMatches(reportPage, /role="tabpanel"[^>]* hidden>/g), 2);
  assert.ok(reportPage.includes("All 4 tests passed"));
});

test("pictures never load late, as the page would grow while a link scrolls it", () => {
  const reportPage = renderPage({
    testScenarios: [
      {
        appName: "Shop",
        scenarioName: "Buying",
        testCases: [makeCase("pays", { pictureUrls: ["data:image/png;base64,AA=="] })],
      },
    ],
  });
  assert.equal(countMatches(reportPage, /<img [^>]*src="data:image/g), 1);
  assert.equal(countMatches(reportPage, /loading="lazy"/g), 0);
});

test("the links have a row for each app, also when two scenarios share a name", () => {
  const reportPage = renderPage({
    testScenarios: [
      { appName: "Admin", scenarioName: "Accessibility", testCases: [makeCase("works")] },
      { appName: "Shop", scenarioName: "Accessibility", testCases: [makeCase("works")] },
    ],
  });
  assert.equal(countMatches(reportPage, /class="link-row"/g), 2);
  assert.match(reportPage, /<ul aria-label="Shop"><li><a href="#scenario-2">/);
  assert.ok(reportPage.includes("Admin: Accessibility</h2>"));
  assert.ok(reportPage.includes("Shop: Accessibility</h2>"));
});

test("the failed case is open and shows its error", () => {
  const reportPage = renderPage({
    testScenarios: [
      {
        appName: "Shop",
        scenarioName: "Buying",
        testCases: [
          makeCase("pays"),
          makeCase("cancels", { runResult: "failed", errorTexts: ["No button"] }),
        ],
      },
    ],
  });
  assert.match(reportPage, /id="scenario-1-tab-2"[^>]*aria-selected="true"/);
  assert.match(reportPage, /id="scenario-1-tab-1"[^>]*aria-selected="false"/);
  assert.ok(reportPage.includes("No button"));
  assert.ok(reportPage.includes("1 of 2 tests failed"));
});

test("titles, steps and errors are shown as text", () => {
  const hostileText = `<script>alert("1")</script>`;
  const reportPage = renderPage({
    runErrors: [hostileText],
    testScenarios: [
      {
        appName: hostileText,
        scenarioName: hostileText,
        testCases: [
          makeCase(hostileText, {
            runResult: "failed",
            errorTexts: [hostileText],
            stepRecords: [{ stepTitle: hostileText, stepSeconds: 1, hasFailed: true, childSteps: [] }],
            pictureUrls: ["data:image/png;base64,AA=="],
          }),
        ],
      },
    ],
  });
  assert.ok(!reportPage.includes("<script>alert"));
  assert.ok(reportPage.includes("&lt;script&gt;alert(&quot;1&quot;)"));
});

test("a skipped case gives the reason", () => {
  const reportPage = renderPage({
    testScenarios: [
      {
        appName: "Shop",
        scenarioName: "Buying",
        testCases: [makeCase("pays", { runResult: "skipped", skipReason: "Only once" })],
      },
    ],
  });
  assert.ok(reportPage.includes("Only once"));
});

test("a run that failed before its tests shows why", () => {
  const reportPage = renderPage({ runErrors: ["The backend does not answer"] });
  assert.ok(reportPage.includes("The run failed"));
  assert.ok(reportPage.includes("The backend does not answer"));
});
