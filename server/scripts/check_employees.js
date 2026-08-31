const sql = require("../db/dbConfig");

async function checkEmployees() {
  try {
    await sql.connect();
    const emps = await sql.query`SELECT Id, FirstName, LastName, DateOfJoining, PFAccountNo, UAN FROM Employees`;
    console.log("EMPLOYEES IN DB:", JSON.stringify(emps.recordset, null, 2));

    const settings = await sql.query`SELECT TOP 1 * FROM Settings`;
    console.log("SETTINGS IN DB:", JSON.stringify(settings.recordset[0], null, 2));

    process.exit(0);
  } catch (err) {
    console.error("ERROR:", err);
    process.exit(1);
  }
}

checkEmployees();
