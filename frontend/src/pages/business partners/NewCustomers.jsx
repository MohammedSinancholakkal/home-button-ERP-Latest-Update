import React, { useEffect, useRef, useState } from "react";
import { Save, Star, X, ArrowLeft, Trash2, ArchiveRestore, Pencil } from "lucide-react";
import toast from "react-hot-toast";

import { useNavigate, useParams, useLocation } from "react-router-dom";
import PageLayout from "../../layout/PageLayout";
import SearchableSelect from "../../components/SearchableSelect";
import InputField from "../../components/InputField";
import { useTheme } from "../../context/ThemeContext";
import { showConfirmDialog, showDeleteConfirm, showRestoreConfirm, showSuccessToast, showErrorToast } from "../../utils/notificationUtils";
import {
  getCountriesApi,
  getStatesApi,
  getCitiesApi,
  getCustomerByIdApi, // Added
  getEmployeesApi,
  getRegionsApi,
  getCustomerGroupsApi,
  addCustomerGroupApi,
  addRegionApi,
  addCountryApi,
  addStateApi,
  addCityApi,
  addCustomerApi,
  updateCustomerApi,
  searchCustomerApi,
  deleteCustomerApi,
  restoreCustomerApi,
  searchCountryApi,
  searchStateApi,
  searchCityApi,
  searchRegionApi,
  searchCustomerGroupApi,
  updateCountryApi,
  updateStateApi,
  updateCityApi,
  updateRegionApi,
  updateCustomerGroupApi,
} from "../../services/allAPI";
import { hasPermission } from "../../utils/permissionUtils";
import { PERMISSIONS } from "../../constants/permissions";
import AddModal from "../../components/modals/AddModal";
import ContentCard from "../../components/ContentCard";
import { useDashboard } from "../../context/DashboardContext";

// ----------------- Utilities -----------------
const parseArrayFromResponse = (res) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (res.data?.records) return res.data.records;
  if (res.records) return res.records;
  const maybeArray = Object.values(res).find((v) => Array.isArray(v));
  return Array.isArray(maybeArray) ? maybeArray : [];
};

