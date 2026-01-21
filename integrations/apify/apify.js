const axios = require("axios");
const { StatusCodes } = require("http-status-codes");
const ActorContext = require("./actorContext");
const appConfig = require("../../config/config");

class Apify {
  static Actors = Object.freeze({
    NuwberScraper: 'nuwber-scraper',
    NuwberOptouter: 'nuwber-optouter',
    NuwberOptoutVerifier: 'nuwber-optout-verifier',
    PatternSearcher: 'pattern-searcher',
  });
  
  static Statuses = Object.freeze({
    READY: "READY",
    TIMED_OUT: "TIMED-OUT",
    RUNNING: "RUNNING",
    ABORT: "ABORT",
    SUCCEEDED: "SUCCEEDED",
  });

  static getActorRealId(actorId) {
    if (appConfig.isProduction) {
      return actorId;
    }

    return `test-${actorId}`;
  }
  
  static async startActor(actorId, input) {
    const url = `https://api.apify.com/v2/acts/abine-integrations~${Apify.getActorRealId(actorId)}/runs?token=${process.env.APIFY_API_KEY}`;
    
    try {
      const response = await axios.post(url, input);
      
      return ActorContext.createFromResponse(actorId, response);
    } catch(e) {
      return ActorContext.createFromError(e);
    }
  }
  
  static async pollActor(context) {
    const url = `https://api.apify.com/v2/acts/abine-integrations~${Apify.getActorRealId(context.actorId)}/runs/${context.runId}`;

    try {
      const response = await axios.get(url);
      context.updateFromResponse(response);

      return context;

    } catch(e) {
      context.updateFromError(e);

      return context;
    }
  }

  static async getResults(context) {
    const url = `https://api.apify.com/v2/datasets/${context.datasetId}/items`;

    try {
      const response = await axios.get(url);

      if (response.status != StatusCodes.OK) {
        return { 
          status:response.status,
          error: { message: response.statusText }
        }
      }

      return {
        listings: response.data
      };

    } catch(e) {
      return { error: e };
    }
  }

  static async getKeyValue(context, key) {
    const url = `https://api.apify.com/v2/key-value-stores/${context.defaultKeyValueStoreId}/records/${key}`;
    try {
      const response = await axios.get(url);

      if (response.status != StatusCodes.OK) {
        return { 
          status:response.status,
          error: { message: response.statusText }
        }
      }

      return {
        value: response.data
      };

    } catch(e) {
      return { error: e };
    }
  }

  static isActorStopped(context) {
    return context.status && 
      context.status != this.Statuses.RUNNING && 
      context.status != this.Statuses.READY;
  }
}

module.exports = Apify;