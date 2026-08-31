const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
const sql = require("mssql");

const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: "localhost\\SQLEXPRESS01",
  database: process.env.DB_NAME,

  options: {
    encrypt: false,               
    trustServerCertificate: true, 
    enableArithAbort: true,
    connectTimeout: 30000
  },
};

console.log("Attempting connection to localhost\\SQLEXPRESS01 without port...");

async function main() {
  try {
    const pool = await sql.connect(config);
    console.log("🟢🟢🟢 BINGO SUCCESS! Connected to localhost\\SQLEXPRESS01!");
    const res = await pool.request().query("SELECT @@SERVERNAME as server, DB_NAME() as db");
    console.log("Query Result:", res.recordset[0]);
    await sql.close();
    process.exit(0);
  } catch (err) {
    console.error("🔴 ERROR FULL OBJECT:");
    console.error(err);
    process.exit(1);
  }
}

main();
