const BaseSite = require('./base_site');
const {USER_AGENTS} = require("../lib/utils");
const logger = require("../lib/logger");
const fetch = require("node-fetch");
const ProxyAgent = require("proxy-agent");


class Google extends BaseSite {
    async scrape_without_save(job) {
        let proxy = process.env.GOOGLE_PROXY_CREDS;
        if (!proxy.includes('http')) {
            proxy = 'http://' + proxy;
        }
        let idx = 1;
        const listings = [];
        const url = job.url + "&lum_json=1&num=20"
        let headers = {};
        let error = null;
        const proxyAgent = new ProxyAgent(proxy);
        headers['user-agent'] = USER_AGENTS.random();
        logger.debug(`fetching search results ${url}`)
        const response = await fetch(url, {
            agent: proxyAgent, rejectUnauthorized: false, headers: headers
        }).catch((e) => {
            error = e
        });
        if (error) {
            logger.debug(error)
            throw error;
        }
        const result = await response.json();
        result && result['organic']?.forEach(item => {
            listings.push({
                rank: idx,
                url: item['link'],
                display_link: item['display_link'],
                title: item['title'],
                description: item['description'],
                found_in_last_crawl: true
            })
            idx += 1;
        })
        return listings;
    }
}

module.exports = Google;
