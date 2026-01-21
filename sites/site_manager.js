const ServiceProvider = require("../services/serviceProvider");
const { Platforms } = require("../enums/platforms");

const FamilyTreeNow = require("./family_tree_now");
const IdTrue = require("./id_true");
const InstantCheckmate = require("./instant_checkmate");
const SmartBackgroundCheck = require("./smart_background_check");
const Crunchbase = require("./crunchbase");
const Gladiknow = require("./gladiknow");
const Allareacodes = require("./allareacodes");
const SpyDialer = require("./spy_dialer");
const Intelius = require("./intelius");
const PrivateRecords = require("./private_records");
const ZoomInfo = require("./zoom_info");
const CheckPeople = require("./check_people");
const Radaris = require("./radaris");
const Arivify = require("./arivify");
const Opencorpdata = require("./opencorpdata");
const Officialusa = require("./officialusa");
const Google = require("./google");
const BackgroundCheck = require("./backgroundcheck");
const CorporationWiki = require("./corporationwiki");
const Yellowpagesdirectory = require("./yellowpagesdirectory");
const Contactout = require("./contactout");
const AroundDeal = require("./arounddeal");
const Homemetry = require("./homemetry");
const PropertyIQ = require("./property_iq");
const DataLead = require("./data_lead");

class SiteManager {
  static sites = {};
  static siteSettings = {};

  static get(site, logger = null) {
    if (this.sites[site.name]) {
      const db = ServiceProvider.getDatabase();
      const services = {
        db,
        proxyService: ServiceProvider.getProxyService(db, logger),
        emailConfirmationService: ServiceProvider.getEmailConfirmationService(db, logger),
        utilitiesBuilderService: ServiceProvider.getUtilitiesBuilderService(site, logger),
        browserPoolService: ServiceProvider.getBrowserPoolService(),
        packageService: ServiceProvider.getPackageService(logger),
        apiService: ServiceProvider.getApiService(logger),
      };

      return new this.sites[site.name](site, logger, services);
    }
    return null;
  }

  static getPlatform(name, priority = 0) {
    return SiteManager.siteSettings[name]?.platforms[priority];
  }

  static register(name, siteClass, settings) {
    this.sites[name] = siteClass;
    this.siteSettings[name] = { platforms: [] };
    if (settings && settings?.platforms?.length > 0) {
      settings.platforms.forEach((platform) => this.siteSettings[name].platforms.push(platform));
    } else {
      this.siteSettings[name].platforms.push(Platforms.OnPremiseBrowser);
    }
  }
}

SiteManager.register("Corporationwiki", CorporationWiki);
SiteManager.register("Arivify", Arivify);
SiteManager.register("Radaris", Radaris, { platforms: [Platforms.OnPremiseBrowser] });
SiteManager.register("Family Tree Now", FamilyTreeNow);
SiteManager.register("ID True", IdTrue);
SiteManager.register("Instant Checkmate", InstantCheckmate);
SiteManager.register("Crunchbase", Crunchbase);
SiteManager.register("Smartbackgroundcheck", SmartBackgroundCheck);
SiteManager.register("Gladiknow", Gladiknow);
SiteManager.register("Intelius", Intelius);
SiteManager.register("All Area Codes", Allareacodes);
SiteManager.register("SpyDialer", SpyDialer);
SiteManager.register("Private Records", PrivateRecords);
SiteManager.register("ZoomInfo", ZoomInfo);
SiteManager.register("CheckPeople", CheckPeople);
SiteManager.register("Opencorpdata", Opencorpdata, { platforms: [Platforms.OnPremiseBrowser] });
SiteManager.register("Google", Google);
SiteManager.register("Officialusa", Officialusa);
SiteManager.register("Yellowpagesdirectory", Yellowpagesdirectory);
SiteManager.register("Contactout", Contactout);
SiteManager.register("AroundDeal", AroundDeal);
SiteManager.register("Homemetry", Homemetry);
SiteManager.register("PropertyIQ", PropertyIQ);
SiteManager.register("DataLead", DataLead);
module.exports = SiteManager;
