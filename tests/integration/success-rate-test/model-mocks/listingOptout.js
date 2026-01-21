function createListingOptoutMock(dbMock, siteName, optoutUrl) {
  const ListingOptoutMock = dbMock.define(
    "listing_optout",
    {},
    {
      instanceMethods: {
        getSite: function () {
          return {
            crawling_paused: false,
            crawling_enabled: true,
            name: siteName,
            optout_url: optoutUrl,
          };
        },
        report_listing: function () {
          return {
            id: 1,
          };
        },
        getParam: function (key, defaultValue = null) {
          const param = JSON.parse(this.params);
          return param[key] || defaultValue;
        },
        getDatasheetDob: async function () {
          return null;
        },
      },
    },
  );
  ListingOptoutMock.findByPk = () => ListingOptoutMock.findById(1);
  return ListingOptoutMock;
}

module.exports = createListingOptoutMock;
