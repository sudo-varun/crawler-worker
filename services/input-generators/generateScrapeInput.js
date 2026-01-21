async function generateScrapeInput(site, job, config) {
  const input = {
    url: job.url,
    correlationId: job.getCorrelationId(),
    maxRecords: 100,
    totalCount: job.num_results,
    lastError: job.last_error,
    crawlId: job.crawl_id,
    siteId: job.people_search_site_id
  };

  if (!config) {
    return input;
  }

  if (config.settings) {
    for (const [key, value] of Object.entries(config.settings)) {
      input[key] = value;
    }
  }

  if (!config.input) {
    return input;
  }

  const mapping = new Map([['name', job.name], ['address', job.address], ['age', job.age]]);

  config.input.forEach((key) => {
    if (mapping.has(key)) {
      input[key] = mapping.get(key);
    }
  });

  extractSearchParams(job.url, input);

  return input;
}

function extractSearchParams(url, input) {
  const urlParams = (new URL(url)).searchParams;
  for (const [key, value] of urlParams) {
    input[key] = value;
  }
}

module.exports = { generateScrapeInput }