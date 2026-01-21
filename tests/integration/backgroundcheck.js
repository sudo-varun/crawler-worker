module.exports = {
  site: "BackgroundCheck",
  scrape: {
    proxy: {
      name: "Netnut",
      browser: true,
    },
    cases: [
      {
        url: "https://backgroundcheck.run/ng/profile/search?fname=Shauna&lname=Kinney&state=VA&city=Ashburn&addr=Ashburn%2CVA",
        results: 1,
      },

      {
        url: "https://backgroundcheck.run/ng/profile/search?fname=Shauna&lname=Kinney&state=CA&city=San+Francisco&addr=San+Francisco%2CCA",
        results: 6,
      },

      {
        url: "https://backgroundcheck.run/ng/profile/search?fname=Shauna&lname=Kinney&state=CA&city=Los+Angeles&addr=Los+Angeles%2CCA",
        results: 2,
      },

      {
        url: "https://backgroundcheck.run/ng/profile/search?fname=Shauna&lname=Kinney&state=CA&city=Santa+Monica&addr=Santa+Monica%2CCA",
        results: 6,
      },

      {
        url: "https://backgroundcheck.run/ng/profile/search?fname=Shauna&lname=Kinney&state=FL&city=miami&addr=miami%2CFL",
        results: 2,
      },

      {
        url: "https://backgroundcheck.run/ng/profile/search?fname=john&lname=snow&state=CA&city=Los+Angeles&addr=Los+Angeles%2CCA",
        results: 7,
      },

      {
        url: "https://backgroundcheck.run/ng/profile/search?fname=john&lname=snow&state=FL&city=miami&addr=miami%2CFL",
        results: 9,
      },
    ],
  },
};
