import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase as PlaywrightTest,
  TestError,
  TestResult,
  TestStep,
} from "@playwright/test/reporter";
import { apiAddress } from "../settings.ts";
import type { CaseResult, ScreenRun, StepRecord, TestScenario } from "./report-data.ts";
import { renderReportPage } from "./report-page.ts";

const ENGINE_NAMES: Record<string, string> = { chromium: "Chromium", webkit: "WebKit", firefox: "Firefox" };
const SHOWN_STEPS = ["test.step", "pw:api", "expect"];

/** "desktop-abroad" becomes "Desktop abroad". */
function makeReadableName(technicalName: string): string {
  const spacedName = technicalName.replaceAll("-", " ");
  return spacedName.charAt(0).toUpperCase() + spacedName.slice(1);
}

/** "tests/admin/manage-markets.spec.ts" is the scenario "Manage markets" of the app "Admin". */
function readScenarioNames(testFolder: string, testFile: string) {
  const filePath = relative(testFolder, testFile).replace(/\.spec\.ts$/, "");
  const pathParts = filePath.split(/[\\/]/).map(makeReadableName);
  return { scenarioName: pathParts.pop() ?? "", appName: pathParts.join(" ") };
}

function readErrorText({ message: errorMessage, value: thrownValue }: TestError): string {
  return stripVTControlCharacters(errorMessage ?? thrownValue ?? "Unknown error");
}

function findRunResult(playwrightTest: PlaywrightTest): CaseResult {
  const testOutcome = playwrightTest.outcome();
  if (testOutcome === "expected") return "passed";
  return testOutcome === "unexpected" ? "failed" : testOutcome;
}

function collectSteps(testSteps: TestStep[]): StepRecord[] {
  return testSteps
    .filter(({ category: stepCategory }) => SHOWN_STEPS.includes(stepCategory))
    .map((testStep) => ({
      stepTitle: testStep.title,
      stepSeconds: testStep.duration / 1000,
      hasFailed: testStep.error !== undefined,
      // Only our own steps have parts worth reading.
      childSteps: testStep.category === "test.step" ? collectSteps(testStep.steps) : [],
    }));
}

function collectPictures(lastResult: TestResult | undefined): string[] {
  return (lastResult?.attachments ?? []).flatMap(({ contentType, path: picturePath }) =>
    contentType === "image/png" && picturePath !== undefined
      ? [`data:image/png;base64,${readFileSync(picturePath).toString("base64")}`]
      : [],
  );
}

function makeScreenRun(playwrightTest: PlaywrightTest): ScreenRun {
  const testProject = playwrightTest.parent.project();
  const { viewport: screenSize, locale: pageLanguage, defaultBrowserType } = testProject?.use ?? {};
  const lastResult = playwrightTest.results.at(-1);
  const skipNote = playwrightTest.annotations.find(({ type: noteType }) => noteType === "skip");
  return {
    screenName: makeReadableName(testProject?.name ?? ""),
    screenDetail: [
      screenSize ? `${screenSize.width} × ${screenSize.height}` : "",
      pageLanguage ?? "",
      ENGINE_NAMES[defaultBrowserType ?? ""] ?? "",
    ]
      .filter(Boolean)
      .join(", "),
    runResult: findRunResult(playwrightTest),
    runSeconds: (lastResult?.duration ?? 0) / 1000,
    stepRecords: collectSteps(lastResult?.steps ?? []),
    errorTexts: (lastResult?.errors ?? []).map(readErrorText),
    skipReason: skipNote?.description ?? (lastResult === undefined ? "The run ended before this test" : ""),
    pictureUrls: collectPictures(lastResult),
  };
}

function groupByScenario(testFolder: string, playwrightTests: PlaywrightTest[]): TestScenario[] {
  const testScenarios: TestScenario[] = [];
  for (const playwrightTest of playwrightTests) {
    const { appName, scenarioName } = readScenarioNames(testFolder, playwrightTest.location.file);
    let testScenario = testScenarios.find(
      (knownScenario) => knownScenario.appName === appName && knownScenario.scenarioName === scenarioName,
    );
    if (testScenario === undefined) {
      testScenario = { appName, scenarioName, testCases: [] };
      testScenarios.push(testScenario);
    }
    let testCase = testScenario.testCases.find(({ caseTitle }) => caseTitle === playwrightTest.title);
    if (testCase === undefined) {
      testCase = { caseTitle: playwrightTest.title, screenRuns: [] };
      testScenario.testCases.push(testCase);
    }
    testCase.screenRuns.push(makeScreenRun(playwrightTest));
  }
  return testScenarios.sort(
    (firstOne, secondOne) =>
      firstOne.appName.localeCompare(secondOne.appName) ||
      firstOne.scenarioName.localeCompare(secondOne.scenarioName),
  );
}

/** Writes one page with the test cases of every scenario, for readers who do not know Playwright. */
export default class ScenarioReporter implements Reporter {
  private readonly outputFolder: string;
  private testFolder = "";
  private rootSuite: Suite | undefined;
  private readonly runErrors: string[] = [];

  constructor({ outputFolder, configDir }: { outputFolder: string; configDir: string }) {
    this.outputFolder = resolve(configDir, outputFolder);
  }

  printsToStdio(): boolean {
    return false;
  }

  onBegin(fullConfig: FullConfig, rootSuite: Suite): void {
    this.testFolder = fullConfig.projects[0]?.testDir ?? fullConfig.rootDir;
    this.rootSuite = rootSuite;
  }

  onError(testError: TestError): void {
    this.runErrors.push(readErrorText(testError));
  }

  onEnd({ startTime, duration: runDuration }: FullResult): void {
    const playwrightTests = this.rootSuite?.allTests() ?? [];
    const hasRun = playwrightTests.some(({ results: testResults }) => testResults.length > 0);
    // `--list` runs nothing, so there is nothing to report.
    if (!hasRun && this.runErrors.length === 0) return;
    const reportPage = renderReportPage({
      startTime,
      runSeconds: runDuration / 1000,
      backendAddress: apiAddress,
      testScenarios: groupByScenario(this.testFolder, playwrightTests),
      runErrors: this.runErrors,
    });
    mkdirSync(this.outputFolder, { recursive: true });
    writeFileSync(join(this.outputFolder, "index.html"), reportPage);
  }
}
