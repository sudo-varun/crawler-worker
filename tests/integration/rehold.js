module.exports = {
  site: "Rehold",
  scrape: {
    proxy: {
      name: "Brightdata datacenter",
      browser: true,
    },
    cases: [
      {
        url: "https://rehold.com/?address=1588+Kimblewick+Rd%2C+Potomac%2C+MD%2C+20854",
        results: 5,
      },
    ],
  },
};
