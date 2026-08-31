// src/pages/payroll/PayrollEmployee.jsx
import React, { useState, useEffect, useRef } from "react";
import ReactDOM from "react-dom";
import { ArrowLeft, Plus, Save, Trash2, Pencil, X, FileText, AlertTriangle } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import PageLayout from "../../layout/PageLayout";
import toast from "react-hot-toast";
import { getEmployeesApi, getEmployeeByIdApi, getBanksApi, getIncomesApi, getDeductionsApi, getPayrollPeriodsApi, getEmployeeAttendanceCountApi, checkEmployeePayrollDuplicateApi } from "../../services/allAPI";
import { useTheme } from "../../context/ThemeContext";
import SearchableSelect from "../../components/SearchableSelect";
import ContentCard from "../../components/ContentCard";
import InputField from "../../components/InputField";
import AddModal from "../../components/modals/AddModal";
import { hasPermission } from "../../utils/permissionUtils";
import { PERMISSIONS } from "../../constants/permissions";
import PayslipModal from "../../components/modals/PayslipModal";

const PayrollEmployee = () => {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  // Access Check
  const canCreate = hasPermission(PERMISSIONS.HR.PAYROLL.CREATE);
  const canEdit = hasPermission(PERMISSIONS.HR.PAYROLL.EDIT);
  const isEditing = location.state?.editEmployee;

  if (isEditing ? !canEdit : !canCreate) {
      return (
        <div className="flex items-center justify-center h-full text-white">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-2">Access Denied</h2>
            <p className="text-gray-400">You do not have permission to {isEditing ? "edit" : "create"} payroll.</p>
          </div>
        </div>
      );
  }

  /* =========================
     EMPLOYEE INFO
  ========================= */
const [employee, setEmployee] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [bankAccount, setBankAccount] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankId, setBankId] = useState(null);
  const [banks, setBanks] = useState([]);
  
  console.log("🔄 Render - bankName state:", bankName);


  /* =========================
     PAYROLL COMPONENTS
  ========================= */
  const [basicSalary, setBasicSalary] = useState("");
  const [basicPay, setBasicPay] = useState("");
  const [da, setDa] = useState("");
  const [hra, setHra] = useState("");
  const [pfEmployee, setPfEmployee] = useState("");
  const [pfEmployer, setPfEmployer] = useState("");
  const [esiEmployee, setEsiEmployee] = useState("");
  const [esiEmployer, setEsiEmployer] = useState("");

  const [incomes, setIncomes] = useState([]);
  const [deductions, setDeductions] = useState([]);
  
  const [payrollPeriods, setPayrollPeriods] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [workedDays, setWorkedDays] = useState("");
  const [totalDays, setTotalDays] = useState("");
  const [salaryPaymentStatus, setSalaryPaymentStatus] = useState("Pending");
  const [earnedSalary, setEarnedSalary] = useState("");
  const [loading, setLoading] = useState(false);

  /* modal states */
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [showDeductionModal, setShowDeductionModal] = useState(false);
  const [showPayslipModal, setShowPayslipModal] = useState(false);

  const [editingIncomeId, setEditingIncomeId] = useState(null);
  const [editingDeductionId, setEditingDeductionId] = useState(null);

  const [incomeForm, setIncomeForm] = useState({
    type: null, // {id, name}
    amount: "",
    note: ""
  });

  const [deductionForm, setDeductionForm] = useState({
    type: null, // {id, name}
    amount: "",
    note: ""
  });

  /* sample type lists (replace with real lookups if you have them) */
  const [incomeTypes, setIncomeTypes] = useState([]);
  const [deductionTypes, setDeductionTypes] = useState([]);

  /* =========================
     FETCH DATA
  ========================= */
  const fetchEmployees = async () => {
    try {
      setEmployeesLoading(true);
      const resp = await getEmployeesApi(1, 5000); // load all for search
      const records = resp?.data?.records || [];
      const normalized = records.map(e => ({ id: e.Id, name: `${e.FirstName} ${e.LastName}`, ...e }));
      setEmployees(normalized);
    } catch (err) {
      console.error("Error loading employees", err);
      toast.error("Failed to load employees");
    } finally {
      setEmployeesLoading(false);
    }
  };

  const fetchBanks = async () => {
    try {
      const resp = await getBanksApi(1, 5000);
      const records = resp?.data?.records || [];
      const normalized = records.map(b => {
          const id = b.id !== undefined ? b.id : b.Id !== undefined ? b.Id : b.ID !== undefined ? b.ID : null;
          const name = b.name || b.BankName || b.bankName || "Unknown Bank";
          return { id, name };
      });
      setBanks(normalized);
    } catch (err) {
      console.error("Error loading banks", err);
    }
  };

  const fetchTypes = async () => {
    try {
      const [incResp, dedResp] = await Promise.all([
        getIncomesApi(1, 5000), 
        getDeductionsApi(1, 5000)
      ]);
      
      const incomeRecords = incResp.data?.records || [];
      const deductionRecords = dedResp.data?.records || [];

      setIncomeTypes(incomeRecords.map(x => ({ id: x.Id, name: x.IncomeName || x.name })));
      setDeductionTypes(deductionRecords.map(x => ({ id: x.Id, name: x.Name || x.DeductionName || x.name })));
    } catch (err) {
      console.error("Error fetching types:", err);
    }
  };

  const fetchPeriods = async () => {
    try {
      const resp = await getPayrollPeriodsApi();
      const periods = resp?.data || [];
      const normalized = periods.map(p => ({ 
          id: p.Id, 
          name: `${p.MonthName} ${p.Year}`,
          totalDays: p.TotalDays,
          year: p.Year,
          month: p.MonthName
      }));
      setPayrollPeriods(normalized);
    } catch (err) {
      console.error("Error fetching periods", err);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchBanks();
    fetchTypes();
    fetchPeriods();

    // If editing, load existing data
    if (location.state?.editEmployee) {
      const edit = location.state.editEmployee;
      setEmployee({
        id: edit.employeeId,
        name: edit.employeeName,
        Designation: edit.designation || edit.Designation || "Staff",
        DateOfJoining: edit.DateOfJoining || edit.dateOfJoining,
        dateOfJoining: edit.DateOfJoining || edit.dateOfJoining,
        PFAccountNo: edit.PFAccountNo || edit.pfAccountNo,
        pfAccountNo: edit.PFAccountNo || edit.pfAccountNo,
        UAN: edit.UAN || edit.uan,
        uan: edit.UAN || edit.uan
      });

      // Fetch employee profile details as fallback for missing fields
      if (edit.employeeId) {
        getEmployeeByIdApi(edit.employeeId).then(resp => {
          const data = resp?.data;
          if (data) {
            setEmployee(prev => ({
              ...prev,
              DateOfJoining: data.DateOfJoining || prev?.DateOfJoining || prev?.dateOfJoining,
              dateOfJoining: data.DateOfJoining || prev?.DateOfJoining || prev?.dateOfJoining,
              PFAccountNo: data.PFAccountNo || prev?.PFAccountNo || prev?.pfAccountNo,
              pfAccountNo: data.PFAccountNo || prev?.PFAccountNo || prev?.pfAccountNo,
              UAN: data.UAN || prev?.UAN || prev?.uan,
              uan: data.UAN || prev?.UAN || prev?.uan,
              Designation: data.Designation || data.designationName || prev?.Designation || prev?.designation
            }));
          }
        }).catch(console.error);
      }
      setBankAccount(edit.bankAccount || "");
      setBankName(edit.bankName || "");
      setBankId(edit.bankId || null);
      setBasicSalary(edit.basicSalary || "");
      setBasicPay(edit.basicPay || "");
      setDa(edit.da || "");
      setHra(edit.hra || "");
      setPfEmployee(edit.pfEmployee || "");
      setPfEmployer(edit.pfEmployer || "");
      setEsiEmployee(edit.esiEmployee || "");
      setEsiEmployer(edit.esiEmployer || "");
      setIncomes(edit.incomes || []);
      setDeductions(edit.deductions || []);
      setSalaryPaymentStatus(edit.salaryPaymentStatus || "Pending");
    }
  }, []);

  useEffect(() => {
    if (location.state?.editEmployee && payrollPeriods.length > 0) {
      const edit = location.state.editEmployee;
      const period = payrollPeriods.find(p => p.year === edit.payrollYear && p.month === edit.payrollMonth);
      if (period) {
          setSelectedPeriod(period);
          setTotalDays(period.totalDays);
      }
      setWorkedDays(edit.workedDays || "");
    }
  }, [payrollPeriods, location.state?.editEmployee]);

  const [duplicateWarning, setDuplicateWarning] = useState(null);

  // Auto-fetch actual attendance count & check duplicate payroll when Employee and Period are selected
  useEffect(() => {
    if (employee?.id && selectedPeriod?.month && selectedPeriod?.year) {
      const currentPayrollId = location.state?.payrollId || location.state?.editEmployee?.payrollId || null;

      // 1. Check duplicate payroll
      checkEmployeePayrollDuplicateApi(employee.id, selectedPeriod.month, selectedPeriod.year, currentPayrollId)
        .then((res) => {
          if (res.status === 200 && res.data && res.data.isDuplicate) {
            setDuplicateWarning(res.data);
            toast.error(res.data.message, { duration: 6000, id: 'dup-payroll-warn' });
          } else {
            setDuplicateWarning(null);
          }
        })
        .catch((err) => console.error("Error checking duplicate payroll:", err));

      // 2. Fetch attendance count (if not editing an existing line item)
      if (!location.state?.editEmployee) {
        getEmployeeAttendanceCountApi(employee.id, selectedPeriod.month, selectedPeriod.year)
          .then((res) => {
            if (res.status === 200 && res.data && res.data.attendedDays !== undefined) {
              setWorkedDays(res.data.attendedDays);
            }
          })
          .catch((err) => console.error("Error auto-fetching attendance count:", err));
      }
    } else {
      setDuplicateWarning(null);
    }
  }, [employee?.id, selectedPeriod?.month, selectedPeriod?.year]);

  const handleEmployeeSelect = async (emp) => {
    setEmployee(emp);
    try {
      const resp = await getEmployeeByIdApi(emp.id);
      const data = resp?.data;
      if (data) {
        setEmployee(prev => ({
          ...prev,
          ...data,
          DateOfJoining: data.DateOfJoining || prev?.DateOfJoining || prev?.dateOfJoining,
          dateOfJoining: data.DateOfJoining || prev?.DateOfJoining || prev?.dateOfJoining,
          PFAccountNo: data.PFAccountNo || prev?.PFAccountNo || prev?.pfAccountNo,
          pfAccountNo: data.PFAccountNo || prev?.PFAccountNo || prev?.pfAccountNo,
          UAN: data.UAN || prev?.UAN || prev?.uan,
          uan: data.UAN || prev?.UAN || prev?.uan,
          Designation: data.Designation || data.designationName || prev?.Designation || prev?.designation
        }));
        setBasicSalary(data.BasicSalary || "");
        setBasicPay(data.BasicPay || "");
        setDa(data.DA || "");
        setHra(data.HRA || "");
        setPfEmployee(data.PFEmployee || "");
        setPfEmployer(data.PFEmployer || "");
        setEsiEmployee(data.ESIEmployee || "");
        setEsiEmployer(data.ESIEmployer || "");
        setBankAccount(data.BankAccountForPayroll || "");
        
        // resolve bank name
        console.log("🏦 Employee Data Full:", data);
        
        if (data.PayrollBankName) {
            setBankName(data.PayrollBankName);
            setBankId(data.PayrollBankId); // Capture ID
        } else if (data.PayrollBankId) {
            // Fallback to client-side lookup if needed (e.g. legacy data)
             const pBankId = data.PayrollBankId;
             setBankId(pBankId); // Capture ID
             let currentBanks = banks;
             if (currentBanks.length === 0) {
                const respB = await getBanksApi(1, 5000);
                const records = respB?.data?.records || [];
                currentBanks = records.map(b => ({ id: b.Id, name: b.BankName }));
                setBanks(currentBanks);
             }
             const bank = currentBanks.find(b => String(b.id) === String(pBankId));
             if (bank) setBankName(bank.name);
        } else {
             setBankName(""); 
             setBankId(null);
        }

        // auto-fill incomes
        if (Array.isArray(data.incomes)) {
          setIncomes(data.incomes.map(inc => ({
            id: `i_${inc.Id}`,
            type: { id: inc.IncomeId, name: inc.IncomeName },
            typeName: inc.IncomeName,
            amount: Number(inc.Amount || 0),
            note: ""
          })));
        }

        // auto-fill deductions
        if (Array.isArray(data.deductions)) {
          setDeductions(data.deductions.map(ded => ({
            id: `d_${ded.Id}`,
            type: { id: ded.DeductionId, name: ded.DeductionName },
            typeName: ded.DeductionName,
            amount: Number(ded.Amount || 0),
            note: ""
          })));
        }

        // Initialize workedDays to totalDays if possible
        if (selectedPeriod?.totalDays) {
          setWorkedDays(selectedPeriod.totalDays);
        }
      }
    } catch (err) {
      console.error("Error fetching employee details", err);
      toast.error("Failed to load employee details");
    }
  };

  /* =========================
     CALCULATIONS
  ========================= */
  const calculateSplits = (fixedSalary, tDays, wDays) => {
    const fixed = Number(fixedSalary) || 0;
    const total = Number(tDays) || 0;
    const worked = Number(wDays) || 0;

    let earned = fixed;
    if (total > 0 && worked >= 0 && worked < total) {
      earned = (fixed / total) * worked;
    }
    
    setEarnedSalary(earned.toFixed(2));
    const salary = earned;
    
    if (salary <= 0) {
      setBasicPay("");
      setDa("");
      setHra("");
      setPfEmployee("");
      setPfEmployer("");
      setEsiEmployee("");
      setEsiEmployer("");
      return;
    }

    // Standard splits (Basic 50%, DA 10%, HRA 40%)
    const bPay = (salary * 0.5).toFixed(2);
    const dAllowance = (salary * 0.1).toFixed(2);
    const hRentAllowance = (salary * 0.4).toFixed(2);

    setBasicPay(bPay);
    setDa(dAllowance);
    setHra(hRentAllowance);

    // PF Calculation (12% for Employee, 13% for Employer of BasicPay)
    setPfEmployee((Number(bPay) * 0.12).toFixed(2));
    setPfEmployer((Number(bPay) * 0.13).toFixed(2));

    // ESI Calculation (0.75% for Employee, 3.25% for Employer of Gross)
    setEsiEmployee((salary * 0.0075).toFixed(2));
    setEsiEmployer((salary * 0.0325).toFixed(2));
  };

  // Re-calculate splits whenever relevant values change
  useEffect(() => {
    if (basicSalary && totalDays) {
      const wDays = workedDays === "" ? totalDays : workedDays;
      calculateSplits(basicSalary, totalDays, wDays);
    }
  }, [basicSalary, totalDays, workedDays]);

  const totalIncome = incomes.reduce(
    (s, i) => s + Number(i.amount || 0),
    0
  );

  // Summary display: Total Income should include Basic Salary for accuracy
  // Summary display: Total Income should use earnedSalary if present, or basicSalary
  const summaryTotalIncome = Number(earnedSalary || basicSalary || 0) + totalIncome;

  const customDeductionsTotal = deductions.reduce(
    (s, d) => s + Number(d.amount || 0),
    0
  );

  const totalDeduction = customDeductionsTotal + Number(pfEmployee || 0) + Number(esiEmployee || 0);

  const takeHomePay = summaryTotalIncome - totalDeduction;

  const totalExpsenseOfManPower = summaryTotalIncome;
  const totalCompanyBenefitExpense = Number(pfEmployer || 0) + Number(esiEmployer || 0);

  /* =========================
     HANDLERS
  ========================= */
  const addIncomeRow = (payload) => {
    setIncomes((prev) => [payload, ...prev]);
  };

  const addDeductionRow = (payload) => {
    setDeductions((prev) => [payload, ...prev]);
  };

  const updateIncomeRow = (id, payload) => {
    setIncomes((prev) => prev.map((r) => (r.id === id ? { ...r, ...payload } : r)));
  };

  const updateDeductionRow = (id, payload) => {
    setDeductions((prev) => prev.map((r) => (r.id === id ? { ...r, ...payload } : r)));
  };

  const deleteIncome = (id) => setIncomes((p) => p.filter((x) => x.id !== id));
  const deleteDeduction = (id) => setDeductions((p) => p.filter((x) => x.id !== id));

  // Handlers for Modals
  const handleIncomeSave = () => {
    if (!incomeForm.type?.name?.trim())
      return toast.error("Income name is required");
    if (!Number(incomeForm.amount))
      return toast.error("Amount must be greater than 0");

    if (editingIncomeId) {
      updateIncomeRow(editingIncomeId, {
        type: incomeForm.type,
        amount: Number(incomeForm.amount),
        note: incomeForm.note || "",
      });
      toast.success("Income updated");
    } else {
      addIncomeRow({
        id: `i_${Date.now()}`,
        type: incomeForm.type,
        typeName: incomeForm.type.name,
        amount: Number(incomeForm.amount),
        note: incomeForm.note || "",
      });
      toast.success("Income added");
    }

    setIncomeForm({ type: null, amount: "", note: "" });
    setEditingIncomeId(null);
    setShowIncomeModal(false);
  };

  const handleDeductionSave = () => {
    if (!deductionForm.type || !deductionForm.type.name?.trim()) return toast.error("Deduction name is required");
    if (!String(deductionForm.amount).trim() || Number(deductionForm.amount) <= 0) return toast.error("Amount must be greater than 0");

    if (editingDeductionId) {
      updateDeductionRow(editingDeductionId, {
        type: deductionForm.type,
        amount: Number(deductionForm.amount),
        note: deductionForm.note || ""
      });
      toast.success("Deduction updated");
    } else {
      const newRow = {
        id: `d_${Date.now()}`,
        type: deductionForm.type,
        typeName: deductionForm.type.name,
        amount: Number(deductionForm.amount),
        note: deductionForm.note || ""
      };
      addDeductionRow(newRow);
      toast.success("Deduction added");
    }

    setDeductionForm({ type: null, amount: "", note: "" });
    setEditingDeductionId(null);
    setShowDeductionModal(false);
  };

  /* =========================
     SAVE (STRICT VALIDATION)
  ========================= */
