module.exports = {
  site: "PrivateReports",
  scrape: {
    proxy: {
      name: "BrightData",
      browser: true,
    },
    cases: [
      {
        input: {
          first_name: "Jake",
          last_name: "Burns",
          city: "Compton",
          state: "CA",
          age: "92",
          url: "https://www.privatereports.com/optOut/name/search-result",
          maxRecords: 100,
        },
        url: "https://www.privatereports.com/optOut/name/search-result",
        results: 1,
      },
      {
        input: {
          first_name: "Ryan",
          last_name: "Walker",
          city: "San Diego",
          state: "CA",
          age: "92",
          url: "https://www.privatereports.com/optOut/name/search-result/",
          maxRecords: 100,
        },
        url: "https://www.privatereports.com/optOut/name/search-result/",
        results: 44,
      },
    ],
  },
};
