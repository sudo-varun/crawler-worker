const ProxyServiceProvider = require("./proxy_service_provider");

const getProxyServiceNimble = (user, password) => {
      const provider = new ProxyServiceProvider(
        { host: 'beta.nimbleway.com', port: 7000, credentials: { user, password } },
        { browser: true });

      return () => provider.getProxyService();
};

const getProxyServiceAbine = (port = 24000, browser = true) => {
    const provider = new ProxyServiceProvider(
      { host: 'crawler-proxy.abine.com', port: port },
      { browser: browser });

    return () => provider.getProxyService();
};

const getProxyServiceGwNtNt = (user, password) => {
    const provider = new ProxyServiceProvider(
      { host: 'gw.ntnt.io', port: 5959, credentials: { user, password } },
      { browser: true });

    return () => provider.getProxyService();
};

const getProxyServiceOxyLabs = (user, password) => {
    const provider = new ProxyServiceProvider(
      { host: 'pr.oxylabs.io', port: 7777, credentials: { user, password } },
      { browser: true });

    return () => provider.getProxyService();
};

const getProxyServiceOxyLabsUnblocker = (user, password) => {
  const provider = new ProxyServiceProvider(
    { host: 'unblock.oxylabs.io', port: 60000, credentials: { user, password } },
    { browser: true });

  return () => provider.getProxyService();
};


module.exports = {getProxyServiceNimble, 
  getProxyServiceAbine, 
  getProxyServiceGwNtNt, 
  getProxyServiceOxyLabs,
  getProxyServiceOxyLabsUnblocker};
