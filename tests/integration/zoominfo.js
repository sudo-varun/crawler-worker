module.exports = {
  site: "ZoomInfo",
  scrape: {
    proxy: {
      name: "Brightdata residential",
      browser: true,
    },
    cases: [
      {
        url: "https://zoominfo.com/people/Thomas/Shutt's",
        results: 14,
      },
    ],
  },
};
