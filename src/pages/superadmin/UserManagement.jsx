import {
    Search,
    Plus,
    Upload,
    Download,
    Eye,
    Pencil,
    MoreVertical,
    Users,
    UserCheck,
    UserX,
    UserPlus,
    Filter,
    ChevronLeft,
    ChevronRight,
    X,
    Paperclip,
} from "lucide-react";

import "../../css/superadmin/usermanagement.css";

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL as SERVER_URL } from "../../config/api";

const API_BASE_URL = `${SERVER_URL}/api`;

const QUICK_ACTIVITY_OPTIONS = [
    "Interested",
    "Customer is busy",
    "Call back later",
    "Not Interested",
];

const FOLLOW_UP_TRIGGER_OPTIONS = [
    ["REWARDS_NOT_REDEEMED", "Rewards Not Redeemed"],
    ["NO_RECENT_ORDERS", "No Recent Orders"],
    ["LOW_QR_SCANNING", "Low QR Scanning"],
    ["REGISTRATION_PENDING", "Registration Pending"],
    ["PENDING_KYC", "Pending KYC"],
    ["PENDING_PAYMENTS", "Pending Payments"],
    ["INACTIVE_USERS", "Inactive Users"],
];

const formatActivityDate = (date) => {
    const parsedDate = new Date(date);

    return Number.isNaN(parsedDate.getTime())
        ? "Date unavailable"
        : parsedDate.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
};

const formatActivityTime = (date) => {
    const parsedDate = new Date(date);

    return Number.isNaN(parsedDate.getTime())
        ? ""
        : parsedDate.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
        });
};

