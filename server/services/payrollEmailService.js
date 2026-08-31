const sql = require("../db/dbConfig");
const sendEmail = require("../utils/sendEmail");
const { generatePayslipEmailHtml } = require("../utils/payslipEmailTemplate");
const { generatePayslipPassword, generateEncryptedPayslipPdf } = require("./payslipPdfService");
const auditService = require("./auditService");

let isWorkerRunning = false;

/* =============================================================
   1. ENSURE QUEUE TABLE EXISTS
============================================================= */
const ensureQueueTableExists = async () => {
  try {
    const checkTable = await sql.query`
      SELECT * FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_NAME = 'PayrollEmailQueue'
    `;

    if (checkTable.recordset.length === 0) {
      await sql.query`
        CREATE TABLE PayrollEmailQueue (
          Id INT PRIMARY KEY IDENTITY(1,1),
          PayrollId INT NOT NULL,
          PayrollDetailId INT NULL,
          EmployeeId INT NOT NULL,
          EmployeeName VARCHAR(200) NOT NULL,
          EmployeeEmail VARCHAR(255) NULL,
          PayrollMonth VARCHAR(50) NOT NULL,
          PayrollYear INT NOT NULL,
          NetSalary DECIMAL(18,2) NOT NULL DEFAULT 0,
          Status VARCHAR(50) NOT NULL DEFAULT 'Pending',
          AttemptCount INT NOT NULL DEFAULT 0,
          ErrorMessage NVARCHAR(MAX) NULL,
          SentDate DATETIME NULL,
          InsertDate DATETIME NOT NULL DEFAULT GETDATE(),
          UpdateDate DATETIME NOT NULL DEFAULT GETDATE()
        );

        CREATE INDEX IX_PayrollEmailQueue_PayrollId ON PayrollEmailQueue(PayrollId);
        CREATE INDEX IX_PayrollEmailQueue_Status ON PayrollEmailQueue(Status);
      `;
      console.log("✅ PayrollEmailQueue table and indexes created successfully.");
    }
  } catch (err) {
    console.error("❌ Error ensuring PayrollEmailQueue table:", err.message);
  }
};

/* =============================================================
   2. GET COMPANY SETTINGS
============================================================= */
const getCompanyInfo = async () => {
  try {
    const result = await sql.query`
      SELECT TOP 1
        CompanyName AS companyName,
        CompanyEmail AS companyEmail,
        Address AS address,
        Phone AS phone
      FROM Settings
      WHERE IsActive = 1
      ORDER BY Id DESC
    `;
    return result.recordset[0] || {
      companyName: "HomeButton ERP",
      companyEmail: process.env.EMAIL_USER || "hr@homebutton.com",
      address: "",
      phone: ""
    };
  } catch (err) {
    console.warn("⚠️ Failed to load company settings for payslip email, using fallback:", err.message);
    return {
      companyName: "HomeButton ERP",
      companyEmail: process.env.EMAIL_USER || "hr@homebutton.com"
    };
  }
};

