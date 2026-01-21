const { chromium, firefox, webkit } = require('playwright');

(async () => {

    console.log("launching chromium...")
    const chromium_browser = await chromium.launch();
    const chromium_page = await chromium_browser.newPage();
    await chromium_page.goto('https://google.com');
    await chromium_page.screenshot({ path: `tests/chromium.png` });
    await chromium_browser.close();

    console.log("launching firefox...")
    const firefox_browser = await firefox.launch();
    const firefox_page = await firefox_browser.newPage();
    await firefox_page.goto('https://google.com');
    await firefox_page.screenshot({ path: `tests/firefox.png` });
    await firefox_browser.close();

    console.log("launching webkit...")
    const webkit_browser = await webkit.launch();
    const webkit_page = await webkit_browser.newPage();
    await webkit_page.goto('https://google.com');
    await webkit_page.screenshot({ path: `tests/webkit.png` });
    await webkit_browser.close();

    console.log("done")
})();
