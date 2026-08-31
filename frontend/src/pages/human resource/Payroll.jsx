import React, { useEffect, useRef, useState } from "react";
import { Zap, Mail } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Pagination from "../../components/Pagination";
import MasterTable from "../../components/MasterTable";
import ContentCard from "../../components/ContentCard";
import { useTheme } from "../../context/ThemeContext";
import PageLayout from "../../layout/PageLayout";
import {
  getPayrollsApi,
  getInactivePayrollsApi,
  restorePayrollApi
} from "../../services/allAPI";
import { hasPermission } from "../../utils/permissionUtils";
import { format } from "date-fns";
import { PERMISSIONS } from "../../constants/permissions";
import ColumnPickerModal from "../../components/modals/ColumnPickerModal";
import AutoPayrollModal from "../../components/modals/AutoPayrollModal";
import PayrollEmailStatusModal from "../../components/modals/PayrollEmailStatusModal";
import { showSuccessToast } from "../../utils/notificationUtils";


const Payroll = () => {
  const { theme } = useTheme();
  const navigate = useNavigate();

  // Auto Payroll Modal State
  const [isAutoPayrollModalOpen, setIsAutoPayrollModalOpen] = useState(false);
  // Email Status Modal State
  const [emailModalPayroll, setEmailModalPayroll] = useState(null);

  // -------------------------------
  // COLUMN VISIBILITY
  // -------------------------------
  const defaultColumns = {
    id: true,
    number: true,
    description: true,
    paymentDate: true,
    cashBank: true,
    currency: true,
    totalBasicSalary: true,
    totalIncome: true,
    totalDeduction: true,
    totalTakeHomePay: true,
    totalPaymentAmount: true,
    payrollYear: true,
    payrollMonth: true,
    totalPFEmployer: true,
    totalESIEmployer: true,
  };

  const [visibleColumns, setVisibleColumns] = useState(defaultColumns);
  const [tempVisibleColumns, setTempVisibleColumns] = useState(defaultColumns);
  const [columnModalOpen, setColumnModalOpen] = useState(false);
  const [columnSearch, setColumnSearch] = useState("");

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);


// -------------------------------
// FETCH PAYROLLS
// -------------------------------


