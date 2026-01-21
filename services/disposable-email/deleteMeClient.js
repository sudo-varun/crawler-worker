const { ApiCallNames, EmailClient } = require("./emailClient");

class DeleteMeClient extends EmailClient {

  static getProtocol() { return (process.env.NODE_ENV == 'test' || process.env.NODE_ENV == 'production') ? 'https://' : 'http://'; }
  
  static getUrl() { return process.env.DELETEME_PLATFORM_URL?.startsWith('http') ? 
    process.env.DELETEME_PLATFORM_URL : 
    `${this.getProtocol()}${process.env.DELETEME_PLATFORM_URL}`; 
  }
  
  static getToken() { return process.env.EMAIL_SECRET_TOKEN; }

  static ApiCalls = new Map([
    [ApiCallNames.GenerateEmail, () => `/api/emails/disposable_email/generate_masked_email`],
    [ApiCallNames.FetchEmail, (email) => `/api/emails/inbox/read_masked_email?q=${encodeURIComponent(email)}`],
    [ApiCallNames.GetFullMailBody, (id) => `/api/emails/inbox/get_masked_email/${id}`],
  ]);

  static ApiSettings = {
    getFullUrl: (url) => `${DeleteMeClient.getUrl()}${url}`,
    secret: this.getToken(),
  };

  constructor(logger, services) {
    super(logger, services, DeleteMeClient.ApiCalls, DeleteMeClient.ApiSettings);
  }

  getEmailAccountPayload(context) {
    const { preferred_email, user_id, optout_params } = context;

    let params = JSON.parse(optout_params);
    const label = params["label"];
    const postData = {
      domain: null,
      label,
      preferred_email,
      user_id,
    }
    const options = { headers: {} };

    return { postData, options };
  }
}

module.exports = { DeleteMeClient };
