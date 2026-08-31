/**
 * Generates a modern, responsive HTML payslip email template.
 * 
 * @param {Object} data
 * @param {Object} data.employee
 * @param {Object} data.company
 * @param {Object} data.payroll
 * @returns {string} HTML string for the email body
 */
function generatePayslipEmailHtml({ employee, company, payroll, passwordHint }) {
  const companyName = company?.companyName || "Company Name";
  const companyEmail = company?.companyEmail || "";
  const companyPhone = company?.phone || "";
  const companyAddress = company?.address || "";

  const empName = employee?.name || employee?.EmployeeName || `${employee?.FirstName || employee?.firstName || ''} ${employee?.LastName || employee?.lastName || ''}`.trim() || "Employee";
  const empCode = employee?.employeeId || employee?.EmployeeId || employee?.id || employee?.Id || "N/A";
  const designation = employee?.designation || employee?.designationName || employee?.Designation || "Staff";
  const month = employee?.payrollMonth || employee?.PayrollMonth || payroll?.month || "Current";
  const year = employee?.payrollYear || employee?.PayrollYear || payroll?.year || new Date().getFullYear();

  const workedDays = employee?.workedDays !== undefined ? employee?.workedDays : (employee?.WorkedDays !== undefined ? employee?.WorkedDays : "-");
  const totalDays = employee?.totalDaysInMonth || employee?.TotalDaysInMonth || 30;

  const basicPay = Number(employee?.basicPay ?? employee?.BasicPay ?? 0);
  const hra = Number(employee?.hra ?? employee?.HRA ?? 0);
  const da = Number(employee?.da ?? employee?.DA ?? 0);
  const fixedAllowance = Number(employee?.fixedAllowance ?? employee?.FixedAllowance ?? 0);
  const customIncomes = Array.isArray(employee?.incomes) ? employee?.incomes : [];
  const customDeductions = Array.isArray(employee?.deductions) ? employee?.deductions : [];

  const pfEmployee = Number(employee?.pfEmployee ?? employee?.PFEmployee ?? 0);
  const esiEmployee = Number(employee?.esiEmployee ?? employee?.ESIEmployee ?? 0);

  const customIncomesTotal = customIncomes.reduce((s, i) => s + Number(i.amount ?? i.Amount ?? 0), 0);
  const customDeductionsTotal = customDeductions.reduce((s, d) => s + Number(d.amount ?? d.Amount ?? 0), 0);

  const calculatedEarnings = basicPay + hra + da + fixedAllowance + customIncomesTotal;
  const calculatedDeductions = pfEmployee + esiEmployee + customDeductionsTotal;

  // Accurate Gross Income and Total Deductions
  const totalEarnings = calculatedEarnings > 0 ? calculatedEarnings : Number(employee?.totalIncome ?? employee?.TotalIncome ?? 0);
  const totalDeductions = calculatedDeductions > 0 ? calculatedDeductions : Number(employee?.totalDeduction ?? employee?.TotalDeduction ?? 0);
  const takeHomePay = Number(employee?.takeHomePay ?? employee?.TakeHomePay ?? Math.max(0, totalEarnings - totalDeductions));

  const formatCurrency = (val) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(Number(val) || 0);
  };

  // Build structured lists for paired row alignment
  const earningsList = [];
  if (basicPay > 0) earningsList.push({ label: "Basic Salary", amount: basicPay });
  if (hra > 0) earningsList.push({ label: "House Rent Allowance (HRA)", amount: hra });
  if (da > 0) earningsList.push({ label: "Dearness Allowance (DA)", amount: da });
  if (fixedAllowance > 0) earningsList.push({ label: "Fixed / Other Allowance", amount: fixedAllowance });
  customIncomes.forEach(inc => {
    earningsList.push({
      label: inc.shortNote || inc.ShortNote || inc.description || "Other Income",
      amount: Number(inc.amount ?? inc.Amount ?? 0)
    });
  });

  const deductionsList = [];
  if (pfEmployee > 0) deductionsList.push({ label: "Provident Fund (PF)", amount: pfEmployee });
  if (esiEmployee > 0) deductionsList.push({ label: "ESI", amount: esiEmployee });
  customDeductions.forEach(ded => {
    deductionsList.push({
      label: ded.shortNote || ded.ShortNote || ded.description || "Other Deduction",
      amount: Number(ded.amount ?? ded.Amount ?? 0)
    });
  });

  // Calculate maximum rows needed to equalize left and right heights
  const maxRows = Math.max(earningsList.length, deductionsList.length, 1);
  const tableRowsHtml = [];

  for (let i = 0; i < maxRows; i++) {
    const earn = earningsList[i];
    const ded = deductionsList[i];

    const earnLabel = earn ? earn.label : "";
    const earnAmount = earn ? formatCurrency(earn.amount) : "";

    const dedLabel = ded ? ded.label : "";
    const dedAmount = ded ? formatCurrency(ded.amount) : "";

    tableRowsHtml.push(`
      <tr>
        <td style="padding: 8px 12px; border-bottom: 1px solid #edf2f7; color: #4a5568; width: 30%;">${earnLabel}</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #edf2f7; text-align: right; font-weight: 500; color: #2d3748; border-right: 1px solid #e2e8f0; width: 20%;">${earnAmount}</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #edf2f7; color: #4a5568; width: 30%;">${dedLabel}</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #edf2f7; text-align: right; font-weight: 500; color: #e53e3e; width: 20%;">${dedAmount}</td>
      </tr>
    `);
  }

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Payslip - ${month} ${year}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #f7fafc;
      color: #2d3748;
      margin: 0;
      padding: 20px;
    }
    .email-container {
      max-width: 680px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
      border: 1px solid #e2e8f0;
    }
    .header {
      background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
      color: #ffffff;
      padding: 28px 32px;
      text-align: left;
    }
    .header h1 {
      margin: 0;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.5px;
    }
    .header p {
      margin: 4px 0 0 0;
      font-size: 13px;
      color: #94a3b8;
    }
    .content {
      padding: 28px 32px;
    }
    .greeting {
      font-size: 15px;
      line-height: 1.6;
      color: #334155;
      margin-bottom: 20px;
    }
    .info-card {
      background-color: #f8fafc;
      border-radius: 8px;
      padding: 16px;
      margin-bottom: 24px;
      border: 1px solid #e2e8f0;
    }
    .info-grid {
      width: 100%;
      border-collapse: collapse;
    }
    .info-grid td {
      padding: 6px 8px;
      font-size: 13px;
      vertical-align: top;
    }
    .info-label {
      color: #64748b;
      font-weight: 500;
      width: 30%;
    }
    .info-value {
      color: #1e293b;
      font-weight: 600;
    }
    .net-salary-card {
      background: linear-gradient(135deg, #059669 0%, #10b981 100%);
      color: #ffffff;
      border-radius: 10px;
      padding: 20px 24px;
      margin-bottom: 24px;
      text-align: center;
    }
    .net-salary-title {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1px;
      opacity: 0.9;
      margin-bottom: 4px;
    }
    .net-salary-amount {
      font-size: 28px;
      font-weight: 800;
      letter-spacing: -0.5px;
    }
    .breakdown-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
      font-size: 13px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      overflow: hidden;
    }
    .breakdown-header {
      background-color: #f1f5f9;
      color: #334155;
      font-weight: 700;
      text-align: left;
      padding: 10px 12px;
      font-size: 13px;
    }
    .total-row {
      background-color: #f8fafc;
      font-weight: 700;
    }
    .total-row td {
      padding: 11px 12px;
      border-top: 2px solid #cbd5e1;
      font-size: 13px;
    }
    .footer {
      background-color: #f8fafc;
      padding: 20px 32px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 12px;
      color: #64748b;
      line-height: 1.5;
    }
    .footer strong {
      color: #334155;
    }
  </style>
