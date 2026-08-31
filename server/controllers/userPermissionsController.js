const sql = require("../db/dbConfig");
const auditService = require("../services/auditService");

/**
 * GET permissions for a user
 * GET /api/users/:userId/permissions
 */
exports.getUserPermissions = async (req, res) => {
  const { userId } = req.params;

  try {
    const result = await sql.query`
      SELECT PermissionKey, Granted
      FROM UserPermissions
      WHERE UserId = ${userId} AND IsActive = 1
    `;

    // Map to a cleaner format if needed, or just return keys/granted status
    // The frontend typically just wants the keys that are 'granted' (true)
    // But since user permissions can be Explicitly Granted (true) or Explicitly Denied (false),
    // we should return both or the full object.
    
    // Logic:
    // If it's in this table, it's an override.
    // Frontend likely wants to know which are checked.
    
    const permissions = result.recordset.map(r => ({
      key: r.PermissionKey,
      granted: r.Granted
    }));

    res.status(200).json({ permissions });
  } catch (error) {
    console.error("GET USER PERMISSIONS ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};


/**
 * SET permissions for a user (Override)
 * POST /api/users/:userId/permissions
 * Body: { permissions: [{ key: 'users.create', granted: true }, ...] }
 */
exports.setUserPermissions = async (req, res) => {
  const { userId } = req.params;
  const { permissions, updateUserId } = req.body;

  if (!Array.isArray(permissions)) {
    return res.status(400).json({ message: "permissions must be an array" });
  }

  const transaction = new sql.Transaction();
  try {
    await transaction.begin();

    // 1️⃣ Delete old overrides for this user
    await transaction.request().query`
      DELETE FROM UserPermissions WHERE UserId = ${userId}
    `;

    if (permissions.length > 0) {
      // 2️⃣ Insert new overrides in bulk using sql.Table
      const table = new sql.Table("UserPermissions");
      table.create = false; // Already exists
      table.columns.add("UserId", sql.Int, { nullable: false });
      table.columns.add("PermissionKey", sql.NVarChar(100), { nullable: false });
      table.columns.add("Granted", sql.Bit, { nullable: false });
      table.columns.add("IsActive", sql.Bit, { nullable: true });

      for (const p of permissions) {
        table.rows.add(parseInt(userId), p.key, p.granted ? 1 : 0, 1);
      }

      await transaction.request().bulk(table);
    }

    await transaction.commit();
    await auditService.logAction(updateUserId || 1, 'UPDATE_USER_PERMISSIONS', `Updated permissions for User ${userId}`, req.ip);
    res.status(200).json({ message: "User permissions updated" });
  } catch (error) {
    if (transaction) await transaction.rollback();
    console.error("SET USER PERMISSIONS ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
