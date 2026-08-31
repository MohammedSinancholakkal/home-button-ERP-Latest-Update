require('dotenv').config({ path: '../.env' });
const sql = require('../db/dbConfig');

async function migrate() {
    try {
        console.log("Connecting and migrating...");
        const queries = [
            `IF COL_LENGTH('Settings', 'EwayBillUsername') IS NULL ALTER TABLE Settings ADD EwayBillUsername NVARCHAR(255) NULL;`,
            `IF COL_LENGTH('Settings', 'EwayBillPassword') IS NULL ALTER TABLE Settings ADD EwayBillPassword NVARCHAR(255) NULL;`,
            `IF COL_LENGTH('Settings', 'EwayBillGSTIN') IS NULL ALTER TABLE Settings ADD EwayBillGSTIN NVARCHAR(50) NULL;`,
            `IF COL_LENGTH('Settings', 'EwayBillClientID') IS NULL ALTER TABLE Settings ADD EwayBillClientID NVARCHAR(255) NULL;`,
            `IF COL_LENGTH('Settings', 'EwayBillClientSecret') IS NULL ALTER TABLE Settings ADD EwayBillClientSecret NVARCHAR(255) NULL;`,
            
            `IF COL_LENGTH('Sales', 'EwayBillNo') IS NULL ALTER TABLE Sales ADD EwayBillNo NVARCHAR(50) NULL;`,
            `IF COL_LENGTH('Sales', 'EwayBillDate') IS NULL ALTER TABLE Sales ADD EwayBillDate DATETIME NULL;`,
            `IF COL_LENGTH('Sales', 'EwayBillValidUpTo') IS NULL ALTER TABLE Sales ADD EwayBillValidUpTo DATETIME NULL;`,
            
            `IF COL_LENGTH('GoodsIssues', 'EwayBillNo') IS NULL ALTER TABLE GoodsIssues ADD EwayBillNo NVARCHAR(50) NULL;`,
            `IF COL_LENGTH('GoodsIssues', 'EwayBillDate') IS NULL ALTER TABLE GoodsIssues ADD EwayBillDate DATETIME NULL;`,
            `IF COL_LENGTH('GoodsIssues', 'EwayBillValidUpTo') IS NULL ALTER TABLE GoodsIssues ADD EwayBillValidUpTo DATETIME NULL;`
        ];

        for (const query of queries) {
            await sql.query(query);
            console.log("Query executed: " + query);
        }

        console.log("Migration successful!");
        process.exit(0);
    } catch (err) {
        console.error("Migration failed:", err);
        process.exit(1);
    }
}

setTimeout(migrate, 1500); // Wait for connection
