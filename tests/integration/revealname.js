module.exports = {
  site: "RevealName",
  scrape: {
    proxy: {
      name: "BrightData",
      browser: false,
    },
    cases: [
      {
        url: "https://www.revealname.com/415-940-0893",
        results: 1,
      },
      {
        url: "https://www.revealname.com/818-366-1799",
        results: 0,
      },
    ],
  },
};
