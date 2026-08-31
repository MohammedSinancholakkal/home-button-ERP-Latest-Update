import SortableHeader from "./SortableHeader";
import { useTheme } from "../context/ThemeContext";
import { Search, Plus, RefreshCw, List, ArchiveRestore, Filter } from "lucide-react";
import { useState } from "react"; // ADDED
import toast from "react-hot-toast"; // ADDED
import Pagination from "./Pagination";

const MasterTable = ({
  columns,
  data,
  inactiveData,
  showInactive,
  sortConfig,
  onSort,
  onRowClick,
  search,
  onSearch,
  onCreate,
  createLabel = "Create New",
  onRefresh,
  onColumnSelector,
  onToggleInactive,
  permissionCreate = true,
  customActions,
  page,
  setPage,
  limit,
  setLimit,
  total,
  children,
}) => {
  const { theme } = useTheme();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const handleRefresh = async () => {
    if (onRefresh) {
      if (isRefreshing) return;
      setIsRefreshing(true);
      try {
        // Run refresh and minimum timer (1s for 360 spin) in parallel
        const minSpin = new Promise(resolve => setTimeout(resolve, 1000));
        await Promise.all([onRefresh(), minSpin]);
        
        toast.success("Refreshed");
      } catch (error) {
        console.error("Refresh error:", error);
      } finally {
        setIsRefreshing(false);
      }
    }
  };

  const renderRow = (item, index, isInactive = false) => (
    <tr
      key={isInactive ? `inactive-${item.id}` : item.id}
      className={`
        cursor-pointer rounded shadow-sm border-b transition-colors
        ${
          isInactive
            ? `line-through bg-[#9CA3AF] text-white hover:bg-[#A0AEC0]`
            : `${
                theme === "emerald"
                  ? `bg-gradient-to-r from-emerald-50 to-white hover:from-emerald-200 hover:to-white text-gray-900 border-emerald-300`
                  : theme === "purple"
                  ? "bg-white text-gray-900 border border-gray-200 shadow-sm hover:shadow-md transition-shadow hover:bg-gray-50 my-1"
                  : `bg-gray-900 hover:bg-gray-800 text-white border-b border-white`
              }`
        }
      `}
      onClick={() => onRowClick && onRowClick(item, isInactive)}
    >
      {columns.map((col) => (
        <td
          key={col.key}
          className={`px-4 py-1 text-left whitespace-nowrap ${
            theme === "emerald" && !isInactive ? "border-b border-emerald-200" : ""
          } ${col.className || ""}`}
        >
          {col.render ? col.render(item) : item[col.key]}
        </td>
      ))}
    </tr>
  );

  return (
    <div className="w-full flex flex-col gap-4 flex-1 min-h-0">
      {/* ACTION BAR */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-1">
        {/* Search */}
        <div
          className={`flex items-center px-2 py-1.5 rounded-md border w-full sm:w-60 ${
            theme === "emerald"
              ? "bg-gray-100 border-emerald-500"
              : theme === "purple"
              ? "bg-white border-gray-300 focus-within:border-gray-500 transition-colors"
              : "bg-gray-700 border-gray-600"
          }`}
        >
          <Search
            size={16}
            className={theme === "emerald" ? "text-gray-500" : theme === "purple" ? "text-gray-400" : "text-gray-300"}
          />
          <input
            type="text"
            placeholder="search..."
            value={search || ""}
            onChange={(e) => onSearch && onSearch(e.target.value)}
            className={`bg-transparent outline-none pl-2 w-full text-sm ${
              theme === "emerald"
                ? "text-gray-900 placeholder-gray-500"
                : theme === "purple"
                ? "text-gray-900 placeholder-gray-400"
                : "text-gray-200 placeholder-gray-500"
            }`}
          />
        </div>

        {/* Create Button */}
        {onCreate && permissionCreate && (
          <button
            onClick={onCreate}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-sm ${
              theme === "emerald"
                ? "bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700"
                : theme === "purple"
                ? "bg-[#6448AE] text-white border-[#6448AE] hover:bg-[#6E55B6]"
                : "bg-gray-700 border-gray-600 text-white hover:bg-gray-600"
            }`}
          >
            <Plus size={16} /> {createLabel}
          </button>
        )}

        {/* Custom Actions */}
        {customActions}

        {/* Refresh Button */}
        {onRefresh && (
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className={`p-1.5 rounded-md border text-sm  ${
              theme === "emerald"
                ? "bg-emerald-600 border-emerald-700 hover:bg-emerald-700 text-white"
                : theme === "purple"
                ? "bg-[#6448AE] border-[#6448AE] hover:bg-[#6E55B6] text-white"
                : "bg-gray-700 border-gray-600 hover:bg-gray-600"
            }`}
          >
            <RefreshCw
              size={16}
              className={`${theme === "emerald" ? "text-white" : theme === "purple" ? "text-white" : "text-blue-400"} ${isRefreshing ? "animate-spin" : ""}`}
            />
          </button>
        )}

        {/* Column Selector */}
        {onColumnSelector && (
          <button
            onClick={onColumnSelector}
            className={`p-1.5 rounded-md border ${
              theme === "emerald"
                ? "bg-emerald-600 border-emerald-700 hover:bg-emerald-700 text-white"
                : theme === "purple"
                ? "bg-[#6448AE] border-[#6448AE] hover:bg-[#6E55B6] text-white"
                : "bg-gray-700 border-gray-600 hover:bg-gray-600"
            }`}
          >
            <List
              size={16}
              className={theme === "emerald" ? "text-white" : theme === "purple" ? "text-white" : "text-blue-300"}
            />
          </button>
        )}

        {/* Inactive Toggle */}
        {onToggleInactive && (
          <button
            onClick={onToggleInactive}
            className={`p-1.5 rounded-md border flex items-center gap-1  ${
              theme === "emerald"
                ? "bg-emerald-600 border-emerald-700 hover:bg-emerald-700 text-white"
                : theme === "purple"
                ? "bg-[#6448AE] border-[#6448AE] hover:bg-[#6E55B6] text-white"
                : "bg-gray-700 border-gray-600 hover:bg-gray-600"
            }`}
          >
            <ArchiveRestore
              size={16}
              className={theme === "emerald" ? "text-white" : theme === "purple" ? "text-white" : "text-yellow-300"}
            />
            <span
              className={`text-xs opacity-80 ${
                theme === "emerald" ? "text-white" : theme === "purple" ? "text-white" : "text-white"
              }`}
            >
              Inactive
            </span>
          </button>
        )}

        {/* Filter Toggle - Only show if filters (children) are provided */}
        {children && (
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`p-1.5 rounded-md border flex items-center gap-1 transition-all lg:hidden ${
              showFilters 
                ? (theme === 'emerald' ? 'bg-emerald-100 border-emerald-500 text-emerald-800' : theme === 'purple' ? 'bg-purple-100 border-[#6448AE] text-[#6448AE]' : 'bg-gray-600 border-gray-400 text-white')
                : (theme === 'emerald' ? 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700' : theme === 'purple' ? 'bg-[#6448AE] border-[#6448AE] hover:bg-[#6E55B6] text-white' : 'bg-gray-700 border-gray-600 text-white hover:bg-gray-600')
            }`}
            title={showFilters ? "Hide Filters" : "Show Filters"}
          >
            <Filter size={16} />
            <span className="text-xs font-medium">Filters</span>
          </button>
        )}

      </div>

      {children && (
        <div className={`${showFilters ? 'block' : 'hidden'} lg:block animate-fadeIn`}>
          {children}
        </div>
      )}

      <div className="w-full overflow-auto flex-1 rounded-lg scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-transparent">
        <table 
          style={{ 
            minWidth: `${
              columns.length > 6 
                ? 900 + (columns.length - 6) * 200 
                : 250 + Math.max(0, columns.length - 2) * 100
            }px` 
          }}
          className="text-left border-separate border-spacing-y-1 text-sm w-auto"
        >
          <thead
            className={`sticky top-0 z-10 ${
              theme === "emerald" ? "bg-emerald-700 text-white" : theme === "purple" ? "bg-[#6448AE] text-white" : "bg-gray-900 text-white"
            }`}
          >
            <tr>
              {columns.map((col) =>
                col.sortable ? (
                  <SortableHeader
                    key={col.key}
                    label={col.label}
                    sortOrder={sortConfig?.key === col.key ? sortConfig.direction : null}
                    onClick={() => onSort && onSort(col.key)}
                  />
                ) : (
                  <th key={col.key} className="px-4 py-1 border-b border-white text-left whitespace-nowrap">
                    {col.label}
                  </th>
                )
              )}
            </tr>
          </thead>

          <tbody>
            {!data?.length && !showInactive && (
              <tr>
                <td colSpan={columns.length} className="text-center py-4 text-gray-400">
                  No records found
                </td>
              </tr>
            )}
            
            {data?.map((item, index) => renderRow(item, index, false))}
            
            {showInactive && inactiveData?.map((item, index) => renderRow(item, index, true))}
          </tbody>
        </table>
      </div>


      {/* PAGINATION */}
      {limit && (
         <Pagination
            page={page}
            setPage={setPage}
            limit={limit}
            setLimit={setLimit}
            total={total || 0}
            onRefresh={onRefresh}
         />
      )}
    </div>
  );
};

export default MasterTable;
