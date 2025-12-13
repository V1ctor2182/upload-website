/**
 * Aggregation Jobs
 * Scheduled jobs to maintain aggregation tables
 * Runs hourly, daily, and monthly maintenance tasks
 *
 * Milestone 5 - Aggregation Maintenance
 */

import cron, { ScheduledTask } from 'node-cron';
import pool from '../config/database';

export class AggregationJobsScheduler {
  private jobs: ScheduledTask[] = [];

  /**
   * Start all aggregation jobs
   */
  start() {
    console.log('[AggregationJobs] Starting aggregation job scheduler...');

    // Job 1: Aggregate last hour's heart rate data (runs every hour)
    const hourlyJob = cron.schedule('5 * * * *', async () => {
      await this.aggregateLastHourHeartRate();
    });

    // Job 2: Aggregate yesterday's daily summaries (runs daily at 1 AM)
    const dailyJob = cron.schedule('0 1 * * *', async () => {
      await this.aggregateDailySummaries();
    });

    // Job 3: Create next month's partitions (runs on 1st of each month at 2 AM)
    const monthlyPartitionJob = cron.schedule('0 2 1 * *', async () => {
      await this.createNextMonthPartitions();
    });

    // Job 4: Update user timezone offsets (runs daily at 3 AM)
    const timezoneUpdateJob = cron.schedule('0 3 * * *', async () => {
      await this.updateUserTimezoneOffsets();
    });

    // Job 5: Drop old partitions (runs on 1st of each month at 4 AM)
    const dropOldPartitionsJob = cron.schedule('0 4 1 * *', async () => {
      await this.dropOldPartitions();
    });

    // Job 6: Backfill missing aggregations (runs weekly on Sunday at 5 AM)
    const weeklyBackfillJob = cron.schedule('0 5 * * 0', async () => {
      await this.backfillMissingAggregations();
    });

    this.jobs = [
      hourlyJob,
      dailyJob,
      monthlyPartitionJob,
      timezoneUpdateJob,
      dropOldPartitionsJob,
      weeklyBackfillJob
    ];

    console.log('[AggregationJobs] All jobs scheduled:');
    console.log('  - Hourly aggregation: Every hour at :05');
    console.log('  - Daily summaries: Daily at 1:00 AM');
    console.log('  - Create partitions: 1st of month at 2:00 AM');
    console.log('  - Timezone updates: Daily at 3:00 AM');
    console.log('  - Drop old partitions: 1st of month at 4:00 AM');
    console.log('  - Weekly backfill: Sunday at 5:00 AM');
  }

  /**
   * Stop all jobs
   */
  stop() {
    console.log('[AggregationJobs] Stopping all jobs...');
    this.jobs.forEach(job => job.stop());
    this.jobs = [];
  }

