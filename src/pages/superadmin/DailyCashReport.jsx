import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
    Building2,
    Clock3,
    Download,
    FileText,
    History,
    Pencil,
    Plus,
    Save,
    Settings,
    Store,
    Upload,
    Users,
    Wallet,
    X,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";
import { getDownloadErrorMessage, saveBlob } from "../../utils/documentDownloads";
import "../../css/superadmin/storeManagement.css";

const STORES_API = `${API_BASE_URL}/api/stores`;
const BANK_ACCOUNTS_API = `${API_BASE_URL}/api/bank-accounts`;
const EMPLOYEES_API = `${API_BASE_URL}/api/hr/employees`;
const DAILY_REPORTS_API = `${API_BASE_URL}/api/daily-cash-reports`;

const emptyForm = () => ({
    storeName: "",
    storeType: "Retail Store",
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
        employee: "",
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
    tallyIntegration: {
        enabled: false,
        companyName: "",
        godownLocation: "",
        syncFrequency: "30_MINUTES",
    },
});

const getEmployeeId = (employee) => employee?._id || employee || "";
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
    openingDate: store.openingDate ? new Date(store.openingDate).toISOString().slice(0, 10) : "",
    employeeAssignments: (store.employeeAssignmentDetails?.length
        ? store.employeeAssignmentDetails.map((assignment) => ({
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
        effectiveDate: store.cashierAssignment?.effectiveDate
            ? new Date(store.cashierAssignment.effectiveDate).toISOString().slice(0, 10)
            : "",
        handoverVerified: false,
        takeoverVerified: false,
    },
    managerAssignment: {
        ...emptyForm().managerAssignment,
        ...(store.managerAssignment || {}),
        employee: getEmployeeId(store.managerAssignment?.employee),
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
    tallyIntegration: {
        ...emptyForm().tallyIntegration,
        ...(store.tallyIntegration || {}),
    },
});

const employeeLabel = (employee) =>
    `${employee.name} · ${employee.employeeId || "No ID"}${employee.designation ? ` · ${employee.designation}` : ""}`;

const documentDownloadKey = (document) => document?._id || document?.publicId || document?.url || "";

const emptyDailyReport = () => ({
    reportDate: "",
    reportTime: "",
    shift: "",
    branch: "",
    storeName: "",
    cashierId: "",
    openingCashBalance: "",
});

const emptyBankMasterForm = () => ({
    accountHolderName: "",
    bankName: "",
    branchName: "",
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
    monthlySalary: "",
    incentivePercent: "1",
    joiningDate: "",
    assignmentDate: new Date().toISOString().slice(0, 10),
    employmentStatus: "ACTIVE",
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
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        return [1, "Enter a valid store email address."];
    }
    if (!form.openingTime || !form.closingTime) {
        return [2, "Set the store opening and closing times before saving."];
    }
    if (form.managerAssignment.employee) {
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
    if ((form.cashierAssignment.primary || form.cashierAssignment.alternate) && !form.cashierAssignment.effectiveDate) {
        return [6, "Enter the cashier assignment effective date before saving."];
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
    const token = localStorage.getItem("token");
    const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
    const currentUser = useMemo(() => {
        try {
            return JSON.parse(localStorage.getItem("user") || "{}") || {};
        } catch {
            return {};
        }
    }, []);
    const [activeTab, setActiveTab] = useState("create");
    const [activeSection, setActiveSection] = useState(1);
    const [dailyReports, setDailyReports] = useState([]);
    const [dailyReportDate, setDailyReportDate] = useState("");
    const [dailyReportStore, setDailyReportStore] = useState("");
    const [loadingReports, setLoadingReports] = useState(false);
    const [reportOptions, setReportOptions] = useState({ branches: [], storesByBranch: {}, cashiers: [] });
    const [newReport, setNewReport] = useState(emptyDailyReport);
    const [creatingReport, setCreatingReport] = useState(false);
    const [uploadingReportPhoto, setUploadingReportPhoto] = useState("");
    const [form, setForm] = useState(emptyForm);
    const [stores, setStores] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [approvedBankAccounts, setApprovedBankAccounts] = useState([]);
    const [bankMasterAccounts, setBankMasterAccounts] = useState([]);
    const [editingStoreId, setEditingStoreId] = useState("");
    const [viewingStore, setViewingStore] = useState(null);
    const [employeeFormOpen, setEmployeeFormOpen] = useState(false);
    const [employeeForm, setEmployeeForm] = useState(employeeAssignmentForm);
    const [employeeFormError, setEmployeeFormError] = useState("");
    const [savingEmployee, setSavingEmployee] = useState(false);
    const [bankAccountToAssign, setBankAccountToAssign] = useState("");
    const [bankMasterOpen, setBankMasterOpen] = useState(false);
    const [bankMasterForm, setBankMasterForm] = useState(emptyBankMasterForm);
    const [editingBankAccountId, setEditingBankAccountId] = useState("");
    const [savingBankAccount, setSavingBankAccount] = useState(false);
    const [bankMasterError, setBankMasterError] = useState("");
    const [bankMasterMessage, setBankMasterMessage] = useState("");
    const [revealedBankNumbers, setRevealedBankNumbers] = useState({});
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
            const [storeResponse, optionsResponse, bankAccountResponse] = await Promise.all([
                axios.get(STORES_API, { headers }),
                axios.get(`${STORES_API}/options`, { headers }),
                axios.get(`${BANK_ACCOUNTS_API}/approved`, { headers }),
            ]);
            if (!storeResponse.data?.success || !optionsResponse.data?.success || !bankAccountResponse.data?.success) {
                throw new Error(storeResponse.data?.message || optionsResponse.data?.message || bankAccountResponse.data?.message || "Unable to load store data");
            }
            setStores(storeResponse.data.stores || []);
            setEmployees(optionsResponse.data.employees || []);
            setApprovedBankAccounts(bankAccountResponse.data.accounts || []);
        } catch (requestError) {
            console.error("Load store management data error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to load store data");
        } finally {
            setLoading(false);
        }
    }, [headers]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const updateForm = (field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
    };

    const updateNested = (section, field, value) => {
        setForm((current) => ({
            ...current,
            [section]: { ...current[section], [field]: value },
        }));
    };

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
        setEmployeeFormError("");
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
            !employeeForm.joiningDate || !employeeForm.assignmentDate ||
            employeeForm.monthlySalary === "" || employeeForm.incentivePercent === "" ||
            !Number.isFinite(monthlySalary) || monthlySalary < 0 ||
            !Number.isFinite(incentivePercent) || incentivePercent < 0) {
            setEmployeeFormError("Complete all employee details, salary, incentive and both dates.");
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
            setSuccess(`Employee ${employee.employeeId} created. Save the store to persist the assignment.`);
        } catch (requestError) {
            console.error("Create store employee error:", requestError);
            setEmployeeFormError(requestError.response?.data?.message || requestError.message || "Unable to create employee");
        } finally {
            setSavingEmployee(false);
        }
    };

    const addBankAccount = () => {
        const account = approvedBankAccounts.find((item) => item._id === bankAccountToAssign);
        if (!account) return;
        if (form.bankAccounts.some((item) => item.bankMasterAccount === account._id)) {
            setError("This approved Bank Master account is already assigned to the store.");
            return;
        }
        setForm((current) => ({
            ...current,
            bankAccounts: [
                ...current.bankAccounts,
                {
                    bankMasterAccount: account._id,
                    masterAccount: account,
                    isPrimary: current.bankAccounts.length === 0,
                },
            ],
        }));
        setBankAccountToAssign("");
    };

    const totalMonthlyPayroll = useMemo(() => {
        const managerId = form.managerAssignment.employee;
        const salaryByEmployee = new Map(
            form.employeeAssignments.map((assignment) => [assignment.employee, Number(assignment.monthlySalary) || 0])
        );
        if (managerId) salaryByEmployee.set(managerId, Number(form.managerAssignment.fixedMonthlySalary) || 0);
        return [...salaryByEmployee.values()].reduce((total, salary) => total + salary, 0);
    }, [form.employeeAssignments, form.managerAssignment.employee, form.managerAssignment.fixedMonthlySalary]);

    const beginCreate = () => {
        setEditingStoreId("");
        setForm(emptyForm());
        setActiveSection(1);
        setError("");
        setSuccess("");
        setViewingStore(null);
        setActiveTab("create");
    };

    const beginEdit = (store) => {
        setEditingStoreId(store._id);
        setForm(storeToForm(store, employees));
        setActiveSection(1);
        setError("");
        setSuccess("");
        setViewingStore(null);
        setActiveTab("create");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const submitStore = async (event) => {
        event.preventDefault();
        if (activeSection !== storeSectionTabs.length) return;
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
            managerAssignment: form.managerAssignment.employee ? form.managerAssignment : null,
            employeeAssignmentDetails: form.employeeAssignments,
        };
        delete payload.openingPhoto;
        delete payload.closingPhoto;
        try {
            const response = editingStoreId
                ? await axios.put(`${STORES_API}/${editingStoreId}`, payload, { headers })
                : await axios.post(STORES_API, payload, { headers });
            if (!response.data?.success) throw new Error(response.data?.message || "Unable to save store");
            setSuccess(response.data.message || (editingStoreId ? "Store updated successfully" : "Store created successfully"));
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

    const loadDailyReports = async () => {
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
            setReportOptions(options.data);
        } catch (requestError) {
            console.error("Load daily reports error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to load daily reports");
        } finally {
            setLoadingReports(false);
        }
    };

    const createDailyReport = async (event) => {
        event.preventDefault();
        if (creatingReport) return;
        setCreatingReport(true);
        setError("");
        setSuccess("");
        try {
            const response = await axios.post(DAILY_REPORTS_API, {
                ...newReport,
                status: "DRAFT",
            }, { headers });
            if (!response.data?.success || !response.data.report) {
                throw new Error(response.data?.message || "Unable to create daily report");
            }
            setDailyReports((current) => [response.data.report, ...current]);
            setDailyReportDate(newReport.reportDate);
            setDailyReportStore(newReport.storeName);
            setNewReport(emptyDailyReport());
            setSuccess("Daily report draft created. Add opening and closing photos to this report.");
        } catch (requestError) {
            console.error("Create daily report error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to create daily report");
        } finally {
            setCreatingReport(false);
        }
    };

    const uploadReportPhoto = async (event, report, field) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            setError("Opening and closing photos must be JPG, PNG or WEBP images.");
            return;
        }
        const data = new FormData();
        data.append("file", file);
        data.append("category", field === "openingPhoto" ? "opening-photo" : "closing-photo");
        setUploadingReportPhoto(`${report._id}-${field}`);
        setError("");
        try {
            const response = await axios.post(`${DAILY_REPORTS_API}/upload`, data, {
                headers: { ...headers, "Content-Type": "multipart/form-data" },
            });
            if (!response.data?.success || !response.data?.file?.fileUrl) {
                throw new Error(response.data?.message || "Unable to upload report photo");
            }
            const update = await axios.put(`${DAILY_REPORTS_API}/${report._id}`, {
                [field]: response.data.file,
            }, { headers });
            if (!update.data?.success || !update.data.report) {
                throw new Error(update.data?.message || "Photo uploaded but could not be attached to the report");
            }
            setDailyReports((current) => current.map((item) => item._id === report._id ? update.data.report : item));
        } catch (requestError) {
            console.error("Upload daily report photo error:", requestError);
            setError(requestError.response?.data?.message || requestError.message || "Unable to save daily report photo");
        } finally {
            setUploadingReportPhoto("");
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

    const openBankMaster = async () => {
        setBankMasterError("");
        setBankMasterMessage("");
        try {
            const response = await axios.get(BANK_ACCOUNTS_API, { headers });
            if (!response.data?.success) throw new Error(response.data?.message || "Unable to load Bank Master");
            setBankMasterAccounts(response.data.accounts || []);
            setBankMasterOpen(true);
        } catch (requestError) {
            setError(requestError.response?.data?.message || requestError.message || "Unable to load Bank Master");
        }
    };

    const closeBankMaster = () => {
        setBankMasterOpen(false);
        setRevealedBankNumbers({});
        setEditingBankAccountId("");
        setBankMasterForm(emptyBankMasterForm());
    };

    const editBankMasterAccount = (account) => {
        setBankMasterError("");
        setBankMasterMessage("");
        setEditingBankAccountId(account._id);
        setBankMasterForm({
            accountHolderName: account.accountHolderName || "",
            bankName: account.bankName || "",
            branchName: account.branchName || "",
            accountNumber: "",
            ifscCode: account.ifscCode || "",
            upiId: account.upiId || "",
            merchantQrPosId: account.merchantQrPosId || "",
            accountType: account.accountType || "CURRENT",
        });
    };

    const refreshBankAccounts = async () => {
        const [masterResponse, approvedResponse] = await Promise.all([
            axios.get(BANK_ACCOUNTS_API, { headers }),
            axios.get(`${BANK_ACCOUNTS_API}/approved`, { headers }),
        ]);
        if (!masterResponse.data?.success || !approvedResponse.data?.success) {
            throw new Error(masterResponse.data?.message || approvedResponse.data?.message || "Unable to refresh Bank Master");
        }
        setBankMasterAccounts(masterResponse.data.accounts || []);
        setApprovedBankAccounts(approvedResponse.data.accounts || []);
    };

    const submitBankMasterAccount = async (event) => {
        event.preventDefault();
        if (savingBankAccount) return;
        setBankMasterError("");
        setBankMasterMessage("");
        setSavingBankAccount(true);
        try {
            const response = editingBankAccountId
                ? await axios.put(`${BANK_ACCOUNTS_API}/${editingBankAccountId}`, bankMasterForm, { headers })
                : await axios.post(BANK_ACCOUNTS_API, bankMasterForm, { headers });
            if (!response.data?.success) throw new Error(response.data?.message || "Unable to save bank account");
            const updatedAccount = response.data.account;
            if (updatedAccount) {
                setForm((current) => ({
                    ...current,
                    bankAccounts: current.bankAccounts.map((assignment) =>
                        assignment.bankMasterAccount === updatedAccount._id
                            ? { ...assignment, masterAccount: updatedAccount }
                            : assignment
                    ),
                }));
                setRevealedBankNumbers((current) => {
                    const next = { ...current };
                    delete next[updatedAccount._id];
                    return next;
                });
            }
            setBankMasterMessage(response.data.message);
            setEditingBankAccountId("");
            setBankMasterForm(emptyBankMasterForm());
            await refreshBankAccounts();
        } catch (requestError) {
            setBankMasterError(requestError.response?.data?.message || requestError.message || "Unable to save bank account");
        } finally {
            setSavingBankAccount(false);
        }
    };

    const approveBankMasterAccount = async (accountId) => {
        setBankMasterError("");
        try {
            await axios.patch(`${BANK_ACCOUNTS_API}/${accountId}/approve`, {}, { headers });
            setBankMasterMessage("Bank account approved and available for store assignment.");
            await refreshBankAccounts();
        } catch (requestError) {
            setBankMasterError(requestError.response?.data?.message || "Unable to approve bank account");
        }
    };

    const toggleBankMasterStatus = async (account) => {
        setBankMasterError("");
        try {
            await axios.patch(`${BANK_ACCOUNTS_API}/${account._id}/status`, { isActive: !account.isActive }, { headers });
            await refreshBankAccounts();
        } catch (requestError) {
            setBankMasterError(requestError.response?.data?.message || "Unable to update bank account status");
        }
    };

    const revealBankAccount = async (accountId) => {
        setBankMasterError("");
        try {
            const response = await axios.get(`${BANK_ACCOUNTS_API}/${accountId}/full`, { headers });
            if (!response.data?.success) throw new Error(response.data?.message || "Unable to reveal account number");
            setRevealedBankNumbers((current) => ({ ...current, [accountId]: response.data.account.accountNumber }));
        } catch (requestError) {
            setBankMasterError(requestError.response?.data?.message || "Unable to reveal account number");
        }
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

    const selectedManager = employees.find((employee) => employee._id === form.managerAssignment.employee);
    const selectedPrimaryCashier = employees.find((employee) => employee._id === form.cashierAssignment.primary);
    const selectedAlternateCashier = employees.find((employee) => employee._id === form.cashierAssignment.alternate);
    const assignedEmployeeCount = form.employeeAssignments.length +
        (form.managerAssignment.employee && !form.employeeAssignments.some((item) => item.employee === form.managerAssignment.employee) ? 1 : 0);
    const selectedStoreManager = (store) => store.managerAssignment?.name || store.managerAssignment?.employee?.name || "Not assigned";
    const filteredReports = dailyReports.filter((report) =>
        (!dailyReportDate || String(report.reportDate).slice(0, 10) === dailyReportDate) &&
        (!dailyReportStore || report.storeName === dailyReportStore)
    );

    return (
        <div className="store-management-page">
            <header className="store-page-header">
                <div>
                    <p className="store-breadcrumb">Store Management / Store Master</p>
                    <h1>Daily Multi Shop Operation Report</h1>
                    <p className="store-page-subtitle">Create stores and manage store assignments.</p>
                </div>
                <button className="store-primary-button" type="button" onClick={beginCreate}>
                    <Plus size={16} /> New Store
                </button>
            </header>

            <nav className="store-tabs" aria-label="Store management sections">
                <button className={activeTab === "create" ? "active" : ""} type="button" onClick={() => setActiveTab("create")}>
                    <Building2 size={16} /> {editingStoreId ? "Edit Store" : "Store Creation"}
                </button>
                <button className={activeTab === "list" ? "active" : ""} type="button" onClick={() => setActiveTab("list")}>
                    <Store size={16} /> View Stores <span>{stores.length}</span>
                </button>
                <button className={activeTab === "reports" ? "active" : ""} type="button" onClick={() => {
                    setActiveTab("reports");
                    loadDailyReports();
                }}>
                    <FileText size={16} /> Daily Reports
                </button>
            </nav>

            {error && <div className="store-alert error" role="alert">{error}</div>}
            {success && <div className="store-alert success" role="status">{success}</div>}

            {activeTab === "create" ? (
                <form className="store-form" onSubmit={submitStore}>
                    <div className="store-form-topline">
                        <div>
                            <h2>{editingStoreId ? "Edit Store" : "Create New Store"}</h2>
                            <p>Store ID and Store Code are generated automatically after saving.</p>
                            <p>Store details are saved on the final step. Employee Master records and uploaded files are created separately when added.</p>
                        </div>
                        {editingStoreId && <span className="store-code-badge">{stores.find((store) => store._id === editingStoreId)?.storeCode || ""}</span>}
                    </div>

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
                                onClick={() => {
                                    setActiveSection(tab.id);
                                    setError("");
                                }}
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
                            <Field label="Store ID"><input value={stores.find((store) => store._id === editingStoreId)?.storeId || (editingStoreId ? "Loading..." : "Auto generated")} readOnly /></Field>
                            <Field label="Store Type *">
                                <select required value={form.storeType} onChange={(event) => updateForm("storeType", event.target.value)}>
                                    {["Retail Store", "Warehouse", "Showroom", "Other"].map((type) => <option key={type}>{type}</option>)}
                                </select>
                            </Field>
                            <Field label="Store Name *" className="span-two"><input required value={form.storeName} onChange={(event) => updateForm("storeName", event.target.value)} placeholder="Enter store name" /></Field>
                            <Field label="Complete Store Address *" className="span-two"><textarea required rows="3" value={form.address} onChange={(event) => updateForm("address", event.target.value)} placeholder="Enter complete address" /></Field>
                            <Field label="City"><input value={form.city} onChange={(event) => updateForm("city", event.target.value)} /></Field>
                            <Field label="District"><input value={form.district} onChange={(event) => updateForm("district", event.target.value)} /></Field>
                            <Field label="State"><input value={form.state} onChange={(event) => updateForm("state", event.target.value)} /></Field>
                            <Field label="PIN Code"><input inputMode="numeric" maxLength="10" value={form.pinCode} onChange={(event) => updateForm("pinCode", event.target.value)} /></Field>
                            <Field label="Store Contact Number"><input type="tel" value={form.contactNumber} onChange={(event) => updateForm("contactNumber", event.target.value)} /></Field>
                            <Field label="Store Email ID"><input type="email" value={form.email} onChange={(event) => updateForm("email", event.target.value)} /></Field>
                            <Field label="Store Establishment Date"><input type="date" value={form.openingDate} onChange={(event) => updateForm("openingDate", event.target.value)} /></Field>
                            <Field label="Store Status">
                                <select value={form.status} onChange={(event) => updateForm("status", event.target.value)}>
                                    <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
                                </select>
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
                        <div className="store-grid two">
                            <Field label="Assign / Change Manager">
                                <select value={form.managerAssignment.employee} onChange={(event) => updateNested("managerAssignment", "employee", event.target.value)}>
                                    <option value="">No manager assigned</option>
                                    {employees.map((employee) => <option key={employee._id} value={employee._id}>{employeeLabel(employee)}</option>)}
                                </select>
                            </Field>
                            <Field label="Employee ID"><input readOnly value={selectedManager?.employeeId || ""} /></Field>
                            <Field label="Manager Contact Number"><input readOnly value={selectedManager?.mobile || ""} /></Field>
                            <Field label="Manager Email"><input readOnly value={selectedManager?.email || ""} /></Field>
                            <Field label="Designation"><input readOnly value={selectedManager?.designation || ""} /></Field>
                            <Field label="Assignment Effective Date"><input type="date" required={Boolean(form.managerAssignment.employee)} value={form.managerAssignment.effectiveDate} onChange={(event) => updateNested("managerAssignment", "effectiveDate", event.target.value)} /></Field>
                            <Field label="Fixed Monthly Salary (₹)"><input type="number" min="0" step="0.01" required={Boolean(form.managerAssignment.employee)} value={form.managerAssignment.fixedMonthlySalary} onChange={(event) => updateNested("managerAssignment", "fixedMonthlySalary", event.target.value)} /></Field>
                            <Field label="Monthly Sales Target (₹)"><input type="number" min="0" step="0.01" value={form.managerAssignment.monthlySalesTarget} onChange={(event) => updateNested("managerAssignment", "monthlySalesTarget", event.target.value)} /></Field>
                            <Field label="Monthly Collection Target (₹)"><input type="number" min="0" step="0.01" value={form.managerAssignment.monthlyCollectionTarget} onChange={(event) => updateNested("managerAssignment", "monthlyCollectionTarget", event.target.value)} /></Field>
                            <Field label="Expense Approval Limit (₹)"><input type="number" min="0" step="0.01" value={form.managerAssignment.expenseApprovalLimit} onChange={(event) => updateNested("managerAssignment", "expenseApprovalLimit", event.target.value)} /></Field>
                            <Field label="Discount Approval Limit (%)"><input type="number" min="0" max="100" step="0.01" value={form.managerAssignment.discountApprovalLimit} onChange={(event) => updateNested("managerAssignment", "discountApprovalLimit", event.target.value)} /></Field>
                            <Field label="Employment Status">
                                <select value={form.managerAssignment.employmentStatus} onChange={(event) => updateNested("managerAssignment", "employmentStatus", event.target.value)}>
                                    <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
                                </select>
                            </Field>
                        </div>
                        <p className="store-help-text">Manager name, Employee ID, contact, email and designation are read from Employee Master. Assignment and salary/incentive changes are recorded in history.</p>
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
                            <p>Create a new employee directly and assign the generated Employee ID to this store.</p>
                            <button className="store-secondary-button" type="button" onClick={openEmployeeForm}>
                                <Plus size={15} /> Add Employee
                            </button>
                        </div>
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
                                                <td><button className="store-remove-row" type="button" onClick={() => updateForm("employeeAssignments", form.employeeAssignments.filter((_, rowIndex) => rowIndex !== index))} aria-label={`Remove ${employee?.name || "employee"} assignment`}><X size={15} /></button></td>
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
                        <p className="store-help-text">New employees are created in Employee Master and receive an automatic Employee ID. Save the store to persist the assignment; salary revisions update HR Payroll Master and assignment changes are recorded in history.</p>
                    </Section>

                    <Section active={activeSection === 6} title="6. Authorized Cashier Management" icon={Wallet}>
                        <div className="store-grid two">
                            <Field label="Primary Cashier">
                                <select value={form.cashierAssignment.primary} onChange={(event) => updateNested("cashierAssignment", "primary", event.target.value)}>
                                    <option value="">Not assigned</option>
                                    {employees.map((employee) => <option key={employee._id} value={employee._id}>{employeeLabel(employee)}</option>)}
                                </select>
                            </Field>
                            <Field label="Cashier Contact Number"><input readOnly value={selectedPrimaryCashier?.mobile || ""} /></Field>
                            <Field label="Alternate Cashier">
                                <select value={form.cashierAssignment.alternate} onChange={(event) => updateNested("cashierAssignment", "alternate", event.target.value)}>
                                    <option value="">Not assigned</option>
                                    {employees.filter((employee) => employee._id !== form.cashierAssignment.primary).map((employee) => <option key={employee._id} value={employee._id}>{employeeLabel(employee)}</option>)}
                                </select>
                            </Field>
                            <Field label="Alternate Cashier Contact"><input readOnly value={selectedAlternateCashier?.mobile || ""} /></Field>
                            <Field label="Assigned Shift">
                                <select value={form.cashierAssignment.assignedShift} onChange={(event) => updateNested("cashierAssignment", "assignedShift", event.target.value)}>
                                    <option value="FULL_DAY">Full Day</option><option value="MORNING">Morning</option><option value="EVENING">Evening</option><option value="NIGHT">Night</option>
                                </select>
                            </Field>
                            <Field label="Assignment Effective Date"><input type="date" required={Boolean(form.cashierAssignment.primary || form.cashierAssignment.alternate)} value={form.cashierAssignment.effectiveDate || ""} onChange={(event) => updateNested("cashierAssignment", "effectiveDate", event.target.value)} /></Field>
                        </div>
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
                            <Field label="Approved Company Bank Account">
                                <select value={bankAccountToAssign} onChange={(event) => setBankAccountToAssign(event.target.value)}>
                                    <option value="">Select an approved account</option>
                                    {approvedBankAccounts.filter((account) => !form.bankAccounts.some((assignment) => assignment.bankMasterAccount === account._id)).map((account) => (
                                        <option key={account._id} value={account._id}>{account.bankName} · •••• {account.accountNumberLast4} · {account.accountHolderName}</option>
                                    ))}
                                </select>
                            </Field>
                            <button className="store-secondary-button" type="button" disabled={!bankAccountToAssign} onClick={addBankAccount}><Plus size={15} /> Assign Account</button>
                            {currentUser.role === "SUPER_ADMIN" && <button className="store-secondary-button" type="button" onClick={openBankMaster}>Manage Bank Master</button>}
                        </div>
                        <div className="store-bank-account-list">
                            {form.bankAccounts.map((account, index) => {
                                const master = approvedBankAccounts.find((item) => item._id === account.bankMasterAccount) || account.masterAccount;
                                return (
                                    <article className="store-bank-account" key={account._id || account.bankMasterAccount || `bank-${index}`}>
                                        <header><strong>Bank Account {index + 1}</strong>{account.isPrimary && <span>Primary Account</span>}<button type="button" aria-label={`Remove bank account ${index + 1}`} onClick={() => updateForm("bankAccounts", form.bankAccounts.filter((_, rowIndex) => rowIndex !== index))}><X size={15} /></button></header>
                                        <div className="store-bank-summary">
                                            <span><b>Account Holder</b>{master?.accountHolderName || "Unavailable"}</span>
                                            <span><b>Bank / Branch</b>{[master?.bankName, master?.branchName].filter(Boolean).join(" · ") || "Unavailable"}</span>
                                            <span><b>Account Number</b>•••• {master?.accountNumberLast4 || "—"}</span>
                                            <span><b>IFSC / Type</b>{master ? `${master.ifscCode} · ${master.accountType}` : "Unavailable"}</span>
                                            <span><b>UPI ID</b>{master?.upiId || "—"}</span>
                                            <span><b>Merchant QR / POS ID</b>{master?.merchantQrPosId || "—"}</span>
                                        </div>
                                        <div className="store-bank-account-footer">
                                            <label><input type="checkbox" checked={Boolean(account.isPrimary)} onChange={(event) => updateForm("bankAccounts", form.bankAccounts.map((item, rowIndex) => ({ ...item, isPrimary: rowIndex === index && event.target.checked })))} /> Set as primary receiving account</label>
                                            <span>{master?.approved ? "Approved Bank Master account" : "Approval required in Bank Master"}</span>
                                        </div>
                                    </article>
                                );
                            })}
                            {!form.bankAccounts.length && <div className="store-empty-state">Assign approved company accounts from Bank Master.</div>}
                        </div>
                        <p className="store-help-text">Full account number is encrypted in Bank Master. Store assignment pages display only the last four digits; only Super Admin can reveal full details.</p>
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
                                onClick={() => setActiveSection((section) => Math.max(1, section - 1))}
                            >
                                Previous
                            </button>
                            <span>Step {activeSection} of {storeSectionTabs.length}</span>
                        </div>
                        <button className="store-secondary-button" type="button" onClick={beginCreate}>Clear</button>
                        {activeSection < storeSectionTabs.length ? (
                            <button key="continue" className="store-primary-button" type="button" disabled={uploading} onClick={() => {
                                setError("");
                                setActiveSection((section) => section + 1);
                            }}>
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
                        <button className="store-primary-button" type="button" onClick={beginCreate}><Plus size={16} /> Create Store</button>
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
                                            <td>{store.cashier?.name || "Not assigned"}</td>
                                            <td><span className={`store-status ${store.status.toLowerCase()}`}>{store.status}</span></td>
                                            <td className="store-actions-cell">
                                                <button type="button" onClick={() => setViewingStore(viewingStore?._id === store._id ? null : store)}>View</button>
                                                <button type="button" onClick={() => beginEdit(store)}><Pencil size={14} /> Edit</button>
                                                <button type="button" onClick={() => changeStatus(store)}>{store.status === "ACTIVE" ? "Deactivate" : "Activate"}</button>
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
                                <span><b>Primary cashier</b>{viewingStore.cashierAssignment?.primary?.name || viewingStore.cashier?.name || "Not assigned"}</span>
                                <span><b>Primary cashier ID / contact</b>{[viewingStore.cashierAssignment?.primary?.employeeId, viewingStore.cashierAssignment?.primary?.mobile].filter(Boolean).join(" · ") || "—"}</span>
                                <span><b>Alternate cashier</b>{viewingStore.cashierAssignment?.alternate?.name || "Not assigned"}</span>
                                <span><b>Alternate cashier ID / contact</b>{[viewingStore.cashierAssignment?.alternate?.employeeId, viewingStore.cashierAssignment?.alternate?.mobile].filter(Boolean).join(" · ") || "—"}</span>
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
                                        ["Employee ID", viewingStore.managerAssignment.employeeId],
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
                                    <strong>{entry.assignment?.primary?.name || "No primary"} / {entry.assignment?.alternate?.name || "No alternate"}</strong>
                                    <span>{entry.assignment?.assignedShift || "Full Day"} · {entry.effectiveFrom ? new Date(entry.effectiveFrom).toLocaleDateString() : "—"}</span>
                                    <small>Handover {entry.handoverVerified ? "verified" : "not verified"} · Takeover {entry.takeoverVerified ? "verified" : "not verified"}</small>
                                </div>
                            )) : <p className="store-history-empty">No cashier changes recorded.</p>}
                        </div>
                    )}
                </section>
            ) : (
                <section className="store-list-section">
                    <div className="store-list-heading">
                        <div><h2>Daily Reports</h2><p>Opening and closing photos belong to each dated report.</p></div>
                        <button className="store-secondary-button" type="button" disabled={loadingReports} onClick={loadDailyReports}>Refresh</button>
                    </div>
                    <details>
                        <summary>Create daily report draft</summary>
                        <form onSubmit={createDailyReport}>
                            <div className="store-grid two">
                                <Field label="Report date *"><input type="date" required value={newReport.reportDate} onChange={(event) => setNewReport((current) => ({ ...current, reportDate: event.target.value }))} /></Field>
                                <Field label="Report time *"><input type="time" required value={newReport.reportTime} onChange={(event) => setNewReport((current) => ({ ...current, reportTime: event.target.value }))} /></Field>
                                <Field label="Shift *"><select required value={newReport.shift} onChange={(event) => setNewReport((current) => ({ ...current, shift: event.target.value }))}><option value="">Select shift</option><option value="Morning">Morning</option><option value="Evening">Evening</option></select></Field>
                                <Field label="Branch *"><select required value={newReport.branch} onChange={(event) => setNewReport((current) => ({ ...current, branch: event.target.value, storeName: "", cashierId: "" }))}><option value="">Select branch</option>{reportOptions.branches.map((branch) => <option key={branch.branchName} value={branch.branchName}>{branch.branchName}</option>)}</select></Field>
                                <Field label="Store *"><select required value={newReport.storeName} onChange={(event) => setNewReport((current) => ({ ...current, storeName: event.target.value }))}><option value="">Select store</option>{(reportOptions.storesByBranch[newReport.branch] || []).map((name) => <option key={name} value={name}>{name}</option>)}</select></Field>
                                <Field label="Authorized cashier *"><select required value={newReport.cashierId} onChange={(event) => setNewReport((current) => ({ ...current, cashierId: event.target.value }))}><option value="">Select cashier</option>{reportOptions.cashiers.filter((cashier) => cashier.branch === newReport.branch).map((cashier) => <option key={cashier._id} value={cashier._id}>{cashier.name} · {cashier.userId}</option>)}</select></Field>
                                <Field label="Opening cash *"><input type="number" min="0" step="0.01" required value={newReport.openingCashBalance} onChange={(event) => setNewReport((current) => ({ ...current, openingCashBalance: event.target.value }))} /></Field>
                            </div>
                            <p className="store-help-text">An approved previous closing balance, if available, overrides the entered opening cash.</p>
                            <button className="store-primary-button" type="submit" disabled={creatingReport || loadingReports}>{creatingReport ? "Creating..." : "Create Draft"}</button>
                        </form>
                    </details>
                    <div className="store-grid two">
                        <Field label="Report date"><input type="date" value={dailyReportDate} onChange={(event) => setDailyReportDate(event.target.value)} /></Field>
                        <Field label="Store"><select value={dailyReportStore} onChange={(event) => setDailyReportStore(event.target.value)}>
                            <option value="">All stores</option>
                            {[...new Set(dailyReports.map((report) => report.storeName).filter(Boolean))].sort().map((name) => <option key={name} value={name}>{name}</option>)}
                        </select></Field>
                    </div>
                    {loadingReports ? <p>Loading daily reports...</p> : filteredReports.length === 0 ? (
                        <p className="store-help-text">No existing daily reports match these filters. Create a daily report before adding its photos.</p>
                    ) : filteredReports.map((report) => (
                        <article className="store-detail-panel" key={report._id}>
                            <h3>{report.storeName} <span>{String(report.reportDate).slice(0, 10)} · {report.reportTime} · {report.shift} · {report.status}</span></h3>
                            <p>Branch: {report.branch} · Cashier: {report.cashierName}</p>
                            <div className="store-working-photos">
                                {[["openingPhoto", "Opening photo"], ["closingPhoto", "Closing photo"]].map(([field, label]) => (
                                    <div className="store-working-photo" key={field}>
                                        <label className="store-photo-upload">
                                            <span>{label}</span>
                                            {report.status !== "APPROVED" && <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={Boolean(uploadingReportPhoto)} onChange={(event) => uploadReportPhoto(event, report, field)} />}
                                            <small>{uploadingReportPhoto === `${report._id}-${field}` ? "Uploading..." : report.status === "APPROVED" ? "Approved report is read-only" : "Upload JPG, PNG or WEBP (max 10 MB)"}</small>
                                        </label>
                                        {report[field]?.fileUrl ? <div className="store-working-photo-preview">
                                            <img src={report[field].fileUrl} alt={`${report.storeName} ${label}`} />
                                            <span>{report[field].fileName || label}</span>
                                        </div> : <p className="store-working-photo-empty">No {label.toLowerCase()} uploaded.</p>}
                                    </div>
                                ))}
                            </div>
                            <div className="store-detail-grid">
                                {[["Opening cash", "openingCashBalance"], ["Receipts", "totalReceipt"], ["Expenses", "totalExpenses"], ["Advance salary", "totalAdvanceSalary"], ["Purchases", "totalPurchaseAmount"], ["Sales returns", "totalSalesReturn"], ["Closing cash", "closingBalance"]].map(([label, field]) => (
                                    <span key={field}><b>{label}</b>₹{Number(report[field] ?? 0).toLocaleString("en-IN")}</span>
                                ))}
                            </div>
                            {[["Receipts", "receipts", ["classification", "customerName", "receiptNo", "amount", "paymentMode", "remarks"]], ["Expenses", "expenses", ["expenseHead", "payee", "amount", "paymentMode", "remarks"]], ["Purchases", "purchaseBills", ["vendorName", "billNo", "amount", "paymentStatus", "paidAmount"]], ["Salary advances", "advanceSalary", ["employeeName", "amount", "paymentMode", "reason"]], ["Sales returns", "salesReturns", ["returnNo", "invoiceNo", "customerName", "amount", "refundMode"]], ["Credit bills", "creditBills", ["invoiceNo", "customerName", "amount"]], ["Cash transfers in", "cashTransfersIn", ["from", "amount", "referenceNo", "remarks"]], ["Cash transfers out", "cashTransfersOut", ["to", "amount", "referenceNo", "remarks"]]].map(([label, field, fields]) => report[field]?.length > 0 && (
                                <div key={field}>
                                    <h4>{label}</h4>
                                    {report[field].map((item, index) => <div className="store-history-entry" key={item._id || index}>
                                        <span>{fields.filter((key) => item[key] !== undefined && item[key] !== "").map((key) => `${key}: ${item[key]}`).join(" · ")}</span>
                                    </div>)}
                                </div>
                            ))}
                            {report.remarks && <p><b>Remarks:</b> {report.remarks}</p>}
                        </article>
                    ))}
                </section>
            )}
            {bankMasterOpen && currentUser.role === "SUPER_ADMIN" && (
                <div className="bank-master-backdrop" role="presentation" onClick={closeBankMaster}>
                    <section className="bank-master-modal" role="dialog" aria-modal="true" aria-labelledby="bank-master-title" onClick={(event) => event.stopPropagation()}>
                        <header className="bank-master-modal-header">
                            <div><h2 id="bank-master-title">Company Bank Master</h2><p>Full account numbers are encrypted before storage.</p></div>
                            <button type="button" onClick={closeBankMaster} aria-label="Close Bank Master"><X size={19} /></button>
                        </header>
                        {bankMasterError && <div className="store-alert error" role="alert">{bankMasterError}</div>}
                        {bankMasterMessage && <div className="store-alert success" role="status">{bankMasterMessage}</div>}
                        <form className="bank-master-create-form" onSubmit={submitBankMasterAccount}>
                            <h3>{editingBankAccountId ? "Edit Company Account" : "Add Company Account"}</h3>
                            <div className="store-grid two">
                                <Field label="Account Holder Name *"><input required value={bankMasterForm.accountHolderName} onChange={(event) => setBankMasterForm((current) => ({ ...current, accountHolderName: event.target.value }))} /></Field>
                                <Field label="Bank Name *"><input required value={bankMasterForm.bankName} onChange={(event) => setBankMasterForm((current) => ({ ...current, bankName: event.target.value }))} /></Field>
                                <Field label="Branch Name *"><input required value={bankMasterForm.branchName} onChange={(event) => setBankMasterForm((current) => ({ ...current, branchName: event.target.value }))} /></Field>
                                <Field label={editingBankAccountId ? "New Account Number (leave blank to keep current)" : "Full Account Number *"}><input required={!editingBankAccountId} type="password" inputMode="numeric" minLength="9" maxLength="18" pattern="[0-9]{9,18}" autoComplete="new-password" value={bankMasterForm.accountNumber} onChange={(event) => setBankMasterForm((current) => ({ ...current, accountNumber: event.target.value.replace(/\D/g, "").slice(0, 18) }))} /></Field>
                                <Field label="IFSC Code *"><input required pattern="[A-Za-z]{4}0[A-Za-z0-9]{6}" maxLength="11" value={bankMasterForm.ifscCode} onChange={(event) => setBankMasterForm((current) => ({ ...current, ifscCode: event.target.value.toUpperCase() }))} /></Field>
                                <Field label="UPI ID"><input value={bankMasterForm.upiId} onChange={(event) => setBankMasterForm((current) => ({ ...current, upiId: event.target.value }))} /></Field>
                                <Field label="Merchant QR / POS ID"><input value={bankMasterForm.merchantQrPosId} onChange={(event) => setBankMasterForm((current) => ({ ...current, merchantQrPosId: event.target.value }))} /></Field>
                                <Field label="Account Type"><select value={bankMasterForm.accountType} onChange={(event) => setBankMasterForm((current) => ({ ...current, accountType: event.target.value }))}><option value="CURRENT">Current Account</option><option value="SAVINGS">Savings Account</option><option value="CASH_CREDIT">Cash Credit</option><option value="OTHER">Other</option></select></Field>
                            </div>
                            <button className="store-primary-button" type="submit" disabled={savingBankAccount}>{savingBankAccount ? "Saving..." : editingBankAccountId ? "Save Changes for Approval" : "Save Account for Approval"}</button>
                            {editingBankAccountId && <button className="store-secondary-button" type="button" disabled={savingBankAccount} onClick={() => { setEditingBankAccountId(""); setBankMasterForm(emptyBankMasterForm()); }}>Cancel Edit</button>}
                            <p className="store-help-text">The backend must have BANK_MASTER_ENCRYPTION_KEY configured. New or changed accounts require approval before store assignment or saving an existing assignment.</p>
                        </form>
                        <div className="bank-master-list">
                            <h3>Bank Master Accounts</h3>
                            {bankMasterAccounts.length ? bankMasterAccounts.map((account) => (
                                <article className="bank-master-row" key={account._id}>
                                    <div><strong>{account.accountHolderName} · {account.bankName}</strong><span>•••• {account.accountNumberLast4} · {account.ifscCode} · {account.accountType}</span><small>{account.upiId || "No UPI"}{account.merchantQrPosId ? ` · QR/POS ${account.merchantQrPosId}` : ""}</small></div>
                                    <div className="bank-master-row-actions">
                                        <button type="button" onClick={() => editBankMasterAccount(account)}>Edit</button>
                                        {revealedBankNumbers[account._id] ? <span className="bank-revealed-number">{revealedBankNumbers[account._id]}</span> : <button type="button" onClick={() => revealBankAccount(account._id)}>Reveal</button>}
                                        {!account.approved && <button type="button" onClick={() => approveBankMasterAccount(account._id)}>Approve</button>}
                                        <button type="button" onClick={() => toggleBankMasterStatus(account)}>{account.isActive ? "Deactivate" : "Activate"}</button>
                                    </div>
                                </article>
                            )) : <p className="store-history-empty">No company accounts in Bank Master yet.</p>}
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
