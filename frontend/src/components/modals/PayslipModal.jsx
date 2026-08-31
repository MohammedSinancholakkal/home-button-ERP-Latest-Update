// src/components/modals/PayslipModal.jsx
import React, { useRef } from "react";
import { X, Printer, ExternalLink, FileText, Download } from "lucide-react";
import { convertNumberToIndianWords } from "../../utils/numberToWords";
import { useSettings } from "../../contexts/SettingsContext";
import { useTheme } from "../../context/ThemeContext";
import { serverURL } from "../../services/serverURL";

const PayslipModal = ({ isOpen, onClose, employeeData, companyInfo }) => {
  const payslipRef = useRef(null);
  const { settings } = useSettings();
  const { theme } = useTheme();

  if (!isOpen || !employeeData) return null;

  // Company Details
  const companyName = companyInfo?.name || settings?.companyName || "Zylker Technologies";
  const companyLocation = companyInfo?.location || settings?.address || settings?.city || "Kerala, India";
  
  // Logo URL normalization
  const logoRaw = companyInfo?.logo || settings?.invoiceLogoPath || settings?.InvoiceLogoPath || settings?.logoPath || settings?.LogoPath || settings?.logo;
  let companyLogo = null;
  if (logoRaw) {
    const raw = String(logoRaw).trim().replace(/\\/g, "/");
    if (raw.startsWith("http") || raw.startsWith("data:")) {
      companyLogo = raw;
    } else {
      const host = serverURL.replace(/\/api\/?$/i, "").replace(/\/$/, "");
      companyLogo = `${host}${raw.startsWith("/") ? raw : "/" + raw}`;
    }
  }

  // Employee Payroll Data
  const rawEmpName = employeeData.employeeName || employeeData.name || (employeeData.FirstName ? `${employeeData.FirstName} ${employeeData.LastName || ''}`.trim() : null);
  const empName = rawEmpName || "Employee";
  const empNo = employeeData.employeeId || employeeData.EmployeeId || employeeData.employeeCode || employeeData.Id || "N/A";
  const designation = employeeData.designation || employeeData.designationName || employeeData.Department || "Staff";
  
  const rawDoj = employeeData.DateOfJoining || employeeData.dateOfJoining || employeeData.doj;
  let dateOfJoining = "-";
  if (rawDoj && rawDoj !== "-") {
    const match = String(rawDoj).match(/(\d{4}-\d{2}-\d{2})/);
    if (match) {
      const [y, m, d] = match[1].split("-");
      const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
      const monthName = dateObj.toLocaleString('en-US', { month: 'short' });
      dateOfJoining = `${String(d).padStart(2, '0')} ${monthName} ${y}`;
    } else {
      const parsed = new Date(rawDoj);
      dateOfJoining = !isNaN(parsed.getTime()) ? parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : String(rawDoj);
    }
  }
  
  const paidDays = Number(employeeData.workedDays || employeeData.paidDays || employeeData.WorkedDays || 0);
  const totalDays = Number(employeeData.totalDaysInMonth || employeeData.totalDays || 30);
  const lopDays = Math.max(0, totalDays - paidDays);
  
  const pfAccountNo = employeeData.PFAccountNo || employeeData.pfAccountNo || employeeData.pfAccount || "-";
  const uan = employeeData.UAN || employeeData.uan || "-";

  const month = employeeData.payrollMonth || "Current";
  const year = employeeData.payrollYear || new Date().getFullYear();

  // Salary Breakdown Calculations
  const basicPay = Number(employeeData.basicPay || (employeeData.basicSalary ? employeeData.basicSalary * 0.5 : 0));
  const hra = Number(employeeData.hra || (employeeData.basicSalary ? employeeData.basicSalary * 0.4 : 0));
  const da = Number(employeeData.da || (employeeData.basicSalary ? employeeData.basicSalary * 0.1 : 0));

  // Additional Incomes & Deductions
  const customIncomes = Array.isArray(employeeData.incomes) ? employeeData.incomes : [];
  const customDeductions = Array.isArray(employeeData.deductions) ? employeeData.deductions : [];

  const pfEmployee = Number(employeeData.pfEmployee || 0);
  const esiEmployee = Number(employeeData.esiEmployee || 0);

  // Compute Gross & Net
  const otherIncomesTotal = customIncomes.reduce((sum, inc) => sum + Number(inc.amount || inc.Amount || 0), 0);
  const calcBaseTotal = basicPay + hra + da;
  const earnedGross = Number(employeeData.basicSalary || employeeData.earnedGrossSalary || 0) + otherIncomesTotal;
  const fixedAllowance = Math.max(0, earnedGross - calcBaseTotal - otherIncomesTotal);

  const customDeductionsTotal = customDeductions.reduce((sum, ded) => sum + Number(ded.amount || ded.Amount || 0), 0);
  const totalDeductions = pfEmployee + esiEmployee + customDeductionsTotal;

  const netPayable = Number(employeeData.takeHomePay || employeeData.takeHome || (earnedGross - totalDeductions));
  const netInWords = convertNumberToIndianWords(netPayable);

  // YTD (Year-To-Date) data fallback
  const ytdData = employeeData.ytdData || {};

  // Prepare structured Earnings & Deductions arrays for balanced row rendering
  const earningsList = [];
  if (basicPay > 0) earningsList.push({ label: "Basic", amount: basicPay, ytd: ytdData.basic || basicPay * 2 });
  if (hra > 0) earningsList.push({ label: "House Rent Allowance", amount: hra, ytd: ytdData.hra || hra * 2 });
  if (da > 0) earningsList.push({ label: "Dearness Allowance (DA)", amount: da, ytd: ytdData.da || da * 2 });
  if (fixedAllowance > 0) earningsList.push({ label: "Fixed Allowance", amount: fixedAllowance, ytd: ytdData.fixedAllowance || fixedAllowance * 2 });
  customIncomes.forEach((inc, idx) => {
    const label = inc.typeName || inc.type?.name || inc.shortNote || `Income #${idx + 1}`;
    const amount = Number(inc.amount || inc.Amount || 0);
    earningsList.push({ label, amount, ytd: amount * 2 });
  });

  const deductionsList = [];
  if (pfEmployee > 0) deductionsList.push({ label: "EPF Contribution", amount: pfEmployee, ytd: ytdData.pfEmployee || pfEmployee * 2 });
  if (esiEmployee > 0) deductionsList.push({ label: "ESI Contribution", amount: esiEmployee, ytd: ytdData.esiEmployee || esiEmployee * 2 });
  customDeductions.forEach((ded, idx) => {
    const label = ded.typeName || ded.type?.name || ded.shortNote || `Deduction #${idx + 1}`;
    const amount = Number(ded.amount || ded.Amount || 0);
    deductionsList.push({ label, amount, ytd: amount * 2 });
  });

  const maxRows = Math.max(earningsList.length, deductionsList.length, 1);
  const pairedRows = [];
  for (let i = 0; i < maxRows; i++) {
    const earn = earningsList[i] || null;
    const ded = deductionsList[i] || null;
    pairedRows.push({
      earnLabel: earn ? earn.label : "",
      earnAmount: earn ? `₹${earn.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : "",
      earnYtd: earn ? `₹${earn.ytd.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : "",
      dedLabel: ded ? ded.label : "",
      dedAmount: ded ? `₹${ded.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : "",
      dedYtd: ded ? `₹${ded.ytd.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : ""
    });
  }

  // Build Standalone HTML Page for New Tab & Printing
  const generateStandaloneHTML = () => {
    return `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <title>Payslip_${empName.replace(/\s+/g, "_")}_${month}_${year}</title>
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            @page { size: A4; margin: 12mm; }
            * { box-sizing: border-box; }
            body { 
              font-family: 'Inter', system-ui, -apple-system, sans-serif; 
              color: #0f172a; 
              margin: 0; 
              padding: 0; 
              background-color: #f8fafc;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }

            /* Floating Action Bar for New Tab */
            .action-bar {
              position: sticky;
              top: 0;
              z-index: 100;
              background: #0f172a;
              color: #fff;
              padding: 12px 24px;
              display: flex;
              justify-content: space-between;
              align-items: center;
              box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            }
            .action-title {
              font-size: 15px;
              font-weight: 600;
              letter-spacing: -0.01em;
            }
            .btn-group {
              display: flex;
              gap: 10px;
            }
            .btn {
              display: inline-flex;
              align-items: center;
              gap: 6px;
              padding: 8px 16px;
              border-radius: 6px;
              font-size: 13px;
              font-weight: 600;
              cursor: pointer;
              border: none;
              transition: all 0.2s ease;
            }
            .btn-primary {
              background: #4f46e5;
              color: #ffffff;
            }
            .btn-primary:hover {
              background: #4338ca;
            }
            .btn-secondary {
              background: #334155;
              color: #f8fafc;
            }
            .btn-secondary:hover {
              background: #475569;
            }

            /* Document Layout */
            .page-wrapper {
              padding: 32px 16px;
              display: flex;
              justify-content: center;
            }
            .payslip-card {
              background: #ffffff;
              width: 100%;
              max-width: 820px;
              border: 1px solid #e2e8f0;
              border-radius: 12px;
              padding: 36px;
              box-shadow: 0 10px 25px -5px rgba(0,0,0,0.05), 0 8px 10px -6px rgba(0,0,0,0.01);
            }

            /* Header */
            .header-flex {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              padding-bottom: 20px;
              border-bottom: 2px solid #f1f5f9;
            }
            .company-name {
              font-size: 22px;
              font-weight: 700;
              color: #0f172a;
              letter-spacing: -0.02em;
              margin: 0;
            }
            .company-sub {
              font-size: 12px;
              color: #64748b;
              margin-top: 4px;
              line-height: 1.4;
              max-width: 420px;
            }
            .logo-img {
              max-height: 52px;
              max-width: 160px;
              object-fit: contain;
            }

            /* Banner */
            .title-banner {
              text-align: center;
              font-size: 14px;
              font-weight: 700;
              color: #1e293b;
              background: #f1f5f9;
              padding: 10px 16px;
              border-radius: 6px;
              margin: 20px 0;
              letter-spacing: 0.01em;
            }

            /* Employee Info Grid */
            .section-title {
              font-size: 11px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.06em;
              color: #475569;
              margin-bottom: 10px;
            }
            .info-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 16px;
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 8px;
              padding: 14px 18px;
              margin-bottom: 24px;
              font-size: 12px;
            }
            .info-row {
              display: flex;
              margin-bottom: 6px;
            }
            .info-row:last-child {
              margin-bottom: 0;
            }
            .info-label {
              width: 140px;
              color: #64748b;
              font-weight: 500;
              flex-shrink: 0;
            }
            .info-val {
              color: #0f172a;
              font-weight: 600;
            }

            /* Tables */
            .split-container {
              display: grid;
              grid-template-columns: 1fr 1fr;
              border: 1px solid #cbd5e1;
              border-radius: 8px;
              overflow: hidden;
              margin-bottom: 24px;
            }
            .split-column {
              background: #ffffff;
            }
            .split-column:first-child {
              border-right: 1px solid #cbd5e1;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 12px;
            }
            th {
              background: #f1f5f9;
              color: #334155;
              font-weight: 700;
              font-size: 11px;
              text-transform: uppercase;
              letter-spacing: 0.04em;
              padding: 10px 12px;
              border-bottom: 1px solid #cbd5e1;
              text-align: left;
            }
            td {
              padding: 8px 12px;
              border-bottom: 1px solid #f1f5f9;
              color: #1e293b;
            }
            tr:last-child td {
              border-bottom: none;
            }
            .num-col {
              text-align: right;
              font-variant-numeric: tabular-nums;
            }
            .muted {
              color: #64748b;
            }
            .tfoot-row td {
              background: #f8fafc;
              font-weight: 700;
              border-top: 1px solid #cbd5e1;
              color: #0f172a;
              padding: 10px 12px;
            }

            /* Net Payable Card */
            .net-card {
              background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
              border: 1px solid #bbf7d0;
              border-radius: 8px;
              padding: 16px;
              text-align: center;
              margin-bottom: 24px;
            }
            .net-title {
              font-size: 16px;
              font-weight: 700;
              color: #166534;
            }
            .net-words {
              font-size: 12px;
              font-weight: 600;
              color: #15803d;
              margin-top: 4px;
            }
            .net-formula {
              font-size: 11px;
              color: #16a34a;
              margin-top: 6px;
              font-weight: 500;
            }

            /* Footer */
            .footer-disclaimer {
              text-align: center;
              font-size: 11px;
              color: #94a3b8;
              margin-top: 20px;
              padding-top: 16px;
              border-top: 1px dashed #e2e8f0;
            }

            /* Print Styles */
            @media print {
              .no-print {
                display: none !important;
              }
              body {
                background-color: #ffffff;
              }
              .page-wrapper {
                padding: 0;
              }
              .payslip-card {
                border: none;
                box-shadow: none;
                padding: 0;
                max-width: 100%;
              }
            }
          </style>
        </head>
        <body>
          
          <!-- NO-PRINT FLOATING BAR -->
          <div class="action-bar no-print">
            <div class="action-title">
              Payslip — ${empName} (${month} ${year})
            </div>
            <div class="btn-group">
              <button class="btn btn-primary" onclick="window.print()">
                <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6z"></path></svg>
                Print / Save PDF
              </button>
              <button class="btn btn-secondary" onclick="window.close()">
                Close Tab
              </button>
            </div>
          </div>

          <!-- PAYSLIP CARD DOCUMENT -->
          <div class="page-wrapper">
            <div class="payslip-card">
              
              <!-- 1. Header -->
              <div class="header-flex">
                <div>
                  <h1 class="company-name">${companyName}</h1>
                  <div class="company-sub">${companyLocation}</div>
                </div>
                ${companyLogo ? `<img src="${companyLogo}" alt="Company Logo" class="logo-img" />` : ''}
              </div>

              <!-- 2. Banner -->
              <div class="title-banner">
                Payslip for the month of ${month} ${year}
              </div>

              <!-- 3. Employee Pay Summary -->
              <div class="section-title">EMPLOYEE PAY SUMMARY</div>
              <div class="info-grid">
                <div>
                  <div class="info-row"><span class="info-label">Employee Name</span><span class="info-val">: ${empName}</span></div>
                  <div class="info-row"><span class="info-label">Designation</span><span class="info-val">: ${designation}</span></div>
                  <div class="info-row"><span class="info-label">Date of Joining</span><span class="info-val">: ${dateOfJoining}</span></div>
                  <div class="info-row"><span class="info-label">Paid Days</span><span class="info-val">: ${paidDays}</span></div>
                  <div class="info-row"><span class="info-label">PF A/C Number</span><span class="info-val">: ${pfAccountNo}</span></div>
                </div>
                <div>
                  <div class="info-row"><span class="info-label">Employee No</span><span class="info-val">: ${empNo}</span></div>
                  <div class="info-row"><span class="info-label">LOP Days</span><span class="info-val">: ${lopDays}</span></div>
                  <div class="info-row"><span class="info-label">UAN</span><span class="info-val">: ${uan}</span></div>
                </div>
              </div>

              <!-- 4. Unified 6-Column Earnings vs Deductions Table -->
              <div style="border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; margin-bottom: 24px; background: #ffffff;">
                <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                  <thead>
                    <tr>
                      <th style="width: 25%; background: #f1f5f9; color: #334155; font-weight: 700; font-size: 11px; padding: 10px 12px; border-bottom: 1px solid #cbd5e1; text-align: left;">EARNINGS</th>
                      <th style="width: 13%; background: #f1f5f9; color: #334155; font-weight: 700; font-size: 11px; padding: 10px 12px; border-bottom: 1px solid #cbd5e1; text-align: right;">AMOUNT</th>
                      <th style="width: 12%; background: #f1f5f9; color: #334155; font-weight: 700; font-size: 11px; padding: 10px 12px; border-bottom: 1px solid #cbd5e1; text-align: right; border-right: 1px solid #cbd5e1;">YTD</th>
                      <th style="width: 25%; background: #f1f5f9; color: #334155; font-weight: 700; font-size: 11px; padding: 10px 12px; border-bottom: 1px solid #cbd5e1; text-align: left;">DEDUCTIONS</th>
                      <th style="width: 13%; background: #f1f5f9; color: #334155; font-weight: 700; font-size: 11px; padding: 10px 12px; border-bottom: 1px solid #cbd5e1; text-align: right;">AMOUNT</th>
                      <th style="width: 12%; background: #f1f5f9; color: #334155; font-weight: 700; font-size: 11px; padding: 10px 12px; border-bottom: 1px solid #cbd5e1; text-align: right;">YTD</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${pairedRows.map(r => `
                      <tr>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9; color: #1e293b;">${r.earnLabel || '&nbsp;'}</td>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 600; color: #0f172a;">${r.earnAmount}</td>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9; text-align: right; color: #64748b; border-right: 1px solid #cbd5e1;">${r.earnYtd}</td>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9; color: #1e293b;">${r.dedLabel || '&nbsp;'}</td>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 600; color: #0f172a;">${r.dedAmount}</td>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9; text-align: right; color: #64748b;">${r.dedYtd}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                  <tfoot>
                    <tr style="background: #f8fafc; font-weight: 700;">
                      <td style="padding: 10px 12px; border-top: 1px solid #cbd5e1; color: #0f172a;">Gross Earnings</td>
                      <td style="padding: 10px 12px; border-top: 1px solid #cbd5e1; text-align: right; color: #0f172a;">₹${earnedGross.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                      <td style="padding: 10px 12px; border-top: 1px solid #cbd5e1; border-right: 1px solid #cbd5e1;"></td>
                      <td style="padding: 10px 12px; border-top: 1px solid #cbd5e1; color: #0f172a;">Total Deductions</td>
                      <td style="padding: 10px 12px; border-top: 1px solid #cbd5e1; text-align: right; color: #0f172a;">₹${totalDeductions.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                      <td style="padding: 10px 12px; border-top: 1px solid #cbd5e1;"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <!-- 5. Net Payable Highlight Card -->
              <div class="net-card">
                <div class="net-title">Total Net Payable ₹${netPayable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                <div class="net-words">(${netInWords})</div>
                <div class="net-formula">** Total Net Payable = Gross Earnings - Total Deductions</div>
              </div>

              <!-- 6. Footer -->
              <div class="footer-disclaimer">
                -- This document has been automatically generated; therefore, a signature is not required. --
              </div>

            </div>
          </div>

        </body>
      </html>
    `;
  };

  // Open in New Tab Handler
  const handleOpenNewTab = (autoPrint = false) => {
    const htmlContent = generateStandaloneHTML();
    const newTab = window.open("", "_blank");
    if (!newTab) {
      alert("Please allow popups to open the payslip in a new tab.");
      return;
    }
    newTab.document.write(htmlContent);
    newTab.document.close();
    newTab.focus();

    if (autoPrint) {
      setTimeout(() => {
        newTab.print();
      }, 400);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 md:p-6 overflow-y-auto animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* MODAL HEADER WITH MODERN STYLING */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
              <FileText size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">
                Payslip Preview — {empName}
              </h3>
              <p className="text-xs text-slate-400">
                Month: {month} {year} &bull; Emp Code: {empNo}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => handleOpenNewTab(false)}
              className="flex items-center gap-2 px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg text-xs font-semibold transition-all border border-slate-700 shadow-sm"
              title="Open in a new dedicated browser tab"
            >
              <ExternalLink size={15} /> Open in New Tab
            </button>
            <button
              onClick={() => handleOpenNewTab(true)}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold transition-all shadow-md ${
                theme === 'emerald'
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                  : theme === 'purple'
                  ? 'bg-[#6448AE] hover:bg-[#6E55B6] text-white shadow-purple-600/30'
                  : 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-indigo-600/30'
              }`}
              title="Print directly or save as PDF"
            >
              <Printer size={15} /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors ml-1"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* PAYSLIP BODY CONTENT (Zoho Style UI) */}
        <div className="p-6 md:p-8 overflow-y-auto flex-1 bg-slate-50/50">
          <div ref={payslipRef} className="bg-white border border-slate-200/90 rounded-xl p-8 max-w-3xl mx-auto shadow-sm text-slate-900 font-sans">
            
            {/* 1. COMPANY HEADER & LOGO */}
            <div className="flex justify-between items-start pb-5 border-b border-slate-100">
              <div>
                <h1 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">{companyName}</h1>
                <p className="text-xs text-slate-500 mt-1 max-w-md leading-relaxed">{companyLocation}</p>
              </div>
              {companyLogo ? (
                <img src={companyLogo} alt="Company Logo" className="h-12 max-w-[150px] object-contain" />
              ) : (
                <div className="h-10 px-3.5 bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-center text-xs font-bold text-slate-700">
                  {companyName}
                </div>
              )}
            </div>

            {/* 2. TITLE BANNER */}
            <div className="text-center py-2.5 my-5 bg-slate-100/80 rounded-lg font-bold text-sm text-slate-800 tracking-wide">
              Payslip for the month of {month} {year}
            </div>

            {/* 3. EMPLOYEE PAY SUMMARY */}
            <div className="mb-6">
              <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-2.5">
                EMPLOYEE PAY SUMMARY
              </div>
              <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-xs">
                <div className="space-y-2">
                  <div className="flex justify-between md:justify-start">
                    <span className="w-32 text-slate-500 font-medium">Employee Name</span>
                    <span className="font-semibold text-slate-900">: {empName}</span>
                  </div>
                  <div className="flex justify-between md:justify-start">
                    <span className="w-32 text-slate-500 font-medium">Designation</span>
                    <span className="font-semibold text-slate-900">: {designation}</span>
                  </div>
                  <div className="flex justify-between md:justify-start">
                    <span className="w-32 text-slate-500 font-medium">Date of Joining</span>
                    <span className="font-semibold text-slate-900">: {dateOfJoining}</span>
                  </div>
                  <div className="flex justify-between md:justify-start">
                    <span className="w-32 text-slate-500 font-medium">Paid Days</span>
                    <span className="font-semibold text-slate-900">: {paidDays}</span>
                  </div>
                  <div className="flex justify-between md:justify-start">
                    <span className="w-32 text-slate-500 font-medium">PF A/C Number</span>
                    <span className="font-semibold text-slate-900">: {pfAccountNo}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between md:justify-start">
                    <span className="w-28 text-slate-500 font-medium">Employee No</span>
                    <span className="font-semibold text-slate-900">: {empNo}</span>
                  </div>
                  <div className="flex justify-between md:justify-start">
                    <span className="w-28 text-slate-500 font-medium">LOP Days</span>
                    <span className="font-semibold text-slate-900">: {lopDays}</span>
                  </div>
                  <div className="flex justify-between md:justify-start">
                    <span className="w-28 text-slate-500 font-medium">UAN</span>
                    <span className="font-semibold text-slate-900">: {uan}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. UNIFIED 6-COLUMN MASTER SALARY TABLE */}
            <div className="border border-slate-300 rounded-xl overflow-hidden text-xs mb-6 shadow-sm bg-white">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-100/90 border-b border-slate-300 text-slate-700 text-[11px] font-bold">
                    <th className="p-2.5 text-left w-1/4">EARNINGS</th>
                    <th className="p-2.5 text-right w-[14%]">AMOUNT</th>
                    <th className="p-2.5 text-right w-[11%] border-r border-slate-300">YTD</th>
                    <th className="p-2.5 text-left w-1/4">DEDUCTIONS</th>
                    <th className="p-2.5 text-right w-[14%]">AMOUNT</th>
                    <th className="p-2.5 text-right w-[11%]">YTD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pairedRows.map((r, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 text-slate-800 font-medium">{r.earnLabel || <span className="opacity-0">-</span>}</td>
                      <td className="p-2.5 text-right font-semibold text-slate-900">{r.earnAmount}</td>
                      <td className="p-2.5 text-right text-slate-500 border-r border-slate-300">{r.earnYtd}</td>
                      <td className="p-2.5 text-slate-800 font-medium">{r.dedLabel || <span className="opacity-0">-</span>}</td>
                      <td className="p-2.5 text-right font-semibold text-slate-900">{r.dedAmount}</td>
                      <td className="p-2.5 text-right text-slate-500">{r.dedYtd}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-300 font-bold text-slate-900">
                    <td className="p-2.5">Gross Earnings</td>
                    <td className="p-2.5 text-right">₹{earnedGross.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td className="p-2.5 border-r border-slate-300"></td>
                    <td className="p-2.5">Total Deductions</td>
                    <td className="p-2.5 text-right">₹{totalDeductions.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td className="p-2.5"></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* 5. NET PAYABLE HIGHLIGHT CARD */}
            <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border border-emerald-200/90 rounded-xl p-4 text-center mb-6 shadow-sm">
              <div className="text-base md:text-lg font-bold text-emerald-950">
                Total Net Payable ₹{netPayable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-xs font-semibold text-emerald-700 mt-0.5">
                ({netInWords})
              </div>
              <div className="text-[11px] text-emerald-600/80 mt-1.5 font-medium">
                ** Total Net Payable = Gross Earnings - Total Deductions
              </div>
            </div>

            {/* 6. FOOTER DISCLAIMER */}
            <div className="text-center text-[11px] text-slate-400 mt-6 pt-4 border-t border-dashed border-slate-200">
              -- This document has been automatically generated; therefore, a signature is not required. --
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};

export default PayslipModal;
