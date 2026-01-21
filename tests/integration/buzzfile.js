module.exports = {
  site: "Buzzfile",
  scrape: {
    proxy: {
      name: "BrightData",
      browser: false,
    },
    cases: [
      {
        url: "https://www.buzzfile.com/Search/Company/Results?searchTerm=Leon+County+Government&parameter=zipcode--32301&type=1",
        results: 20,
      },
    ],
  },
};
