const JobStatuses = Object.freeze({
  Pending: 'pending',
  PendingRemove: 'pending-remove',
  Done: 'done',
  Replaced: 'replaced',
  Stopped: 'stopped',
  Removed: 'removed',
  UpdateFailed: 'update-failed',
  UpdateStatus: 'update-status',
  UpdateRemoved: 'update-removed',
  UpdatePresent: 'update-present',
  UpdateSent: 'update-sent',
  Verifying: 'verifying',
  Submitted: 'submitted',
  Failed: 'failed',
});

module.exports = JobStatuses;