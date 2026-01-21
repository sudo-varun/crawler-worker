const PuppeteerPlugins = Object.freeze({
  AdBlocker: 'adblocker',
  Stealth: 'stealth',
});

const PluginsToSet = new Map([
  [PuppeteerPlugins.AdBlocker, () => require('puppeteer-extra-plugin-adblocker')({ blockTrackers: true })],
  [PuppeteerPlugins.Stealth, () => require('puppeteer-extra-plugin-stealth')()],
]);

function clearPlugins(puppeteer, options) {
  for (let plugin of PluginsToSet.keys()) {
    if (Object.hasOwn(options, plugin) && options[plugin] === false) {
      const index = puppeteer.plugins.findIndex((p) => p.name === plugin);
      if (index >= 0) {
        puppeteer.plugins.splice(index, 1);
      }
    }
  }
}

function setPuppteerPlugins(puppeteer, options) {
  clearPlugins(puppeteer, options);

  for (let plugin of PluginsToSet.keys()) {
    if (Object.hasOwn(options, plugin) && options[plugin] === true) {
      const index = puppeteer.plugins.findIndex((p) => p.name === plugin);
      if (index < 0) {
        puppeteer.use(PluginsToSet.get(plugin)());
      }
    }
  }

  return puppeteer;
}


module.exports = { setPuppteerPlugins, clearPlugins, PuppeteerPlugins };