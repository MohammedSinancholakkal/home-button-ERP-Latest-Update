const express = require("express");
const router = express.Router();
const payrollController = require("../controllers/hrController/payrollController");
const payrollPeriodController = require("../controllers/hrController/payrollPeriodController");
const checkPermission = require("../middleware/checkPermission");
const PERMISSIONS = require("../constants/permissions");

// Periods
router.get("/periods/all", checkPermission(PERMISSIONS.HR.PAYROLL.VIEW), payrollPeriodController.getPayrollMonths);

// Add
router.post("/add", checkPermission(PERMISSIONS.HR.PAYROLL.CREATE), payrollController.addPayroll);

// Get Next Number
router.get("/next-number", checkPermission(PERMISSIONS.HR.PAYROLL.CREATE), payrollController.getNextPayrollNumber);

// Update
router.put("/update/:id", checkPermission(PERMISSIONS.HR.PAYROLL.EDIT), payrollController.updatePayroll);

// List (paginated)
router.get("/", checkPermission(PERMISSIONS.HR.PAYROLL.VIEW), payrollController.getAllPayrolls);

// Inactive
router.get("/inactive", checkPermission(PERMISSIONS.HR.PAYROLL.VIEW), payrollController.getInactivePayrolls);

// Auto Payroll Generation & Settings
router.post("/auto-generate", checkPermission(PERMISSIONS.HR.PAYROLL.CREATE), payrollController.autoGeneratePayroll);
router.get("/auto-settings", checkPermission(PERMISSIONS.HR.PAYROLL.VIEW), payrollController.getAutoPayrollSettings);
router.put("/auto-settings", checkPermission(PERMISSIONS.HR.PAYROLL.EDIT), payrollController.updateAutoPayrollSettings);
router.post("/reset-all", checkPermission(PERMISSIONS.HR.PAYROLL.DELETE), payrollController.resetAllPayrolls);

// Delete (soft)
router.delete("/delete/:id", checkPermission(PERMISSIONS.HR.PAYROLL.DELETE), payrollController.deletePayroll);

// Attendance Count for Period (Must be above /:id)
router.get("/employee-attendance-count", checkPermission(PERMISSIONS.HR.PAYROLL.VIEW), payrollController.getEmployeeAttendanceCount);

// Check Employee Duplicate Payroll for Month & Year (Must be above /:id)
router.get("/check-employee-duplicate", checkPermission(PERMISSIONS.HR.PAYROLL.VIEW), payrollController.checkEmployeePayrollDuplicate);

// Email Queue Retry (Must be above /:id)
router.post("/email-queue/retry/:queueId", checkPermission(PERMISSIONS.HR.PAYROLL.CREATE), payrollController.retryPayrollEmail);

// Get by id (full details)
router.get("/:id", checkPermission(PERMISSIONS.HR.PAYROLL.VIEW), payrollController.getPayrollById);

// Restore
router.put("/restore/:id", checkPermission(PERMISSIONS.HR.PAYROLL.DELETE), payrollController.restorePayroll);

// Email Queue & Delivery
router.get("/:id/email-status", checkPermission(PERMISSIONS.HR.PAYROLL.VIEW), payrollController.getPayrollEmailStatus);
router.post("/:id/send-emails", checkPermission(PERMISSIONS.HR.PAYROLL.CREATE), payrollController.sendPayrollEmails);

module.exports = router;
