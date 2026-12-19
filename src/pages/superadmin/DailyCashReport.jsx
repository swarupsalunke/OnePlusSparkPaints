import { createElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
    Building2,
    Clock3,
    Download,
    FileText,
    History,
    LayoutDashboard,
    Pencil,
    Plus,
    Save,
    Settings,
    Store,
    Upload,
    Users,
    Wallet,
    X,
    ClipboardCheck,
    Sparkles,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";
import { getDownloadErrorMessage, saveBlob } from "../../utils/documentDownloads";
import CentralizedDailyOperationsDashboard from "./CentralizedDailyOperationsDashboard";
import RecoveryManagement from "./RecoveryManagement";
import AttendanceManagement from "./AttendanceManagement";
import StoreSparkClubManagement from "./StoreSparkClubManagement";
import { useNavigate, useSearchParams } from "react-router-dom";
import "../../css/superadmin/storeManagement.css";

const STORES_API = `${API_BASE_URL}/api/stores`;
const EMPLOYEES_API = `${API_BASE_URL}/api/hr/employees`;
const USERS_API = `${API_BASE_URL}/api/users`;
const DAILY_REPORTS_API = `${API_BASE_URL}/api/daily-cash-reports`;
const managerRoles = ["STORE_MANAGER", "FRANCHISE_MANAGER", "SALES_MANAGER", "PRODUCTION_MANAGER", "ACCOUNT_MANAGER", "MARKETING_MANAGER", "MANAGER"];
const storeOwnershipTypes = [
    { value: "COMPANY_OWNED", label: "Company Owned" },
    { value: "FRANCHISE_OWNED", label: "Franchise Owned" },
    { value: "DEALER_OUTLET", label: "Dealer Outlet" },
    { value: "DISTRIBUTOR_OUTLET", label: "Distributor Outlet" },
];
const emptyManagerAccountForm = () => ({
    name: "",
    email: "",
    mobile: "",
    password: "",
    role: "STORE_MANAGER",
    department: "Store",
    designation: "Store Manager",
});
const localDateTime = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString();
};
const resolveAssignedCashier = (store, shift, employees) => {
    const assignment = store?.cashierAssignment || {};
    if (assignment.dailyReportPermission === false) return { employeeId: "", userId: "", employeeName: "" };
    const shiftKey = String(shift || "").toUpperCase().replace(/\s+/g, "_");
    const matchesShift = assignment.assignedShift === "FULL_DAY" || assignment.assignedShift === shiftKey;
    const primary = assignment.primary || assignment.primaryUser;
    const alternate = assignment.alternate || assignment.alternateUser;
    const usePrimary = matchesShift ? Boolean(primary) : !alternate;
    const user = usePrimary ? assignment.primaryUser : assignment.alternateUser;
    const assigned = usePrimary ? primary : alternate;
    const employeeId = typeof assigned === "object" ? assigned?._id : assigned;
    const employee = typeof assigned === "object"
        ? assigned
        : employees.find((item) => item._id === employeeId);
    return { employeeId: user ? "" : employeeId || "", userId: user ? employeeId || "" : "", employeeName: employee?.name || "" };
};

const emptyForm = () => ({
    storeName: "",
    ownerUsers: [],
    ownerAssignments: [],
    storeType: "Retail Store",
    ownershipType: "COMPANY_OWNED",
    legalBusinessName: "",
    gstin: "",
    whatsappNumber: "",
    storePhoto: null,
    googleMapsLocation: { url: "", latitude: "", longitude: "" },
    address: "",
    city: "",
    district: "",
    state: "",
    pinCode: "",
    contactNumber: "",
    email: "",
    openingDate: "",
    openingTime: "09:00",
    closingTime: "20:00",
    weeklyHoliday: "NONE",
    status: "ACTIVE",
    erpIntegrationEnabled: true,
    documents: [],
    managementNotes: "",
    managerAssignment: {
        user: "",
        employee: "",
        assistantManagerUser: "",
        alternateManagerUser: "",
        reportingAuthority: "",
        assignedStores: [],
        joiningDate: "",
        rolePermissions: [],
        effectiveDate: "",
        fixedMonthlySalary: "",
        monthlySalesTarget: "",
        monthlyCollectionTarget: "",
        expenseApprovalLimit: "",
        discountApprovalLimit: "",
        employmentStatus: "ACTIVE",
        incentivePolicy: {
            cashSales: 1,
            creditWithin60Days: 1,
            credit61To90Days: 0.5,
            pendingBeyond90DaysPenalty: 1,
            excludedProductsSales: 0,
            calculationBasis: "NET_SALES_EX_GST",
            deductPainterCommission: true,
            applySalesExclusions: true,
            eligibilityTargetPercentage: 100,
            paymentPeriodDays: 30,
        },
    },
    employeeAssignments: [],
    cashierAssignment: {
        primary: "",
        alternate: "",
        primaryUser: "",
        alternateUser: "",
        assignedShift: "FULL_DAY",
        effectiveDate: "",
        cashHandlingPermission: true,
        dailyReportPermission: true,
        expenseEntryPermission: false,
        handoverVerified: false,
        takeoverVerified: false,
    },
    transferEmployees: false,
    financialSettings: {
        minimumOpeningCash: "5000",
        maximumClosingCashLimit: "25000",
        dailyExpenseLimit: "2000",
        singleExpenseApprovalLimit: "1000",
        customerCreditApprovalLimit: "0",
        automaticCashLimitAlerts: true,
        mandatoryPhysicalCashVerification: true,
        cashDepositFrequency: "DAILY",
        permittedPaymentModes: ["CASH", "UPI", "CARD", "NET_BANKING"],
    },
    bankAccounts: [],
    bankDetails: [],
    tallyIntegration: {
        enabled: false,
        companyName: "",
        godownLocation: "",
        syncFrequency: "30_MINUTES",
    },
});

const getEmployeeId = (employee) => employee?._id || employee || "";
const normalizeOwnerAssignments = (store) => {
    const assignmentsByOwner = new Map(
        (store.ownerAssignments || []).map((assignment) => [
            getEmployeeId(assignment.owner),
            assignment,
        ])
    );
    return (store.ownerUsers || []).map((ownerValue) => {
        const owner = getEmployeeId(ownerValue);
        const assignment = assignmentsByOwner.get(owner) || {};
        const agreement = assignment.agreement || {};
        return {
            ...assignment,
            owner,
            effectiveDate: assignment.effectiveDate
                ? new Date(assignment.effectiveDate).toISOString().slice(0, 10)
                : "",
            agreement: {
                agreementNumber: agreement.agreementNumber || "",
                agreementType: agreement.agreementType || "",
                startDate: agreement.startDate
                    ? new Date(agreement.startDate).toISOString().slice(0, 10)
                    : "",
                endDate: agreement.endDate
                    ? new Date(agreement.endDate).toISOString().slice(0, 10)
                    : "",
            },
            permissions: assignment.permissions || [],
        };
    });
};
const emptyEmployeeAssignment = (employee) => ({
    employee: employee?._id || "",
    employeeId: employee?.employeeId || "",
    name: employee?.name || "",
    contactNumber: employee?.mobile || "",
    designation: employee?.designation || "",
    monthlySalary: employee?.monthlySalary ?? 0,
    incentivePercent: 1,
    joiningDate: employee?.joiningDate ? new Date(employee.joiningDate).toISOString().slice(0, 10) : "",
    assignmentDate: new Date().toISOString().slice(0, 10),
    employmentStatus: employee?.status || "ACTIVE",
});

const storeToForm = (store, employeeMaster = []) => ({
    ...emptyForm(),
    ...store,
    ownerUsers: (store.ownerUsers || []).map(getEmployeeId),
    ownerAssignments: normalizeOwnerAssignments(store),
    googleMapsLocation: {
        ...emptyForm().googleMapsLocation,
        ...(store.googleMapsLocation || {}),
    },
    openingDate: store.openingDate ? new Date(store.openingDate).toISOString().slice(0, 10) : "",
    employeeAssignments: (store.employeeAssignmentDetails?.length
        ? store.employeeAssignmentDetails.map((assignment) => ({
            ...assignment,
            employee: getEmployeeId(assignment.employee),
            joiningDate: assignment.joiningDate ? new Date(assignment.joiningDate).toISOString().slice(0, 10) : "",
            assignmentDate: assignment.assignmentDate ? new Date(assignment.assignmentDate).toISOString().slice(0, 10) : "",
        }))
        : (store.employeeAssignments || []).some((assignment) => assignment && typeof assignment === "object" && assignment.employee)
            ? store.employeeAssignments.map((assignment) => ({
                ...assignment,
                employee: getEmployeeId(assignment.employee),
                joiningDate: assignment.joiningDate ? new Date(assignment.joiningDate).toISOString().slice(0, 10) : "",
                assignmentDate: assignment.assignmentDate ? new Date(assignment.assignmentDate).toISOString().slice(0, 10) : "",
            }))
            : (store.employeeAssignments || []).map((assignedEmployee) => {
                const employeeId = getEmployeeId(assignedEmployee);
                const employee = employeeMaster.find((item) => item._id === employeeId) ||
                    (typeof assignedEmployee === "object" ? assignedEmployee : { _id: assignedEmployee });
                return emptyEmployeeAssignment(employee);
            })),
    cashierAssignment: {
        ...emptyForm().cashierAssignment,
        ...(store.cashierAssignment || {}),
        primary: getEmployeeId(store.cashierAssignment?.primary || store.cashier),
        alternate: getEmployeeId(store.cashierAssignment?.alternate),
        primaryUser: getEmployeeId(store.cashierAssignment?.primaryUser),
        alternateUser: getEmployeeId(store.cashierAssignment?.alternateUser),
        effectiveDate: store.cashierAssignment?.effectiveDate
            ? new Date(store.cashierAssignment.effectiveDate).toISOString().slice(0, 10)
            : "",
        handoverVerified: false,
        takeoverVerified: false,
    },
    managerAssignment: {
        ...emptyForm().managerAssignment,
        ...(store.managerAssignment || {}),
        user: getEmployeeId(store.managerAssignment?.user),
        employee: getEmployeeId(store.managerAssignment?.employee),
        assistantManagerUser: getEmployeeId(store.managerAssignment?.assistantManagerUser),
        alternateManagerUser: getEmployeeId(store.managerAssignment?.alternateManagerUser),
        assignedStores: (store.managerAssignment?.assignedStores || []).map(getEmployeeId),
        joiningDate: store.managerAssignment?.joiningDate
            ? new Date(store.managerAssignment.joiningDate).toISOString().slice(0, 10)
            : "",
        effectiveDate: store.managerAssignment?.effectiveDate
            ? new Date(store.managerAssignment.effectiveDate).toISOString().slice(0, 10)
            : "",
        incentivePolicy: {
            ...emptyForm().managerAssignment.incentivePolicy,
            ...(store.managerAssignment?.incentivePolicy || {}),
        },
    },
    financialSettings: {
        ...emptyForm().financialSettings,
        ...(store.financialSettings || {}),
    },
    bankAccounts: (store.bankAccounts || []).map((assignment) => ({
        ...assignment,
        masterAccount: assignment.bankMasterAccount,
        bankMasterAccount: getEmployeeId(assignment.bankMasterAccount),
    })),
    bankDetails: (store.bankDetails || []).map((details) => ({
        ...details,
        accountNumber: "",
    })),
    tallyIntegration: {
        ...emptyForm().tallyIntegration,
        ...(store.tallyIntegration || {}),
    },
});

const documentDownloadKey = (document) => document?._id || document?.publicId || document?.url || "";
const bankDetailsKey = (details) => details?._id || details?.clientId || "";

const emptyDailyReport = () => ({
    reportDate: localDateTime().slice(0, 10),
    reportTime: localDateTime().slice(11, 16),
    shift: "Full Day",
    branch: "",
    storeName: "",
    storeId: "",
    cashierId: "",
    cashierEmployeeId: "",
    openingCashBalance: "0",
    previousClosingAmount: "",
    openingBalanceReason: "",
});

const emptyStoreBankDetailsForm = () => ({
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    upiId: "",
    merchantQrPosId: "",
    accountType: "CURRENT",
});

const employeeAssignmentForm = () => ({
    name: "",
    email: "",
    mobile: "",
    designation: "Store Assistant",
    password: "",
    monthlySalary: "",
    incentivePercent: "1",
    joiningDate: "",
    assignmentDate: new Date().toISOString().slice(0, 10),
    employmentStatus: "ACTIVE",
});

const cashierAssignmentForm = () => ({
    name: "",
    email: "",
    mobile: "",
    designation: "Cashier",
    password: "",
    cashierType: "PRIMARY",
    assignmentDate: localDateTime().slice(0, 10),
});

const storeSectionTabs = [
    { id: 1, label: "Store Information" },
    { id: 2, label: "Working Hours" },
    { id: 3, label: "Store Manager" },
    { id: 4, label: "Manager Incentive" },
    { id: 5, label: "Employees" },
    { id: 6, label: "Cashier" },
    { id: 7, label: "Financial Settings" },
    { id: 8, label: "Bank & Payments" },
    { id: 9, label: "Tally Integration" },
    { id: 10, label: "Data Fetch" },
    { id: 11, label: "Documents & Notes" },
];

const isInvalidNonNegative = (value) =>
    value !== "" && value !== null && value !== undefined &&
    (!Number.isFinite(Number(value)) || Number(value) < 0);

const validateStoreForm = (form) => {
    if (!form.storeName.trim() || !form.storeType || !form.address.trim()) {
        return [1, "Complete the required Store Information fields before saving."];
    }
    if (form.gstin && !/^[0-9A-Z]{15}$/.test(form.gstin.trim().toUpperCase())) {
        return [1, "Enter a valid 15-character GSTIN or leave the field blank if it does not apply."];
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        return [1, "Enter a valid store email address."];
    }
    if (!form.openingTime || !form.closingTime) {
        return [2, "Set the store opening and closing times before saving."];
    }
    if (form.managerAssignment.user || form.managerAssignment.employee) {
        const manager = form.managerAssignment;
        if (!manager.effectiveDate || manager.fixedMonthlySalary === "" ||
            ["fixedMonthlySalary", "monthlySalesTarget", "monthlyCollectionTarget", "expenseApprovalLimit", "discountApprovalLimit"].some((field) => isInvalidNonNegative(manager[field])) ||
            Number(manager.discountApprovalLimit) > 100) {
            return [3, "Enter a manager assignment date and valid non-negative salary, targets and approval limits; discount cannot exceed 100%."];
        }
        const policy = manager.incentivePolicy;
        if (["cashSales", "creditWithin60Days", "credit61To90Days", "pendingBeyond90DaysPenalty", "excludedProductsSales", "eligibilityTargetPercentage", "paymentPeriodDays"].some((field) => isInvalidNonNegative(policy[field]))) {
            return [4, "Enter valid non-negative incentive policy values."];
        }
    }
    if (form.employeeAssignments.some((assignment) =>
        !assignment.employee || !assignment.assignmentDate ||
        isInvalidNonNegative(assignment.monthlySalary) || isInvalidNonNegative(assignment.incentivePercent)
    )) {
        return [5, "Enter valid employee assignments, dates, salaries and incentives."];
    }
    if ((form.cashierAssignment.primary || form.cashierAssignment.alternate || form.cashierAssignment.primaryUser || form.cashierAssignment.alternateUser) && !form.cashierAssignment.effectiveDate) {
        return [6, "Enter the cashier assignment effective date before saving."];
    }
    if ((form.cashierAssignment.alternate || form.cashierAssignment.alternateUser) &&
        !(form.cashierAssignment.primary || form.cashierAssignment.primaryUser)) {
        return [6, "Assign a primary cashier before adding an alternate cashier."];
    }
    if (["minimumOpeningCash", "maximumClosingCashLimit", "dailyExpenseLimit", "singleExpenseApprovalLimit", "customerCreditApprovalLimit"].some((field) => isInvalidNonNegative(form.financialSettings[field]))) {
        return [7, "Enter valid non-negative financial limits."];
    }
    if (form.tallyIntegration.enabled &&
        (!form.tallyIntegration.companyName.trim() || !form.tallyIntegration.godownLocation.trim())) {
        return [9, "Enter the Tally Company and Godown / Location before saving."];
    }
    return null;
};

function Field({ label, children, className = "" }) {
    return (
        <label className={`store-field ${className}`}>
            <span>{label}</span>
            {children}
        </label>
    );
}

function Section({ title, icon: Icon, children, className = "", active = true }) {
    if (!active) return null;
    return (
        <section className={`store-section ${className}`}>
            <h2>{createElement(Icon, { size: 17 })} {title}</h2>
            {children}
        </section>
    );
}

