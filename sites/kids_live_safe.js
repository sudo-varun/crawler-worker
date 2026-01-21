const PublicInfoServices = require("./public_info_services");

class KidsLiveSafe extends PublicInfoServices {

  SiteName = "Kids Live Safe";
  getSiteDomain() {
    return "https://www.kidslivesafe.com/help-center/search-for-your-data"
  }
}
module.exports = KidsLiveSafe;
