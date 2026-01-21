# How to test crawl automation
## Test Config
To test automation you need to create a test config (and put in `./tests/integration/`).
Here is an example:
```
module.exports = {
  site: "SpyFly",
  proxy: {
    name: "Brightdata residential",
    browser: true,
  },
  cases: [
    {
      input: {
        name: "John Smith",
        state: "CA",
        url: "https://www.spyfly.com/",
        maxRecords: 10,
      },
      url: "https://www.spyfly.com/",
      results: 1,
    },
  ],
};
```

## Config parameters
| Parameter           | Description                                                                                                                                         |
|---------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------|
| **site**            | Site name                                                                                                                                           |
| **proxy.name**      | Type of proxy to be used for a test. Choices are:<br />  * Nimbleway<br /> * BrightData<br /> * Brightdata residential<br /> * Brightdata datacenter<br /> * Brightdata unlocker  |
| **proxy.browser**   | Browser required                                                                                                                                    |
| **cases[].input**   | Input object for the test case                                                                                                                      |
| **cases[].url**     | Test case url (like job url)                                                                                                                        |
| **cases[].results** | Number of result for the test case                                                                                                                  |

## How to run the test
There is a script in `./scripts/test-crawl.js`
```
% node ./scripts/test-crawl.js -h
Usage: test-crawl [options] <string>

CLI tool to test crawl based on config
Based on type of proxy you're using in the test, it can require following env variables:
* PROXY_NIMBLEWAY_PASSWORD
* BRIGHT_DATA_BROWSER_CREDENTIALS
* PROXY_NETNUT_PASSWORD

Arguments:
  string                   path to test config

Options:
  -p, --parallel           run test cases in parallel (default: false)
  -r, --retries <retires>  number of retries for a single test case (default: 1)
  -l, --log-level <level>  set log level (choices: "fatal", "error", "info", "debug", "trace", default: "info")
  -h, --help               display help for command
```

To run it you can either run it directly 
```
node ./scripts/test-crawl.js ./tests/integration/revealname.js
```
or through `npm`
```
npm run test-crawl ./path-to-the-config
```
which is handy for debugging purposes in vs code

As a result it should display nice report :) 
<img width="542" alt="Screenshot 2023-11-03 at 12 34 54" src="https://github.com/Abine/crawler-worker/assets/134046646/f0080a9e-c9be-4ce9-be29-090d238f30c9">