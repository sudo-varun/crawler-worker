const logger = require("../logger");
var context = require('cls-hooked').getNamespace('context');
var numbers = require("@bandwidth/numbers");
const {sleep} = require("../utils");
const {Op} = require("sequelize");

class PhoneWrapper {
  constructor() {
    this.logger = logger;
  }

  async lock(job_id, logger, db) {
    this.logger = logger;
    if (!this.phone) {
      let retries = 3;
      let phone = null;
      while (retries > 0 && !phone) {
        await db.sequelize.transaction(async(t) => {
          let crawler = await db.users.findOne({where: {email: 'crawler@abine.com'}}, {lock: true, transaction: t});

          if (!crawler) {
            throw "crawler@abine.com user not found";
          }

          // find oldest unlocked phone (to make sure all phones are used)
          phone = await db.incoming_phone.findOne({
            where: {locked: false, user_id: crawler.id},
            order: [['updated_at', 'asc']]
          });

          if (!phone) {
            // find any phone locked more than 15mins ago
            phone = await db.incoming_phone.findOne({
              where: {
                locked: true, user_id: crawler.id,
                locked_at: {[Op.lt]: db.sequelize.literal('DATE_SUB(NOW(), INTERVAL 15 MINUTE)')}
              },
              order: [['updated_at', 'asc']]
            });

            if (phone) {
              // auto-unlock
              phone.locked = false
              phone.locked_at = null
              phone.locked_by = null
              await phone.save({transaction: t});
            }
          }

          // create new phone if possible
          if (!phone) {
            let num_phones = await db.incoming_phone.count({
              where: {user_id: crawler.id}
            });
            if (num_phones < 10) {
              phone = await db.incoming_phone.create({user_id: crawler.id})
            }
          }

          if (phone) {
            if (!phone.external_id) {
              // no phone number attached, get a new number
              await phone.change_number(t, this.logger);
            }

            // all good, lock the phone
            phone.action_type = null;
            phone.extra = null;
            phone.locked = true;
            phone.locked_by = job_id;
            phone.locked_at = new Date();
            await phone.save({transaction: t});
          }
        });
        retries--;
        if (!phone) {
          // no phone available, sleep for 5 seconds.
          await sleep(5);
        }
      }
      if (!phone) {
        throw "Could not find a free phone in 5 retries.  try later."
      }
      this.phone = phone;
    }
    return this.phone;
  }

  async release() {
    this.logger = logger;
    let phone = this.phone;
    if (phone) {
      this.phone = null;
      phone.locked = false
      phone.locked_at = null
      phone.locked_by = null
      await phone.save();
    }
  }

  async close() {
    await this.release();
  }
}

module.exports = PhoneWrapper;
