const sql = require("../db/dbConfig");
const auditService = require("./auditService");
const payrollEmailService = require("./payrollEmailService");

/* =============================================================
   1. ENSURE AUTO PAYROLL SETTINGS TABLE EXISTS
============================================================= */
const ensureSettingsTableExists = async () => {
  try {
    const checkTable = await sql.query`
      SELECT * FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_NAME = 'AutoPayrollSettings'
    `;

    if (checkTable.recordset.length === 0) {
      await sql.query`
        CREATE TABLE AutoPayrollSettings (
          Id INT PRIMARY KEY IDENTITY(1,1),
          IsAutoEnabled BIT NOT NULL DEFAULT 1,
          ExecutionDay INT NOT NULL DEFAULT 28,
          ExecutionHour INT NOT NULL DEFAULT 18,
          DefaultCashBankId INT NULL,
          AutoEmailPayslip BIT NOT NULL DEFAULT 0,
          UseAttendance BIT NOT NULL DEFAULT 1,
          DefaultSalaryStatus VARCHAR(50) NOT NULL DEFAULT 'Pending',
          LastRunDate DATETIME NULL,
          LastRunMonthYear VARCHAR(50) NULL,
          InsertDate DATETIME NOT NULL DEFAULT GETDATE(),
          UpdateDate DATETIME NOT NULL DEFAULT GETDATE()
        );

        INSERT INTO AutoPayrollSettings (IsAutoEnabled, ExecutionDay, ExecutionHour, AutoEmailPayslip, UseAttendance, DefaultSalaryStatus)
        VALUES (1, 28, 18, 0, 1, 'Pending');
      `;
      console.log("✅ AutoPayrollSettings table created successfully.");
    } else {
      // Schema auto-update for ExecutionHour column if missing
      await sql.query`
        IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'AutoPayrollSettings') AND name = 'ExecutionHour')
        ALTER TABLE AutoPayrollSettings ADD ExecutionHour INT NOT NULL DEFAULT 18;

        IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'AutoPayrollSettings') AND name = 'UseAttendance')
        ALTER TABLE AutoPayrollSettings ADD UseAttendance BIT NOT NULL DEFAULT 1;
      `;
    }
  } catch (err) {
    console.error("❌ Error ensuring AutoPayrollSettings table:", err);
  }
};

/* =============================================================
   2. GET AUTO PAYROLL SETTINGS
============================================================= */
exports.getAutoPayrollSettings = async () => {
  try {
    await ensureSettingsTableExists();
    const result = await sql.query`
      SELECT TOP 1
        Id AS id,
        IsAutoEnabled AS isAutoEnabled,
        ExecutionDay AS executionDay,
        ExecutionHour AS executionHour,
        DefaultCashBankId AS defaultCashBankId,
        AutoEmailPayslip AS autoEmailPayslip,
        UseAttendance AS useAttendance,
        DefaultSalaryStatus AS defaultSalaryStatus,
        LastRunDate AS lastRunDate,
        LastRunMonthYear AS lastRunMonthYear
      FROM AutoPayrollSettings
      ORDER BY Id DESC
    `;
    return result.recordset[0] || {
      isAutoEnabled: true,
      executionDay: 28,
      executionHour: 18,
      defaultCashBankId: null,
      autoEmailPayslip: false,
      useAttendance: true,
      defaultSalaryStatus: "Pending"
    };
  } catch (error) {
    console.error("GET AUTO PAYROLL SETTINGS ERROR:", error);
    throw error;
  }
};

