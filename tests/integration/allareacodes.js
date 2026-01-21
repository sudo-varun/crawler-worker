module.exports = {
  site: "All Area Codes",
  scrape: {
    proxy: {
      name: "BrightData",
      browser: false,
    },
    cases: [
      {
        url: "https://www.allareacodes.com/reverse-phone-lookup/?q=8652152393",
        phone: "8652152393",
        results: 1,
      },
      {
        url: "https://www.allareacodes.com/reverse-phone-lookup/?q=8655848227",
        phone: "8655848227",
        results: 1,
      },
      {
        url: "https://www.allareacodes.com/reverse-phone-lookup/?q=8148649237",
        phone: "8148649237",
        results: 1,
      },
      {
        url: "https://www.allareacodes.com/reverse-phone-lookup/?q=5409425582",
        phone: "5409425582",
        results: 1,
      },
      {
        url: "https://www.allareacodes.com/reverse-phone-lookup/?q=5409434947",
        phone: "5409434947",
        results: 1,
      },
      {
        url: "https://www.allareacodes.com/reverse-phone-lookup/?q=4025647192",
        phone: "4025647192",
        results: 2,
      },
      {
        url: "https://www.allareacodes.com/reverse-phone-lookup/?q=4025632043",
        phone: "4025632043",
        results: 1,
      },
      {
        url: "https://www.allareacodes.com/reverse-phone-lookup/?q=4025925348",
        phone: "4025925348",
        results: 1,
      },
      {
        url: "https://www.allareacodes.com/reverse-phone-lookup/?q=7076781989",
        phone: "7076781989",
        results: 1,
      },
      {
        url: "https://www.allareacodes.com/reverse-phone-lookup/?q=3037719237",
        phone: "3037719237",
        results: 1,
      },
    ],
  },
  optout: {
    proxy: {
      name: "Brightdata residential",
      browser: false,
    },
    cases: [
      {
        params: {
          site_optout_url: "https://www.allareacodes.com/remove_name.htm",
          label: "allareacodes.com",
          url: "https://www.allareacodes.com/reverse-phone-lookup/?q=5086954518",
          name: "John Nicastro",
          unique_id: "5086954518.1",
          id: "5086954518.1",
          address: "17 Wisteria DrPlainville, MA 02762",
          phones: "5086954518",
          blur_user_id: 4312199,
          email_provider: "ironvest",
          email: "johnnicastro_82648882@opayq.com",
        },
      },
    ],
  },
};
