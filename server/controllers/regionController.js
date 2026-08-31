const sql = require("../db/dbConfig");
const auditService = require("../services/auditService");

// ================================
// GET ALL REGIONS
// ================================
exports.getAllRegions = async (req, res) => {
  try {
    let page = parseInt(req.query.page) || 1;
    let limit = parseInt(req.query.limit) || 25;
    let offset = (page - 1) * limit;

    const totalResult = await sql.query`
      SELECT COUNT(*) AS Total 
      FROM Regions 
      WHERE isActive = 1
    `;

    const sortBy = req.query.sortBy || "id";
    const order = (req.query.order || "DESC").toUpperCase();

    const sortColumn = sortBy === "name" ? "regionName" : "regionId";

    const query = `
      SELECT 
        regionId, 
        regionName, 
        isActive,
        insertUserId,
        insertDate,
        updateUserId,
        updateDate
      FROM Regions
      WHERE isActive = 1
      ORDER BY ${sortColumn} ${order}
      OFFSET ${offset} ROWS
      FETCH NEXT ${limit} ROWS ONLY
    `;

    const result = await sql.query(query);

    res.status(200).json({
      total: totalResult.recordset[0].Total,
      records: result.recordset,
    });

  } catch (error) {
    console.log("GET REGIONS ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ================================
// ADD NEW REGION
// ================================
exports.addRegion = async (req, res) => {
  const { regionName, userId } = req.body;

  if (!regionName)
    return res.status(400).json({ message: "Region name is required" });

  try {
    const trimmedName = regionName.trim();
    const result = await sql.query`
      INSERT INTO Regions (regionName, insertUserId, isActive)
      VALUES (${trimmedName}, ${userId}, 1);
      SELECT SCOPE_IDENTITY() AS regionId;
    `;

    const newId = result.recordset[0].regionId;
    await auditService.logAction(userId, 'CREATE_REGION', `Created Region: ${trimmedName} (ID: ${newId})`, req.ip);
    res.status(201).json({ 
        message: "Region added successfully",
        record: { id: newId, name: trimmedName }
    });
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
        return res.status(409).json({ message: "Region already exists" });
    }
    console.log("ADD REGION ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ================================
// UPDATE REGION
// ================================
exports.updateRegion = async (req, res) => {
  const { id } = req.params;
  const { regionName, userId } = req.body;

  if (!regionName)
    return res.status(400).json({ message: "Region name is required" });

  try {
    const oldRes = await sql.query`SELECT regionName FROM Regions WHERE regionId = ${id}`;
    const oldName = oldRes.recordset.length > 0 ? oldRes.recordset[0].regionName : "Unknown";

    await sql.query`
      UPDATE Regions
      SET 
        regionName = ${regionName.trim()},
        updateUserId = ${userId},
        updateDate = GETDATE()
      WHERE regionId = ${id}
    `;

    await auditService.logAction(userId, 'UPDATE_REGION', `Updated Region: ${oldName} -> ${regionName} (ID: ${id})`, req.ip);
    res.status(200).json({ message: "Region updated successfully" });
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
        return res.status(409).json({ message: "Region with this name already exists" });
    }
    console.log("UPDATE REGION ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ================================
// DELETE REGION (SOFT DELETE)
// ================================
exports.deleteRegion = async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    const result = await sql.query`
      UPDATE Regions
      SET 
        isActive = 0,
        updateUserId = ${userId},
        updateDate = GETDATE()
      WHERE regionId = ${id} AND isActive = 1
    `;

    if (result.rowsAffected[0] === 0) {
      return res.status(200).json({ message: "Region already deleted" });
    }

    await auditService.logAction(userId, 'DELETE_REGION', `Deleted Region (ID: ${id})`, req.ip);
    res.status(200).json({ message: "Region deleted successfully" });
  } catch (error) {
    console.log("DELETE REGION ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ================================
// GET REGIONS FOR DROPDOWN
// ================================
exports.getAllRegionsDropdown = async (req, res) => {
  try {
    const result = await sql.query`
      SELECT regionId, regionName
      FROM Regions
      WHERE isActive = 1
      ORDER BY regionName ASC
    `;

    res.status(200).json(result.recordset);
  } catch (error) {
    console.log("REGION DROPDOWN ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};


// =============================================================
// SEARCH REGIONS
// =============================================================
exports.searchRegions = async (req, res) => {
    const { q } = req.query;
  
    try {
      const sortBy = req.query.sortBy || "id";
      const order = (req.query.order || "DESC").toUpperCase();

      const sortColumn = sortBy === "name" ? "regionName" : "regionId";

      const request = new sql.Request();
      request.input('q', sql.VarChar, q);

      const query = `
        SELECT 
          regionId,
          regionName,
          insertDate,
          insertUserId,
          updateDate,
          updateUserId,
          isActive
        FROM Regions
        WHERE 
          isActive = 1 AND
          regionName LIKE '%' + @q + '%'
        ORDER BY ${sortColumn} ${order}
      `;
  
      const result = await request.query(query);
  
      res.status(200).json(result.recordset);
    } catch (error) {
      console.log("SEARCH REGIONS ERROR:", error);
      res.status(500).json({ message: "Error searching regions" });
    }
  };
  


  // ================================
// GET INACTIVE REGIONS
// ================================
exports.getInactiveRegions = async (req, res) => {
  try {
    const result = await sql.query`
      SELECT 
        regionId,
        regionName,
        isActive,
        deleteDate,
        updateUserId
      FROM Regions
      WHERE isActive = 0
      ORDER BY deleteDate DESC
    `;

    res.status(200).json({
      records: result.recordset,
    });
  } catch (error) {
    console.log("GET INACTIVE REGIONS ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};



// ================================
// RESTORE REGION
// ================================
exports.restoreRegion = async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    const result = await sql.query`
      UPDATE Regions
      SET 
        isActive = 1,
        updateUserId = ${userId},
        updateDate = GETDATE()
      WHERE regionId = ${id} AND isActive = 0
    `;

    if (result.rowsAffected[0] === 0) {
      return res.status(200).json({ message: "Region already restored or not found" });
    }

    const item = await sql.query`SELECT regionName FROM Regions WHERE regionId = ${id}`;
    const regionName = item.recordset.length > 0 ? item.recordset[0].regionName : "Unknown";

    await auditService.logAction(userId, 'RESTORE_REGION', `Restored Region: ${regionName} (ID: ${id})`, req.ip);
    res.status(200).json({ message: "Region restored successfully" });
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
        return res.status(409).json({ message: "Cannot restore. An active region with this name already exists." });
    }
    console.log("RESTORE REGION ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
