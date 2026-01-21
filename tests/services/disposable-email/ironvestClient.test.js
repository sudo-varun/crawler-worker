const { expect } = require("@jest/globals");
const { IronvestClient } = require("../../../services/disposable-email/ironvestClient");
const { ApiCallNames } = require("../../../services/disposable-email/emailClient");

describe(IronvestClient.constructor.name, () => {
  let logger;
  let apiService;
  let params;
  const processEnv = process.env;

  beforeEach(async () => {
    logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    apiService = { signRequest: jest.fn(), getOptions: () => ({ headers: {} }) };
    process.env = { IRONVEST_PLATFORM_URL: "https://emails.abine.com", PLATFORM_SECRET_TOKEN: "secret" };
    params = { label: 'label', blur_user_id: "blur_user_id" };
  });

  afterEach(async () => {
    process.env = processEnv;
  });

  describe('extractGeneratedEmail', () => {
    test('When data has user and domain fileds returns email', async () => {
      const sut = new IronvestClient(logger, { apiService });
      const user = 'user';
      const domain = 'domain';
      const data = { data: { user, domain } };
      const expectedEmail = `${user}@${domain}`;

      expect.assertions(1);
      const email = sut.extractGeneratedEmail(data);

      expect(email).toEqual(expectedEmail);
    });
  });

  describe('getEmailAccountPayload', () => {
    test('When context passed, returns filled postData ', async () => {
      const context = { preferred_email: 'preferred_email', optout_params: JSON.stringify(params), domain: 'domain' };

      const sut = new IronvestClient(logger, { apiService });
      const expectedPostData = { domain: context.domain, label: params.label, user_id: params.blur_user_id, source: 'deleteme-auto', preferred_email: context.preferred_email };

      expect.assertions(2);
      const { postData, options } = sut.getEmailAccountPayload(context);

      expect(postData).toEqual(expectedPostData);
      expect(options.headers).toBeDefined();
    });

    test('When no domain passed, uses DefaultDomain', async () => {
      const context = { preferred_email: 'preferred_email', optout_params: JSON.stringify(params) };

      const sut = new IronvestClient(logger, { apiService });
      const expectedPostData = { domain: IronvestClient.DefaultDomain, label: params.label, user_id: params.blur_user_id, source: 'deleteme-auto', preferred_email: context.preferred_email };

      expect.assertions(2);
      const { postData, options } = sut.getEmailAccountPayload(context);

      expect(postData).toEqual(expectedPostData);
      expect(options.headers).toBeDefined();
    });
  });

  describe('generateEmail', () => {
    test('When context passed, returns filled postData ', async () => {
      const context = { preferred_email: 'preferred_email', optout_params: JSON.stringify(params), domain: 'domain' };

      const expectedEmail = 'user@domain';
      const axios = require("axios");
      jest.mock('axios');
      const mockedPost = axios.post.mockReturnValueOnce({ status: 200, data: { data: { user: 'user', domain: 'domain' } } });
      apiService.fetcher = axios;

      const sut = new IronvestClient(logger, { apiService });
      const expectedPostData = { domain: context.domain, label: params.label, user_id: params.blur_user_id, source: 'deleteme-auto', preferred_email: context.preferred_email };
      const expectedUrl = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.GenerateEmail)());

      expect.assertions(2);

      const email = await sut.generateEmail(context);

      expect(mockedPost).toHaveBeenCalledWith(expectedUrl, expectedPostData, expect.anything());
      expect(email).toEqual(expectedEmail);
    });

    test('When error in post, throws error ', async () => {
      const params = { label: 'label' };
      const context = { preferred_email: 'preferred_email', optout_params: JSON.stringify(params), domain: 'domain' };

      const axios = require("axios");
      jest.mock('axios');
      const expectedResponse = { status: 500 };
      const mockedPost = axios.post.mockRejectedValueOnce({ response: expectedResponse });
      apiService.fetcher = axios;

      const sut = new IronvestClient(logger, { apiService });
      const expectedPostData = { domain: context.domain, label: params.label, user_id: params.blur_user_id, source: 'deleteme-auto', preferred_email: context.preferred_email };
      const expectedUrl = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.GenerateEmail)());

      expect.assertions(2);

      try {
        await sut.generateEmail(context);
      } catch (error) {
        expect(mockedPost).toHaveBeenCalledWith(expectedUrl, expectedPostData, expect.anything());
        expect(error.response).toEqual(expectedResponse);
      }
    });
  });

  describe('extractGeneratedEmail', () => {
    test('When data with data.mails, returns mails', async () => {
      const expected = ['mail1', 'mail2'];

      const sut = new IronvestClient(logger, { apiService });
      const data = { data: { mails: expected } };

      expect.assertions(1);

      const mails = await sut.extractMails(data);

      expect(mails).toEqual(expected);
    });
  });
});