/* =============================================================
   3. QUEUE PAYROLL EMAILS FOR A PAYROLL RUN
============================================================= */
const queuePayrollEmails = async ({ payrollId, userId = 1, sendNow = true }) => {
  try {
    await ensureQueueTableExists();

    // Fetch payroll master
    const payrollRes = await sql.query`
      SELECT Id, Number, Description, PaymentDate
      FROM Payroll
      WHERE Id = ${payrollId} AND IsActive = 1
    `;

    if (payrollRes.recordset.length === 0) {
      throw new Error(`Payroll with ID ${payrollId} not found.`);
    }

    // Fetch employee details for this payroll
    const detailsRes = await sql.query`
      SELECT 
        pd.Id AS detailId,
        pd.PayrollId AS payrollId,
        pd.EmployeeId AS employeeId,
        pd.PayrollMonth AS payrollMonth,
        pd.PayrollYear AS payrollYear,
        pd.TakeHomePay AS takeHomePay,
        e.FirstName,
        e.LastName,
        e.Email AS employeeEmail
      FROM PayrollDetail pd
      INNER JOIN Employees e ON pd.EmployeeId = e.Id
      WHERE pd.PayrollId = ${payrollId} AND pd.IsActive = 1
    `;

    const details = detailsRes.recordset || [];
    let queuedCount = 0;
    let skippedCount = 0;

    for (const d of details) {
      const empName = `${d.FirstName || ''} ${d.LastName || ''}`.trim() || 'Employee';
      const email = d.employeeEmail ? String(d.employeeEmail).trim() : null;
      const hasValidEmail = email && email.includes('@') && email.includes('.');

      // Check if already in queue
      const checkRes = await sql.query`
        SELECT Id FROM PayrollEmailQueue
        WHERE PayrollId = ${payrollId} AND EmployeeId = ${d.employeeId}
      `;

      const initialStatus = hasValidEmail ? 'Pending' : 'Skipped_No_Email';
      const errorMsg = hasValidEmail ? null : 'No email address registered in employee profile';

      if (checkRes.recordset.length === 0) {
        await sql.query`
          INSERT INTO PayrollEmailQueue (
            PayrollId, PayrollDetailId, EmployeeId,
            EmployeeName, EmployeeEmail, PayrollMonth, PayrollYear,
            NetSalary, Status, AttemptCount, ErrorMessage,
            InsertDate, UpdateDate
          )
          VALUES (
            ${payrollId}, ${d.detailId}, ${d.employeeId},
            ${empName}, ${email}, ${d.payrollMonth || ''}, ${d.payrollYear || new Date().getFullYear()},
            ${d.takeHomePay || 0}, ${initialStatus}, 0, ${errorMsg},
            GETDATE(), GETDATE()
          )
        `;
        if (hasValidEmail) queuedCount++;
        else skippedCount++;
      }
    }

    console.log(`📬 [PayrollEmailQueue] Queued ${queuedCount} emails, skipped ${skippedCount} for Payroll ID: ${payrollId}`);

    if (sendNow && queuedCount > 0) {
      // Trigger background processor asynchronously
      setImmediate(() => {
        processPendingQueue().catch(err => {
          console.error("❌ Background email worker error:", err.message);
        });
      });
    }

    return {
      success: true,
      payrollId,
      queuedCount,
      skippedCount,
      total: details.length
    };
  } catch (error) {
    console.error("❌ QUEUE PAYROLL EMAILS ERROR:", error);
    throw error;
  }
};

