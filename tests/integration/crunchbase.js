module.exports = {
  site: "Crunchbase",
  scrape: {
    proxy: {
      name: "Netnut",
      browser: true,
    },
    cases: [
      {
        url: "https://test.joindeleteme.com/delete-me/operator/crawls/7197?query=1784566",
        results: 20,
      },

      {
        url: "https://www.crunchbase.com/?full_name=john+smith&employer=google",
        results: 16,
      },
    ],
  },
};
