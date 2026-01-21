function createProxySettingsMock(dbMock) {
  const ProxySettingsMock = dbMock.define(
    "proxy_settings",
    {},
    {
      instanceMethods: {
        isValid: function () {
          return true;
        },
        get_proxy_string: function (credentials = true) {
          const proxy = this.get("proxy");
          if (proxy) {
            let proxy_string = proxy.host;
            if (proxy.port) {
              proxy_string = proxy_string + ":" + proxy.port;
            }
            if (proxy.username && credentials) {
              proxy_string =
                proxy.username + ":" + proxy.password + "@" + proxy_string;
            }
            // fix url
            if (proxy_string.match(/@https:\/\//)) {
              proxy_string =
                "https://" + proxy_string.replace(/@https:\/\//, "@");
            } else if (proxy_string.match(/@http:\/\//)) {
              proxy_string =
                "http://" + proxy_string.replace(/@http:\/\//, "@");
            } else if (!proxy_string.match(/^http/)) {
              proxy_string = "http://" + proxy_string;
            }
            return proxy_string;
          } else {
            return null;
          }
        },
        proxy_username: function () {
          const proxy = this.get("proxy");
          if (proxy) {
            return proxy.username;
          } else {
            return null;
          }
        },
        proxy_password: function () {
          const proxy = this.get("proxy");
          if (proxy) {
            return proxy.password;
          } else {
            return null;
          }
        },
      },
    },
  );
  ProxySettingsMock.get_setting = () =>
    Promise.resolve(ProxySettingsMock.findById(1));
  return ProxySettingsMock;
}

module.exports = createProxySettingsMock;