export default function DailyCashReport() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const token = localStorage.getItem("token");
    const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
    const currentUser = useMemo(() => {
        try {
            return JSON.parse(localStorage.getItem("user") || "{}") || {};
        } catch {
            return {};
        }
    }, []);
    const userRole = String(currentUser.role || "").toUpperCase();
    const userPermissions = Array.isArray(currentUser.permissions) ? currentUser.permissions : [];
    const isAdmin = ["SUPER_ADMIN", "DIRECTOR"].includes(userRole);
    const canCreateStore = isAdmin || (userRole === "STORE_OWNER" && userPermissions.includes("store:create"));
    const canEditStore = isAdmin || (userRole === "STORE_OWNER" && userPermissions.includes("store:update"));
    const canManageStores = canCreateStore || canEditStore;
    const canEditReports = ["SUPER_ADMIN", "DIRECTOR", "MANAGER", "STORE_MANAGER"].includes(userRole) ||
        (userRole === "STORE_OWNER" && userPermissions.includes("daily-report:create"));
    const canApproveReports = isAdmin ||
        (userRole === "STORE_OWNER" && userPermissions.includes("daily-report:approve"));
    const canViewDashboard = ["SUPER_ADMIN", "DIRECTOR"].includes(userRole);
    const canViewStoreFinancials = isAdmin || userRole === "STORE_OWNER" ||
        userRole === "ACCOUNTANT" || userPermissions.includes("store:financial:view");
    const canViewRecovery = isAdmin || userRole === "STORE_OWNER" ||
        (["STORE_MANAGER", "MANAGER"].includes(userRole) && userPermissions.includes("store:financial:view"));
    const canViewAttendance = isAdmin || ["STORE_MANAGER", "MANAGER"].includes(userRole);
    const canViewSparkClub = isAdmin || ["STORE_OWNER", "STORE_MANAGER", "MANAGER"].includes(userRole);
    const requestedTab = searchParams.get("tab");
    const initialTab = requestedTab === "spark-club" && canViewSparkClub
        ? "spark-club"
        : requestedTab === "attendance" && canViewAttendance
        ? "attendance"
        : requestedTab === "recovery" && canViewRecovery
        ? "recovery"
        : canViewDashboard
            ? ["dashboard", "create", "list", "reports"].includes(requestedTab) ? requestedTab : "dashboard"
            : canManageStores
                ? ["create", "list", "reports"].includes(requestedTab) ? requestedTab : (canCreateStore ? "create" : "list")
                : userRole === "STORE_OWNER" ? "list" : "reports";
    const [activeTab, setActiveTab] = useState(initialTab);
    const [activeSection, setActiveSection] = useState(1);
    const [dailyReports, setDailyReports] = useState([]);
    const [loadingReports, setLoadingReports] = useState(false);
    const [reportOptions, setReportOptions] = useState({ cashiers: [], stores: [], employees: [] });
    const [reportOwnershipType, setReportOwnershipType] = useState("COMPANY_OWNED");
    const [newReport, setNewReport] = useState(emptyDailyReport);
    const [newReportPhotos, setNewReportPhotos] = useState({ openingPhotoFile: null, closingPhotoFile: null });
    const [reportFilters, setReportFilters] = useState({ startDate: "", endDate: "", storeName: "", managerName: "" });
    const [creatingReport, setCreatingReport] = useState(false);
    const [loadingOpeningCash, setLoadingOpeningCash] = useState(false);
    const [approvingReportId, setApprovingReportId] = useState("");
    const [form, setForm] = useState(emptyForm);
    const [stores, setStores] = useState([]);
    const [drafts, setDrafts] = useState([]);
    const [draftId, setDraftId] = useState("");
    const [draftSaveStatus, setDraftSaveStatus] = useState("");
    const [draftEnabled, setDraftEnabled] = useState(false);
    const draftIdRef = useRef("");
    const draftSaveQueue = useRef(Promise.resolve());
    const [employees, setEmployees] = useState([]);
    const [managers, setManagers] = useState([]);
    const [owners, setOwners] = useState([]);
    const [editingStoreId, setEditingStoreId] = useState("");
    const [viewingStore, setViewingStore] = useState(null);
    const [managerFormOpen, setManagerFormOpen] = useState(false);
    const [managerForm, setManagerForm] = useState(emptyManagerAccountForm);
    const [managerFormError, setManagerFormError] = useState("");
    const [savingManager, setSavingManager] = useState(false);
    const [employeeFormOpen, setEmployeeFormOpen] = useState(false);
    const [employeeForm, setEmployeeForm] = useState(employeeAssignmentForm);
    const [employeeFormError, setEmployeeFormError] = useState("");
    const [savingEmployee, setSavingEmployee] = useState(false);
    const [cashierFormOpen, setCashierFormOpen] = useState(false);
    const [cashierForm, setCashierForm] = useState(cashierAssignmentForm);
    const [cashierFormError, setCashierFormError] = useState("");
    const [savingCashier, setSavingCashier] = useState(false);
    const [accountTarget, setAccountTarget] = useState(null);
    const [accountPassword, setAccountPassword] = useState("");
    const [accountError, setAccountError] = useState("");
    const [savingAccount, setSavingAccount] = useState(false);
    const [bankDetailsOpen, setBankDetailsOpen] = useState(false);
    const [bankDetailsForm, setBankDetailsForm] = useState(emptyStoreBankDetailsForm);
    const [editingBankDetailsId, setEditingBankDetailsId] = useState("");
    const [bankDetailsError, setBankDetailsError] = useState("");
    const [syncingTally, setSyncingTally] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [downloadingDocumentId, setDownloadingDocumentId] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [storeResponse, optionsResponse, draftsResponse] = await Promise.all([
                axios.get(STORES_API, { headers }),
                canManageStores
                    ? axios.get(`${STORES_API}/options`, { headers })
                    : Promise.resolve({ data: { success: true, employees: [], managers: [], owners: [] } }),
                canManageStores
                    ? axios.get(`${STORES_API}/drafts`, { headers })
                    : Promise.resolve({ data: { success: true, drafts: [] } }),
            ]);
            if (!storeResponse.data?.success || !optionsResponse.data?.success || !draftsResponse.data?.success) {
                throw new Error(storeResponse.data?.message || optionsResponse.data?.message || draftsResponse.data?.message || "Unable to load store data");
            }
            setStores(storeResponse.data.stores || []);
            setDrafts(draftsResponse.data.drafts || []);
            setEmployees(optionsResponse.data.employees || []);
            setManagers(optionsResponse.data.managers || []);
            setOwners(optionsResponse.data.owners || []);
        } catch (requestError) {
            console.error("Load store management data error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to load store data");
        } finally {
            setLoading(false);
        }
    }, [canManageStores, headers]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    useEffect(() => {
        if (
            activeTab === "create" &&
            !editingStoreId &&
            !draftEnabled &&
            JSON.stringify(form) !== JSON.stringify(emptyForm())
        ) {
            setDraftEnabled(true);
        }
    }, [activeTab, draftEnabled, editingStoreId, form]);

    useEffect(() => {
        if (!newReport.branch || !newReport.storeName || !newReport.reportDate || !newReport.reportTime) return undefined;
        let current = true;
        setLoadingOpeningCash(true);
        axios.get(`${DAILY_REPORTS_API}/options`, {
            headers,
            params: {
                branch: newReport.branch,
                storeName: newReport.storeName,
                reportDate: newReport.reportDate,
                reportTime: newReport.reportTime,
            },
        }).then((response) => {
            if (!current || !response.data?.success) return;
            const storeRecord = reportOptions.stores.find((store) => store.storeName === newReport.storeName) ||
                stores.find((store) => store.storeName === newReport.storeName);
            const previousClosingAmount = response.data.previousClosing?.amount;
            const openingCash = previousClosingAmount ??
                storeRecord?.financialSettings?.dailyOpeningCash;
            setNewReport((previous) => ({
                ...previous,
                previousClosingAmount: previousClosingAmount == null ? "" : String(previousClosingAmount),
                openingCashBalance: openingCash == null ? previous.openingCashBalance : String(openingCash),
                openingBalanceReason: "",
            }));
        }).catch((requestError) => {
            if (!current) return;
            console.error("Fetch previous closing cash error:", requestError);
            setError(requestError.response?.data?.message || "Unable to fetch previous closing cash");
        }).finally(() => {
            if (current) setLoadingOpeningCash(false);
        });
        return () => { current = false; };
    }, [headers, newReport.branch, newReport.storeName, newReport.reportDate, newReport.reportTime, reportOptions.stores, stores]);

    const updateForm = (field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
    };

    const updateNested = (section, field, value) => {
        setForm((current) => ({
            ...current,
            [section]: { ...current[section], [field]: value },
        }));
    };

    const saveStoreDraft = useCallback((data = form, step = activeSection) => {
        setDraftSaveStatus("Saving draft...");
        const request = draftSaveQueue.current.catch(() => { }).then(async () => {
            const payload = { draftStep: step, draftData: data };
            if (draftIdRef.current) payload.draftId = draftIdRef.current;
            const response = await axios.post(`${STORES_API}/drafts`, payload, { headers });
            if (!response.data?.success || !response.data?.draft?._id) {
                throw new Error(response.data?.message || "Unable to save store draft");
            }
            const savedDraft = response.data.draft;
            draftIdRef.current = savedDraft._id;
            setDraftId(savedDraft._id);
            setDrafts((current) => [
                savedDraft,
                ...current.filter((draft) => draft._id !== savedDraft._id),
            ]);
            setDraftSaveStatus(`Draft saved at Step ${savedDraft.draftStep}`);
            return savedDraft;
        });
        draftSaveQueue.current = request;
        return request.catch((requestError) => {
            setDraftSaveStatus("Draft save failed");
            throw requestError;
        });
    }, [activeSection, form, headers]);

    const navigateStoreStep = async (targetStep) => {
        setError("");
        if (!editingStoreId && draftEnabled) {
            try {
                await saveStoreDraft(form, activeSection);
            } catch (requestError) {
                console.error("Save store step error:", requestError);
                setError(requestError.response?.data?.message || requestError.message || "Unable to save this store step");
                return;
            }
        }
        setActiveSection(targetStep);
    };

    useEffect(() => {
        if (!canCreateStore || activeTab !== "create" || editingStoreId || !draftEnabled) return undefined;
        const timer = window.setTimeout(() => {
            saveStoreDraft().catch((requestError) => {
                console.error("Auto-save store draft error:", requestError);
                setError(requestError.response?.data?.message || requestError.message || "Unable to auto-save store draft");
            });
        }, 800);
        return () => window.clearTimeout(timer);
    }, [activeTab, activeSection, canCreateStore, draftEnabled, editingStoreId, form, saveStoreDraft]);

    const updateIncentive = (field, value) => {
        setForm((current) => ({
            ...current,
            managerAssignment: {
                ...current.managerAssignment,
                incentivePolicy: {
                    ...current.managerAssignment.incentivePolicy,
                    [field]: value,
                },
            },
        }));
    };

    const updateOwnerSelection = (ownerIds) => {
        setForm((current) => ({
            ...current,
            ownerUsers: ownerIds,
            ownerAssignments: ownerIds.map((owner) =>
                current.ownerAssignments.find((assignment) => assignment.owner === owner) || {
                    owner,
                    businessEntityName: "",
                    loginAccess: true,
                    agreement: { agreementNumber: "", agreementType: "", startDate: "", endDate: "" },
                    permissions: [],
                    effectiveDate: "",
                }
            ),
        }));
    };

    const updateOwnerAssignment = (ownerId, field, value) => {
        setForm((current) => ({
            ...current,
            ownerAssignments: current.ownerAssignments.map((assignment) =>
                assignment.owner === ownerId ? { ...assignment, [field]: value } : assignment
            ),
        }));
    };

    const updateOwnerAgreement = (ownerId, field, value) => {
        setForm((current) => ({
            ...current,
            ownerAssignments: current.ownerAssignments.map((assignment) =>
                assignment.owner === ownerId
                    ? { ...assignment, agreement: { ...assignment.agreement, [field]: value } }
                    : assignment
            ),
        }));
    };

    const updateEmployeeAssignment = (index, field, value) => {
        setForm((current) => ({
            ...current,
            employeeAssignments: current.employeeAssignments.map((assignment, assignmentIndex) =>
                assignmentIndex === index ? { ...assignment, [field]: value } : assignment
            ),
        }));
    };

    const selectAssignedEmployee = (index, employeeId) => {
        const employee = employees.find((item) => item._id === employeeId);
        setForm((current) => ({
            ...current,
            employeeAssignments: current.employeeAssignments.map((assignment, assignmentIndex) =>
                assignmentIndex === index
                    ? { ...assignment, ...emptyEmployeeAssignment(employee) }
                    : assignment
            ),
        }));
    };

    const openEmployeeForm = () => {
        setEmployeeForm(employeeAssignmentForm());
        setEmployeeFormError("");
        setError("");
        setSuccess("");
        setEmployeeFormOpen(true);
    };

    const closeEmployeeForm = () => {
        setEmployeeFormOpen(false);
        setEmployeeForm(employeeAssignmentForm());
        setEmployeeFormError("");
    };

    const createEmployeeUser = async (employee, role, password) => {
        const response = await axios.post(USERS_API, {
            employee: employee._id,
            name: employee.name,
            email: employee.email,
            mobile: employee.mobile,
            designation: employee.designation,
            department: employee.department || "Store",
            branch: form.storeName.trim(),
            password,
            role,
            status: "ACTIVE",
        }, { headers });
        if (!response.data?.success || !response.data?.user?._id) {
            throw new Error(response.data?.message || "User account was not created");
        }
        setEmployees((current) => current.map((item) =>
            item._id === employee._id ? { ...item, hasUserAccount: true } : item
        ));
    };

    const openEmployeeUserForm = (employee, role) => {
        setAccountTarget({ employee, role });
        setAccountPassword("");
        setAccountError("");
    };

    const closeEmployeeUserForm = () => {
        setAccountTarget(null);
        setAccountPassword("");
        setAccountError("");
    };

    const saveEmployeeUser = async () => {
        if (savingAccount || !accountTarget) return;
        if (!accountPassword.trim()) {
            setAccountError("Enter a temporary password.");
            return;
        }
        setSavingAccount(true);
        setAccountError("");
        try {
            await createEmployeeUser(accountTarget.employee, accountTarget.role, accountPassword);
            setSuccess(`${accountTarget.employee.name} was added to User Management.`);
            closeEmployeeUserForm();
        } catch (requestError) {
            console.error("Create employee user error:", requestError);
            setAccountError(requestError.response?.data?.message || requestError.message || "Unable to create user account");
        } finally {
            setSavingAccount(false);
        }
    };

    const openCashierForm = () => {
        setCashierForm(cashierAssignmentForm());
        setCashierFormError("");
        setCashierFormOpen(true);
    };

    const closeCashierForm = () => {
        setCashierFormOpen(false);
        setCashierForm(cashierAssignmentForm());
        setCashierFormError("");
    };

    const addCashier = async () => {
        if (savingCashier) return;
        const name = cashierForm.name.trim();
        const email = cashierForm.email.trim().toLowerCase();
        const mobile = cashierForm.mobile.trim();
        const designation = cashierForm.designation.trim();
        if (!name || !email || !mobile || !designation || !cashierForm.assignmentDate || !cashierForm.password.trim()) {
            setCashierFormError("Complete the cashier details and temporary password.");
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setCashierFormError("Enter a valid cashier email address.");
            return;
        }
        if (employees.some((employee) => employee.email?.trim().toLowerCase() === email)) {
            setCashierFormError("This email already exists in Employee Master. Use a unique email address.");
            return;
        }
        if (cashierForm.cashierType === "ALTERNATE" && !form.cashierAssignment.primary && !form.cashierAssignment.primaryUser) {
            setCashierFormError("Create or assign the Primary Cashier before adding an Alternate Cashier.");
            return;
        }

        setSavingCashier(true);
        setCashierFormError("");
        try {
            const response = await axios.post(EMPLOYEES_API, {
                name,
                email,
                mobile,
                designation,
                department: "Store",
                location: form.storeName.trim(),
                status: "ACTIVE",
            }, { headers });
            const employee = response.data?.employee;
            if (!response.data?.success || !employee?._id) {
                throw new Error(response.data?.message || "Cashier was not created");
            }
            setEmployees((current) => [...current.filter((item) => item._id !== employee._id), employee]);
            setForm((current) => ({
                ...current,
                cashierAssignment: {
                    ...current.cashierAssignment,
                    [cashierForm.cashierType === "PRIMARY" ? "primary" : "alternate"]: employee._id,
                    [cashierForm.cashierType === "PRIMARY" ? "primaryUser" : "alternateUser"]: "",
                    effectiveDate: cashierForm.assignmentDate,
                },
            }));
            closeCashierForm();
            try {
                await createEmployeeUser(employee, "STORE_CASHIER", cashierForm.password);
                setSuccess(`${employee.name} was added to Employee Master and User Management. Save the store to persist the cashier assignment.`);
            } catch (accountRequestError) {
                console.error("Create cashier user error:", accountRequestError);
                setError(`Cashier ${employee.employeeId} was created, but the User account was not: ${accountRequestError.response?.data?.message || accountRequestError.message}. Use Create User to retry, and save the store assignment.`);
            }
        } catch (requestError) {
            console.error("Create store cashier error:", requestError);
            setCashierFormError(requestError.response?.data?.message || requestError.message || "Unable to create cashier");
        } finally {
            setSavingCashier(false);
        }
    };

    const openManagerForm = () => {
        setManagerForm(emptyManagerAccountForm());
        setManagerFormError("");
        setManagerFormOpen(true);
    };

    const closeManagerForm = () => {
        setManagerFormOpen(false);
        setManagerForm(emptyManagerAccountForm());
        setManagerFormError("");
    };

    const createManagerAccount = async () => {
        if (savingManager) return;
        const account = {
            ...managerForm,
            name: managerForm.name.trim(),
            email: managerForm.email.trim().toLowerCase(),
            mobile: managerForm.mobile.trim(),
            department: managerForm.department.trim(),
            designation: managerForm.designation.trim(),
        };
        if (!account.name || !account.email || !account.mobile || !account.password ||
            !account.department || !account.designation || !managerRoles.includes(account.role)) {
            setManagerFormError("Complete all required manager account fields.");
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.email)) {
            setManagerFormError("Enter a valid manager email address.");
            return;
        }
        setSavingManager(true);
        setManagerFormError("");
        try {
            const response = await axios.post(USERS_API, {
                ...account,
                branch: form.storeName.trim(),
                status: "ACTIVE",
            }, { headers });
            const manager = response.data?.user;
            if (!response.data?.success || !manager?._id) {
                throw new Error(response.data?.message || "Manager account was not created");
            }
            setManagers((current) => [...current.filter((item) => item._id !== manager._id), manager]);
            setForm((current) => ({
                ...current,
                managerAssignment: {
                    ...current.managerAssignment,
                    user: manager._id,
                    employee: "",
                    name: manager.name,
                    role: manager.role,
                    department: manager.department,
                    designation: manager.designation,
                    contactNumber: manager.mobile,
                    email: manager.email,
                },
            }));
            closeManagerForm();
            setSuccess(`${manager.name} was added to User Management. Save the store to persist the assignment.`);
        } catch (requestError) {
            console.error("Create store manager account error:", requestError);
            setManagerFormError(requestError.response?.data?.message || requestError.message || "Unable to create manager account");
        } finally {
            setSavingManager(false);
        }
    };

    const addEmployeeAssignment = async () => {
        if (savingEmployee) return;
        const name = employeeForm.name.trim();
        const email = employeeForm.email.trim().toLowerCase();
        const mobile = employeeForm.mobile.trim();
        const designation = employeeForm.designation.trim();
        const monthlySalary = Number(employeeForm.monthlySalary);
        const incentivePercent = Number(employeeForm.incentivePercent);
        if (!name || !email || !mobile || !designation ||
            !employeeForm.joiningDate || !employeeForm.assignmentDate || !employeeForm.password.trim() ||
            employeeForm.monthlySalary === "" || employeeForm.incentivePercent === "" ||
            !Number.isFinite(monthlySalary) || monthlySalary < 0 ||
            !Number.isFinite(incentivePercent) || incentivePercent < 0) {
            setEmployeeFormError("Complete all employee details, temporary password, salary, incentive and both dates.");
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setEmployeeFormError("Enter a valid employee email address.");
            return;
        }
        if (employeeForm.employmentStatus !== "ACTIVE") {
            setEmployeeFormError("A new employee must be active in Employee Master before being assigned to a store.");
            return;
        }
        if (employees.some((employee) => employee.email?.trim().toLowerCase() === email)) {
            setEmployeeFormError("This email already exists in Employee Master. Enter a unique email for the new employee.");
            return;
        }
        setSavingEmployee(true);
        setEmployeeFormError("");
        try {
            const response = await axios.post(EMPLOYEES_API, {
                name,
                email,
                mobile,
                designation,
                status: employeeForm.employmentStatus,
                joiningDate: employeeForm.joiningDate,
            }, { headers });
            if (!response.data?.success || !response.data?.employee?._id) {
                throw new Error(response.data?.message || "Employee was not created");
            }
            const employee = response.data.employee;
            const assignment = {
                ...emptyEmployeeAssignment(employee),
                designation,
                monthlySalary,
                incentivePercent,
                joiningDate: employeeForm.joiningDate,
                assignmentDate: employeeForm.assignmentDate,
                employmentStatus: employeeForm.employmentStatus,
            };
            setEmployees((current) => [...current, employee]);
            setForm((current) => ({
                ...current,
                employeeAssignments: [...current.employeeAssignments, assignment],
            }));
            closeEmployeeForm();
            setError("");
            try {
                await createEmployeeUser(employee, "STORE_EMPLOYEE", employeeForm.password);
                setSuccess(`Employee ${employee.employeeId} was added to Employee Master and User Management. Save the store to persist the assignment.`);
            } catch (accountRequestError) {
                console.error("Create employee user error:", accountRequestError);
                setError(`Employee ${employee.employeeId} was created, but the User account was not: ${accountRequestError.response?.data?.message || accountRequestError.message}. Use Create User to retry, and save the store assignment.`);
            }
        } catch (requestError) {
            console.error("Create store employee error:", requestError);
            setEmployeeFormError(requestError.response?.data?.message || requestError.message || "Unable to create employee");
        } finally {
            setSavingEmployee(false);
        }
    };

    const totalMonthlyPayroll = useMemo(() => {
        const managerId = form.managerAssignment.user || form.managerAssignment.employee;
        const salaryByEmployee = new Map(
            form.employeeAssignments.map((assignment) => [assignment.employee, Number(assignment.monthlySalary) || 0])
        );
        if (managerId) salaryByEmployee.set(managerId, Number(form.managerAssignment.fixedMonthlySalary) || 0);
        return [...salaryByEmployee.values()].reduce((total, salary) => total + salary, 0);
    }, [form.employeeAssignments, form.managerAssignment.user, form.managerAssignment.employee, form.managerAssignment.fixedMonthlySalary]);

    const beginCreate = () => {
        draftIdRef.current = "";
        setDraftId("");
        setDraftSaveStatus("");
        setDraftEnabled(true);
        setEditingStoreId("");
        setForm(emptyForm());
        setActiveSection(1);
        setError("");
        setSuccess("");
        setViewingStore(null);
        setActiveTab("create");
    };

    const beginEdit = (store) => {
        draftIdRef.current = "";
        setDraftId("");
        setDraftEnabled(false);
        setEditingStoreId(store._id);
        setForm(storeToForm(store, employees));
        setActiveSection(1);
        setError("");
        setSuccess("");
        setViewingStore(null);
        setActiveTab("create");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const resumeStoreDraft = (draft) => {
        draftIdRef.current = draft._id;
        setDraftId(draft._id);
        setDraftSaveStatus(`Draft saved at Step ${draft.draftStep}`);
        setDraftEnabled(true);
        setEditingStoreId("");
        setForm(storeToForm({
            ...(draft.draftData || {}),
            storeId: draft.storeId,
            storeCode: draft.storeCode,
        }, employees));
        setActiveSection(draft.draftStep || 1);
        setError("");
        setSuccess("");
        setActiveTab("create");
        setViewingStore(null);
    };

    const submitStore = async (event) => {
        event.preventDefault();
        if (activeSection !== storeSectionTabs.length) return;
        if (!editingStoreId && canCreateStore) {
            try {
                await saveStoreDraft(form, storeSectionTabs.length);
            } catch (requestError) {
                console.error("Save final store draft error:", requestError);
                setError(requestError.response?.data?.message || requestError.message || "Unable to save store draft");
                return;
            }
        }
        const validationError = validateStoreForm(form);
        if (validationError) {
            setActiveSection(validationError[0]);
            setError(validationError[1]);
            return;
        }
        setSaving(true);
        setError("");
        setSuccess("");
        const payload = {
            ...form,
            managerAssignment: form.managerAssignment,
            employeeAssignmentDetails: form.employeeAssignments,
        };
        if (draftIdRef.current) payload.draftId = draftIdRef.current;
        delete payload.openingPhoto;
        delete payload.closingPhoto;
        try {
            const response = editingStoreId
                ? await axios.put(`${STORES_API}/${editingStoreId}`, payload, { headers })
                : await axios.post(STORES_API, payload, { headers });
            if (!response.data?.success) throw new Error(response.data?.message || "Unable to save store");
            setSuccess(response.data.message || (editingStoreId ? "Store updated successfully" : "Store created successfully"));
            const completedDraftId = draftIdRef.current;
            if (completedDraftId) {
                setDrafts((current) => current.filter((draft) => draft._id !== completedDraftId));
            }
            draftIdRef.current = "";
            setDraftId("");
            setDraftEnabled(false);
            setEditingStoreId("");
            setForm(emptyForm());
            setActiveSection(1);
            await loadData();
        } catch (requestError) {
            console.error("Save store error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to save store");
        } finally {
            setSaving(false);
        }
    };

    const uploadDocument = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        const data = new FormData();
        data.append("file", file);
        setUploading(true);
        setError("");
        try {
            const response = await axios.post(`${STORES_API}/documents/upload`, data, {
                headers: { ...headers, "Content-Type": "multipart/form-data" },
            });
            if (!response.data?.success || !response.data?.document?.url) {
                throw new Error(response.data?.message || "Unable to upload document");
            }
            updateForm("documents", [...form.documents, response.data.document]);
        } catch (requestError) {
            console.error("Upload store document error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to upload document");
        } finally {
            setUploading(false);
        }
    };

    const uploadStorePhoto = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        const data = new FormData();
        data.append("file", file);
        setUploading(true);
        setError("");
        try {
            const response = await axios.post(`${STORES_API}/documents/upload`, data, {
                headers: { ...headers, "Content-Type": "multipart/form-data" },
            });
            if (!response.data?.success || !response.data?.document?.url) {
                throw new Error(response.data?.message || "Unable to upload store photo");
            }
            updateForm("storePhoto", {
                ...response.data.document,
                uploadedAt: new Date().toISOString(),
            });
        } catch (requestError) {
            console.error("Upload store photo error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to upload store photo");
        } finally {
            setUploading(false);
        }
    };

    const loadDailyReports = useCallback(async () => {
        setLoadingReports(true);
        setError("");
        try {
            const [response, options] = await Promise.all([
                axios.get(DAILY_REPORTS_API, { headers }),
                axios.get(`${DAILY_REPORTS_API}/options`, { headers }),
            ]);
            if (!response.data?.success || !Array.isArray(response.data.reports) || !options.data?.success) {
                throw new Error(response.data?.message || "Unable to load daily reports");
            }
            setDailyReports(response.data.reports);
            setReportOptions({
                cashiers: options.data.cashiers || [],
                stores: options.data.stores || [],
                employees: options.data.employees || [],
            });
        } catch (requestError) {
            console.error("Load daily reports error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to load daily reports");
        } finally {
            setLoadingReports(false);
        }
    }, [headers]);

    useEffect(() => {
        if (activeTab === "reports") loadDailyReports();
    }, [activeTab, loadDailyReports]);

    const createDailyReport = async (event) => {
        event.preventDefault();
        if (creatingReport) return;
        setCreatingReport(true);
        setError("");
        setSuccess("");
        try {
            if (!newReport.storeId || (!newReport.cashierEmployeeId && !newReport.cashierId)) {
                throw new Error("Select a Store with an assigned daily-report cashier before creating the draft.");
            }
            const reportPayload = { ...newReport };
            delete reportPayload.previousClosingAmount;
            const response = await axios.post(DAILY_REPORTS_API, {
                ...reportPayload,
                status: "DRAFT",
            }, { headers });
            if (!response.data?.success || !response.data.report) {
                throw new Error(response.data?.message || "Unable to create daily report");
            }
            setDailyReports((current) => [response.data.report, ...current]);
            setNewReport(emptyDailyReport());
            const photoState = newReportPhotos;
            setNewReportPhotos({ openingPhotoFile: null, closingPhotoFile: null });
            navigate(`/daily-cash-report/${response.data.report._id}/operations`, { state: photoState });
        } catch (requestError) {
            console.error("Create daily report error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to create daily report");
        } finally {
            setCreatingReport(false);
        }
    };

    const approveDailyReport = async (reportId) => {
        setApprovingReportId(reportId);
        setError("");
        setSuccess("");
        try {
            const response = await axios.post(`${DAILY_REPORTS_API}/${reportId}/approve`, {}, { headers });
            if (!response.data?.success) throw new Error(response.data?.message || "Unable to approve report");
            setSuccess(response.data.message || "Daily report approved");
            await loadDailyReports();
        } catch (requestError) {
            console.error("Approve daily report error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to approve report");
        } finally {
            setApprovingReportId("");
        }
    };

    const verifyDailyReport = async (reportId) => {
        setApprovingReportId(reportId);
        setError("");
        setSuccess("");
        try {
            const response = await axios.post(`${DAILY_REPORTS_API}/${reportId}/verify`, {}, { headers });
            if (!response.data?.success) throw new Error(response.data?.message || "Unable to verify report");
            setSuccess(response.data.message || "Daily report verified");
            await loadDailyReports();
        } catch (requestError) {
            console.error("Verify daily report error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to verify report");
        } finally {
            setApprovingReportId("");
        }
    };

    const approveOpeningCash = async (reportId) => {
        setApprovingReportId(reportId);
        setError("");
        setSuccess("");
        try {
            const response = await axios.post(`${DAILY_REPORTS_API}/${reportId}/opening-balance/approve`, {}, { headers });
            if (!response.data?.success) throw new Error(response.data?.message || "Unable to approve opening cash");
            setSuccess(response.data.message || "Opening cash approved");
            await loadDailyReports();
        } catch (requestError) {
            console.error("Approve opening cash error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to approve opening cash");
        } finally {
            setApprovingReportId("");
        }
    };

    const downloadStoreDocument = async (storeId, document) => {
        if (!document?.url) {
            setError("The document URL is unavailable.");
            return;
        }
        const downloadKey = documentDownloadKey(document);
        setDownloadingDocumentId(downloadKey);
        setError("");
        try {
            const response = storeId && document._id
                ? await axios.get(
                    `${STORES_API}/${storeId}/documents/${document._id}/download`,
                    { headers, responseType: "blob" }
                )
                : await axios.post(
                    `${STORES_API}/documents/download`,
                    { url: document.url, name: document.name },
                    { headers, responseType: "blob" }
                );
            saveBlob(response.data, document.name || "store-document");
        } catch (requestError) {
            console.error("Download store document error:", requestError);
            setError(await getDownloadErrorMessage(requestError, "Unable to download store document"));
        } finally {
            setDownloadingDocumentId("");
        }
    };

    const changeStatus = async (store) => {
        setError("");
        try {
            const status = store.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
            await axios.patch(`${STORES_API}/${store._id}/status`, { status }, { headers });
            await loadData();
        } catch (requestError) {
            console.error("Update store status error:", requestError);
            setError(requestError.response?.data?.message || "Unable to update store status");
        }
    };

    const openBankDetails = () => {
        setBankDetailsError("");
        setEditingBankDetailsId("");
        setBankDetailsForm(emptyStoreBankDetailsForm());
        setBankDetailsOpen(true);
    };

    const closeBankDetails = () => {
        setBankDetailsOpen(false);
        setEditingBankDetailsId("");
        setBankDetailsForm(emptyStoreBankDetailsForm());
        setBankDetailsError("");
    };

    const editStoreBankDetails = (details) => {
        setBankDetailsError("");
        setEditingBankDetailsId(bankDetailsKey(details));
        setBankDetailsForm({
            accountHolderName: details.accountHolderName || "",
            accountNumber: details.accountNumber || "",
            accountNumberLast4: details.accountNumberLast4 || "",
            ifscCode: details.ifscCode || "",
            upiId: details.upiId || "",
            merchantQrPosId: details.merchantQrPosId || "",
            accountType: details.accountType || "CURRENT",
        });
        setBankDetailsOpen(true);
    };

    const submitStoreBankDetails = (event) => {
        event.preventDefault();
        setBankDetailsError("");
        const accountHolderName = bankDetailsForm.accountHolderName.trim();
        const accountNumber = bankDetailsForm.accountNumber.replace(/\s/g, "");
        const ifscCode = bankDetailsForm.ifscCode.trim().toUpperCase();
        const existing = form.bankDetails.find((details) => bankDetailsKey(details) === editingBankDetailsId);
        if (!form.storeName.trim()) {
            setBankDetailsError("Enter the store name first; it is used as the branch name.");
            return;
        }
        if (!accountHolderName ||
            (accountNumber && !/^\d{9,18}$/.test(accountNumber)) ||
            (!accountNumber && !existing) ||
            !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
            setBankDetailsError("Enter the account holder, a valid 9–18 digit account number and IFSC code.");
            return;
        }

        const details = {
            ...(existing?._id ? { _id: existing._id } : {}),
            ...(existing?.clientId ? { clientId: existing.clientId } : {}),
            ...(!existing ? { clientId: `draft-${Date.now()}-${Math.random()}` } : {}),
            accountHolderName,
            branchName: form.storeName.trim(),
            accountNumber: accountNumber || existing?.accountNumber || "",
            accountNumberLast4: accountNumber
                ? accountNumber.slice(-4)
                : existing?.accountNumberLast4 || "",
            ifscCode,
            upiId: bankDetailsForm.upiId.trim(),
            merchantQrPosId: bankDetailsForm.merchantQrPosId.trim(),
            accountType: bankDetailsForm.accountType,
        };
        setForm((current) => ({
            ...current,
            bankDetails: existing
                ? current.bankDetails.map((item) => bankDetailsKey(item) === editingBankDetailsId ? details : item)
                : [...current.bankDetails, details],
        }));
        setBankDetailsOpen(false);
        setEditingBankDetailsId("");
        setBankDetailsForm(emptyStoreBankDetailsForm());
        setSuccess("Bank details added. Save the store on the final step to persist them.");
    };

    const runTallySync = async () => {
        if (!editingStoreId) return;
        setSyncingTally(true);
        setError("");
        try {
            const response = await axios.post(`${STORES_API}/${editingStoreId}/tally-sync`, {}, { headers });
            if (!response.data?.success) throw new Error(response.data?.message || "Tally sync failed");
            setForm((current) => ({ ...current, tallyIntegration: { ...current.tallyIntegration, ...response.data.tallyIntegration } }));
            setSuccess(response.data.message || "Tally stock synchronized");
            await loadData();
        } catch (requestError) {
            console.error("Store Tally sync error:", requestError);
            setError(requestError.response?.data?.message || "Tally stock sync failed");
        } finally {
            setSyncingTally(false);
        }
    };

    const managerAssignmentId = form.managerAssignment.user || form.managerAssignment.employee;
    const selectedManager = managers.find((manager) => manager._id === form.managerAssignment.user) ||
        employees.find((employee) => employee._id === form.managerAssignment.employee);
    const selectedPrimaryCashier = employees.find((employee) => employee._id === form.cashierAssignment.primary) ||
        managers.find((manager) => manager._id === form.cashierAssignment.primaryUser);
    const selectedAlternateCashier = employees.find((employee) => employee._id === form.cashierAssignment.alternate) ||
        managers.find((manager) => manager._id === form.cashierAssignment.alternateUser);
    const cashierEmployees = employees.filter((employee) =>
        form.employeeAssignments.some((row) => row.employee === employee._id) ||
        employee._id === form.managerAssignment.employee ||
        employee._id === form.cashierAssignment.primary || employee._id === form.cashierAssignment.alternate
    );
    const cashierManagers = managers.filter((manager) =>
        manager._id === form.managerAssignment.user ||
        manager._id === form.cashierAssignment.primaryUser || manager._id === form.cashierAssignment.alternateUser
    );
    const selectCashier = (slot, value) => {
        const [type, id] = value.split(":");
        setForm((current) => ({
            ...current,
            cashierAssignment: {
                ...current.cashierAssignment,
                [slot]: type === "employee" ? id : "",
                [`${slot}User`]: type === "user" ? id : "",
            },
        }));
    };
    const assignedEmployeeCount = form.employeeAssignments.length +
        (managerAssignmentId && !form.employeeAssignments.some((item) => item.employee === managerAssignmentId) ? 1 : 0);
    const selectedStoreManager = (store) => store.managerAssignment?.name || store.managerAssignment?.user?.name || store.managerAssignment?.employee?.name || "Not assigned";
    const filteredReports = dailyReports.filter((report) => {
        const date = String(report.reportDate).slice(0, 10);
        return (!reportFilters.startDate || date >= reportFilters.startDate) &&
            (!reportFilters.endDate || date <= reportFilters.endDate) &&
            (!reportFilters.storeName || report.storeName === reportFilters.storeName) &&
            (!reportFilters.managerName || report.storeManagerName === reportFilters.managerName);
    });
    const openingCashHasVariance = newReport.previousClosingAmount !== "" &&
        Number(newReport.openingCashBalance) !== Number(newReport.previousClosingAmount);
    const reportStoreFilters = useMemo(
        () => [...new Set([
            ...stores.map((store) => store.storeName).filter(Boolean),
            ...dailyReports.map((report) => report.storeName).filter(Boolean),
        ])].sort((a, b) => a.localeCompare(b)),
        [stores, dailyReports]
    );
    const selectedReportStore = reportOptions.stores.find((store) => store.storeName === newReport.storeName) ||
        stores.find((store) => store.storeName === newReport.storeName);
    const availableReportStores = reportOptions.stores.filter(
        (store) => (store.ownershipType || "COMPANY_OWNED") === reportOwnershipType
    );
    const reportManagers = [...new Set(dailyReports.map((report) => report.storeManagerName).filter(Boolean))].sort();
    const selectStoreTab = (tab) => {
        setActiveTab(tab);
        navigate(`/store-management?tab=${tab}`);
    };

    useEffect(() => {
        const allowed = requestedTab === "spark-club" ? canViewSparkClub
            : requestedTab === "recovery" ? canViewRecovery
                : requestedTab === "attendance" ? canViewAttendance
                    : requestedTab === "dashboard" ? canViewDashboard
                        : requestedTab === "create" ? canCreateStore
                            : ["list", "reports"].includes(requestedTab);
        if (allowed && requestedTab) setActiveTab(requestedTab);
    }, [requestedTab, canViewSparkClub, canViewRecovery, canViewAttendance, canViewDashboard, canCreateStore]);

    return (
        <div className="store-management-page">
            <header className="store-page-header">
                <div>
                    <p className="store-breadcrumb">{activeTab === "spark-club" ? "Store Management / Spark Club" : "Store Management / Store Master"}</p>
                    <h1>{activeTab === "recovery" ? "Recovery Management" : activeTab === "attendance" ? "Attendance Management" : activeTab === "spark-club" ? "Spark Club Management" : "Daily Multi Shop Operation Report"}</h1>
                    <p className="store-page-subtitle">{activeTab === "recovery" ? "Track customer outstanding invoices, aging and follow-up history." : activeTab === "attendance" ? "Manage centralized employee attendance and corrections." : activeTab === "spark-club" ? "Store-wise Painter registrations, follow-ups, loyalty and activity." : "Create stores and manage store assignments."}</p>
                </div>
                {canCreateStore && !["dashboard", "recovery", "attendance", "spark-club"].includes(activeTab) && <button className="store-primary-button" type="button" onClick={beginCreate}>
                    <Plus size={16} /> New Store
                </button>}
            </header>

            <nav className="store-tabs" aria-label="Store management sections">
                {canViewDashboard && <button className={activeTab === "dashboard" ? "active" : ""} type="button" onClick={() => selectStoreTab("dashboard")}>
                    <LayoutDashboard size={16} /> Dashboard
                </button>}
                {canCreateStore && <button className={activeTab === "create" ? "active" : ""} type="button" onClick={() => selectStoreTab("create")}>
                    <Building2 size={16} /> {editingStoreId ? "Edit Store" : "Store Creation"}
                </button>}
                <button className={activeTab === "list" ? "active" : ""} type="button" onClick={() => selectStoreTab("list")}>
                    <Store size={16} /> View Stores <span>{stores.length}</span>
                </button>
                <button className={activeTab === "reports" ? "active" : ""} type="button" onClick={() => {
                    selectStoreTab("reports");
                }}>
                    <FileText size={16} /> Daily Reports
                </button>
                {canViewRecovery && <button className={activeTab === "recovery" ? "active" : ""} type="button" onClick={() => selectStoreTab("recovery")}>
                    <Wallet size={16} /> Recovery
                </button>}
                {canViewSparkClub && <button className={activeTab === "spark-club" ? "active" : ""} type="button" onClick={() => {
                    selectStoreTab("spark-club");
                }}>
                    <Sparkles size={16} /> Spark Club
                </button>}
                {canViewAttendance && <button className={activeTab === "attendance" ? "active" : ""} type="button" onClick={() => selectStoreTab("attendance")}>
                    <ClipboardCheck size={16} /> Attendance Management
                </button>}
            </nav>

            {error && <div className="store-alert error" role="alert">{error}</div>}
            {success && <div className="store-alert success" role="status">{success}</div>}

            {activeTab === "dashboard" ? (
                <CentralizedDailyOperationsDashboard />
            ) : activeTab === "spark-club" ? (
                <StoreSparkClubManagement embedded />
            ) : activeTab === "create" ? (
                <form className="store-form" onSubmit={submitStore}>
                    <div className="store-form-topline">
                        <div>
                            <h2>{editingStoreId ? "Edit Store" : "Create New Store"}</h2>
                            <p>Store ID and Store Code are generated automatically when your draft is first saved.</p>
                            <p>Draft changes are auto-saved as you work and can be resumed before completing all 11 steps.</p>
                            {canCreateStore && !editingStoreId && drafts.length > 0 && (
                                <label className="store-resume-draft">
                                    <span>Resume a saved draft</span>
                                    <select value={draftId} onChange={(event) => {
                                        const selectedDraft = drafts.find((draft) => draft._id === event.target.value);
                                        if (selectedDraft) resumeStoreDraft(selectedDraft);
                                    }}>
                                        <option value="">Start a new store draft</option>
                                        {drafts.map((draft) => (
                                            <option key={draft._id} value={draft._id}>
                                                {draft.draftData?.storeName || "Untitled Store"} · {draft.storeId} · Step {draft.draftStep}/11
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                        </div>
                        {(editingStoreId || draftId) && (
                            <span className="store-code-badge">
                                {stores.find((store) => store._id === editingStoreId)?.storeCode ||
                                    drafts.find((draft) => draft._id === draftId)?.storeCode ||
                                    drafts.find((draft) => draft._id === draftId)?.storeId ||
                                    ""}
                            </span>
                        )}
                    </div>
                    {!editingStoreId && draftSaveStatus && <p className="store-draft-status" role="status">{draftSaveStatus}</p>}

                    <nav className="store-section-tabs" role="tablist" aria-label="Store setup steps">
                        {storeSectionTabs.map((tab) => (
                            <button
                                key={tab.id}
                                id={`store-step-tab-${tab.id}`}
                                className={activeSection === tab.id ? "active" : ""}
                                type="button"
                                role="tab"
                                aria-selected={activeSection === tab.id}
                                aria-controls="store-step-panel"
                                onClick={() => navigateStoreStep(tab.id)}
                            >
                                <span>{String(tab.id).padStart(2, "0")}</span>{tab.label}
                            </button>
                        ))}
                    </nav>
                    <div
                        id="store-step-panel"
                        className="store-step-panel"
                        role="tabpanel"
                        aria-labelledby={`store-step-tab-${activeSection}`}
                        tabIndex={0}
                    >
                        <Section active={activeSection === 1} title="1. Store Basic Information" icon={Building2}>
                            <div className="store-grid two">
                                <Field label="Store ID"><input value={stores.find((store) => store._id === editingStoreId)?.storeId || drafts.find((draft) => draft._id === draftId)?.storeId || (editingStoreId ? "Loading..." : "Auto generated")} readOnly /></Field>
                                <Field label="Store Code"><input value={stores.find((store) => store._id === editingStoreId)?.storeCode || drafts.find((draft) => draft._id === draftId)?.storeCode || (editingStoreId ? "Loading..." : "Auto generated")} readOnly /></Field>
                                <Field label="Store Type *">
                                    <select required value={form.storeType} onChange={(event) => updateForm("storeType", event.target.value)}>
                                        {["Retail Store", "Warehouse", "Showroom", "Other"].map((type) => <option key={type}>{type}</option>)}
                                    </select>
                                </Field>
                                <Field label="Store Ownership Type *">
                                    <select required value={form.ownershipType} onChange={(event) => updateForm("ownershipType", event.target.value)}>
                                        {storeOwnershipTypes.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                                    </select>
                                </Field>
                                <Field label={form.ownershipType === "FRANCHISE_OWNED" ? "Franchise Name *" : "Store Name *"} className="span-two"><input required value={form.storeName} onChange={(event) => updateForm("storeName", event.target.value)} placeholder={form.ownershipType === "FRANCHISE_OWNED" ? "Enter franchise name" : "Enter store name"} /></Field>
                                <Field label="Legal Business Name"><input value={form.legalBusinessName} onChange={(event) => updateForm("legalBusinessName", event.target.value)} /></Field>
                                <Field label="GSTIN"><input maxLength="15" value={form.gstin} onChange={(event) => updateForm("gstin", event.target.value.toUpperCase())} placeholder="15-character GSTIN, if applicable" /></Field>
                                <Field label="Complete Store Address *" className="span-two"><textarea required rows="3" value={form.address} onChange={(event) => updateForm("address", event.target.value)} placeholder="Enter complete address" /></Field>
                                <Field label="City"><input value={form.city} onChange={(event) => updateForm("city", event.target.value)} /></Field>
                                <Field label="District"><input value={form.district} onChange={(event) => updateForm("district", event.target.value)} /></Field>
                                <Field label="State"><input value={form.state} onChange={(event) => updateForm("state", event.target.value)} /></Field>
                                <Field label="PIN Code"><input inputMode="numeric" maxLength="10" value={form.pinCode} onChange={(event) => updateForm("pinCode", event.target.value)} /></Field>
                                <Field label="Store Contact Number"><input type="tel" value={form.contactNumber} onChange={(event) => updateForm("contactNumber", event.target.value)} /></Field>
                                <Field label="WhatsApp Number"><input type="tel" value={form.whatsappNumber} onChange={(event) => updateForm("whatsappNumber", event.target.value)} /></Field>
                                <Field label="Store Email ID"><input type="email" value={form.email} onChange={(event) => updateForm("email", event.target.value)} /></Field>
                                <Field label="Store Establishment Date"><input type="date" value={form.openingDate} onChange={(event) => updateForm("openingDate", event.target.value)} /></Field>
                                <Field label="Store Status">
                                    <select value={form.status} onChange={(event) => updateForm("status", event.target.value)}>
                                        <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
                                    </select>
                                </Field>
                                <Field label="Google Maps Location URL" className="span-two"><input type="url" value={form.googleMapsLocation.url} onChange={(event) => updateNested("googleMapsLocation", "url", event.target.value)} placeholder="https://maps.google.com/..." /></Field>
                                <Field label="Google Maps Latitude"><input type="number" min="-90" max="90" step="any" value={form.googleMapsLocation.latitude} onChange={(event) => updateNested("googleMapsLocation", "latitude", event.target.value)} /></Field>
                                <Field label="Google Maps Longitude"><input type="number" min="-180" max="180" step="any" value={form.googleMapsLocation.longitude} onChange={(event) => updateNested("googleMapsLocation", "longitude", event.target.value)} /></Field>
                                <Field label="Store Photo" className="span-two">
                                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={uploadStorePhoto} />
                                    {form.storePhoto?.url && (
                                        <div className="store-working-photo-preview">
                                            <img src={form.storePhoto.url} alt="Store preview" />
                                            <span>{form.storePhoto.name || "Store photo"}</span>
                                            <button type="button" onClick={() => updateForm("storePhoto", null)}>Remove</button>
                                        </div>
                                    )}
                                </Field>
                            </div>
                        </Section>

                        <Section active={activeSection === 2} title="2. Store Working Hours" icon={Clock3}>
                            <div className="store-grid two">
                                <Field label="Daily Opening Time *"><input type="time" required value={form.openingTime} onChange={(event) => updateForm("openingTime", event.target.value)} /></Field>
                                <Field label="Daily Closing Time *"><input type="time" required value={form.closingTime} onChange={(event) => updateForm("closingTime", event.target.value)} /></Field>
                                <Field label="Weekly Holiday" className="span-two">
                                    <select value={form.weeklyHoliday} onChange={(event) => updateForm("weeklyHoliday", event.target.value)}>
                                        <option value="NONE">No Fixed Holiday</option>
                                        {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => <option key={day} value={day.toUpperCase()}>{day}</option>)}
                                    </select>
                                </Field>
                            </div>
                        </Section>

                        <Section active={activeSection === 3} title="3. Store Manager Assignment" icon={Users}>
                            <div className="store-grid">
                                <h3 className="store-subsection-heading">Store Owner Information</h3>
                                <Field label="Store Owner(s)">
                                    <select
                                        multiple
                                        size={Math.max(3, Math.min(owners.length || 3, 6))}
                                        value={form.ownerUsers}
                                        onChange={(event) => updateOwnerSelection(
                                            Array.from(event.target.selectedOptions, (option) => option.value)
                                        )}
                                    >
                                        {owners.map((owner) => (
                                            <option key={owner._id} value={owner._id}>{owner.name} · {owner.userId} · {owner.mobile}</option>
                                        ))}
                                    </select>
                                </Field>
                                <p className="store-help-text">A store can have multiple owners. Owner account identity is read from User Management; access and agreement details below apply to this store.</p>
                                {form.ownerAssignments.map((assignment) => {
                                    const owner = owners.find((item) => item._id === assignment.owner);
                                    const assignedStoreNames = stores
                                        .filter((store) => (store.ownerUsers || []).some((linkedOwner) => getEmployeeId(linkedOwner) === assignment.owner))
                                        .map((store) => store.storeName);
                                    const ownerPermissionChoices = [
                                        ["store:read", "View assigned store"],
                                        ["store:update", "Update assigned store"],
                                        ["daily-report:create", "Create daily reports"],
                                        ["daily-report:approve", "Approve daily reports"],
                                        ["store:financial:view", "View financial information"],
                                    ];
                                    return (
                                        <div className="store-owner-card" key={assignment.owner}>
                                            <h4>{owner?.name || assignment.name || "Store Owner"} · {owner?.userId || assignment.ownerId || ""}</h4>
                                            <div className="store-grid two">
                                                <Field label="Owner ID"><input readOnly value={owner?.userId || assignment.ownerId || ""} /></Field>
                                                <Field label="Owner Name"><input readOnly value={owner?.name || assignment.name || ""} /></Field>
                                                <Field label="Mobile Number"><input readOnly value={owner?.mobile || assignment.mobile || ""} /></Field>
                                                <Field label="Email ID"><input readOnly value={owner?.email || assignment.email || ""} /></Field>
                                                <Field label="Business Entity Name"><input value={assignment.businessEntityName || ""} onChange={(event) => updateOwnerAssignment(assignment.owner, "businessEntityName", event.target.value)} /></Field>
                                                <Field label="Effective Date"><input type="date" value={assignment.effectiveDate || ""} onChange={(event) => updateOwnerAssignment(assignment.owner, "effectiveDate", event.target.value)} /></Field>
                                                <Field label="Agreement Number"><input value={assignment.agreement?.agreementNumber || ""} onChange={(event) => updateOwnerAgreement(assignment.owner, "agreementNumber", event.target.value)} /></Field>
                                                <Field label="Agreement Type"><input value={assignment.agreement?.agreementType || ""} onChange={(event) => updateOwnerAgreement(assignment.owner, "agreementType", event.target.value)} /></Field>
                                                <Field label="Agreement Start Date"><input type="date" value={assignment.agreement?.startDate || ""} onChange={(event) => updateOwnerAgreement(assignment.owner, "startDate", event.target.value)} /></Field>
                                                <Field label="Agreement End Date"><input type="date" value={assignment.agreement?.endDate || ""} onChange={(event) => updateOwnerAgreement(assignment.owner, "endDate", event.target.value)} /></Field>
                                                <Field label="Assigned Stores">
                                                    <input readOnly value={assignedStoreNames.join(", ") || "This store"} />
                                                </Field>
                                            </div>
                                            <label className="store-inline-checkbox">
                                                <input type="checkbox" checked={assignment.loginAccess !== false} onChange={(event) => updateOwnerAssignment(assignment.owner, "loginAccess", event.target.checked)} />
                                                Allow this owner to access this store
                                            </label>
                                            <div className="store-owner-permissions">
                                                <strong>Owner-specific Permissions</strong>
                                                {ownerPermissionChoices.map(([value, label]) => (
                                                    <label key={value}>
                                                        <input
                                                            type="checkbox"
                                                            checked={(assignment.permissions || []).includes(value)}
                                                            onChange={(event) => updateOwnerAssignment(
                                                                assignment.owner,
                                                                "permissions",
                                                                event.target.checked
                                                                    ? [...(assignment.permissions || []), value]
                                                                    : (assignment.permissions || []).filter((permission) => permission !== value)
                                                            )}
                                                        />
                                                        {label}
                                                    </label>
                                                ))}
                                                <small>When any permissions are selected, they further restrict this owner’s account-level permissions for this store.</small>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="store-employee-add">
                                <p>Select an active manager account from User Management, or create one here.</p>
                                {userRole === "SUPER_ADMIN" && (
                                    <button className="store-secondary-button" type="button" onClick={openManagerForm}>
                                        <Plus size={15} /> Create Manager Account
                                    </button>
                                )}
                            </div>
                            <div className="store-grid two">
                                <Field label="Assign / Change Manager">
                                    <select
                                        value={form.managerAssignment.user
                                            ? `user:${form.managerAssignment.user}`
                                            : form.managerAssignment.employee ? `employee:${form.managerAssignment.employee}` : ""}
                                        onChange={(event) => {
                                            const [managerType, managerId] = event.target.value.split(":");
                                            const selected = managerType === "user"
                                                ? managers.find((manager) => manager._id === managerId)
                                                : employees.find((employee) => employee._id === managerId);
                                            setForm((current) => ({
                                                ...current,
                                                managerAssignment: {
                                                    ...current.managerAssignment,
                                                    user: managerType === "user" ? managerId : "",
                                                    employee: managerType === "employee" ? managerId : "",
                                                    userId: selected?.userId || "",
                                                    employeeId: selected?.employeeId || "",
                                                    name: selected?.name || "",
                                                    role: selected?.role || "",
                                                    department: selected?.department || "",
                                                    contactNumber: selected?.mobile || "",
                                                    email: selected?.email || "",
                                                    designation: selected?.designation || selected?.role || "",
                                                },
                                            }));
                                        }}
                                    >
                                        <option value="">No manager assigned</option>
                                        {managers.map((manager) => (
                                            <option key={manager._id} value={`user:${manager._id}`}>
                                                {manager.name} · {manager.role}{manager.department ? ` · ${manager.department}` : ""}
                                            </option>
                                        ))}
                                        {form.managerAssignment.employee && (
                                            <option value={`employee:${form.managerAssignment.employee}`}>
                                                {selectedManager?.name || form.managerAssignment.name || form.managerAssignment.employeeId || "Legacy employee manager"} · Legacy Employee
                                            </option>
                                        )}
                                    </select>
                                </Field>
                                <Field label={form.managerAssignment.user ? "User ID" : "Employee ID"}>
                                    <input readOnly value={selectedManager?.userId || selectedManager?.employeeId || form.managerAssignment.userId || form.managerAssignment.employeeId || ""} />
                                </Field>
                                <Field label="Manager Contact Number"><input readOnly value={selectedManager?.mobile || form.managerAssignment.contactNumber || ""} /></Field>
                                <Field label="Manager Email"><input readOnly value={selectedManager?.email || form.managerAssignment.email || ""} /></Field>
                                <Field label="Designation"><input readOnly value={selectedManager?.designation || form.managerAssignment.designation || ""} /></Field>
                                {form.managerAssignment.user && <Field label="Role & Department"><input readOnly value={[selectedManager?.role || form.managerAssignment.role, selectedManager?.department || form.managerAssignment.department].filter(Boolean).join(" · ")} /></Field>}
                                <Field label="Assignment Effective Date"><input type="date" required={Boolean(managerAssignmentId)} value={form.managerAssignment.effectiveDate} onChange={(event) => updateNested("managerAssignment", "effectiveDate", event.target.value)} /></Field>
                                <Field label="Fixed Monthly Salary (₹)"><input type="number" min="0" step="0.01" required={Boolean(managerAssignmentId)} value={form.managerAssignment.fixedMonthlySalary} onChange={(event) => updateNested("managerAssignment", "fixedMonthlySalary", event.target.value)} /></Field>
                                <Field label="Monthly Sales Target (₹)"><input type="number" min="0" step="0.01" value={form.managerAssignment.monthlySalesTarget} onChange={(event) => updateNested("managerAssignment", "monthlySalesTarget", event.target.value)} /></Field>
                                <Field label="Monthly Collection Target (₹)"><input type="number" min="0" step="0.01" value={form.managerAssignment.monthlyCollectionTarget} onChange={(event) => updateNested("managerAssignment", "monthlyCollectionTarget", event.target.value)} /></Field>
                                <Field label="Expense Approval Limit (₹)"><input type="number" min="0" step="0.01" value={form.managerAssignment.expenseApprovalLimit} onChange={(event) => updateNested("managerAssignment", "expenseApprovalLimit", event.target.value)} /></Field>
                                <Field label="Discount Approval Limit (%)"><input type="number" min="0" max="100" step="0.01" value={form.managerAssignment.discountApprovalLimit} onChange={(event) => updateNested("managerAssignment", "discountApprovalLimit", event.target.value)} /></Field>
                                <Field label="Employment Status">
                                    <select value={form.managerAssignment.employmentStatus} onChange={(event) => updateNested("managerAssignment", "employmentStatus", event.target.value)}>
                                        <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
                                    </select>
                                </Field>
                                <Field label="Assistant Store Manager">
                                    <select value={form.managerAssignment.assistantManagerUser} onChange={(event) => updateNested("managerAssignment", "assistantManagerUser", event.target.value)}>
                                        <option value="">Not assigned</option>
                                        {managers.map((manager) => <option key={manager._id} value={manager._id}>{manager.name} · {manager.role}</option>)}
                                    </select>
                                </Field>
                                <Field label="Alternate Store Manager">
                                    <select value={form.managerAssignment.alternateManagerUser} onChange={(event) => updateNested("managerAssignment", "alternateManagerUser", event.target.value)}>
                                        <option value="">Not assigned</option>
                                        {managers.map((manager) => <option key={manager._id} value={manager._id}>{manager.name} · {manager.role}</option>)}
                                    </select>
                                </Field>
                                <Field label="Reporting Authority"><input value={form.managerAssignment.reportingAuthority} onChange={(event) => updateNested("managerAssignment", "reportingAuthority", event.target.value)} placeholder="Name, role or department" /></Field>
                                <Field label="Manager Joining Date"><input type="date" value={form.managerAssignment.joiningDate} onChange={(event) => updateNested("managerAssignment", "joiningDate", event.target.value)} /></Field>
                                <Field label="Assigned Stores">
                                    <select multiple size={Math.max(3, Math.min(stores.length || 3, 5))} value={form.managerAssignment.assignedStores} onChange={(event) => updateNested("managerAssignment", "assignedStores", Array.from(event.target.selectedOptions, (option) => option.value))}>
                                        {stores.map((store) => <option key={store._id} value={store._id}>{store.storeName} · {store.storeCode}</option>)}
                                    </select>
                                </Field>
                                <div className="store-owner-permissions">
                                    <strong>Role-specific Access</strong>
                                    {[
                                        ["store:read", "View assigned stores"],
                                        ["store:update", "Update store information"],
                                        ["daily-report:create", "Create daily reports"],
                                        ["store:financial:view", "View financial information"],
                                    ].map(([value, label]) => (
                                        <label key={value}>
                                            <input
                                                type="checkbox"
                                                checked={form.managerAssignment.rolePermissions.includes(value)}
                                                onChange={(event) => updateNested(
                                                    "managerAssignment",
                                                    "rolePermissions",
                                                    event.target.checked
                                                        ? [...form.managerAssignment.rolePermissions, value]
                                                        : form.managerAssignment.rolePermissions.filter((permission) => permission !== value)
                                                )}
                                            />
                                            {label}
                                        </label>
                                    ))}
                                </div>
                            </div>
                            {managerFormOpen && (
                                <div className="store-employee-modal-backdrop" role="presentation">
                                    <div className="store-employee-modal" role="dialog" aria-modal="true" aria-labelledby="store-manager-modal-title">
                                        <header>
                                            <div>
                                                <h3 id="store-manager-modal-title">Create Manager Account</h3>
                                                <p>The new active account is created in User Management.</p>
                                            </div>
                                            <button type="button" aria-label="Close manager form" disabled={savingManager} onClick={closeManagerForm}><X size={18} /></button>
                                        </header>
                                        {managerFormError && <div className="store-alert error" role="alert">{managerFormError}</div>}
                                        <div className="store-grid two">
                                            <Field label="Full Name *"><input required disabled={savingManager} value={managerForm.name} onChange={(event) => setManagerForm((current) => ({ ...current, name: event.target.value }))} /></Field>
                                            <Field label="Mobile Number *"><input required type="tel" disabled={savingManager} value={managerForm.mobile} onChange={(event) => setManagerForm((current) => ({ ...current, mobile: event.target.value }))} /></Field>
                                            <Field label="Email *"><input required type="email" disabled={savingManager} value={managerForm.email} onChange={(event) => setManagerForm((current) => ({ ...current, email: event.target.value }))} /></Field>
                                            <Field label="Temporary Password *"><input required type="password" autoComplete="new-password" disabled={savingManager} value={managerForm.password} onChange={(event) => setManagerForm((current) => ({ ...current, password: event.target.value }))} /></Field>
                                            <Field label="Manager Role *">
                                                <select disabled={savingManager} value={managerForm.role} onChange={(event) => setManagerForm((current) => ({ ...current, role: event.target.value }))}>
                                                    {managerRoles.map((role) => <option key={role} value={role}>{role.replace(/_/g, " ")}</option>)}
                                                </select>
                                            </Field>
                                            <Field label="Department *"><input required disabled={savingManager} value={managerForm.department} onChange={(event) => setManagerForm((current) => ({ ...current, department: event.target.value }))} /></Field>
                                            <Field label="Designation *"><input required disabled={savingManager} value={managerForm.designation} onChange={(event) => setManagerForm((current) => ({ ...current, designation: event.target.value }))} /></Field>
                                        </div>
                                        <footer>
                                            <button className="store-secondary-button" type="button" disabled={savingManager} onClick={closeManagerForm}>Cancel</button>
                                            <button className="store-primary-button" type="button" disabled={savingManager} onClick={createManagerAccount}>
                                                <Plus size={15} /> {savingManager ? "Creating Account..." : "Create & Assign Manager"}
                                            </button>
                                        </footer>
                                    </div>
                                </div>
                            )}
                            <p className="store-help-text">Manager accounts, role and department are read from User Management. Assignment and salary/incentive changes are recorded in history.</p>
                        </Section>

                        <Section active={activeSection === 4} title="4. Manager Incentive Policy" icon={Wallet}>
                            <div className="incentive-table" role="table" aria-label="Manager incentive policy">
                                <div className="incentive-row heading" role="row"><span>Incentive Condition</span><span>Percentage</span></div>
                                {[
                                    ["Cash Sales", "cashSales"],
                                    ["Credit Payment Within 60 Days", "creditWithin60Days"],
                                    ["Credit Payment During 61–90 Days", "credit61To90Days"],
                                    ["Pending Beyond 90 Days – Penalty", "pendingBeyond90DaysPenalty"],
                                    ["Excluded Products / Sales", "excludedProductsSales"],
                                ].map(([label, field]) => (
                                    <label className="incentive-row" key={field}>
                                        <span>{label}</span>
                                        <span className="percentage-input"><input aria-label={`${label} percentage`} type="number" min="0" step="0.01" value={form.managerAssignment.incentivePolicy[field]} onChange={(event) => updateIncentive(field, event.target.value)} /> %</span>
                                    </label>
                                ))}
                            </div>
                            <div className="store-grid two incentive-options">
                                <Field label="Incentive Calculation Basis" className="span-two">
                                    <select value={form.managerAssignment.incentivePolicy.calculationBasis} onChange={(event) => updateIncentive("calculationBasis", event.target.value)}>
                                        <option value="NET_SALES_EX_GST">Net Sales Excluding GST</option>
                                        <option value="PAYMENT_REALIZATION">Payment Realization</option>
                                        <option value="TARGET_BASED">Target Based</option>
                                    </select>
                                </Field>
                                <Field label="Incentive Eligibility Target (%)"><input type="number" min="0" step="0.01" value={form.managerAssignment.incentivePolicy.eligibilityTargetPercentage} onChange={(event) => updateIncentive("eligibilityTargetPercentage", event.target.value)} /></Field>
                                <Field label="Incentive Payment Period (days)"><input type="number" min="0" value={form.managerAssignment.incentivePolicy.paymentPeriodDays} onChange={(event) => updateIncentive("paymentPeriodDays", event.target.value)} /></Field>
                            </div>
                            <div className="store-checkboxes">
                                <label><input type="checkbox" checked={form.managerAssignment.incentivePolicy.deductPainterCommission} onChange={(event) => updateIncentive("deductPainterCommission", event.target.checked)} /> Deduct applicable painter commission from incentive</label>
                                <label><input type="checkbox" checked={form.managerAssignment.incentivePolicy.applySalesExclusions} onChange={(event) => updateIncentive("applySalesExclusions", event.target.checked)} /> Apply product and particular sales exclusion policy</label>
                            </div>
                            <p className="store-help-text">Eligible sales exclude applicable returns and cancellations. Payroll calculations can be integrated in the next HR/Payroll workflow phase.</p>
                        </Section>

                        <Section active={activeSection === 5} title="5. Store Employee Management" icon={Users}>
                            <div className="store-employee-add">
                                <p>Create an Employee Master record and a linked User Management account.</p>
                                <button className="store-secondary-button" type="button" onClick={openEmployeeForm} disabled={userRole !== "SUPER_ADMIN"}>
                                    <Plus size={15} /> Add Employee
                                </button>
                            </div>
                            {userRole !== "SUPER_ADMIN" && <p className="store-help-text">Only Super Admin can create User Management accounts.</p>}
                            {employeeFormOpen && (
                                <div className="store-employee-modal-backdrop" role="presentation">
                                    <div
                                        className="store-employee-modal"
                                        role="dialog"
                                        aria-modal="true"
                                        aria-labelledby="store-employee-modal-title"
                                    >
                                        <header>
                                            <div>
                                                <h3 id="store-employee-modal-title">Add New Employee to Store</h3>
                                                <p>Employee ID is generated automatically after creating the Employee Master record.</p>
                                            </div>
                                            <button type="button" aria-label="Close employee form" disabled={savingEmployee} onClick={closeEmployeeForm}><X size={18} /></button>
                                        </header>
                                        {employeeFormError && <div className="store-alert error" role="alert">{employeeFormError}</div>}
                                        <div className="store-grid store-employee-identity">
                                            <Field label="Employee Name">
                                                <input required disabled={savingEmployee} value={employeeForm.name} onChange={(event) => setEmployeeForm((current) => ({ ...current, name: event.target.value }))} />
                                            </Field>
                                            <Field label="Contact Number">
                                                <input required type="tel" disabled={savingEmployee} value={employeeForm.mobile} onChange={(event) => setEmployeeForm((current) => ({ ...current, mobile: event.target.value }))} />
                                            </Field>
                                            <Field label="Email (required by Employee Master)">
                                                <input required type="email" disabled={savingEmployee} value={employeeForm.email} onChange={(event) => setEmployeeForm((current) => ({ ...current, email: event.target.value }))} />
                                            </Field>
                                            <Field label="Temporary Password *">
                                                <input required type="password" autoComplete="new-password" disabled={savingEmployee} value={employeeForm.password} onChange={(event) => setEmployeeForm((current) => ({ ...current, password: event.target.value }))} />
                                            </Field>
                                        </div>
                                        <div className="store-table-wrap employee-assignment-entry-wrap">
                                            <table className="store-table employee-assignment-table employee-assignment-entry-table">
                                                <thead>
                                                    <tr>
                                                        <th>Sr.</th>
                                                        <th>Employee ID</th>
                                                        <th>Employee Name</th>
                                                        <th>Contact</th>
                                                        <th>Designation / Role</th>
                                                        <th>Monthly Salary (₹)</th>
                                                        <th>Incentive %</th>
                                                        <th>Joining Date</th>
                                                        <th>Assignment Date</th>
                                                        <th>Status</th>
                                                        <th>Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <tr>
                                                        <td>{form.employeeAssignments.length + 1}</td>
                                                        <td><input aria-label="Employee ID" readOnly placeholder="Auto generated" /></td>
                                                        <td><input aria-label="Employee Name" readOnly value={employeeForm.name} /></td>
                                                        <td><input aria-label="Contact" readOnly value={employeeForm.mobile} /></td>
                                                        <td><input aria-label="Designation / Role" required disabled={savingEmployee} value={employeeForm.designation} onChange={(event) => setEmployeeForm((current) => ({ ...current, designation: event.target.value }))} /></td>
                                                        <td><input aria-label="Monthly Salary" type="number" min="0" step="0.01" required disabled={savingEmployee} value={employeeForm.monthlySalary} onChange={(event) => setEmployeeForm((current) => ({ ...current, monthlySalary: event.target.value }))} /></td>
                                                        <td><input aria-label="Incentive percentage" type="number" min="0" step="0.01" required disabled={savingEmployee} value={employeeForm.incentivePercent} onChange={(event) => setEmployeeForm((current) => ({ ...current, incentivePercent: event.target.value }))} /></td>
                                                        <td><input aria-label="Joining Date" type="date" required disabled={savingEmployee} value={employeeForm.joiningDate} onChange={(event) => setEmployeeForm((current) => ({ ...current, joiningDate: event.target.value }))} /></td>
                                                        <td><input aria-label="Assignment Date" type="date" required disabled={savingEmployee} value={employeeForm.assignmentDate} onChange={(event) => setEmployeeForm((current) => ({ ...current, assignmentDate: event.target.value }))} /></td>
                                                        <td>
                                                            <select aria-label="Employment Status" disabled={savingEmployee} value={employeeForm.employmentStatus} onChange={(event) => setEmployeeForm((current) => ({ ...current, employmentStatus: event.target.value }))}>
                                                                <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
                                                            </select>
                                                        </td>
                                                        <td><button className="store-remove-row" type="button" aria-label="Clear employee form row" onClick={() => {
                                                            setEmployeeForm(employeeAssignmentForm());
                                                            setEmployeeFormError("");
                                                        }} disabled={savingEmployee}><X size={15} /></button></td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                        <footer>
                                            <button className="store-secondary-button" type="button" disabled={savingEmployee} onClick={closeEmployeeForm}>Cancel</button>
                                            <button className="store-primary-button" type="button" disabled={savingEmployee} onClick={addEmployeeAssignment}>
                                                <Plus size={15} /> {savingEmployee ? "Creating Employee..." : "Create Employee & Add to Store"}
                                            </button>
                                        </footer>
                                    </div>
                                </div>
                            )}
                            <label className="store-transfer-toggle employee-transfer-check">
                                <input type="checkbox" checked={form.transferEmployees} onChange={(event) => updateForm("transferEmployees", event.target.checked)} />
                                Confirm transfer of employees already assigned to another store
                            </label>
                            <div className="store-table-wrap">
                                <table className="store-table employee-assignment-table">
                                    <thead>
                                        <tr><th>Sr.</th><th>Employee ID</th><th>Employee Name</th><th>Contact</th><th>Designation / Role</th><th>Monthly Salary (₹)</th><th>Incentive %</th><th>Joining Date</th><th>Assignment Date</th><th>Status</th><th>Action</th></tr>
                                    </thead>
                                    <tbody>
                                        {form.employeeAssignments.map((assignment, index) => {
                                            const employee = employees.find((item) => item._id === assignment.employee);
                                            const designations = [...new Set([employee?.designation, assignment.designation, "Store Assistant", "Sales Executive / Cashier"].filter(Boolean))];
                                            return (
                                                <tr key={`${assignment.employee}-${index}`}>
                                                    <td>{index + 1}</td>
                                                    <td>{employee?.employeeId || assignment.employeeId || "—"}</td>
                                                    <td>
                                                        <select aria-label={`Employee ${index + 1}`} value={assignment.employee} onChange={(event) => selectAssignedEmployee(index, event.target.value)}>
                                                            {!employee && <option value={assignment.employee}>{assignment.name || assignment.employeeId || "Inactive Employee"}</option>}
                                                            {employees.filter((item) => item._id === assignment.employee || !form.employeeAssignments.some((row) => row.employee === item._id)).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
                                                        </select>
                                                    </td>
                                                    <td>{employee?.mobile || assignment.contactNumber || "—"}</td>
                                                    <td><select value={assignment.designation || ""} onChange={(event) => updateEmployeeAssignment(index, "designation", event.target.value)}>{designations.map((designation) => <option key={designation}>{designation}</option>)}</select></td>
                                                    <td><input aria-label={`Salary for ${employee?.name || "employee"}`} type="number" min="0" step="0.01" value={assignment.monthlySalary} onChange={(event) => updateEmployeeAssignment(index, "monthlySalary", event.target.value)} /></td>
                                                    <td><input aria-label={`Incentive for ${employee?.name || "employee"}`} type="number" min="0" step="0.01" value={assignment.incentivePercent} onChange={(event) => updateEmployeeAssignment(index, "incentivePercent", event.target.value)} /></td>
                                                    <td><input aria-label={`Joining date for ${employee?.name || "employee"}`} type="date" value={assignment.joiningDate || (employee?.joiningDate ? new Date(employee.joiningDate).toISOString().slice(0, 10) : "")} onChange={(event) => updateEmployeeAssignment(index, "joiningDate", event.target.value)} /></td>
                                                    <td><input aria-label={`Assignment date for ${employee?.name || "employee"}`} type="date" value={assignment.assignmentDate || ""} onChange={(event) => updateEmployeeAssignment(index, "assignmentDate", event.target.value)} /></td>
                                                    <td><select value={assignment.employmentStatus || "ACTIVE"} onChange={(event) => updateEmployeeAssignment(index, "employmentStatus", event.target.value)}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></td>
                                                    <td>
                                                        {userRole === "SUPER_ADMIN" && employee && !employee.hasUserAccount && (
                                                            <button className="store-secondary-button" type="button" onClick={() => openEmployeeUserForm(employee, "STORE_EMPLOYEE")}>Create User</button>
                                                        )}
                                                        <button className="store-remove-row" type="button" onClick={() => updateForm("employeeAssignments", form.employeeAssignments.filter((_, rowIndex) => rowIndex !== index))} aria-label={`Remove ${employee?.name || "employee"} assignment`}><X size={15} /></button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {!form.employeeAssignments.length && <tr><td className="store-table-empty" colSpan="11">No employees assigned yet.</td></tr>}
                                    </tbody>
                                </table>
                            </div>
                            <div className="store-staff-totals">
                                <article><span>Total Assigned Staff Including Manager</span><strong>{assignedEmployeeCount}</strong></article>
                                <article><span>Total Monthly Fixed Payroll</span><strong>₹{totalMonthlyPayroll.toLocaleString("en-IN")}</strong></article>
                            </div>
                            <p className="store-help-text">Save the store to persist assignments. Existing employees can be added to User Management individually using Create User; salary revisions continue to update HR Payroll Master.</p>
                        </Section>

                        <Section active={activeSection === 6} title="6. Authorized Cashier Management" icon={Wallet}>
                            <div className="store-employee-add">
                                <p>Select the assigned manager or an employee, or create a new cashier.</p>
                                <button className="store-secondary-button" type="button" onClick={openCashierForm} disabled={userRole !== "SUPER_ADMIN"}>
                                    <Plus size={15} /> Add Cashier
                                </button>
                            </div>
                            {userRole !== "SUPER_ADMIN" && <p className="store-help-text">Only Super Admin can create User Management accounts.</p>}
                            <div className="store-grid two">
                                <Field label="Primary Cashier">
                                    <select value={form.cashierAssignment.primary ? `employee:${form.cashierAssignment.primary}` : form.cashierAssignment.primaryUser ? `user:${form.cashierAssignment.primaryUser}` : ""} onChange={(event) => selectCashier("primary", event.target.value)}>
                                        <option value="">Not assigned</option>
                                        {cashierManagers.map((manager) => <option key={`user:${manager._id}`} value={`user:${manager._id}`}>{manager.name} (Manager)</option>)}
                                        {cashierEmployees.map((employee) => <option key={`employee:${employee._id}`} value={`employee:${employee._id}`}>{employee.name} (Employee)</option>)}
                                    </select>
                                </Field>
                                <Field label="Primary Cashier Contact Number">
                                    <input readOnly value={selectedPrimaryCashier?.mobile || ""} />
                                </Field>
                                <Field label="Alternate Cashier">
                                    <select value={form.cashierAssignment.alternate ? `employee:${form.cashierAssignment.alternate}` : form.cashierAssignment.alternateUser ? `user:${form.cashierAssignment.alternateUser}` : ""} onChange={(event) => selectCashier("alternate", event.target.value)}>
                                        <option value="">Not assigned</option>
                                        {cashierManagers.map((manager) => <option key={`user:${manager._id}`} value={`user:${manager._id}`}>{manager.name} (Manager)</option>)}
                                        {cashierEmployees.map((employee) => <option key={`employee:${employee._id}`} value={`employee:${employee._id}`}>{employee.name} (Employee)</option>)}
                                    </select>
                                </Field>
                                <Field label="Alternate Cashier Contact Number">
                                    <input readOnly value={selectedAlternateCashier?.mobile || ""} />
                                </Field>
                                <Field label="Assigned Shift">
                                    <select value={form.cashierAssignment.assignedShift} onChange={(event) => updateNested("cashierAssignment", "assignedShift", event.target.value)}>
                                        <option value="FULL_DAY">Full Day</option><option value="MORNING">Morning</option><option value="EVENING">Evening</option><option value="NIGHT">Night</option>
                                    </select>
                                </Field>
                                <Field label="Assignment Effective Date"><input type="date" required={Boolean(form.cashierAssignment.primary || form.cashierAssignment.alternate || form.cashierAssignment.primaryUser || form.cashierAssignment.alternateUser)} value={form.cashierAssignment.effectiveDate || ""} onChange={(event) => updateNested("cashierAssignment", "effectiveDate", event.target.value)} /></Field>
                            </div>
                            {userRole === "SUPER_ADMIN" && [selectedPrimaryCashier, selectedAlternateCashier].filter((cashier) => cashier && employees.some((employee) => employee._id === cashier._id) && !cashier.hasUserAccount).map((cashier) => (
                                <button key={cashier._id} className="store-secondary-button" type="button" onClick={() => openEmployeeUserForm(cashier, "STORE_CASHIER")}>
                                    Create User for {cashier.name}
                                </button>
                            ))}
                            {cashierFormOpen && (
                                <div className="store-employee-modal-backdrop" role="presentation">
                                    <div className="store-employee-modal" role="dialog" aria-modal="true" aria-labelledby="store-cashier-modal-title">
                                        <header>
                                            <div>
                                                <h3 id="store-cashier-modal-title">Add Cashier</h3>
                                                <p>This creates an Employee Master record and a STORE_CASHIER user account.</p>
                                            </div>
                                            <button type="button" aria-label="Close cashier form" disabled={savingCashier} onClick={closeCashierForm}><X size={18} /></button>
                                        </header>
                                        {cashierFormError && <div className="store-alert error" role="alert">{cashierFormError}</div>}
                                        <div className="store-grid two">
                                            <Field label="Cashier Type *">
                                                <select disabled={savingCashier} value={cashierForm.cashierType} onChange={(event) => setCashierForm((current) => ({ ...current, cashierType: event.target.value }))}>
                                                    <option value="PRIMARY">Primary Cashier</option>
                                                    <option value="ALTERNATE">Alternate Cashier</option>
                                                </select>
                                            </Field>
                                            <Field label="Cashier Name *">
                                                <input required disabled={savingCashier} value={cashierForm.name} onChange={(event) => setCashierForm((current) => ({ ...current, name: event.target.value }))} />
                                            </Field>
                                            <Field label="Mobile Number *">
                                                <input required type="tel" disabled={savingCashier} value={cashierForm.mobile} onChange={(event) => setCashierForm((current) => ({ ...current, mobile: event.target.value }))} />
                                            </Field>
                                            <Field label="Email *">
                                                <input required type="email" disabled={savingCashier} value={cashierForm.email} onChange={(event) => setCashierForm((current) => ({ ...current, email: event.target.value }))} />
                                            </Field>
                                            <Field label="Temporary Password *">
                                                <input required type="password" autoComplete="new-password" disabled={savingCashier} value={cashierForm.password} onChange={(event) => setCashierForm((current) => ({ ...current, password: event.target.value }))} />
                                            </Field>
                                            <Field label="Designation *">
                                                <input required disabled={savingCashier} value={cashierForm.designation} onChange={(event) => setCashierForm((current) => ({ ...current, designation: event.target.value }))} />
                                            </Field>
                                            <Field label="Assignment Effective Date *">
                                                <input required type="date" disabled={savingCashier} value={cashierForm.assignmentDate} onChange={(event) => setCashierForm((current) => ({ ...current, assignmentDate: event.target.value }))} />
                                            </Field>
                                        </div>
                                        {(cashierForm.cashierType === "PRIMARY" ? selectedPrimaryCashier : selectedAlternateCashier) && (
                                            <p className="store-help-text">
                                                Saving this cashier will replace the currently assigned {cashierForm.cashierType === "PRIMARY" ? "Primary" : "Alternate"} Cashier for this store.
                                            </p>
                                        )}
                                        <footer>
                                            <button className="store-secondary-button" type="button" disabled={savingCashier} onClick={closeCashierForm}>Cancel</button>
                                            <button className="store-primary-button" type="button" disabled={savingCashier} onClick={addCashier}>
                                                <Plus size={15} /> {savingCashier ? "Adding Cashier..." : "Create & Assign Cashier"}
                                            </button>
                                        </footer>
                                    </div>
                                </div>
                            )}
                            <div className="store-checkboxes cashier-permissions">
                                <label><input type="checkbox" checked={form.cashierAssignment.cashHandlingPermission} onChange={(event) => updateNested("cashierAssignment", "cashHandlingPermission", event.target.checked)} /> Cash handling permission</label>
                                <label><input type="checkbox" checked={form.cashierAssignment.dailyReportPermission} onChange={(event) => updateNested("cashierAssignment", "dailyReportPermission", event.target.checked)} /> Daily report submission permission</label>
                                <label><input type="checkbox" checked={form.cashierAssignment.expenseEntryPermission} onChange={(event) => updateNested("cashierAssignment", "expenseEntryPermission", event.target.checked)} /> Expense entry permission</label>
                            </div>
                            {editingStoreId && <div className="store-cashier-verification">
                                <strong>Cash handover / takeover verification</strong>
                                <label><input type="checkbox" checked={form.cashierAssignment.handoverVerified} onChange={(event) => updateNested("cashierAssignment", "handoverVerified", event.target.checked)} /> Outgoing cashier handover verified</label>
                                <label><input type="checkbox" checked={form.cashierAssignment.takeoverVerified} onChange={(event) => updateNested("cashierAssignment", "takeoverVerified", event.target.checked)} /> Incoming cashier takeover verified</label>
                            </div>}
                        </Section>
                        {accountTarget && (
                            <div className="store-employee-modal-backdrop" role="presentation">
                                <div className="store-employee-modal" role="dialog" aria-modal="true" aria-labelledby="store-employee-user-title">
                                    <header>
                                        <div>
                                            <h3 id="store-employee-user-title">Create User for {accountTarget.employee.name}</h3>
                                            <p>{accountTarget.employee.email} · {accountTarget.role}</p>
                                        </div>
                                        <button type="button" aria-label="Close user form" disabled={savingAccount} onClick={closeEmployeeUserForm}><X size={18} /></button>
                                    </header>
                                    {accountError && <div className="store-alert error" role="alert">{accountError}</div>}
                                    <Field label="Temporary Password *">
                                        <input type="password" autoComplete="new-password" value={accountPassword} disabled={savingAccount} onChange={(event) => setAccountPassword(event.target.value)} />
                                    </Field>
                                    <footer>
                                        <button className="store-secondary-button" type="button" disabled={savingAccount} onClick={closeEmployeeUserForm}>Cancel</button>
                                        <button className="store-primary-button" type="button" disabled={savingAccount} onClick={saveEmployeeUser}>{savingAccount ? "Creating User..." : "Create User"}</button>
                                    </footer>
                                </div>
                            </div>
                        )}

                        <Section active={activeSection === 7} title="7. Store-wise Financial Configuration" icon={Wallet}>
                            <div className="store-grid two">
                                <Field label="Minimum Opening Cash / Float (₹)"><input type="number" min="0" step="0.01" value={form.financialSettings.minimumOpeningCash} onChange={(event) => updateNested("financialSettings", "minimumOpeningCash", event.target.value)} /></Field>
                                <Field label="Maximum Permitted Closing Cash (₹)"><input type="number" min="0" step="0.01" value={form.financialSettings.maximumClosingCashLimit} onChange={(event) => updateNested("financialSettings", "maximumClosingCashLimit", event.target.value)} /></Field>
                                <Field label="Daily Expense Limit (₹)"><input type="number" min="0" step="0.01" value={form.financialSettings.dailyExpenseLimit} onChange={(event) => updateNested("financialSettings", "dailyExpenseLimit", event.target.value)} /></Field>
                                <Field label="Single Expense Approval Limit (₹)"><input type="number" min="0" step="0.01" value={form.financialSettings.singleExpenseApprovalLimit} onChange={(event) => updateNested("financialSettings", "singleExpenseApprovalLimit", event.target.value)} /></Field>
                                <Field label="Customer Credit Approval Limit (₹)"><input type="number" min="0" step="0.01" value={form.financialSettings.customerCreditApprovalLimit} onChange={(event) => updateNested("financialSettings", "customerCreditApprovalLimit", event.target.value)} /></Field>
                            </div>
                            <div className="store-checkboxes">
                                <label><input type="checkbox" checked={form.financialSettings.automaticCashLimitAlerts} onChange={(event) => updateNested("financialSettings", "automaticCashLimitAlerts", event.target.checked)} /> Automatic alert when cash limit is exceeded</label>
                                <label><input type="checkbox" checked={form.financialSettings.mandatoryPhysicalCashVerification} onChange={(event) => updateNested("financialSettings", "mandatoryPhysicalCashVerification", event.target.checked)} /> Mandatory physical cash verification</label>
                            </div>
                            <div className="store-payment-modes">
                                <strong>Permitted Payment Modes</strong>
                                <div className="store-checkboxes">
                                    {["CASH", "UPI", "CARD", "NET_BANKING", "OTHER"].map((mode) => (
                                        <label key={mode}>
                                            <input
                                                type="checkbox"
                                                checked={form.financialSettings.permittedPaymentModes.includes(mode)}
                                                onChange={(event) => setForm((current) => ({
                                                    ...current,
                                                    financialSettings: {
                                                        ...current.financialSettings,
                                                        permittedPaymentModes: event.target.checked
                                                            ? [...current.financialSettings.permittedPaymentModes, mode]
                                                            : current.financialSettings.permittedPaymentModes.filter((item) => item !== mode),
                                                    },
                                                }))}
                                            /> {mode.replace("_", " ")}
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div className="cash-limit-monitor">
                                <div><span>Maximum Permitted Physical Cash</span><strong>₹{Number(form.financialSettings.maximumClosingCashLimit || 0).toLocaleString("en-IN")}</strong></div>
                                <div><span>Expected Closing Cash</span><strong>Awaiting daily cash report</strong></div>
                                <div><span>Actual Physical Cash / Difference</span><strong>Awaiting reconciliation</strong></div>
                                <small>Cash readings and limit alerts will appear when daily cash transactions are linked to this Store ID.</small>
                            </div>
                        </Section>

                        <Section active={activeSection === 8} title="8. Store Bank & Online Payment Accounts" icon={Wallet}>
                            <div className="store-bank-assign-controls">
                                <p>{form.storeName ? `Bank details for ${form.storeName}` : "Enter a store name in Store Information before adding bank details."}</p>
                                {currentUser.role === "SUPER_ADMIN" && <button className="store-secondary-button" type="button" onClick={openBankDetails}>Manage Bank Details</button>}
                            </div>
                            {form.bankDetails.length ? (
                                <div className="store-table-wrap">
                                    <table className="store-table">
                                        <thead><tr><th>Account Holder</th><th>Store / Branch</th><th>Account Number</th><th>IFSC</th><th>UPI ID</th><th>Merchant QR / POS ID</th><th>Account Type</th><th>Actions</th></tr></thead>
                                        <tbody>{form.bankDetails.map((details, index) => (
                                            <tr key={bankDetailsKey(details) || `store-bank-${index}`}>
                                                <td>{details.accountHolderName}</td>
                                                <td>{form.storeName}</td>
                                                <td>•••• {details.accountNumberLast4 || details.accountNumber?.slice(-4) || "—"}</td>
                                                <td>{details.ifscCode}</td>
                                                <td>{details.upiId || "—"}</td>
                                                <td>{details.merchantQrPosId || "—"}</td>
                                                <td>{details.accountType}</td>
                                                <td>
                                                    <button className="store-secondary-button" type="button" onClick={() => editStoreBankDetails(details)}>Edit</button>
                                                    <button className="store-secondary-button" type="button" onClick={() => updateForm("bankDetails", form.bankDetails.filter((_, rowIndex) => rowIndex !== index))}>Remove</button>
                                                </td>
                                            </tr>
                                        ))}</tbody>
                                    </table>
                                </div>
                            ) : <div className="store-empty-state">No bank details added for this store.</div>}
                            <p className="store-help-text">Account numbers are encrypted when you save the store. Only the last four digits are shown here. For security, account numbers are not retained in drafts; re-enter them before finalizing a saved draft.</p>
                        </Section>

                        <Section active={activeSection === 9} title="9. Tally Store Integration" icon={Building2}>
                            <label className="store-transfer-toggle tally-enable"><input type="checkbox" checked={form.tallyIntegration.enabled} onChange={(event) => updateNested("tallyIntegration", "enabled", event.target.checked)} /> Enable Tally Closing Stock Integration</label>
                            <div className="store-grid two tally-settings">
                                <Field label="Tally Company Name" className="span-two"><input value={form.tallyIntegration.companyName} onChange={(event) => updateNested("tallyIntegration", "companyName", event.target.value)} placeholder="Map to a company in Tally" /></Field>
                                <Field label="Tally Godown / Location"><input value={form.tallyIntegration.godownLocation} onChange={(event) => updateNested("tallyIntegration", "godownLocation", event.target.value)} placeholder="Select corresponding Tally Godown" /></Field>
                                <Field label="Automatic Synchronization Frequency">
                                    <select value={form.tallyIntegration.syncFrequency} onChange={(event) => updateNested("tallyIntegration", "syncFrequency", event.target.value)}>
                                        <option value="15_MINUTES">15 Minutes</option><option value="30_MINUTES">30 Minutes</option><option value="HOURLY">Hourly</option><option value="DAILY">Daily</option>
                                    </select>
                                </Field>
                            </div>
                            <div className="tally-stock-card">
                                <header><Building2 size={15} /> TALLY CLOSING STOCK VALUE</header>
                                <strong>{form.tallyIntegration.closingStockValue == null ? "Not Available" : `₹${Number(form.tallyIntegration.closingStockValue).toLocaleString("en-IN")}`}</strong>
                                <p>Integration status <span className={`tally-status ${(form.tallyIntegration.status || (form.tallyIntegration.enabled ? "PENDING_CONFIGURATION" : "NOT_CONNECTED")).toLowerCase()}`}>{(form.tallyIntegration.status || (form.tallyIntegration.enabled ? "PENDING_CONFIGURATION" : "NOT_CONNECTED")).replace(/_/g, " ")}</span></p>
                                <small>Valuation date: {form.tallyIntegration.valuationDate ? new Date(form.tallyIntegration.valuationDate).toLocaleDateString("en-IN") : "—"} · Last successful sync: {form.tallyIntegration.lastSyncedAt ? new Date(form.tallyIntegration.lastSyncedAt).toLocaleString("en-IN") : "Not Available"}</small>
                                {editingStoreId && form.tallyIntegration.enabled && <button className="store-secondary-button tally-sync-button" type="button" disabled={syncingTally} onClick={runTallySync}>{syncingTally ? "Syncing..." : "Sync Now"}</button>}
                            </div>
                            <p className="store-help-text">Automatic sync uses the backend TALLY_XML_URL connection. A failed or missing connector never falls back to sample stock values.</p>
                        </Section>

                        <Section active={activeSection === 10} title="10. Automatic Data Fetch Configuration" icon={Settings}>
                            <label className="store-transfer-toggle store-integration-toggle">
                                <input
                                    type="checkbox"
                                    checked={form.erpIntegrationEnabled}
                                    onChange={(event) => updateForm("erpIntegrationEnabled", event.target.checked)}
                                />
                                Enable Store Master Integration Across ERP Modules
                            </label>
                            <div className="store-integration-table-wrap">
                                <table className="store-integration-table">
                                    <thead><tr><th>Information</th><th>Data Source</th></tr></thead>
                                    <tbody>
                                        <tr><td>Store Name &amp; Address</td><td>Store Master</td></tr>
                                        <tr><td>Assigned Manager</td><td>Employee Master</td></tr>
                                        <tr><td>Authorized Cashier</td><td>Cashier Assignment</td></tr>
                                        <tr><td>Assigned Employees</td><td>Employee Master</td></tr>
                                        <tr><td>Salary &amp; Incentive</td><td>HR / Policy Master</td></tr>
                                        <tr><td>Opening &amp; Closing Time</td><td>Store Master</td></tr>
                                        <tr><td>Cash &amp; Expense Limits</td><td>Finance Configuration</td></tr>
                                        <tr><td>Bank &amp; UPI Details</td><td>Bank Master</td></tr>
                                        <tr><td>Closing Stock Value</td><td>Tally Integration</td></tr>
                                    </tbody>
                                </table>
                            </div>
                            <p className="store-help-text">Enabled stores are available to authorized ERP modules through the Store Integration API. Sensitive bank account numbers remain masked.</p>
                        </Section>

                        <Section active={activeSection === 11} title="11. Store Documents & Management Notes" icon={FileText}>
                            <label className="store-doc-dropzone">
                                <Upload size={20} />
                                <strong>Store Documents</strong>
                                <span>Rent Agreement · GST Documents · Licences · Store Photos · Electricity Bill</span>
                                <small>{uploading ? "Uploading..." : "Upload PDF, JPG, PNG or WEBP (max 10 MB)"}</small>
                                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={uploading} onChange={uploadDocument} />
                            </label>
                            <div className="store-document-list">
                                {form.documents.map((document, index) => (
                                    <div className="store-document" key={`${document.publicId || document.url}-${index}`}>
                                        <span className="store-document-name"><FileText size={15} /> {document.name}</span>
                                        <div className="store-document-actions">
                                            <button
                                                type="button"
                                                disabled={!document.url || downloadingDocumentId === documentDownloadKey(document)}
                                                title={!document.url ? "Document URL unavailable" : "Download document"}
                                                onClick={() => downloadStoreDocument(editingStoreId, document)}
                                            >
                                                <Download size={15} /> {downloadingDocumentId === documentDownloadKey(document) ? "Downloading..." : "Download"}
                                            </button>
                                            <button type="button" aria-label={`Remove ${document.name}`} onClick={() => updateForm("documents", form.documents.filter((_, itemIndex) => itemIndex !== index))}><X size={15} /></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <Field label="Store Management Notes"><textarea rows="4" value={form.managementNotes} onChange={(event) => updateForm("managementNotes", event.target.value)} placeholder="Enter additional store policies, special instructions and management conditions..." /></Field>
                        </Section>
                    </div>

                    <footer className="store-form-actions">
                        <div className="store-step-navigation">
                            <button
                                className="store-secondary-button"
                                type="button"
                                disabled={activeSection === 1}
                                onClick={() => navigateStoreStep(Math.max(1, activeSection - 1))}
                            >
                                Previous
                            </button>
                            <span>Step {activeSection} of {storeSectionTabs.length}</span>
                        </div>
                        {canCreateStore && !editingStoreId && <button className="store-secondary-button" type="button" disabled={draftSaveStatus === "Saving draft..."} onClick={() => saveStoreDraft().catch((requestError) => {
                            console.error("Save store draft error:", requestError);
                            setError(requestError.response?.data?.message || requestError.message || "Unable to save store draft");
                        })}>Save Draft</button>}
                        <button className="store-secondary-button" type="button" onClick={beginCreate}>Clear</button>
                        {activeSection < storeSectionTabs.length ? (
                            <button key="continue" className="store-primary-button" type="button" disabled={uploading || draftSaveStatus === "Saving draft..."} onClick={() => navigateStoreStep(activeSection + 1)}>
                                <Save size={16} /> Save &amp; Continue
                            </button>
                        ) : (
                            <button key="submit" className="store-primary-button" type="submit" disabled={saving || uploading}>
                                <Save size={16} /> {saving ? "Saving..." : editingStoreId ? "Save Changes" : "Create Store"}
                            </button>
                        )}
                    </footer>
                </form>
            ) : activeTab === "list" ? (
                <section className="store-list-section">
                    <div className="store-list-heading">
                        <div><h2>Store Master</h2><p>View, edit and manage active status for all stores.</p></div>
                        {canCreateStore && <button className="store-primary-button" type="button" onClick={beginCreate}><Plus size={16} /> Create Store</button>}
                    </div>
                    {loading ? <div className="store-empty-state">Loading stores...</div> : stores.length === 0 ? (
                        <div className="store-empty-state">No stores created yet.</div>
                    ) : (
                        <div className="store-table-wrap">
                            <table className="store-table">
                                <thead><tr><th>Store</th><th>Location</th><th>Manager</th><th>Cashier</th><th>Status</th><th>Actions</th></tr></thead>
                                <tbody>
                                    {stores.map((store) => (
                                        <tr key={store._id}>
                                            <td><strong>{store.storeName}</strong><small>{store.storeId} · {store.storeCode}</small></td>
                                            <td>{[store.city, store.state].filter(Boolean).join(", ") || "—"}</td>
                                            <td>{selectedStoreManager(store)}</td>
                                            <td>{store.cashierAssignment?.primaryUser?.name || store.cashier?.name || "Not assigned"}</td>
                                            <td><span className={`store-status ${store.status.toLowerCase()}`}>{store.status}</span></td>
                                            <td className="store-actions-cell">
                                                <button type="button" onClick={() => setViewingStore(viewingStore?._id === store._id ? null : store)}>View</button>
                                                {canEditStore && <button type="button" onClick={() => beginEdit(store)}><Pencil size={14} /> Edit</button>}
                                                {isAdmin && <button type="button" onClick={() => changeStatus(store)}>{store.status === "ACTIVE" ? "Deactivate" : "Activate"}</button>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    {viewingStore && (
                        <div className="store-detail-panel">
                            <button className="store-detail-close" type="button" onClick={() => setViewingStore(null)} aria-label="Close store details"><X size={18} /></button>
                            <h3>{viewingStore.storeName} <span>{viewingStore.storeCode}</span></h3>
                            <p>{viewingStore.address}{viewingStore.city ? `, ${viewingStore.city}` : ""}</p>
                            <div className="store-detail-grid">
                                <span><b>Type</b>{viewingStore.storeType}</span>
                                <span><b>Store ID</b>{viewingStore.storeId || "—"}</span>
                                <span><b>Status</b>{viewingStore.status || "—"}</span>
                                <span><b>District</b>{viewingStore.district || "—"}</span>
                                <span><b>State / PIN</b>{[viewingStore.state, viewingStore.pinCode].filter(Boolean).join(" · ") || "—"}</span>
                                <span><b>Contact</b>{viewingStore.contactNumber || "—"}</span>
                                <span><b>Email</b>{viewingStore.email || "—"}</span>
                                <span><b>Opening date</b>{viewingStore.openingDate ? new Date(viewingStore.openingDate).toLocaleDateString("en-IN") : "—"}</span>
                                <span><b>Hours</b>{viewingStore.openingTime} – {viewingStore.closingTime}</span>
                                <span><b>Weekly holiday</b>{viewingStore.weeklyHoliday || "—"}</span>
                                <span><b>Manager</b>{selectedStoreManager(viewingStore)}</span>
                                <span><b>Assigned employees</b>{viewingStore.employeeAssignmentDetails?.length || viewingStore.employeeAssignments?.length || 0}{viewingStore.managerAssignment ? " + manager" : ""}</span>
                                <span><b>Primary cashier</b>{viewingStore.cashierAssignment?.primary?.name || viewingStore.cashierAssignment?.primaryUser?.name || viewingStore.cashier?.name || "Not assigned"}</span>
                                <span><b>Primary cashier ID / contact</b>{[viewingStore.cashierAssignment?.primary?.employeeId || viewingStore.cashierAssignment?.primaryUser?.userId, viewingStore.cashierAssignment?.primary?.mobile || viewingStore.cashierAssignment?.primaryUser?.mobile].filter(Boolean).join(" · ") || "—"}</span>
                                <span><b>Alternate cashier</b>{viewingStore.cashierAssignment?.alternate?.name || viewingStore.cashierAssignment?.alternateUser?.name || "Not assigned"}</span>
                                <span><b>Alternate cashier ID / contact</b>{[viewingStore.cashierAssignment?.alternate?.employeeId || viewingStore.cashierAssignment?.alternateUser?.userId, viewingStore.cashierAssignment?.alternate?.mobile || viewingStore.cashierAssignment?.alternateUser?.mobile].filter(Boolean).join(" · ") || "—"}</span>
                                <span><b>Cash limit</b>₹{Number(viewingStore.financialSettings?.maximumClosingCashLimit || 0).toLocaleString("en-IN")}</span>
                                <span><b>Minimum opening cash</b>₹{Number(viewingStore.financialSettings?.minimumOpeningCash || 0).toLocaleString("en-IN")}</span>
                                <span><b>Daily expense limit</b>₹{Number(viewingStore.financialSettings?.dailyExpenseLimit || 0).toLocaleString("en-IN")}</span>
                                <span><b>Single expense approval limit</b>₹{Number(viewingStore.financialSettings?.singleExpenseApprovalLimit || 0).toLocaleString("en-IN")}</span>
                                <span><b>Customer credit approval limit</b>₹{Number(viewingStore.financialSettings?.customerCreditApprovalLimit || 0).toLocaleString("en-IN")}</span>
                                <span><b>Permitted payment modes</b>{viewingStore.financialSettings?.permittedPaymentModes?.join(", ") || "—"}</span>
                                <span><b>Cashier shift</b>{viewingStore.cashierAssignment?.assignedShift || "—"}</span>
                                <span><b>Cashier effective date</b>{viewingStore.cashierAssignment?.effectiveDate ? new Date(viewingStore.cashierAssignment.effectiveDate).toLocaleDateString("en-IN") : "—"}</span>
                                <span><b>Cash handling</b>{viewingStore.cashierAssignment?.cashHandlingPermission ? "Allowed" : "Not allowed"}</span>
                                <span><b>Daily report submission</b>{viewingStore.cashierAssignment?.dailyReportPermission ? "Allowed" : "Not allowed"}</span>
                                <span><b>Expense entry</b>{viewingStore.cashierAssignment?.expenseEntryPermission ? "Allowed" : "Not allowed"}</span>
                                <span><b>Cash limit alerts</b>{viewingStore.financialSettings?.automaticCashLimitAlerts ? "Enabled" : "Disabled"}</span>
                                <span><b>Physical cash verification</b>{viewingStore.financialSettings?.mandatoryPhysicalCashVerification ? "Required" : "Not required"}</span>
                                <span><b>Cash deposit frequency</b>{viewingStore.financialSettings?.cashDepositFrequency || "—"}</span>
                                <span><b>ERP integration</b>{viewingStore.erpIntegrationEnabled === false ? "Disabled" : "Enabled"}</span>
                                <span><b>Tally company</b>{viewingStore.tallyIntegration?.companyName || "—"}</span>
                                <span><b>Tally godown</b>{viewingStore.tallyIntegration?.godownLocation || "—"}</span>
                                <span><b>Tally sync frequency</b>{viewingStore.tallyIntegration?.syncFrequency || "—"}</span>
                                <span><b>Tally integration</b>{viewingStore.tallyIntegration?.status?.replace(/_/g, " ") || (viewingStore.tallyIntegration?.enabled ? "PENDING CONFIGURATION" : "Disabled")}</span>
                                <span><b>Tally closing stock</b>{viewingStore.tallyIntegration?.closingStockValue == null ? "Not available" : `₹${Number(viewingStore.tallyIntegration.closingStockValue).toLocaleString("en-IN")}`}</span>
                                <span><b>Tally valuation date</b>{viewingStore.tallyIntegration?.valuationDate ? new Date(viewingStore.tallyIntegration.valuationDate).toLocaleDateString("en-IN") : "—"}</span>
                                <span><b>Last successful Tally sync</b>{viewingStore.tallyIntegration?.lastSyncedAt ? new Date(viewingStore.tallyIntegration.lastSyncedAt).toLocaleString("en-IN") : "—"}</span>
                            </div>
                            {viewingStore.managerAssignment && <>
                                <h4><Users size={15} /> Manager Details &amp; Incentive</h4>
                                <div className="store-detail-grid">
                                    {[
                                        ["User / Employee ID", viewingStore.managerAssignment.userId || viewingStore.managerAssignment.employeeId],
                                        ["Role", viewingStore.managerAssignment.role || "—"],
                                        ["Department", viewingStore.managerAssignment.department || "—"],
                                        ["Contact", viewingStore.managerAssignment.contactNumber],
                                        ["Email", viewingStore.managerAssignment.email],
                                        ["Designation", viewingStore.managerAssignment.designation],
                                        ["Effective date", viewingStore.managerAssignment.effectiveDate ? new Date(viewingStore.managerAssignment.effectiveDate).toLocaleDateString("en-IN") : null],
                                        ["Employment status", viewingStore.managerAssignment.employmentStatus],
                                        ["Monthly salary", viewingStore.managerAssignment.fixedMonthlySalary],
                                        ["Monthly sales target", viewingStore.managerAssignment.monthlySalesTarget],
                                        ["Monthly collection target", viewingStore.managerAssignment.monthlyCollectionTarget],
                                        ["Expense approval limit", viewingStore.managerAssignment.expenseApprovalLimit],
                                        ["Discount approval limit", viewingStore.managerAssignment.discountApprovalLimit],
                                        ...Object.entries(viewingStore.managerAssignment.incentivePolicy || {}).map(([key, value]) => [key.replace(/([A-Z])/g, " $1"), typeof value === "boolean" ? (value ? "Yes" : "No") : value]),
                                    ].map(([label, value]) => <span key={label}><b>{label}</b>{value ?? "—"}</span>)}
                                </div>
                            </>}
                            {viewingStore.managementNotes && <div className="store-management-notes">
                                <strong>Management Notes</strong>
                                <p>{viewingStore.managementNotes}</p>
                            </div>}
                            {viewingStore.documents?.length > 0 && <>
                                <h4><FileText size={15} /> Store Documents</h4>
                                {viewingStore.documents.map((document) => (
                                    <div className="store-document" key={document._id}>
                                        <span className="store-document-name"><FileText size={15} /> {document.name}</span>
                                        <button type="button" disabled={downloadingDocumentId === documentDownloadKey(document)} onClick={() => downloadStoreDocument(viewingStore._id, document)}>
                                            <Download size={15} /> {downloadingDocumentId === documentDownloadKey(document) ? "Downloading..." : "Download"}
                                        </button>
                                    </div>
                                ))}
                            </>}
                            {viewingStore.bankDetails?.length > 0 && <>
                                <h4><Wallet size={15} /> Store Bank Details</h4>
                                <div className="store-table-wrap">
                                    <table className="store-table">
                                        <thead><tr><th>Account Holder</th><th>Store / Branch</th><th>Account Number</th><th>IFSC</th><th>UPI ID</th><th>Merchant QR / POS ID</th><th>Account Type</th></tr></thead>
                                        <tbody>{viewingStore.bankDetails.map((details) => (
                                            <tr key={details._id}>
                                                <td>{details.accountHolderName}</td>
                                                <td>{details.branchName}</td>
                                                <td>•••• {details.accountNumberLast4}</td>
                                                <td>{details.ifscCode}</td>
                                                <td>{details.upiId || "—"}</td>
                                                <td>{details.merchantQrPosId || "—"}</td>
                                                <td>{details.accountType}</td>
                                            </tr>
                                        ))}</tbody>
                                    </table>
                                </div>
                            </>}
                            {viewingStore.bankAccounts?.length > 0 && <>
                                <h4><Wallet size={15} /> Assigned Bank / Online Payment Accounts</h4>
                                {viewingStore.bankAccounts.map((assignment) => (
                                    <div className="store-history-entry" key={assignment._id}>
                                        <strong>{assignment.bankMasterAccount?.accountHolderName || "Company account"} · {assignment.bankMasterAccount?.bankName || "Bank"}</strong>
                                        <span>•••• {assignment.bankMasterAccount?.accountNumberLast4 || "—"} · {assignment.bankMasterAccount?.ifscCode || "—"}{assignment.isPrimary ? " · Primary" : ""}</span>
                                        <small>{assignment.bankMasterAccount?.branchName || "Branch unavailable"} · {assignment.bankMasterAccount?.accountType || "Type unavailable"} · {assignment.bankMasterAccount?.approved ? "Approved" : "Approval required"}</small>
                                        <small>{assignment.bankMasterAccount?.upiId || "No UPI"}{assignment.bankMasterAccount?.merchantQrPosId ? ` · QR/POS ${assignment.bankMasterAccount.merchantQrPosId}` : ""}</small>
                                    </div>
                                ))}
                            </>}
                            {viewingStore.employeeAssignmentDetails?.length > 0 && <>
                                <h4><Users size={15} /> Assigned Employees</h4>
                                <div className="store-table-wrap">
                                    <table className="store-table">
                                        <thead><tr><th>Employee</th><th>Employee ID</th><th>Contact</th><th>Role</th><th>Monthly Salary</th><th>Incentive</th><th>Joining Date</th><th>Assignment Date</th><th>Status</th></tr></thead>
                                        <tbody>{viewingStore.employeeAssignmentDetails.map((assignment) => (
                                            <tr key={assignment._id || assignment.employee?._id}>
                                                <td>{assignment.employee?.name || assignment.name}</td>
                                                <td>{assignment.employee?.employeeId || assignment.employeeId}</td>
                                                <td>{assignment.employee?.mobile || assignment.contactNumber || "—"}</td>
                                                <td>{assignment.designation || "—"}</td>
                                                <td>₹{Number(assignment.monthlySalary || 0).toLocaleString("en-IN")}</td>
                                                <td>{Number(assignment.incentivePercent || 0)}%</td>
                                                <td>{assignment.joiningDate ? new Date(assignment.joiningDate).toLocaleDateString("en-IN") : "—"}</td>
                                                <td>{assignment.assignmentDate ? new Date(assignment.assignmentDate).toLocaleDateString("en-IN") : "—"}</td>
                                                <td>{assignment.employmentStatus || "ACTIVE"}</td>
                                            </tr>
                                        ))}</tbody>
                                    </table>
                                </div>
                            </>}
                            <h4><History size={15} /> Manager Assignment &amp; Incentive History</h4>
                            {viewingStore.managerAssignmentHistory?.length ? viewingStore.managerAssignmentHistory.map((entry) => (
                                <div className="store-history-entry" key={entry._id}>
                                    <strong>{entry.assignment?.name || entry.assignment?.employee?.name || "Manager"}</strong>
                                    <span>{new Date(entry.effectiveFrom).toLocaleDateString()} – {entry.effectiveTo ? new Date(entry.effectiveTo).toLocaleDateString() : "Current"}</span>
                                    <small>Salary ₹{Number(entry.assignment?.fixedMonthlySalary || 0).toLocaleString("en-IN")} · {entry.assignment?.incentivePolicy?.calculationBasis || "NET_SALES_EX_GST"}</small>
                                </div>
                            )) : <p className="store-history-empty">No manager history recorded.</p>}
                            <h4><History size={15} /> Employee Assignment / Transfer History</h4>
                            {viewingStore.employeeAssignmentHistory?.length ? viewingStore.employeeAssignmentHistory.map((entry) => (
                                <div className="store-history-entry" key={entry._id}>
                                    <strong>{entry.name || entry.employee?.name || entry.employeeId} · {entry.action}</strong>
                                    <span>{entry.effectiveFrom ? new Date(entry.effectiveFrom).toLocaleDateString() : "—"}{entry.targetStore ? ` · To ${entry.targetStore}` : ""}</span>
                                    <small>Salary ₹{Number(entry.monthlySalary || 0).toLocaleString("en-IN")} · Incentive {Number(entry.incentivePercent || 0)}%</small>
                                </div>
                            )) : <p className="store-history-empty">No employee assignment history recorded.</p>}
                            <h4><History size={15} /> Cashier Handover History</h4>
                            {viewingStore.cashierAssignmentHistory?.length ? viewingStore.cashierAssignmentHistory.map((entry) => (
                                <div className="store-history-entry" key={entry._id}>
                                    <strong>{entry.assignment?.primary?.name || entry.assignment?.primaryUser?.name || "No primary"} / {entry.assignment?.alternate?.name || entry.assignment?.alternateUser?.name || "No alternate"}</strong>
                                    <span>{entry.assignment?.assignedShift || "Full Day"} · {entry.effectiveFrom ? new Date(entry.effectiveFrom).toLocaleDateString() : "—"}</span>
                                    <small>Handover {entry.handoverVerified ? "verified" : "not verified"} · Takeover {entry.takeoverVerified ? "verified" : "not verified"}</small>
                                </div>
                            )) : <p className="store-history-empty">No cashier changes recorded.</p>}
                        </div>
                    )}
                </section>
            ) : activeTab === "recovery" ? (
                <RecoveryManagement embedded />
            ) : activeTab === "attendance" ? (
                <AttendanceManagement embedded />
            ) : (
                <section className="store-list-section">
                    <div className="store-list-heading">
                        <div><h2>Daily Reports</h2><p>Opening and closing photos belong to each dated report.</p></div>
                        <button className="store-secondary-button" type="button" disabled={loadingReports} onClick={loadDailyReports}>Refresh</button>
                    </div>
                    {canEditReports && <details open>
                        <summary>Create daily report draft</summary>
                        <form onSubmit={createDailyReport}>
                            <div className="store-grid two">
                                <Field label="Report date *"><input type="date" required value={newReport.reportDate} onChange={(event) => setNewReport((current) => ({ ...current, reportDate: event.target.value, previousClosingAmount: "", openingBalanceReason: "" }))} /></Field>
                                <Field label="Opening time *"><input type="time" required value={newReport.reportTime} onChange={(event) => setNewReport((current) => ({ ...current, reportTime: event.target.value, previousClosingAmount: "", openingBalanceReason: "" }))} /></Field>
                                <Field label="Store Ownership Type *"><select required value={reportOwnershipType} onChange={(event) => {
                                    setReportOwnershipType(event.target.value);
                                    setNewReport((current) => ({
                                        ...current,
                                        branch: "",
                                        storeName: "",
                                        storeId: "",
                                        openingCashBalance: "0",
                                        previousClosingAmount: "",
                                        openingBalanceReason: "",
                                        cashierEmployeeId: "",
                                        cashierId: "",
                                    }));
                                }}>{storeOwnershipTypes.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></Field>
                                <Field label={`${reportOwnershipType === "FRANCHISE_OWNED" ? "Franchise" : "Store"} *`}><select required value={newReport.storeName} onChange={(event) => {
                                    const name = event.target.value;
                                    const store = reportOptions.stores.find((item) => item.storeName === name) || stores.find((item) => item.storeName === name);
                                    const cashier = resolveAssignedCashier(store, newReport.shift, reportOptions.employees);
                                    setNewReport((current) => ({
                                        ...current,
                                        branch: name,
                                        storeName: name,
                                        storeId: store?._id || "",
                                        openingCashBalance: "0",
                                        previousClosingAmount: "",
                                        openingBalanceReason: "",
                                        cashierEmployeeId: cashier.employeeId,
                                        cashierId: cashier.userId,
                                    }));
                                }}><option value="">{reportOwnershipType === "FRANCHISE_OWNED" ? "Select franchise" : "Select store"}</option>{availableReportStores.map((store) => <option key={store._id} value={store.storeName}>{store.storeName}</option>)}</select></Field>
                                <Field label="Store Manager"><input readOnly value={selectedReportStore?.managerAssignment?.name || selectedReportStore?.managerAssignment?.user?.name || selectedReportStore?.managerAssignment?.employee?.name || ""} placeholder="Auto-fetched from Store" /></Field>
                                <Field label="Authorized cashier *"><input readOnly required value={resolveAssignedCashier(selectedReportStore, newReport.shift, reportOptions.employees).employeeName} placeholder="Assign a cashier to this Store first" /></Field>
                                <Field label={newReport.previousClosingAmount === "" ? "Opening cash *" : "Opening cash (previous verified closing) *"}><input type="number" min="0" step="0.01" required value={newReport.openingCashBalance} onChange={(event) => setNewReport((current) => ({ ...current, openingCashBalance: event.target.value }))} /></Field>
                                {openingCashHasVariance && <Field label="Reason for opening cash difference *"><textarea required rows="2" value={newReport.openingBalanceReason} onChange={(event) => setNewReport((current) => ({ ...current, openingBalanceReason: event.target.value }))} /></Field>}
                                <Field label="Opening Store Photo"><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => setNewReportPhotos((current) => ({ ...current, openingPhotoFile: event.target.files?.[0] || null }))} /></Field>
                                <Field label="Closing Store Photo"><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => setNewReportPhotos((current) => ({ ...current, closingPhotoFile: event.target.files?.[0] || null }))} /></Field>
                            </div>
                            <p className="store-help-text">The previous approved closing cash is fetched automatically. Any difference requires a reason and approval before the report can be approved. Photos are uploaded after the draft is created.</p>
                            <button className="store-primary-button" type="submit" disabled={creatingReport || loadingReports || loadingOpeningCash}>{creatingReport ? "Creating..." : loadingOpeningCash ? "Fetching opening cash..." : "Next"}</button>
                        </form>
                    </details>}
                    <div className="store-grid two">
                        <Field label="Date from"><input type="date" value={reportFilters.startDate} onChange={(event) => setReportFilters((current) => ({ ...current, startDate: event.target.value }))} /></Field>
                        <Field label="Date to"><input type="date" value={reportFilters.endDate} onChange={(event) => setReportFilters((current) => ({ ...current, endDate: event.target.value }))} /></Field>
                        <Field label="Franchise"><select value={reportFilters.storeName} onChange={(event) => setReportFilters((current) => ({ ...current, storeName: event.target.value }))}><option value="">All franchises</option>{reportStoreFilters.map((name) => <option key={name}>{name}</option>)}</select></Field>
                        <Field label="Manager"><select value={reportFilters.managerName} onChange={(event) => setReportFilters((current) => ({ ...current, managerName: event.target.value }))}><option value="">All managers</option>{reportManagers.map((name) => <option key={name}>{name}</option>)}</select></Field>
                    </div>
                    {loadingReports ? <p>Loading daily reports...</p> : filteredReports.length === 0 ? (
                        <p className="store-help-text">No existing daily reports match these filters.</p>
                    ) : <div className="store-table-wrapper"><table className="store-table">
                        <thead><tr><th>Report Date</th><th>Franchise</th><th>Manager</th><th>Status</th>{canViewStoreFinancials && <><th>Net Sales</th><th>Closing Cash</th></>}<th>Action</th></tr></thead>
                        <tbody>{filteredReports.map((report) => <tr key={report._id}>
                            <td>{String(report.reportDate).slice(0, 10)}</td><td>{report.storeName || report.branch}</td>
                            <td>{report.storeManagerName || "—"}</td><td>{report.status === "APPROVED" ? "APPROVED · LOCKED" : `${report.status || "DRAFT"}${report.openingBalanceStatus === "PENDING" ? " · OPENING CASH APPROVAL PENDING" : ""}`}</td>
                            {canViewStoreFinancials && <><td>₹{Number(report.netSales || 0).toLocaleString("en-IN")}</td>
                                <td>₹{Number(report.actualClosingCash ?? report.closingBalance ?? 0).toLocaleString("en-IN")}</td></>}
                            <td><div className="store-row-actions">
                                <button type="button" className="store-secondary-button" onClick={() => navigate(`/daily-cash-report/${report._id}/operations?view=1`)}>View</button>
                                {canEditReports && report.status !== "APPROVED" && <button type="button" className="store-secondary-button" onClick={() => navigate(`/daily-cash-report/${report._id}/operations`)}>Edit</button>}
                                {canApproveReports && report.status === "SUBMITTED" && report.openingBalanceStatus === "PENDING" && <button type="button" className="store-secondary-button" disabled={approvingReportId === report._id} onClick={() => approveOpeningCash(report._id)}>{approvingReportId === report._id ? "Approving..." : "Approve opening cash"}</button>}
                                {canApproveReports && report.status === "SUBMITTED" && ["APPROVED", "NOT_REQUIRED"].includes(report.openingBalanceStatus) && <button type="button" className="store-secondary-button" disabled={approvingReportId === report._id} onClick={() => verifyDailyReport(report._id)}>{approvingReportId === report._id ? "Verifying..." : "Verify"}</button>}
                                {canApproveReports && report.status === "VERIFIED" && <button type="button" className="store-secondary-button" disabled={approvingReportId === report._id} onClick={() => approveDailyReport(report._id)}>{approvingReportId === report._id ? "Approving..." : "Approve & lock"}</button>}
                                <button type="button" className="store-secondary-button" onClick={() => navigate(`/daily-cash-report/${report._id}/operations?view=1&download=1`)}>PDF</button>
                            </div></td>
                        </tr>)}</tbody>
                    </table></div>}
                </section>
            )}
            {bankDetailsOpen && currentUser.role === "SUPER_ADMIN" && (
                <div className="bank-master-backdrop" role="presentation" onClick={closeBankDetails}>
                    <section className="bank-master-modal" role="dialog" aria-modal="true" aria-labelledby="store-bank-details-title" onClick={(event) => event.stopPropagation()}>
                        <header className="bank-master-modal-header">
                            <div><h2 id="store-bank-details-title">{editingBankDetailsId ? "Edit Bank Details" : "Manage Bank Details"}</h2><p>Bank details are saved with this store; account numbers are encrypted.</p></div>
                            <button type="button" onClick={closeBankDetails} aria-label="Close bank details"><X size={19} /></button>
                        </header>
                        {bankDetailsError && <div className="store-alert error" role="alert">{bankDetailsError}</div>}
                        <form className="bank-master-create-form" onSubmit={submitStoreBankDetails}>
                            <div className="store-grid two">
                                <Field label="Account Holder Name *"><input required value={bankDetailsForm.accountHolderName} onChange={(event) => setBankDetailsForm((current) => ({ ...current, accountHolderName: event.target.value }))} /></Field>
                                <Field label="Store / Branch Name"><input readOnly value={form.storeName} placeholder="Enter Store Name first" /></Field>
                                <Field label={editingBankDetailsId ? "New Account Number (leave blank to keep current)" : "Account Number *"}><input required={!editingBankDetailsId} type="password" inputMode="numeric" minLength="9" maxLength="18" pattern="[0-9]{9,18}" autoComplete="new-password" value={bankDetailsForm.accountNumber} onChange={(event) => setBankDetailsForm((current) => ({ ...current, accountNumber: event.target.value.replace(/\D/g, "").slice(0, 18) }))} /></Field>
                                <Field label="IFSC Code *"><input required pattern="[A-Za-z]{4}0[A-Za-z0-9]{6}" maxLength="11" value={bankDetailsForm.ifscCode} onChange={(event) => setBankDetailsForm((current) => ({ ...current, ifscCode: event.target.value.toUpperCase() }))} /></Field>
                                <Field label="UPI ID"><input value={bankDetailsForm.upiId} onChange={(event) => setBankDetailsForm((current) => ({ ...current, upiId: event.target.value }))} /></Field>
                                <Field label="Merchant QR / POS ID"><input value={bankDetailsForm.merchantQrPosId} onChange={(event) => setBankDetailsForm((current) => ({ ...current, merchantQrPosId: event.target.value }))} /></Field>
                                <Field label="Account Type"><select value={bankDetailsForm.accountType} onChange={(event) => setBankDetailsForm((current) => ({ ...current, accountType: event.target.value }))}><option value="CURRENT">Current Account</option><option value="SAVINGS">Savings Account</option><option value="CASH_CREDIT">Cash Credit</option><option value="OTHER">Other</option></select></Field>
                            </div>
                            <button className="store-primary-button" type="submit">{editingBankDetailsId ? "Save Changes" : "Add Details"}</button>
                            <button className="store-secondary-button" type="button" onClick={closeBankDetails}>Cancel</button>
                            <p className="store-help-text">Save the store on the final step to persist these details. The full account number is never shown in the table.</p>
                        </form>
                    </section>
                </div>
            )}
        </div>
    );
}
