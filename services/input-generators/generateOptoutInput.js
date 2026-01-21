async function generateOptoutInput(site, job, config) {
  const { enrichParams } = require("./enrichParams");
  const input = {
    correlationId: job.getCorrelationId(),
    lastError: job.last_error,
    optoutUrl: site.optout_url,
    listingUrl: job.report_listing.url,
    listingId: job.report_listing.id,
    siteId: site.id,
    operatorId: job.report_listing.operator_id,
  };

  const params = await enrichParams(job);
  input.emailConfirmationNeeded = !!(config?.email && config.email.sameSession !== true);
  if (params.email_provider) {
    input.email_provider = params.email_provider;
  }

  if (input.emailConfirmationNeeded && config.email && params.email) {
    input.emailConfiguration = config.email;
    input.emailConfiguration.email = params.email;
    if (params.email_provider) {
      input.emailConfiguration.email_provider = params.email_provider;
    }
  }

  if (!config || !config.input) {
    return input;
  }

  config.input.forEach((key) => {
    if (params.hasOwnProperty(key)) {
      input[key] = params[key];
    }
  });

  return input;
}

module.exports = { generateOptoutInput }