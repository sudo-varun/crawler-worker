const proxies = {
  Nimbleway: {
    proxy: {
      id: 1,
      name: "Nimbleway",
      host: "beta.nimbleway.com",
      port: "7000",
      username: "account-abine-project-residential",
      password: process.env.PROXY_NIMBLEWAY_PASSWORD,
    },
    data_center_proxy: false,
    is_active: true,
    min_attempts: 0,
    max_attempts: 6,
    proxy_host: "beta.nimbleway.com",
    proxy_port: "7000",
    proxy_username: "account-abine-project-residential",
    proxy_password: process.env.PROXY_NIMBLEWAY_PASSWORD,
  },
  BrightData: {
    proxy: {
      id: 1,
      name: "BrightData",
      host: "BrightData.com",
      port: "24000",
      username: "",
      password: null,
    },
    data_center_proxy: false,
    is_active: true,
    min_attempts: 0,
    max_attempts: 6,
  },
  "Brightdata residential": {
    proxy: {
      id: 1,
      name: "Brightdata residential",
      host: "cloud-proxy.abine.com",
      port: "24000",
      username: "account-abine-project-residential",
      password: null,
    },
    data_center_proxy: false,
    is_active: true,
    min_attempts: 0,
    max_attempts: 6,
  },
  "Brightdata datacenter": {
    proxy: {
      id: 1,
      name: "Brightdata datacenter",
      host: "cloud-proxy.abine.com",
      port: "24103",
      username: "account-abine-project-residential",
      password: null,
    },
    data_center_proxy: true,
    is_active: true,
    min_attempts: 0,
    max_attempts: 6,
  },
  "Brightdata unlocker": {
    proxy: {
      id: 1,
      name: "Brightdata unlocker",
      host: "cloud-proxy.abine.com",
      port: "24102",
      username: "account-abine-project-residential",
      password: null,
    },
    data_center_proxy: false,
    is_active: true,
    min_attempts: 0,
    max_attempts: 6,
  },
  Netnut: {
    proxy: {
      id: 1,
      name: "Netnut",
      host: "gw.ntnt.io",
      port: "5959",
      username: "Abine-res-US",
      password: process.env.PROXY_NETNUT_PASSWORD,
    },
    data_center_proxy: false,
    is_active: true,
    min_attempts: 0,
    max_attempts: 6,
    proxy_host: "gw.ntnt.io",
    proxy_port: "5959",
    proxy_username: "Abine-res-any",
    proxy_password: process.env.PROXY_NETNUT_PASSWORD,
  },
};

function setProxy(proxyName, browser) {
  const proxy = proxies[proxyName];
  if (proxy) {
    proxy.browser = browser;
    return proxy;
  } else {
    return null;
  }
}
module.exports = setProxy;
