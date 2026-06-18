import { sleep } from '../utils/delay.js';
import { log } from '../utils/logger.js';

/** Syncs job state to the backend. Currently a stubbed, simulated call. */
export const SyncService = {
  /**
   * @param {number|string} jobId
   * @param {string} status
   */
  async syncJobStatus(jobId, status) {
    log(`Syncing job ${jobId} status to: ${status}...`);
    await sleep(500); // simulate API latency
    log('Sync complete.');
  },
};