const handleSave = () => {
  if (loading) return;
  setLoading(true);

  if (!employee) { setLoading(false); return toast.error("Employee is required") }
  if (!bankAccount.trim()) { setLoading(false); return toast.error("Bank Account is required") }
  if (!bankName.trim()) { setLoading(false); return toast.error("Bank Name is required") }

  if (!String(basicSalary).trim() || Number(basicSalary) <= 0) {
    setLoading(false);
    return toast.error("Basic Salary must be greater than 0");
  }

  if (duplicateWarning) {
    setLoading(false);
    return toast.error(duplicateWarning.message, { duration: 6000 });
  }

  // Normalize incomes for backend
  const normalizedIncomes = incomes.map((i) => ({
    incomeId: i.type?.id || null,
    shortNote: i.note || "",
    amount: Number(i.amount)
  }));

  // Normalize deductions for backend
  const normalizedDeductions = deductions.map((d) => ({
    deductionId: d.type?.id || null,
    shortNote: d.note || "",
    amount: Number(d.amount)
  }));

  const employeePayload = {
    employeeId: employee.id,
    employeeName: employee.name,
    designation: employee.Designation || employee.designation || employee.designationName || "Staff",
    DateOfJoining: employee.DateOfJoining || employee.dateOfJoining,
    dateOfJoining: employee.DateOfJoining || employee.dateOfJoining,
    PFAccountNo: employee.PFAccountNo || employee.pfAccountNo,
    pfAccountNo: employee.PFAccountNo || employee.pfAccountNo,
    UAN: employee.UAN || employee.uan,
    uan: employee.UAN || employee.uan,
    bankId, // Add BankId
    bankAccount,
    bankName,
    fixedMonthlyBasic: Number(basicSalary),
    basicSalary: Number(earnedSalary || basicSalary),
    basicPay: Number(basicPay),
    da: Number(da),
    hra: Number(hra),
    pfEmployee: Number(pfEmployee),
    pfEmployer: Number(pfEmployer),
    esiEmployee: Number(esiEmployee),
    esiEmployer: Number(esiEmployer),
    totalIncome: Number(summaryTotalIncome || (Number(earnedSalary || basicSalary) + totalIncome)),
    totalDeduction: Number(totalDeduction),
    takeHome: Number(takeHomePay),
    payrollYear: selectedPeriod?.year || null,
    payrollMonth: selectedPeriod?.month || "",
    totalDaysInMonth: Number(totalDays) || 0,
    workedDays: Number(workedDays) || 0,
    salaryPaymentStatus: salaryPaymentStatus,
    incomes: incomes, // pass raw for UI editing
    deductions: deductions // pass raw for UI editing
  };

  const targetPath = location.state?.payrollId 
      ? `/app/hr/editpayroll/${location.state.payrollId}`
      : "/app/hr/newpayroll";

  navigate(targetPath, {
    state: {
      ...location.state,
      employeePayload,
      editIndex: location.state?.editIndex // Pass it back
    }
  });
};

