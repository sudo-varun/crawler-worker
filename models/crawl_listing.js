const {Model, Op} = require('sequelize');
const _ = require('lodash');
const logger = require("../lib/logger");
var context = require('cls-hooked').getNamespace('context');

class CrawlListing extends Model {
  getSite() {
    return this.people_search_site;
  }
}


module.exports = (sequelize, Sequelize) => {
  CrawlListing.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    crawl_id: {
      type: Sequelize.INTEGER
    },
    crawl_query_id: {
      type: Sequelize.INTEGER
    },
    report_listing_id: {
      type: Sequelize.INTEGER
    },
    index: {
      type: Sequelize.INTEGER
    },
    people_search_site_id: {
      type: Sequelize.INTEGER
    },
    url: {
      type: Sequelize.STRING
    },
    unique_id: {
      type: Sequelize.STRING
    },
    name: {
      type: Sequelize.STRING
    },
    age: {
      type: Sequelize.STRING
    },
    aliases: {
      type: Sequelize.STRING
    },
    cities: {
      type: Sequelize.STRING
    },
    relatives: {
      type: Sequelize.STRING
    },
    address: {
      type: Sequelize.STRING
    },
    phones: {
      type: Sequelize.STRING
    },
    emails: {
      type: Sequelize.STRING
    },
    others: {
      type: Sequelize.STRING
    },
    num_crawls: {
      type: Sequelize.INTEGER
    },
    found_in_last_crawl: {
      type: Sequelize.BOOLEAN
    },
    rank: {
      type: Sequelize.INTEGER
    },
    last_found_at: {
      type: Sequelize.TIME
    },
    parent_id: {
      type: Sequelize.BOOLEAN
    },
    num_records: {
      type: Sequelize.BOOLEAN
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    }
  }, {
    sequelize,
    modelName: 'crawl_listing',
    tableName: 'crawl_listings',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  CrawlListing.belongsTo(sequelize.models.crawl, {foreignKey: 'crawl_id'});
  CrawlListing.belongsTo(sequelize.models.crawl_query, {foreignKey: 'crawl_query_id'});
  CrawlListing.belongsTo(sequelize.models.people_search_site, {foreignKey: 'people_search_site_id'});

  CrawlListing.saveListings = async (query, listings) => {
    if (!listings || listings.length == 0) {
      return;
    }

    await Promise.all(listings.map(async (obj) => {
      try {
        await CrawlListing.create_if_required_without_lock(obj, query);
      } catch (e) {
        // ignore exception so that other records are created
        (context.get('logger') || logger).debug(e.stack || e);
      }
    }));
  };

  CrawlListing.create_if_required = async (query, obj) => {
    if (!obj.unique_id) {
      throw "Unique id cannot be nil";
    }
    await CrawlListing.create_if_required_without_lock(obj, query);
  };

  CrawlListing.create_if_required_without_lock = async (obj, query, retrying = false) => {
    obj.crawl_id = query.crawl_id;
    obj.crawl_query_id = query.id;
    if (!obj.people_search_site_id) {
      obj.people_search_site_id = query.people_search_site_id;
    }

    obj.last_found_at = new Date();
    if (obj.cities) {
      obj.cities = _.truncate(obj.cities, {length: 1999, separator: /\n/, omission: ''});
    }
    if (obj.aliases) {
      obj.aliases = _.truncate(obj.aliases, {length: 1999, separator: /\n/, omission: ''});
    }
    if (obj.relatives) {
      obj.relatives = _.truncate(obj.relatives, {length: 1999, separator: /\n/, omission: ''});
    }
    if (obj.phones) {
      obj.phones = _.truncate(obj.phones, {length: 199, separator: /\n/, omission: ''});
    }
    if (obj.age) {
      obj.age = _.trim(obj.age.toString());
    }

    let listing = await CrawlListing.findOne({where: {crawl_id: query.crawl_id, people_search_site_id: obj.people_search_site_id, unique_id: obj.unique_id}});

    if (!listing && obj.alternate_people_search_site_id) {
      listing = await CrawlListing.findOne({where: {crawl_id: query.crawl_id, people_search_site_id: obj.alternate_people_search_site_id, unique_id: obj.unique_id}})
      if (listing && listing.found_in_last_crawl) {
        // found on alternate site (in current crawl), do not overwrite, skip
        return listing;
      }
      listing = null;
    }
    if (listing) {
      // already added by another query/crawl (update it)
      listing.found_in_last_crawl = true;
      listing.last_found_at = new Date();

      // save again as there could be fixes to crawler
      listing.url = obj.url
      listing.name = obj.name
      listing.age = obj.age
      listing.aliases = obj.aliases
      listing.cities = obj.cities
      listing.relatives = obj.relatives
      listing.address = obj.address
      listing.phones = obj.phones
      listing.emails = obj.emails
      listing.others = obj.others
      await listing.save();

      // TODO: save html in CrawlListingMetadata
      // TODO: compute ranking
    } else {
      delete obj.alternate_people_search_site_id;
      delete obj.html;
      try {
        listing = await CrawlListing.create(obj);
      } catch(e) {
        if (e.name == 'SequelizeUniqueConstraintError') {
          if (!retrying) {
            return await CrawlListing.create_if_required_without_lock(obj, query, true);
          }
        }
      }
      // TODO: save html in CrawlListingMetadata
      // TODO: compute ranking
    }
    return listing;
  };

  return CrawlListing;
};
