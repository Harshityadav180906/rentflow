const cron = require('node-cron');
const env = require('../config/env');
const { generateMonthlyBillsForAll, runDailyRentReminders } = require('./billingService');

let scheduledJobs = [];

const startCronJobs = () => {
  if (!env.cron.enabled) {
    console.log('[Cron] Scheduled jobs are disabled (CRON_ENABLED=false).');
    return;
  }

  // 1. Monthly automated bill generator (default: 1st of every month at 06:00 AM IST)
  if (cron.validate(env.cron.billingSchedule)) {
    const billingJob = cron.schedule(
      env.cron.billingSchedule,
      async () => {
        console.log('[Cron] Running monthly automated bill generation...');
        try {
          const summary = await generateMonthlyBillsForAll({
            generatedBy: 'cron',
            sendNotification: true,
          });
          console.log(
            `[Cron] Billing complete for ${summary.billingMonth}: ${summary.createdCount} created, ${summary.skippedCount} skipped, ${summary.errorCount} errors.`
          );
        } catch (err) {
          console.error('[Cron] Monthly billing failed:', err.message);
        }
      },
      { timezone: env.timezone }
    );
    scheduledJobs.push(billingJob);
    console.log(`[Cron] Monthly billing job scheduled: "${env.cron.billingSchedule}" (${env.timezone})`);
  } else {
    console.warn(`[Cron] Invalid CRON_BILLING_SCHEDULE: ${env.cron.billingSchedule}`);
  }

  // 2. Daily smart rent reminder & overdue checker (default: daily at 09:00 AM IST)
  if (cron.validate(env.cron.notificationSchedule)) {
    const reminderJob = cron.schedule(
      env.cron.notificationSchedule,
      async () => {
        console.log('[Cron] Running daily rent reminders & overdue alerts...');
        try {
          const stats = await runDailyRentReminders();
          console.log('[Cron] Reminder run complete:', JSON.stringify(stats));
        } catch (err) {
          console.error('[Cron] Reminder run failed:', err.message);
        }
      },
      { timezone: env.timezone }
    );
    scheduledJobs.push(reminderJob);
    console.log(`[Cron] Smart notification job scheduled: "${env.cron.notificationSchedule}" (${env.timezone})`);
  } else {
    console.warn(`[Cron] Invalid CRON_NOTIFICATION_SCHEDULE: ${env.cron.notificationSchedule}`);
  }
};

const stopCronJobs = () => {
  for (const job of scheduledJobs) {
    job.stop();
  }
  scheduledJobs = [];
};

module.exports = {
  startCronJobs,
  stopCronJobs,
};
