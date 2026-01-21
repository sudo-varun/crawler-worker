const numbers = require("@bandwidth/numbers");
const {sleep} = require("../utils");
const logger = require("../logger");

class BandwidthHelper {
  constructor(_logger) {
    this.logger = _logger || logger;
  }

  async new_number() {
    let client = this.client();
    let states = 'AS,AZ,AR,CA,CO,CT,DE,DC,FM,FL,GA,GU,HI,ID,IL,IN,IA,KS,KY,LA,ME,MH,MD,MA,MI,MN,MS,MO,MT,NE,NV,NH,NJ,NM,NY,NC,ND,OH,OK,OR,PW,PA,PR,RI,SC,SD,TN,TX,UT,VT,VI,VA,WA,WV,WI,WY'.split(',')
    let retries = 3;
    while (retries > 0) {
      let state = states.random();
      this.logger.debug("checking numbers for state " + state);

      let response = await (new Promise((resolve) => {
        numbers.Order.create(client, {
          name: 'New order - nodejs - ' + (new Date()),
          stateSearchAndOrderType: {
            state: state,
            quantity: 1
          },
          siteId: process.env.bandwidth_site_id,
          peerId: process.env.bandwidth_peer_id
        }, (err, order) => {
          resolve(order)
        });
      }));
      if (!response || !response.order || !response.order.id) {
        this.logger.error("create number order failed ", response);
        return null;
      }
      let order = response.order;

      let done = false;

      // poll for order completion
      let order_completion_retries = 30;
      while (!done && order_completion_retries > 0) {
        await sleep(5);
        let order_info = await (new Promise((resolve) => {
          numbers.Order.get(client, order.id, (err, info) => resolve(info));
        }));

        if (!order_info) {
          this.logger.error("get order " + order.id + " failed");
          break;
        }

        if (/failed/i.test(order_info.orderStatus)) {
          this.logger.error("fetch order failed", order_info);
          break;
        }

        if (/complete/i.test(order_info.orderStatus)) {
          done = true;
          let number = order_info.completedNumbers.telephoneNumber.fullNumber;
          this.logger.debug("** got number ", number);
          if (number) {
            return number;
          }
        }

        order_completion_retries--
      }

      retries--;
    }
    return null;
  }

  async release_number(number) {
    await (new Promise((resolve) => {
      numbers.Disconnect.create(this.client(), 'Disconnect order - nodejs - ' + number,[number], (err, order) => {
        console.debug("disconnect phone sent", order);
        resolve(order)
      });
    }));
  }

  client() {
    this._client = this._client || new numbers.Client(process.env.bandwidth_account_id, process.env.bandwidth_username, process.env.bandwidth_password);
    return this._client;
  }
}

module.exports = BandwidthHelper;
