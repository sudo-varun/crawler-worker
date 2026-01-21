const { expect } = require("@jest/globals");
const { EmailClient, ApiCallNames } = require("../../../services/disposable-email/emailClient");
const { IronvestClient } = require("../../../services/disposable-email/ironvestClient");
const { DeleteMeClient } = require("../../../services/disposable-email/deleteMeClient");

describe(EmailClient.constructor.name, () => {
  let logger;
  let apiService;
  const testMap = [
    { name: 'IronvestClient', constructor: (logger, services) => { return new IronvestClient(logger, services) }, enviroment: { IRONVEST_PLATFORM_URL: "https://emails.abine.com", PLATFORM_SECRET_TOKEN: "secret" } },
    { name: 'DeleteMeClient', constructor: (logger, services) => { return new DeleteMeClient(logger, services) }, enviroment: { DELETEME_PLATFORM_URL: "api.test.joindeleteme.com", EMAIL_SECRET_TOKEN: "secret" } },
  ];
  const processEnv = process.env;

  beforeEach(async () => {
    jest.clearAllMocks();
    logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    apiService = { signRequest: jest.fn(), getOptions: () => ({ headers: {} }) };
  });

  afterEach(async () => {
    process.env = processEnv
  });

  describe('fetchResponse', () => {
    test('When failed to fetch, returns success == false', async () => {
      const axios = require("axios");
      jest.mock('axios');
      const expectedResponse = { status: 500 };
      const mockedGet = axios.get.mockRejectedValueOnce({ response: expectedResponse });

      const url = 'url';
      apiService.fetcher = axios;
      const sut = new EmailClient(logger, { apiService }, {}, { getFullUrl: (url) => url, secret: 'secret' });
      expect.assertions(2);
      const response = await sut.fetchResponse(url);

      expect(response.success).toBeFalsy();
      expect(response.response).toEqual(expectedResponse);
    });

    test('When data is fetched, returns success == true', async () => {
      const axios = require("axios");
      jest.mock('axios');
      const expectedData = { email: 'email' };
      const expectedResponse = { status: 200, data: expectedData };
      const mockedGet = axios.get.mockReturnValueOnce(expectedResponse);

      const url = 'url';
      apiService.fetcher = axios;
      const sut = new EmailClient(logger, { apiService }, {}, { getFullUrl: (url) => url, secret: 'secret' });
      expect.assertions(2);
      const response = await sut.fetchResponse(url);

      expect(response.success).toBeTruthy();
      expect(response.response).toEqual(expectedResponse);
    });
  });

  describe('fetchEmail', () => {
    test.each(testMap)('[$name] When job has no email, returns false', async ({ name, constructor, enviroment }) => {
      process.env = enviroment;
      const job = { email: null };
      const sut = constructor(logger, { apiService });

      expect.assertions(1);

      const email = await sut.fetchEmail(job);
      expect(email).toBeNull();
    });

    test.each(testMap)('[$name] When error in get, returns null', async ({ name, constructor, enviroment }) => {
      process.env = enviroment;
      const job = { email: 'email', subject: 'subject' };
      const sut = constructor(logger, { apiService });
      const expectedUrl = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.FetchEmail)(job.email));

      const axios = require("axios");
      jest.mock('axios');
      const mockedGet = axios.get.mockRejectedValueOnce({ response: { status: 500 } });
      apiService.fetcher = axios;

      expect.assertions(3);

      const email = await sut.fetchEmail(job);

      expect(mockedGet).toHaveBeenCalledTimes(1);
      expect(mockedGet).toHaveBeenCalledWith(expectedUrl, apiService.getOptions());
      expect(email).toBeNull();
    });

    test.each(testMap)('[$name] When data in the first response, returns null', async ({ name, constructor, enviroment }) => {
      process.env = enviroment;
      const job = { email: 'email', subject: 'subject' };
      const sut = constructor(logger, { apiService });
      const expectedUrl = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.FetchEmail)(job.email));

      const axios = require("axios");
      jest.mock('axios');
      const mockedGet = axios.get.mockReturnValueOnce({ status: 200, data: null });
      apiService.fetcher = axios;

      expect.assertions(3);

      const email = await sut.fetchEmail(job);

      expect(mockedGet).toHaveBeenCalledTimes(1);
      expect(mockedGet).toHaveBeenCalledWith(expectedUrl, apiService.getOptions());
      expect(email).toBeNull();
    });

    test.each('[$name] When there is no mails, returns null', async ({ name, constructor, enviroment }) => {
      process.env = enviroment;
      const job = { email: 'email', subject: 'subject' };
      const sut = constructor(logger, { apiService });
      const expectedUrl = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.FetchEmail)(job.email));

      const axios = require("axios");
      jest.mock('axios');
      const mockedGet = axios.get.mockReturnValueOnce({ status: 200, data: { mails: [] } });
      apiService.fetcher = axios;

      expect.assertions(3);

      const email = await sut.fetchEmail(job);

      expect(mockedGet).toHaveBeenCalledTimes(1);
      expect(mockedGet).toHaveBeenCalledWith(expectedUrl, apiService.getOptions());
      expect(email).toBeNull();
    });

    test.each(testMap)('[$name] When no mail with subject found, returns null', async ({ name, constructor, enviroment }) => {
      process.env = enviroment;
      const job = { email: 'email', subject: 'subject' };
      const sut = constructor(logger, { apiService });
      const expectedUrl = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.FetchEmail)(job.email));

      const axios = require("axios");
      jest.mock('axios');
      const mockedGet = axios.get.mockReturnValueOnce({ status: 200, data: { mails: [{ subject: '1' }] } });
      apiService.fetcher = axios;

      expect.assertions(3);

      const email = await sut.fetchEmail(job);

      expect(mockedGet).toHaveBeenCalledTimes(1);
      expect(mockedGet).toHaveBeenCalledWith(expectedUrl, apiService.getOptions());
      expect(email).toBeNull();
    });

    test.each('[$name] When mail with subject found, but mail fetching failed, returns null', async ({ name, constructor, enviroment }) => {
      process.env = enviroment;
      const job = { email: 'email', subject: 'subject' };
      const mails = [{ subject: 'subject', mid: 'mid' }];
      const sut = constructor(logger, { apiService });
      const expectedUrl1 = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.FetchEmail)(job.email));
      const expectedUrl2 = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.GetFullMailBody)(mails[0].mid));

      const axios = require("axios");
      jest.mock('axios');
      const mockedGet = axios.get
        .mockReturnValueOnce({ status: 200, data: { mails } })
        .mockRejectedValueOnce({ response: { status: 500 } });
      apiService.fetcher = axios;

      expect.assertions(4);

      const email = await sut.fetchEmail(job);

      expect(mockedGet).toHaveBeenCalledTimes(2);
      expect(mockedGet).toHaveBeenNthCalledWith(1, expectedUrl1, apiService.getOptions());
      expect(mockedGet).toHaveBeenNthCalledWith(2, expectedUrl2, apiService.getOptions());
      expect(email).toBeNull();
    });

    test.each('[$name] When mail with subject found, and mail was fetched, returns mail', async ({ name, constructor, enviroment }) => {
      process.env = enviroment;
      const job = { email: 'email', subject: 'subject' };
      const mails = [{ subject: 'subject', mid: 'mid' }];
      const expectedMail = { body: 'body' };
      const sut = constructor(logger, { apiService });
      const expectedUrl1 = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.FetchEmail)(job.email));
      const expectedUrl2 = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.GetFullMailBody)(mails[0].mid));

      const axios = require("axios");
      jest.mock('axios');
      const mockedGet = axios.get
        .mockReturnValueOnce({ status: 200, data: { mails } })
        .mockReturnValueOnce({ status: 200, data: { email: expectedMail } });
      apiService.fetcher = axios;

      expect.assertions(4);

      const email = await sut.fetchEmail(job);

      expect(mockedGet).toHaveBeenCalledTimes(2);
      expect(mockedGet).toHaveBeenNthCalledWith(1, expectedUrl1, apiService.getOptions());
      expect(mockedGet).toHaveBeenNthCalledWith(2, expectedUrl2, apiService.getOptions());
      expect(email).toEqual(expectedMail);
    });
  });
});