const fetchPayrolls = async () => {
  try {
    setLoading(true);
    const resp = await getPayrollsApi(1, 10000, sortConfig.key, sortConfig.direction); // Fetch ALL for client-side sorting

    if (resp.status === 200) {
      const records = resp.data?.records || [];

      const normalized = records.map((p) => ({
        id: p.id,
        // normalize names - handle potential casing issues
        number: p.Number || p.number,
        description: p.Description || p.description || "",
        paymentDate: p.PaymentDate || p.paymentDate,

        cashBank: p.BankName || p.bankName || "Cash",
        currencyName: p.CurrencyName || p.currencyName,

        totalBasicSalary: p.TotalBasicSalary || p.totalBasicSalary,
        totalIncome: p.TotalIncome || p.totalIncome,
        totalDeduction: p.TotalDeduction || p.totalDeduction,
        totalTakeHomePay: p.TotalTakeHomePay || p.totalTakeHomePay,
        totalPaymentAmount: p.TotalPaymentAmount || p.totalPaymentAmount,
        payrollYear: p.PayrollYear || p.payrollYear,
        payrollMonth: p.PayrollMonth || p.payrollMonth,
        totalPFEmployer: p.TotalPFEmployer || p.totalPFEmployer,
        totalESIEmployer: p.TotalESIEmployer || p.totalESIEmployer,
        isInactive: false,
      }));

      setRows(normalized);
    }
  } catch (err) {
    console.error("Error fetching payrolls", err);
    toast.error("Failed to load payrolls");
  } finally {
    setLoading(false);
  }
};


  // -------------------------------
  // Search
  // -------------------------------
  const [searchText, setSearchText] = useState("");

  // -------------------------------
  // Pagination
  // -------------------------------
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  // -------------------------------
  // INACTIVE LOGIC
  // -------------------------------
  const [inactiveRows, setInactiveRows] = useState([]);
  const [showInactive, setShowInactive] = useState(false);

  const loadInactivePayrolls = async () => {
    try {
      setLoading(true);
      const res = await getInactivePayrollsApi();
      if (res.status === 200) {
        const records = res.data?.records || res.data || [];
        const normalized = records.map((p) => ({
          id: p.id,
          number: p.Number || p.number,
          description: p.Description || p.description || "",
          paymentDate: p.PaymentDate || p.paymentDate,
          cashBank: p.BankName || p.bankName || "Cash",
          currencyName: p.CurrencyName || p.currencyName,
          totalBasicSalary: p.TotalBasicSalary || p.totalBasicSalary,
          totalIncome: p.TotalIncome || p.totalIncome,
          totalDeduction: p.TotalDeduction || p.totalDeduction,
          totalTakeHomePay: p.TotalTakeHomePay || p.totalTakeHomePay,
          totalPaymentAmount: p.TotalPaymentAmount || p.totalPaymentAmount,
          payrollYear: p.PayrollYear || p.payrollYear,
          payrollMonth: p.PayrollMonth || p.payrollMonth,
          totalPFEmployer: p.TotalPFEmployer || p.totalPFEmployer,
          totalESIEmployer: p.TotalESIEmployer || p.totalESIEmployer,
          isInactive: true,
        }));
        setInactiveRows(normalized);
      }
    } catch (err) {
      console.error("Failed to load inactive payrolls", err);
      showErrorToast("Failed to load inactive records");
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setSearchText("");
    const newSort = { key: "id", direction: "desc" };
    setSortConfig(newSort);
    setLimit(25);
    setPage(1);
    setShowInactive(false);
    
    try {
      setLoading(true);
      const resp = await getPayrollsApi(1, 10000, newSort.key, newSort.direction);
      if (resp.status === 200) {
        const records = resp.data?.records || [];
        const normalized = records.map((p) => ({
          id: p.id,
          number: p.Number || p.number,
          description: p.Description || p.description || "",
          paymentDate: p.PaymentDate || p.paymentDate,
          cashBank: p.BankName || p.bankName || "Cash",
          currencyName: p.CurrencyName || p.currencyName,
          totalBasicSalary: p.TotalBasicSalary || p.totalBasicSalary,
          totalIncome: p.TotalIncome || p.totalIncome,
          totalDeduction: p.TotalDeduction || p.totalDeduction,
          totalTakeHomePay: p.TotalTakeHomePay || p.totalTakeHomePay,
          totalPaymentAmount: p.TotalPaymentAmount || p.totalPaymentAmount,
          payrollYear: p.PayrollYear || p.payrollYear,
          payrollMonth: p.PayrollMonth || p.payrollMonth,
          totalPFEmployer: p.TotalPFEmployer || p.totalPFEmployer,
          totalESIEmployer: p.TotalESIEmployer || p.totalESIEmployer,
          isInactive: false,
        }));
        setRows(normalized);
      }
    } catch (err) {
      console.error("Error refreshing payrolls", err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleInactive = async () => {
    if (!showInactive) {
      await loadInactivePayrolls();
    }
    setShowInactive(!showInactive);
  };

  // -----------------------------------
  // SORTING & MERGING
  // -----------------------------------
  const [sortConfig, setSortConfig] = useState({ key: "id", direction: "desc" });


  const sortedRows = React.useMemo(() => {
    let allData = [...rows];

    // Filter by search text
    if (searchText) {
        const lowerSearch = searchText.toLowerCase();
        allData = allData.filter(r => 
            (r.number?.toLowerCase().includes(lowerSearch)) ||
            (r.description?.toLowerCase().includes(lowerSearch)) ||
            (r.cashBank?.toLowerCase().includes(lowerSearch)) ||
            (r.currencyName?.toLowerCase().includes(lowerSearch))
        );
    }

    return allData;
  }, [rows, inactiveRows, showInactive, searchText]);

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };


  const totalRecords = sortedRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / limit));
  const start = totalRecords === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, totalRecords);
  
  const paginatedRows = sortedRows.slice((page - 1) * limit, page * limit);


  useEffect(() => {
    fetchPayrolls();
  }, [sortConfig]); // Fetch ONLY ONCE on mount


  // -------------------------------
  // RESTORE (Triggered from Edit Page primarily, but we can add restore capability logic here if needed)
  // -------------------------------
  
  // -------------------------------
  // UI
  // -------------------------------
  return (
    <>
      {/* COLUMN PICKER MODAL */}

      <ColumnPickerModal
        isOpen={columnModalOpen} 
        onClose={() => setColumnModalOpen(false)} 
        visibleColumns={visibleColumns} 
        setVisibleColumns={setVisibleColumns} 
        defaultColumns={defaultColumns} 
      />

      {/* MAIN PAGE */}
      <PageLayout>
        <div className={`p-6 h-full ${theme === 'emerald' ? 'bg-gradient-to-br from-emerald-100 to-white text-gray-900' : theme === 'purple' ? 'bg-gradient-to-br from-gray-50 to-gray-200 text-gray-900' : 'bg-gradient-to-b from-gray-900 to-gray-700 text-white'}`}>
          <ContentCard>
          <div className="flex flex-col h-full overflow-hidden gap-2"> 
            <h2 className={`text-xl font-bold ${theme === 'purple' ? 'text-purple-800' : theme === 'emerald' ? 'text-emerald-800' : 'text-white'}`}>Payroll</h2>
            <hr className="mb-4 border-gray-300" />

            <MasterTable
                columns={[
                    visibleColumns.id && { key: "id", label: "ID", sortable: true },
                    visibleColumns.number && { key: "number", label: "Number", sortable: true },
                    visibleColumns.description && { key: "description", label: "Description", sortable: true },
                    visibleColumns.paymentDate && { key: "paymentDate", label: "Payment Date", sortable: true, render: (r) => r.paymentDate ? format(new Date(r.paymentDate), "yyyy-MM-dd") : "" },
                    visibleColumns.cashBank && { key: "cashBank", label: "Cash / Bank", sortable: true },
                    visibleColumns.currency && { key: "currencyName", label: "Currency", sortable: true },
                    visibleColumns.totalBasicSalary && { key: "totalBasicSalary", label: "Total Basic Salary", sortable: true, render: (r) => Number(r.totalBasicSalary || 0).toFixed(2) },
                    visibleColumns.totalIncome && { key: "totalIncome", label: "Total Income", sortable: true, render: (r) => Number(r.totalIncome || 0).toFixed(2) },
                    visibleColumns.totalDeduction && { key: "totalDeduction", label: "Total Deduction", sortable: true, render: (r) => Number(r.totalDeduction || 0).toFixed(2) },
                    visibleColumns.totalTakeHomePay && { key: "totalTakeHomePay", label: "Net Salary", sortable: true, className: "font-semibold text-green-400", render: (r) => Number(r.totalTakeHomePay || 0).toFixed(2) },
                    visibleColumns.totalPaymentAmount && { key: "totalPaymentAmount", label: "Total Payment", sortable: true, render: (r) => Number(r.totalPaymentAmount || 0).toFixed(2) },
                    visibleColumns.payrollYear && { key: "payrollYear", label: "Year", sortable: true },
                    visibleColumns.payrollMonth && { key: "payrollMonth", label: "Month", sortable: true },
                    visibleColumns.totalPFEmployer && { key: "totalPFEmployer", label: "Total PF Employer", sortable: true, render: (r) => Number(r.totalPFEmployer || 0).toFixed(2) },
                    visibleColumns.totalESIEmployer && { key: "totalESIEmployer", label: "Total ESI Employer", sortable: true, render: (r) => Number(r.totalESIEmployer || 0).toFixed(2) },
                    {
                      key: "emailDelivery",
                      label: "Payslip Emails",
                      sortable: false,
                      render: (r) => (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEmailModalPayroll({ id: r.id, number: r.number });
                          }}
                          className={`px-2.5 py-1 text-xs font-semibold rounded flex items-center gap-1.5 border transition-colors shadow-sm ${
                            theme === 'emerald'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : theme === 'purple'
                              ? 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                              : 'bg-gray-800 text-indigo-300 border-gray-700 hover:bg-gray-700'
                          }`}
                          title="View email delivery status or dispatch payslips"
                        >
                          <Mail size={12} />
                          <span>Emails</span>
                        </button>
                      )
                    }
                ].filter(Boolean)}
                data={paginatedRows}
                inactiveData={inactiveRows}
                showInactive={showInactive}
                sortConfig={sortConfig}
                onSort={handleSort}
                onRowClick={(r, isInactive) => navigate(`/app/hr/editpayroll/${r.id}`, { state: isInactive ? { isInactive: true } : {} })}
                // Action Bar
                search={searchText}
                onSearch={setSearchText}
                onCreate={() => navigate("/app/hr/newpayroll")}
                createLabel="New Payroll"
                permissionCreate={hasPermission(PERMISSIONS.HR.PAYROLL.CREATE)}
                customActions={
                  hasPermission(PERMISSIONS.HR.PAYROLL.CREATE) && (
                    <button
                      onClick={() => setIsAutoPayrollModalOpen(true)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-sm font-medium ${
                        theme === "emerald"
                          ? "bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700"
                          : theme === "purple"
                          ? "bg-[#6448AE] text-white border-[#6448AE] hover:bg-[#6E55B6]"
                          : "bg-gray-700 border-gray-600 text-white hover:bg-gray-600"
                      }`}
                      title="Auto-generate monthly payroll for all active employees"
                    >
                      <Zap size={16} /> Auto-Generate Payroll
                    </button>
                  )
                }
                onRefresh={handleRefresh}
                onColumnSelector={() => {
                    setTempVisibleColumns(visibleColumns);
                    setColumnModalOpen(true);
                }}
                onToggleInactive={handleToggleInactive}
            />

             {/* PAGINATION */}
              <Pagination
                page={page}
                setPage={setPage}
                limit={limit}
                setLimit={setLimit}
                total={totalRecords}
                onRefresh={handleRefresh}
              />
          </div>
          </ContentCard>
        </div>
      </PageLayout>

      {/* AUTO PAYROLL MODAL */}
      <AutoPayrollModal
        isOpen={isAutoPayrollModalOpen}
        onClose={() => setIsAutoPayrollModalOpen(false)}
        onSuccess={() => fetchPayrolls()}
      />

      {/* PAYROLL EMAIL STATUS MODAL */}
      <PayrollEmailStatusModal
        isOpen={!!emailModalPayroll}
        onClose={() => setEmailModalPayroll(null)}
        payrollId={emailModalPayroll?.id}
        payrollNumber={emailModalPayroll?.number}
      />

    </>
  );
};

export default Payroll;



