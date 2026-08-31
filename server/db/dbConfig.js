
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const sql = require("mssql");

const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,       
  database: process.env.DB_NAME,
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : 1433,
  
  connectionTimeout: 300000, 
  requestTimeout: 300000,

  pool: {
    max: 10,    
    min: 0,
    idleTimeoutMillis: 30000,
    acquireTimeoutMillis: 30000, 
  },
  options: {
    encrypt: false,               
    trustServerCertificate: true, 
    enableArithAbort: true,
    connectTimeout: 300000,        
    cancelTimeout: 300000
  },
};

// Connect MSSQL
const connectDB = async () => {
    try {
        await sql.connect(config);
        console.log("🟢 MSSQL Connected Successfully");
        try {
            await sql.query("IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'Employees') AND name = 'DateOfJoining') ALTER TABLE Employees ADD DateOfJoining DATETIME NULL;");
            await sql.query("IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'Employees') AND name = 'DateOfBirth') ALTER TABLE Employees ADD DateOfBirth DATETIME NULL;");
            await sql.query("IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'Employees') AND name = 'PFAccountNo') ALTER TABLE Employees ADD PFAccountNo NVARCHAR(100) NULL;");
            await sql.query("IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'Employees') AND name = 'UAN') ALTER TABLE Employees ADD UAN NVARCHAR(100) NULL;");
        } catch (schemaErr) {
            console.log("Employees schema auto-update info:", schemaErr.message);
        }
    } catch (err) {
        console.log("🔴 MSSQL Connection Error:", err);
    }
};

connectDB();

// Function to kill/reset connection
sql.killConnection = async () => {
    try {
        console.warn("⚠️ Killing/Resetting MSSQL Connection Pool...");
        await sql.close();
        console.log("🔴 MSSQL Connection Closed");
        await connectDB();
    } catch (err) {
        console.error("❌ Failed to kill/reset connection:", err);
    }
};

sql.on('error', err => {
    console.error("🔥 MSSQL Global Error:", err);
    if (err.code === 'ELOGIN' || err.code === 'ETIMEOUT') {
        sql.killConnection();
    }
});

module.exports = sql;
