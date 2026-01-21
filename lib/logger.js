var log4js = require("log4js");

var context = require('cls-hooked').createNamespace('context');

log4js.configure({
  appenders: { file: { type: "fileSync", filename: "log/nodejs.log" }, console: { type: "console", layout: { type: "basic" } } },
  categories: { default: { appenders: ["console"], level: "debug" } }
});

let logger = log4js.getLogger();

Object.getPrototypeOf(logger).setContext = function (name) {
  this.category = name;
}


Object.getPrototypeOf(logger).getNewLogger = function (name) {
  let new_logger = log4js.getLogger();
  new_logger.setContext(name);
  return new_logger;
}

const methods = {debug: 'debug', log: 'trace', error: 'error', info: 'info', warn: 'warn', trace: 'trace'};

// monkey patch console methods
for (let method in methods) {
  if (console.hasOwnProperty(method)) {
    console[method] = (...args) => {
      let _logger = context.get('logger') || logger;
      _logger.log(methods[method], ...args);
    }
  }
}

module.exports = logger;
