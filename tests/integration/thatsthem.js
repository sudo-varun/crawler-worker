module.exports = {
  site: "Thats Them",
  scrape: {
    proxy: {
      name: "Brightdata residential",
      browser: true,
    },
    cases: [
      {
        url: "https://thatsthem.com/name/paul-campbell/MA",
        results: 30,
      },

      {
        url: "https://thatsthem.com/name/john-snow/VA",
        results: 25,
      },

      {
        url: "https://thatsthem.com/name/praveen-kumar/Brooklyn-NY",
        results: 7,
      },

      {
        url: "https://thatsthem.com/name/paul-campbell/MA",
        results: 30,
      },

      {
        url: "https://thatsthem.com/name/john-smith/Reston-VA",
        results: 30,
      },
    ],
  },
};
