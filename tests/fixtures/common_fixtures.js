const JobStatuses = require("../../enums/job_statuses");

function getRandomSetElement(set) {
  const items = Array.from(set);
  
  return items[Math.floor(Math.random() * items.length)];
}

function getRandomJobStatus(excluded) {
  const jobStatuses = Object.values(JobStatuses);
  
  if (!excluded) {
    return getRandomSetElement(jobStatuses);
  }

  const statuses = jobStatuses.filter(status => !excluded.includes(status));
  return getRandomSetElement(statuses);
}

function getLogger() {
  return { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
}

function objectIsOfClass(obj, cls) {
  return obj.constructor.name === cls.name;
}

module.exports = { getRandomSetElement, getRandomJobStatus, getLogger, objectIsOfClass };