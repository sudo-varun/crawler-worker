module.exports = {
  site: "SpyFly",
  scrape: {
    proxy: {
      name: "Brightdata residential",
      browser: true,
    },
    cases: [
      {
        input: {
          first_name: "John",
          last_name: "Smith",
          state: "CA",
          url: "https://www.spyfly.com/",
          maxRecords: 10,
        },
        url: "https://www.spyfly.com/",
        results: 1,
      },
    ],
  },
};
