const PublicInfoServices = require("./public_info_services");

class SearchPublicRecords extends PublicInfoServices {

  SiteName = "Search Public Records";
  getSiteDomain() {
    return "https://www.searchpublicrecords.com/help-center/search-for-your-data"
  }
}

module.exports = SearchPublicRecords;
