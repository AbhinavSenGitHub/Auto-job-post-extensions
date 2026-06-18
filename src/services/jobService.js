import { log } from '../utils/logger.js';
import { mockJobData } from '../data/mockJobData.js';
import { SyncService } from './syncService.js';

/** Owns job-related business logic. Swap the data source here when ready. */
export const JobService = {
  /**
   * Return the job to post. For now returns mock data; later this will fetch
   * from a backend or read a job chosen in the popup.
   * @returns {Promise<Object>}
   */
  async getJobData() {
    return mockJobData;
  },

  /**
   * Mark a job as posted and sync its status.
   * @param {number|string} id
   */
  async markJobPosted(id) {
    log(`Job ${id} marked as Posted Successfully`);
    await SyncService.syncJobStatus(id, 'Posted');
  },
};
