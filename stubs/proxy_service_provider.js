const MIN_ATTEMPT = 0;
const MAX_ATTEMPT = 10;

class ProxyServiceProvider {
    constructor(connection, options = {}) {
        const settings = {
            min_attempt: options.min_attempt ? options.min_attempt : MIN_ATTEMPT,
            max_attempt: options.max_attempt ? options.max_attempt : MAX_ATTEMPT,
            browser: options.browser ? options.browser : false,
            proxy_host: connection.host,
            proxy_port: connection.port,
            isValid: () => true,
        };

        this.proxyService = {
            getProxyAgent: () => new (require("proxy-agent"))(`http://${connection.host}:${connection.port}`)
        };

        if (connection.credentials && connection.credentials.user && connection.credentials.password) {
            settings.proxy_username = connection.credentials.user;
            settings.proxy_password = connection.credentials.password;
            settings.get_proxy_string = (credentials = true) => credentials ? 
                `${connection.credentials.user}:${connection.credentials.password}@${connection.host}:${connection.port}` :
                `${connection.host}:${connection.port}`;
            this.proxyService.getProxyAgent = () => 
                new (require("proxy-agent"))(`http://${connection.credentials.user}:${connection.credentials.password}@${connection.host}:${connection.port}`);
        }
        else {
            settings.get_proxy_string = (credentials = true) => `${connection.host}:${connection.port}`;
        }

        this.proxyService.get_settings = async (siteId, operation, retries, allow_proxy) => { return settings };
    }

    getProxyService() { 
        return this.proxyService;
    }
}

module.exports = ProxyServiceProvider;