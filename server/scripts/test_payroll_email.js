const sql = require("../db/dbConfig");
const payrollEmailService = require("../services/payrollEmailService");
const { generatePayslipEmailHtml } = require("../utils/payslipEmailTemplate");
const { generatePayslipPassword, generateEncryptedPayslipPdf } = require("../services/payslipPdfService");

async function runTest() {
  console.log("==================================================");
  console.log("🧪 TESTING PAYROLL EMAIL OUTBOX SYSTEM & PASSWORD-PROTECTED PDF");
  console.log("==================================================");

  try {
    // 1. Test Password Formula
    console.log("\n1. Testing Password Formula Derivation...");
    const mockEmployee = {
      firstName: "Ragnar",
      lastName: "Lothbrok",
      name: "Ragnar Lothbrok",
      employeeId: "24",
      designation: "Developer",
      dateOfBirth: "1995-08-15",
      payrollMonth: "August",
      payrollYear: 2026,
      workedDays: 25,
      totalDaysInMonth: 31,
      bankAccount: "5425432543267287",
      basicSalary: 40322.58,
      basicPay: 20161.29,
      hra: 16129.03,
      da: 4032.26,
      fixedAllowance: 0,
      totalIncome: 100, // Legacy/raw income stored as 100 in old DB
      pfEmployee: 2419.35,
      esiEmployee: 302.42,
      totalDeduction: 2821.77,
      takeHomePay: 37600.81,
      incomes: [{ shortNote: "Other Income", amount: 100 }],
      deductions: [{ shortNote: "Other Deduction", amount: 100 }]
    };

    const { password, hint: passwordHint } = generatePayslipPassword(mockEmployee);
    console.log(`👤 Derived Password: "${password}" | Hint: "${passwordHint}"`);
    if (password !== "RAGN1508") throw new Error(`Expected RAGN1508, got ${password}`);

    // 2. Test Encrypted PDF Generation
    console.log("\n2. Testing Encrypted PDF Payslip Generation...");
    const mockCompany = {
      companyName: "HomeButton",
      companyEmail: "homebuttonpvltd@gmail.com",
      address: "HomeButton ERP"
    };

    const pdfBuffer = await generateEncryptedPayslipPdf({
      employee: mockEmployee,
      company: mockCompany,
      payroll: { month: "August", year: 2026 },
      password
    });
    console.log(`✅ Generated Encrypted PDF Buffer (${pdfBuffer.length} bytes)`);

    // 3. Test HTML Email Template Generation
    console.log("\n3. Testing HTML Payslip Template Generation with Password Hint Card...");
    const htmlOutput = generatePayslipEmailHtml({
      employee: mockEmployee,
      company: mockCompany,
      payroll: { month: "August", year: 2026 },
      passwordHint
    });

    console.log("Checking keywords and accurate totals in generated email...");
    const checks = [
      { key: "Ragnar Lothbrok", pass: htmlOutput.includes("Ragnar Lothbrok") },
      { key: "Developer", pass: htmlOutput.includes("Developer") },
      { key: "25 / 31 Days", pass: htmlOutput.includes("25 / 31 Days") },
      { key: "37,600.81", pass: htmlOutput.includes("37,600.81") },
      { key: "20,161.29", pass: htmlOutput.includes("20,161.29") },
      { key: "16,129.03", pass: htmlOutput.includes("16,129.03") },
      { key: "4,032.26", pass: htmlOutput.includes("4,032.26") },
      { key: "40,422.58", pass: htmlOutput.includes("40,422.58") }, // Accurate Total Gross Income
      { key: "2,419.35", pass: htmlOutput.includes("2,419.35") },
      { key: "302.42", pass: htmlOutput.includes("302.42") },
      { key: "2,821.77", pass: htmlOutput.includes("2,821.77") }, // Accurate Total Deductions
      { key: "Single Aligned Total Row", pass: htmlOutput.includes("Total Gross Income</td>") && htmlOutput.includes("Total Deductions</td>") },
      { key: "Password Hint Card", pass: htmlOutput.includes("Password-Protected Official PDF Attached") && htmlOutput.includes("RAGN1508") }
    ];

    checks.forEach(c => {
      console.log(`${c.pass ? '✅' : '❌'} ${c.key}: ${c.pass ? 'FOUND' : 'MISSING'}`);
      if (!c.pass) throw new Error(`Missing expected text in email: ${c.key}`);
    });

    console.log("\n🎉 ALL PAYSLIP EMAIL & PASSWORD-PROTECTED PDF CHECKS PASSED WITH 100% SUCCESS!");
    process.exit(0);

  } catch (err) {
    console.error("❌ Test failed:", err);
    process.exit(1);
  }
}

runTest();
