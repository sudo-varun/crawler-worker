const {Model} = require('sequelize');

class Crawl extends Model {
}

module.exports = (sequelize, Sequelize) => {
  Crawl.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    datasheet_id: {
      type: Sequelize.INTEGER
    },
    operator_id: {
      type: Sequelize.INTEGER
    },
    status: {
      type: Sequelize.STRING
    },
    num_results: {
      type: Sequelize.INTEGER
    },
    middle_initials: {
      type: Sequelize.STRING
    },
    age_range: {
      type: Sequelize.STRING
    },
    cities: {
      type: Sequelize.STRING
    },
    states: {
      type: Sequelize.STRING
    },
    last_crawl_at: {
      type: Sequelize.TIME
    },
    is_pre_crawl: {
      type: Sequelize.BOOLEAN
    },
    time_taken: {
      type: Sequelize.INTEGER
    },
    num_match_listings: {
      type: Sequelize.INTEGER
    },
    has_middle_name: {
      type: Sequelize.BOOLEAN
    },
    has_multi_word_name: {
      type: Sequelize.BOOLEAN
    },
    automation_versions: {
      type: Sequelize.STRING
    },
    avg_listings: {
      type: Sequelize.INTEGER
    },
    failed_jobs: {
      type: Sequelize.INTEGER
    },
    paused_jobs: {
      type: Sequelize.INTEGER
    },
    stopped_jobs: {
      type: Sequelize.INTEGER
    },
    total_jobs: {
      type: Sequelize.INTEGER
    },
    instant_coverage_id: {
      type: Sequelize.INTEGER
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    }
  }, {
    sequelize,
    modelName: 'crawl',
    tableName: 'crawls',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  Crawl.belongsTo(sequelize.models.data_sheet, {foreignKey: 'datasheet_id'});

  return Crawl;
};
