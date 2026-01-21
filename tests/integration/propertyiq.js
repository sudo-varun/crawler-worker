module.exports = {
  site: "PropertyIQ",
  scrape: {
    proxy: {
      name: "BrightData",
      browser: true,
    },
    cases: [
      {
        url: "https://www.propertyiq.com?address=612+Rockledge+Ct%2C+Aledo%2C+TX",
        results: 3,
      },
      {
        url: "https://www.propertyiq.com?address=225+Stonewell+Dr%2C+Saint+Johns%2C+FL",
        results: 7,
      },
      {
        url: "https://www.propertyiq.com?address=141+Patrick+Mill+Cir%2C+Ponte+Vedra+Beach%2C+FL",
        results: 8,
      },
      {
        url: "https://www.propertyiq.com?address=1441+14th+Ave%2C+Pleasant+Grove%2C+AL",
        results: 5,
      },
      {
        url: "https://www.propertyiq.com?address=931+Bridle+Ln%2C+Rockledge%2C+FL",
        results: 13,
      },
      {
        url: "https://www.propertyiq.com?address=1903+Woodhaven+Cir%2C+Rockledge%2C+FL",
        results: 0,
      },
      {
        url: "https://www.propertyiq.com?address=200+Lakeway+Pl%2C+Simpsonville%2C+SC",
        results: 4,
      },
      {
        url: "https://www.propertyiq.com?address=2025+Barrett+Lakes+Blvd%2C+Kennesaw%2C+GA",
        results: 0,
      },
      {
        url: "https://www.propertyiq.com?address=413+Buckhead+Ct%2C+Saint+Johns%2C+FL",
        results: 5,
      },
      {
        url: "https://www.propertyiq.com?address=3020+Bellaire+Ranch+Dr%2C+Fort+Worth%2C+TX",
        results: 0,
      },
    ],
  },
  optout: {
    proxy: {
      name: "BrightData",
      browser: true,
    },
    cases: [
      {
        params: {
          url: "https://www.propertyiq.com/ca/pinole/2844-wright-ave/94564-piq49131240",
          email: "josephnittimindy333snit_24491570@deleteme1.com",
        },
      },
    ],
  },
};