// ----------------- Main Component -----------------
const NewCustomer = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isEditMode = Boolean(id);
  const { invalidateDashboard } = useDashboard();
  const { theme } = useTheme();

  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isInactive, setIsInactive] = useState(false);

  // New Modal States
  const [addCountryModalOpen, setAddCountryModalOpen] = useState(false);
  const [addStateModalOpen, setAddStateModalOpen] = useState(false);
  const [addCityModalOpen, setAddCityModalOpen] = useState(false);
  const [addCustomerGroupModalOpen, setAddCustomerGroupModalOpen] = useState(false);
  const [addRegionModalOpen, setAddRegionModalOpen] = useState(false);

  // Edit Modal States
  const [editCountryModalOpen, setEditCountryModalOpen] = useState(false);
  const [countryEditData, setCountryEditData] = useState({ id: null, name: "" });

  const [editStateModalOpen, setEditStateModalOpen] = useState(false);
  const [stateEditData, setStateEditData] = useState({ id: null, name: "" });

  const [editCityModalOpen, setEditCityModalOpen] = useState(false);
  const [cityEditData, setCityEditData] = useState({ id: null, name: "" });

  const [editRegionModalOpen, setEditRegionModalOpen] = useState(false);
  const [regionEditData, setRegionEditData] = useState({ id: null, name: "" });

  const [editCustomerGroupModalOpen, setEditCustomerGroupModalOpen] = useState(false);
  const [customerGroupEditData, setCustomerGroupEditData] = useState({ id: null, name: "" });

  // New Item States
  const [newCountryName, setNewCountryName] = useState("");
  const [newState, setNewState] = useState({ name: "", countryId: "" });
  const [newCity, setNewCity] = useState({ name: "", countryId: "", stateId: "" });
  const [newGroupName, setNewGroupName] = useState("");
  const [newRegionName, setNewRegionName] = useState("");

  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);
  const [statesMaster, setStatesMaster] = useState([]);
  const [citiesMaster, setCitiesMaster] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [regions, setRegions] = useState([]);
  const [customerGroups, setCustomerGroups] = useState([]);

  const [form, setForm] = useState({
    companyName: "",
    countryId: null,
    stateId: null,
    cityId: null,
    contactName: "",
    contactTitle: "",
    customerGroupId: null,
    regionId: null,
    address: "",
    region: "",
    postalCode: "",
    phone: "",
    website: "",
    fax: "",
    email: "",
    emailAddress: "",
    previousCredit: "",
    orderBookerId: null,
    salesManId: null,
    pan: "",
    gstin: "",
    addressLine1: "",
    addressLine2: "",
  });

  const update = (k, v) => {
    if (k === "phone") {
      // Numbers only, strictly max 10 chars
      const val = v.replace(/\D/g, "").slice(0, 10);
      setForm((p) => ({ ...p, [k]: val }));
    } else if (k === "postalCode") {
      // Numbers only, strictly max 6 chars
      const val = v.replace(/\D/g, "").slice(0, 6);
      setForm((p) => ({ ...p, [k]: val }));
    } else {
      setForm((p) => ({ ...p, [k]: v }));
    }
  };

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    if (location.state?.preservedState) {
      setForm(prev => ({ ...prev, ...location.state.preservedState }));

      // Restore Cascading Lists if IDs exist
      if (location.state.preservedState.countryId) {
        loadStatesForCountry(location.state.preservedState.countryId, {
          preserve: true,
          presetStateId: location.state.preservedState.stateId,
          presetCityId: location.state.preservedState.cityId
        });
      }
      if (location.state.preservedState.stateId) {
        loadCitiesForState(location.state.preservedState.stateId, {
          preserve: true,
          presetCityId: location.state.preservedState.cityId
        });
      }
    }

    if (location.state?.newEmployeeId && location.state?.field) {
      const { newEmployeeId, field } = location.state;
      getEmployeesApi(1, 5000).then(res => {
        const arr = parseArrayFromResponse(res).map((e) => ({
          id: e.Id ?? e.id,
          name: `${e.FirstName || e.firstName || ''} ${e.LastName || e.lastName || ''}`,
        }));
        setEmployees(arr);

        if (field === 'orderBooker') {
          update("orderBookerId", newEmployeeId);
        }
        if (field === 'salesMan') {
          update("salesManId", newEmployeeId);
        }
      });
    }

    if (location.state?.preservedState || (location.state?.newEmployeeId && location.state?.field)) {
      // Clear the state so refreshing the page doesn't run this again with old data
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  useEffect(() => {
    if (isEditMode) loadCustomerForEdit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadLookups = async () => {
    try {
      setIsLoading(true);
      const c = await getCountriesApi(1, 5000);
      const countriesArr = parseArrayFromResponse(c);
      setCountries(countriesArr);

      const s = await getStatesApi(1, 5000);
      const statesArr = parseArrayFromResponse(s);
      setStates(statesArr);
      setStatesMaster(statesArr);

      const ct = await getCitiesApi(1, 5000);
      const citiesArr = parseArrayFromResponse(ct);
      setCities(citiesArr);
      setCitiesMaster(citiesArr);

      const emp = await getEmployeesApi(1, 5000);
      setEmployees(parseArrayFromResponse(emp).map((e) => ({ id: e.Id ?? e.id, name: `${e.FirstName || e.firstName || ''} ${e.LastName || e.lastName || ''}` })));

      const reg = await getRegionsApi(1, 5000);
      setRegions(parseArrayFromResponse(reg).map(r => ({
        ...r,
        id: r.Id ?? r.id ?? r.regionId ?? r.RegionId,
        name: r.regionName ?? r.RegionName ?? r.name ?? ""
      })));

      const cg = await getCustomerGroupsApi(1, 5000);
      setCustomerGroups(parseArrayFromResponse(cg).map(g => ({
        ...g,
        id: g.Id ?? g.id ?? g.customerGroupId ?? g.CustomerGroupId,
        name: g.GroupName ?? g.groupName ?? g.name ?? ""
      })));
    } catch (err) {
      console.error("lookup load error", err);
      toast.error("Failed to load lookups");
    } finally {
      setIsLoading(false);
    }
  };

  const loadStatesForCountry = (countryId, { preserve = false, presetStateId, presetCityId } = {}) => {
    const filteredStates = (statesMaster || []).filter((s) => String(s.CountryId ?? s.countryId ?? s.countryId) === String(countryId));
    setStates(filteredStates);

    const filteredCities = (citiesMaster || []).filter((c) => String(c.CountryId ?? c.countryId) === String(countryId));
    setCities(filteredCities);

    if (!preserve) {
      setForm((p) => ({ ...p, stateId: null, cityId: null }));
    } else {
      setForm((p) => ({
        ...p,
        stateId: presetStateId ?? p.stateId,
        cityId: presetCityId ?? p.cityId,
      }));
    }
  };

  const loadCitiesForState = (stateId, { preserve = false, presetCityId } = {}) => {
    const filteredCities = (citiesMaster || []).filter((c) => String(c.StateId ?? c.stateId) === String(stateId));
    setCities(filteredCities);
    if (!preserve) {
      setForm((p) => ({ ...p, cityId: null }));
    } else {
      setForm((p) => ({ ...p, cityId: presetCityId ?? p.cityId }));
    }
  };

  const loadCustomerForEdit = async () => {
    try {
      setIsLoading(true);

      const stateCustomer = location.state?.customer;
      const stateIsInactive = location.state?.isInactive;

      const populate = (s) => {
        if (!s) return;
        setIsInactive(s.IsActive === 0 || s.DeleteDate != null || stateIsInactive === true);
        const presetStateId = s.StateId ?? s.stateId ?? null;
        const presetCityId = s.CityId ?? s.cityId ?? null;

        setForm((p) => ({
          ...p,
          companyName: s.CompanyName || s.companyName || s.Name || s.name || "",
          countryId: s.CountryId ?? s.countryId ?? null,
          stateId: presetStateId,
          cityId: presetCityId,
          contactName: s.ContactName || s.contactName || "",
          contactTitle: s.ContactTitle || s.contactTitle || "",
          customerGroupId:
            ((s.customerGroupId ?? s.CustomerGroupId ?? s.customerGroupID ?? s.CustomerGroupID ?? s.customerGroup ?? s.CustomerGroup)?.id ??
              (s.customerGroupId ?? s.CustomerGroupId ?? s.customerGroupID ?? s.CustomerGroupID ?? s.customerGroup ?? s.CustomerGroup)?.Id ??
              (s.customerGroupId ?? s.CustomerGroupId ?? s.customerGroupID ?? s.CustomerGroupID ?? s.customerGroup ?? s.CustomerGroup)) ||
            null,
          address: s.Address || s.address || "",
          addressLine1: s.AddressLine1 || s.addressLine1 || s.Address || s.address || "",
          addressLine2: s.AddressLine2 || s.addressLine2 || "",
          regionId:
            ((s.regionId ?? s.RegionId ?? s.region ?? s.Region)?.id ??
              (s.regionId ?? s.RegionId ?? s.region ?? s.Region)?.Id ??
              (s.regionId ?? s.RegionId ?? s.region ?? s.Region)) ||
            null,
          postalCode: s.PostalCode || s.postalCode || "",
          phone: s.Phone || s.phone || "",
          website: s.Website || s.website || "",
          fax: s.Fax || s.fax || "",
          email: s.Email || s.email || "",
          emailAddress: s.EmailAddress || s.emailAddress || "",
          previousCredit: s.PreviousCreditBalance ?? s.PreviousCredit ?? s.previousCreditBalance ?? s.previousCredit ?? "",

          orderBookerId:
            ((s.OrderBookerId ?? s.orderBookerId ?? s.OrderBooker ?? s.orderBooker)?.id ??
              (s.OrderBookerId ?? s.orderBookerId ?? s.OrderBooker ?? s.orderBooker)?.Id ??
              (s.OrderBookerId ?? s.orderBookerId ?? s.OrderBooker ?? s.orderBooker)) ||
            null,
          salesManId:
            ((s.salesManId ?? s.SalesManId ?? s.salesMan ?? s.SalesMan)?.id ??
              (s.salesManId ?? s.SalesManId ?? s.salesMan ?? s.SalesMan)?.Id ??
              (s.salesManId ?? s.SalesManId ?? s.salesMan ?? s.SalesMan)) ||
            null,
          pan: s.PAN ?? s.pan ?? "",
          gstin: s.GSTIN ?? s.gstin ?? s.GSTTIN ?? "",

        }));

        if (s.CountryId ?? s.countryId) {
          loadStatesForCountry(s.CountryId ?? s.countryId, {
            preserve: true,
            presetStateId,
            presetCityId,
          });
        }
        if (s.StateId ?? s.stateId) {
          loadCitiesForState(s.StateId ?? s.stateId, {
            preserve: true,
            presetCityId,
          });
        }
      };

      // Prefer data passed from the list to avoid 404s on missing endpoints
      if (stateCustomer) {
        populate(stateCustomer);
        return;
      }

      // Fetch by ID if not in state
      if (id) {
        const res = await getCustomerByIdApi(id);
        if (res.status === 200) {
          const customerData = res.data.record || res.data;
          populate(customerData);
        } else {
          toast.error("Failed to load customer details");
          navigate("/app/businesspartners/customers");
        }
      }
    } catch (err) {
      console.error(err);
      toast.error("Error loading customer");
    } finally {
      setIsLoading(false);
    }
  };

  // --- SAVE HANDLERS FOR NEW MODALS ---

  const handleSaveCountry = async () => {
    if (!newCountryName.trim()) return toast.error("Country name is required");

    try {
      const searchRes = await searchCountryApi(newCountryName.trim());
      if (searchRes?.status === 200) {
        const rows = searchRes.data.records || searchRes.data || [];
        const existing = rows.find(r => (r.Name || r.name || "").toLowerCase() === newCountryName.trim().toLowerCase());
        if (existing) return toast.error("Country with this name already exists");
      }
    } catch (err) {
      console.error(err);
      return toast.error("Error checking duplicates");
    }

    try {
      let created = null;
      if (typeof addCountryApi === "function") {
        const res = await addCountryApi({ name: newCountryName.trim(), userId: 1 });
        created = res?.data?.record || res?.data || null;
      }

      if (!created || (!created.id && !created.Id && !created.CountryId && !created.countryId)) {
        // Fallback if API fails to return object but claims success (rare, but keeping safety)
        created = { id: `t_${Date.now()}`, CountryName: newCountryName.trim(), name: newCountryName.trim() };
      } else {
        // Normalize
        created = { ...created, CountryName: created.CountryName ?? created.name ?? newCountryName.trim(), name: created.name ?? created.CountryName ?? newCountryName.trim(), id: created.Id ?? created.id };
      }

      setCountries(prev => [created, ...prev]);
      update("countryId", created.id);
      update("stateId", null);
      update("cityId", null);

      // We do NOT call loadStatesForCountry(created.id) here because a new country has no states.
      // Just clearing states is correct.
      setStates([]);
      setCities([]);

      setNewCountryName("");
      setAddCountryModalOpen(false);
      toast.success("Country added successfully");
    } catch (error) {
      if (error.response?.status === 409) {
        toast.error("Country with this name already exists");
      } else {
        console.error("Failed to add country", error);
        toast.error("Failed to add country");
      }
    }
  };

  const handleSaveState = async () => {
    if (!newState.name.trim()) return toast.error("State name is required");
    if (!newState.countryId && newState.countryId !== 0) return toast.error("Country is required");

    try {
      const searchRes = await searchStateApi(newState.name.trim());
      if (searchRes?.status === 200) {
        const rows = searchRes.data || [];
        const items = Array.isArray(rows) ? rows : rows.records || [];
        const existing = items.find(r =>
          (r.Name || r.name || "").toLowerCase() === newState.name.trim().toLowerCase() &&
          String(r.CountryId || r.countryId) === String(newState.countryId)
        );
        if (existing) return toast.error("State with this name already exists in selected country");
      }
    } catch (err) {
      console.error(err);
      return toast.error("Error checking duplicates");
    }

    try {
      let created = null;
      if (typeof addStateApi === "function") {
        const res = await addStateApi({ name: newState.name.trim(), countryId: Number(newState.countryId), userId: 1 });
        created = res?.data?.record || res?.data || null;
      }

      if (!created || (!created.id && !created.Id && !created.StateId && !created.stateId)) {
        created = { id: `t_${Date.now()}`, StateName: newState.name.trim(), CountryId: newState.countryId, name: newState.name.trim() };
      } else {
        created = {
          ...created,
          StateName: created.StateName ?? created.name ?? newState.name.trim(),
          name: created.name ?? created.StateName ?? newState.name.trim(),
          CountryId: created.CountryId ?? newState.countryId,
          id: created.Id ?? created.id
        };
      }

      setStates(prev => [created, ...prev]);
      setStatesMaster(prev => [created, ...prev]);

      if (String(created.CountryId) === String(form.countryId)) {
        update("stateId", created.id);
        update("cityId", null);
        // Similar to Country, a new State has no cities, so clear cities.
        setCities([]);
      }

      setNewState({ name: "", countryId: "" });
      setAddStateModalOpen(false);
      toast.success("State added successfully");
    } catch (error) {
      if (error.response?.status === 409) {
        toast.error("State with this name already exists in selected country");
      } else {
        console.error("Failed to add state", error);
        toast.error("Failed to add state");
      }
    }
  };

  const handleSaveCity = async () => {
    if (!newCity.name.trim()) return toast.error("City name is required");
    if (!newCity.countryId && newCity.countryId !== 0) return toast.error("Country is required");
    if (!newCity.stateId && newCity.stateId !== 0) return toast.error("State is required");

    try {
      const searchRes = await searchCityApi(newCity.name.trim());
      if (searchRes?.status === 200) {
        const rows = searchRes.data.records || searchRes.data || [];
        const items = Array.isArray(rows) ? rows : [];
        const existing = items.find(r =>
          (r.Name || r.name || "").toLowerCase() === newCity.name.trim().toLowerCase() &&
          String(r.StateId || r.stateId) === String(newCity.stateId)
        );
        if (existing) return toast.error("City with this name already exists in selected state");
      }
    } catch (err) {
      console.error(err);
      return toast.error("Error checking duplicates");
    }

    try {
      let created = null;
      if (typeof addCityApi === "function") {
        const res = await addCityApi({
          name: newCity.name.trim(),
          countryId: Number(newCity.countryId),
          stateId: Number(newCity.stateId),
          userId: 1,
        });
        created = res?.data?.record || res?.data || null;
      }

      if (!created || (!created.id && !created.Id && !created.StateId && !created.stateId && !created.CityId && !created.cityId)) {
        created = { id: `t_${Date.now()}`, CityName: newCity.name.trim(), CountryId: newCity.countryId, StateId: newCity.stateId, name: newCity.name.trim() };
      } else {
        created = {
          ...created,
          CityName: created.CityName ?? created.name ?? newCity.name.trim(),
          name: created.name ?? created.CityName ?? newCity.name.trim(),
          CountryId: created.CountryId ?? newCity.countryId,
          StateId: created.StateId ?? newCity.stateId,
          id: created.Id ?? created.id
        };
      }

      setCities(prev => [created, ...prev]);
      setCitiesMaster(prev => [created, ...prev]);

      if (String(created.StateId) === String(form.stateId)) {
        update("cityId", created.id);
      }

      setNewCity({ name: "", countryId: "", stateId: "" });
      setAddCityModalOpen(false);
      toast.success("City added successfully");
    } catch (error) {
      if (error.response?.status === 409) {
        toast.error("City with this name already exists in selected state");
      } else {
        console.error("Failed to update city", error);
        toast.error("Failed to add city");
      }
    }
  };


  const handleSaveCustomerGroup = async () => {
    if (!newGroupName.trim()) return toast.error("Group name required");

    try {
      const searchRes = await searchCustomerGroupApi(newGroupName.trim());
      if (searchRes?.status === 200) {
        const rows = searchRes.data.records || searchRes.data || [];
        const existing = rows.find(r => (r.Name || r.name || r.GroupName || r.groupName || "").toLowerCase() === newGroupName.trim().toLowerCase());
        if (existing) return toast.error("Customer group with this name already exists");
      }
    } catch (err) {
      console.error(err);
      return toast.error("Error checking duplicates");
    }

    try {
      const res = await addCustomerGroupApi({ groupName: newGroupName.trim(), userId: 1 });
      // Optimistic update
      let created = res.data?.record || res.data;

      if (!created || (!created.id && !created.Id)) {
        // Fallback
        created = { id: `t_${Date.now()}`, name: newGroupName.trim(), GroupName: newGroupName.trim() };
      }

      const normalized = {
        ...created,
        GroupName: created.GroupName ?? created.name ?? newGroupName.trim(),
        name: created.name ?? created.GroupName ?? newGroupName.trim(),
        id: created.Id ?? created.id
      };

      setCustomerGroups(prev => [normalized, ...prev]);
      update("customerGroupId", normalized.id);

      setNewGroupName("");
      setAddCustomerGroupModalOpen(false);
      toast.success("Group added");
    } catch (error) {
      if (error.response?.status === 409) {
        toast.error("Customer group with this name already exists");
      } else {
        console.error("Failed to add group", error);
        toast.error("Failed to add group");
      }
    }
  };

  const handleSaveRegion = async () => {
    if (!newRegionName.trim()) return toast.error("Region name required");

    try {
      const searchRes = await searchRegionApi(newRegionName.trim());
      if (searchRes?.status === 200) {
        const rows = searchRes.data.records || searchRes.data || [];
        const existing = rows.find(r => (r.Name || r.name || r.RegionName || r.regionName || "").toLowerCase() === newRegionName.trim().toLowerCase());
        if (existing) return toast.error("Region with this name already exists");
      }
    } catch (err) {
      console.error(err);
      return toast.error("Error checking duplicates");
    }

    try {
      const res = await addRegionApi({ regionName: newRegionName.trim(), userId: 1 });
      let created = res.data?.record || res.data;

      if (!created || (!created.id && !created.Id)) {
        // Fallback
        created = { id: `t_${Date.now()}`, name: newRegionName.trim(), RegionName: newRegionName.trim() };
      }

      const normalized = {
        ...created,
        RegionName: created.RegionName ?? created.name ?? newRegionName.trim(),
        name: created.name ?? created.RegionName ?? newRegionName.trim(),
        id: created.Id ?? created.id
      };

      setRegions(prev => [normalized, ...prev]);
      update("regionId", normalized.id);

      setNewRegionName("");
      setAddRegionModalOpen(false);
      toast.success("Region added");
    } catch (error) {
      if (error.response?.status === 409) {
        toast.error("Region with this name already exists");
      } else {
        console.error("Failed to add region", error);
        toast.error("Failed to add region");
      }
    }
  };

  // --- EDIT HANDLERS ---
  const handleEditCountrySave = async () => {
    if (!countryEditData.name?.trim()) return toast.error("Country name required");
    try {
      const res = await updateCountryApi(countryEditData.id, { name: countryEditData.name.trim(), userId: 1 });
      if (res?.status === 200) {
        toast.success("Country updated");
        setEditCountryModalOpen(false);
        const resC = await getCountriesApi(1, 5000);
        setCountries(parseArrayFromResponse(resC));
      } else toast.error("Update failed");
    } catch (err) { console.error(err); toast.error("Server error"); }
  };

  const handleEditStateSave = async () => {
    if (!stateEditData.name?.trim()) return toast.error("State name required");
    try {
      const currentState = statesMaster.find(s => String(s.id) == String(stateEditData.id) || String(s.Id) == String(stateEditData.id));
      const res = await updateStateApi(stateEditData.id, { name: stateEditData.name.trim(), countryId: currentState?.CountryId || currentState?.countryId, userId: 1 });
      if (res?.status === 200) {
        toast.success("State updated");
        setEditStateModalOpen(false);
        const resS = await getStatesApi(1, 5000);
        const arr = parseArrayFromResponse(resS);
        setStatesMaster(arr);
        if (form.countryId) {
          const filteredStates = arr.filter((s) => String(s.CountryId ?? s.countryId) === String(form.countryId));
          setStates(filteredStates);
        } else {
          setStates(arr);
        }
      } else toast.error("Update failed");
    } catch (err) { console.error(err); toast.error("Server error"); }
  };

  const handleEditCitySave = async () => {
    if (!cityEditData.name?.trim()) return toast.error("City name required");
    try {
      const currentCity = citiesMaster.find(c => String(c.id) == String(cityEditData.id) || String(c.Id) == String(cityEditData.id));
      const res = await updateCityApi(cityEditData.id, { name: cityEditData.name.trim(), stateId: currentCity?.StateId || currentCity?.stateId, countryId: currentCity?.CountryId || currentCity?.countryId, userId: 1 });
      if (res?.status === 200) {
        toast.success("City updated");
        setEditCityModalOpen(false);
        const resC = await getCitiesApi(1, 5000);
        const arr = parseArrayFromResponse(resC);
        setCitiesMaster(arr);
        if (form.stateId) {
          const filteredCities = arr.filter((c) => String(c.StateId ?? c.stateId) === String(form.stateId));
          setCities(filteredCities);
        } else {
          setCities(arr);
        }
      } else toast.error("Update failed");
    } catch (err) { console.error(err); toast.error("Server error"); }
  };

  const handleEditRegionSave = async () => {
    if (!regionEditData.name?.trim()) return toast.error("Region name required");
    try {
      const res = await updateRegionApi(regionEditData.id, { name: regionEditData.name.trim() });
      if (res?.status === 200) {
        toast.success("Region updated");
        setEditRegionModalOpen(false);
        const resR = await getRegionsApi(1, 5000);
        setRegions(parseArrayFromResponse(resR).map(r => ({
          ...r,
          id: r.Id ?? r.id ?? r.regionId ?? r.RegionId,
          name: r.regionName ?? r.RegionName ?? r.name ?? ""
        })));
      } else toast.error("Update failed");
    } catch (err) { console.error(err); toast.error("Server error"); }
  };

  const handleEditCustomerGroupSave = async () => {
    if (!customerGroupEditData.name?.trim()) return toast.error("Group name required");
    try {
      const res = await updateCustomerGroupApi(customerGroupEditData.id, { groupName: customerGroupEditData.name.trim(), userId: 1 });
      if (res?.status === 200) {
        toast.success("Group updated");
        setEditCustomerGroupModalOpen(false);
        const resG = await getCustomerGroupsApi(1, 5000);
        setCustomerGroups(parseArrayFromResponse(resG).map(g => ({
          ...g,
          id: g.Id ?? g.id ?? g.customerGroupId ?? g.CustomerGroupId,
          name: g.GroupName ?? g.groupName ?? g.name ?? ""
        })));
      } else toast.error("Update failed");
    } catch (err) { console.error(err); toast.error("Server error"); }
  };

  const validate = () => {
    // 1. Company Name
    if (!form.companyName?.trim()) return "Company Name required";
    if (form.companyName.trim().length < 2) return "Company Name must be at least 2 characters";
    if (form.companyName.length > 50) return "Company Name cannot exceed 50 characters";

    // 2. Location
    if (!form.countryId) return "Country required";
    if (!form.stateId) return "State required";
    if (!form.cityId) return "City required";

    // 3. Contact Name
    if (form.contactName) {
      if (form.contactName.trim().length < 2) return "Contact Name must be at least 2 characters";
      if (form.contactName.length > 50) return "Contact Name cannot exceed 50 characters";
    }

    // 4. Address
    if (form.addressLine1) {
      if (form.addressLine1.trim().length < 2) return "Address Line 1 must be at least 2 characters";
      if (form.addressLine1.length > 150) return "Address Line 1 cannot exceed 150 characters";
    }
    if (form.addressLine2) {
      if (form.addressLine2.trim().length < 2) return "Address Line 2 must be at least 2 characters";
      if (form.addressLine2.length > 150) return "Address Line 2 cannot exceed 150 characters";
    }

    if (!String(form.previousCredit ?? "").trim()) return "Previous Credit Balance required";
    if (Number.isNaN(Number(form.previousCredit))) return "Previous Credit must be a number";

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

    if (!form.phone?.trim()) return "Phone number is required";
    if (form.phone) {
      if (form.phone.length !== 10) return "Phone number must be exactly 10 digits";
      if (!/^\d+$/.test(form.phone)) return "Phone number can only contain digits";
    }

    if (!form.orderBookerId) return "Order Booker is required";


    if (form.postalCode && form.postalCode.length !== 6) return "Zip Code must be exactly 6 digits";

    const urlRegex = /^(https?:\/\/)/;

    if (form.email && !emailRegex.test(form.email)) return "Email is not valid (must contain @ and . domain)";
    if (form.website && !urlRegex.test(form.website)) return "Website must start with http:// or https://";

    return null;
  };

  const submit = async () => {
    if (isSaving) return;
    const err = validate();
    if (err) return toast.error(err);

    try {
      setIsSaving(true);

      // --- DUPLICATE CHECKS START ---
      // Check Name
      if (form.companyName?.trim()) {
        const searchRes = await searchCustomerApi(form.companyName.trim());
        if (searchRes?.status === 200) {
          const rows = Array.isArray(searchRes.data) ? searchRes.data : searchRes.data?.records || [];
          const existing = rows.find(
            (r) => (r.Name || r.name || r.CompanyName || r.companyName || "").toLowerCase() === form.companyName.trim().toLowerCase() &&
              (isEditMode ? String(r.Id || r.id) !== String(id) : true)
          );
          if (existing) {
            setIsSaving(false);
            return toast.error("Customer with this Company Name already exists");
          }
        }
      }

      // Check Phone
      if (form.phone?.trim()) {
        try {
          const searchRes = await searchCustomerApi(form.phone.trim());
          if (searchRes?.status === 200) {
            const rows = Array.isArray(searchRes.data) ? searchRes.data : searchRes.data?.records || [];
            const existing = rows.find(
              (r) => (r.Phone || r.phone) === form.phone.trim() &&
                (isEditMode ? String(r.Id || r.id) !== String(id) : true)
            );
            if (existing) {
              setIsSaving(false);
              return toast.error("Customer with this Phone Number already exists");
            }
          }
        } catch (e) { console.error(e); }
      }

      // Check Email
      if (form.email?.trim()) {
        try {
          const searchRes = await searchCustomerApi(form.email.trim());
          if (searchRes?.status === 200) {
            const rows = Array.isArray(searchRes.data) ? searchRes.data : searchRes.data?.records || [];
            const existing = rows.find(
              (r) => (r.Email || r.email || "").toLowerCase() === form.email.trim().toLowerCase() &&
                (isEditMode ? String(r.Id || r.id) !== String(id) : true)
            );
            if (existing) {
              setIsSaving(false);
              return toast.error("Customer with this Email already exists");
            }
          }
        } catch (e) { console.error(e); }
      }

      // Check PAN
      if (form.pan?.trim()) {
        try {
          const searchRes = await searchCustomerApi(form.pan.trim());
          if (searchRes?.status === 200) {
            const rows = Array.isArray(searchRes.data) ? searchRes.data : searchRes.data?.records || [];
            const existing = rows.find(
              (r) => (r.PAN || r.pan || "").toLowerCase() === form.pan.trim().toLowerCase() &&
                (isEditMode ? String(r.Id || r.id) !== String(id) : true)
            );
            if (existing) {
              setIsSaving(false);
              return toast.error("Customer with this PAN already exists");
            }
          }
        } catch (e) { console.error(e); }
      }

      // Check GSTIN
      if (form.gstin?.trim()) {
        try {
          const searchRes = await searchCustomerApi(form.gstin.trim());
          if (searchRes?.status === 200) {
            const rows = Array.isArray(searchRes.data) ? searchRes.data : searchRes.data?.records || [];
            const existing = rows.find(
              (r) => (r.GSTIN || r.gstin || "").toLowerCase() === form.gstin.trim().toLowerCase() &&
                (isEditMode ? String(r.Id || r.id) !== String(id) : true)
            );
            if (existing) {
              setIsSaving(false);
              return toast.error("Customer with this GSTIN already exists");
            }
          }
        } catch (e) { console.error(e); }
      }
      // --- DUPLICATE CHECKS END ---

      const payload = {
        name: form.companyName?.trim(),
        countryId: form.countryId ? Number(form.countryId) : null,
        stateId: form.stateId ? Number(form.stateId) : null,
        cityId: form.cityId ? Number(form.cityId) : null,
        contactName: form.contactName?.trim() || null,
        contactTitle: form.contactTitle?.trim() || null,
        address: `${form.addressLine1 || ""} ${form.addressLine2 || ""}`.trim() || null,
        addressLine1: form.addressLine1?.trim() || null,
        addressLine2: form.addressLine2?.trim() || null,
        regionId: form.regionId ? Number(form.regionId) : null,
        postalCode: form.postalCode?.trim() || null,
        phone: form.phone?.trim() || null,
        fax: form.fax?.trim() || null,
        website: form.website?.trim() || null,
        email: form.email?.trim() || null,
        emailAddress: form.emailAddress?.trim() || null,
        previousCreditBalance: Number(form.previousCredit || 0),
        customerGroupId: form.customerGroupId ? Number(form.customerGroupId) : null,
        salesMan: form.salesManId ? Number(form.salesManId) : null,
        orderBooker: form.orderBookerId ? Number(form.orderBookerId) : null,
        pan: form.pan?.trim() || null,
        gstin: form.gstin?.trim() || null,

        userId: 1,
      };

      // call API if present
      if (isEditMode && typeof updateCustomerApi === "function") {
        const res = await updateCustomerApi(id, payload);
        if (res?.status === 200 || res?.status === 201) {
          toast.success("Customer updated");
          invalidateDashboard();
          if (location.state?.returnTo) {
            navigate(location.state.returnTo, { state: { ...location.state, newCustomerId: id, openModalOnReturn: location.state.openModalOnReturn } });
          } else {
            navigate("/app/businesspartners/customers");
          }
          return;
        }
      }

      if (!isEditMode && typeof addCustomerApi === "function") {
        const res = await addCustomerApi(payload);
        if (res?.status === 200 || res?.status === 201) {
          toast.success("Customer created");
          invalidateDashboard();
          const createdId = res.data.record?.id || res.data?.id;
          if (location.state?.returnTo) {
            navigate(location.state.returnTo, { state: { ...location.state, newCustomerId: createdId, openModalOnReturn: location.state.openModalOnReturn } });
          } else {
            navigate("/app/businesspartners/customers");
          }
          return;
        }
      }

      // fallback 
      console.log("Customer payload:", payload);
      toast.success(isEditMode ? "Customer (pretend) updated" : "Customer (pretend) created");
      navigate("/app/businesspartners/customers");
    } catch (err) {
      console.error("submit customer error", err);
      if (err.response?.status === 409) { showErrorToast(err.response.data?.message || "Customer already exists"); } else { showErrorToast("Save failed"); }
    } finally {
      setIsSaving(false);
    }
  };
  const handleDelete = async () => {
    if (!isEditMode || isSaving) return;

    const result = await showDeleteConfirm();

    if (!result.isConfirmed) return;

    try {
      setIsSaving(true);
      if (typeof deleteCustomerApi === "function") {
        await deleteCustomerApi(id, { userId: 1 });

        showSuccessToast("Customer deleted successfully.");

        invalidateDashboard();
        navigate("/app/businesspartners/customers");
        return;
      }

      // fallback
      showSuccessToast("Customer (pretend) deleted.");

      navigate("/app/businesspartners/customers");

    } catch (err) {
      console.error("delete customer failed", err);

      showErrorToast("Delete failed: Something went wrong while deleting the customer.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestore = async () => {
    if (isSaving) return;
    const result = await showRestoreConfirm();

    if (!result.isConfirmed) return;

    try {
      setIsSaving(true);
      if (typeof restoreCustomerApi === "function") {
        await restoreCustomerApi(id, { userId: 1 });
        showSuccessToast("Customer restored successfully");
        invalidateDashboard();
        navigate("/app/businesspartners/customers");
      } else {
        showErrorToast("Restore API not available");
      }
    } catch (err) {
      console.error("restore customer failed", err);
      showErrorToast("Restore failed");
    } finally {
      setIsSaving(false);
    }
  };


  if (isEditMode && isLoading) {
    return (
      <div className={`h-[90vh] flex items-center justify-center ${theme === 'emerald' ? 'bg-emerald-50' : theme === 'purple' ? 'bg-gradient-to-br from-gray-50 to-gray-200' : 'bg-gray-900'}`}>
        <div className="flex flex-col items-center gap-3">
          <div className={`w-10 h-10 border-4 rounded-full animate-spin ${theme === 'emerald' ? 'border-emerald-500 border-t-transparent' : theme === 'purple' ? 'border-[#6448AE] border-t-transparent' : 'border-blue-500 border-t-transparent'}`}></div>
          <span className={`${theme === 'emerald' ? 'text-emerald-700' : theme === 'purple' ? 'text-[#6448AE] font-medium' : 'text-gray-300'}`}>Loading customer...</span>
        </div>
      </div>
    );
  }

  return (
    <PageLayout>
      <div className={`p-6 h-full overflow-y-auto ${theme === 'emerald' ? 'bg-emerald-50 text-gray-800' : theme === 'purple' ? 'bg-gradient-to-br from-gray-50 to-gray-200 text-gray-900' : 'bg-gradient-to-b from-gray-900 to-gray-700 text-white'}`}>
        <ContentCard className="!h-auto !overflow-visible">

          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => {
                    if (location.state?.from) {
                      navigate(location.state.from, { state: { ...location.state } });
                    } else if (location.state?.returnTo) {
                      navigate(location.state.returnTo, { state: { ...location.state } });
                    } else {
                      navigate("/app/businesspartners/customers");
                    }
                  }}
                  className={`${theme === 'emerald' ? 'hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50  hover:bg-purple-100 text-purple-800' : 'hover:bg-gray-700'} p-2 rounded-full`}>
                  <ArrowLeft size={24} />
                </button>
                <h2 className={`text-xl font-bold ${theme === 'purple' ? 'text-[#6448AE]' : theme === 'emerald' ? 'text-gray-800' : 'text-white'}`}>{isEditMode ? (isInactive ? "Restore Customer" : "Edit Customer") : "New Customer"}</h2>
              </div>

              <div className="flex items-center gap-3">
                {isEditMode && !isInactive && hasPermission(PERMISSIONS.CUSTOMERS.DELETE) && (
                  <button
                    onClick={handleDelete}
                    disabled={isSaving}
                    className={`flex items-center gap-2 px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors shadow-lg ${isSaving ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    <Trash2 size={18} />
                    Delete
                  </button>
                )}

                {isEditMode && isInactive && hasPermission(PERMISSIONS.CUSTOMERS.DELETE) && (
                  <button
                    onClick={handleRestore}
                    disabled={isSaving}
                    className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-colors shadow-lg font-medium hover:bg-emerald-800 ${theme === 'emerald' ? 'bg-emerald-700 text-white' : theme === 'purple' ? 'bg-purple-700 text-white' : 'bg-emerald-900 border border-emerald-600 text-emerald-200'
                      } ${isSaving ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    <ArchiveRestore size={18} /> Restore
                  </button>
                )}

                {!isInactive && (isEditMode ? hasPermission(PERMISSIONS.CUSTOMERS.EDIT) : hasPermission(PERMISSIONS.CUSTOMERS.CREATE)) && (
                  <button
                    onClick={submit}
                    disabled={isSaving}
                    className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-colors shadow-lg font-medium ${theme === 'emerald'
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : theme === 'purple'
                          ? ' bg-[#6448AE] hover:bg-[#6E55B6] text-white'
                          : 'bg-gray-700 border border-gray-600 hover:bg-gray-600 text-blue-300'
                      } ${isSaving ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    <Save size={18} />
                    {isEditMode ? "Update" : "Save"}
                  </button>
                )}
              </div>
            </div>
            <hr className="border-gray-300" />
          </div>


          <div className="grid grid-cols-12 gap-x-6 gap-y-4 mx-2">
            {/* 1. Name */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Company Name"
                    id="customer-companyName"
                    name="companyName"
                    required
                    value={form.companyName}
                    onChange={(e) => update("companyName", e.target.value)}
                    disabled={isInactive}
                    placeholder="e.g. Acme Corp"
                    maxLength={150}
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 2. Country */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <SearchableSelect
                    label="Country"
                    id="customer-country"
                    name="countryId"
                    required
                    options={countries.map((c) => ({ id: c.Id ?? c.id, name: c.CountryName ?? c.name }))}
                    value={form.countryId}
                    onChange={(val) => {
                      update("countryId", val);
                      update("stateId", null);
                      update("cityId", null);
                      loadStatesForCountry(val);
                    }}
                    placeholder="--select country--"
                    disabled={isInactive}
                  />
                </div>
                {isEditMode && form.countryId && !isInactive && hasPermission(PERMISSIONS.COUNTRIES.CREATE) && (
                  <button
                    type="button"
                    className={`p-2 mt-6 border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => {
                      const c = countries.find(x => String(x.Id || x.id) == String(form.countryId));
                      setCountryEditData({ id: form.countryId, name: c?.name || c?.CountryName || "" });
                      setEditCountryModalOpen(true);
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                )}
                {(!isEditMode || !form.countryId) && hasPermission(PERMISSIONS.COUNTRIES.CREATE) && !isInactive && (
                  <button
                    type="button"
                    className={`p-2 mt-6 border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => setAddCountryModalOpen(true)}
                  >
                    <Star size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* 3. State */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <SearchableSelect
                    label="State"
                    id="customer-state"
                    name="stateId"
                    required
                    options={states.map((s) => ({ id: s.Id ?? s.id, name: s.StateName ?? s.name }))}
                    value={form.stateId}
                    onChange={(val) => {
                      update("stateId", val);
                      update("cityId", null);
                      loadCitiesForState(val);
                    }}
                    placeholder="--select state--"
                    disabled={isInactive}
                  />
                </div>
                {isEditMode && form.stateId && !isInactive && hasPermission(PERMISSIONS.STATES.CREATE) && (
                  <button
                    type="button"
                    className={`p-2 mt-6 border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => {
                      const s = statesMaster.find(x => String(x.Id || x.id) == String(form.stateId));
                      setStateEditData({ id: form.stateId, name: s?.name || s?.StateName || "" });
                      setEditStateModalOpen(true);
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                )}
                {(!isEditMode || !form.stateId) && hasPermission(PERMISSIONS.STATES.CREATE) && !isInactive && (
                  <button
                    type="button"
                    className={`p-2 mt-6 border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => {
                      setNewState(prev => ({ ...prev, countryId: form.countryId }));
                      setAddStateModalOpen(true);
                    }}
                  >
                    <Star size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* 4. City */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <SearchableSelect
                    label="City"
                    id="customer-city"
                    name="cityId"
                    required
                    options={cities.map((c) => ({ id: c.Id ?? c.id, name: c.CityName ?? c.name }))}
                    value={form.cityId}
                    onChange={(val) => update("cityId", val)}
                    placeholder="--select city--"
                    disabled={isInactive}
                  />
                </div>
                {isEditMode && form.cityId && !isInactive && hasPermission(PERMISSIONS.CITIES.CREATE) && (
                  <button
                    type="button"
                    className={`p-2 mt-6 border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => {
                      const c = citiesMaster.find(x => String(x.Id || x.id) == String(form.cityId));
                      setCityEditData({ id: form.cityId, name: c?.name || c?.CityName || "" });
                      setEditCityModalOpen(true);
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                )}
                {(!isEditMode || !form.cityId) && hasPermission(PERMISSIONS.CITIES.CREATE) && !isInactive && (
                  <button
                    type="button"
                    className={`p-2 mt-6 border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => {
                      setNewCity(prev => ({ ...prev, countryId: form.countryId, stateId: form.stateId }));
                      setAddCityModalOpen(true);
                    }}
                  >
                    <Star size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* 5. Address Line 1 */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Address Line 1"
                    id="customer-addressLine1"
                    name="addressLine1"
                    value={form.addressLine1}
                    onChange={(e) => update("addressLine1", e.target.value)}
                    disabled={isInactive}
                    placeholder="Street address, P.O. box..."
                    className="min-h-[70px]"
                    maxLength={150}
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 6. Address Line 2 */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Address Line 2"
                    id="customer-addressLine2"
                    name="addressLine2"
                    value={form.addressLine2}
                    onChange={(e) => update("addressLine2", e.target.value)}
                    disabled={isInactive}
                    placeholder="Apartment, suite, unit, etc."
                    className="min-h-[70px]"
                    maxLength={150}
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 7. Region */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <SearchableSelect
                    label="Region"
                    id="customer-region"
                    name="regionId"
                    options={regions}
                    value={form.regionId}
                    onChange={(val) => update("regionId", val)}
                    placeholder="--select region--"
                    disabled={isInactive}
                  />
                </div>
                {isEditMode && form.regionId && !isInactive && hasPermission(PERMISSIONS.REGIONS.CREATE) && (
                  <button
                    type="button"
                    className={`p-2 mt-6  border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => {
                      const r = regions.find(x => String(x.regionId || x.Id || x.id) == String(form.regionId));
                      setRegionEditData({ id: form.regionId, name: r?.name || r?.RegionName || r?.regionName || "" });
                      setEditRegionModalOpen(true);
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                )}
                {(!isEditMode || !form.regionId) && hasPermission(PERMISSIONS.REGIONS.CREATE) && !isInactive && (
                  <button
                    type="button"
                    className={`p-2 mt-6  border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => setAddRegionModalOpen(true)}
                  >
                    <Star size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* 8. Postal Code */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Postal Code"
                    id="customer-postalCode"
                    name="postalCode"
                    value={form.postalCode}
                    onChange={(e) => update("postalCode", e.target.value)}
                    disabled={isInactive}
                    placeholder="Zip Code"
                    maxLength={6}
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 9. Contact Name */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Contact Name"
                    id="customer-contactName"
                    name="contactName"
                    value={form.contactName}
                    onChange={(e) => update("contactName", e.target.value)}
                    disabled={isInactive}
                    placeholder="e.g. John Doe"
                    maxLength={50}
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 10. Contact Title */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Contact Title"
                    name="contactTitle"
                    value={form.contactTitle}
                    onChange={(e) => update("contactTitle", e.target.value)}
                    disabled={isInactive}
                    placeholder="e.g. Manager"
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 11. Phone */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Phone"
                    id="customer-phone"
                    name="phone"
                    required
                    value={form.phone}
                    onChange={(e) => update("phone", e.target.value)}
                    disabled={isInactive}
                    placeholder="10-digit number"
                    maxLength={10}
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 12. Fax */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Fax"
                    name="fax"
                    value={form.fax}
                    onChange={(e) => update("fax", e.target.value)}
                    disabled={isInactive}
                    placeholder="Fax Number"
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 13. Email Address */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Email Address"
                    name="emailAddress"
                    type="email"
                    value={form.emailAddress}
                    onChange={(e) => update("emailAddress", e.target.value)}
                    disabled={isInactive}
                    placeholder="admin@example.com"
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 14. Email */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Email"
                    id="customer-email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => update("email", e.target.value)}
                    disabled={isInactive}
                    placeholder="info@example.com"
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 15. Website */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Website"
                    name="website"
                    value={form.website}
                    onChange={(e) => update("website", e.target.value)}
                    disabled={isInactive}
                    placeholder="https://example.com"
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 16. Customer Group */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <SearchableSelect
                    label="Customer Group"
                    options={customerGroups}
                    value={form.customerGroupId}
                    onChange={(val) => update("customerGroupId", val)}
                    placeholder="--select group--"
                    disabled={isInactive}
                  />
                </div>
                {isEditMode && form.customerGroupId && !isInactive && hasPermission(PERMISSIONS.CUSTOMER_GROUPS.CREATE) && (
                  <button
                    type="button"
                    className={`p-2 mt-6  border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => {
                      const g = customerGroups.find(x => String(x.Id || x.id) == String(form.customerGroupId));
                      setCustomerGroupEditData({ id: form.customerGroupId, name: g?.GroupName || g?.groupName || g?.name || "" });
                      setEditCustomerGroupModalOpen(true);
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                )}
                {(!isEditMode || !form.customerGroupId) && hasPermission(PERMISSIONS.CUSTOMER_GROUPS.CREATE) && !isInactive && (
                  <button
                    type="button"
                    className={`p-2 mt-6  border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => setAddCustomerGroupModalOpen(true)}
                  >
                    <Star size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* 17. PAN (Left) */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="PAN"
                    name="pan"
                    value={form.pan}
                    onChange={(e) => update("pan", e.target.value.toUpperCase())}
                    disabled={isInactive}
                    placeholder="e.g. ABCDE1234F"
                    maxLength={10}
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 18. Previous Credit Balance (Right) */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="Previous Credit Balance"
                    id="customer-previousCredit"
                    name="previousCredit"
                    type="number"
                    required
                    value={form.previousCredit}
                    onChange={(e) => update("previousCredit", e.target.value)}
                    disabled={isInactive}
                    placeholder="0.00"
                    formatted
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 19. GSTIN (Left) */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <InputField
                    label="GSTIN"
                    name="gstin"
                    value={form.gstin}
                    onChange={(e) => update("gstin", e.target.value.toUpperCase())}
                    disabled={isInactive}
                    placeholder="e.g. 27ABCDE1234F1Z5"
                    maxLength={15}
                  />
                </div>
                {/* Spacer */}
                <div className="w-[38px]"></div>
              </div>
            </div>

            {/* 20. Salesman (Left) */}
            <div className="col-span-12 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <SearchableSelect
                    label="Salesman"
                    options={employees}
                    value={form.salesManId}
                    onChange={(val) => update("salesManId", val)}
                    placeholder="--select salesman--"
                    disabled={isInactive}
                    direction="up"
                  />
                </div>
                {/* Add button logic for Salesman if needed, mirroring OrderBooker */}
                {(!isEditMode || !form.salesManId) && hasPermission(PERMISSIONS.HR.EMPLOYEES.CREATE) && !isInactive && (
                  <button
                    type="button"
                    className={`p-2 mt-6 border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => navigate("/app/hr/newemployee", { state: { returnTo: location.pathname, field: "salesMan", from: location.pathname, preservedState: form } })}
                  >
                    <Star size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* 21. Order Booker (Right) */}
            <div className="col-span-12 mb-5 md:col-span-6">
              <div className="flex items-center gap-2">
                <div className="flex-1 font-medium">
                  <SearchableSelect
                    label="Order Booker"
                    required
                    options={employees}
                    value={form.orderBookerId}
                    onChange={(val) => update("orderBookerId", val)}
                    placeholder="--select order booker--"
                    direction="up"
                    disabled={isInactive}
                  />
                </div>
                {isEditMode && form.orderBookerId && !isInactive && hasPermission(PERMISSIONS.HR.EMPLOYEES.EDIT) && (
                  <button
                    type="button"
                    className={`p-2 mt-6 border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => navigate(`/app/hr/newemployee/${form.orderBookerId}`, { state: { returnTo: location.pathname, from: location.pathname, preservedState: form } })}
                  >
                    <Pencil size={16} />
                  </button>
                )}
                {(!isEditMode || !form.orderBookerId) && hasPermission(PERMISSIONS.HR.EMPLOYEES.CREATE) && !isInactive && (
                  <button
                    type="button"
                    className={`p-2 mt-6 border rounded flex items-center justify-center  ${theme === 'emerald' ? 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200' : theme === 'purple' ? 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100' : 'bg-gray-800 border-gray-600 text-yellow-400'}`}
                    onClick={() => navigate("/app/hr/newemployee", { state: { returnTo: location.pathname, field: "orderBooker", from: location.pathname, preservedState: form } })}
                  >
                    <Star size={16} />
                  </button>
                )}
              </div>
            </div>

          </div>
        </ContentCard>

      </div>

      {/* =============================
            ADD COUNTRY MODAL 
        ============================== */}
      <AddModal
        isOpen={addCountryModalOpen}
        onClose={() => setAddCountryModalOpen(false)}
        onSave={handleSaveCountry}
        title="Add Country"
        width="600px"
      >
        <div className="space-y-4">
          <div>
            <InputField
              label="Country Name"
              required
              value={newCountryName}
              onChange={(e) => setNewCountryName(e.target.value)}
              placeholder="Enter Country Name"
            />
          </div>
        </div>
      </AddModal>

      {/* =============================
            ADD STATE MODAL 
        ============================== */}
      <AddModal
        isOpen={addStateModalOpen}
        onClose={() => setAddStateModalOpen(false)}
        onSave={handleSaveState}
        title="Add State"
        width="600px"
      >
        <div className="space-y-4">
          <div>
            <label className={`text-sm mb-1 block ${theme === 'emerald' ? 'text-gray-800' : theme === 'purple' ? 'text-purple-900' : 'text-gray-300'}`}>Country *</label>
            <SearchableSelect
              options={countries.map(c => ({ id: c.Id ?? c.id ?? c.CountryId ?? c.countryId, name: c.CountryName || c.name || c.countryName }))}
              value={newState.countryId}
              onChange={(val) => setNewState({ ...newState, countryId: val })}
              placeholder="Select Country"
            />
          </div>
          <div>
            <InputField
              label="State Name"
              required
              value={newState.name}
              onChange={(e) => setNewState({ ...newState, name: e.target.value })}
              placeholder="Enter State Name"
            />
          </div>
        </div>
      </AddModal>

      {/* =============================
            ADD CITY MODAL 
        ============================== */}
      <AddModal
        isOpen={addCityModalOpen}
        onClose={() => setAddCityModalOpen(false)}
        onSave={handleSaveCity}
        title="Add City"
        width="600px"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`text-sm mb-1 block ${theme === 'emerald' ? 'text-gray-800' : theme === 'purple' ? 'text-purple-900' : 'text-gray-300'}`}>Country *</label>
              <SearchableSelect
                options={countries.map(c => ({ id: c.Id ?? c.id ?? c.CountryId ?? c.countryId, name: c.CountryName || c.name || c.countryName }))}
                value={newCity.countryId}
                onChange={(val) => setNewCity(prev => ({ ...prev, countryId: val, stateId: "" }))}
                placeholder="Select Country"
              />
            </div>
            <div>
              <label className={`text-sm mb-1 block ${theme === 'emerald' ? 'text-gray-800' : theme === 'purple' ? 'text-purple-900' : 'text-gray-300'}`}>State *</label>
              <SearchableSelect
                options={(statesMaster || [])
                  .filter(s => !newCity.countryId || String(s.CountryId ?? s.countryId) === String(newCity.countryId))
                  .map(s => ({ id: s.Id ?? s.id ?? s.StateId ?? s.stateId, name: s.StateName || s.name || s.stateName }))}
                value={newCity.stateId}
                onChange={(val) => setNewCity(prev => ({ ...prev, stateId: val }))}
                placeholder="Select State"
              />
            </div>
          </div>
          <div>
            <InputField
              label="City Name"
              required
              value={newCity.name}
              onChange={(e) => {
                const val = e.target.value;
                setNewCity(prev => ({ ...prev, name: val }));
              }}
              placeholder="Enter City Name"
            />
          </div>
        </div>
      </AddModal>

      {/* =============================
            ADD CUSTOMER GROUP MODAL 
        ============================== */}
      <AddModal
        isOpen={addCustomerGroupModalOpen}
        onClose={() => setAddCustomerGroupModalOpen(false)}
        onSave={handleSaveCustomerGroup}
        title="Add Customer Group"
        width="600px"
      >
        <div className="space-y-4">
          <div>
            <InputField
              label="Group Name"
              required
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="Enter Group Name"
            />
          </div>
        </div>
      </AddModal>

      {/* =============================
            ADD REGION MODAL 
        ============================== */}
      <AddModal
        isOpen={addRegionModalOpen}
        onClose={() => setAddRegionModalOpen(false)}
        onSave={handleSaveRegion}
        title="Add Region"
        width="600px"
      >
        <div className="space-y-4">
          <div>
            <InputField
              label="Region Name"
              required
              value={newRegionName}
              onChange={(e) => setNewRegionName(e.target.value)}
              placeholder="Enter Region Name"
            />
          </div>
        </div>
      </AddModal>

      {/* --- EDIT MODALS --- */}
      {/* Edit Country */}
      <AddModal
        isOpen={editCountryModalOpen}
        onClose={() => setEditCountryModalOpen(false)}
        onSave={handleEditCountrySave}
        title={`Edit Country (${countryEditData.name})`}
        saveText="Save"
        zIndex={1150}
      >
        <InputField value={countryEditData.name} onChange={e => setCountryEditData(p => ({ ...p, name: e.target.value }))} autoFocus required />
      </AddModal>

      {/* Edit State */}
      <AddModal
        isOpen={editStateModalOpen}
        onClose={() => setEditStateModalOpen(false)}
        onSave={handleEditStateSave}
        title={`Edit State (${stateEditData.name})`}
        saveText="Save"
        zIndex={1150}
      >
        <InputField value={stateEditData.name} onChange={e => setStateEditData(p => ({ ...p, name: e.target.value }))} autoFocus required />
      </AddModal>

      {/* Edit City */}
      <AddModal
        isOpen={editCityModalOpen}
        onClose={() => setEditCityModalOpen(false)}
        onSave={handleEditCitySave}
        title={`Edit City (${cityEditData.name})`}
        saveText="Save"
        zIndex={1150}
      >
        <InputField value={cityEditData.name} onChange={e => setCityEditData(p => ({ ...p, name: e.target.value }))} autoFocus required />
      </AddModal>

      {/* Edit Region */}
      <AddModal
        isOpen={editRegionModalOpen}
        onClose={() => setEditRegionModalOpen(false)}
        onSave={handleEditRegionSave}
        title={`Edit Region (${regionEditData.name})`}
        saveText="Save"
        zIndex={1150}
      >
        <InputField value={regionEditData.name} onChange={e => setRegionEditData(p => ({ ...p, name: e.target.value }))} autoFocus required />
      </AddModal>

      {/* Edit Customer Group */}
      <AddModal
        isOpen={editCustomerGroupModalOpen}
        onClose={() => setEditCustomerGroupModalOpen(false)}
        onSave={handleEditCustomerGroupSave}
        title={`Edit Group (${customerGroupEditData.name})`}
        saveText="Save"
        zIndex={1150}
      >
        <InputField value={customerGroupEditData.name} onChange={e => setCustomerGroupEditData(p => ({ ...p, name: e.target.value }))} autoFocus required />
      </AddModal>

    </PageLayout>
  );
};

export default NewCustomer;
