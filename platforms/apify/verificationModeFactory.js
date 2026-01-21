const { VerificationModes } = require("../../enums/verification_modes");

async function visit_confirm_link(job, link, page, services) {
  const Apify = require("../../integrations/apify/apify");
  const PatternSearcher = require("../../integrations/apify/patternSearcher");
  const { ApifyApiError } = require("apify-client");
  const { ResultCodes } = await services.packageService.getRootPackageByName('utils');

  const rateControl = await this.retainToken({ action: 'visit_confirm_link', groupId: 'apify' });
  try {
    const searcher = new PatternSearcher(link,
      job.getCorrelationId ? job.getCorrelationId() : job.id,
      job.success_pattern,
      this.logger);

    const result = await searcher.search(Apify.Actors.PatternSearcher);

    if (result === ResultCodes.OK) {
      return true;
    }

    if (result === ResultCodes.NotFound) {
      return false;
    }
  } catch (e) {
    this.logger.error(`optout: ${e} [${e.stack}]`);
    throw e;
  } finally {
    await rateControl.releaseToken();
  }

  throw new ApifyApiError(Nuwber.name, 'visit_confirm_link', 'Got unexpected results from the runner');
}

function updateVerification(mode, siteHandler) {
  if (mode !== VerificationModes.PatternSearch) {
    return;
  }

  siteHandler.visit_confirm_link = visit_confirm_link.bind(siteHandler);
}


module.exports = { updateVerification };