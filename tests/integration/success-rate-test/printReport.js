const { AsciiTable3, AlignmentEnum } = require("ascii-table3");
const MIN_SUCCESS_RATE = 0.7;

async function getChalk() {
  const chalk = (await import("chalk")).default;
  return chalk;
}

function calculateSuccessRate(actual, expected) {
  if (actual === expected) return 1;
  return actual < expected ? actual / expected : expected / actual;
}

async function printReport(results, testConfig, logger) {
  const chalk = await getChalk();
  const successRates = [];
  const rows = results.map((result) => {
    const { url, listings, success, error } = result;
    const testCase = testConfig.cases.find((testCase) => testCase.url === url);
    const expected = testCase.results || 1;
    const actual = listings ? listings.length : 0;
    const successRate = success ? calculateSuccessRate(actual, expected) : 0;
    successRates.push(successRate);
    return [url, success ? chalk.green("OK") : chalk.red("FAILED"), `${actual}/${expected}`, error || "None"];
  });

  const overallSuccessRate = ((successRates.reduce((a, b) => a + b, 0) / successRates.length) * 100).toFixed(2);
  const table = new AsciiTable3(
    overallSuccessRate >= MIN_SUCCESS_RATE * 100
      ? chalk.bgGreenBright.black(` SUCCESS RATE: ${overallSuccessRate}% `)
      : chalk.bgRed.white(` SUCCESS RATE: ${overallSuccessRate}% `),
  )
    .setHeadingAlign(AlignmentEnum.CENTER)
    .setAligns([AlignmentEnum.LEFT, AlignmentEnum.CENTER, AlignmentEnum.CENTER, AlignmentEnum.LEFT])
    .setHeading("URL", "Result", "# of Listings", "Error")
    .addRowMatrix(rows);

  logger.info(`\n${table.toString()}`);
}

module.exports = printReport;
