const sql = require("../db/dbConfig");
const auditService = require("../services/auditService");

// ================================
// GET ALL SERVICES
// ================================
exports.getAllServices = async (req, res) => {
  try {
    let page = parseInt(req.query.page) || 1;
    let limit = parseInt(req.query.limit) || 25;
    let offset = (page - 1) * limit;

    const totalResult = await sql.query`
      SELECT COUNT(*) AS Total 
      FROM Services 
      WHERE IsActive = 1
    `;

    const sortBy = req.query.sortBy || "id";
    const order = (req.query.order || "DESC").toUpperCase();

    const sortColumn = sortBy === "name" ? "ServiceName" : "Id";

    const query = `
      SELECT *
      FROM Services
      WHERE IsActive = 1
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
    console.log("GET SERVICES ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};


// ================================
// ADD SERVICE
// ================================
exports.addService = async (req, res) => {
  const { ServiceName, Charge, Description, Tax, userId } = req.body;

  if (!ServiceName || Charge === undefined || Charge === null || Charge === "")
    return res.status(400).json({ message: "Required fields missing" });

  try {
    const trimmedName = ServiceName.trim();
    const chargeVal = parseFloat(Charge);
    const taxVal = (Tax === "" || Tax === undefined || Tax === null) ? null : parseFloat(Tax);

    await sql.query`
      INSERT INTO Services (
        ServiceName, Charge, Description, Tax, InsertUserId, IsActive
      )
      VALUES (
        ${trimmedName}, ${chargeVal}, ${Description}, ${taxVal}, ${userId}, 1
      )
    `;

    await auditService.logAction(userId, 'CREATE_SERVICE', `Created Service: ${trimmedName}`, req.ip);
    res.status(201).json({ message: "Service added successfully" });
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
        return res.status(409).json({ message: "Service already exists" });
    }
    console.log("ADD SERVICE ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ================================
// UPDATE SERVICE
// ================================
exports.updateService = async (req, res) => {
  const { id } = req.params;
  const { ServiceName, Charge, Description, Tax, userId } = req.body;

  if (!ServiceName || Charge === undefined || Charge === null || Charge === "")
    return res.status(400).json({ message: "Required fields missing" });

  try {
    const trimmedName = ServiceName.trim();
    const chargeVal = parseFloat(Charge);
    const taxVal = (Tax === "" || Tax === undefined || Tax === null) ? null : parseFloat(Tax);

    const oldRes = await sql.query`SELECT ServiceName FROM Services WHERE id = ${id}`;
    const oldName = oldRes.recordset.length > 0 ? oldRes.recordset[0].ServiceName : "Unknown";

    await sql.query`
      UPDATE Services
      SET 
        ServiceName = ${trimmedName},
        Charge = ${chargeVal},
        Description = ${Description},
        Tax = ${taxVal},
        UpdateUserId = ${userId},
        UpdateDate = GETDATE()
      WHERE id = ${id}
    `;

    await auditService.logAction(userId, 'UPDATE_SERVICE', `Updated Service: ${oldName} -> ${trimmedName} (ID: ${id})`, req.ip);
    res.status(200).json({ message: "Service updated successfully" });
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
        return res.status(409).json({ message: "Service name already exists" });
    }
    console.log("UPDATE SERVICE ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ================================
// DELETE SERVICE (SOFT DELETE)
// ================================
exports.deleteService = async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    const result = await sql.query`
      UPDATE Services
      SET 
        IsActive = 0,
        DeleteUserId = ${userId},
        DeleteDate = GETDATE()
      WHERE id = ${id} AND IsActive = 1
    `;

    if (result.rowsAffected[0] === 0) {
      return res.status(200).json({ message: "Service already deleted" });
    }

    await auditService.logAction(userId, 'DELETE_SERVICE', `Deleted Service (ID: ${id})`, req.ip);
    res.status(200).json({ message: "Service deleted successfully" });
  } catch (error) {
    console.log("DELETE SERVICE ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ================================
// DROPDOWN (OPTIONAL)
// ================================
exports.getServicesDropdown = async (req, res) => {
  try {
    const result = await sql.query`
      SELECT id, ServiceName
      FROM Services
      WHERE IsActive = 1
      ORDER BY ServiceName ASC
    `;
    res.status(200).json(result.recordset);
  } catch (error) {
    console.log("SERVICE DROPDOWN ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ================================
// SEARCH SERVICES
// ================================
exports.searchServices = async (req, res) => {
  const { q } = req.query;

  try {
    const sortBy = req.query.sortBy || "id";
    const order = (req.query.order || "DESC").toUpperCase();

    const sortColumn = sortBy === "name" ? "ServiceName" : "Id";

    const query = `
      SELECT *
      FROM Services
      WHERE IsActive = 1 AND 
        (ServiceName LIKE @q
         OR Description LIKE @q
         OR Charge LIKE @q)
      ORDER BY ${sortColumn} ${order}
    `;

    const request = new sql.Request();
    request.input('q', sql.VarChar, `%${q}%`);
    const result = await request.query(query);

    res.status(200).json(result.recordset);
  } catch (error) {
    console.log("SEARCH SERVICES ERROR:", error);
    res.status(500).json({ message: "Search failed" });
  }
};


// GET INACTIVE SERVICES
exports.getInactiveServices = async (req, res) => {
  try {
    const result = await sql.query`
      SELECT *
      FROM Services
      WHERE IsActive = 0
      ORDER BY Id DESC
    `;

    res.status(200).json(result.recordset);
  } catch (error) {
    console.log("GET INACTIVE SERVICES ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};



// RESTORE SERVICE
exports.restoreService = async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    const result = await sql.query`
      UPDATE Services
      SET 
        IsActive = 1,
        DeleteUserId = NULL,
        DeleteDate = NULL,
        UpdateUserId = ${userId},
        UpdateDate = GETDATE()
      WHERE id = ${id} AND IsActive = 0
    `;

    if (result.rowsAffected[0] === 0) {
      return res.status(200).json({ message: "Service already restored or not found" });
    }

    await auditService.logAction(userId, 'RESTORE_SERVICE', `Restored Service (ID: ${id})`, req.ip);
    res.status(200).json({ message: "Service restored successfully" });
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
        return res.status(409).json({ message: "Cannot restore. An active service with this name already exists." });
    }
    console.log("RESTORE SERVICE ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
