import { cronJobs } from 'convex/server';
import { internal } from './_generated/api';

const crons = cronJobs();

// Runs once every 24 hours (~30 function calls/month out of 1,000,000 free calls)
// to prune expired OTPs, revoked sessions, >90-day widget telemetry, and orphaned upload blobs.
crons.interval(
  'daily zero-bloat storage & TTL garbage collection',
  { hours: 24 },
  internal.storageMaintenance.runDailyStorageGarbageCollection,
);

export default crons;