</head>
<body>
  <div class="email-container">
    <!-- Header -->
    <div class="header">
      <h1>${companyName}</h1>
      <p>Salary Slip for <strong>${month} ${year}</strong></p>
    </div>

    <!-- Content Body -->
    <div class="content">
      <div class="greeting">
        Hello <strong>${empName}</strong>,<br>
        Your salary for the month of <strong>${month} ${year}</strong> has been processed. Please find the breakdown below and your encrypted official PDF attached:
      </div>

      <!-- Password Protection Notice Card -->
      <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 14px 16px; margin-bottom: 20px;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="width: 32px; vertical-align: middle; font-size: 22px;">🔒</td>
            <td style="vertical-align: middle;">
              <div style="color: #1e40af; font-weight: 700; font-size: 13px; margin-bottom: 2px;">Password-Protected Official PDF Attached</div>
              <div style="color: #3b82f6; font-size: 12px; line-height: 1.4;">
                Your official salary slip is attached as an encrypted PDF (<strong>Payslip_${month}_${year}.pdf</strong>).<br>
                ${passwordHint ? `<span style="display: inline-block; margin-top: 5px; background-color: #dbeafe; color: #1e3a8a; padding: 4px 10px; border-radius: 4px; font-family: monospace; font-size: 12px; font-weight: 600;">👉 ${passwordHint}</span>` : `<strong>Password Formula:</strong> First 4 letters of your Name (CAPS) + Date of Birth (DDMM).`}
              </div>
            </td>
          </tr>
        </table>
      </div>

      <!-- Employee Info Card -->
      <div class="info-card">
        <table class="info-grid">
          <tr>
            <td class="info-label">Employee ID:</td>
            <td class="info-value">${empCode}</td>
            <td class="info-label">Designation:</td>
            <td class="info-value">${designation}</td>
          </tr>
          <tr>
            <td class="info-label">Payroll Period:</td>
            <td class="info-value">${month} ${year}</td>
            <td class="info-label">Worked / Total Days:</td>
            <td class="info-value">${workedDays} / ${totalDays} Days</td>
          </tr>
          ${employee?.bankAccount ? `
          <tr>
            <td class="info-label">Bank Account:</td>
            <td class="info-value" colspan="3">${employee.bankAccount}</td>
          </tr>` : ''}
        </table>
      </div>

      <!-- Net Salary Card -->
      <div class="net-salary-card">
        <div class="net-salary-title">Net Take-Home Salary</div>
        <div class="net-salary-amount">${formatCurrency(takeHomePay)}</div>
      </div>

      <!-- Unified Financial Breakdown Table with perfectly aligned totals on the exact same row -->
      <table class="breakdown-table">
        <thead>
          <tr>
            <th class="breakdown-header" colspan="2" style="border-right: 1px solid #e2e8f0;">Earnings</th>
            <th class="breakdown-header" colspan="2">Deductions</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml.join('')}
          <tr class="total-row">
            <td style="color: #1e293b;">Total Gross Income</td>
            <td style="text-align: right; color: #059669; border-right: 1px solid #cbd5e1;">${formatCurrency(totalEarnings)}</td>
            <td style="color: #1e293b;">Total Deductions</td>
            <td style="text-align: right; color: #e53e3e;">${formatCurrency(totalDeductions)}</td>
          </tr>
        </tbody>
      </table>

    </div>

    <!-- Footer -->
    <div class="footer">
      <p>This is a system-generated salary slip sent via <strong>${companyName} ERP</strong>.<br>
      If you have any questions or discrepancies regarding your salary, please contact HR / Accounts at <strong>${companyEmail || 'HR Department'}</strong>.</p>
      <p style="margin-top: 8px; font-size: 11px; color: #94a3b8;">
        &copy; ${new Date().getFullYear()} ${companyName}. All rights reserved. Confidential.
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

module.exports = {
  generatePayslipEmailHtml
};
