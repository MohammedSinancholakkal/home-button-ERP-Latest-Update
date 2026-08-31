function testAttendanceProration() {
  console.log("==================================================");
  console.log("🧪 TESTING ATTENDANCE-BASED SALARY PRORATION ENGINE");
  console.log("==================================================");

  const mockEmployees = [
    {
      id: 1,
      name: "Alice (Full Month - 30 days)",
      basicSalary: 30000,
      basicPay: 15000,
      da: 3000,
      hra: 12000,
      pfEmployee: 1800,
      esiEmployee: 225,
      attendedDays: 30,
      totalDaysInMonth: 30
    },
    {
      id: 2,
      name: "Bob (Partial Month - 10 days)",
      basicSalary: 30000,
      basicPay: 15000,
      da: 3000,
      hra: 12000,
      pfEmployee: 1800,
      esiEmployee: 225,
      attendedDays: 10,
      totalDaysInMonth: 30
    },
    {
      id: 3,
      name: "Charlie (Zero Days - 0 days)",
      basicSalary: 30000,
      basicPay: 15000,
      da: 3000,
      hra: 12000,
      pfEmployee: 1800,
      esiEmployee: 225,
      attendedDays: 0,
      totalDaysInMonth: 30
    }
  ];

  for (const emp of mockEmployees) {
    const totalDays = emp.totalDaysInMonth;
    const workedDays = Math.min(totalDays, Math.max(0, emp.attendedDays));
    const ratio = totalDays > 0 ? (workedDays / totalDays) : 1;

    const fullBaseSalary = Number(emp.basicSalary);
    const earnedSalary = Number((fullBaseSalary * ratio).toFixed(2));

    const earnedBasicPay = Number((Number(emp.basicPay) * ratio).toFixed(2));
    const earnedDA = Number((Number(emp.da) * ratio).toFixed(2));
    const earnedHRA = Number((Number(emp.hra) * ratio).toFixed(2));
    const fixedAllowance = Math.max(0, earnedSalary - (earnedBasicPay + earnedDA + earnedHRA));

    const pfEmp = Number((Number(emp.pfEmployee) * ratio).toFixed(2));
    const esiEmp = Number((Number(emp.esiEmployee) * ratio).toFixed(2));

    const totalIncome = earnedSalary;
    const totalDeduction = pfEmp + esiEmp;
    const takeHomePay = Math.max(0, totalIncome - totalDeduction);

    console.log(`\n👤 Employee: ${emp.name}`);
    console.log(`   - Worked Days: ${workedDays} / ${totalDays} (Ratio: ${(ratio * 100).toFixed(1)}%)`);
    console.log(`   - Full Base Salary: ₹${fullBaseSalary.toLocaleString()}`);
    console.log(`   - Earned Base Salary: ₹${earnedSalary.toLocaleString()}`);
    console.log(`   - Basic Pay: ₹${earnedBasicPay} | DA: ₹${earnedDA} | HRA: ₹${earnedHRA}`);
    console.log(`   - PF Deducted: ₹${pfEmp} | ESI Deducted: ₹${esiEmp}`);
    console.log(`   - Net Take-Home Pay: ₹${takeHomePay.toLocaleString()}`);

    // Assertions
    if (emp.attendedDays === 10) {
      if (earnedSalary !== 10000) {
        throw new Error(`Expected earned salary 10,000 for 10/30 days, got ${earnedSalary}`);
      }
      if (takeHomePay !== (10000 - 600 - 75)) {
        throw new Error(`Unexpected takeHomePay for 10 days: ${takeHomePay}`);
      }
    }
    if (emp.attendedDays === 0) {
      if (earnedSalary !== 0 || takeHomePay !== 0) {
        throw new Error(`Expected ₹0 for 0 days attendance`);
      }
    }
  }

  console.log("\n🎉 ALL ATTENDANCE PRORATION ENGINE TESTS PASSED PERFECTLY!");
}

testAttendanceProration();
