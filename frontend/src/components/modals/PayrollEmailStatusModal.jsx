import React, { useEffect, useState, useRef } from "react";
import { Mail, RefreshCw, Send, AlertTriangle, CheckCircle, Clock, AlertCircle, XCircle } from "lucide-react";
import BaseModal from "./BaseModal";
import { getPayrollEmailStatusApi, sendPayrollEmailsApi, retryPayrollEmailApi } from "../../services/allAPI";
import { showSuccessToast, showErrorToast } from "../../utils/notificationUtils";
import { useTheme } from "../../context/ThemeContext";

const PayrollEmailStatusModal = ({ isOpen, onClose, payrollId, payrollNumber }) => {
  const { theme } = useTheme();

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [data, setData] = useState({
    summary: { total: 0, sent: 0, pending: 0, failed: 0, skipped: 0 },
    logs: []
  });
  const pollTimerRef = useRef(null);

  useEffect(() => {
    if (isOpen && payrollId) {
      fetchStatus();
    }
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [isOpen, payrollId]);

  // Polling if there are pending items
  useEffect(() => {
    if (data.summary.pending > 0 && isOpen) {
      if (!pollTimerRef.current) {
        pollTimerRef.current = setInterval(() => {
          fetchStatus(false);
        }, 3000);
      }
    } else {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    }
  }, [data.summary.pending, isOpen]);

  const fetchStatus = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await getPayrollEmailStatusApi(payrollId);
      if (res.status === 200 && res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error("Error fetching email delivery status", err);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  const handleSendOrResendAll = async () => {
    try {
      setActionLoading(true);
      const res = await sendPayrollEmailsApi(payrollId);
      if (res.status === 200) {
        showSuccessToast(res.data?.message || "Email dispatch started in background.");
        fetchStatus(false);
      }
    } catch (err) {
      console.error("Error sending emails:", err);
      showErrorToast("Failed to initiate email dispatch.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRetryItem = async (queueId) => {
    try {
      setActionLoading(true);
      const res = await retryPayrollEmailApi(queueId, { payrollId });
      if (res.status === 200) {
        showSuccessToast("Retry queued successfully.");
        fetchStatus(false);
      }
    } catch (err) {
      console.error("Error retrying email:", err);
      showErrorToast("Failed to retry email dispatch.");
    } finally {
      setActionLoading(false);
    }
  };

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    }).format(Number(val) || 0);
  };

  const renderStatusBadge = (status) => {
    switch (status) {
      case "Sent":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
            <CheckCircle size={12} /> Sent
          </span>
        );
      case "Pending":
      case "Processing":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 animate-pulse">
            <Clock size={12} /> Sending...
          </span>
        );
      case "Failed":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300">
            <XCircle size={12} /> Failed
          </span>
        );
      case "Skipped_No_Email":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400">
            <AlertCircle size={12} /> No Email
          </span>
        );
    }
  };

  const summary = data.summary || { total: 0, sent: 0, pending: 0, failed: 0, skipped: 0 };

  const footerContent = (
    <div className="flex items-center justify-between w-full">
      <div className="text-xs text-gray-500">
        {summary.pending > 0 ? (
          <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
            <RefreshCw size={12} className="animate-spin" /> Live updating...
          </span>
        ) : (
          <span>Total {summary.total} payslips tracked</span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => fetchStatus(true)}
          disabled={loading || actionLoading}
          className={`p-2 rounded text-xs font-medium border flex items-center gap-1.5 transition-colors ${
            theme === "emerald"
              ? "bg-gray-100 hover:bg-gray-200 border-gray-300 text-gray-700"
              : theme === "purple"
              ? "bg-gray-100 hover:bg-gray-200 border-gray-300 text-gray-700"
              : "bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-200"
          }`}
          title="Refresh Delivery Status"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        </button>

        <button
          type="button"
          onClick={handleSendOrResendAll}
          disabled={actionLoading || loading}
          className={`px-4 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm ${
            theme === "emerald"
              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
              : theme === "purple"
              ? "bg-[#6448AE] hover:bg-[#6E55B6] text-white"
              : "bg-indigo-600 hover:bg-indigo-500 text-white"
          } disabled:opacity-50`}
        >
          <Send size={13} /> {summary.total === 0 ? "Dispatch Payslips" : "Resend to All"}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 text-xs font-medium rounded bg-gray-200 hover:bg-gray-300 text-gray-800 dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-gray-200"
        >
          Close
        </button>
      </div>
    </div>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Payslip Email Delivery - ${payrollNumber || `Payroll #${payrollId}`}`}
      footer={footerContent}
    >
      <div className="flex flex-col gap-4">
        {/* STATS SUMMARY CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className={`p-3 rounded-lg border text-center ${
            theme === "emerald" ? "bg-emerald-50/70 border-emerald-200" : theme === "purple" ? "bg-purple-50/70 border-purple-200" : "bg-gray-800/80 border-gray-700"
          }`}>
            <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400">Successfully Sent</div>
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{summary.sent}</div>
          </div>

          <div className={`p-3 rounded-lg border text-center ${
            theme === "emerald" ? "bg-emerald-50/70 border-emerald-200" : theme === "purple" ? "bg-purple-50/70 border-purple-200" : "bg-gray-800/80 border-gray-700"
          }`}>
            <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400">In Progress / Pending</div>
            <div className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-0.5">{summary.pending}</div>
          </div>

          <div className={`p-3 rounded-lg border text-center ${
            theme === "emerald" ? "bg-emerald-50/70 border-emerald-200" : theme === "purple" ? "bg-purple-50/70 border-purple-200" : "bg-gray-800/80 border-gray-700"
          }`}>
            <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400">Failed Attempts</div>
            <div className="text-xl font-bold text-red-600 dark:text-red-400 mt-0.5">{summary.failed}</div>
          </div>

          <div className={`p-3 rounded-lg border text-center ${
            theme === "emerald" ? "bg-emerald-50/70 border-emerald-200" : theme === "purple" ? "bg-purple-50/70 border-purple-200" : "bg-gray-800/80 border-gray-700"
          }`}>
            <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400">Skipped (No Email)</div>
            <div className="text-xl font-bold text-gray-600 dark:text-gray-400 mt-0.5">{summary.skipped}</div>
          </div>
        </div>

        {/* LOGS TABLE */}
        <div className="border rounded-lg overflow-hidden border-gray-200 dark:border-gray-700">
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className={`sticky top-0 z-10 border-b font-semibold ${
                theme === "emerald"
                  ? "bg-emerald-100/90 text-emerald-900 border-emerald-200"
                  : theme === "purple"
                  ? "bg-purple-100/90 text-purple-900 border-purple-200"
                  : "bg-gray-800 text-gray-200 border-gray-700"
              }`}>
                <tr>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Email Address</th>
                  <th className="py-2.5 px-3 text-right">Net Salary</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {data.logs.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="text-center py-8 text-gray-400 text-xs">
                      {loading ? "Loading email status..." : "No email dispatch records found for this payroll. Click 'Dispatch Payslips' above to send."}
                    </td>
                  </tr>
                ) : (
                  data.logs.map((item) => (
                    <tr key={item.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                      <td className="py-2.5 px-3 font-medium text-gray-800 dark:text-gray-200">
                        {item.employeeName}
                      </td>
                      <td className="py-2.5 px-3 text-gray-600 dark:text-gray-400 font-mono text-[11px]">
                        {item.employeeEmail || <span className="text-gray-400 italic">None</span>}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-gray-800 dark:text-gray-200">
                        {formatCurrency(item.netSalary)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex flex-col items-center gap-0.5">
                          {renderStatusBadge(item.status)}
                          {item.errorMessage && (
                            <span className="text-[10px] text-red-500 max-w-[140px] truncate" title={item.errorMessage}>
                              {item.errorMessage}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {item.status === "Failed" && (
                          <button
                            type="button"
                            onClick={() => handleRetryItem(item.id)}
                            disabled={actionLoading}
                            className="px-2 py-1 text-[10px] font-semibold rounded bg-red-100 hover:bg-red-200 text-red-700 dark:bg-red-900/30 dark:hover:bg-red-900/50 dark:text-red-300 transition-colors"
                          >
                            Retry
                          </button>
                        )}
                        {item.status === "Sent" && (
                          <span className="text-[10px] text-gray-400">
                            {item.sentDate ? new Date(item.sentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Delivered'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </BaseModal>
  );
};

export default PayrollEmailStatusModal;