/* =============================================================
   3. UPDATE AUTO PAYROLL SETTINGS
============================================================= */
exports.updateAutoPayrollSettings = async (settingsData, userId) => {
  const { isAutoEnabled, executionDay, executionHour, defaultCashBankId, autoEmailPayslip, useAttendance, defaultSalaryStatus } = settingsData;

  try {
    await ensureSettingsTableExists();
    const existing = await sql.query`SELECT TOP 1 Id FROM AutoPayrollSettings ORDER BY Id DESC`;

    if (existing.recordset.length > 0) {
      const id = existing.recordset[0].Id;
      await sql.query`
        UPDATE AutoPayrollSettings
        SET 
          IsAutoEnabled = ${isAutoEnabled ? 1 : 0},
          ExecutionDay = ${parseInt(executionDay) || 28},
          ExecutionHour = ${parseInt(executionHour) !== undefined ? parseInt(executionHour) : 18},
          DefaultCashBankId = ${defaultCashBankId ? parseInt(defaultCashBankId) : null},
          AutoEmailPayslip = ${autoEmailPayslip ? 1 : 0},
          UseAttendance = ${useAttendance !== undefined ? (useAttendance ? 1 : 0) : 1},
          DefaultSalaryStatus = ${defaultSalaryStatus || 'Pending'},
          UpdateDate = GETDATE()
        WHERE Id = ${id}
      `;
    } else {
      await sql.query`
        INSERT INTO AutoPayrollSettings (IsAutoEnabled, ExecutionDay, ExecutionHour, DefaultCashBankId, AutoEmailPayslip, UseAttendance, DefaultSalaryStatus)
        VALUES (${isAutoEnabled ? 1 : 0}, ${parseInt(executionDay) || 28}, ${parseInt(executionHour) !== undefined ? parseInt(executionHour) : 18}, ${defaultCashBankId ? parseInt(defaultCashBankId) : null}, ${autoEmailPayslip ? 1 : 0}, ${useAttendance !== undefined ? (useAttendance ? 1 : 0) : 1}, ${defaultSalaryStatus || 'Pending'})
      `;
    }

    if (userId) {
      await auditService.logAction(
        userId,
        "UPDATE_AUTO_PAYROLL_SETTINGS",
        `Updated Auto-Payroll settings: Enabled=${isAutoEnabled}, Day=${executionDay}`
      );
    }

    return await exports.getAutoPayrollSettings();
  } catch (error) {
    console.error("UPDATE AUTO PAYROLL SETTINGS ERROR:", error);
    throw error;
  }
};

