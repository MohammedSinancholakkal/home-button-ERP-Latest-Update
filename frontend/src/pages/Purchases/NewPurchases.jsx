// src/pages/purchases/NewPurchase.jsx
import React, { useEffect, useState } from "react";
import SearchableSelect from "../../components/SearchableSelect";
import {
  Save,
  Plus,
  Trash2,
  ArrowLeft,
  Star,
  Check,
  X,
  Edit,
  ArchiveRestore,
  Pencil
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import PageLayout from "../../layout/PageLayout";
import toast from "react-hot-toast";
import { showConfirmDialog, showDeleteConfirm, showRestoreConfirm, showSuccessToast, showErrorToast, showLoadingToast, dismissToast } from "../../utils/notificationUtils";
import { hasPermission } from "../../utils/permissionUtils";
import { PERMISSIONS } from "../../constants/permissions";
import AddModal from "../../components/modals/AddModal";
import ContentCard from "../../components/ContentCard";
import InputField from "../../components/InputField";

// APIs
import {
  getSuppliersApi,
  getBanksApi, // For Payment Account
  getBrandsApi,
  getProductsApi,
  addPurchaseApi,
  addBrandApi, // Quick create brand
  addSupplierApi,
  addProductApi,
  getUnitsApi,
  getCategoriesApi,
  getPurchaseByIdApi,
  updatePurchaseApi,
  deletePurchaseApi,
  restorePurchaseApi,
  getTaxTypesApi,
  searchSupplierApi,
  searchBrandApi,
  searchProductApi,
  updateBrandApi,
  searchPurchaseApi
} from "../../services/allAPI";
import { useDashboard } from "../../context/DashboardContext";
import { useParams, useLocation } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext";

const NewPurchase = () => {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams(); // Get ID from URL
  const { invalidateDashboard } = useDashboard();
  const userData = JSON.parse(localStorage.getItem("user"));
  const userId = userData?.userId || userData?.id || userData?.Id;

  // Inactive View State
  const [inactiveView, setInactiveView] = useState(false);

  useEffect(() => {
    if (location.state && location.state.isInactive) {
      setInactiveView(true);
    }
  }, [location.state]);

  // --- TOP SECTION STATE ---
  const [supplier, setSupplier] = useState("");
  const [paymentAccount, setPaymentAccount] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [purchaseOrderNo, setPurchaseOrderNo] = useState("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [date, setDate] = useState(new Date().toLocaleString("en-CA", { timeZone: "Asia/Kolkata" }).split(",")[0]);
  const [taxTypeId, setTaxTypeId] = useState("");

  // --- DROPDOWN DATA ---
  const [suppliersList, setSuppliersList] = useState([]);
  const [banksList, setBanksList] = useState([]);
  const [brandsList, setBrandsList] = useState([]);
  const [productsList, setProductsList] = useState([]);
  const [taxTypesList, setTaxTypesList] = useState([]);

  // --- LINE ITEMS STATE ---
  const [rows, setRows] = useState([]);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState(null);

  // --- MODAL ITEM STATE ---
  const [newItem, setNewItem] = useState({
    brandId: "",
    brandName: "",
    productId: "",
    productName: "",
    description: "",
    unitId: "",
    unitName: "",
    quantity: 0,
    unitPrice: 0,
    discount: 0,
    taxPercentage: 0,
    total: 0
  });

  // --- QUICK CREATE BRAND MODAL STATE ---
  const [isBrandModalOpen, setIsBrandModalOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [newBrandDescription, setNewBrandDescription] = useState("");
  const [editBrandId, setEditBrandId] = useState(null);

  // --- BOTTOM SECTION STATE ---
  const [globalDiscount, setGlobalDiscount] = useState(0);
  const [shippingCost, setShippingCost] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [noTax, setNoTax] = useState(false);
  const [loading, setLoading] = useState(false);
  const [details, setDetails] = useState("");

  const [igstRate, setIgstRate] = useState(0);
  const [cgstRate, setCgstRate] = useState(0);
  const [sgstRate, setSgstRate] = useState(0);

  // --- CALCULATED VALUES ---
  const [netTotal, setNetTotal] = useState(0);
  const [totalDiscount, setTotalDiscount] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);
  const [dueAmount, setDueAmount] = useState(0);
  const [changeAmount, setChangeAmount] = useState(0);

  // --- INITIAL DATA LOADING ---
  useEffect(() => {
    fetchSuppliers();
    fetchBanks();
    fetchBrands();
    fetchProducts();
    fetchTaxTypes();
  }, []);

  // --- HANDLE RETURN FROM NEW SUPPLIER ---
  useEffect(() => {
    if (location.state?.newSupplierId) {
      const newId = location.state.newSupplierId;
      getSuppliersApi(1, 1000).then(res => {
         if(res.status === 200) {
             const list = res.data.records || [];
             setSuppliersList(list);
             if(list.find(s => String(s.id) === String(newId))) {
                 setSupplier(newId);
             }
         }
      });
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // --- FETCH PURCHASE FOR EDIT ---
  useEffect(() => {
    if (id) {
      fetchPurchaseDetails(id);
    }
  }, [id]);



  const fetchPurchaseDetails = async (purchaseId) => {
    try {
      const res = await getPurchaseByIdApi(purchaseId);
      if (res.status === 200) {
        const { purchase, details } = res.data;
        
        setSupplier(purchase.SupplierId);

        // Patch suppliersList if inactive supplier is missing
        const sId = purchase.SupplierId;
        const sName = purchase.SupplierName || purchase.supplierName || purchase.companyName || purchase.CompanyName;
        
        if (sId && sName) {
            setSuppliersList(prev => {
                if (!prev.find(s => String(s.id) === String(sId))) {
                    return [...prev, { id: sId, companyName: sName }];
                }
                return prev;
            });
        }

        setPaymentAccount(purchase.PaymentAccount);
        setPaymentAccount(purchase.PaymentAccount);
        // Check for auto-generated InvoiceNo pattern (PUR-YYYYMMDDHHmmss)
        let invNo = purchase.InvoiceNo || "";
        // Basic check: Starts with PUR- and has length of 18 (PUR- + 14 digits)
        // Or just broader check for PUR-20...
        if (invNo.match(/^PUR-\d{14}$/)) {
            invNo = ""; 
        }
        setInvoiceNo(invNo);
        setPurchaseOrderNo(purchase.PurchaseOrderNo || "");
        setVehicleNo(purchase.VehicleNo || "");
        setDate(purchase.Date.split('T')[0]);
        setGlobalDiscount(purchase.Discount);
        setShippingCost(purchase.ShippingCost);
        setPaidAmount(purchase.PaidAmount);
        setNoTax(purchase.NoTax === 1);
        setDetails(purchase.Details);

        setTaxTypeId(purchase.TaxTypeId || "");
        setIgstRate(purchase.IGSTRate || 0);
        setCgstRate(purchase.CGSTRate || 0);
        setSgstRate(purchase.SGSTRate || 0);

        // Map details to rows
        const mappedRows = details.map(d => ({
          productId: d.productId,
          productName: d.productName,
          description: d.Description,
          unitId: d.unitId,
          unitName: d.unitName,
          quantity: d.Quantity,
          unitPrice: d.UnitPrice,
          discount: d.Discount,
          total: d.Total,
          brandId: d.brandId || d.BrandId
        }));
        setRows(mappedRows);
      }
    } catch (error) {
      console.error("Error fetching purchase details", error);
      toast.error("Failed to load purchase details");
    }
  };

  const fetchSuppliers = async () => {
    try {
      const res = await getSuppliersApi(1, 1000);
      if (res.status === 200) setSuppliersList(res.data.records || []);
    } catch (error) {
      console.error("Error fetching suppliers", error);
    }
  };

  const fetchBanks = async () => {
    try {
      const res = await getBanksApi(1, 1000);
      if (res.status === 200) setBanksList(res.data.records || []);
    } catch (error) {
      console.error("Error fetching banks", error);
    }
  };

  const fetchBrands = async () => {
    try {
      const res = await getBrandsApi(1, 1000);
      if (res.status === 200) setBrandsList(res.data.records || []);
    } catch (error) {
      console.error("Error fetching brands", error);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await getProductsApi(1, 1000);
      if (res.status === 200) setProductsList(res.data.records || []);
    } catch (error) {
      console.error("Error fetching products", error);
    }
  };

  // --- SYNC ROWS WITH UPDATED PRODUCTS ---
  // Fixes issue where returning from "Edit Product" showed old product name in table
  useEffect(() => {
      if (productsList.length > 0) {
          setRows(prevRows => {
              if (prevRows.length === 0) return prevRows;
              
              let changed = false;
              const newRows = prevRows.map(row => {
                  const product = productsList.find(p => String(p.id) === String(row.productId));
                  if (product) {
                      let rowChanged = false;
                      const updates = {};
                      
                      // Check Product Name
                      if (product.ProductName !== row.productName) {
                          updates.productName = product.ProductName;
                          rowChanged = true;
                      }
                      
                      // Check Unit Name (if unitId matches)
                      // Note: UnitId might also change if product unit changed, but that's complex. 
                      // Let's just update name if IDs match.
                      if (String(product.UnitId) === String(row.unitId)) {
                           // We need to look up Unit Name. 
                           // Actually productsList items might have unitName derived or joined.
                           // The API response lines 698+ in NewPurchases shows we normalize it.
                           // But here we are using the raw list from getProductsApi(1,1000)
                           // which usually contains joined UnitName/BrandName if backend supports it
                           // or we might need to rely on what's available.
                           // Let's stick to ProductName for now as requested.
                      }

                      if (rowChanged) {
                          changed = true;
                          return { ...row, ...updates };
                      }
                  }
                  return row;
              });
              
              return changed ? newRows : prevRows;
          });
      }
  }, [productsList]);

  const fetchTaxTypes = async () => {
    try {
      const res = await getTaxTypesApi(1, 1000);
      if (res.status === 200) {
         // Normalize to match NewSales logic
         const list = res.data.records.map(t => ({
             id: t.typeId,
             name: `${t.isInterState ? "IGST" : "CGST/SGST"} - ${t.percentage}%`,
             isInterState: t.isInterState,
             percentage: t.percentage
         }));
         setTaxTypesList(list);
      }
    } catch (error) {
      console.error("Error fetching tax types", error);
    }
  };

  // --- NAVIGATION & RESTORE STATE ---
  const handleGoToNewProduct = () => {
      if (!newItem.brandId) return toast.error("Please select a brand first");
      
      const currentFormState = {
          supplier,
          paymentAccount,
          invoiceNo,
          purchaseOrderNo,
          vehicleNo,
          date,
          taxTypeId,
          rows,
          globalDiscount,
          shippingCost,
          paidAmount,
          noTax,
          details,
          newItem, // We preserve the modal state too
          isItemModalOpen: true // We want the modal to be open when we return
      };

      navigate("/app/inventory/newproduct", { 
          state: { 
              returnTo: location.pathname, 
              preserveState: currentFormState,
              brandId: newItem.brandId
          } 
      });
  };

  useEffect(() => {
    if (location.state?.preserveState) {
        const ps = location.state.preserveState;
        
        // Restore Form Data
        setSupplier(ps.supplier || "");
        setPaymentAccount(ps.paymentAccount || "");
        setInvoiceNo(ps.invoiceNo || "");
        setPurchaseOrderNo(ps.purchaseOrderNo || "");
        setVehicleNo(ps.vehicleNo || "");
        setDate(ps.date || new Date().toLocaleDateString('en-CA'));
        setTaxTypeId(ps.taxTypeId || "");
        setRows(ps.rows || []);
        setGlobalDiscount(ps.globalDiscount || 0);
        setShippingCost(ps.shippingCost || 0);
        setPaidAmount(ps.paidAmount || 0);
        setNoTax(ps.noTax || false);
        setDetails(ps.details || "");
        
        // Restore Modal State
        if (ps.isItemModalOpen) {
            setIsItemModalOpen(true);
            setNewItem(ps.newItem || {});
        }

        // Handle Created Product
        if (location.state.createdProductId || location.state.createdProductName) {
             // We need to fetch products to get the full object of the new product
             getProductsApi(1, 1000).then(res => {
                 if (res.status === 200) {
                     setProductsList(res.data.records || []);
                     
                     // Try to find by ID first, then Name
                     let found = null;
                     if (location.state.createdProductId) {
                        found = res.data.records.find(p => String(p.id) === String(location.state.createdProductId));
                     }
                     if (!found && location.state.createdProductName) {
                        found = res.data.records.find(p => p.ProductName === location.state.createdProductName);
                     }
                     
                     if (found) {
                         // Update newItem with the new product
                         setNewItem(prev => ({
                            ...prev,
                            productId: found.id,
                            productName: found.ProductName,
                            unitId: found.UnitId,
                            unitName: found.unitName || found.UnitName,
                            unitPrice: found.UnitPrice,
                            brandId: found.BrandId,
                            brandName: found.brandName || found.BrandName, 
                            quantity: 1
                         }));
                     }
                 }
             });
        }
    }
  }, [location.state]);

  // --- QUICK CREATE BRAND ---
  const handleCreateBrand = async () => {
    if (!newBrandName.trim()) return toast.error("Brand name required");
    try {
      // DUPLICATE CHECK
      const searchRes = await searchBrandApi(newBrandName.trim());
      if (searchRes?.status === 200) {
          const rows = searchRes.data.records || searchRes.data || [];
          const existing = rows.find(b => (b.name || "").toLowerCase() === newBrandName.trim().toLowerCase());
          if (existing) return toast.error("Brand Name already exists");
      }

      if (editBrandId) {
         // Update existing
         const res = await updateBrandApi(editBrandId, { name: newBrandName, description: newBrandDescription, userId });
         if (res.status === 200) {
            toast.success("Brand updated");
            
            // Update in list
            setBrandsList(prev => prev.map(b => 
                String(b.id) === String(editBrandId) 
                ? { ...b, name: newBrandName, description: newBrandDescription }
                : b
            ));
            
            // If currently selected
            if (String(newItem.brandId) === String(editBrandId)) {
                setNewItem(prev => ({ ...prev, brandName: newBrandName }));
            }
            
            setIsBrandModalOpen(false);
            setNewBrandName("");
            setNewBrandDescription("");
            setEditBrandId(null);
         } else {
             toast.error("Failed to update brand");
         }
      } else {
          // Create new
          const res = await addBrandApi({ name: newBrandName, description: newBrandDescription, userId });
          if (res.status === 200) {
            toast.success("Brand added");
            // Optimistic update
            const created = res.data.record || res.data;
            if (created) {
                 const normalized = {
                     id: created.id || created.Id,
                     name: created.Name || created.name,
                     description: created.Description || created.description
                 };
                 setBrandsList(prev => [normalized, ...prev]);
                 // Auto-select
                 setNewItem(prev => ({ 
                     ...prev, 
                     brandId: normalized.id, 
                     brandName: normalized.name, 
                     productId: "", 
                     productName: "" 
                 }));
            }

            setIsBrandModalOpen(false);
            setNewBrandName("");
            setNewBrandDescription("");
            setEditBrandId(null);
          } else if (res?.status === 409) {
              toast.error(res.data.message || "Brand Name already exists");
          } else {
              toast.error("Failed to add brand");
          }
      }
    } catch (error) {
        console.error("Error adding brand", error);
        toast.error("Server error adding brand");
    }
  };

  // --- MODAL HANDLERS ---
  const openItemModal = () => {
    if (inactiveView) return; // Prevent open in inactive
    setEditingIndex(null);
    setNewItem({
      brandId: "",
      brandName: "",
      productId: "",
      productName: "",
      description: "",
      unitId: "",
      unitName: "",
      quantity: 0,
      unitPrice: 0,
      discount: 0,
      taxPercentage: taxTypeId ? (igstRate + cgstRate + sgstRate) : 0,
      total: 0
    });
    setIsItemModalOpen(true);
  };

  const handleProductSelect = (productId) => {
    const product = productsList.find(p => String(p.id) === String(productId));
    if (product) {
      setNewItem(prev => ({
        ...prev,
        productId: product.id,
        productName: product.ProductName, // Capitalized
        unitId: product.UnitId, // Capitalized
        unitName: product.unitName, // Aliased in query
        unitPrice: "",
        quantity: "",  
        // description: product.ProductDetails || "", // REMOVED as per request
        brandId: product.BrandId || prev.brandId, // Capitalized
        brandName: product.brandName || prev.brandName, // Aliased
        taxPercentage: product.taxPercentageValue ?? 0
      }));
    } else {
      setNewItem(prev => ({ ...prev, productId }));
    }
  };

  const calculateItemTotal = () => {
    const qty = parseFloat(newItem.quantity) || 0;
    const price = parseFloat(newItem.unitPrice) || 0;
    const disc = parseFloat(newItem.discount) || 0;
    const total = (qty * price) - ((qty * price * disc) / 100);
    return total;
  };

  useEffect(() => {
    setNewItem(prev => ({ ...prev, total: calculateItemTotal() }));
  }, [newItem.quantity, newItem.unitPrice, newItem.discount]);

  const addItemToTable = () => {
    if (!newItem.productId) {
      toast.error("Please select a product");
      return;
    }
    if (!newItem.brandId) {
        toast.error("Please select a brand");
        return;
    }
    if (newItem.quantity <= 0) {
       toast.error("Quantity must be greater than 0");
       return;
    }

    const descLen = newItem.description?.trim().length || 0;
    if (newItem.description && (descLen < 2 || descLen > 300)) return showErrorToast("Description must be between 2 and 300 characters");

    if (editingIndex !== null) {
        const updatedRows = [...rows];
        updatedRows[editingIndex] = newItem;
        setRows(updatedRows);
        setEditingIndex(null);
    } else {
        setRows([...rows, newItem]);
    }
    setIsItemModalOpen(false);
  };

  const editRow = (index) => {
      setEditingIndex(index);
      setNewItem(rows[index]);
      setIsItemModalOpen(true);
  };

  const deleteRow = (index) => {
    const updated = rows.filter((_, i) => i !== index);
    setRows(updated);
  };



  // --- QUICK CREATE SUPPLIER ---
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState("");
  
  const handleCreateSupplier = async () => {
      if(!newSupplierName.trim()) return toast.error("Supplier name required");
      try {
          // DUPLICATE CHECK
          const searchRes = await searchSupplierApi(newSupplierName.trim());
          if (searchRes?.status === 200) {
              const rows = searchRes.data.records || searchRes.data || [];
              const existing = rows.find(s => (s.companyName || "").toLowerCase() === newSupplierName.trim().toLowerCase());
              if (existing) return toast.error("Supplier with this Name already exists");
          }

          const res = await addSupplierApi({ companyName: newSupplierName, userId });
          if(res.status === 200) {
              toast.success("Supplier added");
              
              // Optimistic update
              const created = res.data.record || res.data;
              if (created) {
                  const normalized = {
                      id: created.id || created.Id,
                      companyName: created.companyName || created.CompanyName,
                      name: created.companyName || created.CompanyName // Fallback
                  };
                  setSuppliersList(prev => [normalized, ...prev]);
                  setSupplier(normalized.id);
              }
              
              setIsSupplierModalOpen(false);
              setNewSupplierName("");
          }
      } catch (error) {
          toast.error("Failed to add supplier");
      }
  };

  // --- QUICK CREATE PRODUCT ---
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [newProductData, setNewProductData] = useState({
      productCode: "",
      name: "",
      SN: "",
      Model: "",
      price: "0.00",
      ReorderLevel: "10.00",
      CategoryId: "",
      unitId: "",
      brandId: "",
      Image: "",
      description: ""
  });
  const [unitsList, setUnitsList] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);

  useEffect(() => {
      fetchUnits();
      fetchCategories();
  }, []);

  const fetchUnits = async () => {
      try {
          const res = await getUnitsApi(1, 1000);
          if(res.status === 200) setUnitsList(res.data.records || []);
      } catch (error) {
          console.error("Error fetching units");
      }
  };

  const fetchCategories = async () => {
      try {
          const res = await getCategoriesApi(1, 1000);
          if(res.status === 200) setCategoriesList(res.data.records || []);
      } catch (error) {
          console.error("Error fetching categories");
      }
  };

  const generateNextSNLocal = () => {
    const all = productsList; // Using currently loaded products
    let max = 0;
    all.forEach((p) => {
      if (p && p.SN) {
        const m = p.SN.match(/^P0*(\d+)$/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (!isNaN(n) && n > max) max = n;
        } else {
            // Fallback for non-standard SNs if needed, or just ignore
            const digits = p.SN.replace(/\D/g, "");
             if (digits) {
                const n2 = parseInt(digits, 10);
                if (!isNaN(n2) && n2 > max) max = n2;
              }
        }
      }
    });
    const next = max + 1;
    return `P${String(next).padStart(6, "0")}`;
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setNewProductData((p) => ({ ...p, Image: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const openProductModal = () => {
      const sn = generateNextSNLocal();
      setNewProductData({
          productCode: "",
          name: "",
          SN: sn,
          Model: "",
          price: "0.00",
          ReorderLevel: "10.00",
          CategoryId: "",
          unitId: "",
          brandId: newItem.brandId || "", // Pre-fill if brand selected
          Image: "",
          description: ""
      });
      setIsProductModalOpen(true);
  };

  const handleCreateProduct = async () => {
      if(!newProductData.name) return toast.error("Product name required");
      if(!newProductData.brandId) return toast.error("Brand required");
      if(!newProductData.unitId) return toast.error("Unit required");

      const payload = {
          Barcode: newProductData.productCode || null,
          SN: newProductData.SN,
          ProductName: newProductData.name,
          Model: newProductData.Model,
          UnitPrice: parseFloat(newProductData.price),
          UnitsInStock: 0,
          UnitsOnOrder: 0,
          ReorderLevel: parseFloat(newProductData.ReorderLevel),
          CategoryId: newProductData.CategoryId,
          UnitId: newProductData.unitId,
          BrandId: newProductData.brandId,
          Image: newProductData.Image,
          ProductDetails: newProductData.description,
          userId
      };

      try {
          // DUPLICATE CHECK
          const searchRes = await searchProductApi(newProductData.name.trim());
          if (searchRes?.status === 200) {
              const rows = searchRes.data.records || searchRes.data || [];
              const existingName = rows.find(p => (p.ProductName || "").toLowerCase() === newProductData.name.trim().toLowerCase());
              if (existingName) return toast.error("Product with this Name already exists");
          }

          if (newProductData.productCode?.trim()) {
               const codeRes = await searchProductApi(newProductData.productCode.trim());
               if (codeRes?.status === 200) {
                  const rows = codeRes.data.records || codeRes.data || [];
                  const existingCode = rows.find(p => (p.Barcode || "").toLowerCase() === newProductData.productCode.trim().toLowerCase());
                  if (existingCode) return toast.error("Product with this Code already exists");
               }
          }

          const res = await addProductApi(payload);
          if(res.status === 200) {
              toast.success("Product added");
              
              // Optimistic update
              let created = res.data.record || res.data;
              if (created) {
                   // Normalize
                   const normalized = {
                      ...created,
                      id: created.id || created.Id,
                      ProductName: created.ProductName || created.name,
                      UnitId: created.UnitId || created.unitId,
                      // We need unitName and brandName for the UI
                      // Try to find them in our lists
                   };
                   
                   const unitObj = unitsList.find(u => String(u.id) === String(normalized.UnitId));
                   if (unitObj) normalized.unitName = unitObj.name || unitObj.UnitName;
                   
                   const brandObj = brandsList.find(b => String(b.id) === String(normalized.BrandId));
                   if (brandObj) normalized.brandName = brandObj.name || brandObj.BrandName;

                   setProductsList(prev => [normalized, ...prev]);
                   
                   // Auto select
                   handleProductSelect(normalized.id);
              }

              setIsProductModalOpen(false);
              setNewProductData({ name: "", brandId: "", unitId: "", price: 0, description: "" });
          }
      } catch (error) {
          toast.error("Failed to add product");
      }
  };





  // --- UPDATE RATES WHEN TAX TYPE CHANGE ---
  // --- UPDATE RATES WHEN TAX TYPE CHANGE ---
  useEffect(() => {
    if (!taxTypeId) {
        setCgstRate(0);
        setSgstRate(0);
        setIgstRate(0);
        return;
    }
    const selected = taxTypesList.find(t => String(t.id) === String(taxTypeId));
    if (selected) {
        const pct = parseFloat(selected.percentage) || 0;
        if (selected.isInterState) {
            setIgstRate(pct);
            setCgstRate(0);
            setSgstRate(0);
        } else {
            const half = pct / 2;
            setCgstRate(half);
            setSgstRate(half);
            setIgstRate(0);
        }
    }
  }, [taxTypeId, taxTypesList]);

  useEffect(() => {
  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

  // 1️⃣ Line calculations
  let subTotal = 0;
  let lineDiscountTotal = 0;

  rows.forEach((row) => {
    const qty = Number(row.quantity) || 0;
    const price = Number(row.unitPrice) || 0;
    const discPct = Number(row.discount) || 0;

    const lineBase = qty * price;
    const lineDiscount = (lineBase * discPct) / 100;
    const lineTotal = lineBase - lineDiscount;

    subTotal += lineTotal;
    lineDiscountTotal += lineDiscount;
  });

  subTotal = round2(subTotal);
  lineDiscountTotal = round2(lineDiscountTotal);

  // 2️⃣ Global discount & shipping
  const globalDisc = Number(globalDiscount) || 0;
  const shipping = Number(shippingCost) || 0;
  const paid = Number(paidAmount) || 0;

  // 3️⃣ Taxable amount
  let taxableAmount = subTotal - globalDisc;
  if (taxableAmount < 0) taxableAmount = 0;
  taxableAmount = round2(taxableAmount);

  // 4️⃣ Tax
  let tax = 0;
  if (!noTax) {
      const igst = (taxableAmount * igstRate) / 100;
      const cgst = (taxableAmount * cgstRate) / 100;
      const sgst = (taxableAmount * sgstRate) / 100;
      tax = round2(igst + cgst + sgst);
  }

  // 5️⃣ Final payable (THIS is Net Total)
  const netPayable = round2(taxableAmount + tax + shipping);

  // 6️⃣ Due / Change
  let due = 0;
  let change = 0;

  if (paid >= netPayable) {
    change = round2(paid - netPayable);
  } else {
    due = round2(netPayable - paid);
  }

  setGrandTotal(subTotal);                     
  setNetTotal(netPayable);                     
  setTaxAmount(tax);
  setTotalDiscount(round2(lineDiscountTotal + globalDisc));
  setDueAmount(due);
  setChangeAmount(change);

}, [rows, globalDiscount, shippingCost, paidAmount, noTax, igstRate, cgstRate, sgstRate]);




  // --- SAVE PURCHASE ---
  const handleSavePurchase = async () => {
    if (loading) return;
    setLoading(true);

    const currentUserId = userData?.userId || userData?.id || userData?.Id;
    
    if (!currentUserId) {
      setLoading(false);
      console.error("User ID missing from session data:", userData);
      return toast.error("User session invalid. Please re-login.");
    }

    if (!supplier) { setLoading(false); return toast.error("Please select a supplier") }
    if (!paymentAccount) { setLoading(false); return toast.error("Please select a payment account") }
    // Tax Type is now optional
    if (rows.length === 0) { setLoading(false); return toast.error("Please add at least one item") }

    if (vehicleNo && vehicleNo.length > 20) { setLoading(false); return showErrorToast("Vehicle No must be max 20 characters") }

    const detailsLen = details?.trim().length || 0;
    if (details && (detailsLen < 2 || detailsLen > 300)) { setLoading(false); return showErrorToast("Details must be between 2 and 300 characters") }

    const payload = {
      supplierId: supplier,
      invoiceNo,
      purchaseOrderNo,
      vehicleNo,
      date,
      discount: parseFloat(globalDiscount) || 0,
      totalDiscount: parseFloat(totalDiscount) || 0,
      shippingCost: parseFloat(shippingCost) || 0,
      grandTotal: parseFloat(grandTotal) || 0, // Subtotal
      netTotal: parseFloat(netTotal) || 0,   // Final Payable
      paidAmount: parseFloat(paidAmount) || 0,
      due: parseFloat(dueAmount) || 0,
      change: parseFloat(changeAmount) || 0,
      details,
      paymentAccount,
      employeeId: null, // Optional
      vno: "", // Optional
      vat: parseFloat(taxAmount) || 0,
      totalTax: parseFloat(taxAmount) || 0,
      vatPercentage: 0,
      noTax: noTax ? 1 : 0,
      vatType: "GST",
      
      taxTypeId: taxTypeId || null,
      igstRate: parseFloat(igstRate) || 0,
      cgstRate: parseFloat(cgstRate) || 0,
      sgstRate: parseFloat(sgstRate) || 0,
      items: rows.map(r => ({
        productId: r.productId,
        productName: r.productName,
        description: r.description,
        unitId: r.unitId,
        unitName: r.unitName,
        quantity: parseFloat(r.quantity) || 0,
        unitPrice: parseFloat(r.unitPrice) || 0,
        discount: parseFloat(r.discount) || 0,
        total: parseFloat(r.total) || 0
      })),
      userId: currentUserId
    };

    try {
      // DUPLICATE CHECK: Invoice No
      if (invoiceNo && invoiceNo.trim() !== "") {
          const searchRes = await searchPurchaseApi(invoiceNo.trim());
          if (searchRes?.status === 200) {
              const rows = searchRes.data.records || searchRes.data || [];
              const existing = rows.find(p => (p.invoiceNo || p.InvoiceNo || "").toLowerCase() === invoiceNo.trim().toLowerCase());
              if (existing) {
                setLoading(false);
                return toast.error("Invoice No already exists");
              }
          }
      }

      const res = await addPurchaseApi(payload);
      if (res.status === 200) {
        toast.success("Purchase added successfully");
        invalidateDashboard();
        navigate("/app/purchasing/purchases"); 
      } else {
        toast.error("Failed to add purchase");
      }
    } catch (error) {
      console.error("SAVE ERROR", error);
      toast.error("Error saving purchase");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePurchase = async () => {
    if (loading) return;
    setLoading(true);
    if (!supplier) { setLoading(false); return toast.error("Please select a supplier") }
    if (!paymentAccount) { setLoading(false); return toast.error("Please select a payment account") }
    // Tax Type is now optional
    if (rows.length === 0) { setLoading(false); return toast.error("Please add at least one item") }

    if (vehicleNo && vehicleNo.length > 20) { setLoading(false); return showErrorToast("Vehicle No must be max 20 characters") }

    const detailsLen = details?.trim().length || 0;
    if (details && (detailsLen < 2 || detailsLen > 300)) { setLoading(false); return showErrorToast("Details must be between 2 and 300 characters") }

    const payload = {
      supplierId: supplier,
      invoiceNo,
      purchaseOrderNo,
      date,
      discount: parseFloat(globalDiscount) || 0,
      totalDiscount: parseFloat(totalDiscount) || 0,
      shippingCost: parseFloat(shippingCost) || 0,
      grandTotal: parseFloat(grandTotal) || 0,
      netTotal: parseFloat(netTotal) || 0,
      paidAmount: parseFloat(paidAmount) || 0,
      due: parseFloat(dueAmount) || 0,
      change: parseFloat(changeAmount) || 0,
      details,
      paymentAccount,
      employeeId: null,
      vno: "",
      vehicleNo, // Added
      vat: parseFloat(taxAmount) || 0,
      totalTax: parseFloat(taxAmount) || 0,
      vatPercentage: 0,
      noTax: noTax ? 1 : 0,
      vatType: "GST",
      
      taxTypeId: taxTypeId || null,
      igstRate: parseFloat(igstRate) || 0,
      cgstRate: parseFloat(cgstRate) || 0,
      sgstRate: parseFloat(sgstRate) || 0,
      items: rows.map(r => ({
        productId: r.productId,
        productName: r.productName,
        description: r.description,
        unitId: r.unitId,
        unitName: r.unitName,
        quantity: parseFloat(r.quantity) || 0,
        unitPrice: parseFloat(r.unitPrice) || 0,
        discount: parseFloat(r.discount) || 0,
        total: parseFloat(r.total) || 0
      })),
      userId: userId
    };

    try {
      // DUPLICATE CHECK: Invoice No
      if (invoiceNo && invoiceNo.trim() !== "") {
          const searchRes = await searchPurchaseApi(invoiceNo.trim());
          if (searchRes?.status === 200) {
              const rows = searchRes.data.records || searchRes.data || [];
              const existing = rows.find(p => (p.invoiceNo || p.InvoiceNo || "").toLowerCase() === invoiceNo.trim().toLowerCase() && String(p.id) !== String(id));
              if (existing) {
                setLoading(false);
                return toast.error("Invoice No already exists");
              }
          }
      }

      const res = await updatePurchaseApi(id, payload);
      if (res.status === 200) {
        toast.success("Purchase updated successfully");
        invalidateDashboard();
        navigate("/app/purchasing/purchases");
      } else {
        toast.error("Failed to update purchase");
      }
    } catch (error) {
      console.error("UPDATE ERROR", error);
      toast.error("Error updating purchase");
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePurchase = async () => {
    const result = await showDeleteConfirm('purchase');
  
    if (!result.isConfirmed) return;
  
    const toastId = showLoadingToast("Deleting...");
    setLoading(true);
  
    try {
      const res = await deletePurchaseApi(id, { userId });
      dismissToast(toastId);
  
      if (res.status === 200) {
        showSuccessToast("Purchase deleted successfully.");
        navigate("/app/purchasing/purchases");
      } else {
        showErrorToast("Failed to delete purchase");
      }
    } catch (error) {
      dismissToast(toastId);
      console.error("DELETE INVOICE ERROR", error);
      showErrorToast("Error deleting purchase");
    } finally {
      setLoading(false);
    }
  };

  
  const handleRestorePurchase = async () => {
    const result = await showRestoreConfirm('purchase');
  
    if (!result.isConfirmed) return;
  
    const toastId = showLoadingToast("Restoring...");
    setLoading(true);
  
    try {
      const res = await restorePurchaseApi(id, { userId });
      dismissToast(toastId);
  
      if (res.status === 200) {
        showSuccessToast("Purchase restored successfully.");
        navigate("/app/purchasing/purchases");
      } else {
        showErrorToast("Failed to restore purchase");
      }
    } catch (error) {
      dismissToast(toastId);
      console.error("RESTORE ERROR", error);
      showErrorToast("Error restoring purchase");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageLayout>
      <div className={`p-6 ${theme === 'emerald' ? 'bg-emerald-50 text-gray-800' : theme === 'purple' ? 'bg-gradient-to-br from-gray-50 to-gray-200 text-gray-900' : 'bg-gradient-to-b from-gray-900 to-gray-700 text-white'}`}>
        
        <ContentCard className="!h-auto">
        <div className="">
        {/* HEADER & ACTIONS */}
        <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-4">
                <button onClick={() => {
                    if (location.state?.returnTo) {
                        navigate(location.state.returnTo);
                    } else {
                        navigate("/app/purchasing/purchases");
                    }
                }}className={`${theme === 'emerald' ? 'hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50  hover:bg-purple-100 text-purple-800' : 'hover:bg-gray-700'} p-2 rounded-full`}>
                    <ArrowLeft size={24} />
                </button>
                <h2 className={`text-xl font-bold ${theme === 'purple' ? 'text-[#6448AE] bg-clip-text text-transparent bg-gradient-to-r from-[#6448AE] to-[#8066a3]' : theme === 'emerald' ? 'text-gray-800' : 'text-white-500'}`}>
                    {id ? (inactiveView ? "View Inactive Purchase" : "Edit Purchase") : "New Purchase"}
                </h2>
            </div>
            
            {/* ACTIONS BAR */}
            <div className="flex items-center gap-3">
                {id ? (
                    <>
                    {!inactiveView && hasPermission(PERMISSIONS.PURCHASING.EDIT) && (
                    <button onClick={handleUpdatePurchase} disabled={loading} className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-colors shadow-lg font-medium disabled:opacity-60 disabled:cursor-not-allowed ${theme === 'emerald' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : theme === 'purple' ? ' bg-[#6448AE] hover:bg-[#6E55B6]  text-white shadow-md' : 'bg-gray-700 border border-gray-800 text-blue-300'}`}>
                        <Save size={18} /> Update
                    </button>
                    )}
                    {!inactiveView && hasPermission(PERMISSIONS.PURCHASING.DELETE) && (
                    <button onClick={handleDeletePurchase} disabled={loading} className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-colors shadow-lg font-medium disabled:opacity-60 disabled:cursor-not-allowed ${theme === 'emerald' || theme === 'purple' ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-red-600 text-white hover:bg-red-500'}`}>
                        <Trash2 size={18} /> Delete
                    </button>
                    )}
                    {inactiveView && (
                        <button onClick={handleRestorePurchase} disabled={loading} className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-colors shadow-lg font-medium disabled:opacity-60 disabled:cursor-not-allowed ${theme === 'emerald' || theme === 'purple' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-green-600 text-white hover:bg-green-500'}`}>
                            <ArchiveRestore size={18} /> Restore
                        </button>
                    )}
                    </>
                ) : (
                    hasPermission(PERMISSIONS.PURCHASING.CREATE) && (
                    <button onClick={handleSavePurchase} disabled={loading} className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-colors shadow-lg font-medium disabled:opacity-60 disabled:cursor-not-allowed ${theme === 'emerald' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : theme === 'purple' ? ' bg-[#6448AE] hover:bg-[#6E55B6]  text-white shadow-md' : 'bg-gray-700 border-gray-600 text-white hover:bg-gray-600'}`}>
                        <Save size={18} /> Save
                    </button>
                    )
                )}
            </div>
        </div>
        <hr className="mb-4 border-gray-300" />

        {/* TOP SECTION - 2 COLUMNS (Matching NewSale.jsx) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* LEFT COL */}
          <div className="space-y-4">
             {/* Supplier */}
             <div className="flex items-center">
               <label className={`w-32 text-sm ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>
                  Supplier <span className="text-dark">*</span> 
               </label>
               <div className="flex-1 flex items-center gap-2">
                 <SearchableSelect
                     id="purchase-supplier"
                     name="supplierId"
                     options={suppliersList.map(s => ({ id: s.id, name: s.companyName }))}
                     value={supplier}
                     onChange={(val) => setSupplier(val)}
                     placeholder="--select--"
                     disabled={inactiveView || !!id} 
                     className={`flex-1 font-medium ${theme === 'emerald' ? 'bg-white text-emerald-900' : theme === 'purple' ? 'bg-white text-purple-800' : 'bg-gray-800'}`}
                 />
                  {hasPermission(PERMISSIONS.SUPPLIERS.CREATE) && !inactiveView && !id && (
                   <div 
                    className={`p-2 border rounded flex items-center justify-center ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                     onClick={() => {
                        const preserveState = { supplier, paymentAccount, invoiceNo, purchaseOrderNo, vehicleNo, date, taxTypeId, rows, globalDiscount, shippingCost, paidAmount, noTax, details };
                        navigate("/app/businesspartners/newsupplier", { state: { returnTo: location.pathname, preserveState } });
                     }}
                   >
                      <Star size={16} />
                   </div>
                  )}
                  {hasPermission(PERMISSIONS.SUPPLIERS.CREATE) && !inactiveView && !!id && (
                   <div 
                    className={`p-2 border rounded flex items-center justify-center ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                     onClick={() => {
                        const preserveState = { supplier, paymentAccount, invoiceNo, purchaseOrderNo, vehicleNo, date, taxTypeId, rows, globalDiscount, shippingCost, paidAmount, noTax, details };
                        if (supplier) {
                            navigate(`/app/businesspartners/newsupplier/${supplier}`, { state: { returnTo: location.pathname, preserveState } });
                        }
                     }}
                   >
                      <Pencil size={16} />
                   </div>
                  )}
               </div>
             </div>

             {/* Payment Account */}
             <div className="flex items-center">
                <label className={`w-32 text-sm ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>
                 Payment Account <span className="text-dark">*</span> 
                </label>
                <div className="flex-1 flex items-center gap-2">
                    <div className="flex-1 font-medium">
                     <select
                       id="purchase-paymentAccount"
                       name="paymentAccount"
                       value={paymentAccount}
                       onChange={(e) => setPaymentAccount(e.target.value)}
                       className={`w-full border rounded px-3 py-2 outline-none disabled:opacity-50 text-sm font-medium ${theme === 'emerald' ? 'bg-white border-emerald-300 text-emerald-900 focus:border-emerald-500' : theme === 'purple' ? 'bg-white border-gray-300 text-purple-800 focus:border-gray-500' : 'bg-gray-800 border-gray-600 text-white focus:border-gray-500'}`}
                       disabled={inactiveView || !!id}
                     >
                       <option value="">--select--</option>
                       <option value="Cash at Hand">Cash at Hand</option>
                       <option value="Cash at Bank">Cash at Bank</option>
                     </select>
                    </div>
                 {!inactiveView && !id && (
                    <div className="p-2 border border-transparent rounded invisible"><Star size={16} /></div>
                 )}
                 {!inactiveView && !!id && (
                    <div className="p-2 border border-transparent rounded invisible"><Pencil size={16} /></div>
                 )}
                </div>
             </div>

             {/* Tax Rate */}
             <div className="flex items-center">
               <label className={`w-32 text-sm ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>
                  Tax Rate
               </label>
               <div className="flex-1 flex items-center gap-2">
                   <div className="flex-1 font-medium">
                   <SearchableSelect
                     id="purchase-taxRate"
                     name="taxTypeId"
                     options={taxTypesList}
                     value={taxTypeId}
                     onChange={(val) => setTaxTypeId(val)}
                     placeholder="--select--"
                     disabled={inactiveView || noTax || !!id}
                     className={`${theme === 'emerald' ? 'bg-white text-emerald-900' : theme === 'purple' ? 'bg-white text-purple-800' : 'bg-gray-800'}`}
                   />
                  </div>
                  {!inactiveView && !id && (
                    <div className="p-2 border border-transparent rounded invisible"><Star size={16} /></div>
                  )}
                  {!inactiveView && !!id && (
                    <div className="p-2 border border-transparent rounded invisible"><Pencil size={16} /></div>
                  )}
               </div>
             </div>

             {/* Date - Moved here under Tax Type */}
             <div className="flex items-center">
               <label className={`w-32 text-sm ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Date</label>
               <div className="flex-1 flex items-center gap-2">
                    <div className="flex-1 font-medium">
                       <InputField
                         id="purchase-date"
                         name="date"
                         type="date"
                         value={date}
                         onChange={(e) => setDate(e.target.value)}
                         disabled={inactiveView || !!id}
                       />
                   </div>
                   {!inactiveView && !id && (
                    <div className="p-2 border border-transparent rounded invisible"><Star size={16} /></div>
                   )}
                   {!inactiveView && !!id && (
                    <div className="p-2 border border-transparent rounded invisible"><Pencil size={16} /></div>
                   )}
               </div>
             </div>
          </div>

          {/* RIGHT COL */}
          <div className="space-y-4">
             {/* Invoice No */}
             <div className="flex items-center">
               <label className={`w-32 text-sm ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Invoice No</label>
               <div className="flex-1 flex items-center gap-2">
                    <div className="flex-1 font-medium">
                       <InputField
                         id="purchase-invoiceNo"
                         name="invoiceNo"
                         value={invoiceNo}
                         onChange={(e) => setInvoiceNo(e.target.value)}
                         disabled={inactiveView || !!id}
                       />
                   </div>
                   {!inactiveView && !id && (
                    <div className="p-2 border border-transparent rounded invisible"><Star size={16} /></div>
                   )}
                   {!inactiveView && !!id && (
                    <div className="p-2 border border-transparent rounded invisible"><Pencil size={16} /></div>
                   )}
               </div>
             </div>

             {/* Purchase Order (Below Invoice No) */}
             <div className="flex items-center">
               <label className={`w-32 text-sm ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Purchase Order</label>
               <div className="flex-1 flex items-center gap-2">
                    <div className="flex-1 font-medium">
                       <InputField
                         id="purchase-orderNo"
                         name="purchaseOrderNo"
                         value={purchaseOrderNo}
                         onChange={(e) => setPurchaseOrderNo(e.target.value)}
                         disabled={inactiveView || !!id}
                       />
                   </div>
                   {!inactiveView && !id && (
                    <div className="p-2 border border-transparent rounded invisible"><Star size={16} /></div>
                   )}
                   {!inactiveView && !!id && (
                    <div className="p-2 border border-transparent rounded invisible"><Pencil size={16} /></div>
                   )}
               </div>
             </div>

             {/* Vehicle No */}
             <div className="flex items-center">
               <label className={`w-32 text-sm ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Vehicle No</label>
               <div className="flex-1 flex items-center gap-2">
                    <div className="flex-1 font-medium">
                       <InputField
                         id="purchase-vehicleNo"
                         name="vehicleNo"
                         value={vehicleNo}
                         onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                         placeholder="Vehicle Number"
                         disabled={inactiveView || !!id}
                       />
                   </div>
                   {!inactiveView && !id && (
                    <div className="p-2 border border-transparent rounded invisible"><Star size={16} /></div>
                   )}
                   {!inactiveView && !!id && (
                    <div className="p-2 border border-transparent rounded invisible"><Pencil size={16} /></div>
                   )}
               </div>
             </div>
          </div>           
        </div>

        {/* LINE ITEMS SECTION */}
        <div className="mb-8 overflow-x-auto">
          <div className="flex items-center gap-2 mb-2">
            <label className={`text-sm ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Line Items</label>
            {!inactiveView && !id && (
            <button
              onClick={openItemModal}
                className={`flex items-center gap-2 px-4 py-2 border rounded ${theme === 'emerald' ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500' : theme === 'purple' ? ' bg-[#6448AE] hover:bg-[#6E55B6]  text-white shadow-md' : 'bg-gray-800 border-gray-600 text-blue-300'}`}
            >
              <Plus size={16} /> Add
            </button>
            )}
          </div>

          <div className={`border rounded overflow-hidden min-w-[800px] ${theme === 'emerald' || theme === 'purple' ? 'bg-white border-gray-200 shadow-sm' : 'bg-gray-800 border-gray-700'}`}>
            <table className="w-full text-sm text-left">
              <thead className={`${theme === 'emerald' ? 'bg-emerald-50 text-emerald-900 border-b border-emerald-100' : theme === 'purple' ? 'bg-purple-50 text-purple-800 border-b border-purple-100' : 'bg-gray-700 text-gray-300'} font-medium`}>
                <tr>
                  <th className="p-3">Product Name</th>
                  <th className="p-3">Description</th>
                  <th className="p-3">Unit Name</th>
                  <th className="p-3">Quantity</th>
                  <th className="p-3">Unit Price</th>
                  <th className="p-3">Discount</th>
                  <th className="p-3">Total</th>
                  <th className="p-3 w-20"></th>
                </tr>
              </thead>
              <tbody className={`divide-y ${theme === 'emerald' || theme === 'purple' ? 'divide-gray-100' : 'divide-gray-700'}`}>
                {rows.map((row, i) => (
                  <tr key={i} className={`${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 hover:bg-gray-50' : 'text-gray-200 hover:bg-gray-750'}`}>
                    <td className="p-3">{row.productName}</td>
                    <td className="p-3">{row.description}</td>
                    <td className="p-3">{row.unitName}</td>
                    <td className="p-3">{row.quantity}</td>
                    <td className="p-3">{row.unitPrice}</td>
                    <td className="p-3">{row.discount}</td>
                    <td className={`p-3 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-900 font-semibold' : 'text-white'}`}>{parseFloat(row.total).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="p-3 text-center flex items-center justify-center gap-2">
                     {!inactiveView && !id && (
                       <>
                      <Edit 
                        size={18} 
                        className="text-blue-400 cursor-pointer hover:text-blue-300"
                        onClick={() => editRow(i)}
                      />
                      <Trash2
                        size={18}
                        className="text-red-400 cursor-pointer hover:text-red-300"
                        onClick={() => deleteRow(i)}
                      />
                      </>
                     )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && (
              <div className={`p-8 text-center ${theme === 'emerald' || theme === 'purple' ? 'text-gray-500' : 'text-gray-500'}`}>
                No items added. Click "+ Add" to start.
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM SECTION - MATCHING NEWSALE LAYOUT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* LEFT: DETAILS (Spans 4) */}
          <div className="lg:col-span-4 flex flex-col">
            <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Details</label>
             <div className="flex-1 font-medium">
               <InputField
                 id="purchase-details"
                 name="details"
                 textarea
                 value={details}
                 onChange={(e) => setDetails(e.target.value)}
                 className="w-full h-full min-h-[150px] resize-none"
                 disabled={inactiveView || !!id}
               />
            </div>
          </div>

          {/* RIGHT: TOTALS (Spans 8) */}
          <div className="lg:col-span-8">
             <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">

                {/* Grand Total */}
                {/* Net Total (Moved to Top) */}
                <div>
                   <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Taxable Amount</label>
                   <InputField
                      name="grandTotal_taxable"
                      value={grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      readOnly
                      className="text-right font-bold"
                      inputClassName="py-1"
                   />
                </div>

                {/* Total Tax */}
                <div>
                   <div className="flex items-center gap-2 mb-1">
                      <label className={`flex-1 text-sm ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Total Tax</label>
                      <div className="flex items-center gap-2">
                          <label className={`text-xs transition-colors ${theme === 'emerald' ? 'text-emerald-700 font-semibold' : theme === 'purple' ? 'text-dark font-semibold' : 'text-gray-400'}`}>No Tax</label>
                          <input
                            type="checkbox"
                            checked={noTax}
                            onChange={(e) => setNoTax(e.target.checked)}
                            className={`w-4 h-4 rounded transition-colors ${theme === 'emerald' ? 'border-emerald-300 bg-white accent-emerald-600' : theme === 'purple' ? 'border-purple-300 bg-white accent-purple-600' : 'border-gray-600 bg-gray-800 accent-blue-500'} disabled:opacity-50`}
                            disabled={inactiveView}
                          />
                      </div>
                   </div>
                   <InputField
                      name="totalTax"
                      value={noTax ? "0.00" : taxAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      readOnly
                      className="text-right"
                      inputClassName="py-1"
                   />
                </div>

                {/* Discount (Input) */}
                <div>
                    <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Discount</label>
                    <InputField
                        name="globalDiscount"
                        type="number"
                        value={globalDiscount}
                        onChange={(e) => setGlobalDiscount(Number(e.target.value) || 0)}
                        disabled={inactiveView || !!id}
                        formatted
                        className="text-right w-full"
                    />
                </div>

                {/* Total Discount (ReadOnly) */}
                <div>
                   <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Total Discount</label>
                   <InputField
                      name="totalDiscount"
                      value={totalDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      readOnly
                      className="text-right"
                      inputClassName="py-1"
                   />
                </div>

                {/* Shipping Cost */}
                <div>
                    <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Shipping Cost</label>
                    <InputField
                        name="shippingCost"
                        type="number"
                        value={shippingCost}
                        onChange={(e) => setShippingCost(Number(e.target.value) || 0)}
                        disabled={inactiveView || !!id}
                        formatted
                        className="text-right w-full"
                        inputClassName="py-1"
                    />
                </div>

                {/* Paid Amount */}
                <div>
                    <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Paid Amount</label>
                     <InputField
                        id="purchase-paidAmount"
                        name="paidAmount"
                        type="number"
                        value={paidAmount}
                        onChange={(e) => setPaidAmount(Number(e.target.value) || 0)}
                        disabled={inactiveView}
                        formatted
                        className="text-right w-full"
                        inputClassName="py-1"
                    />
                </div>

                {/* Change */}
                <div>
                  <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Change</label>
                   <InputField
                      name="changeAmount"
                      value={changeAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      readOnly
                      className="text-right"
                      inputClassName="py-1"
                   />
                </div>

                {/* Due */}
                <div>
                  <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Due</label>
                   <InputField
                      name="dueAmount"
                      value={dueAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      readOnly
                      className="text-right"
                      inputClassName="py-1"
                   />
                </div>

                {/* Tax Breakdown */}
                 {!noTax && taxTypeId && (() => {
                     const selectedTax = taxTypesList.find(t => String(t.id) === String(taxTypeId));
                     if(!selectedTax) return null;
                     
                     if(selectedTax.isInterState) {
                       return (
                         <div className="md:col-span-2"> 
                           <label className="block text-sm mb-1 text-gray-500">IGST ({igstRate}%)</label>
                           <InputField
                               value={taxAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                               readOnly
                               className="text-right"
                               inputClassName="py-1"
                           />
                         </div>
                       );
                     } else {
                       return (
                         <>
                           <div>
                              <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>CGST ({cgstRate}%)</label>
                              <InputField
                                   value={(taxAmount / 2).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                   readOnly
                                   className="text-right"
                                   inputClassName="py-1"
                               />
                           </div>
                           <div>
                              <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>SGST ({sgstRate}%)</label>
                              <InputField
                                   value={(taxAmount / 2).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                   readOnly
                                   className="text-right"
                                   inputClassName="py-1"
                               />
                           </div>
                         </>
                       );
                     }
                 })()}

                {/* Net Total (Full Width) */}
                {/* Taxable Amount (Formerly Grand Total, Moved to Bottom) */}
                <div className="md:col-span-2 mt-2">
                    <label className={`block text-sm font-bold mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-900' : 'text-white'}`}>Grand Total</label>
                    <InputField
                      name="netTotal"
                      value={netTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      readOnly
                      className="text-right font-bold text-2xl"
                      inputClassName="py-1 text-2xl"
                      style={{ fontSize: '1.5rem' }}
                    />
                </div>
             </div>
          </div>
        </div>

        </div>
       </ContentCard>
      </div>


      {/* --- ADD ITEM MODAL --- */}
      <AddModal
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        onSave={addItemToTable}
        title={editingIndex !== null ? "Edit Line Item" : "Add Line Item"}
        width="700px"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2">
               <div className="flex-1 font-medium">
                <SearchableSelect
                  label="Brand"
                  required
                  options={brandsList.map(b => ({ id: b.id, name: b.name }))}
                  value={newItem.brandId}
                  onChange={(val) => setNewItem({ ...newItem, brandId: val, productId: "", productName: "" })}
                  placeholder="--select--"
                  className={`${theme === 'emerald' ? 'bg-white text-emerald-900' : theme === 'purple' ? 'bg-white text-purple-800' : 'bg-gray-800'} font-medium`}
                />
              </div>
              {hasPermission(PERMISSIONS.INVENTORY.BRANDS.CREATE) && (
              <button
                 type="button"
                 className={`p-2 mt-6 border rounded flex items-center justify-center ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                 onClick={() => {
                
                     
                     if (newItem.brandId) {
                         const b = brandsList.find(x => String(x.id) === String(newItem.brandId));
                         setNewBrandName(b?.name || "");
                         setNewBrandDescription(b?.description || "");
                         setEditBrandId(newItem.brandId);
                         setIsBrandModalOpen(true);
                     } else {
                        setNewBrandName("");
                        setNewBrandDescription("");
                        setEditBrandId(null);
                        setIsBrandModalOpen(true);
                     }
                 }}
              >
                  {newItem.brandId ? <Pencil size={16} /> : <Star size={16} />}
              </button>
              )}
            </div>
          </div>

          {/* Product */}
          <div>
            <div className="flex items-center gap-2">
               <div className="flex-1 font-medium">
                <SearchableSelect
                  label="Product"
                  required
                  options={productsList
                    .filter(p => String(p.BrandId) === String(newItem.brandId) || String(p.brandId) === String(newItem.brandId))
                    .map(p => ({ id: p.id, name: p.ProductName }))
                  }
                  value={newItem.productId}
                  onChange={handleProductSelect}
                  placeholder="--select product--"
                  disabled={!newItem.brandId}
                  className={`flex-1 font-medium ${!newItem.brandId ? 'opacity-50 pointer-events-none' : ''} ${theme === 'emerald' ? 'bg-white text-emerald-900' : theme === 'purple' ? 'bg-white text-purple-800' : 'bg-gray-800'}`}
                />
              </div>
              {hasPermission(PERMISSIONS.INVENTORY.PRODUCTS.CREATE) && (
              <button
                  type="button"
                  disabled={!newItem.brandId && !newItem.productId}
                  className={`p-2 mt-6 border rounded flex items-center justify-center ${
                      (!newItem.brandId && !newItem.productId)
                       ? 'opacity-50 cursor-not-allowed ' + (theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600' : 'bg-gray-800 border-gray-600 text-gray-500')
                       : (theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400')
                  }`}
                  onClick={() => {
                        if (newItem.productId) {
                             const ps = { supplier, paymentAccount, invoiceNo, purchaseOrderNo, vehicleNo, date, taxTypeId, rows, globalDiscount, shippingCost, paidAmount, noTax, details, newItem, isItemModalOpen: true };
                             // Navigate to Edit Product
                             navigate(`/app/inventory/newproduct/${newItem.productId}`, { state: { returnTo: location.pathname, preserveState: ps, showItemModal: true, newItemData: newItem } });
                        } else if (newItem.brandId) {
                             // Open Add Product Modal
                             setNewProductData(prev => ({ ...prev, brandId: newItem.brandId }));
                             setIsProductModalOpen(true); // Assuming using the modal in this file
                             // Note: NewPurchases uses openProductModal() wrapper function usually.
                             // Let's check line 1520 in original: openProductModal();
                             openProductModal();
                        }
                  }}
              >
                  {newItem.productId ? <Pencil size={16} /> : <Star size={16} />}
              </button>
              )}
            </div>
          </div>


          {/* Description */}
          <div className="col-span-2">
            <InputField
              textarea
              label="Description"
              name="itemDescription"
              value={newItem.description}
              onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
            />
          </div>

          {/* Quantity */}
          <div>
            <InputField
               type="number"
               label="Quantity *"
               name="itemQuantity"
               className="font-medium"
               value={newItem.quantity}
               onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })}
            />
          </div>

          {/* Unit Price */}
          <div>
            <InputField
              type="number"
              label="Unit Price"
              name="itemUnitPrice"
              className="font-medium"
              value={newItem.unitPrice}
              onChange={(e) => setNewItem({ ...newItem, unitPrice: e.target.value })}
              formatted
            />
          </div>

          {/* Discount */}
          <div>
            <InputField
              type="number"
              label="Discount (%)"
              name="itemDiscount"
              className="font-medium"
              value={newItem.discount}
              onChange={(e) => setNewItem({ ...newItem, discount: e.target.value })}
              formatted
            />
          </div>

          {/* Tax Percentage (Read Only) */}
          <div>
            <InputField
               label="Tax Percentage (%)"
               name="itemTaxPercentage"
               value={newItem.taxPercentage}
               readOnly
               className="cursor-not-allowed text-gray-600 font-medium"
            />
          </div>

          {/* Unit (Read Only) */}
          <div>
            <InputField
               label="Unit"
               name="itemUnitName"
               value={newItem.unitName}
               readOnly
               className="cursor-not-allowed text-gray-600 font-medium"
            />
          </div>
        </div>
      </AddModal>

      {/* --- ADD BRAND MODAL --- */}
      <AddModal
        isOpen={isBrandModalOpen}
        onClose={() => {
            setIsBrandModalOpen(false);
            setEditBrandId(null);
            setNewBrandName("");
            setNewBrandDescription("");
        }}
        onSave={handleCreateBrand}
        title={editBrandId ? "Edit Brand" : "Add New Brand"}
        width="400px"
      >
        <InputField
          label="Brand Name"
          name="brandName"
          required
          value={newBrandName}
          onChange={(e) => setNewBrandName(e.target.value)}
          placeholder="Brand Name"
          className="mb-4"
        />

        <InputField
            textarea
            label="Description"
            name="brandDescription"
            value={newBrandDescription}
            onChange={(e) => setNewBrandDescription(e.target.value)}
            className="w-full h-24 resize-none"
        />
      </AddModal>

      {/* --- ADD SUPPLIER MODAL --- */}
      <AddModal
        isOpen={isSupplierModalOpen}
        onClose={() => setIsSupplierModalOpen(false)}
        onSave={handleCreateSupplier}
        title="Add New Supplier"
        width="400px"
      >
        <InputField
          label="Company Name"
          name="supplierName"
          value={newSupplierName}
          onChange={(e) => setNewSupplierName(e.target.value)}
          placeholder="Company Name"
          className="mb-4"
        />
      </AddModal>

      {/* --- ADD PRODUCT MODAL --- */}
      <AddModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onSave={handleCreateProduct}
        title="New Product"
        width="820px"
      >
        <div className="grid grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto">
            {/* LEFT COLUMN */}
            <div>
                <InputField
                    label="Product Code"
                    name="productCode"
                    value={newProductData.productCode}
                    onChange={(e) => setNewProductData({...newProductData, productCode: e.target.value})}
                    className="mb-2"
                />

                <InputField
                    label="Product Name"
                    name="productName"
                    required
                    value={newProductData.name}
                    onChange={(e) => setNewProductData({...newProductData, name: e.target.value})}
                    className="mb-2"
                />

                <InputField
                    label="SN"
                    name="SN"
                    value={newProductData.SN}
                    disabled
                    className="mb-2 bg-gray-100 cursor-not-allowed"
                />

                <InputField
                    label="Model"
                    name="model"
                    value={newProductData.Model}
                    onChange={(e) => setNewProductData({...newProductData, Model: e.target.value})}
                    className="mb-2"
                />

                <InputField
                    type="number"
                    label="Unit Price"
                    name="price"
                    required
                    step="0.01"
                    value={newProductData.price}
                    onChange={(e) => setNewProductData({...newProductData, price: e.target.value})}
                    formatted
                    className="mb-2"
                />

                <InputField
                    type="number"
                    label="Reorder Level"
                    name="reorderLevel"
                    required
                    step="0.01"
                    value={newProductData.ReorderLevel}
                    onChange={(e) => setNewProductData({...newProductData, ReorderLevel: e.target.value})}
                    className="mb-2"
                />
            </div>
            
            {/* RIGHT COLUMN */}
            <div className="space-y-2">
                <div>
                   <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Category <span className="text-red-400">*</span></label>
                   <SearchableSelect
                       options={categoriesList.map(c => ({ id: c.id, name: c.name }))}
                       value={newProductData.CategoryId}
                       onChange={(val) => setNewProductData({...newProductData, CategoryId: val})}
                       placeholder="--select--"
                       className={`${theme === 'emerald' || theme === 'purple' ? 'bg-white' : 'bg-gray-800'}`}
                   />
                </div>

                <div>
                   <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Unit <span className="text-red-400">*</span></label>
                   <SearchableSelect
                       options={unitsList.map(u => ({ id: u.id, name: u.name }))}
                       value={newProductData.unitId}
                       onChange={(val) => setNewProductData({...newProductData, unitId: val})}
                       placeholder="--select--"
                       className={`${theme === 'emerald' || theme === 'purple' ? 'bg-white' : 'bg-gray-800'}`}
                   />
                </div>

                <div>
                   <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Brand <span className="text-red-400">*</span></label>
                   <SearchableSelect
                       options={brandsList.map(b => ({ id: b.id, name: b.name }))}
                       value={newProductData.brandId}
                       onChange={(val) => setNewProductData({...newProductData, brandId: val})}
                       placeholder="--select--"
                       className={`${theme === 'emerald' || theme === 'purple' ? 'bg-white' : 'bg-gray-800'}`}
                   />
                </div>

                <div>
                  <label className={`block text-sm mb-1 ${theme === 'emerald' || theme === 'purple' ? 'text-gray-700 font-medium' : 'text-white'}`}>Image</label>
                  <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className={`w-full border rounded px-3 py-2 mb-2 outline-none ${theme === 'emerald' ? 'bg-white border-gray-300 text-gray-900' : theme === 'purple' ? 'bg-white border-purple-300 text-gray-900' : 'bg-gray-900 border-gray-700 text-white'}`}
                  />
                  {newProductData.Image && (
                    <img src={newProductData.Image} alt="Preview" className="w-20 h-20 object-cover mt-2 rounded border border-gray-600" />
                  )}
                </div>
            </div>

            <div className="col-span-2">
                <InputField
                    textarea
                    label="Description"
                    name="productDescription"
                    value={newProductData.description}
                    onChange={(e) => setNewProductData({...newProductData, description: e.target.value})}
                    className="w-full h-20 resize-none"
                />
            </div>
        </div>
      </AddModal>

    </PageLayout>
  );
};

export default NewPurchase;
