const crypto = require("crypto");

const RequestHeaders = Object.freeze({
  TimeStamp: "x-abine-auth-timestamp",
  Signature: "x-abine-auth-signature",
});

class ApiRequestContext {
  /**
   * 
   * @param {object} headers 
   * @param {string} url 
   * @param {string} key 
   * @param {string?} body 
   */
  constructor(headers, url, key, body = null) {
    this.headers = headers;
    this.url = url;
    this.key = key;
    this.body = body;
  }
}

class ApiService {
  /**
   * 
   * @param {*} logger 
   */
  constructor(logger) {
    this.logger = logger;
  }

  static getFetcher() {
    const axios = require("axios");
    return axios;
  }

  static getCurrentTime() {
    return Math.floor(Date.now() / 1000).toString();
  } 

  static getHash(data, key) {
    return crypto.createHmac('sha256', key).update(data).digest('hex');
  }

  /**
   * 
   * @param {ApiRequestContext} requestContext
   */
  signRequest(requestContext) {
    const context = requestContext;
    if (!requestContext?.headers || !requestContext?.url || !requestContext?.key) {
      throw new Error(`Invalid request context: ${JSON.stringify(requestContext)}`);
    }

    context.headers[RequestHeaders.TimeStamp] = ApiService.getCurrentTime();

    const data = `${context.url}${context.body ?? ''}${context.headers[RequestHeaders.TimeStamp]}`;

    context.headers[RequestHeaders.Signature] = ApiService.getHash(data, context.key);
  }

  getOptions(options) {
    const { USER_AGENTS } = require("../lib/utils");

    return { ...options, headers: { 'user-agent': USER_AGENTS.random() } };
  }

  get fetcher() {
    return ApiService.getFetcher();
  }
}

module.exports = { ApiService, ApiRequestContext, RequestHeaders };