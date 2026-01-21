function createCrawlQueryMock(dbMock, siteName) {
  const CrawlQueryMock = dbMock.define(
    "crawl_query",
    {},
    {
      instanceMethods: {
        getSite: function () {
          return {
            crawling_paused: false,
            crawling_enabled: true,
            name: siteName,
          };
        },
        getDatasheetNames: async function () {
          return ["john dow"];
        },
      },
    },
  );
  CrawlQueryMock.findByPk = () => CrawlQueryMock.findById(1);
  return CrawlQueryMock;
}

module.exports = createCrawlQueryMock;
