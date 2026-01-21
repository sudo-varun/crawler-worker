module.exports = {
  site: "fastpeoplesearch",
  scrape: {
    proxy: {
      name: "Brightdata residential",
      browser: true,
    },
    cases: [
      {
        url: "https://www.fastpeoplesearch.com/name/john--snow_San+Francisco-CA",
        results: 2,
      },

      {
        url: "https://www.fastpeoplesearch.com/name/john--snow_Los+Angeles-CA",
        results: 6,
      },

      {
        url: "https://www.fastpeoplesearch.com/name/Shauna-Kinney_Los+Angeles-CA",
        results: 3,
      },

      {
        url: "https://www.fastpeoplesearch.com/name/john+smith-snow_Los+Angeles-CA",
        results: 3,
      },
    ],
  },
};