/* =============================================================
   4. ASYNCHRONOUS WORKER TO PROCESS PENDING EMAILS (THROTTLED)
============================================================= */
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const processPendingQueue = async () => {
  if (isWorkerRunning) {
    console.log("ℹ️ [PayrollEmailWorker] Worker is already running, skipping trigger.");
    return;
  }

  isWorkerRunning = true;
  console.log("🚀 [PayrollEmailWorker] Starting email dispatch worker...");

  try {
    await ensureQueueTableExists();
    const companyInfo = await getCompanyInfo();

    // Fetch batch of pending records
    const pendingRes = await sql.query`
      SELECT TOP 50 *
      FROM PayrollEmailQueue
      WHERE Status = 'Pending' AND AttemptCount < 3
      ORDER BY Id ASC
    `;

    const queueItems = pendingRes.recordset || [];

    if (queueItems.length === 0) {
      console.log("ℹ️ [PayrollEmailWorker] No pending emails to process.");
      isWorkerRunning = false;
      return;
    }

    console.log(`📨 [PayrollEmailWorker] Processing batch of ${queueItems.length} emails...`);

    for (const item of queueItems) {
      const { Id: queueId, PayrollDetailId: detailId, EmployeeId: employeeId, EmployeeEmail: toEmail, PayrollMonth: month, PayrollYear: year, EmployeeName: empName } = item;

      if (!toEmail) {
        await sql.query`
          UPDATE PayrollEmailQueue
          SET Status = 'Skipped_No_Email', ErrorMessage = 'No email address registered', UpdateDate = GETDATE()
          WHERE Id = ${queueId}
        `;
        continue;
      }

      try {
        // Fetch detailed employee payslip figures
        const detailRes = await sql.query`
          SELECT 
            pd.Id AS detailId,
            pd.PayrollId AS payrollId,
            pd.EmployeeId AS employeeId,
            pd.BankAccount AS bankAccount,
            pd.BankId AS bankId,
            pd.BasicSalary AS basicSalary,
            pd.FixedMonthlyBasic AS fixedMonthlyBasic,
            pd.BasicPay AS basicPay,
            pd.DA AS da,
            pd.HRA AS hra,
            pd.PFEmployee AS pfEmployee,
            pd.PFEmployer AS pfEmployer,
            pd.ESIEmployee AS esiEmployee,
            pd.ESIEmployer AS esiEmployer,
            pd.PayrollYear AS payrollYear,
            pd.PayrollMonth AS payrollMonth,
            pd.TotalDaysInMonth AS totalDaysInMonth,
            pd.WorkedDays AS workedDays,
            pd.TotalIncome AS totalIncome,
            pd.TotalDeduction AS totalDeduction,
            pd.TakeHomePay AS takeHomePay,
            e.FirstName AS firstName,
            e.LastName AS lastName,
            e.DateOfBirth AS dateOfBirth,
            e.DateOfJoining AS dateOfJoining,
            e.InsertDate AS insertDate,
            dsg.Designation AS designationName,
            b.BankName AS bankName
          FROM PayrollDetail pd
          LEFT JOIN Employees e ON pd.EmployeeId = e.Id
          LEFT JOIN Designations dsg ON e.DesignationId = dsg.Id
          LEFT JOIN Banks b ON pd.BankId = b.Id
          WHERE pd.Id = ${detailId}
        `;

        const empDetail = detailRes.recordset[0] || {};

        // Calculate fixed allowance if not explicitly stored
        const bSalary = Number(empDetail.basicSalary || 0);
        const bPay = Number(empDetail.basicPay || 0);
        const da = Number(empDetail.da || 0);
        const hra = Number(empDetail.hra || 0);
        const calcBase = bPay + da + hra;
        empDetail.fixedAllowance = Math.max(0, bSalary - calcBase);

        // Fetch incomes & deductions
        const incomesRes = await sql.query`
          SELECT ShortNote AS shortNote, Amount AS amount FROM PayrollDetailIncome WHERE PayrollDetailId = ${detailId} AND IsActive = 1
        `;
        const deductionsRes = await sql.query`
          SELECT ShortNote AS shortNote, Amount AS amount FROM PayrollDetailDeduction WHERE PayrollDetailId = ${detailId} AND IsActive = 1
        `;

        empDetail.incomes = incomesRes.recordset || [];
        empDetail.deductions = deductionsRes.recordset || [];
        empDetail.name = empName;
        empDetail.designation = empDetail.designationName || "Staff";

        // Derive Password (e.g. RAGN1508)
        const { password, hint: passwordHint } = generatePayslipPassword(empDetail);

        // Generate Password-Protected Encrypted PDF Buffer
        const pdfBuffer = await generateEncryptedPayslipPdf({
          employee: empDetail,
          company: companyInfo,
          payroll: { month, year },
          password
        });

        // Generate Email HTML with Password Hint Card
        const html = generatePayslipEmailHtml({
          employee: empDetail,
          company: companyInfo,
          payroll: { month, year },
          passwordHint
        });

        const subject = `🔒 Confidential: Payslip for ${month} ${year} - ${companyInfo.companyName}`;

        const safeEmpName = empName.replace(/[^a-zA-Z0-9]/g, '_');
        const attachments = [
          {
            filename: `Payslip_${month}_${year}_${safeEmpName}.pdf`,
            content: pdfBuffer,
            contentType: 'application/pdf'
          }
        ];

        // Send Email with Encrypted PDF Attachment via nodemailer
        await sendEmail(toEmail, subject, html, attachments);

        // Update queue item to 'Sent'
        await sql.query`
          UPDATE PayrollEmailQueue
          SET 
            Status = 'Sent',
            AttemptCount = AttemptCount + 1,
            ErrorMessage = NULL,
            SentDate = GETDATE(),
            UpdateDate = GETDATE()
          WHERE Id = ${queueId}
        `;

        console.log(`✅ [PayrollEmailWorker] Successfully sent payslip email to ${empName} (${toEmail})`);

        // Safe throttle delay (400ms) to respect SMTP rate limits
        await sleep(400);

      } catch (err) {
        console.error(`❌ [PayrollEmailWorker] Failed sending to ${empName} (${toEmail}):`, err.message);

        await sql.query`
          UPDATE PayrollEmailQueue
          SET 
            Status = 'Failed',
            AttemptCount = AttemptCount + 1,
            ErrorMessage = ${err.message || 'SMTP Error'},
            UpdateDate = GETDATE()
          WHERE Id = ${queueId}
        `;

        // Small pause on error before next
        await sleep(300);
      }
    }

    // Check if there are more pending items in queue
    const remainingRes = await sql.query`
      SELECT COUNT(*) AS total FROM PayrollEmailQueue WHERE Status = 'Pending' AND AttemptCount < 3
    `;
    const remaining = remainingRes.recordset[0]?.total || 0;

    if (remaining > 0) {
      console.log(`🔄 [PayrollEmailWorker] ${remaining} more emails pending. Scheduling next batch...`);
      isWorkerRunning = false;
      setTimeout(() => {
        processPendingQueue().catch(err => console.error("Worker error:", err));
      }, 1000);
    } else {
      console.log("🏁 [PayrollEmailWorker] All pending emails processed.");
      isWorkerRunning = false;
    }

  } catch (err) {
    console.error("❌ [PayrollEmailWorker] Critical worker exception:", err);
    isWorkerRunning = false;
  }
};