/* =============================================================
   4. CORE BULK PAYROLL GENERATION ENGINE
============================================================= */
exports.generateBulkPayroll = async ({ month, year, paymentDate, cashBankId, description, userId = 1, isScheduled = false, sendEmail = null, useAttendance = null }) => {
  const transaction = new sql.Transaction();
  let transactionStarted = false;

  try {
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    
    // Normalize Month Name & Year
    let targetMonth = month;
    let targetYear = parseInt(year) || new Date().getFullYear();

    if (typeof month === 'number' || !isNaN(month)) {
      const mIdx = Math.max(0, Math.min(11, parseInt(month) - 1));
      targetMonth = monthNames[mIdx];
    } else if (!targetMonth) {
      targetMonth = monthNames[new Date().getMonth()];
    }

    // 1. Duplicate Check for this month & year
    const dupCheck = await sql.query`
      SELECT TOP 1 p.Id, p.Number
      FROM Payroll p
      INNER JOIN PayrollDetail pd ON p.Id = pd.PayrollId
      WHERE pd.PayrollMonth = ${targetMonth} AND pd.PayrollYear = ${targetYear} AND p.IsActive = 1
    `;

    if (dupCheck.recordset.length > 0) {
      const existingNum = dupCheck.recordset[0].Number;
      if (isScheduled) {
        console.log(`ℹ️ [AutoPayroll] Scheduled payroll skipped. Payroll for ${targetMonth} ${targetYear} already exists (${existingNum}).`);
        return {
          skipped: true,
          message: `Payroll for ${targetMonth} ${targetYear} already exists (${existingNum}).`
        };
      } else {
        throw new Error(`Payroll for ${targetMonth} ${targetYear} already exists (${existingNum}).`);
      }
    }

    // 2. Fetch Active Employees
    const empResult = await sql.query`
      SELECT 
        e.Id AS employeeId,
        e.FirstName,
        e.LastName,
        e.BasicSalary AS basicSalary,
        e.BasicPay AS basicPay,
        e.DA AS da,
        e.HRA AS hra,
        e.PFEmployee AS pfEmployee,
        e.PFEmployer AS pfEmployer,
        e.ESIEmployee AS esiEmployee,
        e.ESIEmployer AS esiEmployer,
        e.PayrollBankId AS bankId,
        e.BankAccountForPayroll AS bankAccount
      FROM Employees e
      WHERE e.IsActive = 1
    `;

    const employees = empResult.recordset;

    if (!employees || employees.length === 0) {
      throw new Error("No active employees found to generate payroll.");
    }

    // 3. Compute Days & Attendance Date Range in Month
    const mIndex = monthNames.findIndex(m => m.toLowerCase() === String(targetMonth).toLowerCase());
    const validMonthIdx = mIndex >= 0 ? mIndex : new Date().getMonth();
    const totalDaysInMonth = new Date(targetYear, validMonthIdx + 1, 0).getDate();

    const startDayStr = `${targetYear}-${String(validMonthIdx + 1).padStart(2, '0')}-01 00:00:00`;
    const endDayStr = `${targetYear}-${String(validMonthIdx + 1).padStart(2, '0')}-${String(totalDaysInMonth).padStart(2, '0')} 23:59:59`;

    // Fetch settings to determine attendance usage if not explicitly passed
    const autoSettings = await exports.getAutoPayrollSettings();
    const shouldUseAttendance = useAttendance !== null ? Boolean(useAttendance) : (autoSettings?.useAttendance !== undefined ? Boolean(autoSettings.useAttendance) : true);

    console.log(`📊 [AutoPayroll] Generating payroll for ${targetMonth} ${targetYear} | Total Days: ${totalDaysInMonth} | Attendance-Based: ${shouldUseAttendance}`);

    // 4. Calculate Payroll Records for Employees (Attendance Prorated)
    let totalBasicSalary = 0;
    let totalIncome = 0;
    let totalDeduction = 0;
    let totalTakeHomePay = 0;

    const processedEmployees = [];

    for (const emp of employees) {
      const bPay = Number(emp.basicPay || 0);
      const dAllowance = Number(emp.da || 0);
      const hAllowance = Number(emp.hra || 0);
      const fullBaseSalary = Number(emp.basicSalary || (bPay + dAllowance + hAllowance));

      let workedDays = totalDaysInMonth;
      if (shouldUseAttendance) {
        const attRes = await sql.query`
          SELECT COUNT(DISTINCT CAST(CheckIn AS DATE)) AS attendedDays
          FROM Attendance
          WHERE EmployeeId = ${emp.employeeId}
            AND CheckIn >= ${startDayStr} AND CheckIn <= ${endDayStr}
            AND IsActive = 1
        `;
        const attendedDays = attRes.recordset[0]?.attendedDays || 0;
        workedDays = Math.min(totalDaysInMonth, Math.max(0, attendedDays));
      }

      // Proration Ratio based on worked days
      const ratio = totalDaysInMonth > 0 ? (workedDays / totalDaysInMonth) : 1;
      const earnedSalary = Number((fullBaseSalary * ratio).toFixed(2));

      let earnedBasicPay = 0;
      let earnedDA = 0;
      let earnedHRA = 0;
      let fixedAllowance = 0;

      if (bPay > 0 || dAllowance > 0 || hAllowance > 0) {
        earnedBasicPay = Number((bPay * ratio).toFixed(2));
        earnedDA = Number((dAllowance * ratio).toFixed(2));
        earnedHRA = Number((hAllowance * ratio).toFixed(2));
        const calcBase = earnedBasicPay + earnedDA + earnedHRA;
        fixedAllowance = Math.max(0, earnedSalary - calcBase);
      } else if (earnedSalary > 0) {
        // Standard 50% Basic, 10% DA, 40% HRA splits
        earnedBasicPay = Number((earnedSalary * 0.5).toFixed(2));
        earnedDA = Number((earnedSalary * 0.1).toFixed(2));
        earnedHRA = Number((earnedSalary * 0.4).toFixed(2));
        fixedAllowance = Math.max(0, earnedSalary - (earnedBasicPay + earnedDA + earnedHRA));
      }

      // Custom Incomes for this employee
      const incRes = await sql.query`
        SELECT IncomeId AS typeId, Amount AS amount, Description AS description
        FROM EmployeeIncome
        WHERE EmployeeId = ${emp.employeeId} AND IsActive = 1
      `;
      const customIncomes = incRes.recordset || [];
      const customIncomesTotal = customIncomes.reduce((s, i) => s + Number(i.amount || 0), 0);

      // Custom Deductions for this employee
      const dedRes = await sql.query`
        SELECT DeductionId AS typeId, Amount AS amount, Description AS description
        FROM EmployeeDeduction
        WHERE EmployeeId = ${emp.employeeId} AND IsActive = 1
      `;
      const customDeductions = dedRes.recordset || [];
      const customDeductionsTotal = customDeductions.reduce((s, d) => s + Number(d.amount || 0), 0);

      // Prorated PF and ESI
      const pfEmp = Number((Number(emp.pfEmployee || 0) * ratio).toFixed(2));
      const pfEmployer = Number((Number(emp.pfEmployer || 0) * ratio).toFixed(2));
      const esiEmp = Number((Number(emp.esiEmployee || 0) * ratio).toFixed(2));
      const esiEmployer = Number((Number(emp.esiEmployer || 0) * ratio).toFixed(2));

      const empTotalIncome = earnedSalary + customIncomesTotal;
      const empTotalDeduction = pfEmp + esiEmp + customDeductionsTotal;
      const empTakeHome = Math.max(0, empTotalIncome - empTotalDeduction);

      totalBasicSalary += earnedSalary;
      totalIncome += empTotalIncome;
      totalDeduction += empTotalDeduction;
      totalTakeHomePay += empTakeHome;

      processedEmployees.push({
        ...emp,
        basicSalary: earnedSalary,
        fixedMonthlyBasic: fullBaseSalary,
        basicPay: earnedBasicPay,
        da: earnedDA,
        hra: earnedHRA,
        fixedAllowance,
        pfEmployee: pfEmp,
        pfEmployer,
        esiEmployee: esiEmp,
        esiEmployer,
        totalIncome: empTotalIncome,
        totalDeduction: empTotalDeduction,
        takeHomePay: empTakeHome,
        workedDays,
        totalDaysInMonth,
        incomes: customIncomes,
        deductions: customDeductions
      });
    }

    // 5. Generate Next Payroll Number
    const countRes = await sql.query`SELECT COUNT(*) AS total FROM Payroll`;
    const nextSeq = (countRes.recordset[0].total || 0) + 1;
    const payrollNumber = `PAYROLL/${targetYear}/${String(validMonthIdx + 1).padStart(2, '0')}/${String(nextSeq).padStart(3, '0')}`;

    const formattedPaymentDate = paymentDate || `${targetYear}-${String(validMonthIdx + 1).padStart(2, '0')}-01`;

    // 6. DB TRANSACTION INSERTION
    await transaction.begin();
    transactionStarted = true;

    // Master Payroll
    const payrollReq = new sql.Request(transaction);
    const idResult_payrollId = await payrollReq.query`
      INSERT INTO Payroll (
        Number, Description, PaymentDate, CashBankId,
        TotalBasicSalary, TotalIncome, TotalDeduction,
        TotalTakeHomePay, TotalPaymentAmount,
        CurrencyName, InsertUserId, InsertDate, IsActive
      )
      VALUES (
        ${payrollNumber}, ${description || `Monthly Payroll for ${targetMonth} ${targetYear}`}, ${formattedPaymentDate}, ${cashBankId || null},
        ${totalBasicSalary}, ${totalIncome}, ${totalDeduction},
        ${totalTakeHomePay}, ${totalTakeHomePay},
        'INR', ${userId}, GETDATE(), 1
      );
      SELECT SCOPE_IDENTITY() AS Id;
    `;

    const payrollId = idResult_payrollId.recordset[0].Id;

    // Details
    for (const emp of processedEmployees) {
      const detailReq = new sql.Request(transaction);
      const idResult_detailId = await detailReq.query`
        INSERT INTO PayrollDetail (
          PayrollId, EmployeeId,
          BankAccount, BankId,
          BasicSalary, TotalIncome,
          TotalDeduction, TakeHomePay,
          BasicPay, DA, HRA,
          PFEmployee, PFEmployer,
          ESIEmployee, ESIEmployer,
          PayrollYear, PayrollMonth,
          TotalDaysInMonth, WorkedDays,
          SalaryPaymentStatus,
          FixedMonthlyBasic,
          InsertUserId, InsertDate, IsActive
        )
        VALUES (
          ${payrollId}, ${emp.employeeId},
          ${emp.bankAccount || ''}, ${emp.bankId || null},
          ${emp.basicSalary}, ${emp.totalIncome},
          ${emp.totalDeduction}, ${emp.takeHomePay},
          ${emp.basicPay}, ${emp.da}, ${emp.hra},
          ${emp.pfEmployee}, ${emp.pfEmployer},
          ${emp.esiEmployee}, ${emp.esiEmployer},
          ${targetYear}, ${targetMonth},
          ${emp.totalDaysInMonth}, ${emp.workedDays},
          'Pending',
          ${emp.fixedMonthlyBasic || emp.basicSalary},
          ${userId}, GETDATE(), 1
        );
        SELECT SCOPE_IDENTITY() AS Id;
      `;

      const detailId = idResult_detailId.recordset[0].Id;

      // Incomes
      for (const inc of emp.incomes) {
        const incReq = new sql.Request(transaction);
        await incReq.query`
          INSERT INTO PayrollDetailIncome (
            PayrollDetailId, IncomeId, ShortNote, Amount, InsertUserId, InsertDate, IsActive
          )
          VALUES (
            ${detailId}, ${inc.typeId}, ${inc.description || ''}, ${inc.amount}, ${userId}, GETDATE(), 1
          )
        `;
      }

      // Deductions
      for (const ded of emp.deductions) {
        const dedReq = new sql.Request(transaction);
        await dedReq.query`
          INSERT INTO PayrollDetailDeduction (
            PayrollDetailId, DeductionId, ShortNote, Amount, InsertUserId, InsertDate, IsActive
          )
          VALUES (
            ${detailId}, ${ded.typeId}, ${ded.description || ''}, ${ded.amount}, ${userId}, GETDATE(), 1
          )
        `;
      }
    }

    await transaction.commit();
    transactionStarted = false;

    // 7. Update Last Run Record in Settings
    await sql.query`
      UPDATE AutoPayrollSettings
      SET LastRunDate = GETDATE(), LastRunMonthYear = ${`${targetMonth} ${targetYear}`}
    `;

    // 8. Audit Log
    await auditService.logAction(
      userId,
      "AUTO_PAYROLL",
      `Generated payroll ${payrollNumber} for ${targetMonth} ${targetYear} (${processedEmployees.length} employees, Total: ₹${totalTakeHomePay.toFixed(2)})`
    );

    console.log(`✅ [AutoPayroll] Successfully generated payroll ${payrollNumber} for ${processedEmployees.length} employees.`);

    // 9. Auto-Email Payslips if setting is enabled or explicitly requested
    try {
      const autoSettings = await exports.getAutoPayrollSettings();
      const shouldEmail = sendEmail !== null ? Boolean(sendEmail) : Boolean(autoSettings?.autoEmailPayslip);

      if (shouldEmail) {
        console.log(`📧 [AutoPayroll] Queueing automatic payslip emails for Payroll ID: ${payrollId}...`);
        await payrollEmailService.queuePayrollEmails({
          payrollId,
          userId,
          sendNow: true
        });
      }
    } catch (emailQueueErr) {
      console.error("⚠️ [AutoPayroll] Failed to queue payslip emails (payroll was created successfully):", emailQueueErr.message);
    }

    return {
      success: true,
      payrollId,
      number: payrollNumber,
      totalEmployees: processedEmployees.length,
      totalTakeHomePay,
      month: targetMonth,
      year: targetYear
    };

  } catch (error) {
    if (transactionStarted) {
      await transaction.rollback();
    }
    console.error("❌ AUTO PAYROLL GENERATION ERROR:", error);
    throw error;
  }
};
