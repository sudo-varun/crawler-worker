const {Model} = require('sequelize');
const BandwidthHelper = require("../lib/phone/bandwidth_helper");

class IncomingPhone extends Model {
  async change_number(t = null, logger = null) {
    await this.release_number();
    let new_number = await (new BandwidthHelper(logger)).new_number();
    if (!new_number) {
      throw "could not get new phone number";
    }
    this.external_id = new_number;
    this.number = new_number;
    this.new_number_at = new Date();
    await this.save({transaction: t});
  }

  async release_number(t = null, logger = null) {
    if (this.external_id) {
      await (new BandwidthHelper(logger)).release_number(this.external_id);

      this.external_id = null;
      this.number = null;
      await this.save({transaction: t});
    }
  }
}

module.exports = (sequelize, Sequelize) => {
  IncomingPhone.init({
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true
    },
    user_id: {
      type: Sequelize.INTEGER
    },
    external_id: {
      type: Sequelize.STRING
    },
    number: {
      type: Sequelize.STRING
    },
    action_type: {
      type: Sequelize.STRING
    },
    extra: {
      type: Sequelize.STRING
    },
    new_number_at: {
      type: Sequelize.TIME
    },
    locked: {
      type: Sequelize.BOOLEAN
    },
    locked_at: {
      type: Sequelize.TIME
    },
    locked_by: {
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
    modelName: 'incoming_phone',
    tableName: 'incoming_phones',
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return IncomingPhone;
};
