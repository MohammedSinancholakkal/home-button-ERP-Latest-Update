const sql = require("../db/dbConfig");
const auditService = require("../services/auditService");

/**
 * GET permissions for a role
 * GET /api/roles/:id/permissions
 */
exports.getRolePermissions = async (req, res) => {
  const { id } = req.params; // roleId

  try {
    const result = await sql.query`
      SELECT PermissionKey
      FROM RolePermissions
      WHERE RoleId = ${id} AND IsActive = 1
    `;

    res.status(200).json({
      permissionKeys: result.recordset.map(r => r.PermissionKey)
    });
  } catch (error) {
    console.error("GET ROLE PERMISSIONS ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};


/**
 * SET permissions for a role
 * POST /api/roles/:id/permissions
 */
exports.setRolePermissions = async (req, res) => {
  const { id } = req.params; // roleId
  const { permissionKeys, updateUserId } = req.body;

  if (!Array.isArray(permissionKeys)) {
    return res.status(400).json({ message: "permissionKeys must be an array" });
  }

  const transaction = new sql.Transaction();
  try {
    await transaction.begin();

    let filteredPermissions = permissionKeys;

    // 1️⃣ Delete old permissions (clean slate)
    await transaction.request().query`
      DELETE FROM RolePermissions WHERE RoleId = ${id}
    `;

    if (filteredPermissions.length > 0) {
      // 2️⃣ Insert new permissions in bulk
      const table = new sql.Table("RolePermissions");
      table.create = false;
      table.columns.add("RoleId", sql.Int, { nullable: false });
      table.columns.add("PermissionKey", sql.NVarChar(100), { nullable: false });
      table.columns.add("IsActive", sql.Bit, { nullable: true });

      for (const key of filteredPermissions) {
        table.rows.add(parseInt(id), key, 1);
      }

      await transaction.request().bulk(table);
    }

    await transaction.commit();
    await auditService.logAction(updateUserId || 1, 'UPDATE_ROLE_PERMISSIONS', `Updated permissions for Role ${id}`, req.ip);
    res.status(200).json({ message: "Role permissions updated" });
  } catch (error) {
    if (transaction) await transaction.rollback();
    console.error("SET ROLE PERMISSIONS ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
