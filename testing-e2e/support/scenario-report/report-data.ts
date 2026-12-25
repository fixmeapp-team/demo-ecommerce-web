/** What the page shows. Knows nothing about Playwright. */
export type CaseResult = "passed" | "failed" | "flaky" | "skipped";

export type StepRecord = {
  stepTitle: string;
  stepSeconds: number;
  hasFailed: boolean;
  childSteps: StepRecord[];
};

/** One test case on one screen size. */
export type ScreenRun = {
  screenName: string;
  /** Size, language and browser engine, such as "360 × 740, vi-VN, Chromium". */
  screenDetail: string;
  runResult: CaseResult;
  runSeconds: number;
  stepRecords: StepRecord[];
  errorTexts: string[];
  /** Why it was skipped. */
  skipReason: string;
  /** Data URLs, so that the page is one file. */
  pictureUrls: string[];
};

export type TestCase = { caseTitle: string; screenRuns: ScreenRun[] };

export type TestScenario = {
  /** The app it is about, from the folder of the file. Empty for a file without one. */
  appName: string;
  scenarioName: string;
  testCases: TestCase[];
};

export type RunReport = {
  startTime: Date;
  runSeconds: number;
  backendAddress: string;
  testScenarios: TestScenario[];
  /** Errors outside the tests, such as a backend that does not answer. */
  runErrors: string[];
};

/** The worst result counts. Skipped only when nothing ran. */
export function findOverallResult(caseResults: CaseResult[]): CaseResult {
  if (caseResults.includes("failed")) return "failed";
  if (caseResults.includes("flaky")) return "flaky";
  return caseResults.includes("passed") ? "passed" : "skipped";
}

export const findCaseResult = (testCase: TestCase) =>
  findOverallResult(testCase.screenRuns.map(({ runResult }) => runResult));

export const findScenarioResult = (testScenario: TestScenario) =>
  findOverallResult(testScenario.testCases.map(findCaseResult));
