const Operations = require("../../enums/operations");
const { generateOptoutInput } = require("./generateOptoutInput");
const { generateOptoutVerificationInput } = require("./generateOptoutVerificationInput");
const { generateScrapeInput } = require("./generateScrapeInput");

const inputMapping = new Map([
  [Operations.Scrape, generateScrapeInput],
  [Operations.Optout, generateOptoutInput],
  [Operations.Verify, generateOptoutVerificationInput],
]);

module.exports = { inputMapping }