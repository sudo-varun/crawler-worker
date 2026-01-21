const NotImplementedException = require("../../lib/exception/not_implemented");

const ApiCallNames = Object.freeze({
  FetchEmail: "fetchEmail",
  GenerateEmail: "generateEmail",
  GetFullMailBody: "getFullMailBody",
});

class EmailClient {
  constructor(logger, services, apiCalls, apiSettings) {
    this.logger = logger;
    this.services = services;
    this.apiCalls = apiCalls;
    this.apiSettings = apiSettings;
  }

  getEmailAccountPayload(context) {
    throw new NotImplementedException(`getEmailAccountPayload: Not implemented`);
  }

  async generateEmail(context) {
    const { postData, options } = this.getEmailAccountPayload(context);
    let email;

    try {
      let url = this.apiCalls.get(ApiCallNames.GenerateEmail)();
      this.services.apiService.signRequest({
        headers: options.headers,
        url,
        key: this.apiSettings.secret,
        body: JSON.stringify(postData).toString()
      });

      const apiService = this.services.apiService;
      const response = await apiService.fetcher.post(this.apiSettings.getFullUrl(url), postData, options);
      if (response && response.status == 200 && response.data) {
        email = this.extractGeneratedEmail(response.data);
      }
    } catch (error) {
      this.logger.error(`${error.message}: ${error.response ? JSON.stringify(error.response) : ''}`);
      throw error;
    }
    return email;
  }

  extractGeneratedEmail(data) {
    return data?.email;
  }

  async fetchEmail(job) {
    if (!job?.email) {
      this.logger.debug(`job.email is missing or empty`);
      return null;
    }
    const expectedSubjects = job.subject.toLowerCase().split('|');
    let url = this.apiCalls.get(ApiCallNames.FetchEmail)(job.email);
    const { response, error, status, success, data } = await this.fetchResponse(url);

    if (!success) {
      this.logger.debug(`Failed to fetch email address: ${error.message}`);
      if (response?.data) {
        this.logger.debug(`error.response = ${JSON.stringify(response.data)}`);
      }
      return null;
    }

    return data ? await this.#extractMessage(data, expectedSubjects) : null;
  }

  async fetchResponse(url) {
    let response;
    const apiService = this.services.apiService;
    const options = apiService.getOptions();

    apiService.signRequest({ headers: options.headers, url, key: this.apiSettings.secret });
    try {
      response = await apiService.fetcher.get(this.apiSettings.getFullUrl(url), options);
    } catch (error) {
      response = error.response ?? null;

      return { response, success: false, status: response?.status, error };
    }

    return { response, success: true, status: response.status, data: response?.data ?? null };
  }

  extractMails(data) {
    return data['mails'];
  }

  async #extractMessage(data, expectedSubjects) {
    try {
      let emails = this.extractMails(data) ?? [];
      let expectedEmail;

      for (let email of emails) {
        for (let subject of expectedSubjects) {
          if (email['subject'].toLowerCase().includes(subject)) {
            expectedEmail = email;
            break;
          }
        }
      }

      if (!expectedEmail) {
        this.logger.debug(`mails field is missing or empty`);
        return null;
      }

      return await this.#getFullMailBody(expectedEmail);
    } catch (e) {
      this.logger.debug(`Failed to parse response ${e.message}`);
    }

    return null;
  }

  async #getFullMailBody(mail) {
    const url = this.apiCalls.get(ApiCallNames.GetFullMailBody)(mail['mid']);

    const { response, error, status, success, data } = await this.fetchResponse(url);

    if (!success) {
      this.logger.debug(`Failed to fetch mail body: ${error.message}`);
      if (response?.data) {
        this.logger.debug(`error.response = ${JSON.stringify(response.data)}`);
      }
      return null;
    }

    return this.extractEmailBody(data);
  }

  extractEmailBody(data) {
    return data ? data['email'] : null;
  }
}

module.exports = { EmailClient, ApiCallNames };