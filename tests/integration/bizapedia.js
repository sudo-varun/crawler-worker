module.exports = {
  site: "Bizapedia",
  scrape: {
    proxy: {
      name: "BrightData",
      browser: false,
    },
    cases: [
      {
        input: {
          first_name: "John",
          last_name: "Smith",
          city: "Los Angeles",
          state: "CA",
          url: "https://www.bizapedia.com",
        },
        url: "https://www.bizapedia.com",
        results: 20,
      },
    ],
  },
};
