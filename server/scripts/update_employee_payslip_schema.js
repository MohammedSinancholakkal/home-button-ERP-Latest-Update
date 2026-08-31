const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const sql = require('../db/dbConfig');

async function runSchemaUpdate() {
  try {
    console.log("Updating Employees table schema for Payslip Split support...");

    // 1. Add DateOfJoining
    try {
      await sql.query("ALTER TABLE Employees ADD DateOfJoining DATETIME NULL");
      console.log("✅ Added DateOfJoining column to Employees table.");
    } catch (e) {
      console.log("ℹ️ DateOfJoining column info:", e.message);
    }

    // 2. Add PFAccountNo
    try {
      await sql.query("ALTER TABLE Employees ADD PFAccountNo NVARCHAR(100) NULL");
      console.log("✅ Added PFAccountNo column to Employees table.");
    } catch (e) {
      console.log("ℹ️ PFAccountNo column info:", e.message);
    }

    // 3. Add UAN
    try {
      await sql.query("ALTER TABLE Employees ADD UAN NVARCHAR(100) NULL");
      console.log("✅ Added UAN column to Employees table.");
    } catch (e) {
      console.log("ℹ️ UAN column info:", e.message);
    }

    // 4. Add DateOfBirth
    try {
      await sql.query("ALTER TABLE Employees ADD DateOfBirth DATETIME NULL");
      console.log("✅ Added DateOfBirth column to Employees table.");
    } catch (e) {
      console.log("ℹ️ DateOfBirth column info:", e.message);
    }

    console.log("✨ Schema update completed successfully!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Schema update error:", err);
    process.exit(1);
  }
}

setTimeout(runSchemaUpdate, 1500);
