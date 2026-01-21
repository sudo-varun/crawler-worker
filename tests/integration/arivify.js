module.exports = {
  site: "Arivify",
  scrape: {
    proxy: {
      name: "Nimbleway",
      browser: true,
    },
    cases: [
      {
        url: "https://www.arivify.com/search?q=robert+smith&city=San+Francisco&state=CA",
        results: 1,
      },
    ],
  },
};
