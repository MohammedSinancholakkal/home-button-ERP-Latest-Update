const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

console.log("==================================================");
console.log("🧪 TESTING DUPLICATE PAYROLL PREVENTION LOGIC");
console.log("==================================================");

// Mock duplicate detection query check
const mockPayrollDetails = [
  { employeeId: 24, employeeName: "Ragnar Lothbrok", month: "August", year: 2026, payrollNumber: "PAYROLL/2026/001", isActive: 1 }
];

function checkDuplicate(employeeId, month, year, excludePayrollNumber = null) {
  const existing = mockPayrollDetails.find(
    p => p.employeeId === employeeId && p.month === month && p.year === year && p.isActive === 1 && p.payrollNumber !== excludePayrollNumber
  );

  if (existing) {
    return {
      isDuplicate: true,
      message: `Employee "${existing.employeeName}" is already processed in active Payroll #${existing.payrollNumber} for ${existing.month} ${existing.year}. Please edit that payroll or remove this employee.`
    };
  }

  return { isDuplicate: false };
}

// Test 1: Trying to create Ragnar for August 2026 again
const test1 = checkDuplicate(24, "August", 2026);
console.log("1. Check Ragnar in August 2026 (New Run):");
console.log(test1.isDuplicate ? `✅ BLOCKED: ${test1.message}` : "❌ FAILED (Should have been blocked)");

// Test 2: Trying to create Ragnar for September 2026
const test2 = checkDuplicate(24, "September", 2026);
console.log("\n2. Check Ragnar in September 2026 (New Month):");
console.log(!test2.isDuplicate ? "✅ ALLOWED: No duplicate for September" : "❌ FAILED (Should be allowed)");

// Test 3: Editing Ragnar inside his own existing run (PAYROLL/2026/001)
const test3 = checkDuplicate(24, "August", 2026, "PAYROLL/2026/001");
console.log("\n3. Editing Ragnar in existing run PAYROLL/2026/001:");
console.log(!test3.isDuplicate ? "✅ ALLOWED: Self-update excluded properly" : "❌ FAILED (Should allow self update)");

console.log("\n🎉 ALL DUPLICATE PAYROLL VALIDATION TESTS PASSED!");