const UserManagement = () => {
    const navigate = useNavigate();

    const [users, setUsers] = useState([]);
    const [storeStaff, setStoreStaff] = useState([]);
    const [loading, setLoading] = useState(true);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = (10);

    const [search, setSearch] = useState("");
    const [role, setRole] = useState("All Roles");
    const [status, setStatus] = useState("All Status");
    const [department, setDepartment] = useState("All Departments");
    const [showImportPreview, setShowImportPreview] = useState(false);
    const [importSummary, setImportSummary] = useState(null);
    const [validImportRows, setValidImportRows] = useState([]);
    const [invalidImportRows, setInvalidImportRows] = useState([]);

    const [showViewUser, setShowViewUser] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    const [viewLoading, setViewLoading] = useState(false);

    const [importPasswords, setImportPasswords] = useState({});
    const [importConfirmLoading, setImportConfirmLoading] = useState(false);
    const [importResult, setImportResult] = useState(null);

    const [deletingUser, setDeletingUser] = useState(false);
    const [kycActionLoading, setKycActionLoading] = useState(false);

    const [selectedUsers, setSelectedUsers] = useState([]);

    const [actionMenu, setActionMenu] = useState(null);
    const [historyUser, setHistoryUser] = useState(null);
    const [activities, setActivities] = useState([]);
    const [activityLoading, setActivityLoading] = useState(false);
    const [activityError, setActivityError] = useState("");
    const [activityNote, setActivityNote] = useState("");
    const [activityFile, setActivityFile] = useState(null);
    const [activitySaving, setActivitySaving] = useState(false);
    const [followUpUser, setFollowUpUser] = useState(null);
    const [followUpForm, setFollowUpForm] = useState({
        triggerType: "",
        dueDate: "",
        priority: "MEDIUM",
        assignedTo: "",
    });
    const [followUpSaving, setFollowUpSaving] = useState(false);
    const [followUpError, setFollowUpError] = useState("");

    const activityFileInputRef = useRef(null);
    const activitySavingRef = useRef(false);
    const followUpSavingRef = useRef(false);


    const departmentOptions = [
        "Administration",
        "Management",
        "Sales",
        "Finance",
        "Marketing",
        "Store",
        "Inventory",
        "Dealer Management",
        "Painter Management",
        "Support",
        "HR",
        "Manufacturing",
        "Dispatch Management"
    ];


    // ==========================================
    // FETCH USERS
    // ==========================================

    useEffect(() => {
        fetchUsers();
    }, []);

    useEffect(() => {
        if (!actionMenu) return undefined;

        const closeActionMenu = (event) => {
            if (
                !event.target.closest(".user-actions-menu") &&
                !event.target.closest(".user-action-menu-toggle")
            ) {
                setActionMenu(null);
            }
        };

        document.addEventListener("mousedown", closeActionMenu);

        return () => {
            document.removeEventListener("mousedown", closeActionMenu);
        };
    }, [actionMenu]);

    const fetchUsers = async () => {
        try {
            setLoading(true);

            const token = localStorage.getItem("token");

            const response = await axios.get(
                `${API_BASE_URL}/users`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (response.data.success) {
                setUsers(response.data.users || []);
            }
            const storedUser = localStorage.getItem("user");
            const currentUser = storedUser ? JSON.parse(storedUser) : null;
            if (["SUPER_ADMIN", "DIRECTOR"].includes(currentUser?.role)) {
                const staffResponse = await axios.get(`${API_BASE_URL}/users/store-staff`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!staffResponse.data?.success || !Array.isArray(staffResponse.data.staff)) {
                    throw new Error(staffResponse.data?.message || "Failed to load store staff");
                }
                setStoreStaff(staffResponse.data.staff.map((staff) => ({
                    ...staff,
                    _id: `store-staff:${staff.employeeId}`,
                    userId: staff.employeeCode,
                    status: "NO_ACCOUNT",
                    isStoreStaffWithoutAccount: true,
                })));
            } else {
                setStoreStaff([]);
            }
        } catch (error) {
            console.error("Users fetch error:", error);

            alert(
                error.response?.data?.message || error.message ||
                "Failed to load users"
            );
        } finally {
            setLoading(false);
        }
    };

    // ==========================================
    // EXPORT USERS
    // ==========================================

    const handleExportUsers = async () => {
        try {
            const token = localStorage.getItem("token");

            const response = await axios.get(
                `${API_BASE_URL}/users/export`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    responseType: "blob",
                }
            );

            const blob = new Blob([response.data], {
                type: "text/csv;charset=utf-8;",
            });

            const downloadUrl = window.URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = downloadUrl;
            link.setAttribute("download", "users-export.csv");

            document.body.appendChild(link);
            link.click();

            link.remove();
            window.URL.revokeObjectURL(downloadUrl);

        } catch (error) {
            console.error("Export users error:", error);
            alert("Failed to export users. Please try again.");
        }
    };

    // ==========================================
    // DOWNLOAD IMPORT TEMPLATE
    // ==========================================

    const handleDownloadTemplate = async () => {
        try {
            const token = localStorage.getItem("token");

            const response = await axios.get(
                `${API_BASE_URL}/users/import-template`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    responseType: "blob",
                }
            );

            const blob = new Blob([response.data], {
                type: "text/csv;charset=utf-8;",
            });

            const downloadUrl = window.URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = downloadUrl;
            link.setAttribute("download", "users-import-template.csv");

            document.body.appendChild(link);
            link.click();

            link.remove();
            window.URL.revokeObjectURL(downloadUrl);

        } catch (error) {
            console.error("Download template error:", error);
            alert("Failed to download import template.");
        }
    };

    const handlePreviewImport = async (file) => {
        if (!file) return;

        if (!file.name.toLowerCase().endsWith(".csv")) {
            alert("Please select a CSV file.");
            return;
        }

        try {
            const token = localStorage.getItem("token");

            const formData = new FormData();
            formData.append("file", file);

            const response = await axios.post(
                `${API_BASE_URL}/users/import-preview`,
                // "http://localhost:5000/api/users/import-preview",
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setImportSummary(response.data.summary);
            setValidImportRows(response.data.validRows);
            setInvalidImportRows(response.data.invalidRows);

            setShowImportPreview(true);

        } catch (error) {
            console.error("Import preview error:", error);

            alert(
                error.response?.data?.message ||
                "Failed to preview CSV file."
            );
        }
    };

    const handleImportPasswordChange = (rowNumber, password) => {
        setImportPasswords((prev) => ({
            ...prev,
            [rowNumber]: password,
        }));
    };
    const handleConfirmImport = async () => {
        if (validImportRows.length === 0) {
            alert("No valid users available for import.");
            return;
        }

        const missingPassword = validImportRows.find(
            (item) => !importPasswords[item.rowNumber]?.trim()
        );

        if (missingPassword) {
            alert(
                `Please enter password for ${missingPassword.user.name} (Row ${missingPassword.rowNumber}).`
            );
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to import ${validImportRows.length} users?`
        );

        if (!confirmed) return;

        try {
            setImportConfirmLoading(true);

            const token = localStorage.getItem("token");

            const users = validImportRows.map((item) => ({
                rowNumber: item.rowNumber,
                user: item.user,
                password: importPasswords[item.rowNumber],
            }));

            const response = await axios.post(
                `${API_BASE_URL}/users/import-confirm`,
                { users },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                }
            );

            if (response.data.success) {
                setImportResult(response.data);

                setImportPasswords({});

                await fetchUsers();

                alert(
                    `Import completed!\nCreated: ${response.data.summary.created}\nFailed: ${response.data.summary.failed}`
                );
            }
        } catch (error) {
            console.error("Confirm import error:", error);

            alert(
                error.response?.data?.message ||
                "Failed to import users."
            );
        } finally {
            setImportConfirmLoading(false);
        }
    };

    // ==========================================
    // FILTER
    // ==========================================

    const groupedUsers = [];
    const userGroups = new Map();

    users.forEach((user) => {
        const normalizedName = user.name?.trim().toLowerCase().replace(/\s+/g, " ");
        const normalizedMobile = user.mobile?.replace(/\D/g, "");
        const identity = normalizedName && normalizedMobile
            ? `${normalizedName}:${normalizedMobile}`
            : null;
        const existingUser = identity ? userGroups.get(identity) : null;

        if (!existingUser || user.isRegistrationRequest) {
            const roles = user.role ? [user.role] : [];
            const departments = [
                ...new Set([user.department || getDepartment(user.role)].filter(Boolean)),
            ];
            const groupedUser = { ...user, roles, departments };
            groupedUsers.push(groupedUser);

            if (identity && !user.isRegistrationRequest) {
                userGroups.set(identity, groupedUser);
            }
            return;
        }

        if (user.role && !existingUser.roles.includes(user.role)) {
            existingUser.roles.push(user.role);
        }

        const userDepartment = user.department || getDepartment(user.role);
        if (userDepartment && !existingUser.departments.includes(userDepartment)) {
            existingUser.departments.push(userDepartment);
        }
    });

    const filteredUsers = [...groupedUsers, ...storeStaff].filter((user) => {
        const searchValue = search.toLowerCase();
        const userRoles = user.roles || (user.role ? [user.role] : []);
        const userDepartments = user.departments || [
            user.department || getDepartment(user.role),
        ];

        const matchesSearch =
            user.name?.toLowerCase().includes(searchValue) ||
            user.email?.toLowerCase().includes(searchValue) ||
            user.mobile?.toLowerCase().includes(searchValue) ||
            userRoles.some((userRole) => userRole.toLowerCase().includes(searchValue));

        const matchesRole =
            role === "All Roles" ||
            userRoles.includes(role);

        const matchesStatus =
            status === "All Status" ||
            user.status === status;

        const matchesDepartment =
            department === "All Departments" ||
            userDepartments.includes(department);

        return (
            matchesSearch &&
            matchesRole &&
            matchesStatus &&
            matchesDepartment
        );
    });

    const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;

    const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

    useEffect(() => {
        setCurrentPage(1);
    }, [search, role, status, department]);

    // ==========================================
    // STATS
    // ==========================================

    const totalUsers = users.length;

    const activeUsers = users.filter(
        (user) => user.status === "ACTIVE"
    ).length;

    const inactiveUsers = users.filter(
        (user) => user.status === "INACTIVE"
    ).length;

    const blockedUsers = users.filter(
        (user) => user.status === "BLOCKED"
    ).length;

    const newUsers = users.filter((user) => {
        if (!user.createdAt) return false;

        const createdDate = new Date(user.createdAt);
        const now = new Date();

        return (
            createdDate.getMonth() === now.getMonth() &&
            createdDate.getFullYear() === now.getFullYear()
        );
    }).length;

    // ==========================================
    // RESET FILTER
    // ==========================================

    const handleReset = () => {
        setSearch("");
        setRole("All Roles");
        setStatus("All Status");
        setDepartment("All Departments");
        setSelectedUsers([]);
    };

    // ==========================================
    // INITIALS
    // ==========================================

    const getProfileImageUrl = (imagePath) => {
        if (!imagePath) return "";

        if (
            imagePath.startsWith("http://") ||
            imagePath.startsWith("https://")
        ) {
            return imagePath;
        }

        return `${SERVER_URL}/${imagePath.replace(/^\/+/, "")}`;
    };

    const handleKycDocumentDownload = async (filePath, label) => {
        try {
            const documentUrl = getProfileImageUrl(filePath);
            const response = await fetch(documentUrl);
            if (!response.ok) {
                throw new Error(`Download failed with status ${response.status}`);
            }

            const blobUrl = window.URL.createObjectURL(await response.blob());
            const anchor = document.createElement("a");
            const extension = new URL(documentUrl).pathname.match(/\.[^/.]+$/)?.[0] || "";
            anchor.href = blobUrl;
            anchor.download = `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}${extension}`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
        } catch (error) {
            console.error("Download KYC document error:", error);
            alert("Unable to download this KYC document. Please try again.");
        }
    };

    const getInitials = (name = "") => {
        return name
            .split(" ")
            .map((word) => word[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
    };

    // ==========================================
    // ROLE CLASS
    // ==========================================

    const getRoleClass = (userRole) => {
        switch (userRole) {
            case "SUPER_ADMIN":
                return "role-super-admin";

            case "DIRECTOR":
                return "role-director";

            case "STORE_OWNER":
                return "role-manager";

            case "MANAGER":
            case "SALES_MANAGER":
            case "PRODUCTION_MANAGER":
            case "ACCOUNT_MANAGER":
            case "MARKETING_MANAGER":
            case "STORE_MANAGER":
            case "HR_ADMIN_EXECUTIVE":
                return "role-manager";

            case "SALES_EXECUTIVE":
                return "role-sales";

            case "ACCOUNTANT":
                return "role-accountant";

            case "STORE_CASHIER":
                return "role-cashier";

            case "STORE_EMPLOYEE":
                return "role-default";

            case "DEALER":
                return "role-dealer";

            case "PAINTER":
                return "role-painter";

            default:
                return "role-default";
        }
    };

    // ==========================================
    // STATUS CLASS
    // ==========================================

    const getStatusClass = (userStatus) => {
        switch (userStatus) {
            case "ACTIVE":
                return "status-active";

            case "INACTIVE":
                return "status-inactive";

            case "BLOCKED":
                return "status-blocked";

            case "PENDING":
                return "status-pending";

            default:
                return "status-inactive";
        }
    };

    // ==========================================
    // VIEW USER
    // ==========================================

    const handleViewUser = async (userId) => {
        try {
            setViewLoading(true);
            setShowViewUser(true);
            setSelectedUser(null);

            const token = localStorage.getItem("token");

            const response = await axios.get(
                `${API_BASE_URL}/users/${userId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (response.data.success) {
                setSelectedUser(response.data.user);
            }
        } catch (error) {
            console.error("Get user error:", error);

            alert(
                error.response?.data?.message ||
                "Failed to load user details"
            );

            setShowViewUser(false);
        } finally {
            setViewLoading(false);
        }
    };

    const toggleActionMenu = (event, user) => {
        event.stopPropagation();

        if (actionMenu?.userId === user._id) {
            setActionMenu(null);
            return;
        }

        const buttonRect = event.currentTarget.getBoundingClientRect();

        setActionMenu({
            userId: user._id,
            top: Math.max(
                8,
                Math.min(buttonRect.bottom + 6, window.innerHeight - 100)
            ),
            right: window.innerWidth - buttonRect.right,
        });
    };

    const fetchUserActivities = async (user) => {
        if (!user?._id) return;

        try {
            setActivityLoading(true);
            setActivityError("");

            const token = localStorage.getItem("token");
            const response = await axios.get(
                `${API_BASE_URL}/users/${user._id}/activity`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.data.success) {
                throw new Error(
                    response.data.message || "Failed to fetch activity history."
                );
            }

            setActivities(response.data.activities || []);
        } catch (error) {
            console.error("User activity fetch error:", error);
            const responseMessage = error.response?.data?.message;
            const activityErrorMessage =
                error.response?.status === 404 &&
                    !responseMessage
                    ? "The Activity History API is not available on the backend yet. Deploy the latest backend changes and retry."
                    : responseMessage ||
                error.message ||
                    "Failed to load activity history.";

            setActivityError(activityErrorMessage);
        } finally {
            setActivityLoading(false);
        }
    };

    const openActivityHistory = (user) => {
        setActionMenu(null);
        setHistoryUser(user);
        setActivities([]);
        setActivityNote("");
        setActivityFile(null);
        fetchUserActivities(user);
    };

    const saveUserActivity = async (
        activityType,
        note = "",
        attachment = null
    ) => {
        if (!historyUser?._id || activitySavingRef.current) return;

        activitySavingRef.current = true;
        setActivitySaving(true);
        setActivityError("");

        try {
            const token = localStorage.getItem("token");
            const formData = new FormData();
            formData.append("activityType", activityType);

            if (note.trim()) {
                formData.append("note", note.trim());
            }

            if (attachment) {
                formData.append("attachment", attachment);
            }

            const response = await axios.post(
                `${API_BASE_URL}/users/${historyUser._id}/activity`,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.data.success || !response.data.activity) {
                throw new Error(
                    response.data.message || "Failed to save activity."
                );
            }

            setActivities((currentActivities) => [
                response.data.activity,
                ...currentActivities,
            ]);

            if (activityType === "Notes Added") {
                setActivityNote("");
                setActivityFile(null);
                if (activityFileInputRef.current) {
                    activityFileInputRef.current.value = "";
                }
            }
        } catch (error) {
            console.error("Save user activity error:", error);
            setActivityError(
                error.response?.data?.message ||
                error.message ||
                "Failed to save activity."
            );
        } finally {
            activitySavingRef.current = false;
            setActivitySaving(false);
        }
    };

    const openAssignFollowUp = (user) => {
        setActionMenu(null);
        setFollowUpUser(user);
        setFollowUpError("");
        setFollowUpForm({
            triggerType: "",
            dueDate: "",
            priority: "MEDIUM",
            assignedTo: "",
        });
    };

    const handleAssignFollowUp = async (event) => {
        event.preventDefault();

        if (!followUpUser?._id || followUpSavingRef.current) return;

        if (
            !followUpForm.triggerType ||
            !followUpForm.dueDate ||
            !followUpForm.assignedTo.trim()
        ) {
            setFollowUpError(
                "Choose a reason and due date, then enter an owner."
            );
            return;
        }

        followUpSavingRef.current = true;
        setFollowUpSaving(true);
        setFollowUpError("");

        try {
            const token = localStorage.getItem("token");
            const response = await axios.post(
                `${API_BASE_URL}/follow-ups`,
                {
                    customerName: followUpUser.name,
                    customerMobile: followUpUser.mobile || "",
                    customerId: followUpUser.userId || followUpUser._id,
                    triggerType: followUpForm.triggerType,
                    dueDate: new Date(
                        `${followUpForm.dueDate}T00:00:00`
                    ).toISOString(),
                    priority: followUpForm.priority,
                    assignedTo: followUpForm.assignedTo.trim(),
                    status: "PENDING",
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.data.success) {
                throw new Error(
                    response.data.message || "Failed to assign follow-up."
                );
            }

            setFollowUpUser(null);
            window.alert("Follow-up assigned successfully.");
        } catch (error) {
            console.error("Assign user follow-up error:", error);
            setFollowUpError(
                error.response?.data?.message ||
                error.message ||
                "Failed to assign follow-up."
            );
        } finally {
            followUpSavingRef.current = false;
            setFollowUpSaving(false);
        }
    };


    const handleRegistrationReview = async (user, status) => {
        if (!user?.isRegistrationRequest || !user?._id) {
            alert("Invalid registration request.");
            return;
        }

        if (status === "APPROVED" && user.registrationStatus !== "KYC_VERIFIED") {
            alert("Pehle KYC verify karo.");
            return;
        }

        let adminRemarks = "";

        if (status === "REJECTED" || status === "CORRECTION_REQUIRED") {
            adminRemarks = window.prompt(
                status === "REJECTED"
                    ? "Enter rejection reason:"
                    : "Enter correction remarks:"
            );

            if (!adminRemarks?.trim()) return;
        } else {
            adminRemarks = window.prompt(
                "Enter admin remarks (optional):",
                ""
            ) ?? null;

            if (adminRemarks === null) return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to change registration status to ${status.replaceAll("_", " ")}?`
        );

        if (!confirmed) return;

        try {
            setKycActionLoading(true);

            const token = localStorage.getItem("token");
            const registrationType = user.registrationType;

            const endpoint =
                registrationType === "DEALER"
                    ? `${API_BASE_URL}/superadmin/dealer-registrations/${user._id}/review`
                    : `${API_BASE_URL}/superadmin/painter-registrations/${user._id}/review`;

            const response = await axios.patch(
                endpoint,
                { status, remarks: adminRemarks.trim() },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                }
            );

            if (response.data.success) {
                alert(`Registration ${status.replaceAll("_", " ").toLowerCase()} successfully.`);
                await fetchUsers();

                const updatedUserResponse = await axios.get(
                    `${API_BASE_URL}/users/${user._id}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                if (updatedUserResponse.data.success) {
                    setSelectedUser(updatedUserResponse.data.user);
                }
            }
        } catch (error) {
            console.error("Registration review error:", error);
            alert(
                error.response?.data?.message ||
                "Failed to update registration status."
            );
        } finally {
            setKycActionLoading(false);
        }
    };


    // ==========================================
    // EDIT USER
    // ==========================================
    // Old edit modal removed.
    // Now open the full AddUser page in edit mode.

    const handleEditUser = (userId) => {
        navigate(`/users/edit/${userId}`);
    };

    // ==========================================
    // DELETE USER
    // ==========================================

    const handleDeleteUser = async (userId, userName) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${userName}"?`
        );

        if (!confirmed) {
            return;
        }

        try {
            setDeletingUser(true);

            const token = localStorage.getItem("token");

            const response = await axios.delete(
                `${API_BASE_URL}/users/${userId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (response.data.success) {
                alert("User deleted successfully");

                setSelectedUsers((prev) =>
                    prev.filter((id) => id !== userId)
                );

                await fetchUsers();
            }
        } catch (error) {
            console.error("Delete user error:", error);

            alert(
                error.response?.data?.message ||
                "Failed to delete user"
            );
        } finally {
            setDeletingUser(false);
        }
    };

    // ==========================================
    // KYC APPROVE
    // ==========================================

    const handleKycApprove = async (userId) => {
        if (selectedUser?.kycStatus !== "PENDING") {
            alert("Only pending KYC can be approved.");
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to approve this KYC?"
        );

        if (!confirmed) return;

        try {
            setKycActionLoading(true);

            const token = localStorage.getItem("token");

            const response = await axios.put(
                `${API_BASE_URL}/users/${userId}/kyc/approve`,
                {},
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (response.data.success) {
                alert("KYC approved successfully.");

                await fetchUsers();

                const userResponse = await axios.get(
                    `${API_BASE_URL}/users/${userId}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                if (userResponse.data.success) {
                    setSelectedUser(userResponse.data.user);
                }
            }
        } catch (error) {
            console.error("Approve KYC error:", error);

            alert(
                error.response?.data?.message ||
                "Failed to approve KYC."
            );
        } finally {
            setKycActionLoading(false);
        }
    };

    // ==========================================
    // KYC REJECT
    // ==========================================

    const handleKycReject = async (userId) => {
        if (selectedUser?.kycStatus !== "PENDING") {
            alert("Only pending KYC can be rejected.");
            return;
        }

        const remarks = window.prompt(
            "Enter rejection reason:"
        );

        if (!remarks || !remarks.trim()) {
            alert("Rejection reason is required.");
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to reject this KYC?"
        );

        if (!confirmed) return;

        try {
            setKycActionLoading(true);

            const token = localStorage.getItem("token");

            const response = await axios.put(
                `${API_BASE_URL}/users/${userId}/kyc/reject`,
                {
                    remarks: remarks.trim(),
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (response.data.success) {
                alert("KYC rejected successfully.");

                await fetchUsers();

                const userResponse = await axios.get(
                    `${API_BASE_URL}/users/${userId}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                if (userResponse.data.success) {
                    setSelectedUser(userResponse.data.user);
                }
            }
        } catch (error) {
            console.error("Reject KYC error:", error);

            alert(
                error.response?.data?.message ||
                "Failed to reject KYC."
            );
        } finally {
            setKycActionLoading(false);
        }
    };

    // ==========================================
    // KYC CORRECTION
    // ==========================================

    const handleKycCorrection = async (userId) => {
        if (selectedUser?.kycStatus !== "PENDING") {
            alert(
                "Only pending KYC can be sent for correction."
            );
            return;
        }

        const remarks = window.prompt(
            "Enter correction remarks:"
        );

        if (!remarks || !remarks.trim()) {
            alert("Correction remarks are required.");
            return;
        }

        const confirmed = window.confirm(
            "Request correction for this KYC?"
        );

        if (!confirmed) return;

        try {
            setKycActionLoading(true);

            const token = localStorage.getItem("token");

            const response = await axios.put(
                `${API_BASE_URL}/users/${userId}/kyc/correction`,
                {
                    remarks: remarks.trim(),
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (response.data.success) {
                alert(
                    "KYC correction requested successfully."
                );

                await fetchUsers();

                const userResponse = await axios.get(
                    `${API_BASE_URL}/users/${userId}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                if (userResponse.data.success) {
                    setSelectedUser(userResponse.data.user);
                }
            }
        } catch (error) {
            console.error(
                "KYC correction error:",
                error
            );

            alert(
                error.response?.data?.message ||
                "Failed to request KYC correction."
            );
        } finally {
            setKycActionLoading(false);
        }
    };

    // ==========================================
    // SELECT ALL
    // ==========================================

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedUsers(
                filteredUsers.filter((user) => !user.isStoreStaffWithoutAccount).map((user) => user._id)
            );
        } else {
            setSelectedUsers([]);
        }
    };

    // ==========================================
    // SELECT SINGLE USER
    // ==========================================

    const handleSelectUser = (userId, checked) => {
        if (checked) {
            setSelectedUsers((prev) => [
                ...prev,
                userId,
            ]);
        } else {
            setSelectedUsers((prev) =>
                prev.filter((id) => id !== userId)
            );
        }
    };

    // ==========================================
    // ADD USER
    // ==========================================

    const handleAddUser = () => {
        navigate("/users/add");
    };

    // ==========================================
    // RENDER
    // ==========================================

    return (
        <div className="user-management-page">

            {/* ================= PAGE HEADER ================= */}

            <div className="users-page-header">

                <div>
                    <h2>User Management</h2>

                    <div className="users-breadcrumb">
                        Dashboard
                        <span>›</span>
                        User Management
                    </div>
                </div>

                <div className="users-header-actions">

                    <input
                        type="file"
                        accept=".csv"
                        id="users-import-file"
                        style={{ display: "none" }}
                        onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) {
                                handlePreviewImport(file);
                            }
                            e.target.value = "";
                        }}
                    />

                    <button
                        className="users-secondary-btn"
                        onClick={handleDownloadTemplate}
                    >
                        <Download size={16} />
                        Download Template
                    </button>

                    <button
                        className="users-secondary-btn"
                        onClick={() =>
                            document.getElementById("users-import-file").click()
                        }
                    >
                        <Upload size={16} />
                        Import
                    </button>
                    <button
                        className="users-secondary-btn"
                        onClick={handleExportUsers}
                    >
                        <Download size={16} />
                        Export
                    </button>

                    <button
                        className="users-primary-btn"
                        onClick={handleAddUser}
                    >
                        <Plus size={18} />
                        Add User
                    </button>

                </div>

            </div>

            {/* ================= STAT CARDS ================= */}

            <div className="users-stat-grid">

                <div className="users-stat-card">

                    <div className="users-stat-icon orange">
                        <Users size={21} />
                    </div>

                    <span>Total Users</span>

                    <strong>{totalUsers}</strong>

                    <small>
                        Registered users
                    </small>

                </div>

                <div className="users-stat-card">

                    <div className="users-stat-icon purple">
                        <UserCheck size={21} />
                    </div>

                    <span>Active Users</span>

                    <strong>{activeUsers}</strong>

                    <small>
                        Currently active
                    </small>

                </div>

                <div className="users-stat-card">

                    <div className="users-stat-icon blue">
                        <UserX size={21} />
                    </div>

                    <span>Inactive Users</span>

                    <strong>{inactiveUsers}</strong>

                    <small>
                        Currently inactive
                    </small>

                </div>

                <div className="users-stat-card">

                    <div className="users-stat-icon green">
                        <UserPlus size={21} />
                    </div>

                    <span>New Users</span>

                    <strong>{newUsers}</strong>

                    <small>
                        This month
                    </small>

                </div>

                <div className="users-stat-card">

                    <div className="users-stat-icon yellow">
                        <UserX size={21} />
                    </div>

                    <span>Blocked Users</span>

                    <strong>{blockedUsers}</strong>

                    <small>
                        Blocked accounts
                    </small>

                </div>

            </div>

            {/* ================= TABLE CARD ================= */}

            <div className="users-table-card">

                {/* FILTER BAR */}

                <div className="users-filter-bar">

                    <div className="users-search-box">

                        <Search size={17} />

                        <input
                            type="text"
                            value={search}
                            onChange={(e) =>
                                setSearch(e.target.value)
                            }
                            placeholder="Search by name, email, mobile or role..."
                        />

                    </div>

                    {/* ROLE */}

                    <div className="users-filter">

                        <label>Role</label>

                        <select
                            value={role}
                            onChange={(e) =>
                                setRole(e.target.value)
                            }
                        >
                            <option>All Roles</option>
                            <option>SUPER_ADMIN</option>
                            <option>DIRECTOR</option>
                            <option>STORE_OWNER</option>
                            <option>SALES_MANAGER</option>
                            <option>PRODUCTION_MANAGER</option>
                            <option>ACCOUNT_MANAGER</option>
                            <option>MARKETING_MANAGER</option>
                            <option>STORE_MANAGER</option>
                            <option>FRANCHISE_MANAGER</option>
                            <option>HR_ADMIN_EXECUTIVE</option>
                            <option>SALES_EXECUTIVE</option>
                            <option>ACCOUNTANT</option>
                            <option>STORE_CASHIER</option>
                            <option>STORE_EMPLOYEE</option>
                            <option>DEALER</option>
                            <option>PAINTER</option>
                            <option>MANAGER</option>
                        </select>

                    </div>

                    {/* DEPARTMENT */}


                    <div className="users-filter">
                        <label>Department</label>

                        <select
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                        >
                            <option value="All Departments">
                                All Departments
                            </option>

                            {departmentOptions.map((item) => (
                                <option key={item} value={item}>
                                    {item}
                                </option>
                            ))}
                        </select>
                    </div>


                    {/* STATUS */}

                    <div className="users-filter">

                        <label>Status</label>

                        <select
                            value={status}
                            onChange={(e) =>
                                setStatus(e.target.value)
                            }
                        >
                            <option>
                                All Status
                            </option>

                            <option>ACTIVE</option>
                            <option>INACTIVE</option>
                            <option>PENDING</option>
                            <option>BLOCKED</option>
                            <option value="NO_ACCOUNT">No user account</option>

                        </select>

                    </div>

                    {/* MORE FILTER */}

                    <button
                        type="button"
                        className="more-filter-btn"
                    >
                        <Filter size={16} />
                        More Filters
                    </button>

                    {/* RESET */}

                    <button
                        type="button"
                        className="reset-filter-btn"
                        onClick={handleReset}
                    >
                        Reset
                    </button>

                </div>

                {/* ================= TABLE ================= */}

                {storeStaff.length > 0 && (
                    <p className="table-text">
                        {storeStaff.length} saved store employee(s)/cashier(s) do not have a linked user account.{" "}
                        <button type="button" className="reset-filter-btn" onClick={() => {
                            setSearch("");
                            setRole("All Roles");
                            setDepartment("All Departments");
                            setStatus("NO_ACCOUNT");
                        }}>Show unlinked store staff</button>
                    </p>
                )}
                <div className="users-table-wrapper">

                    <table className="users-table">

                        <thead>

                            <tr>

                                <th>

                                    <input
                                        type="checkbox"
                                        checked={
                                            filteredUsers.some((user) => !user.isStoreStaffWithoutAccount) &&
                                            selectedUsers.length ===
                                            filteredUsers.filter((user) => !user.isStoreStaffWithoutAccount).length
                                        }
                                        onChange={handleSelectAll}
                                    />

                                </th>

                                <th>User Details</th>
                                <th>Role</th>
                                <th>Department</th>
                                <th>Mobile Number</th>
                                <th>Email</th>
                                <th>Status</th>
                                <th>Last Login</th>
                                <th>Action</th>

                            </tr>

                        </thead>

                        <tbody>

                            {loading ? (

                                <tr>

                                    <td
                                        colSpan="9"
                                        className="users-loading"
                                    >
                                        Loading users...
                                    </td>

                                </tr>

                            ) : filteredUsers.length === 0 ? (

                                <tr>

                                    <td
                                        colSpan="9"
                                        className="users-empty"
                                    >
                                        No users found
                                    </td>

                                </tr>

                            ) : (

                                paginatedUsers.map((user) => (

                                    <tr key={user._id}>

                                        {/* CHECKBOX */}

                                        <td>

                                            <input
                                                type="checkbox"
                                                disabled={user.isStoreStaffWithoutAccount}
                                                checked={selectedUsers.includes(
                                                    user._id
                                                )}
                                                onChange={(e) =>
                                                    handleSelectUser(
                                                        user._id,
                                                        e.target.checked
                                                    )
                                                }
                                            />

                                        </td>

                                        {/* USER */}

                                        <td>

                                            <div className="table-user">

                                                <div className="table-user-avatar">
                                                    {user.profilePicture ? (
                                                        <img
                                                            src={getProfileImageUrl(user.profilePicture)}
                                                            alt={user.name}
                                                        />
                                                    ) : (
                                                        getInitials(user.name)
                                                    )}
                                                </div>

                                                <div className="table-user-info">

                                                    <strong>
                                                        {user.name}
                                                    </strong>

                                                    <small>
                                                        {user.userId || user._id?.slice(-8)}
                                                    </small>
                                                    {user.isStoreStaffWithoutAccount && <small>{user.stores?.join(", ")}</small>}

                                                </div>

                                            </div>

                                        </td>

                                        {/* ROLE */}

                                        <td>

                                            <div className="user-role-badges">
                                                {(user.roles || [user.role]).filter(Boolean).map((userRole) => (
                                                    <span
                                                        key={userRole}
                                                        className={`user-role-badge ${getRoleClass(userRole)}`}
                                                    >
                                                        {userRole.replaceAll("_", " ")}
                                                    </span>
                                                ))}
                                            </div>

                                        </td>

                                        {/* DEPARTMENT */}

                                        <td>

                                            <span className="table-text">
                                                {(user.departments || [
                                                    user.department || getDepartment(user.role),
                                                ]).join(", ")}
                                            </span>

                                        </td>

                                        {/* MOBILE */}

                                        <td>

                                            <span className="table-text">
                                                {user.mobile || "-"}
                                            </span>

                                        </td>

                                        {/* EMAIL */}

                                        <td>

                                            <span className="table-text email-text">
                                                {user.email || "-"}
                                            </span>

                                        </td>

                                        {/* STATUS */}

                                        <td>

                                            <span
                                                className={`user-status-badge ${getStatusClass(
                                                    user.status
                                                )}`}
                                            >
                                                {user.isStoreStaffWithoutAccount ? "No user account" : user.status}
                                            </span>

                                        </td>

                                        {/* LAST LOGIN */}

                                        <td>

                                            <div className="last-login">

                                                {user.lastLogin ? (

                                                    <>

                                                        <strong>
                                                            {new Date(
                                                                user.lastLogin
                                                            ).toLocaleDateString(
                                                                "en-IN"
                                                            )}
                                                        </strong>

                                                        <small>
                                                            {new Date(
                                                                user.lastLogin
                                                            ).toLocaleTimeString(
                                                                "en-IN",
                                                                {
                                                                    hour: "2-digit",
                                                                    minute: "2-digit",
                                                                }
                                                            )}
                                                        </small>

                                                    </>

                                                ) : (

                                                    <span>-</span>

                                                )}

                                            </div>

                                        </td>

                                        {/* ACTION */}

                                        <td>

                                            <div className="user-table-actions">

                                                {/* VIEW */}

                                                {!user.isStoreStaffWithoutAccount && <button
                                                    className="user-action-view"
                                                    title="View User"
                                                    onClick={() =>
                                                        handleViewUser(
                                                            user._id
                                                        )
                                                    }
                                                >
                                                    <Eye size={17} />
                                                </button>}
                                                {user.isStoreStaffWithoutAccount && (
                                                    <button
                                                        type="button"
                                                        className="store-secondary-button"
                                                        onClick={() => navigate("/store-management?tab=list")}
                                                    >
                                                        {user.employeeStatus === "ACTIVE" ? "Create User in Store" : "View Store"}
                                                    </button>
                                                )}

                                                {/* EDIT */}


                                                {!user.isRegistrationRequest && !user.isStoreStaffWithoutAccount && (
                                                    <button
                                                        className="user-action-edit"
                                                        title="Edit User"
                                                        onClick={() => handleEditUser(user._id)}
                                                    >
                                                        <Pencil size={17} />
                                                    </button>
                                                )}


                                                {/* DELETE */}


                                                {!user.isRegistrationRequest && !user.isStoreStaffWithoutAccount && (
                                                    <button
                                                        className="user-action-delete"
                                                        title="Delete User"
                                                        onClick={() =>
                                                            handleDeleteUser(user._id, user.name)
                                                        }
                                                        disabled={deletingUser}
                                                    >
                                                        <UserX size={17} />
                                                    </button>
                                                )}


                                                {!user.isRegistrationRequest && !user.isStoreStaffWithoutAccount && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="user-action-menu-toggle"
                                                            title="More actions"
                                                            aria-label={`More actions for ${user.name}`}
                                                            aria-expanded={actionMenu?.userId === user._id}
                                                            onClick={(event) =>
                                                                toggleActionMenu(event, user)
                                                            }
                                                        >
                                                            <MoreVertical size={17} />
                                                        </button>

                                                        {actionMenu?.userId === user._id && (
                                                            <div
                                                                className="user-actions-menu"
                                                                role="menu"
                                                                style={{
                                                                    top: actionMenu.top,
                                                                    right: actionMenu.right,
                                                                }}
                                                            >
                                                                <button
                                                                    type="button"
                                                                    role="menuitem"
                                                                    onClick={() =>
                                                                        openActivityHistory(user)
                                                                    }
                                                                >
                                                                    View History
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    role="menuitem"
                                                                    onClick={() =>
                                                                        openAssignFollowUp(user)
                                                                    }
                                                                >
                                                                    Assign Follow-up
                                                                </button>
                                                            </div>
                                                        )}
                                                    </>
                                                )}

                                            </div>

                                        </td>

                                    </tr>

                                ))

                            )}

                        </tbody>

                    </table>

                </div>

                {/* ================= FOOTER ================= */}

                <div className="users-table-footer">

                    <span>
                        Showing{" "}
                        {filteredUsers.length === 0
                            ? 0
                            : startIndex + 1}
                        {"–"}
                        {Math.min(endIndex, filteredUsers.length)} of{" "}
                        {filteredUsers.length} entries
                    </span>

                    <div className="users-pagination">

                        <button
                            disabled={currentPage === 1}
                            onClick={() =>
                                setCurrentPage((prev) => prev - 1)
                            }
                        >
                            <ChevronLeft size={16} />
                        </button>

                        {Array.from(
                            { length: totalPages },
                            (_, index) => index + 1
                        ).map((page) => (
                            <button
                                key={page}
                                className={
                                    currentPage === page ? "active" : ""
                                }
                                onClick={() => setCurrentPage(page)}
                            >
                                {page}
                            </button>
                        ))}

                        <button
                            disabled={currentPage === totalPages || totalPages === 0}
                            onClick={() =>
                                setCurrentPage((prev) => prev + 1)
                            }
                        >
                            <ChevronRight size={16} />
                        </button>

                    </div>

                </div>

            </div>

            {historyUser && (
                <div
                    className="activity-history-overlay"
                    onClick={() => setHistoryUser(null)}
                >
                    <section
                        className="activity-history-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="activity-history-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <header className="activity-history-header">
                            <div>
                                <h2 id="activity-history-title">Activity History</h2>
                                <p>{historyUser.name}</p>
                            </div>
                            <button
                                type="button"
                                className="activity-history-close"
                                aria-label="Close activity history"
                                onClick={() => setHistoryUser(null)}
                            >
                                <X size={19} />
                            </button>
                        </header>

                        <div className="activity-history-content">
                            <section className="activity-quick-actions">
                                <h3>Quick Activity</h3>
                                <div>
                                    {QUICK_ACTIVITY_OPTIONS.map((activityType) => (
                                        <button
                                            type="button"
                                            key={activityType}
                                            disabled={activitySaving}
                                            onClick={() =>
                                                saveUserActivity(activityType)
                                            }
                                        >
                                            {activityType}
                                        </button>
                                    ))}
                                </div>
                            </section>

                            <section className="activity-note-composer">
                                <textarea
                                    value={activityNote}
                                    disabled={activitySaving}
                                    onChange={(event) =>
                                        setActivityNote(event.target.value)
                                    }
                                    placeholder="Enter Note"
                                    aria-label="Enter Note"
                                    rows={3}
                                />
                                <div className="activity-note-actions">
                                    <div className="activity-attachment-control">
                                        <input
                                            ref={activityFileInputRef}
                                            type="file"
                                            accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.mp3,.wav,.mp4,.mov,.avi"
                                            onChange={(event) =>
                                                setActivityFile(
                                                    event.target.files?.[0] || null
                                                )
                                            }
                                            hidden
                                        />
                                        <button
                                            type="button"
                                            className="activity-attach-button"
                                            aria-label="Attach a file"
                                            title="Attach a file"
                                            disabled={activitySaving}
                                            onClick={() =>
                                                activityFileInputRef.current?.click()
                                            }
                                        >
                                            <Paperclip size={17} />
                                        </button>
                                        {activityFile && (
                                            <span className="activity-selected-file">
                                                <span title={activityFile.name}>
                                                    {activityFile.name}
                                                </span>
                                                <button
                                                    type="button"
                                                    aria-label="Remove attached file"
                                                    disabled={activitySaving}
                                                    onClick={() => {
                                                        setActivityFile(null);
                                                        if (activityFileInputRef.current) {
                                                            activityFileInputRef.current.value = "";
                                                        }
                                                    }}
                                                >
                                                    <X size={14} />
                                                </button>
                                            </span>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        className="activity-add-button"
                                        disabled={
                                            activitySaving ||
                                            (!activityNote.trim() && !activityFile)
                                        }
                                        onClick={() =>
                                            saveUserActivity(
                                                "Notes Added",
                                                activityNote,
                                                activityFile
                                            )
                                        }
                                    >
                                        {activitySaving ? "Saving..." : "Add"}
                                    </button>
                                </div>
                            </section>

                            {activityError && (
                                <div className="activity-error" role="alert">
                                    <span>{activityError}</span>
                                    {!activityLoading && activities.length === 0 && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                fetchUserActivities(historyUser)
                                            }
                                        >
                                            Retry
                                        </button>
                                    )}
                                </div>
                            )}

                            <section className="activity-timeline-section">
                                <h3>Activity Timeline</h3>
                                {activityLoading ? (
                                    <p className="activity-state">
                                        Loading activity history...
                                    </p>
                                ) : activityError && activities.length === 0 ? null : activities.length === 0 ? (
                                    <p className="activity-state">
                                        No activity history yet.
                                    </p>
                                ) : (
                                    <ol className="activity-timeline">
                                        {[...activities]
                                            .sort((first, second) =>
                                                new Date(
                                                    second.occurredAt || second.createdAt
                                                ) -
                                                new Date(
                                                    first.occurredAt || first.createdAt
                                                )
                                            )
                                            .map((activity) => {
                                                const activityDate =
                                                    activity.occurredAt ||
                                                    activity.createdAt;
                                                const metadata =
                                                    activity.metadata || {};
                                                const activityDescription =
                                                    metadata.note ||
                                                    metadata.description ||
                                                    metadata.status ||
                                                    activity.activityType?.replaceAll(
                                                        "_",
                                                        " "
                                                    ) ||
                                                    "Activity recorded";
                                                const attachment =
                                                    metadata.attachment;
                                                const attachmentUrl =
                                                    attachment?.url
                                                        ? attachment.url.startsWith("http")
                                                            ? attachment.url
                                                            : `${API_BASE_URL.replace(
                                                                /\/api$/,
                                                                ""
                                                            )}${attachment.url.startsWith("/")
                                                                ? ""
                                                                : "/"
                                                            }${attachment.url}`
                                                        : "";

                                                return (
                                                    <li
                                                        className="activity-timeline-item"
                                                        key={activity._id}
                                                    >
                                                        <div className="activity-timeline-marker" />
                                                        <article>
                                                            <div className="activity-timeline-meta">
                                                                <time>
                                                                    {formatActivityDate(
                                                                        activityDate
                                                                    )}
                                                                    {formatActivityTime(
                                                                        activityDate
                                                                    ) && (
                                                                        <span>
                                                                            {formatActivityTime(
                                                                                activityDate
                                                                            )}
                                                                        </span>
                                                                    )}
                                                                </time>
                                                                <strong>
                                                                    {activity.activityType}
                                                                </strong>
                                                            </div>
                                                            <p>
                                                                {activityDescription}
                                                            </p>
                                                            {attachmentUrl && (
                                                                <a
                                                                    className="activity-attachment-link"
                                                                    href={attachmentUrl}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                >
                                                                    {attachment.name ||
                                                                        attachment.originalName ||
                                                                        "View attachment"}
                                                                </a>
                                                            )}
                                                        </article>
                                                    </li>
                                                );
                                            })}
                                    </ol>
                                )}
                            </section>
                        </div>
                    </section>
                </div>
            )}

            {followUpUser && (
                <div
                    className="assign-user-followup-overlay"
                    onClick={() => setFollowUpUser(null)}
                >
                    <section
                        className="assign-user-followup-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="assign-user-followup-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <header className="activity-history-header">
                            <div>
                                <h2 id="assign-user-followup-title">
                                    Assign Follow-up
                                </h2>
                                <p>{followUpUser.name}</p>
                            </div>
                            <button
                                type="button"
                                className="activity-history-close"
                                aria-label="Close assign follow-up"
                                onClick={() => setFollowUpUser(null)}
                            >
                                <X size={19} />
                            </button>
                        </header>

                        <form
                            className="assign-user-followup-form"
                            onSubmit={handleAssignFollowUp}
                        >
                            <label>
                                Follow-up Reason
                                <select
                                    name="triggerType"
                                    value={followUpForm.triggerType}
                                    onChange={(event) =>
                                        setFollowUpForm((currentForm) => ({
                                            ...currentForm,
                                            triggerType: event.target.value,
                                        }))
                                    }
                                    required
                                >
                                    <option value="">Select a reason</option>
                                    {FOLLOW_UP_TRIGGER_OPTIONS.map(
                                        ([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        )
                                    )}
                                </select>
                            </label>

                            <label>
                                Due Date
                                <input
                                    type="date"
                                    name="dueDate"
                                    value={followUpForm.dueDate}
                                    onChange={(event) =>
                                        setFollowUpForm((currentForm) => ({
                                            ...currentForm,
                                            dueDate: event.target.value,
                                        }))
                                    }
                                    required
                                />
                            </label>

                            <label>
                                Priority
                                <select
                                    name="priority"
                                    value={followUpForm.priority}
                                    onChange={(event) =>
                                        setFollowUpForm((currentForm) => ({
                                            ...currentForm,
                                            priority: event.target.value,
                                        }))
                                    }
                                >
                                    <option value="LOW">Low</option>
                                    <option value="MEDIUM">Medium</option>
                                    <option value="HIGH">High</option>
                                </select>
                            </label>

                            <label>
                                Assigned To
                                <input
                                    type="text"
                                    name="assignedTo"
                                    value={followUpForm.assignedTo}
                                    onChange={(event) =>
                                        setFollowUpForm((currentForm) => ({
                                            ...currentForm,
                                            assignedTo: event.target.value,
                                        }))
                                    }
                                    placeholder="Enter owner name"
                                    required
                                />
                            </label>

                            {followUpError && (
                                <p className="activity-error" role="alert">
                                    {followUpError}
                                </p>
                            )}

                            <footer className="assign-user-followup-actions">
                                <button
                                    type="button"
                                    onClick={() => setFollowUpUser(null)}
                                    disabled={followUpSaving}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={followUpSaving}
                                >
                                    {followUpSaving
                                        ? "Assigning..."
                                        : "Assign Follow-up"}
                                </button>
                            </footer>
                        </form>
                    </section>
                </div>
            )}

            {/* ================= VIEW USER MODAL ================= */}

            {showViewUser && (

                <div
                    className="view-user-modal-overlay"
                    onClick={() =>
                        setShowViewUser(false)
                    }
                >

                    <div
                        className="view-user-modal"
                        onClick={(e) =>
                            e.stopPropagation()
                        }
                    >

                        {/* HEADER */}

                        <div className="view-user-modal-header">

                            <div>

                                <h3>
                                    User Details
                                </h3>

                                <p>
                                    Complete user information
                                </p>

                            </div>
                        </div>

                        {viewLoading ? (

                            <div className="view-user-loading">
                                Loading user details...
                            </div>

                        ) : selectedUser ? (

                            <div className="view-user-content">

                                {/* PROFILE */}

                                <div className="view-user-profile">

                                    <div className="view-user-avatar">

                                        {selectedUser.profilePicture ? (

                                            <img
                                                src={getProfileImageUrl(selectedUser.profilePicture)}
                                                alt={selectedUser.name}
                                            />

                                        ) : (

                                            selectedUser.name
                                                ?.split(" ")
                                                .map(
                                                    (word) =>
                                                        word[0]
                                                )
                                                .join("")
                                                .slice(0, 2)
                                                .toUpperCase()

                                        )}

                                    </div>

                                    <div>

                                        <h2>
                                            {selectedUser.name}
                                        </h2>

                                        <p>
                                            {selectedUser.email}
                                        </p>

                                        <span className="view-user-role">
                                            {selectedUser.role?.replaceAll(
                                                "_",
                                                " "
                                            )}
                                        </span>

                                    </div>

                                </div>

                                {/* BASIC INFORMATION */}

                                <div className="view-user-section">

                                    <h4>
                                        Basic Information
                                    </h4>

                                    <div className="view-user-grid">

                                        <div>
                                            <label>
                                                Full Name
                                            </label>

                                            <strong>
                                                {selectedUser.name ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                Email
                                            </label>

                                            <strong>
                                                {selectedUser.email ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                Mobile
                                            </label>

                                            <strong>
                                                {selectedUser.mobile ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                Role
                                            </label>

                                            <strong>
                                                {selectedUser.role?.replaceAll(
                                                    "_",
                                                    " "
                                                ) || "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                Status
                                            </label>

                                            <strong
                                                className={`view-status ${selectedUser.status?.toLowerCase()}`}
                                            >
                                                {selectedUser.status ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                KYC Status
                                            </label>

                                            <strong
                                                className={`view-kyc ${selectedUser.kycStatus
                                                    ?.toLowerCase()
                                                    .replaceAll(
                                                        "_",
                                                        "-"
                                                    )}`}
                                            >
                                                {selectedUser.kycStatus?.replaceAll(
                                                    "_",
                                                    " "
                                                ) || "-"}
                                            </strong>
                                        </div>

                                    </div>

                                </div>

                                {/* ADDRESS */}

                                <div className="view-user-section">

                                    <h4>
                                        Address Information
                                    </h4>

                                    <div className="view-user-grid">

                                        <div>
                                            <label>
                                                Address
                                            </label>

                                            <strong>
                                                {[
                                                    selectedUser.addressLine1,
                                                    selectedUser.addressLine2,
                                                ]
                                                    .filter((item) => item?.trim())
                                                    .join(", ") ||
                                                    selectedUser.address ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                State
                                            </label>

                                            <strong>
                                                {selectedUser.state ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        {/* <div>
                                            <label>
                                                District
                                            </label>

                                            <strong>
                                                {selectedUser.district ||
                                                    "-"}
                                            </strong>
                                        </div> */}

                                        <div>
                                            <label>
                                                City
                                            </label>

                                            <strong>
                                                {selectedUser.city ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                PIN Code
                                            </label>

                                            <strong>
                                                {selectedUser.pinCode ||
                                                    "-"}
                                            </strong>
                                        </div>

                                    </div>

                                </div>

                                {/* KYC */}

                                <div className="view-user-section">

                                    <h4>
                                        KYC Information
                                    </h4>

                                    <div className="view-user-grid">

                                        <div>
                                            <label>
                                                Aadhaar Number
                                            </label>

                                            <strong>
                                                {selectedUser.kyc
                                                    ?.aadhaarNumber ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                PAN Number
                                            </label>

                                            <strong>
                                                {selectedUser.kyc
                                                    ?.panNumber ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                Bank Account
                                            </label>

                                            <strong>
                                                {selectedUser.kyc
                                                    ?.bankAccountNumber ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                IFSC Code
                                            </label>

                                            <strong>
                                                {selectedUser.kyc
                                                    ?.ifscCode ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                GST Number
                                            </label>

                                            <strong>
                                                {selectedUser.kyc
                                                    ?.gstNumber ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                Shop Act Licence
                                            </label>

                                            <strong>
                                                {selectedUser.kyc
                                                    ?.shopActLicenceNumber ||
                                                    "-"}
                                            </strong>
                                        </div>

                                    </div>

                                    {selectedUser?.kycStatus ===
                                        "PENDING" && (

                                            <div className="kyc-action-buttons">

                                                <button
                                                    type="button"
                                                    className="kyc-approve-btn"
                                                    disabled={
                                                        kycActionLoading
                                                    }
                                                    onClick={() =>
                                                        handleKycApprove(
                                                            selectedUser._id
                                                        )
                                                    }
                                                >
                                                    Approve KYC
                                                </button>

                                                <button
                                                    type="button"
                                                    className="kyc-reject-btn"
                                                    disabled={
                                                        kycActionLoading
                                                    }
                                                    onClick={() =>
                                                        handleKycReject(
                                                            selectedUser._id
                                                        )
                                                    }
                                                >
                                                    Reject KYC
                                                </button>

                                                <button
                                                    type="button"
                                                    className="kyc-correction-btn"
                                                    disabled={
                                                        kycActionLoading
                                                    }
                                                    onClick={() =>
                                                        handleKycCorrection(
                                                            selectedUser._id
                                                        )
                                                    }
                                                >
                                                    Request Correction
                                                </button>

                                            </div>

                                        )}

                                </div>

                                {["DEALER", "PAINTER"].includes(selectedUser?.role) && (
                                    <div className="view-user-section">
                                        <h4>Submitted KYC Documents</h4>
                                        <div className="view-user-grid">
                                            {(
                                                selectedUser.role === "DEALER"
                                                    ? [
                                                        ["Aadhaar", selectedUser.kyc?.aadhaarImage],
                                                        ["PAN Card", selectedUser.kyc?.panImage],
                                                        ["GST Certificate", selectedUser.kyc?.gstCertificate],
                                                        ["Shop Photograph", selectedUser.kyc?.shopPhotograph],
                                                        ["Cancelled Cheque", selectedUser.kyc?.cancelledChequeImage],
                                                        ["Bank Passbook", selectedUser.kyc?.bankPassbook],
                                                    ]
                                                    : [
                                                        ["Aadhaar", selectedUser.kyc?.aadhaarImage],
                                                        ["Profile Photo", selectedUser.kyc?.profilePhoto],
                                                        ["PAN Card", selectedUser.kyc?.panImage],
                                                        ["Bank Passbook", selectedUser.kyc?.bankPassbook],
                                                        ["Cancelled Cheque", selectedUser.kyc?.cancelledChequeImage],
                                                    ]
                                            ).map(([label, filePath]) => (
                                                <div className="document-section" key={label}>
                                                    <label>{label}</label>
                                                    {filePath ? (
                                                        <>
                                                            <a href={getProfileImageUrl(filePath)} target="_blank" rel="noopener noreferrer">
                                                                View Document
                                                            </a>
                                                            <button
                                                                type="button"
                                                                className="document-download-button"
                                                                onClick={() => handleKycDocumentDownload(filePath, label)}
                                                            >
                                                                <Download size={12} />
                                                                Download
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <strong>Not uploaded</strong>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {selectedUser?.isRegistrationRequest && (
                                    <div className="view-user-section">
                                        <h4>Registration & KYC Documents</h4>

                                        <div className="view-user-grid">
                                            <div>
                                                <label>Registration ID</label>
                                                <strong>{selectedUser.registrationId || selectedUser.userId || "-"}</strong>
                                            </div>

                                            <div>
                                                <label>Registration Type</label>
                                                <strong>{selectedUser.registrationType || "-"}</strong>
                                            </div>

                                            <div>
                                                <label>Registration Status</label>
                                                <strong>{(selectedUser.registrationStatus || selectedUser.status || "-").replaceAll("_", " ")}</strong>
                                            </div>

                                            {(
                                                selectedUser.registrationType === "DEALER"
                                                    ? [
                                                        ["GST Certificate", selectedUser.gstCertificate],
                                                        ["PAN Card", selectedUser.panCard],
                                                        ["Aadhaar", selectedUser.aadhaar],
                                                        ["Shop Photograph", selectedUser.shopPhotograph],
                                                        ["Business Licence", selectedUser.businessLicence],
                                                        ["Cancelled Cheque", selectedUser.cancelledCheque],
                                                        ["Bank Passbook", selectedUser.bankPassbook],
                                                    ]
                                                    : [
                                                        ["Aadhaar", selectedUser.aadhaar],
                                                        ["PAN Card", selectedUser.panCard],
                                                        ["Profile Photo", selectedUser.profilePhoto],
                                                        ["Passbook", selectedUser.passbook],
                                                        ["Cancelled Cheque", selectedUser.cancelledCheque],
                                                    ]
                                            ).map(([label, filePath]) => (
                                                <div className="document-section" key={label}>
                                                    <label>{label}</label>
                                                    {filePath ? (
                                                       <>
                                                           <a
                                                               href={getProfileImageUrl(String(filePath))}
                                                               target="_blank"
                                                               rel="noopener noreferrer"
                                                           >
                                                               View Document
                                                           </a>
                                                           <button
                                                               type="button"
                                                               className="document-download-button"
                                                               onClick={() => handleKycDocumentDownload(String(filePath), label)}
                                                           >
                                                               <Download size={12} />
                                                               Download
                                                           </button>
                                                       </>
                                                    ) : (
                                                        <strong>Not uploaded</strong>
                                                    )}
                                                </div>
                                            ))}
                                        </div>

                                        <div className="kyc-action-buttons">
                                            {selectedUser.registrationStatus === "PENDING" && (
                                                <button
                                                    type="button"
                                                    className="kyc-approve-btn"
                                                    disabled={kycActionLoading}
                                                    onClick={() => handleRegistrationReview(selectedUser, "KYC_VERIFIED")}
                                                >
                                                    Verify KYC
                                                </button>
                                            )}

                                            {selectedUser.registrationStatus === "KYC_VERIFIED" && (
                                                <button
                                                    type="button"
                                                    className="kyc-approve-btn"
                                                    disabled={kycActionLoading}
                                                    onClick={() => handleRegistrationReview(selectedUser, "APPROVED")}
                                                >
                                                    Approve Registration
                                                </button>
                                            )}

                                            {["PENDING", "KYC_VERIFIED"].includes(selectedUser.registrationStatus) && (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="kyc-reject-btn"
                                                        disabled={kycActionLoading}
                                                        onClick={() => handleRegistrationReview(selectedUser, "REJECTED")}
                                                    >
                                                        Reject
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="kyc-correction-btn"
                                                        disabled={kycActionLoading}
                                                        onClick={() => handleRegistrationReview(selectedUser, "CORRECTION_REQUIRED")}
                                                    >
                                                        Request Correction
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}


                                {/* EMERGENCY CONTACT */}

                                {/* <div className="view-user-section">

                                    <h4>
                                        Emergency Contact
                                    </h4>

                                    <div className="view-user-grid">

                                        <div>
                                            <label>
                                                Name
                                            </label>

                                            <strong>
                                                {selectedUser.kyc
                                                    ?.emergencyContact
                                                    ?.name ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                Mobile
                                            </label>

                                            <strong>
                                                {selectedUser.kyc
                                                    ?.emergencyContact
                                                    ?.mobile ||
                                                    "-"}
                                            </strong>
                                        </div>

                                        <div>
                                            <label>
                                                Relation
                                            </label>

                                            <strong>
                                                {selectedUser.kyc
                                                    ?.emergencyContact
                                                    ?.relation ||
                                                    "-"}
                                            </strong>
                                        </div>

                                    </div>

                                </div> */}

                                {/* FOOTER */}

                                <div className="view-user-footer">

                                    <button className="view-user-close-bottom"
                                        onClick={() =>
                                            setShowViewUser(false)
                                        }
                                    >
                                        Close
                                    </button>

                                </div>

                            </div>

                        ) : null}

                    </div>

                </div>

            )}

            {showImportPreview && (
                <div className="import-preview-overlay">
                    <div className="import-preview-modal">

                        <div className="import-preview-header">
                            <h2>Import Users Preview</h2>

                            <button
                                type="button"
                                onClick={() => setShowImportPreview(false)}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {importSummary && (
                            <div className="import-preview-summary">
                                <div>
                                    <span>Total Rows</span>
                                    <strong>{importSummary.totalRows}</strong>
                                </div>

                                <div>
                                    <span>Valid Rows</span>
                                    <strong>{importSummary.validRows}</strong>
                                </div>

                                <div>
                                    <span>Invalid Rows</span>
                                    <strong>{importSummary.invalidRows}</strong>
                                </div>
                            </div>
                        )}

                        <h3>Valid Users</h3>

                        <div className="import-preview-table-wrapper">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Row</th>
                                        <th>User ID</th>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Mobile</th>
                                        <th>Role</th>
                                        <th>Password</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {validImportRows.map((item) => (
                                        <tr key={item.rowNumber}>
                                            <td>{item.rowNumber}</td>
                                            <td>{item.user.userId}</td>
                                            <td>{item.user.name}</td>
                                            <td>{item.user.email}</td>
                                            <td>{item.user.mobile}</td>
                                            <td>{item.user.role}</td>
                                            <td>
                                                <input
                                                    type="password"
                                                    placeholder="Enter password"
                                                    value={importPasswords[item.rowNumber] || ""}
                                                    onChange={(e) =>
                                                        handleImportPasswordChange(
                                                            item.rowNumber,
                                                            e.target.value
                                                        )
                                                    }
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {validImportRows.length === 0 && (
                                <p>No valid users found.</p>
                            )}
                        </div>

                        <h3>Invalid Users</h3>

                        <div className="import-preview-table-wrapper">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Row</th>
                                        <th>User ID</th>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Errors</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {invalidImportRows.map((item) => (
                                        <tr key={item.rowNumber}>
                                            <td>{item.rowNumber}</td>
                                            <td>{item.user.userId}</td>
                                            <td>{item.user.name}</td>
                                            <td>{item.user.email}</td>
                                            <td>
                                                {item.errors.join(", ")}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {invalidImportRows.length === 0 && (
                                <p>No invalid users found.</p>
                            )}
                        </div>

                        <div className="import-preview-footer">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowImportPreview(false);
                                    setImportPasswords({});
                                    setImportResult(null);
                                }}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={handleConfirmImport}
                                disabled={
                                    importConfirmLoading ||
                                    validImportRows.length === 0
                                }
                            >
                                {importConfirmLoading
                                    ? "Importing..."
                                    : `Confirm Import (${validImportRows.length})`}
                            </button>
                        </div>

                    </div>
                </div>
            )}

        </div>
    );
};

// ==========================================
// DEPARTMENT
// ==========================================
const getDepartment = (role) => {
    switch (role) {
        case "SUPER_ADMIN":
            return "Administration";

        case "DIRECTOR":
            return "Management";

        case "MANAGER":
        case "SALES_MANAGER":
        case "SALES_EXECUTIVE":
            return "Sales";

        case "PRODUCTION_MANAGER":
            return "Manufacturing";

        case "ACCOUNT_MANAGER":
        case "ACCOUNTANT":
            return "Finance";

        case "MARKETING_MANAGER":
            return "Marketing";

        case "STORE_MANAGER":
        case "STORE_OWNER":
        case "STORE_CASHIER":
        case "STORE_EMPLOYEE":
            return "Store";

        case "HR_ADMIN_EXECUTIVE":
            return "HR";

        case "DEALER":
            return "Dealer Management";

        case "PAINTER":
            return "Painter Management";

        default:
            return "-";
    }
};

export default UserManagement;