const handleBack = () => {
  if (location.state?.payrollState) {
      const targetPath = location.state.payrollId 
          ? `/app/hr/editpayroll/${location.state.payrollId}`
          : "/app/hr/newpayroll";
      
      navigate(targetPath, {
          state: {
              payrollState: location.state.payrollState
          }
      });
  } else {
      navigate(-1);
  }
};



  /* =========================
     UI
  ========================= */
  return (
    <PageLayout>
      <div className={`p-6 ${theme === 'emerald' ? 'bg-emerald-50 text-gray-800' : theme === 'purple' ? 'bg-gradient-to-br from-gray-50 to-gray-200 text-gray-900' : 'bg-gradient-to-b from-gray-900 to-gray-700 text-white'}`}>
        <ContentCard>
          
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-2 gap-4">
          <div className="flex items-center gap-4">
            <button onClick={handleBack} className={`${theme === 'emerald' ? 'hover:bg-emerald-200 text-emerald-800' : theme === 'purple' ? 'bg-purple-50 hover:bg-purple-100 text-purple-800' : 'hover:bg-gray-700 text-gray-300'} p-2 rounded-full transition-colors`}>
              <ArrowLeft size={24} />
            </button>
            <h2 className={`text-xl font-bold ${theme === 'purple' ? 'text-purple-800' : theme === 'emerald' ? 'text-emerald-800' : 'text-white'}`}>Employee Payroll</h2>
          </div>
          
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (!employee) return toast.error("Please select an employee first");
                setShowPayslipModal(true);
              }}
              className={`flex items-center gap-2 border px-4 py-2 rounded font-medium transition-colors shadow-sm text-sm ${
                theme === 'emerald'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                  : theme === 'purple'
                  ? 'bg-[#6448AE] hover:bg-[#6E55B6] text-white border-[#6448AE]'
                  : 'bg-gray-800 hover:bg-gray-700 text-blue-300 border-gray-600'
              }`}
            >
              <FileText size={16} /> Preview Payslip
            </button>
            <button
              onClick={handleSave}
              disabled={loading}
              className={`flex items-center gap-2 border px-4 py-2 rounded disabled:opacity-50 font-medium transition-colors ${
                theme === 'emerald'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                  : theme === 'purple'
                  ? 'bg-[#6448AE] hover:bg-[#6E55B6] text-white border-[#6448AE]'
                  : 'bg-gray-700 border-gray-600 text-white hover:bg-gray-600'
              }`}
            >
              <Save size={16} /> {location.state?.editEmployee ? "Update" : "Save"}
            </button>
          </div>
        </div>
        
        <hr className="mb-4 border-gray-300" />

        {/* DUPLICATE PAYROLL WARNING BANNER */}
        {duplicateWarning && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 mb-6 text-amber-900 dark:text-amber-200 flex items-start gap-3 shadow-sm bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-transparent">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="font-bold text-amber-900 dark:text-amber-200 text-sm flex items-center gap-2">
                Duplicate Payroll Detected
                <span className="text-xs bg-amber-500/20 text-amber-800 dark:text-amber-300 font-semibold px-2 py-0.5 rounded-full">
                  Already Processed
                </span>
              </div>
              <div className="text-xs text-amber-800 dark:text-amber-300/90 mt-1 leading-relaxed">
                {duplicateWarning.message}
              </div>
            </div>
          </div>
        )}

        {/* EMPLOYEE INFO */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 mb-8">
            {/* Left Column */}
               <SearchableSelect
                    label={<>Employee <span className="text-dark">*</span></>}
                    options={employees}
                    value={employee?.id}
                    onChange={(val) => {
                        const emp = employees.find(e => e.id === val);
                        if (emp) {
                            handleEmployeeSelect(emp);
                        } else {
                            setEmployee(null);
                            setBankName("");
                            setBankAccount("");
                            setBasicSalary("");
                            setIncomes([]);
                            setDeductions([]);
                        }
                    }}
                    placeholder={employeesLoading ? "Loading..." : "Select Employee"}
                    showSpacer
                />
                
                 <div className="flex gap-2 w-full">
                    <div className="flex-grow min-w-0">
                        <InputField 
                            label="Bank Account" 
                            value={bankAccount} 
                            onChange={(e) => setBankAccount(e.target.value)} 
                            required 
                        />
                    </div>
                    <div className="flex-shrink-0 w-[38px]"></div>
                 </div>
            
            {/* Right Column */}
                 <div className="flex gap-2 w-full">
                    <div className="flex-grow min-w-0">
                        <InputField
                            label={<>Bank Name <span className="text-dark">*</span></>}
                            value={bankName}
                            readOnly
                            placeholder={employee ? "Auto-filled from Employee Profile" : "Select Employee first..."}
                        />
                    </div>
                    <div className="flex-shrink-0 w-[38px]"></div>
                 </div>
        </div>


        {/* PAYROLL COMPONENTS */}
        <Section title="Payroll Components">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 mb-6">

            <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <InputField
                  label="Fixed Monthly Basic"
                  type="text"
                  value={basicSalary}
                  onChange={(e) => setBasicSalary(e.target.value)}
                  required
                  formatted
                />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>

            {/* Splitup fields */}
            <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <InputField label="Basic Pay" value={basicPay} onChange={(e) => setBasicPay(e.target.value)} formatted />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>
            <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <InputField label="DA" value={da} onChange={(e) => setDa(e.target.value)} formatted />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>
            <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <InputField label="HRA" value={hra} onChange={(e) => setHra(e.target.value)} formatted />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>
            {/* PF / ESI contributions */}
             <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <InputField label="PF Employee" value={pfEmployee} onChange={(e) => setPfEmployee(e.target.value)} formatted />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>
             <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <InputField label="PF Employer" value={pfEmployer} onChange={(e) => setPfEmployer(e.target.value)} formatted />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>
             <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <InputField label="ESI Employee" value={esiEmployee} onChange={(e) => setEsiEmployee(e.target.value)} formatted />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>
             <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <InputField label="ESI Employer" value={esiEmployer} onChange={(e) => setEsiEmployer(e.target.value)} formatted />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>

            {/* Period Selection */}
            <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <SearchableSelect
                    label={<>Select Year & Month</>}
                    options={payrollPeriods}
                    value={selectedPeriod?.id}
                    onChange={(val) => {
                        const period = payrollPeriods.find(p => p.id === val);
                        setSelectedPeriod(period);
                        setTotalDays(period?.totalDays || "");
                    }}
                    placeholder="Select Period"
                    required
                />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>

            <div className="flex gap-2 w-full">
               <div className="flex-grow min-w-0">
                <InputField
                    label="Total Days in Month"
                    value={totalDays}
                    readOnly
                    placeholder="Auto-filled from period"
                />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>

            <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <InputField
                    label="No. of days paid"
                    type="number"
                    value={workedDays}
                    onChange={(e) => setWorkedDays(e.target.value)}
                    placeholder="Enter worked days"
                    required
                />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>

            <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <InputField
                  label="Earned Gross Salary"
                  type="text"
                  value={earnedSalary}
                  readOnly
                  placeholder="Calculated based on days"
                  formatted
                />
              </div>
              <div className="flex-shrink-0 w-[38px]"></div>
            </div>

            <div className="flex gap-2 w-full">
              <div className="flex-grow min-w-0">
                <SearchableSelect
                  label="Salary Payment Status"
                  options={[
                    { id: "Pending", name: "Pending" },
                    { id: "Paid", name: "Paid" }
                  ]}
                  value={salaryPaymentStatus}
                  onChange={(val) => setSalaryPaymentStatus(val)}
                  showSpacer
                />
              </div>
            </div>
          </div>

          {/* INCOMES */}
          <div className="mb-6">
            <div className="flex items-center gap-4 mb-2">
              <h3 className={`text-lg font-medium transition-colors ${theme === 'emerald' ? 'text-emerald-800' : theme === 'purple' ? 'text-purple-800' : 'text-gray-200'}`}>Incomes</h3>
              <button
                onClick={() => {
                  setEditingIncomeId(null);
                  setIncomeForm({ type: null, amount: "", note: "" });
                  setShowIncomeModal(true);
                }}
                className={`flex items-center gap-2 border px-4 py-2 rounded ${theme === 'emerald' || theme === 'purple' ? ' bg-[#6448AE] hover:bg-[#6E55B6]   text-white' : 'bg-gray-700 border-gray-600 text-white hover:bg-gray-600'}`}>
                <Plus size={12} /> Add
              </button>
            </div>

            <div className={`border rounded p-2 overflow-x-auto w-full lg:w-3/4 ${theme === 'emerald' || theme === 'purple' ? 'border-gray-200 bg-white' : 'border-gray-700 bg-gray-900/20'}`}>
              <table className="w-full text-center text-sm">
                <thead className={`${theme === 'emerald' ? 'bg-emerald-50 text-emerald-700' : theme === 'purple' ? 'bg-purple-50 text-purple-800' : 'bg-gray-900 text-white'}`}>
                  <tr className={`${theme === 'emerald' ? 'text-emerald-700' : theme === 'purple' ? 'text-purple-800' : 'text-gray-300'}`}>
                    <th className="py-2 pr-4 font-semibold">Income</th>
                    <th className="py-2 w-24 font-semibold">Amount</th>
                    <th className="py-2 font-semibold">Short Note</th>
                    <th className="py-2 w-28 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className={`${theme === 'emerald' || theme === 'purple' ? 'divide-y divide-gray-200' : 'bg-gray-800 divide-y divide-gray-700'}`}>
                  {incomes.length === 0 ? (
                    <tr>
                      <td colSpan={4} className={`py-6 text-center transition-colors ${theme === 'emerald' || theme === 'purple' ? 'text-gray-500' : 'text-gray-400'}`}>
                        No incomes added
                      </td>
                    </tr>
                  ) : (
                    incomes.map((r) => (
                      <tr key={r.id} className={`${theme === 'emerald' || theme === 'purple' ? 'border-gray-200 hover:bg-gray-50 font-medium' : 'border-gray-700 hover:bg-gray-700'} ${theme === 'purple' ? 'text-purple-800' : ''}`}>
                        <td className="p-2">{r.type?.name ?? r.typeName}</td>
                        <td className="p-2 text-right">{Number(r.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="p-2 text-xs">{r.note || "-"}</td>
                        <td className={`p-2 text-right transition-colors ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700' : 'text-gray-300'}`}>
                          <button
                            className="p-1 mr-2"
                            onClick={() => {
                              setEditingIncomeId(r.id);
                              setIncomeForm({ type: r.type ?? { id: r.type?.id || r.typeName, name: r.typeName }, amount: r.amount, note: r.note });
                              setShowIncomeModal(true);
                            }}
                          >
                            <Pencil size={14} />
                          </button>

                          <button
                            className="p-1 text-dark"
                            onClick={() => deleteIncome(r.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* DEDUCTIONS */}
          <div className="mb-6">
            <div className="flex items-center gap-4 mb-2">
              <h3 className={`text-lg font-medium transition-colors ${theme === 'emerald' ? 'text-emerald-800' : theme === 'purple' ? 'text-purple-800' : 'text-gray-200'}`}>Deductions</h3>
              <button
                onClick={() => {
                  setEditingDeductionId(null);
                  setDeductionForm({ type: null, amount: "", note: "" });
                  setShowDeductionModal(true);
                }}
              className={`flex items-center gap-2 border px-4 py-2 rounded ${theme === 'emerald' || theme === 'purple' ? ' bg-[#6448AE] hover:bg-[#6E55B6]   text-white' : 'bg-gray-700 border-gray-600 text-white hover:bg-gray-600'}`}>
                <Plus size={12} /> Add
              </button>
            </div>

            <div className={`border rounded p-2 overflow-x-auto w-full lg:w-3/4 ${theme === 'emerald' || theme === 'purple' ? 'border-gray-200 bg-white' : 'border-gray-700 bg-gray-900/20'}`}>
              <table className="w-full text-center text-sm">
                <thead className={`${theme === 'emerald' ? 'bg-emerald-50 text-emerald-700' : theme === 'purple' ? 'bg-purple-50 text-purple-800' : 'bg-gray-900 text-white'}`}>
                  <tr className={`${theme === 'emerald' ? 'text-emerald-700' : theme === 'purple' ? 'text-purple-800' : 'text-gray-300'}`}>
                    <th className="py-2 pr-4 font-semibold ">Deduction</th>
                    <th className="py-2 w-24 font-semibold ">Amount</th>
                    <th className="py-2 font-semibold ">Short Note</th>
                    <th className="py-2 w-28 font-semibold">Actions</th>
                  </tr>
                </thead>

                <tbody className={`${theme === 'emerald' || theme === 'purple' ? 'divide-y divide-gray-200' : 'bg-gray-800 divide-y divide-gray-700'}`}>
                  {deductions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className={`py-6 text-center transition-colors ${theme === 'emerald' || theme === 'purple' ? 'text-gray-500' : 'text-gray-400'}`}>
                        No deductions added
                      </td>
                    </tr>
                  ) : (
                    deductions.map((r) => (
                      <tr key={r.id} className={`${theme === 'emerald' || theme === 'purple' ? 'border-gray-200 hover:bg-gray-50 font-medium' : 'border-gray-700 hover:bg-gray-700'} ${theme === 'purple' ? 'text-purple-800' : ''}`}>
                        <td className="p-2">{r.type?.name ?? r.typeName}</td>
                        <td className="p-2 text-right">{Number(r.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="p-2 text-xs">{r.note || "-"}</td>
                        <td className={`p-2 text-right transition-colors ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700' : 'text-gray-300'}`}>
                          <button
                            className="p-1 mr-2"
                            onClick={() => {
                              setEditingDeductionId(r.id);
                              setDeductionForm({ type: r.type ?? { id: r.type?.id || r.typeName, name: r.typeName }, amount: r.amount, note: r.note });
                              setShowDeductionModal(true);
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            className="p-1 text-dark"
                            onClick={() => deleteDeduction(r.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </Section>

        {/* SUMMARY */}
        <Section title={<span className={theme === 'emerald' ? 'text-emerald-800' : theme === 'purple' ? 'text-purple-800' : 'text-gray-200'}>Summary</span>}>
          <div className="space-y-4 max-w-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                 <label className={`w-40 text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-medium' : theme === 'purple' ? 'text-purple-700 font-medium' : 'text-gray-300'}`}>Total Income</label>
                  <div className="flex-1 font-medium">
                     <input value={Number(summaryTotalIncome).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} disabled className={`w-full border rounded px-3 py-2 text-right transition-colors ${theme === 'emerald' ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900' : theme === 'purple' ? 'bg-purple-50/50 border-purple-200 text-purple-900' : 'bg-gray-800 border-gray-700 text-white'}`} />
                  </div>
              </div>
              {/* New Company Expense fields */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                 <label className={`w-40 text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-medium' : theme === 'purple' ? 'text-purple-700 font-medium' : 'text-gray-300'}`}>Company PF/ESI Expense</label>
                  <div className="flex-1 font-medium">
                     <input value={Number(totalCompanyBenefitExpense).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} disabled className={`w-full border rounded px-3 py-2 text-right transition-colors ${theme === 'emerald' ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900 font-bold' : theme === 'purple' ? 'bg-purple-50/50 border-purple-200 text-purple-900 font-bold' : 'bg-gray-800 border-gray-700 text-white font-bold'}`} />
                  </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                 <label className={`w-40 text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-medium' : theme === 'purple' ? 'text-purple-700 font-medium' : 'text-gray-300'}`}>Expense of Man Power</label>
                  <div className="flex-1 font-medium">
                     <input value={Number(totalExpsenseOfManPower).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} disabled className={`w-full border rounded px-3 py-2 text-right transition-colors ${theme === 'emerald' ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900 font-bold' : theme === 'purple' ? 'bg-purple-50/50 border-purple-200 text-purple-900 font-bold' : 'bg-gray-800 border-gray-700 text-white font-bold'}`} />
                  </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                 <label className={`w-40 text-sm transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-medium' : theme === 'purple' ? 'text-purple-700 font-medium' : 'text-gray-300'}`}>Total Deduction</label>
                  <div className="flex-1 font-medium">
                     <input value={Number(totalDeduction).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} disabled className={`w-full border rounded px-3 py-2 text-right transition-colors ${theme === 'emerald' ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900' : theme === 'purple' ? 'bg-purple-50/50 border-purple-200 text-purple-900' : 'bg-gray-800 border-gray-700 text-white'}`} />
                  </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                 <label className={`w-40 text-sm ${theme === 'emerald' || theme === 'purple' ? 'text-purple-700 font-bold' : 'text-gray-300'}`}>Net Salary</label>
                  <div className="flex-1 font-medium">
                     <input value={Number(takeHomePay).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} disabled className={`w-full border rounded px-3 py-2 text-right font-bold text-lg ${theme === 'emerald' || theme === 'purple' ? 'bg-white text-purple-700 border-gray-300' : 'bg-gray-900 border-gray-600 text-white'}`} />
                  </div>
              </div>
          </div>
        </Section>
        
        </ContentCard>
      </div>

      {/* MODALS */}
      {/* INCOME MODAL */}
      <AddModal
        isOpen={showIncomeModal}
        onClose={() => setShowIncomeModal(false)}
        onSave={handleIncomeSave}
        title={editingIncomeId ? "Edit Income" : "Add Income"}
        width="500px"
      >
        <div className="space-y-3">
          <label className={`text-sm block mb-1 font-medium ${theme === 'emerald' ? 'text-emerald-700' : theme === 'purple' ? 'text-purple-800' : 'text-gray-300'}`}>
            Income Type <span className="text-dark">*</span>
          </label>
          <SearchableSelect
            options={incomeTypes}
            value={incomeForm.type?.id}
            name="incomeType"
            id="incomeType"
            onChange={(val) => {
                const item = incomeTypes.find(x => x.id === val);
                if (item) {
                   setIncomeForm(p => ({ ...p, type: item }));
                }
            }}
            placeholder="Select Income..."
          />

          <div className="grid grid-cols-3 gap-2 items-end">
            <div>
               <InputField 
                    label="Amount *" 
                    type="text" 
                    value={incomeForm.amount} 
                    formatted
                    onChange={(e) => setIncomeForm((p) => ({ ...p, amount: e.target.value }))} 
               />
            </div>

            <div className="col-span-2">
               <InputField 
                    label="Short Note (optional)" 
                    value={incomeForm.note} 
                    onChange={(e) => setIncomeForm((p) => ({ ...p, note: e.target.value }))} 
               />
            </div>
          </div>
        </div>
      </AddModal>

      {/* DEDUCTION MODAL */}
      <AddModal
        isOpen={showDeductionModal}
        onClose={() => setShowDeductionModal(false)}
        onSave={handleDeductionSave}
        title={editingDeductionId ? "Edit Deduction" : "Add Deduction"}
        width="500px"
      >
         <div className="space-y-3">
            <label className={`text-sm block mb-1 font-medium ${theme === 'emerald' ? 'text-emerald-700' : theme === 'purple' ? 'text-purple-800' : 'text-gray-300'}`}>
              Deduction Type <span className="text-dark">*</span>
            </label>
          <SearchableSelect
             options={deductionTypes}
             value={deductionForm.type?.id}
             name="deductionType"
             id="deductionType"
             onChange={(val) => {
                const item = deductionTypes.find(x => x.id === val);
                if(item) {
                     setDeductionForm(p => ({...p, type: item}));
                }
             }}
             placeholder="Select Deduction..."
          />

          <div className="grid grid-cols-3 gap-2 items-end">
            <div>
              <InputField 
                    label="Amount *" 
                    type="text" 
                    value={deductionForm.amount} 
                    formatted
                    onChange={(e) => setDeductionForm((p) => ({ ...p, amount: e.target.value }))} 
               />
            </div>

            <div className="col-span-2">
              <InputField 
                    label="Short Note (optional)" 
                    value={deductionForm.note} 
                    onChange={(e) => setDeductionForm((p) => ({ ...p, note: e.target.value }))} 
               />
            </div>
          </div>
        </div>
      </AddModal>

      {/* PAYSLIP GENERATION MODAL */}
      <PayslipModal
        isOpen={showPayslipModal}
        onClose={() => setShowPayslipModal(false)}
        employeeData={{
          employeeName: employee?.name || employee?.employeeName || (employee?.FirstName ? `${employee.FirstName} ${employee.LastName || ''}`.trim() : ""),
          employeeId: employee?.employeeId || employee?.EmployeeId || employee?.id || employee?.Id,
          designation: employee?.Designation || employee?.designation || employee?.designationName || "Staff",
          DateOfJoining: employee?.DateOfJoining || employee?.dateOfJoining || employee?.doj || "-",
          PFAccountNo: employee?.PFAccountNo || employee?.pfAccountNo || "-",
          pfAccountNo: employee?.PFAccountNo || employee?.pfAccountNo || "-",
          UAN: employee?.UAN || employee?.uan || "-",
          uan: employee?.UAN || employee?.uan || "-",
          workedDays: workedDays || 30,
          totalDaysInMonth: totalDays || 30,
          payrollMonth: selectedPeriod?.name || "Current",
          payrollYear: new Date().getFullYear(),
          basicSalary: Number(basicSalary || 0),
          basicPay: Number(basicPay || 0),
          hra: Number(hra || 0),
          da: Number(da || 0),
          pfEmployee: Number(pfEmployee || 0),
          esiEmployee: Number(esiEmployee || 0),
          incomes: incomes.map(i => ({ typeName: i.type?.name || i.typeName, amount: i.amount })),
          deductions: deductions.map(d => ({ typeName: d.type?.name || d.typeName, amount: d.amount })),
          takeHomePay: (Number(earnedSalary || basicSalary || 0) + incomes.reduce((s, x) => s + Number(x.amount || 0), 0)) - (Number(pfEmployee || 0) + Number(esiEmployee || 0) + deductions.reduce((s, x) => s + Number(x.amount || 0), 0))
        }}
      />
    </PageLayout>
  );
};

export default PayrollEmployee;

/* =========================
   REUSABLE UI
========================= */

const Section = ({ title, children }) => {
  const { theme } = useTheme();
  return (
    <div className="mb-10">
      <h3 className={`text-md font-medium mb-4 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-800' : 'text-gray-200'}`}>{title}</h3>
      <div className={`border rounded-lg p-5 ${theme === 'emerald' || theme === 'purple' ? 'bg-white/50 border-gray-200 shadow-sm' : 'bg-gray-900/40 border-gray-700'}`}>
        {children}
      </div>
    </div>
  );
};
