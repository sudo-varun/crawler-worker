const { expect } = require("@jest/globals");
const { DeleteMeClient } = require("../../../services/disposable-email/deleteMeClient");
const { ApiCallNames } = require("../../../services/disposable-email/emailClient");

describe(DeleteMeClient.constructor.name, () => {
  let logger;
  let apiService;
  const processEnv = process.env;

  beforeEach(async () => {
    logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    apiService = { signRequest: jest.fn(), getOptions: () => ({ headers: {} }) };
    process.env = { DELETEME_PLATFORM_URL: "api.test.joindeleteme.com", EMAIL_SECRET_TOKEN: "secret" };
  });

  afterEach(async () => {
    process.env = processEnv;
  });

  describe('getEmailAccountPayload', () => {
    test('When context passed, returns filled postData ', async () => {
      const params = { label: 'label' };
      const context = { preferred_email: 'preferred_email', user_id: 'user_id', optout_params: JSON.stringify(params) };

      const sut = new DeleteMeClient(logger, { apiService });
      const expectedPostData = { domain: null, label: params.label, preferred_email: context.preferred_email, user_id: context.user_id };

      expect.assertions(2);
      const { postData, options } = sut.getEmailAccountPayload(context);

      expect(postData).toEqual(expectedPostData);
      expect(options).toEqual({ headers: {} });
    });
  });

  describe('extractGeneratedEmail', () => {
    test('When data has email filed returns it', async () => {
      const sut = new DeleteMeClient(logger, { apiService });
      const expectedEmail = 'email';
      const data = { email: expectedEmail };

      expect.assertions(1);
      const email = sut.extractGeneratedEmail(data);

      expect(email).toEqual('email');
    });
  });


  describe('extractGeneratedEmail', () => {
    test('When data with mails, returns mails', async () => {
      const expected = ['mail1', 'mail2'];

      const sut = new DeleteMeClient(logger, { apiService });
      const data = { mails: expected };

      expect.assertions(1);

      const mails = await sut.extractMails(data);

      expect(mails).toEqual(expected);
    });
  });

  describe('generateEmail', () => {
    test('When context passed, returns filled postData', async () => {
      const params = { label: 'label' };
      const context = { preferred_email: 'preferred_email', user_id: 'user_id', optout_params: JSON.stringify(params) };

      const expectedEmail = 'email';
      const axios = require("axios");
      jest.mock('axios');
      const mockedPost = axios.post.mockReturnValueOnce({ status: 200, data: { email: expectedEmail } });
      apiService.fetcher = axios;

      const sut = new DeleteMeClient(logger, { apiService });
      const expectedPostData = { domain: null, label: params.label, preferred_email: context.preferred_email, user_id: context.user_id };
      const expectedUrl = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.GenerateEmail)());
      const expectedOptions = { headers: {} };

      expect.assertions(2);

      const email = await sut.generateEmail(context);

      expect(mockedPost).toHaveBeenCalledWith(expectedUrl, expectedPostData, expectedOptions);
      expect(email).toEqual(expectedEmail);
    });

    test('When error in post, throws error', async () => {
      const params = { label: 'label' };
      const context = { preferred_email: 'preferred_email', user_id: 'user_id', optout_params: JSON.stringify(params) };

      const axios = require("axios");
      jest.mock('axios');
      const expectedResponse = { status: 500 };
      const mockedPost = axios.post.mockRejectedValueOnce({ response: expectedResponse });
      apiService.fetcher = axios;

      const sut = new DeleteMeClient(logger, { apiService });
      const expectedPostData = { domain: null, label: params.label, preferred_email: context.preferred_email, user_id: context.user_id };
      const expectedUrl = sut.apiSettings.getFullUrl(sut.apiCalls.get(ApiCallNames.GenerateEmail)());
      const expectedOptions = { headers: {} };

      expect.assertions(2);

      try {
        await sut.generateEmail(context);
      } catch (error) {
        expect(mockedPost).toHaveBeenCalledWith(expectedUrl, expectedPostData, expectedOptions);
        expect(error.response).toEqual(expectedResponse);
      }
    });
  });
});