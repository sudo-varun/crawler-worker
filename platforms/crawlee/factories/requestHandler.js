const getRequestHandler = (context) => {
  const packageService = context.packageService;

  return async ({ request, page, session, crawler }) => {
    let result;
    const { InnerActorError } = await packageService.getRootPackageByName('common');
    const { ResultCodes } = await packageService.getRootPackageByName('utils');

    const FinalCodes = context.finalCodes ?? new Map([
      [ResultCodes.OK, true],
      [ResultCodes.NotFound, true],
      [ResultCodes.InvalidEmail, true],
    ]);

    try {
      result = await context.execute(page, request);
      await context.utilities.setValue(`resultCode`, result);
    } catch (e) {
      await context.utilities.setValue('error', e.message);
      if (e.constructor.name === InnerActorError.name) {
        result = await context.mapResultCodes(e.code);
      } else {
        result = ResultCodes.SystemError;
        await context.utilities.setValue(`resultCode`, result);
        context.logger.error(`${e}[${e.stack}]`);

        await crawler.teardown();
      }
    }

    await context.utilities.setValue(`resultCode`, result);

    if (result === ResultCodes.RejectedByIncapsula) {
      session.retire();
      context.logger.info('Session was retired...');
    }

    if (!FinalCodes.has(result)) {
      context.logger.warn(result);
      throw new InnerActorError(`Failed to process the crawl of ${request.url}`, ResultCodes.Failed);
    }

    context.logger.info(`finished...`);
  }
};

module.exports = { getRequestHandler };