const { expect } = require("@jest/globals");
const { ApiService, RequestHeaders } = require("../../services/apiService");

describe(ApiService.constructor.name, () => {
  let logger;
  let sut;

  beforeEach(() => {
    logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    sut = new ApiService(logger);
  });

  describe('signRequest', () => {
    test('When context is null, throws Error', async () => {
      const context = null;
      expect.assertions(1);
      try {
        sut.signRequest(context);
      } catch (e) {
        expect(e.message).toEqual(`Invalid request context: ${JSON.stringify(context)}`);
      }
    });

    test('When context.headers is not defined, throws Error', async () => {
      const context = { url: 'url', key: 'key' };
      expect.assertions(1);
      try {
        sut.signRequest(context);
      } catch (e) {
        expect(e.message).toEqual(`Invalid request context: ${JSON.stringify(context)}`);
      }
    });

    test('When context.url is not defined, throws Error', async () => {
      const context = { headers: {}, key: 'key' };
      expect.assertions(1);
      try {
        sut.signRequest(context);
      } catch (e) {
        expect(e.message).toEqual(`Invalid request context: ${JSON.stringify(context)}`);
      }
    });

    test('When context.keys is not defined, throws Error', async () => {
      const context = { headers: {}, url: 'url' };
      expect.assertions(1);
      try {
        sut.signRequest(context);
      } catch (e) {
        expect(e.message).toEqual(`Invalid request context: ${JSON.stringify(context)}`);
      }
    });

    test('When context is provided without a body, all headers got setup', async () => {
      const getCurrentTime = ApiService.getCurrentTime;
      const date = Date.now();
      ApiService.getCurrentTime = () => Math.floor(date / 1000).toString();

      const context = { headers: {}, url: 'url', key: 'key' };
      const expectedTimestamp = ApiService.getCurrentTime();
      const expectedHash = ApiService.getHash(`${context.url}${context.body ?? ''}${expectedTimestamp}`, context.key);
      expect.assertions(2);

      sut.signRequest(context);

      expect(context.headers[RequestHeaders.TimeStamp]).toEqual(expectedTimestamp);
      expect(context.headers[RequestHeaders.Signature]).toEqual(expectedHash);

      ApiService.getCurrentTime = getCurrentTime;
    });

    test('When context is provided with body, all headers got setup', async () => {
      const getCurrentTime = ApiService.getCurrentTime;
      const date = Date.now();
      ApiService.getCurrentTime = () => Math.floor(date / 1000).toString();

      const context = { headers: {}, url: 'url', key: 'key', body: 'body' };
      const expectedTimestamp = ApiService.getCurrentTime();
      const expectedHash = ApiService.getHash(`${context.url}${context.body ?? ''}${expectedTimestamp}`, context.key);
      expect.assertions(2);

      sut.signRequest(context);

      expect(context.headers[RequestHeaders.TimeStamp]).toEqual(expectedTimestamp);
      expect(context.headers[RequestHeaders.Signature]).toEqual(expectedHash);

      ApiService.getCurrentTime = getCurrentTime;
    });
  });
});