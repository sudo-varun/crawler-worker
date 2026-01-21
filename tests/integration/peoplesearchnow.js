module.exports = {
  site: "peoplesearchnow",
  scrape: {
    proxy: {
      name: "Netnut",
      browser: true,
    },
    cases: [
      {
        url: "https://www.peoplesearchnow.com/person/Shauna-Kinney_Ashburn_VA",
        results: 1,
      },

      {
        url: "https://www.peoplesearchnow.com/person/Shauna-Kinney_miami_FL",
        results: 1,
      },

      {
        url: "https://www.peoplesearchnow.com/person/john-snow_miami_FL",
        results: 7,
      },

      {
        url: "https://www.peoplesearchnow.com/person/john+smith-snow_Ashburn_VA",
        results: 1,
      },

      {
        url: "https://www.peoplesearchnow.com/person/praveen-kumar_Brooklyn_NY",
        results: 3,
      },

      {
        url: "https://www.peoplesearchnow.com/person/john-smith_Gunpowder_MD",
        results: 5,
      },

      {
        url: "https://www.peoplesearchnow.com/person/praveen-kumar_Chantilly_VA",
        results: 5,
      },
    ],
  },
};
