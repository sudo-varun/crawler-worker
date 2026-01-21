
const puppeteer = require('puppeteer');
const fs = require("fs")

/**
 * @param {import('puppeteer').Page} page
 * @param client
 * @return {Promise<any>}
 */
async function processPage(page, client = null) {
  console.log('Connected! Navigating to https://www.allbiz.com/search?ss=Charles+Bailey&ia=US_TN...');
  await page.goto('https://www.allbiz.com/search?ss=Charles+Bailey&ia=US_TN', { timeout:120000 });
  // CAPTCHA handling: If you're expecting a CAPTCHA on the target page, use the following code snippet to check the status of Scraping Browser's automatic CAPTCHA solver
  console.log('Waiting captcha to solve...');
  const { status } = await client.send('Captcha.waitForSolve', {
    detectTimeout: 10000,
  });
  await sleep(30)
  if (status === "solve_failed") {
    console.log('Captcha solve failed');
    await saveScreenshot(page, 'page_after_no_solve.jpeg');
    return;
  }
  await sleep(5)
  await saveScreenshot(page, 'page_after_solve.jpeg')
  await sleep(200)
  console.log('slept 5 seconds')
}
async function saveScreenshot(page, filename) {
    const dir = '/tmp/screenshots';

    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir);
    }
    await page.screenshot({path: dir + '/' + filename, type: 'jpeg'});
    return dir + '/' + filename;
}
async function sleep(seconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, seconds*1000);
  });
}
const main = async () => {

  try {
    const browser = await puppeteer.connect({
      browserWSEndpoint: `wss://${process.env.BDSBAuth}@brd.superproxy.io:9222`,
    });
    console.debug("got browser")
    const page = await browser.newPage();
    const client = await page.target().createCDPSession();
    const frame_id = page.mainFrame()._id;
    const {url: inspectUrl} = await client.send('Page.inspect',
      {frameId: frame_id});
    // Open this URL in your browser
    console.debug('Inspect URL: ', inspectUrl);
    page.setDefaultNavigationTimeout(2 * 60 * 1000);
    await processPage(page, client);
  } catch (e) {
    console.error(e);
  }
}
main().then(() => {
  console.debug("done")
  process.exit(0)
});

