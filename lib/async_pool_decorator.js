// modified code from https://github.com/sandfox/generic-pool-decorator


/**
 * Creates a decarator for the pool instance
 * @param  {[type]} pool [description]
 * @return {[type]}      [description]
 */
module.exports = function createCallbackDecorator (pool) {
  /**
   * Decorates a function to use an acquired resource from the object pool when called.
   *
   * @param {Function} decorated
   *   The decorated function, accepting a resource as the first argument and
   *   (optionally) a callback as the final argument.
   *
   * @param {Number} priority
   *   Optional.  Integer between 0 and (priorityRange - 1).  Specifies the priority
   *   of the caller if there are no available resources.  Lower numbers mean higher
   *   priority.
   */
  return function pooled (decorated, priority) {
    return async function () {
      // stop v8 from de-optimising
      const callerArgs = new Array(arguments.length)
      for (let i = 0; i < callerArgs.length; ++i) {
        callerArgs[i] = arguments[i]
      }
      const callerCallback = callerArgs[callerArgs.length - 1]
      const callerHasCallback = typeof callerCallback === 'function'

      let resource = await pool.acquire(priority).catch(function (err) {
          throw err;
        });

      if (!resource) {
        throw "browser not available";
      }

      async function _wrappedCallback (err) {
        if (resource) {
          let backup = resource;
          resource = null;
          // ignore if we are closing the same resource again
          try {await backup.release();} catch(e){}
          // release only after closing page to prevent new page from being closed
          pool.release(backup);
          if (err) {
            throw err;
          }
        }
      }

      const args = [resource].concat(Array.prototype.slice.call(callerArgs, 0, callerHasCallback ? -1 : undefined))

      try {
        await decorated.apply(null, args);
      } catch(e) {
        await _wrappedCallback(e);
      } finally {
        await _wrappedCallback(null);
      }
    }
  }
}
