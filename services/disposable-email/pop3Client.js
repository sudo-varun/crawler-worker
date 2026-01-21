const Pop3Command = require("node-pop3");
const simpleParser = require("mailparser").simpleParser;
/**
 * @class Pop3Client
 * @description Pop3Client to get emails from pop3 server
 */
const HOST = "pop.gmail.com";
const PORT = 995;

class Pop3Client {
  /**
   * @constructor
   * @param {Logger} logger
   * @param {string} user
   * @param {string} password
   * @param {string} host
   * @param {number} port
   */
  constructor(logger, user, password, host = HOST, port = PORT) {
    this.pop3 = new Pop3Command({
      user,
      password,
      host,
      port,
      tls: true,
    });
    this.logger = logger;
  }

  /**
   * @method numberOfMails
   * @description get number of emails in inbox from pop3 server
   * @returns {Promise<number>}
   */
  async numberOfMails() {
    try {
      const response = await this.pop3.LIST();
      return response.length;
    } catch (e) {
      this.logger.error(e);
      throw e;
    }
  }

  /**
   * @method getMail
   * @description connect to pop3 server
   * @param {number} msgNum
   * @returns {Promise<object>}
   */
  async getMail(msgNum = 1) {
    try {
      const mail = await this.pop3.RETR(msgNum);
      return await simpleParser(mail);
    } catch (e) {
      this.logger.error(e);
      return null;
    }
  }

  /**
   * @method getMails
   * @description get a number of mails from pop3 server
   * @returns {Promise<[object]>}
   */
  async getMails() {
    const numberOfMails = await this.numberOfMails();
    this.logger.debug(`found ${numberOfMails} number of mails`);
    const minimumNumber = numberOfMails - 10 > 0 ? numberOfMails - 10 : 0;
    let mails = [];
    for (let i = numberOfMails; i > minimumNumber; i--) {
      mails.push(await this.getMail(i));
    }
    return mails;
  }

  /**
   * @method close
   * @return {Promise<void>}
   */
  async close() {
    await this.pop3.QUIT();
  }
}

module.exports = Pop3Client;
