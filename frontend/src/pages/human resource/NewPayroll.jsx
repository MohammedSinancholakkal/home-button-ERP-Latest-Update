import React, { useEffect, useRef, useState } from "react";
import {
  Save,
  Plus,
  Trash2,
  ArrowLeft,
  X,
  ChevronDown,
  Pencil,
  ArchiveRestore,
  FileText,
  Printer,
  Mail
} from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { showDeleteConfirm, showRestoreConfirm, showSuccessToast, showErrorToast, showLoadingToast, dismissToast } from "../../utils/notificationUtils";
import { getBanksApi, addPayrollApi, getPayrollByIdApi, updatePayrollApi, deletePayrollApi, restorePayrollApi, getNextPayrollNumberApi } from "../../services/allAPI"; // adjust import path if needed
import SearchableSelect from "../../components/SearchableSelect";
import { hasPermission } from "../../utils/permissionUtils";
import { PERMISSIONS } from "../../constants/permissions";
import { useTheme } from "../../context/ThemeContext";
import ContentCard from "../../components/ContentCard";
import InputField from "../../components/InputField";
import PageLayout from "../../layout/PageLayout";
import PayslipModal from "../../components/modals/PayslipModal";

const NewPayroll = () => {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const isEdit = !!id;
  const inactiveView = location.state?.isInactive;

  /* ===============================
     TOP SECTION STATE
  =============================== */
  const [number, setNumber] = useState("");

  // PAYMENT DATE default to current year-month and day 01 (e.g. 2025-12-01)
  const getDefaultPaymentDate = () => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    return `${yyyy}-${mm}-01`;
  };

  const [paymentDate, setPaymentDate] = useState(getDefaultPaymentDate());

  // cashBank is an object { id, name } or special string 'Cash'
  const [cashBank, setCashBank] = useState(null);

  const [banks, setBanks] = useState([]);
  const [banksLoading, setBanksLoading] = useState(false);

  const [description, setDescription] = useState("");
  const [sendEmail, setSendEmail] = useState(true);

  /* ===============================
     LINE ITEMS (EMPLOYEES)
     (Employees are added via /app/payroll/employee)
  =============================== */
  const [rows, setRows] = useState([]);

  /* ===============================
     PAYSLIP MODAL STATE
  =============================== */
  const [selectedEmployeePayslip, setSelectedEmployeePayslip] = useState(null);
  const [isPayslipModalOpen, setIsPayslipModalOpen] = useState(false);

  /* ===============================
     SUMMARY STATE (editable; currency disabled)
  =============================== */
  const [currency] = useState("PKR");
  const [sumBasic, setSumBasic] = useState(0.0);
  const [sumIncome, setSumIncome] = useState(0.0);
  const [sumDeduction, setSumDeduction] = useState(0.0);
  const [sumTakeHome, setSumTakeHome] = useState(0.0);
  const [totalPaymentAmount, setTotalPaymentAmount] = useState(0.0);
  const [loading, setLoading] = useState(false);

  /* ===============================
     COMPUTED TOTALS (from rows)
  =============================== */
  const computedTotalBasic = rows.reduce((s, r) => s + Number(r.basicSalary || 0), 0);
  const computedTotalIncome = rows.reduce((s, r) => s + Number(r.totalIncome || 0), 0);
  const computedTotalDeduction = rows.reduce((s, r) => s + Number(r.totalDeduction || 0), 0);
  const computedTotalTakeHome = rows.reduce((s, r) => s + Number(r.takeHome || 0), 0);

  // keep the editable summary in sync with rows (update when rows change)
  useEffect(() => {
    setSumBasic(Number(computedTotalBasic.toFixed(2)));
    setSumIncome(Number(computedTotalIncome.toFixed(2)));
    setSumDeduction(Number(computedTotalDeduction.toFixed(2)));
    setSumTakeHome(Number(computedTotalTakeHome.toFixed(2)));
    setTotalPaymentAmount(Number(computedTotalTakeHome.toFixed(2)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  /* ===============================
     INIT: generate number and load banks
  =============================== */
  useEffect(() => {
    const year = new Date().getFullYear();
    
    // 1. Initial banks fetch
    fetchBanks();

    // 2. If editing, fetch payroll data (ONLY if not restoring from local state)
    if (isEdit && !location.state?.payrollState) {
      fetchPayrollData();
    } else if (!isEdit && !location.state?.payrollState) {
      fetchNextPayrollNumber();
    }

    // 3. Restore state if coming back from PayrollEmployee (overrides fetched data if present)
    if (location.state?.payrollState) {
      const ps = location.state.payrollState;
      setNumber(ps.number || `PAYROLL/${year}`);
      setPaymentDate(ps.paymentDate || getDefaultPaymentDate());
      setCashBank(ps.cashBank || null);
      setDescription(ps.description || "");
      
      let initialRows = ps.rows || [];
      
      // If we also have an employeePayload, apply it immediately to the initialRows
      if (location.state?.employeePayload) {
        const payload = location.state.employeePayload;
        const editIdx = location.state.editIndex;
        
        if (editIdx !== undefined && editIdx !== null && editIdx >= 0 && editIdx < initialRows.length) {
          initialRows[editIdx] = payload;
        } else {
          // Check for existing by employeeId (backup)
          const existsIdx = initialRows.findIndex(r => r.employeeId === payload.employeeId);
          if (existsIdx >= 0) {
            initialRows[existsIdx] = payload;
          } else {
            initialRows.push(payload);
          }
        }
        // Clear it from navigation state after use to prevent double-processing
        navigate(location.pathname, { replace: true, state: { ...location.state, employeePayload: null, editIndex: null } });
      }
      
      setRows(initialRows);
    }
  }, [id, location.state?.employeePayload]); // Added employeePayload to triggers

  const fetchPayrollData = async () => {
    try {
      setLoading(true);
      const resp = await getPayrollByIdApi(id);
      if (resp.status === 200) {
        const { payroll, employees } = resp.data;
        setNumber(payroll.Number);
        setPaymentDate(payroll.PaymentDate ? new Date(payroll.PaymentDate).toISOString().split('T')[0] : getDefaultPaymentDate());
        setCashBank(payroll.CashBankId ? { id: payroll.CashBankId, name: payroll.BankName || payroll.bankName || "Bank" } : null);
        setDescription(payroll.Description || "");
        
        // Normalize employees for the table
        const normalizedRows = employees.map(emp => ({
          employeeId: emp.EmployeeId,
          employeeName: emp.FirstName + " " + emp.LastName,
          designation: emp.designationName || emp.Designation || "Staff",
          DateOfJoining: emp.DateOfJoining,
          dateOfJoining: emp.DateOfJoining,
          PFAccountNo: emp.PFAccountNo,
          pfAccountNo: emp.PFAccountNo,
          UAN: emp.UAN,
          uan: emp.UAN,
          bankId: emp.BankId, // Get from API
          bankAccount: emp.BankAccount,
          bankName: emp.BankName,
          basicSalary: emp.BasicSalary,
          fixedMonthlyBasic: emp.FixedMonthlyBasic || emp.BasicSalary, // Fallback to BasicSalary if null
          basicPay: emp.BasicPay,
          da: emp.DA,
          hra: emp.HRA,
          pfEmployee: emp.PFEmployee,
          pfEmployer: emp.PFEmployer,
          esiEmployee: emp.ESIEmployee,
          esiEmployer: emp.ESIEmployer,
          payrollYear: emp.PayrollYear,
          payrollMonth: emp.PayrollMonth,
          totalDaysInMonth: emp.TotalDaysInMonth,
          workedDays: emp.WorkedDays,
          totalIncome: emp.TotalIncome,
          totalDeduction: emp.TotalDeduction,
          takeHome: emp.TakeHomePay,
          salaryPaymentStatus: emp.SalaryPaymentStatus || "Pending",
          incomes: (emp.incomes || []).map(inc => ({
            type: { id: inc.IncomeId, name: inc.IncomeName || "Income" },
            note: inc.ShortNote,
            amount: inc.Amount
          })),
          deductions: (emp.deductions || []).map(ded => ({
            type: { id: ded.DeductionId, name: ded.DeductionName || "Deduction" },
            note: ded.ShortNote,
            amount: ded.Amount
          }))
        }));
        setRows(normalizedRows);
      }
    } catch (err) {
      console.error("Error fetching payroll data", err);
      showErrorToast("Failed to load payroll data");
    } finally {
      setLoading(false);
    }
  };

  const fetchBanks = async (page = 1, limit = 100) => {
    try {
      setBanksLoading(true);
      const resp = await getBanksApi(page, limit);
      const records = resp?.data?.records || [];
      const normalized = records.map(b => {
          const id = b.id !== undefined ? b.id : b.Id !== undefined ? b.Id : b.ID !== undefined ? b.ID : null;
          const name = b.name || b.BankName || b.bankName || "Unknown Bank";
          return { id, name };
      });
      setBanks(normalized);
    } catch (err) {
      console.error("Error loading banks", err);
      setBanks([]);
      showErrorToast("Failed to load banks");
    } finally {
      setBanksLoading(false);
    }
  };

  const fetchNextPayrollNumber = async () => {
    try {
      const resp = await getNextPayrollNumberApi();
      if (resp.status === 200) {
        setNumber(resp.data.nextNo);
      }
    } catch (err) {
      console.error("Error fetching next payroll number", err);
      // Fallback if API fails
      const year = new Date().getFullYear();
      setNumber(`PAYROLL/${year}`);
    }
  };

  // The employeePayload update is now handled within the main init/restore useEffect 
  // to avoid race conditions between setRows calls.

  const deleteRow = (index) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSavePayroll = async () => {
    if (loading) return;
    setLoading(true);

    if (!paymentDate) { setLoading(false); return showErrorToast("Payment date required") }
    if (!cashBank) { setLoading(false); return showErrorToast("Cash/Bank required") }
    if (rows.length === 0) { setLoading(false); return showErrorToast("Add at least one employee") }

    const descLen = description?.trim().length || 0;
    if (description && (descLen < 2 || descLen > 300)) { setLoading(false); return showErrorToast("Description must be between 2 and 300 characters") }

    // Validate Rows
    for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (r.bankName && (r.bankName.length < 2 || r.bankName.length > 20)) { setLoading(false); return showErrorToast(`Row ${i+1}: Bank Name must be 2-20 characters`) }
        if (r.bankAccount && !/^\d{10,18}$/.test(r.bankAccount)) { setLoading(false); return showErrorToast(`Row ${i+1}: Bank Account must be 10-18 numbers`) }
        
        // Incomes notes
        if(r.incomes) {
            for(const inc of r.incomes) {
                if(inc.note && (inc.note.length < 2 || inc.note.length > 50)) { setLoading(false); return showErrorToast(`Row ${i+1}: Short Note (Income) must be 2-50 characters`) }
            }
        }
        // Deductions notes
        if(r.deductions) {
            for(const ded of r.deductions) {
                 if(ded.note && (ded.note.length < 2 || ded.note.length > 50)) { setLoading(false); return showErrorToast(`Row ${i+1}: Short Note (Deduction) must be 2-50 characters`) }
            }
        }
    }

    try {
      const payload = {
        number,
        description,
        paymentDate,
        cashBankId: (cashBank?.id || cashBank?.id === 0) ? cashBank.id : (cashBank?.Id || cashBank?.Id === 0) ? cashBank.Id : null,
        totalBasicSalary: Number(sumBasic),
        totalIncome: Number(sumIncome),
        totalDeduction: Number(sumDeduction),
        totalTakeHomePay: Number(sumTakeHome),
        totalPaymentAmount: Number(totalPaymentAmount),
        currencyName: currency,
        employees: rows.map((r) => ({
          employeeId: r.employeeId ?? null,
          employeeName: r.employeeName,
          bankId: r.bankId, // Add BankId
          bankAccount: r.bankAccount,
          bankName: r.bankName,
          basicSalary: Number(r.basicSalary),
          fixedMonthlyBasic: Number(r.fixedMonthlyBasic || r.basicSalary || 0),
          basicPay: Number(r.basicPay || 0),
          da: Number(r.da || 0),
          hra: Number(r.hra || 0),
          pfEmployee: Number(r.pfEmployee || 0),
          pfEmployer: Number(r.pfEmployer || 0),
          esiEmployee: Number(r.esiEmployee || 0),
          esiEmployer: Number(r.esiEmployer || 0),
          payrollYear: r.payrollYear,
          payrollMonth: r.payrollMonth,
          totalDaysInMonth: Number(r.totalDaysInMonth || 0),
          workedDays: Number(r.workedDays || 0),
          salaryPaymentStatus: r.salaryPaymentStatus || 'Pending',
          totalIncome: Number(r.totalIncome),
          totalDeduction: Number(r.totalDeduction),
          takeHomePay: Number(r.takeHome),
          incomes: (r.incomes || []).map(inc => ({
            incomeId: inc.type?.id || null,
            shortNote: inc.note || "",
            amount: Number(inc.amount)
          })),
          deductions: (r.deductions || []).map(ded => ({
            deductionId: ded.type?.id || null,
            shortNote: ded.note || "",
            amount: Number(ded.amount)
          }))
        })),
        userId: 1,
        sendEmail: Boolean(sendEmail)
      };

      const resp = isEdit 
        ? await updatePayrollApi(id, payload)
        : await addPayrollApi(payload);
      
      if (resp.status === 200 || resp.status === 201) {
        showSuccessToast(isEdit ? "Payroll updated successfully!" : "Payroll saved successfully!");
        navigate("/app/hr/payroll");
      } else {
        const msg = resp.data?.message || `Failed to ${isEdit ? 'update' : 'save'} payroll`;
        showErrorToast(msg);
      }
    } catch (err) {
      console.error("Error saving payroll", err);
      const errMsg = err.response?.data?.message || err.data?.message || err.message || "Error saving payroll. Please try again.";
      showErrorToast(errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePayroll = async () => {
    if (loading) return;
    setLoading(true);

    if (!id) {
      setLoading(false);
      showErrorToast("Payroll not found");
      return;
    }
  
    const result = await showDeleteConfirm("this payroll record");
    if (!result.isConfirmed) { setLoading(false); return; }
  
    try {
      const toastId = showLoadingToast("Deleting payroll...");
      await deletePayrollApi(id, { userId: 1 });
      dismissToast(toastId);
      showSuccessToast("Payroll deleted successfully");
      navigate("/app/hr/payroll");
    } catch (error) {
      console.error("Delete payroll failed:", error);
      showErrorToast("Failed to delete payroll");
    } finally {
      setLoading(false);
    }
  };

  const handleRestorePayroll = async () => {
    if (loading) return;
    setLoading(true);

    const result = await showRestoreConfirm("payroll");
    if (!result.isConfirmed) { setLoading(false); return; }

    const toastId = showLoadingToast("Restoring payroll...");

    try {
      const res = await restorePayrollApi(id, { userId: currentUserId });
      dismissToast(toastId);
      if (res?.status === 200 || res?.status === 201) {
        showSuccessToast("Payroll restored successfully.");
        navigate("/app/hr/payrolls");
      } else if (res?.status === 409) {
        showErrorToast(res.data?.message || "Restore failed: Duplicate active payroll exists.");
      } else {
        showErrorToast("Failed to restore payroll");
      }
    } catch (err) {
      dismissToast(toastId);
      console.error("restore error", err);
      if (err.response && err.response.status === 409) {
          showErrorToast(err.response.data?.message || "Restore failed: Duplicate active payroll exists.");
      } else {
          showErrorToast("Failed to restore payroll");
      }
    } finally {
      setLoading(false);
    }
  };




 
  return (
    <PageLayout>
 <div className={`p-6 ${theme === 'emerald' ? 'bg-emerald-50 text-gray-800' : theme === 'purple' ? 'bg-gradient-to-br from-gray-50 to-gray-200 text-gray-900' : 'bg-gradient-to-b from-gray-900 to-gray-700 text-white'}`}>
        <ContentCard>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-2 gap-4">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate("/app/hr/payroll")} className={`${theme === 'emerald' ? 'hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50  hover:bg-purple-100 text-purple-800' : 'hover:bg-gray-700'} p-2 rounded-full`}>
              <ArrowLeft size={24} />
            </button>
            <h2 className={`text-xl font-bold ${theme === 'purple' ? 'text-purple-800' : theme === 'emerald' ? 'text-emerald-800' : 'text-white'}`}>
              {isEdit ? "Edit Payroll" : "New Payroll"}
            </h2>
          </div>
        <div className="flex items-center gap-3">
          {!isEdit && (
            <label className={`hidden sm:flex items-center gap-2 cursor-pointer select-none text-xs font-semibold px-3 py-2 rounded-lg border transition-colors ${
              theme === 'emerald'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : theme === 'purple'
                ? 'bg-purple-50 border-purple-200 text-purple-900'
                : 'bg-gray-800 border-gray-700 text-gray-200'
            }`}>
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
                className="w-4 h-4 rounded cursor-pointer accent-indigo-600"
              />
              <Mail size={14} className="opacity-75" />
              <span>Email Payslips to Employees</span>
            </label>
          )}

          {(isEdit ? hasPermission(PERMISSIONS.HR.PAYROLL.EDIT) : hasPermission(PERMISSIONS.HR.PAYROLL.CREATE)) && !location.state?.isInactive && (
          <button
            onClick={handleSavePayroll}
            disabled={loading}
            className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-colors shadow-lg font-medium disabled:opacity-60 disabled:cursor-not-allowed ${
                  theme === 'emerald'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : theme === 'purple'
                  ? ' bg-[#6448AE] hover:bg-[#6E55B6]  text-white shadow-md'
                  : 'bg-gray-800 border border-gray-600 text-blue-300'
              }`}
          >
            <Save size={16} /> {isEdit ? "Update" : "Save"}
          </button>
          )}

          {isEdit && location.state?.isInactive && hasPermission(PERMISSIONS.HR.PAYROLL.DELETE) && (
            <button
               type="button"
               onClick={handleRestorePayroll} 
               disabled={loading}
              className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-colors shadow-lg font-medium disabled:opacity-60 disabled:cursor-not-allowed ${
                  theme === 'emerald'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : theme === 'purple'
                  ? ' bg-[#6448AE] hover:bg-[#6E55B6]  text-white shadow-md'
                  : 'bg-gray-800 border border-gray-600 text-blue-300'
                }`}
            >
               <ArchiveRestore size={16} /> Restore
            </button>
          )}


          {isEdit && !location.state?.isInactive && hasPermission(PERMISSIONS.HR.PAYROLL.DELETE) && (
            <button
              type="button"
              onClick={handleDeletePayroll}
              disabled={loading}
              className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-colors shadow-lg font-medium disabled:opacity-60 disabled:cursor-not-allowed ${theme === 'emerald' || theme === 'purple' ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-red-600 text-white hover:bg-red-500'}`}
            >
              <Trash2 size={16} /> Delete
            </button>
          )}
        </div>

          </div>
        <hr className="mb-4 border-gray-300" />

        {/* TOP SECTION: 2-COLUMN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-4 mb-8">
           {/* LEFT COLUMN */}
           <div className="space-y-4">
               {/* Number */}
               <div className="flex gap-2 w-full">
                  <div className="flex-grow min-w-0">
                    <InputField
                        label="Number"
                        value={number}
                        disabled
                    />
                  </div>
                  <div className="flex-shrink-0 w-[38px]"></div>
               </div>

               {/* Cash / Bank */}
               <SearchableSelect
                   label={<>Cash / Bank <span className="text-dark">*</span></>}
                   options={banks}
                   value={cashBank?.id}
                   onChange={(val) => {
                        const b = banks.find(x => x.id === val);
                        if (b) setCashBank(b);
                   }}
                   placeholder="Select Bank..."
                   disabled={inactiveView}
                   showSpacer
               />
           </div>

           {/* RIGHT COLUMN */}
           <div className="space-y-4">
              {/* Description */}
              <div className="flex gap-2 w-full">
                <div className="flex-grow min-w-0">
                  <InputField
                      label="Description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      disabled={inactiveView}
                  />
                </div>
                <div className="flex-shrink-0 w-[38px]"></div>
              </div>

              {/* Payment Date */}
              <div className="flex gap-2 w-full">
                <div className="flex-grow min-w-0">
                  <InputField
                      type="date"
                      label={<>Payment Date <span className="text-dark">*</span></>}
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      disabled={inactiveView}
                  />
                </div>
                <div className="flex-shrink-0 w-[38px]"></div>
              </div>
           </div>
        </div>

        <div className="mb-8 overflow-x-auto">
          <div className="flex items-center gap-2 mb-2 font-medium">
            <label className={`text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-800' : theme === 'purple' ? 'text-purple-800' : 'text-gray-300'}`}>Employee List</label>
            {!inactiveView && (isEdit ? hasPermission(PERMISSIONS.HR.PAYROLL.EDIT) : hasPermission(PERMISSIONS.HR.PAYROLL.CREATE)) && (
            <button
              onClick={() => navigate("/app/hr/employee", {
                state: {
                  payrollState: { number, paymentDate, cashBank, description, rows },
                  payrollId: id
                }
              })}
              className={`flex items-center gap-2 px-4 py-2 border rounded ${theme === 'emerald' || theme === 'purple' ?  ' bg-[#6448AE] hover:bg-[#6E55B6] text-white' : 'bg-gray-800 border-gray-600 text-blue-300 hover:bg-gray-700'}`}
            >
              <Plus size={16} /> Add
            </button>
            )}
          </div>

          <div className={`border rounded overflow-hidden min-w-[900px] ${theme === 'emerald' || theme === 'purple' ? 'bg-white border-gray-200' : 'bg-gray-800 border-gray-700'}`}>
            <table className="w-full text-sm">
              <thead className={`${theme === 'emerald' ? 'bg-emerald-50 text-emerald-700' : theme === 'purple' ? 'bg-purple-50 text-purple-800' : 'bg-gray-900 text-white'}`}>
                <tr>
                  <th className="p-3">Employee</th>
                  <th className="p-3">Bank Account</th>
                  <th className="p-3">Bank Name</th>
                  <th className="p-3">Basic Salary</th>
                  <th className="p-3">Income</th>
                  <th className="p-3">Deduction</th>
                  <th className="p-3">Net Salary</th>
                  <th className="p-3">Status</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody className={`divide-y text-center ${theme === 'emerald' || theme === 'purple' ? 'divide-gray-200' : 'divide-gray-700'}`}>
                {rows.map((r, i) => (
                  <tr key={i} className={`transition-colors font-medium ${theme === 'emerald' ? 'hover:bg-emerald-50 text-emerald-900' : theme === 'purple' ? 'hover:bg-purple-50 text-black' : 'hover:bg-gray-750 text-gray-300'}`}>
                    <td className="p-3">{r.employeeName}</td>
                    <td className="p-3">{r.bankAccount}</td>
                    <td className="p-3">{r.bankName}</td>
                    <td className="p-3">{Number(r.basicSalary).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="p-3">{Number(r.totalIncome).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="p-3">{Number(r.totalDeduction).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className={`p-3 font-semibold ${theme === 'emerald' ? 'text-emerald-800' : theme === 'purple' ? 'text-black' : 'text-white'}`}>{Number(r.takeHome).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="p-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                        r.salaryPaymentStatus === 'Paid' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {r.salaryPaymentStatus || 'Pending'}
                      </span>
                    </td>
                    <td className="p-3 flex items-center justify-center gap-2">
                       <button
                         type="button"
                         onClick={() => {
                           setSelectedEmployeePayslip(r);
                           setIsPayslipModalOpen(true);
                         }}
                         title="View / Print Payslip PDF"
                         className="text-indigo-500 hover:text-indigo-400 p-1 rounded transition-colors"
                       >
                         <FileText size={16} />
                       </button>
                       {!inactiveView && (isEdit ? hasPermission(PERMISSIONS.HR.PAYROLL.EDIT) : hasPermission(PERMISSIONS.HR.PAYROLL.CREATE)) && (
                       <>
                      <button 
                        onClick={() => navigate("/app/hr/employee", {
                          state: {
                            payrollState: { number, paymentDate, cashBank, description, rows },
                            editEmployee: r,
                            editIndex: i,
                            payrollId: id // Pass current ID
                          }
                        })}
                        className="text-blue-400 hover:text-blue-300"
                        title="Edit Employee Payroll"
                      >
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => deleteRow(i)} className="text-red-400 hover:text-red-300" title="Delete Row"><Trash2 size={16} /></button>
                       </>
                       )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <div className={`p-8 text-center ${theme === 'emerald' || theme === 'purple' ? 'text-gray-500' : 'text-gray-500'}`}>No employees added</div>}
          </div>
        </div>

        {/* BOTTOM SECTION (SUMMARY): 2-COLUMN GRID */}
        <div className={`mt-10 border rounded-lg p-6 ${theme === 'emerald' || theme === 'purple' ? 'bg-white border-gray-200 shadow-sm' : 'bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 border-gray-700'}`}>
          <h3 className={`text-lg font-medium mb-6 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-800' : 'text-gray-200'}`}>Summary</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             {/* LEFT COLUMN - Totals */}
             <div className="space-y-4">
                 <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <label className={`w-40 text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-medium' : theme === 'purple' ? 'text-purple-800 font-medium' : 'text-gray-300'}`}>Currency</label>
                     <div className="flex-1 font-medium">
                        <input value={currency} disabled className={`w-full border rounded px-3 py-2 cursor-not-allowed transition-colors ${theme === 'emerald' ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900/60' : theme === 'purple' ? 'bg-purple-50/50 border-purple-200 text-purple-900/60' : 'bg-gray-800 border-gray-700 text-gray-500'}`} />
                    </div>
                 </div>
                 
                 <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <label className={`w-40 text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-medium' : theme === 'purple' ? 'text-purple-800 font-medium' : 'text-gray-300'}`}>Total Basic Salary</label>
                     <div className="flex-1 font-medium">
                        <input value={Number(sumBasic).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} disabled className={`w-full border rounded px-3 py-2 text-right transition-colors ${theme === 'emerald' ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900' : theme === 'purple' ? 'bg-purple-50/50 border-purple-200 text-purple-900' : 'bg-gray-800 border-gray-700 text-white'}`} />
                    </div>
                 </div>

                 <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                     <label className={`w-40 text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-medium' : theme === 'purple' ? 'text-purple-800 font-medium' : 'text-gray-300'}`}>Total Income</label>
                      <div className="flex-1 font-medium">
                        <input value={Number(sumIncome).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} disabled className={`w-full border rounded px-3 py-2 text-right transition-colors ${theme === 'emerald' ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900' : theme === 'purple' ? 'bg-purple-50/50 border-purple-200 text-purple-900' : 'bg-gray-800 border-gray-700 text-white'}`} />
                     </div>
                 </div>

                 <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                     <label className={`w-40 text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-medium' : theme === 'purple' ? 'text-purple-800 font-medium' : 'text-gray-300'}`}>Total Deduction</label>
                      <div className="flex-1 font-medium">
                        <input value={Number(sumDeduction).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} disabled className={`w-full border rounded px-3 py-2 text-right transition-colors ${theme === 'emerald' ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900' : theme === 'purple' ? 'bg-purple-50/50 border-purple-200 text-purple-900' : 'bg-gray-800 border-gray-700 text-white'}`} />
                      </div>
                 </div>

                  {/* Batch CTC Tracking */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <label className={`w-40 text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-medium' : theme === 'purple' ? 'text-purple-800 font-medium' : 'text-gray-300'}`}>Total Man Power Expense</label>
                       <div className="flex-1 font-medium">
                         <input 
                            value={Number(rows.reduce((s, r) => s + (Number(r.basicSalary) + Number(r.totalIncome || 0)), 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 
                            disabled 
                            className={`w-full border rounded px-3 py-2 text-right transition-colors ${theme === 'emerald' ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900 font-bold' : theme === 'purple' ? 'bg-purple-50/50 border-purple-200 text-purple-900 font-bold' : 'bg-gray-800 border-gray-700 text-white font-bold'}`} 
                         />
                       </div>
                  </div>
             </div>

             {/* RIGHT COLUMN - Totals */}
             <div className="space-y-4">
                 <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                     <label className={`w-40 text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-medium' : theme === 'purple' ? 'text-purple-800 font-medium' : 'text-gray-300'}`}>Total Net Salary</label>
                      <div className="flex-1 font-medium">
                        <input value={Number(sumTakeHome).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} disabled className={`w-full border rounded px-3 py-2 text-right transition-colors ${theme === 'emerald' ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900' : theme === 'purple' ? 'bg-purple-50/50 border-purple-200 text-purple-900' : 'bg-gray-800 border-gray-700 text-white'}`} />
                      </div>
                 </div>

                 <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                     <label className={`w-40 text-sm transition-colors ${theme === 'emerald' || theme === 'purple' ? 'text-purple-800 font-bold' : 'text-white'}`}>
                         Total Payment Amount 
                     </label>
                      <div className="flex-1 font-medium">
                        <input value={Number(totalPaymentAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} readOnly className={`w-full border rounded px-3 py-2 text-right font-bold text-lg transition-colors ${theme === 'emerald' ? 'bg-white text-emerald-800 border-emerald-300' : theme === 'purple' ? 'bg-white text-purple-800 border-purple-300' : 'bg-gray-900 border-gray-600 text-white'}`} />
                      </div>
                 </div>
             </div>
          </div>
        </div>

      </ContentCard>
      </div>

      {/* PAYSLIP GENERATION MODAL */}
      <PayslipModal
        isOpen={isPayslipModalOpen}
        onClose={() => {
          setIsPayslipModalOpen(false);
          setSelectedEmployeePayslip(null);
        }}
        employeeData={selectedEmployeePayslip}
      />
    </PageLayout>
  );
};

export default NewPayroll;
