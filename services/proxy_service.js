const ProxyNames = require("../enums/proxyNames");

const UNBLOCKER_PROXY = 'http://proxy.abine.com:24102';

class ProxyService {
    constructor(db, logger) {
        this.db = db;
        this.logger = logger;
    }

    get_settings = async (siteId, operation, retries, allow_data_center_proxy) =>
        await this.db.site_proxy_settings.get_setting(siteId, operation, retries, allow_data_center_proxy);
    get_low_cost_proxy = async () => {
        return await this.get_proxy(ProxyNames.BrightDataDatacenter)
    }
    get_curl_proxy = async () => {
        return await this.get_proxy(ProxyNames.BrightDataUnlocker)
    }
    get_proxy = async (name) => {
        return await this.db.proxies.findOne({
            where: { name: name },
        })
    }
    getProxyAgent = () => new (require("proxy-agent"))(UNBLOCKER_PROXY);

    getCrawleeProxies = async (site, operation) => {
        const settings = await this.get_settings(site.id, operation, 1, false);

        if (settings) {
            return [settings.get_proxy_string(true)];
        }

        const proxy = await this.get_proxy(ProxyNames.BrightDataResidential);

        return [await this.getProxyString(proxy, true)];
    }

    getProxyString = async (proxy, credentials = true) => {
        let proxyString = proxy.port ? `${proxy.host}:${proxy.port}` : proxy.host;

        if (proxy.username && credentials) {
            proxyString = `${proxy.username}:${proxy.password}@${proxyString}`;
        }

        if (proxyString.match(/@https:\/\//)) {
            return 'https://' + proxyString.replace(/@https:\/\//, '@');
        }

        if (proxyString.match(/@http:\/\//)) {
            return 'http://' + proxyString.replace(/@http:\/\//, '@');
        }

        if (!proxyString.match(/^http/)) {
            return 'http://' + proxyString;
        }

        return proxyString;
    }
}

module.exports = ProxyService;