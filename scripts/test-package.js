const { program, Option } = require("commander");
const EmailConfirmationTest = require("../tests/integration/success-rate-test/emailConfirmationTest");
const CrawlTest = require("../tests/integration/success-rate-test/crawlTest");
const OptoutTest = require("../tests/integration/success-rate-test/optoutTest");

const requiredEnvironmentVars = ["PROXY_NIMBLEWAY_PASSWORD", "BRIGHT_DATA_BROWSER_CREDENTIALS"];

const actionsMap = {
  scrape: CrawlTest,
  optout: OptoutTest,
  emailconfirm: EmailConfirmationTest,
};

const main = async (configPath, options) => {
  const testConfig = await require(`../${configPath}`);
  const test = new actionsMap[options.action](testConfig, options);
  await test.runTests();
};

program
  .name("test-package")
  .description(
    `CLI tool to test packages based on config\nBased on type of proxy you're using in the test, it can require following env variables:\n* ${requiredEnvironmentVars.join(
      "\n* ",
    )}`,
  )
  .argument("<string>", "path to test config")
  .addOption(new Option("-p, --parallel", "run test cases in parallel").default(false))
  .addOption(
    new Option("-a, --action <type>", "automaion action")
      .choices(["scrape", "optout", "emailconfirm"])
      .default("scrape"),
  )
  .addOption(new Option("-r, --retries <retires>", "number of retries for a single test case").default(1))
  .addOption(
    new Option("-l, --log-level <level>", "set log level")
      .choices(["fatal", "error", "info", "debug", "trace"])
      .default("info"),
  )
  .action(main);
program.parse();
