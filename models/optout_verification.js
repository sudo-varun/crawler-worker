const {Model} = require('sequelize');

class OptoutVerification extends Model {
  getSite() {
    if (this.listing_optout && this.listing_optout.report_listing) {
      return this.listing_optout.report_listing.people_search_site;
    }
    return null;
  }

  get report_listing() {
    return this.listing_optout.report_listing;
  }
}

module.exports = (sequelize, Sequelize) => {
  OptoutVerification.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    listing_optout_id: {
      type: Sequelize.INTEGER
    },
    verify_at: {
      type: Sequelize.TIME
    },
    status: {
      type: Sequelize.STRING
    },
    retries: {
      type: Sequelize.INTEGER
    }
  }, {
    sequelize,
    modelName: 'optout_verification',
    tableName: 'optout_verifications',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  OptoutVerification.belongsTo(sequelize.models.listing_optout, {foreignKey: 'listing_optout_id'});

  return OptoutVerification;
};
