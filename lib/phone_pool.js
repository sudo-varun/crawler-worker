const genericPool = require("generic-pool");
const decorator = require("./async_pool_decorator");
const PhoneWrapper = require("./phone/phone_wrapper");


const phone_factory = {
  create: function() {
    return new PhoneWrapper();
  },
  destroy: function(phone) {
    phone.close();
  }
};

const opts = {
  max: 2,
  min: 0
};

module.exports._phone_pool = genericPool.createPool(phone_factory, opts);
module.exports.phone_pool = decorator(module.exports._phone_pool);
