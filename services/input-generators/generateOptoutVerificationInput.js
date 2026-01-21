async function generateOptoutVerificationInput(site, job, config) {
  const { enrichParams } = require("./enrichParams");
  const input = { correlationId: job.getCorrelationId(), url: job.listingUrl };

  if (!config) {
    return input;
  };

  if (config.settings) {
    for (const [key, value] of Object.entries(config.settings)) {
      input[key] = value;
    }
  }

  if (!config.input) {
    return input;
  };

  if (job.listing_optout) {
    const params = await enrichParams(job.listing_optout);

    config.input.forEach((key) => {
      if (params.hasOwnProperty(key)) {
        input[key] = params[key];
      }
    });
  }

  return input;
}

module.exports = { generateOptoutVerificationInput }