/* =============================================================
   5. GET EMAIL STATUS & LOGS FOR A PAYROLL
============================================================= */
const getDeliveryStatus = async (payrollId) => {
  try {
    await ensureQueueTableExists();

    const countsRes = await sql.query`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN Status = 'Sent' THEN 1 ELSE 0 END) AS sent,
        SUM(CASE WHEN Status = 'Pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN Status = 'Failed' THEN 1 ELSE 0 END) AS failed,
        SUM(CASE WHEN Status = 'Skipped_No_Email' THEN 1 ELSE 0 END) AS skipped
      FROM PayrollEmailQueue
      WHERE PayrollId = ${payrollId}
    `;

    const logsRes = await sql.query`
      SELECT
        Id AS id,
        PayrollId AS payrollId,
        PayrollDetailId AS payrollDetailId,
        EmployeeId AS employeeId,
        EmployeeName AS employeeName,
        EmployeeEmail AS employeeEmail,
        PayrollMonth AS payrollMonth,
        PayrollYear AS payrollYear,
        NetSalary AS netSalary,
        Status AS status,
        AttemptCount AS attemptCount,
        ErrorMessage AS errorMessage,
        SentDate AS sentDate,
        InsertDate AS insertDate,
        UpdateDate AS updateDate
      FROM PayrollEmailQueue
      WHERE PayrollId = ${payrollId}
      ORDER BY Id ASC
    `;

    const counts = countsRes.recordset[0] || {};

    return {
      summary: {
        total: counts.total || 0,
        sent: counts.sent || 0,
        pending: counts.pending || 0,
        failed: counts.failed || 0,
        skipped: counts.skipped || 0
      },
      logs: logsRes.recordset || []
    };
  } catch (error) {
    console.error("GET DELIVERY STATUS ERROR:", error);
    throw error;
  }
};

/* =============================================================
   6. RETRY FAILED EMAILS
============================================================= */
const retryFailed = async ({ payrollId, queueId }) => {
  try {
    await ensureQueueTableExists();

    if (queueId) {
      await sql.query`
        UPDATE PayrollEmailQueue
        SET Status = 'Pending', ErrorMessage = NULL, AttemptCount = 0, UpdateDate = GETDATE()
        WHERE Id = ${queueId} AND EmployeeEmail IS NOT NULL AND EmployeeEmail LIKE '%@%.%'
      `;
    } else if (payrollId) {
      await sql.query`
        UPDATE PayrollEmailQueue
        SET Status = 'Pending', ErrorMessage = NULL, AttemptCount = 0, UpdateDate = GETDATE()
        WHERE PayrollId = ${payrollId} AND Status IN ('Failed', 'Pending') AND EmployeeEmail IS NOT NULL AND EmployeeEmail LIKE '%@%.%'
      `;
    }

    // Trigger queue processor
    setImmediate(() => {
      processPendingQueue().catch(err => console.error("Worker error:", err));
    });

    return await getDeliveryStatus(payrollId);
  } catch (error) {
    console.error("RETRY FAILED EMAILS ERROR:", error);
    throw error;
  }
};

/* =============================================================
   7. RESEND ALL EMAILS FOR PAYROLL
============================================================= */
const resendAll = async ({ payrollId }) => {
  try {
    await ensureQueueTableExists();

    await sql.query`
      UPDATE PayrollEmailQueue
      SET Status = 'Pending', ErrorMessage = NULL, AttemptCount = 0, UpdateDate = GETDATE()
      WHERE PayrollId = ${payrollId} AND EmployeeEmail IS NOT NULL AND EmployeeEmail LIKE '%@%.%'
    `;

    setImmediate(() => {
      processPendingQueue().catch(err => console.error("Worker error:", err));
    });

    return await getDeliveryStatus(payrollId);
  } catch (error) {
    console.error("RESEND ALL EMAILS ERROR:", error);
    throw error;
  }
};

module.exports = {
  ensureQueueTableExists,
  queuePayrollEmails,
  processPendingQueue,
  getDeliveryStatus,
  retryFailed,
  resendAll
};
