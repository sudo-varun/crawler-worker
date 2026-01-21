const {Model} = require('sequelize');
const EmailConfirmWorker = require("../workers/email_confirm_worker");
const db = require("./index");
const JobStatuses = require("../enums/job_statuses");
const RubyEmailConfirmWorker = require("../workers/ruby_email_confirm_worker");

class EmailConfirmation extends Model {
  async schedule_email_sqs_job() {
    await new EmailConfirmWorker().sendMessage(this.id, 60);
  }

  async schedule_ruby_email_sqs_job() {
    await new RubyEmailConfirmWorker().sendMessage(this.id, 60);
  }

  getSite() {
    return this.people_search_site;
  }
}

module.exports = (sequelize, Sequelize) => {
  EmailConfirmation.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    report_listing_id: {
      type: Sequelize.INTEGER
    },
    people_search_site_id: {
      type: Sequelize.INTEGER
    },
    operator_id: {
      type: Sequelize.INTEGER
    },
    retries: {
      type: Sequelize.INTEGER
    },
    status: {
      type: Sequelize.STRING
    },
    email: {
      type: Sequelize.STRING
    },
    subject: {
      type: Sequelize.STRING
    },
    link_pattern: {
      type: Sequelize.STRING
    },
    success_pattern: {
      type: Sequelize.STRING
    },
    browser: {
      type: Sequelize.BOOLEAN
    },
    verify_link: {
      type: Sequelize.STRING
    },
    last_error: {
      type: Sequelize.STRING
    },
    email_provider: {
      type: Sequelize.STRING
    },
    created_at: {
      type: Sequelize.TIME
    },
    updated_at: {
      type: Sequelize.TIME
    }
  }, {
    sequelize,
    modelName: 'email_confirmation',
    tableName: 'email_confirmations',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  EmailConfirmation.belongsTo(sequelize.models.report_listing, {foreignKey: 'report_listing_id'});
  EmailConfirmation.belongsTo(sequelize.models.people_search_site, {foreignKey: 'people_search_site_id'});

  return EmailConfirmation;
};
