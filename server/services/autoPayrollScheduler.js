const cron = require("node-cron");
const autoPayrollService = require("./autoPayrollService");

let lastExecutionKey = "";

const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * Returns current date and time components in Indian Standard Time (IST - Asia/Kolkata)
 */
const getISTDate = () => {
  const now = new Date();
  const istString = now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
  const istDate = new Date(istString);

  const day = istDate.getDate();
  const monthIdx = istDate.getMonth();
  const month = monthNames[monthIdx];
  const year = istDate.getFullYear();
  const hour = istDate.getHours();
  const minute = istDate.getMinutes();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

  return { day, monthIdx, month, year, hour, minute, daysInMonth };
};

/* =============================================================
   SCHEDULED AUTO PAYROLL BACKGROUND WORKER (IST TIMEZONE)
============================================================= */
const initAutoPayrollScheduler = () => {
  console.log("⏱️ Initializing Auto-Payroll Background Scheduler (IST - Asia/Kolkata)...");

  // Runs every minute to check if scheduled auto-payroll condition is met
  cron.schedule("* * * * *", async () => {
    try {
      const settings = await autoPayrollService.getAutoPayrollSettings();
      if (!settings || !settings.isAutoEnabled) {
        return;
      }

      const ist = getISTDate();
      const currentMonthYear = `${ist.month} ${ist.year}`;

      // Check if auto-payroll has ALREADY been generated for this month & year
      if (settings.lastRunMonthYear === currentMonthYear) {
        return;
      }

      // Handle months with fewer days (e.g. 28, 30 days) if setting is 31
      let targetDay = settings.executionDay || 28;
      if (targetDay > ist.daysInMonth) {
        targetDay = ist.daysInMonth;
      }

      const targetHour = settings.executionHour !== undefined ? settings.executionHour : 18; // Default 6:00 PM IST (18)

      // Trigger condition: Today in IST is on/after targetDay AND current IST hour is >= targetHour
      if (ist.day >= targetDay && ist.hour >= targetHour) {
        const executionKey = `${currentMonthYear}-${ist.day}-${ist.hour}`;
        if (lastExecutionKey === executionKey) return;
        lastExecutionKey = executionKey;

        console.log(`🚀 [Auto-Payroll Scheduler] Executing scheduled payroll for ${currentMonthYear} (IST Date: ${ist.month} ${ist.day}, ${ist.year} @ ${ist.hour}:${ist.minute < 10 ? '0' + ist.minute : ist.minute})...`);

        const result = await autoPayrollService.generateBulkPayroll({
          month: ist.month,
          year: ist.year,
          cashBankId: settings.defaultCashBankId,
          userId: 1,
          isScheduled: true
        });

        if (result.skipped) {
          console.log(`ℹ️ [Auto-Payroll Scheduler] ${result.message}`);
        } else {
          console.log(`🎉 [Auto-Payroll Scheduler] Success! Created Payroll ${result.number} for ${result.totalEmployees} employees.`);
        }
      }
    } catch (error) {
      console.error("❌ [Auto-Payroll Scheduler] Scheduled auto-payroll execution failed:", error.message);
    }
  });
};

module.exports = initAutoPayrollScheduler;
