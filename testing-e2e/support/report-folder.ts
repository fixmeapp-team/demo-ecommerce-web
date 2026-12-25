/** 2026-12-25_09-30-00: the names of the reports sort by time. */
function makeReportName(startTime: Date): string {
  const localTime = new Date(startTime.getTime() - startTime.getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, 19).replace("T", "_").replaceAll(":", "-");
}

/** Every run gets a folder of its own. `./dev e2e` names it by the clock of the computer: the container has UTC. */
export const reportFolder = `./reports/${process.env.REPORT_NAME || makeReportName(new Date())}`;
