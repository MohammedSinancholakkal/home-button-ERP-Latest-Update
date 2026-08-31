require('dotenv').config();
const sql = require('mssql');

const config = {
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER || 'localhost',
  database: process.env.DB_DATABASE || 'HomeButton_ERP',
  options: {
    encrypt: false,
    trustServerCertificate: true
  }
};

async function check() {
  const pool = await sql.connect(config);
  const res = await pool.request().query("SELECT Id, FirstName, LastName, DateOfJoining, InsertDate FROM Employees WHERE FirstName LIKE '%Ragnar%'");
  console.log('Ragnar DB record:', res.recordset);
  await pool.close();
  process.exit(0);
}
check().catch(e => { console.error(e); process.exit(1); });
