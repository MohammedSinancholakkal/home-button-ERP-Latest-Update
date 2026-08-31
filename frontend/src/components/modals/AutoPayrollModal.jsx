import React, { useEffect, useState } from "react";
import { Zap, Settings, RotateCcw } from "lucide-react";
import BaseModal from "./BaseModal";
import SearchableSelect from "../SearchableSelect";
import InputField from "../InputField";
import { getBanksApi, autoGeneratePayrollApi, getAutoPayrollSettingsApi, updateAutoPayrollSettingsApi, resetAllPayrollsApi } from "../../services/allAPI";
import { showSuccessToast, showErrorToast } from "../../utils/notificationUtils";
import { useTheme } from "../../context/ThemeContext";

const AutoPayrollModal = ({ isOpen, onClose, onSuccess }) => {
  const { theme } = useTheme();

  // Active Tab: 'generate' or 'settings'
  const [activeTab, setActiveTab] = useState("generate");

  // Form State - Auto Generate
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const currentMonthIdx = new Date().getMonth();
  const currentYear = new Date().getFullYear();

  const [selectedMonth, setSelectedMonth] = useState(monthNames[currentMonthIdx]);
  const [selectedYear, setSelectedYear] = useState(String(currentYear));
  
  const getDefaultDateStr = () => {
    const d = new Date();
    return d.toISOString().split("T")[0];
  };
  const [paymentDate, setPaymentDate] = useState(getDefaultDateStr());
  const [selectedBankId, setSelectedBankId] = useState("");
  const [description, setDescription] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [useAttendance, setUseAttendance] = useState(true);

  const [banks, setBanks] = useState([]);
  const [generating, setGenerating] = useState(false);

  // Settings State
  const [isAutoEnabled, setIsAutoEnabled] = useState(true);
  const [executionDay, setExecutionDay] = useState("28");
  const [executionHour, setExecutionHour] = useState("18");
  const [autoEmailPayslip, setAutoEmailPayslip] = useState(true);
  const [settingsUseAttendance, setSettingsUseAttendance] = useState(true);
  const [defaultBankId, setDefaultBankId] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchBanks();
      fetchSettings();
    }
  }, [isOpen]);

  const fetchBanks = async () => {
    try {
      const res = await getBanksApi(1, 100);
      if (res.status === 200) {
        const bankList = res.data?.records || res.data || [];
        setBanks(bankList);
        if (bankList.length > 0 && !selectedBankId) {
          setSelectedBankId(String(bankList[0].id || bankList[0].Id));
        }
      }
    } catch (err) {
      console.error("Error fetching banks", err);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await getAutoPayrollSettingsApi();
      if (res.status === 200 && res.data) {
        setIsAutoEnabled(!!res.data.isAutoEnabled);
        setExecutionDay(String(res.data.executionDay || 28));
        setExecutionHour(String(res.data.executionHour !== undefined ? res.data.executionHour : 18));
        setAutoEmailPayslip(res.data.autoEmailPayslip !== undefined ? !!res.data.autoEmailPayslip : true);
        setSettingsUseAttendance(res.data.useAttendance !== undefined ? !!res.data.useAttendance : true);
        setUseAttendance(res.data.useAttendance !== undefined ? !!res.data.useAttendance : true);
        if (res.data.defaultCashBankId) {
          setDefaultBankId(String(res.data.defaultCashBankId));
          setSelectedBankId(String(res.data.defaultCashBankId));
        }
      }
    } catch (err) {
      console.error("Error fetching auto payroll settings", err);
    }
  };

  const handleGenerate = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    try {
      setGenerating(true);
      const payload = {
        month: selectedMonth,
        year: parseInt(selectedYear),
        paymentDate,
        cashBankId: selectedBankId ? parseInt(selectedBankId) : null,
        description: description || `Monthly Payroll for ${selectedMonth} ${selectedYear}`,
        sendEmail: Boolean(sendEmail),
        useAttendance: Boolean(useAttendance)
      };

      const res = await autoGeneratePayrollApi(payload);

      if (res.status === 200 && res.data?.result?.success) {
        showSuccessToast(res.data.message || `Payroll for ${selectedMonth} ${selectedYear} generated successfully!`);
        if (onSuccess) onSuccess(res.data.result);
        onClose();
      } else {
        showErrorToast(res.data?.message || "Failed to generate bulk payroll.");
      }
    } catch (err) {
      console.error("Auto generation error:", err);
      const errorMsg = err.response?.data?.message || err.message || "Failed to auto-generate payroll";
      showErrorToast(errorMsg);
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveSettings = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    try {
      setSavingSettings(true);
      const payload = {
        isAutoEnabled,
        executionDay: parseInt(executionDay),
        executionHour: parseInt(executionHour),
        autoEmailPayslip: Boolean(autoEmailPayslip),
        useAttendance: Boolean(settingsUseAttendance),
        defaultCashBankId: defaultBankId ? parseInt(defaultBankId) : null
      };

      const res = await updateAutoPayrollSettingsApi(payload);
      if (res.status === 200) {
        showSuccessToast("Scheduled Auto-Payroll Settings saved successfully!");
      }
    } catch (err) {
      console.error("Error saving settings:", err);
      showErrorToast("Failed to save auto-payroll settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  // Reset Payroll Data Handler
  const [resetting, setResetting] = useState(false);

  const handleResetPayrollData = async () => {
    if (!window.confirm("Are you sure you want to clear all existing payroll records? This will reset the database so you can start fresh from January 2026.")) {
      return;
    }
    try {
      setResetting(true);
      const res = await resetAllPayrollsApi();
      if (res.status === 200) {
        showSuccessToast(res.data?.message || "All payrolls reset! Starting fresh from January 2026.");
        setSelectedMonth("January");
        setSelectedYear("2026");
        if (onSuccess) onSuccess();
      }
    } catch (err) {
      console.error("Reset error:", err);
      showErrorToast("Failed to reset payroll data.");
    } finally {
      setResetting(false);
    }
  };

  // Dropdown Options
  const monthOptions = monthNames.map(m => ({ id: m, name: m }));
  const yearOptions = Array.from({ length: 35 }, (_, i) => ({ id: String(2026 + i), name: String(2026 + i) }));
  
  const bankOptions = [
    { id: "", name: "Cash / Default Account" },
    ...banks.map(b => ({
      id: String(b.id || b.Id),
      name: `${b.BankName || b.bankName} (${b.AccountNumber || b.accountNumber || "Bank"})`
    }))
  ];

  const dayOptions = [
    ...Array.from({ length: 28 }, (_, i) => ({
      id: String(i + 1),
      name: `Day ${i + 1} of every month`
    })),
    { id: "31", name: "Last Day of month" }
  ];

  const hourOptions = [
    { id: "6", name: "06:00 AM" },
    { id: "7", name: "07:00 AM" },
    { id: "8", name: "08:00 AM" },
    { id: "9", name: "09:00 AM" },
    { id: "10", name: "10:00 AM" },
    { id: "11", name: "11:00 AM" },
    { id: "12", name: "12:00 PM (Noon)" },
    { id: "13", name: "01:00 PM" },
    { id: "14", name: "02:00 PM" },
    { id: "15", name: "03:00 PM" },
    { id: "16", name: "04:00 PM" },
    { id: "17", name: "05:00 PM" },
    { id: "18", name: "06:00 PM (18:00 IST)" },
    { id: "19", name: "07:00 PM" },
    { id: "20", name: "08:00 PM" },
    { id: "21", name: "09:00 PM" },
    { id: "22", name: "10:00 PM" },
    { id: "23", name: "11:00 PM" },
    { id: "0", name: "12:00 AM (Midnight)" }
  ];

  const modalFooter = activeTab === "generate" ? (
    <div className="flex justify-between items-center w-full">
      <button
        type="button"
        onClick={handleResetPayrollData}
        disabled={resetting || generating}
        className="px-3.5 py-1.5 text-xs rounded font-semibold bg-red-600 hover:bg-red-700 text-white flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-50"
        title="Reset all generated payroll records to start fresh from January 2026"
      >
        <RotateCcw size={14} /> {resetting ? "Resetting..." : "Reset All Payroll Data"}
      </button>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onClose}
          className={`px-4 py-1.5 text-sm rounded font-medium ${
            theme === "emerald"
              ? "bg-gray-200 text-gray-800 hover:bg-gray-300"
              : theme === "purple"
              ? "bg-gray-200 text-gray-800 hover:bg-gray-300"
              : "bg-gray-700 text-gray-200 hover:bg-gray-600"
          }`}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className={`px-5 py-1.5 text-sm rounded font-semibold flex items-center gap-2 ${
            theme === "emerald"
              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
              : theme === "purple"
              ? "bg-[#6448AE] hover:bg-[#6E55B6] text-white"
              : "bg-indigo-600 hover:bg-indigo-500 text-white"
          } disabled:opacity-50`}
        >
          {generating ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              Generating Payroll...
            </>
          ) : (
            <>
              <Zap size={16} /> Generate Payroll Now
            </>
          )}
        </button>
      </div>
    </div>
  ) : (
    <>
      <button
        type="button"
        onClick={onClose}
        className={`px-4 py-1.5 text-sm rounded font-medium ${
          theme === "emerald"
            ? "bg-gray-200 text-gray-800 hover:bg-gray-300"
            : theme === "purple"
            ? "bg-gray-200 text-gray-800 hover:bg-gray-300"
            : "bg-gray-700 text-gray-200 hover:bg-gray-600"
        }`}
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={handleSaveSettings}
        disabled={savingSettings}
        className={`px-5 py-1.5 text-sm rounded font-semibold flex items-center gap-2 ${
          theme === "emerald"
            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
            : theme === "purple"
            ? "bg-[#6448AE] hover:bg-[#6E55B6] text-white"
            : "bg-indigo-600 hover:bg-indigo-500 text-white"
        } disabled:opacity-50`}
      >
        {savingSettings ? "Saving Settings..." : "Save Settings"}
      </button>
    </>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Auto-Generate Payroll"
      footer={modalFooter}
    >
      <div className="flex flex-col gap-4">
        
        {/* TAB NAVIGATION */}
        <div className={`flex border-b pb-2 gap-4 text-xs font-semibold ${
          theme === "emerald"
            ? "border-emerald-200"
            : theme === "purple"
            ? "border-gray-200"
            : "border-gray-700"
        }`}>
          <button
            type="button"
            onClick={() => setActiveTab("generate")}
            className={`pb-1.5 flex items-center gap-1.5 border-b-2 transition-colors ${
              activeTab === "generate"
                ? theme === "emerald" ? "border-emerald-600 text-emerald-700 font-bold" : theme === "purple" ? "border-[#6448AE] text-[#6448AE] font-bold" : "border-indigo-400 text-indigo-400 font-bold"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <Zap size={14} /> On-Demand Bulk Generate
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`pb-1.5 flex items-center gap-1.5 border-b-2 transition-colors ${
              activeTab === "settings"
                ? theme === "emerald" ? "border-emerald-600 text-emerald-700 font-bold" : theme === "purple" ? "border-[#6448AE] text-[#6448AE] font-bold" : "border-indigo-400 text-indigo-400 font-bold"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <Settings size={14} /> Scheduled Date Settings
          </button>
        </div>

        {/* TAB CONTENT */}
        {activeTab === "generate" ? (
          <div className="space-y-4">
            <div className={`p-3 rounded text-xs leading-relaxed ${
              theme === "emerald"
                ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                : theme === "purple"
                ? "bg-purple-50 border border-purple-200 text-purple-900"
                : "bg-gray-800 border border-gray-700 text-gray-300"
            }`}>
              ⚡ Running this will fetch all active employees, calculate their base salary, allowances, and custom deductions, and create the monthly payroll automatically.
            </div>

            {/* MONTH & YEAR DROPDOWNS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SearchableSelect
                label="Payroll Month"
                options={monthOptions}
                value={selectedMonth}
                onChange={(val) => setSelectedMonth(val)}
                placeholder="Select Month"
                dropdownHeight="max-h-60"
                required
              />
              <SearchableSelect
                label="Payroll Year"
                options={yearOptions}
                value={selectedYear}
                onChange={(val) => setSelectedYear(val)}
                placeholder="Select Year"
                dropdownHeight="max-h-60"
                required
              />
            </div>

            {/* PAYMENT DATE & DESCRIPTION */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputField
                label="Payment Date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
              />
              <InputField
                label="Payroll Description"
                placeholder={`Monthly Payroll for ${selectedMonth} ${selectedYear}`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* DISBURSEMENT BANK DROPDOWN */}
            <SearchableSelect
              label="Disbursement Cash / Bank Account"
              options={bankOptions}
              value={selectedBankId}
              onChange={(val) => setSelectedBankId(val)}
              placeholder="Select Cash / Bank Account"
            />

            {/* ATTENDANCE CALCULATION CHECKBOX */}
            <div className={`flex items-center justify-between p-3 border rounded ${
              theme === "emerald"
                ? "bg-emerald-50/50 border-emerald-200"
                : theme === "purple"
                ? "bg-purple-50/50 border-purple-200"
                : "bg-gray-800 border-gray-700"
            }`}>
              <div>
                <div className="font-semibold text-xs text-gray-800 dark:text-gray-200">Attendance-Based Salary Calculation</div>
                <div className="text-[11px] text-gray-500 dark:text-gray-400">Calculate salary according to actual check-in days (Loss of Pay for absent days)</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={useAttendance}
                  onChange={(e) => setUseAttendance(e.target.checked)}
                  className="sr-only peer"
                />
                <div className={`w-9 h-5 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${
                  theme === "emerald" ? "peer-checked:bg-emerald-600" : theme === "purple" ? "peer-checked:bg-[#6448AE]" : "peer-checked:bg-indigo-600"
                }`}></div>
              </label>
            </div>

            {/* SEND EMAIL CHECKBOX */}
            <div className={`flex items-center justify-between p-3 border rounded ${
              theme === "emerald"
                ? "bg-emerald-50/50 border-emerald-200"
                : theme === "purple"
                ? "bg-purple-50/50 border-purple-200"
                : "bg-gray-800 border-gray-700"
            }`}>
              <div>
                <div className="font-semibold text-xs text-gray-800 dark:text-gray-200">Email Payslips Immediately</div>
                <div className="text-[11px] text-gray-500 dark:text-gray-400">Send salary slips directly to employees with registered email addresses</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="sr-only peer"
                />
                <div className={`w-9 h-5 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${
                  theme === "emerald" ? "peer-checked:bg-emerald-600" : theme === "purple" ? "peer-checked:bg-[#6448AE]" : "peer-checked:bg-indigo-600"
                }`}></div>
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className={`p-3 rounded text-xs leading-relaxed ${
              theme === "emerald"
                ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                : theme === "purple"
                ? "bg-purple-50 border border-purple-200 text-purple-900"
                : "bg-gray-800 border border-gray-700 text-gray-300"
            }`}>
              📅 Scheduled auto-payroll runs automatically in the background on your chosen day of every month without requiring manual action.
            </div>

            {/* SCHEDULED TOGGLE */}
            <div className={`flex items-center justify-between p-3 border rounded ${
              theme === "emerald"
                ? "bg-emerald-50 border-emerald-200"
                : theme === "purple"
                ? "bg-gray-50 border-gray-200"
                : "bg-gray-800 border-gray-700"
            }`}>
              <div>
                <div className="font-bold text-sm">Enable Scheduled Auto-Payroll</div>
                <div className="text-xs opacity-75">Automatically generate monthly payroll on a specific day</div>
              </div>
              <button
                type="button"
                onClick={() => setIsAutoEnabled(!isAutoEnabled)}
                className={`w-12 h-6 rounded-full transition-colors relative flex items-center px-0.5 ${
                  isAutoEnabled
                    ? theme === "emerald" ? "bg-emerald-600" : theme === "purple" ? "bg-[#6448AE]" : "bg-indigo-600"
                    : "bg-gray-400"
                }`}
              >
                <div
                  className={`w-5 h-5 bg-white rounded-full transition-transform transform ${
                    isAutoEnabled ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* ATTENDANCE CALCULATION TOGGLE IN SETTINGS */}
            <div className={`flex items-center justify-between p-3 border rounded ${
              theme === "emerald"
                ? "bg-emerald-50 border-emerald-200"
                : theme === "purple"
                ? "bg-gray-50 border-gray-200"
                : "bg-gray-800 border-gray-700"
            }`}>
              <div>
                <div className="font-bold text-sm">Attendance-Based Salary Calculation</div>
                <div className="text-xs opacity-75">Prorate monthly salary based on employee check-in records in Attendance</div>
              </div>
              <button
                type="button"
                onClick={() => setSettingsUseAttendance(!settingsUseAttendance)}
                disabled={!isAutoEnabled}
                className={`w-12 h-6 rounded-full transition-colors relative flex items-center px-0.5 disabled:opacity-40 ${
                  settingsUseAttendance
                    ? theme === "emerald" ? "bg-emerald-600" : theme === "purple" ? "bg-[#6448AE]" : "bg-indigo-600"
                    : "bg-gray-400"
                }`}
              >
                <div
                  className={`w-5 h-5 bg-white rounded-full transition-transform transform ${
                    settingsUseAttendance ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* AUTO EMAIL TOGGLE */}
            <div className={`flex items-center justify-between p-3 border rounded ${
              theme === "emerald"
                ? "bg-emerald-50 border-emerald-200"
                : theme === "purple"
                ? "bg-gray-50 border-gray-200"
                : "bg-gray-800 border-gray-700"
            }`}>
              <div>
                <div className="font-bold text-sm">Auto-Email Payslips to Employees</div>
                <div className="text-xs opacity-75">Automatically dispatch email payslips when scheduled payroll completes</div>
              </div>
              <button
                type="button"
                onClick={() => setAutoEmailPayslip(!autoEmailPayslip)}
                disabled={!isAutoEnabled}
                className={`w-12 h-6 rounded-full transition-colors relative flex items-center px-0.5 disabled:opacity-40 ${
                  autoEmailPayslip
                    ? theme === "emerald" ? "bg-emerald-600" : theme === "purple" ? "bg-[#6448AE]" : "bg-indigo-600"
                    : "bg-gray-400"
                }`}
              >
                <div
                  className={`w-5 h-5 bg-white rounded-full transition-transform transform ${
                    autoEmailPayslip ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* SCHEDULED DAY DROPDOWN */}
            <SearchableSelect
              label="Scheduled Day of Month"
              options={dayOptions}
              value={executionDay}
              onChange={(val) => setExecutionDay(val)}
              placeholder="Select Day"
              dropdownHeight="max-h-60"
              disabled={!isAutoEnabled}
            />

            {/* SCHEDULED HOUR DROPDOWN */}
            <SearchableSelect
              label="Scheduled Time of Day"
              options={hourOptions}
              value={executionHour}
              onChange={(val) => setExecutionHour(val)}
              placeholder="Select Time"
              dropdownHeight="max-h-60"
              disabled={!isAutoEnabled}
            />

            {/* DEFAULT BANK DROPDOWN */}
            <SearchableSelect
              label="Default Disbursement Account"
              options={bankOptions}
              value={defaultBankId}
              onChange={(val) => setDefaultBankId(val)}
              placeholder="Select Default Bank Account"
              dropdownHeight="max-h-60"
              disabled={!isAutoEnabled}
            />
          </div>
        )}

      </div>
    </BaseModal>
  );
};

export default AutoPayrollModal;
