const { USER_AGENTS } = require("../../lib/utils");
const { ApiCallNames, EmailClient } = require("./emailClient");

class IronvestClient extends EmailClient {

  static DefaultDomain = 'opayq.com';

  static getProtocol() { return process.env.IRONVEST_PLATFORM_URL.startsWith('https:') ? 'https://' : 'http://'; }

  static getUrl() {
    return process.env.IRONVEST_PLATFORM_URL?.startsWith('http') ?
      process.env.IRONVEST_PLATFORM_URL :
      `${this.getProtocol()}${process.env.IRONVEST_PLATFORM_URL}`;
  }

  static getToken() { return process.env.PLATFORM_SECRET_TOKEN; }

  static ApiCalls = new Map([
    [ApiCallNames.GenerateEmail, () => `/api/v4/deleteme_mails`],
    [ApiCallNames.FetchEmail, (email) => `/api/v4/deleteme_mails?q=${encodeURIComponent(email)}`],
    [ApiCallNames.GetFullMailBody, (id) => `/api/v4/deleteme_mails/${id}`],
  ]);

  static ApiSettings = {
    getFullUrl: (url) => {
      return `${IronvestClient.getUrl()}${url}`;
    },
    secret: this.getToken(),
  };

  constructor(logger, services) {
    super(logger, services, IronvestClient.ApiCalls, IronvestClient.ApiSettings);
  }

  extractGeneratedEmail(data) {
    return `${data.data.user}@${data.data.domain}`;
  }

  getEmailAccountPayload(context) {
    const { preferred_email, optout_params, domain } = context;

    let params = JSON.parse(optout_params);
    const label = params["label"];
    const blur_user_id = params["blur_user_id"];
    const postData = {
      domain: domain ?? IronvestClient.DefaultDomain,
      label: label,
      user_id: blur_user_id,
      source: 'deleteme-auto',
      preferred_email: preferred_email
    }

    const options = {
      headers: { 'user-agent': USER_AGENTS.random() }
    };

    return { postData, options };
  }

  extractMails(data) {
    return data.data['mails'];
  }

  extractEmailBody(data) {
    return data ? data.data : null;
  }
}


module.exports = { IronvestClient };