  /**
   * Aggregate heart rate data for the last hour
   * Runs for all active users
   */
  private async aggregateLastHourHeartRate() {
    const startTime = Date.now();
    console.log('[AggregationJobs] Starting hourly heart rate aggregation...');

    try {
      const client = await pool.connect();

      try {
        // Get the hour we're aggregating (last complete hour)
        const lastHour = new Date();
        lastHour.setHours(lastHour.getHours() - 1);
        lastHour.setMinutes(0, 0, 0);

        // Get all users who have HR data in the last hour
        const usersQuery = `
          SELECT DISTINCT user_id
          FROM heart_rate
          WHERE timestamp >= $1
            AND timestamp < $1 + INTERVAL '1 hour'
        `;

        const usersResult = await client.query(usersQuery, [lastHour]);
        const userIds = usersResult.rows.map(row => row.user_id);

        console.log(`[AggregationJobs] Aggregating HR for ${userIds.length} users for hour: ${lastHour.toISOString()}`);

        // Aggregate for each user
        let successCount = 0;
        let errorCount = 0;

        for (const userId of userIds) {
          try {
            await client.query('SELECT aggregate_heart_rate_hourly($1, $2)', [
              userId,
              lastHour
            ]);
            successCount++;
          } catch (error) {
            console.error(`[AggregationJobs] Error aggregating HR for user ${userId}:`, error);
            errorCount++;
          }
        }

        const duration = Date.now() - startTime;
        console.log(`[AggregationJobs] Hourly HR aggregation complete: ${successCount} succeeded, ${errorCount} failed (${duration}ms)`);
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('[AggregationJobs] Fatal error in hourly aggregation:', error);
    }
  }

  /**
   * Aggregate daily summaries for yesterday
   * Runs for all active users
   */
  private async aggregateDailySummaries() {
    const startTime = Date.now();
    console.log('[AggregationJobs] Starting daily summary aggregation...');

    try {
      const client = await pool.connect();

      try {
        // Get yesterday's date
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0, 0, 0, 0);
        const yesterdayDate = yesterday.toISOString().split('T')[0];

        // Get all users who have any data from yesterday
        const usersQuery = `
          SELECT DISTINCT user_id FROM (
            SELECT user_id FROM heart_rate WHERE timestamp::date = $1
            UNION
            SELECT user_id FROM sleep_sessions WHERE sleep_day = $1
            UNION
            SELECT user_id FROM steps WHERE date = $1
            UNION
            SELECT user_id FROM workouts WHERE start_time::date = $1
          ) AS users_with_data
        `;

        const usersResult = await client.query(usersQuery, [yesterdayDate]);
        const userIds = usersResult.rows.map(row => row.user_id);

        console.log(`[AggregationJobs] Aggregating daily summaries for ${userIds.length} users for date: ${yesterdayDate}`);

        let successCount = 0;
        let errorCount = 0;

        for (const userId of userIds) {
          try {
            // Aggregate HR daily
            await client.query('SELECT aggregate_heart_rate_daily($1, $2)', [
              userId,
              yesterdayDate
            ]);

            // Aggregate unified daily summary
            await client.query('SELECT aggregate_user_daily_summary($1, $2)', [
              userId,
              yesterdayDate
            ]);

            successCount++;
          } catch (error) {
            console.error(`[AggregationJobs] Error aggregating daily summary for user ${userId}:`, error);
            errorCount++;
          }
        }

        const duration = Date.now() - startTime;
        console.log(`[AggregationJobs] Daily summary aggregation complete: ${successCount} succeeded, ${errorCount} failed (${duration}ms)`);
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('[AggregationJobs] Fatal error in daily aggregation:', error);
    }
  }

  /**
   * Create partitions for next 2 months
   * Runs on the 1st of each month
   */
  private async createNextMonthPartitions() {
    const startTime = Date.now();
    console.log('[AggregationJobs] Creating next month partitions...');

    try {
      const client = await pool.connect();

      try {
        await client.query('SELECT create_next_month_partitions()');

        const duration = Date.now() - startTime;
        console.log(`[AggregationJobs] Partition creation complete (${duration}ms)`);
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('[AggregationJobs] Error creating partitions:', error);
    }
  }

  /**
   * Update all users' timezone offsets
   * Runs daily to keep cached offsets fresh
   */
  private async updateUserTimezoneOffsets() {
    const startTime = Date.now();
    console.log('[AggregationJobs] Updating user timezone offsets...');

    try {
      const client = await pool.connect();

      try {
        await client.query('SELECT update_user_timezone_offsets()');

        const duration = Date.now() - startTime;
        console.log(`[AggregationJobs] Timezone offsets updated (${duration}ms)`);
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('[AggregationJobs] Error updating timezone offsets:', error);
    }
  }

  /**
   * Drop partitions older than 12 months
   * Runs on the 1st of each month
   */
  private async dropOldPartitions() {
    const startTime = Date.now();
    console.log('[AggregationJobs] Dropping old partitions (>12 months)...');

    try {
      const client = await pool.connect();

      try {
        await client.query('SELECT drop_old_partitions(12)');

        const duration = Date.now() - startTime;
        console.log(`[AggregationJobs] Old partitions dropped (${duration}ms)`);
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('[AggregationJobs] Error dropping old partitions:', error);
    }
  }

  /**
   * Backfill aggregations for last 7 days
   * Catches any missed aggregations (e.g., due to late data imports)
   * Runs weekly
   */
  private async backfillMissingAggregations() {
    const startTime = Date.now();
    console.log('[AggregationJobs] Starting weekly backfill (last 7 days)...');

    try {
      const client = await pool.connect();

      try {
        // Get all active users (users with data in last 30 days)
        const usersQuery = `
          SELECT DISTINCT id
          FROM users
          WHERE EXISTS (
            SELECT 1 FROM data_sources
            WHERE data_sources.user_id = users.id
              AND connection_status = 'connected'
          )
        `;

        const usersResult = await client.query(usersQuery);
        const userIds = usersResult.rows.map(row => row.id);

        console.log(`[AggregationJobs] Backfilling aggregations for ${userIds.length} users`);

        let successCount = 0;
        let errorCount = 0;

        for (const userId of userIds) {
          try {
            // Backfill last 7 days
            await client.query('SELECT backfill_aggregations($1, 7)', [userId]);
            successCount++;
          } catch (error) {
            console.error(`[AggregationJobs] Error backfilling for user ${userId}:`, error);
            errorCount++;
          }
        }

        const duration = Date.now() - startTime;
        console.log(`[AggregationJobs] Backfill complete: ${successCount} succeeded, ${errorCount} failed (${duration}ms)`);
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('[AggregationJobs] Fatal error in backfill:', error);
    }
  }

  /**
   * Manual trigger: Aggregate specific user and date
   * Useful for on-demand aggregation after data import
   */
  async aggregateUserDate(userId: string, date: string) {
    console.log(`[AggregationJobs] Manual aggregation for user ${userId}, date ${date}`);

    try {
      const client = await pool.connect();

      try {
        // Aggregate hourly for all 24 hours
        for (let hour = 0; hour < 24; hour++) {
          const hourStart = new Date(`${date}T${hour.toString().padStart(2, '0')}:00:00Z`);
          await client.query('SELECT aggregate_heart_rate_hourly($1, $2)', [
            userId,
            hourStart
          ]);
        }

        // Aggregate daily
        await client.query('SELECT aggregate_heart_rate_daily($1, $2)', [userId, date]);

        // Aggregate unified summary
        await client.query('SELECT aggregate_user_daily_summary($1, $2)', [userId, date]);

        console.log(`[AggregationJobs] Manual aggregation complete for ${userId} on ${date}`);
      } finally {
        client.release();
      }
    } catch (error) {
      console.error(`[AggregationJobs] Error in manual aggregation:`, error);
      throw error;
    }
  }

  /**
   * Manual trigger: Backfill user's aggregations
   * Call after initial data import
   */
  async backfillUser(userId: string, daysBack: number = 30) {
    console.log(`[AggregationJobs] Backfilling ${daysBack} days for user ${userId}`);

    try {
      const client = await pool.connect();

      try {
        await client.query('SELECT backfill_aggregations($1, $2)', [userId, daysBack]);
        console.log(`[AggregationJobs] Backfill complete for ${userId}`);
      } finally {
        client.release();
      }
    } catch (error) {
      console.error(`[AggregationJobs] Error in backfill:`, error);
      throw error;
    }
  }

  /**
   * Health check: Show aggregation status
   */
  async getAggregationStatus() {
    const client = await pool.connect();

    try {
      // Get partition count
      const partitionCountQuery = `
        SELECT
          COUNT(*) FILTER (WHERE tablename LIKE 'heart_rate_%') AS hr_partitions,
          COUNT(*) FILTER (WHERE tablename LIKE 'hrv_%') AS hrv_partitions
        FROM pg_tables
        WHERE schemaname = 'public'
      `;

      const partitionResult = await client.query(partitionCountQuery);

      // Get aggregation table sizes
      const sizeQuery = `
        SELECT
          relname AS table_name,
          pg_size_pretty(pg_total_relation_size(relid)) AS size
        FROM pg_catalog.pg_statio_user_tables
        WHERE relname IN (
          'heart_rate_hourly',
          'heart_rate_daily',
          'user_daily_health_summary'
        )
        ORDER BY relname
      `;

      const sizeResult = await client.query(sizeQuery);

      // Get latest aggregation times
      const latestQuery = `
        SELECT
          'hourly' AS type,
          MAX(hour_start) AS latest_time
        FROM heart_rate_hourly
        UNION ALL
        SELECT
          'daily' AS type,
          MAX(date)::timestamptz AS latest_time
        FROM heart_rate_daily
        UNION ALL
        SELECT
          'summary' AS type,
          MAX(date)::timestamptz AS latest_time
        FROM user_daily_health_summary
      `;

      const latestResult = await client.query(latestQuery);

      return {
        partitions: partitionResult.rows[0],
        table_sizes: sizeResult.rows,
        latest_aggregations: latestResult.rows
      };
    } finally {
      client.release();
    }
  }
}

// Export singleton instance
export default new AggregationJobsScheduler();
