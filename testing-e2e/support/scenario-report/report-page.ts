import {
  type CaseResult,
  findCaseResult,
  findScenarioResult,
  type RunReport,
  type ScreenRun,
  type StepRecord,
  type TestCase,
  type TestScenario,
} from "./report-data.ts";
import { pageScript } from "./page-script.ts";
import { pageStyles } from "./page-styles.ts";

const RESULT_SIGNS: Record<CaseResult, string> = { passed: "✓", failed: "✕", flaky: "!", skipped: "–" };
const RESULT_WORDS: Record<CaseResult, string> = {
  passed: "Passed",
  failed: "Failed",
  flaky: "Passed on retry",
  skipped: "Skipped",
};

const HTML_SIGNS: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const escapeText = (plainText: string) =>
  plainText.replace(/[&<>"']/g, (textSign) => HTML_SIGNS[textSign] ?? "");

const formatSeconds = (secondCount: number) =>
  secondCount < 60
    ? `${secondCount.toFixed(1)} s`
    : `${Math.floor(secondCount / 60)} min ${Math.round(secondCount % 60)} s`;

const startWithCapital = (plainText: string) => plainText.charAt(0).toUpperCase() + plainText.slice(1);

/** The sign shows the result without color, the hidden word tells it to screen readers. */
const renderSign = (caseResult: CaseResult) =>
  `<span class="sign ${caseResult}"><span aria-hidden="true">${RESULT_SIGNS[caseResult]}</span><span class="hidden-text">${RESULT_WORDS[caseResult]}: </span></span>`;

function countSteps(stepRecords: StepRecord[]): number {
  return stepRecords.reduce(
    (stepTotal, { childSteps }) => stepTotal + (childSteps.length === 0 ? 1 : countSteps(childSteps)),
    0,
  );
}

function renderSteps(stepRecords: StepRecord[]): string {
  const stepItems = stepRecords.map(
    ({ stepTitle, stepSeconds, hasFailed, childSteps }) =>
      `<li${hasFailed ? ' class="failed-step"' : ""}><span class="step-title">${escapeText(stepTitle)}</span> <span class="step-time">${formatSeconds(stepSeconds)}</span>${childSteps.length === 0 ? "" : renderSteps(childSteps)}</li>`,
  );
  return `<ol>${stepItems.join("")}</ol>`;
}

function renderScreenRun(screenRun: ScreenRun, caseTitle: string): string {
  const {
    screenName,
    screenDetail,
    runResult,
    runSeconds,
    stepRecords,
    errorTexts,
    skipReason,
    pictureUrls,
  } = screenRun;
  const stepCount = countSteps(stepRecords);
  const runFacts = [
    RESULT_WORDS[runResult],
    ...(runResult === "skipped" ? [] : [formatSeconds(runSeconds)]),
    screenDetail,
  ];
  return `<article class="screen-run">
<h4>${renderSign(runResult)}${escapeText(screenName)}</h4>
<p class="run-facts">${runFacts.filter(Boolean).map(escapeText).join(" · ")}</p>
${runResult === "skipped" && skipReason !== "" ? `<p class="skip-reason">${escapeText(skipReason)}</p>` : ""}
${errorTexts.map((errorText) => `<pre class="error-text" tabindex="0">${escapeText(errorText)}</pre>`).join("")}
${
  pictureUrls.length === 0
    ? ""
    : `<div class="picture-list">${pictureUrls
        .map(
          (pictureUrl, pictureIndex) =>
            `<button type="button" class="picture-button"><img loading="lazy" src="${pictureUrl}" alt="${escapeText(`Last screen${pictureUrls.length > 1 ? ` of browser ${pictureIndex + 1}` : ""}: ${caseTitle}, ${screenName}`)}"></button>`,
        )
        .join("")}</div>`
}
${
  stepCount === 0
    ? ""
    : `<details${runResult === "failed" ? " open" : ""}><summary>${stepCount} ${stepCount === 1 ? "step" : "steps"}</summary>${renderSteps(stepRecords)}</details>`
}
</article>`;
}

function renderScenario(testScenario: TestScenario, scenarioIndex: number): string {
  const { appName, scenarioName, testCases } = testScenario;
  const fullName = appName === "" ? scenarioName : `${appName}: ${scenarioName}`;
  const scenarioId = `scenario-${scenarioIndex + 1}`;
  // A failed case is what the reader looks for.
  const chosenIndex = Math.max(
    0,
    testCases.findIndex((testCase) => findCaseResult(testCase) === "failed"),
  );
  const renderTab = (testCase: TestCase, caseIndex: number) => {
    const isChosen = caseIndex === chosenIndex;
    return `<button type="button" role="tab" id="${scenarioId}-tab-${caseIndex + 1}" aria-controls="${scenarioId}-case-${caseIndex + 1}" aria-selected="${isChosen}"${isChosen ? "" : ' tabindex="-1"'}>${renderSign(findCaseResult(testCase))}<span>${escapeText(startWithCapital(testCase.caseTitle))}</span></button>`;
  };
  const renderPanel = (testCase: TestCase, caseIndex: number) =>
    `<div role="tabpanel" id="${scenarioId}-case-${caseIndex + 1}" aria-labelledby="${scenarioId}-tab-${caseIndex + 1}"${caseIndex === chosenIndex ? "" : " hidden"}>
<h3 class="hidden-text">${escapeText(startWithCapital(testCase.caseTitle))}</h3>
<div class="run-list">${testCase.screenRuns.map((screenRun) => renderScreenRun(screenRun, testCase.caseTitle)).join("\n")}</div>
</div>`;
  return `<section id="${scenarioId}" aria-labelledby="${scenarioId}-name" tabindex="-1">
<h2 id="${scenarioId}-name">${renderSign(findScenarioResult(testScenario))}${escapeText(fullName)}</h2>
<p class="case-count">${testCases.length} ${testCases.length === 1 ? "test case" : "test cases"}</p>
<div role="tablist" aria-labelledby="${scenarioId}-name">${testCases.map(renderTab).join("")}</div>
${testCases.map(renderPanel).join("\n")}
</section>`;
}

function renderSummary({
  startTime,
  runSeconds,
  backendAddress,
  testScenarios,
  runErrors,
}: RunReport): string {
  const runResults = testScenarios.flatMap(({ testCases }) =>
    testCases.flatMap(({ screenRuns }) => screenRuns.map(({ runResult }) => runResult)),
  );
  const countResult = (wantedResult: CaseResult) =>
    runResults.filter((runResult) => runResult === wantedResult).length;
  const failedCount = countResult("failed");
  const hasFailed = failedCount > 0 || runErrors.length > 0;
  const mainMessage =
    failedCount > 0
      ? `${failedCount} of ${runResults.length} tests failed`
      : hasFailed
        ? "The run failed"
        : `All ${runResults.length - countResult("skipped")} tests passed`;
  const resultCounts = (["passed", "failed", "flaky", "skipped"] as const)
    .filter((caseResult) => countResult(caseResult) > 0)
    .map((caseResult) => `${countResult(caseResult)} ${RESULT_WORDS[caseResult].toLowerCase()}`);
  // The run may be in a container without the time zone of the reader: the page's script shows their time.
  const worldTime = startTime.toLocaleString("en-GB", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "UTC",
  });
  return `<header>
<p class="report-kind">End-to-end test report</p>
<h1>${renderSign(hasFailed ? "failed" : "passed")}${mainMessage}</h1>
<p class="result-counts">${resultCounts.join(" · ")}</p>
<dl>
<div><dt>Started</dt><dd><time datetime="${startTime.toISOString()}">${worldTime} UTC</time></dd></div>
<div><dt>Duration</dt><dd>${formatSeconds(runSeconds)}</dd></div>
<div><dt>Backend</dt><dd>${escapeText(backendAddress)}</dd></div>
</dl>
<p class="reading-help">Each test case runs on several screens. WebKit is the engine of Safari. The pictures show the end of the test.</p>
${runErrors.map((runError) => `<pre class="error-text" tabindex="0">${escapeText(runError)}</pre>`).join("")}
</header>`;
}

/** One row per app, so that all links fit. */
function renderLinkRow(appName: string, testScenarios: TestScenario[]): string {
  const scenarioLinks = testScenarios.flatMap((testScenario, scenarioIndex) =>
    testScenario.appName === appName
      ? [
          `<li><a href="#scenario-${scenarioIndex + 1}">${renderSign(findScenarioResult(testScenario))}${escapeText(testScenario.scenarioName)}</a></li>`,
        ]
      : [],
  );
  const appLabel = escapeText(appName);
  return `<div class="link-row">${appName === "" ? "" : `<span class="app-name">${appLabel}</span>`}<ul${appName === "" ? "" : ` aria-label="${appLabel}"`}>${scenarioLinks.join("")}</ul></div>`;
}

/** One file with everything inside, so that it can be sent to others. */
export function renderReportPage(runReport: RunReport): string {
  const { testScenarios } = runReport;
  const appNames = [...new Set(testScenarios.map(({ appName }) => appName))];
  return `<!doctype html>
<html lang="en" style="--row-count: ${Math.max(1, appNames.length)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>End-to-end test report</title>
<style>${pageStyles}</style>
</head>
<body>
<nav aria-label="Scenarios">${appNames.map((appName) => renderLinkRow(appName, testScenarios)).join("")}</nav>
<main>
${renderSummary(runReport)}
${testScenarios.map(renderScenario).join("\n")}
</main>
<footer>For developers: the report of Playwright, with the recordings of failed tests, is in <a href="technical/index.html">technical/index.html</a> next to this file.</footer>
<dialog aria-label="Picture"><button type="button" class="close-button">Close</button><img alt=""></dialog>
<script>${pageScript}</script>
</body>
</html>
`;
}
