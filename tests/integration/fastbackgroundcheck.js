module.exports = {
  site: "fastbackgroundcheck",
  proxy: {
    name: "BrightData",
    browser: false,
  },
  cases: [
    {
      url: "https://www.fastbackgroundcheck.com/people/akshay-kumar/miami-fl",
      results: 4,
    },

    {
      url: "https://www.fastbackgroundcheck.com/people/ravena-tandon/miami-fl",
      results: 3,
    },

    {
      url: "https://www.fastbackgroundcheck.com/people/ravena-tandon/boston-ma",
      results: 10,
    },
  ],
};
