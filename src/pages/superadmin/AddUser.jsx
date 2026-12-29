import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  UserRound,
  MapPin,
  UsersRound,
  LockKeyhole,
  FileText,
  ArrowLeft,
  Save,
  Upload,
  Eye,
  EyeOff,
  CalendarDays,
  ChevronDown,
  UserPlus,
  ShieldCheck,
  Plus
} from "lucide-react";

import "../../css/superadmin/addUser.css";
import { API_BASE_URL as SERVER_URL } from "../../config/api";

const API_BASE_URL = `${SERVER_URL}/api`;

const AddUser = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  // ==========================================
  // ADD / EDIT MODE
  // ==========================================

  const isEditMode = Boolean(id);

  const [activeTab, setActiveTab] =
    useState("Personal Details");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [userIdLoading, setUserIdLoading] = useState(false);
  const [userIdError, setUserIdError] = useState("");
  const [reportingUsers, setReportingUsers] = useState([]);
  const [branchOptions, setBranchOptions] = useState([]);
  const [territoryOptions, setTerritoryOptions] = useState([]);
  const [showBranchCreator, setShowBranchCreator] = useState(false);
  const [showTerritoryCreator, setShowTerritoryCreator] = useState(false);
  const [newBranchName, setNewBranchName] = useState("");
  const [newBranchStoreName, setNewBranchStoreName] = useState("");
  const [newTerritoryName, setNewTerritoryName] = useState("");
  const [savingWorkOption, setSavingWorkOption] = useState("");
  const [workOptionError, setWorkOptionError] = useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [profilePreview, setProfilePreview] =
    useState("");

  const [passwordStatus, setPasswordStatus] = useState("new");

  const [dealerUsers, setDealerUsers] = useState([]);

  // ==========================================
  // FORM DATA
  // ==========================================

  const [formData, setFormData] = useState({
    name: "",
    userId: "",
    mobile: "",
    email: "",
    dateOfBirth: "",
    gender: "",

    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    country: "",
    pinCode: "",

    role: "",
    reportingTo: "",
    department: "",

    loginType: "",
    status: "ACTIVE",

    password: "",
    confirmPassword: "",

    permissions: [],

    notes: "",

    profilePicture: "",

    designation: "",
    branch: "",
    territory: "",
    assignedDealers: [],
    language: "English",

    notifications: {
      email: true,
      push: true,
      sms: true,
    },

    employeeWorkStatus: "WORKING",
    dealerApprovalStatus: "PENDING",
  });

  // ==========================================
  // USER SUMMARY
  // ==========================================

  const [userSummary, setUserSummary] = useState({
    createdAt: null,
    updatedAt: null,
  });

  // ==========================================
  // OPTIONS
  // ==========================================

  const permissionList = [
    "Dashboard Access",
    "User Management",
    "Product Management",
    "Price Management",
    "Order Management",
    "Store Management",
    "Lead Management",
    "QR Management",
    "Reports Access",
    "Analytics Access",
    "Inventory Management",
    "Finance Management",
    "Manufacturing",
    "HR Management",
    "System Settings",
    "Dispatch Management",
    "Commission Management",
    "Reward Management",
    "Scheme Management",
    "store:create",
    "store:update",
    "store:financial:view",
    "daily-report:create",
    "daily-report:approve",
    "incentive:update",
  ];

  const roleOptions = [
    "SUPER_ADMIN",
    "DIRECTOR",
    "STORE_OWNER",
    "SALES_MANAGER",
    "PRODUCTION_MANAGER",
    "ACCOUNT_MANAGER",
    "MARKETING_MANAGER",
    "STORE_MANAGER",
    "FRANCHISE_MANAGER",
    "HR_ADMIN_EXECUTIVE",
    "SALES_EXECUTIVE",
    "ACCOUNTANT",
    "STORE_CASHIER",
    "STORE_EMPLOYEE",
    "DEALER",
    "PAINTER",
  ]

  const departmentOptions = [
    "Administration",
    "Sales",
    "Dealer Management",
    "Finance",
    "Inventory",
    "Painter Management",
    "Support",
    "HR",
    "Manufacturing",
    "Dispatch Management",
  ];

  const countryOptions = [
    "India",
  ];

  const stateOptions = [
    "Maharashtra",
    "Gujarat",
    "Madhya Pradesh",
    "Karnataka",
    "Delhi",
    "Rajasthan",
    "Uttar Pradesh",
  ];

  const loginTypeOptions = [
    "Email",
    "Mobile",
    "Email & Mobile",
  ];

  const genderOptions = [
    "Male",
    "Female",
    "Other",
  ];

  // ==========================================
  // FETCH USER FOR EDIT
  // ==========================================

  const fetchNextUserId = async (signal) => {
    setUserIdLoading(true);
    setUserIdError("");
    setFormData((prev) => ({ ...prev, userId: "" }));
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE_URL}/users/next-user-id`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: "no-store",
        signal,
      });
      const data = await response.json();
      if (!response.ok || typeof data.userId !== "string" || !data.userId) {
        throw new Error(data.message || "Failed to generate user ID");
      }
      if (!signal?.aborted) {
        setFormData((prev) => ({ ...prev, userId: data.userId }));
      }
    } catch (error) {
      if (!signal?.aborted) {
        console.error("Generate user ID error:", error);
        setUserIdError(error.message || "Failed to generate user ID");
      }
    } finally {
      if (!signal?.aborted) {
        setUserIdLoading(false);
      }
    }
  };

  useEffect(() => {
    if (isEditMode) {
      fetchUser();
      return;
    }
    const controller = new AbortController();
    fetchNextUserId(controller.signal);
    return () => controller.abort();
  }, [id, isEditMode]);

  useEffect(() => {
    fetchWorkOptions();
  }, []);

  const fetchWorkOptions = async () => {
    try {
      const token = localStorage.getItem("token");
      const headers = token
        ? { Authorization: `Bearer ${token}` }
        : {};

      const [branchesResponse, territoriesResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/users/branches`, { headers }),
        fetch(`${API_BASE_URL}/sales-visits/territories`, { headers }),
      ]);

      const [branchesData, territoriesData] = await Promise.all([
        branchesResponse.json(),
        territoriesResponse.json(),
      ]);

      if (!branchesResponse.ok) {
        throw new Error(branchesData.message || "Failed to fetch branches");
      }

      if (!territoriesResponse.ok) {
        throw new Error(
          territoriesData.message || "Failed to fetch territories"
        );
      }

      setBranchOptions(branchesData.branches || []);
      setTerritoryOptions(
        (territoriesData.territories || []).filter(
          (territory) => territory.status !== "INACTIVE"
        )
      );
    } catch (error) {
      console.error("Fetch work options error:", error);
      setWorkOptionError(
        error.message || "Unable to load branch and territory options."
      );
    }
  };

  const fetchUser = async () => {
    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/users/${id}`,
        {
          method: "GET",
          headers: {
            ...(token
              ? {
                Authorization: `Bearer ${token}`,
              }
              : {}),
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to fetch user"
        );
      }

      const user = data.user;

      if (!user) {
        throw new Error("User data not found");
      }

      setPasswordStatus(
        typeof user.hasPassword === "boolean"
          ? user.hasPassword
            ? "set"
            : "not-set"
          : "unavailable"
      );

      // ==========================================
      // FORMAT DATE FOR INPUT
      // ==========================================

      let formattedDateOfBirth = "";

      if (user.dateOfBirth) {
        const date = new Date(user.dateOfBirth);

        if (!Number.isNaN(date.getTime())) {
          formattedDateOfBirth = date
            .toISOString()
            .split("T")[0];
        }
      }

      // ==========================================
      // SET FORM DATA
      // ==========================================

      setFormData({
        name: user.name || "",
        userId: user.userId || "",
        mobile: user.mobile || "",
        email: user.email || "",

        dateOfBirth: formattedDateOfBirth,
        gender: user.gender || "",

        addressLine1: user.addressLine1 || "",
        addressLine2: user.addressLine2 || "",

        city: user.city || "",
        state: user.state || "",
        country: user.country || "",
        pinCode: user.pinCode || "",

        role: user.role || "",
        reportingTo: user.reportingTo || "",
        department: user.department || "",

        loginType: user.loginType || "",
        status: user.status || "ACTIVE",

        // Password intentionally empty in edit mode
        password: "",
        confirmPassword: "",

        permissions: Array.isArray(user.permissions)
          ? user.permissions
          : [],

        notes: user.notes || "",

        profilePicture:
          user.profilePicture || "",

        designation: user.designation || "",
        branch: user.branch || "",
        territory: user.territory || "",

        assignedDealers: Array.isArray(user.assignedDealers)
          ? user.assignedDealers.map((dealer) =>
            typeof dealer === "object" ? dealer._id : dealer
          )
          : [],

        language: user.language || "English",

        notifications: {
          email: user.notifications?.email ?? true,
          push: user.notifications?.push ?? true,
          sms: user.notifications?.sms ?? true,
        },

        employeeWorkStatus: user.employeeWorkStatus || "WORKING",
        dealerApprovalStatus: user.dealerApprovalStatus || "PENDING",
      });

      // Existing profile picture
      if (user.profilePicture) {
        setProfilePreview(
          user.profilePicture.startsWith("http")
            ? user.profilePicture
            : `${SERVER_URL}${user.profilePicture}`
        );
      }

      // Summary
      setUserSummary({
        createdAt: user.createdAt || null,
        updatedAt: user.updatedAt || null,
      });
    } catch (error) {
      console.error(
        "Fetch user error:",
        error
      );

      alert(
        error.message ||
        "Failed to load user details."
      );

      navigate("/users");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // HANDLE INPUT
  // ==========================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleCreateBranch = async () => {
    const branchName = newBranchName.trim();
    const storeName = newBranchStoreName.trim();

    if (!branchName) {
      setWorkOptionError("Please enter a branch name.");
      return;
    }

    const existingBranch = branchOptions.find(
      (branch) => branch.branchName.toLowerCase() === branchName.toLowerCase()
    );

    if (existingBranch) {
      setFormData((prev) => ({ ...prev, branch: existingBranch.branchName }));
      setNewBranchName("");
      setNewBranchStoreName("");
      setShowBranchCreator(false);
      setWorkOptionError("");
      return;
    }

    try {
      setSavingWorkOption("branch");
      setWorkOptionError("");
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE_URL}/users/branches`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ branchName, storeName }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to create branch");
      }

      setBranchOptions((prev) =>
        [...prev, data.branch].sort((a, b) =>
          a.branchName.localeCompare(b.branchName)
        )
      );
      setFormData((prev) => ({ ...prev, branch: data.branch.branchName }));
      setNewBranchName("");
      setNewBranchStoreName("");
      setShowBranchCreator(false);
    } catch (error) {
      console.error("Create branch error:", error);
      setWorkOptionError(error.message || "Unable to create branch.");
    } finally {
      setSavingWorkOption("");
    }
  };

  const handleCreateTerritory = async () => {
    const territoryName = newTerritoryName.trim();

    if (!territoryName) {
      setWorkOptionError("Please enter a territory name.");
      return;
    }

    const existingTerritory = territoryOptions.find(
      (territory) =>
        territory.territoryName.toLowerCase() === territoryName.toLowerCase()
    );

    if (existingTerritory) {
      setFormData((prev) => ({
        ...prev,
        territory: existingTerritory.territoryName,
      }));
      setNewTerritoryName("");
      setShowTerritoryCreator(false);
      setWorkOptionError("");
      return;
    }

    try {
      setSavingWorkOption("territory");
      setWorkOptionError("");
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE_URL}/sales-visits/territories`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          territoryName,
          area: "",
          assignedTo: "",
          status: "ACTIVE",
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to create territory");
      }

      setTerritoryOptions((prev) => [data.territory, ...prev]);
      setFormData((prev) => ({
        ...prev,
        territory: data.territory.territoryName,
      }));
      setNewTerritoryName("");
      setShowTerritoryCreator(false);
    } catch (error) {
      console.error("Create territory error:", error);
      setWorkOptionError(error.message || "Unable to create territory.");
    } finally {
      setSavingWorkOption("");
    }
  };

  // ==========================================
  // PROFILE PHOTO
  // ==========================================

  const handleProfilePhoto = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const previewUrl = URL.createObjectURL(file);

    setProfilePreview(previewUrl);

    setFormData((prev) => ({
      ...prev,
      profilePicture: file,
    }));
  };

  // ==========================================
  // PERMISSIONS
  // ==========================================

  const togglePermission = (permission) => {
    setFormData((prev) => {
      const alreadySelected =
        prev.permissions.includes(permission);

      return {
        ...prev,

        permissions: alreadySelected
          ? prev.permissions.filter(
            (item) => item !== permission
          )
          : [
            ...prev.permissions,
            permission,
          ],
      };
    });
  };

  const selectAllPermissions = () => {
    setFormData((prev) => ({
      ...prev,
      permissions: [...permissionList],
    }));
  };

  const clearAllPermissions = () => {
    setFormData((prev) => ({
      ...prev,
      permissions: [],
    }));
  };


  const fetchReportingUsers = async () => {
    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/users`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load reporting users");
      }

      const seniorRoles = [
        "SUPER_ADMIN",
        "DIRECTOR",
        "STORE_OWNER",
        "SALES_MANAGER",
        "PRODUCTION_MANAGER",
        "ACCOUNT_MANAGER",
        "MARKETING_MANAGER",
        "STORE_MANAGER",
        "FRANCHISE_MANAGER",
        "HR_ADMIN_EXECUTIVE",
        "MANAGER",
      ];

      setReportingUsers(
        (data.users || []).filter(
          (user) =>
            seniorRoles.includes(user.role) &&
            user.status === "ACTIVE" &&
            user._id !== id
        )
      );
    } catch (error) {
      console.error("Reporting users fetch error:", error);
    }
  };
  const fetchDealerUsers = async () => {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/users`
      );

      const users = response.data.users || response.data;

      setDealerUsers(
        users.filter(
          (user) =>
            user.role === "DEALER" &&
            user.status === "ACTIVE"
        )
      );
    } catch (error) {
      console.error("Error fetching dealers:", error);
    }
  };

  useEffect(() => {
    fetchReportingUsers();
    fetchDealerUsers();
  }, [id]);
  // ==========================================
  // SAVE / UPDATE USER
  // ==========================================

  const handleSaveUser = async (e) => {
    e.preventDefault();

    // ==========================================
    // PASSWORD VALIDATION
    // ==========================================

    if (
      formData.password ||
      formData.confirmPassword
    ) {
      if (
        formData.password !==
        formData.confirmPassword
      ) {
        alert(
          "Password and Confirm Password do not match."
        );
        return;
      }
    }

    // ==========================================
    // REQUIRED FIELDS
    // ==========================================

    if (!isEditMode && !formData.userId) {
      alert(userIdError || "Please wait for the User ID to be generated.");
      return;
    }

    if (
      !formData.name ||
      !formData.userId ||
      !formData.mobile ||
      !formData.role
    ) {
      alert(
        "Please fill all required fields."
      );
      return;
    }

    // Password required only while adding
    if (
      !isEditMode &&
      !formData.password
    ) {
      alert("Password is required.");
      return;
    }

    try {
      setSaving(true);

      const token =
        localStorage.getItem("token");

      // ==========================================
      // FORM DATA
      // ==========================================

      const data = new FormData();

      data.append(
        "name",
        formData.name || ""
      );

      data.append("userId", formData.userId);

      data.append(
        "mobile",
        formData.mobile || ""
      );

      data.append(
        "email",
        formData.email || ""
      );

      data.append(
        "dateOfBirth",
        formData.dateOfBirth || ""
      );

      data.append(
        "gender",
        formData.gender || ""
      );

      data.append(
        "addressLine1",
        formData.addressLine1 || ""
      );

      data.append(
        "addressLine2",
        formData.addressLine2 || ""
      );

      data.append(
        "city",
        formData.city || ""
      );

      data.append(
        "state",
        formData.state || ""
      );

      data.append(
        "country",
        formData.country || ""
      );

      data.append(
        "pinCode",
        formData.pinCode || ""
      );

      data.append(
        "role",
        formData.role || ""
      );

      data.append(
        "reportingTo",
        formData.reportingTo || ""
      );

      data.append(
        "department",
        formData.department || ""
      );

      // ROLE & REPORTING DETAILS
      data.append("designation", formData.designation || "");
      data.append("branch", formData.branch || "");
      data.append("territory", formData.territory || "");

      // ASSIGNED DEALERS
      data.append(
        "assignedDealers",
        JSON.stringify(formData.assignedDealers || [])
      );

      // OTHER DETAILS
      data.append("language", formData.language || "English");

      data.append(
        "notifications",
        JSON.stringify(formData.notifications)
      );

      data.append(
        "employeeWorkStatus",
        formData.employeeWorkStatus || "WORKING"
      );

      data.append(
        "dealerApprovalStatus",
        formData.dealerApprovalStatus || "PENDING"
      );

      data.append(
        "loginType",
        formData.loginType || ""
      );

      data.append(
        "status",
        formData.status || ""
      );

      data.append(
        "notes",
        formData.notes || ""
      );

      // ==========================================
      // PERMISSIONS
      // ==========================================

      data.append(
        "permissions",
        JSON.stringify(
          Array.isArray(formData.permissions)
            ? formData.permissions
            : []
        )
      );

      // ==========================================
      // KYC
      // ==========================================

      if (formData.kyc) {
        data.append(
          "kyc",
          JSON.stringify(formData.kyc)
        );
      }

      if (formData.kycStatus) {
        data.append(
          "kycStatus",
          formData.kycStatus
        );
      }

      if (formData.kycRemarks) {
        data.append(
          "kycRemarks",
          formData.kycRemarks
        );
      }

      // ==========================================
      // PASSWORD
      // ==========================================

      // Password only sent when:
      // 1. Creating a user
      // 2. User entered a new password while editing

      if (
        !isEditMode ||
        formData.password
      ) {
        data.append(
          "password",
          formData.password || ""
        );
      }

      // ==========================================
      // PROFILE PICTURE
      // ==========================================

      if (
        formData.profilePicture instanceof File
      ) {
        data.append("profilePicture", formData.profilePicture);
      }

      // ==========================================
      // ADD / EDIT URL
      // ==========================================

      const url = isEditMode
        ? `${API_BASE_URL}/users/${id}`
        : `${API_BASE_URL}/users`;

      const method = isEditMode
        ? "PUT"
        : "POST";

      // ==========================================
      // API REQUEST
      // ==========================================

      const response = await fetch(url, {
        method,

        headers: {
          ...(token
            ? {
              Authorization: `Bearer ${token}`,
            }
            : {}),
        },

        body: data,
      });

      const responseText =
        await response.text();

      let result;

      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(
          "Server returned an invalid response."
        );
      }

      if (!response.ok) {
        if (!isEditMode && result.code === "USER_ID_EXISTS") {
          await fetchNextUserId();
          alert("This User ID was just used. A new ID has been requested; please check it and save again.");
          return;
        }
        throw new Error(
          result.message ||
          (isEditMode
            ? "Failed to update user"
            : "Failed to create user")
        );
      }

      // ==========================================
      // SUCCESS
      // ==========================================

      alert(
        isEditMode
          ? "User updated successfully."
          : `User created successfully. User ID: ${result.user.userId}`
      );

      navigate("/users");
    } catch (error) {
      console.error(
        isEditMode
          ? "Update user error:"
          : "Create user error:",
        error
      );

      alert(
        error.message ||
        (isEditMode
          ? "Failed to update user."
          : "Failed to create user.")
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // EMPTY TAB
  // ==========================================

  const renderEmptyTab = () => {
    if (activeTab === "Work Details") {
      return (
        <form
          id="add-user-form"
          onSubmit={handleSaveUser}
          className="add-user-form"
        >
          <div className="add-user-grid">
            <section className="add-user-card">
              <div className="add-user-card-header">
                <div className="add-user-card-icon">
                  <UsersRound size={22} />
                </div>
                <h2>Work Details</h2>
              </div>

              <div className="add-user-fields">
                {/* USER ROLE */}
                <div className="add-user-field full">
                  <label>
                    User Role <span>*</span>
                  </label>

                  <div className="select-wrapper">
                    <select
                      name="role"
                      value={formData.role}
                      onChange={handleChange}
                    >
                      <option value="">Select role</option>
                      {roleOptions.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={18} />
                  </div>
                </div>

                {/* REPORTING TO */}
                <div className="add-user-field full">
                  <label>Reporting To</label>

                  <div className="select-wrapper">
                    <select
                      name="reportingTo"
                      value={formData.reportingTo}
                      onChange={handleChange}
                    >
                      <option value="">Select reporting manager</option>

                      {reportingUsers.map((user) => (
                        <option key={user._id} value={user._id}>
                          {user.name} ({user.role.replaceAll("_", " ")})
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={18} />
                  </div>
                </div>

                {/* DEPARTMENT */}
                <div className="add-user-field full">
                  <label>Department</label>

                  <div className="select-wrapper">
                    <select
                      name="department"
                      value={formData.department}
                      onChange={handleChange}
                    >
                      <option value="">Select department</option>

                      {departmentOptions.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={18} />
                  </div>
                </div>

                {/* DESIGNATION */}
                <div className="add-user-field">
                  <label>Designation</label>
                  <input
                    type="text"
                    name="designation"
                    placeholder="Enter designation"
                    value={formData.designation}
                    onChange={handleChange}
                  />
                </div>

                {/* BRANCH */}
                <div className="add-user-field">
                  <label>Branch</label>
                  <div className="select-wrapper">
                    <select
                      name="branch"
                      value={formData.branch}
                      onChange={handleChange}
                    >
                      <option value="">Select branch</option>
                      {formData.branch && !branchOptions.some(
                        (branch) => branch.branchName === formData.branch
                      ) && (
                        <option value={formData.branch}>
                          {formData.branch}
                        </option>
                      )}
                      {branchOptions.map((branch) => (
                        <option key={branch._id} value={branch.branchName}>
                          {branch.branchName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={18} />
                  </div>
                  <button
                    className="add-user-option-toggle"
                    type="button"
                    aria-expanded={showBranchCreator}
                    onClick={() => {
                      setShowBranchCreator((show) => !show);
                      setWorkOptionError("");
                    }}
                  >
                    <Plus size={14} />
                    {showBranchCreator ? "Cancel" : "Add new branch"}
                  </button>
                  {showBranchCreator && (
                    <div className="add-user-option-create">
                      <input
                        type="text"
                        aria-label="New branch name"
                        placeholder="Enter new branch"
                        value={newBranchName}
                        onChange={(e) => setNewBranchName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleCreateBranch();
                          }
                        }}
                      />
                      <input
                        type="text"
                        aria-label="Company or store name"
                        placeholder="Company / store name (optional)"
                        value={newBranchStoreName}
                        onChange={(e) => setNewBranchStoreName(e.target.value)}
                      />
                      <button
                        type="button"
                        disabled={Boolean(savingWorkOption)}
                        onClick={handleCreateBranch}
                      >
                        {savingWorkOption === "branch" ? "Saving..." : "Create"}
                      </button>
                    </div>
                  )}
                </div>

                {/* TERRITORY */}
                <div className="add-user-field full">
                  <label>Territory</label>
                  <div className="select-wrapper">
                    <select
                      name="territory"
                      value={formData.territory}
                      onChange={handleChange}
                    >
                      <option value="">Select territory</option>
                      {formData.territory && !territoryOptions.some(
                        (territory) =>
                          territory.territoryName === formData.territory
                      ) && (
                        <option value={formData.territory}>
                          {formData.territory}
                        </option>
                      )}
                      {territoryOptions.map((territory) => (
                        <option key={territory._id} value={territory.territoryName}>
                          {territory.territoryName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={18} />
                  </div>
                  <button
                    className="add-user-option-toggle"
                    type="button"
                    aria-expanded={showTerritoryCreator}
                    onClick={() => {
                      setShowTerritoryCreator((show) => !show);
                      setWorkOptionError("");
                    }}
                  >
                    <Plus size={14} />
                    {showTerritoryCreator ? "Cancel" : "Add new territory"}
                  </button>
                  {showTerritoryCreator && (
                    <div className="add-user-option-create">
                      <input
                        type="text"
                        aria-label="New territory name"
                        placeholder="Enter new territory"
                        value={newTerritoryName}
                        onChange={(e) => setNewTerritoryName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleCreateTerritory();
                          }
                        }}
                      />
                      <button
                        type="button"
                        disabled={Boolean(savingWorkOption)}
                        onClick={handleCreateTerritory}
                      >
                        {savingWorkOption === "territory"
                          ? "Saving..."
                          : "Create"}
                      </button>
                    </div>
                  )}
                  {workOptionError && (
                    <p className="add-user-option-error" role="alert">
                      {workOptionError}
                    </p>
                  )}
                </div>

                {/* ASSIGNED DEALERS */}
                {formData.role === "SALES_EXECUTIVE" && (
                  <div className="add-user-field full">
                    <label>Assigned Dealers</label>

                    <div className="assigned-dealers-list">
                      {dealerUsers.length > 0 ? (
                        dealerUsers.map((dealer) => (
                          <label
                            key={dealer._id}
                            className="assigned-dealer-option"
                          >
                            <input
                              type="checkbox"
                              checked={formData.assignedDealers.includes(dealer._id)}
                              onChange={(e) => {
                                const updatedDealers = e.target.checked
                                  ? [...formData.assignedDealers, dealer._id]
                                  : formData.assignedDealers.filter(
                                    (id) => id !== dealer._id
                                  );

                                setFormData((prev) => ({
                                  ...prev,
                                  assignedDealers: updatedDealers,
                                }));
                              }}
                            />

                            <span>{dealer.name}</span>
                          </label>
                        ))
                      ) : (
                        <p>No active dealers found.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* EMPLOYEE WORK STATUS */}
              <div className="add-user-field">
                <label>Employee Work Status</label>

                <div className="select-wrapper">
                  <select
                    name="employeeWorkStatus"
                    value={formData.employeeWorkStatus}
                    onChange={handleChange}
                  >
                    <option value="WORKING">Working</option>
                    <option value="ON_LEAVE">On Leave</option>
                    <option value="EXITED">Exited</option>
                  </select>

                  <ChevronDown size={18} />
                </div>
              </div>
            </section>
          </div>
        </form>
      );
    }

    if (activeTab === "Other Details") {
      return (
        <form
          id="add-user-form"
          onSubmit={handleSaveUser}
          className="add-user-form"
        >
          <div className="add-user-grid">
            <section className="add-user-card">
              <div className="add-user-card-header">
                <div className="add-user-card-icon">
                  <FileText size={22} />
                </div>
                <h2>Other Details</h2>
              </div>

              <div className="add-user-fields">
                {/* LANGUAGE */}
                

                {/* NOTIFICATION SETTINGS */}
                <div className="add-user-field full">
                  <label>Notification Settings</label>

                  <div className="notification-settings">
                    <label className="notification-option">
                      <input
                        type="checkbox"
                        checked={formData.notifications.email}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            notifications: {
                              ...prev.notifications,
                              email: e.target.checked,
                            },
                          }))
                        }
                      />
                      <span>Email Notifications</span>
                    </label>

                    <label className="notification-option">
                      <input
                        type="checkbox"
                        checked={formData.notifications.push}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            notifications: {
                              ...prev.notifications,
                              push: e.target.checked,
                            },
                          }))
                        }
                      />
                      <span>Push Notifications</span>
                    </label>

                    <label className="notification-option">
                      <input
                        type="checkbox"
                        checked={formData.notifications.sms}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            notifications: {
                              ...prev.notifications,
                              sms: e.target.checked,
                            },
                          }))
                        }
                      />
                      <span>SMS Notifications</span>
                    </label>
                  </div>
                </div>

                {/* DEALER APPROVAL STATUS */}
                {formData.role === "DEALER" && (
                  <div className="add-user-field">
                    <label>Dealer Approval Status</label>

                    <div className="select-wrapper">
                      <select
                        name="dealerApprovalStatus"
                        value={formData.dealerApprovalStatus}
                        onChange={handleChange}
                      >
                        <option value="PENDING">Pending</option>
                        <option value="APPROVED">Approved</option>
                        <option value="REJECTED">Rejected</option>
                        <option value="ON_HOLD">On Hold</option>
                      </select>

                      <ChevronDown size={18} />
                    </div>
                  </div>
                )}

              </div>
            </section>
            {/* ACCOUNT DETAILS */}
            <section className="add-user-card">
              <div className="add-user-card-header">
                <div className="add-user-card-icon">
                  <UserRound size={22} />
                </div>

                <h2>Account Details</h2>
              </div>

              <div className="add-user-fields">
                {/* LOGIN TYPE */}
                <div className="add-user-field">
                  <label>Login Type</label>

                  <div className="select-wrapper">
                    <select
                      name="loginType"
                      value={formData.loginType}
                      onChange={handleChange}
                    >
                      <option value="">Select login type</option>

                      {loginTypeOptions.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>

                    <ChevronDown size={18} />
                  </div>
                </div>

                {/* STATUS */}
                <div className="add-user-field">
                  <label>Status</label>

                  <div className="status-switch-row">
                    <button
                      type="button"
                      className={
                        formData.status === "ACTIVE"
                          ? "status-switch active"
                          : "status-switch"
                      }
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          status:
                            prev.status === "ACTIVE"
                              ? "INACTIVE"
                              : "ACTIVE",
                        }))
                      }
                    >
                      <span />
                    </button>

                    <span>
                      {formData.status === "ACTIVE" ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>

                {/* PASSWORD */}
                <div className="add-user-field">
                  <label>
                    Password {!isEditMode && <span>*</span>}
                  </label>

                  <div className="password-input">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      placeholder={
                        isEditMode
                          ? "Leave blank to keep current password"
                          : "Enter password"
                      }
                      value={formData.password}
                      onChange={handleChange}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {/* CONFIRM PASSWORD */}
                <div className="add-user-field">
                  <label>
                    Confirm Password {!isEditMode && <span>*</span>}
                  </label>

                  <div className="password-input">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      placeholder={
                        isEditMode
                          ? "Leave blank to keep current password"
                          : "Confirm password"
                      }
                      value={formData.confirmPassword}
                      onChange={handleChange}
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword((prev) => !prev)
                      }
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* USER DETAILS SUMMARY */}
            <section className="add-user-card summary-card">
              <div className="add-user-card-header">
                <div className="add-user-card-icon">
                  <UserRound size={22} />
                </div>

                <h2>User Details Summary</h2>
              </div>

              <div className="summary-list">
                <div>
                  <strong>Created On</strong>
                  <span>{formatDate(userSummary.createdAt)}</span>
                </div>

                <div>
                  <strong>Created By</strong>
                  <span>-</span>
                </div>

                <div>
                  <strong>Last Updated On</strong>
                  <span>{formatDate(userSummary.updatedAt)}</span>
                </div>

                <div>
                  <strong>Last Updated By</strong>
                  <span>-</span>
                </div>
              </div>
            </section>
          </div>
        </form>
      );
    }

    if (activeTab === "Permissions") {
      return (
        <form
          id="add-user-form"
          onSubmit={handleSaveUser}
          className="add-user-form"
        >
          <div className="add-user-grid">
            <section className="add-user-card">
              <div className="add-user-card-header">
                <div className="add-user-card-icon">
                  <ShieldCheck size={22} />
                </div>
                <h2>Permissions</h2>
              </div>

              <div className="add-user-fields">
                <div className="add-user-field full">
                  <div className="permissions-grid">
                    {permissionList.map((permission) => (
                      <label
                        key={permission}
                        className="permission-item"
                      >
                        <input
                          type="checkbox"
                          checked={formData.permissions.includes(permission)}
                          onChange={() => togglePermission(permission)}
                        />

                        <span className="custom-checkbox">✓</span>
                        <span>{permission}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>
        </form>
      );
    }

    return (
      <div className="add-user-empty-state">
        <FileText size={48} />
        <h3>No data found</h3>
        <p>This section is currently not available.</p>
      </div>
    );
  };

  // ==========================================
  // DATE FORMAT
  // ==========================================

  const formatDate = (dateValue) => {
    if (!dateValue) {
      return "-";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "-";
    }

    return date.toLocaleDateString(
      "en-IN",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }
    );
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (isEditMode && loading) {
    return (
      <div className="add-user-page">
        <div className="add-user-empty-state">
          <h3>Loading user details...</h3>

          <p>
            Please wait while the user data is
            being loaded.
          </p>
        </div>
      </div>
    );
  }

  // ==========================================
  // PAGE
  // ==========================================

  return (
    <div className="add-user-page">

      {/* ========================================
          HEADER
      ======================================== */}

      <div className="add-user-header">

        <div className="add-user-title-area">

          <div className="add-user-title-icon">
            {isEditMode ? (
              <UserRound size={30} />
            ) : (
              <UserPlus size={30} />
            )}
          </div>

          <div>

            <h1>
              {isEditMode
                ? "Edit User"
                : "Add User"}
            </h1>

            <div className="add-user-breadcrumb">

              <span>
                Dashboard
              </span>

              <span>›</span>

              <span>
                User Management
              </span>

              <span>›</span>

              <span>
                {isEditMode
                  ? "Edit User"
                  : "Add User"}
              </span>

            </div>

          </div>

        </div>

        <div className="add-user-header-actions">

          <button
            type="button"
            className="add-user-back-btn"
            onClick={() =>
              navigate("/users")
            }
          >
            <ArrowLeft size={18} />

            Back
          </button>

          <button
            type="submit"
            form="add-user-form"
            className="add-user-save-btn"
            disabled={saving}
          >
            <Save size={18} />

            {saving
              ? "Saving..."
              : isEditMode
                ? "Update User"
                : "Save User"}
          </button>

        </div>

      </div>

      {/* ========================================
          TABS
      ======================================== */}

      <div className="add-user-tabs">

        {[
          "Personal Details",
          "Work Details",
          "Permissions",
          "Other Details",
        ].map((tab) => (

          <button
            key={tab}
            type="button"
            className={
              activeTab === tab
                ? "add-user-tab active"
                : "add-user-tab"
            }
            onClick={() =>
              setActiveTab(tab)
            }
          >
            {tab}
          </button>

        ))}

      </div>

      {/* ========================================
          EMPTY TABS
      ======================================== */}

      {activeTab !== "Personal Details" ? (

        renderEmptyTab()

      ) : (

        <form
          id="add-user-form"
          onSubmit={handleSaveUser}
          className="add-user-form"
        >

          {/* ======================================
              PERSONAL + ADDRESS
          ====================================== */}

          <div className="add-user-grid">

            {/* PERSONAL INFORMATION */}

            <section className="add-user-card">

              <div className="add-user-card-header">

                <div className="add-user-card-icon">
                  <UserRound size={22} />
                </div>

                <h2>
                  Personal Information
                </h2>

              </div>

              <div className="add-user-fields">

                {/* FULL NAME */}

                <div className="add-user-field full">
                  <label>
                    Full Name{" "}
                    <span>*</span>
                  </label>

                  <input
                    type="text"
                    name="name"
                    placeholder="Enter full name"
                    value={formData.name}
                    onChange={(e) => {
                      const value = e.target.value;

                      // Only alphabets and spaces allowed
                      if (/^[A-Za-z\s]*$/.test(value)) {
                        handleChange(e);
                      }
                    }}
                  />
                </div>

                {/* USER ID */}

                <div className="add-user-field full">

                  <label>
                    User ID{" "}
                    {isEditMode && <span>*</span>}
                  </label>

                  <input
                    type="text"
                    name="userId"
                    placeholder={isEditMode ? "Enter user ID" : (userIdLoading ? "Generating User ID..." : "")}
                    value={formData.userId}
                    onChange={handleChange}
                    readOnly={!isEditMode}
                  />
                  {!isEditMode && userIdError && (
                    <div className="add-user-option-error" role="alert">
                      {userIdError}{" "}
                      <button type="button" onClick={() => fetchNextUserId()}>
                        Retry
                      </button>
                    </div>
                  )}

                </div>

                {/* MOBILE */}

                <div className="add-user-field full">

                  <label>
                    Mobile Number{" "}
                    <span>*</span>
                  </label>

                  <div className="mobile-input">
                    <button
                      type="button"
                      className="country-code"
                    >
                      +91
                    </button>

                    <input
                      type="tel"
                      name="mobile"
                      placeholder="Enter mobile number"
                      value={formData.mobile}
                      onChange={(e) => {
                        const value = e.target.value;

                        // Only numbers allowed, maximum 10 digits
                        if (/^\d{0,10}$/.test(value)) {
                          handleChange(e);
                        }
                      }}
                    />
                  </div>

                </div>

                {/* EMAIL */}

                <div className="add-user-field full">
                  <label>
                    Email ID
                  </label>

                  <input
                    type="email"
                    name="email"
                    placeholder="Enter email ID"
                    value={formData.email}
                    onChange={(e) => {
                      const value = e.target.value;

                      // Valid email characters only
                      if (/^[A-Za-z0-9._%+-@]*$/.test(value)) {
                        handleChange(e);
                      }
                    }}
                  />
                </div>

                {/* DOB */}

                <div className="add-user-field">

                  <label>
                    Date of Birth
                  </label>

                  <div className="input-icon-right">

                    <input
                      type="date"
                      name="dateOfBirth"
                      value={
                        formData.dateOfBirth
                      }
                      onChange={handleChange}
                    />
                  </div>

                </div>

                {/* GENDER */}

                <div className="add-user-field">

                  <label>
                    Gender
                  </label>

                  <div className="select-wrapper">

                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                    >

                      <option value="">
                        Select gender
                      </option>

                      {genderOptions.map(
                        (item) => (
                          <option
                            key={item}
                            value={item}
                          >
                            {item}
                          </option>
                        )
                      )}

                    </select>

                    <ChevronDown
                      size={18}
                    />

                  </div>

                </div>

                {/* PASSWORD STATUS */}
                <div className="add-user-field full">
                  <label htmlFor="password-status">Password Status</label>
                  <input
                    id="password-status"
                    type="text"
                    readOnly
                    value={
                      passwordStatus === "set"
                        ? "Set (hidden for security)"
                        : passwordStatus === "not-set"
                          ? "Not set"
                          : passwordStatus === "unavailable"
                            ? "Not available"
                            : "Set a password in Other Details"
                    }
                  />
                  <p className="password-status-hint">
                    Existing passwords cannot be viewed. Set a new password in Other Details.
                  </p>
                </div>

                {/* PROFILE PHOTO */}

                <div className="add-user-field full">

                  <label>
                    Profile Photo
                  </label>

                  <div className="profile-upload-area">

                    <div className="profile-preview">

                      {profilePreview ? (

                        <img
                          src={profilePreview}
                          alt="Profile preview"
                        />

                      ) : (

                        <UserRound
                          size={42}
                        />

                      )}

                    </div>

                    <label className="upload-photo-btn">

                      <Upload size={17} />

                      Upload Photo

                      <input
                        type="file"
                        accept="image/*"
                        onChange={
                          handleProfilePhoto
                        }
                        hidden
                      />

                    </label>

                  </div>

                </div>

              </div>

            </section>

            {/* ADDRESS DETAILS */}

            <section className="add-user-card">

              <div className="add-user-card-header">

                <div className="add-user-card-icon">
                  <MapPin size={22} />
                </div>

                <h2>
                  Address Details
                </h2>

              </div>

              <div className="add-user-fields">

                {/* ADDRESS LINE 1 */}

                <div className="add-user-field full">

                  <label>
                    Address Line 1
                  </label>

                  <input
                    type="text"
                    name="addressLine1"
                    placeholder="Enter address line 1"
                    value={
                      formData.addressLine1
                    }
                    onChange={handleChange}
                  />

                </div>

                {/* ADDRESS LINE 2 */}

                <div className="add-user-field full">

                  <label>
                    Address Line 2
                  </label>

                  <input
                    type="text"
                    name="addressLine2"
                    placeholder="Enter address line 2"
                    value={
                      formData.addressLine2
                    }
                    onChange={handleChange}
                  />

                </div>

                {/* CITY */}

                <div className="add-user-field">

                  <label>
                    City
                  </label>

                  <input
                    type="text"
                    name="city"
                    placeholder="Enter city"
                    value={formData.city}
                    onChange={handleChange}
                  />

                </div>

                {/* STATE */}

                <div className="add-user-field">

                  <label>
                    State
                  </label>

                  <div className="select-wrapper">

                    <select
                      name="state"
                      value={formData.state}
                      onChange={handleChange}
                    >

                      <option value="">
                        Select state
                      </option>

                      {stateOptions.map(
                        (item) => (
                          <option
                            key={item}
                            value={item}
                          >
                            {item}
                          </option>
                        )
                      )}

                    </select>

                    <ChevronDown
                      size={18}
                    />

                  </div>

                </div>

                {/* COUNTRY */}

                <div className="add-user-field">

                  <label>
                    Country
                  </label>

                  <div className="select-wrapper">

                    <select
                      name="country"
                      value={
                        formData.country
                      }
                      onChange={handleChange}
                    >

                      <option value="">
                        Select country
                      </option>

                      {countryOptions.map(
                        (item) => (
                          <option
                            key={item}
                            value={item}
                          >
                            {item}
                          </option>
                        )
                      )}

                    </select>

                    <ChevronDown
                      size={18}
                    />

                  </div>

                </div>

                {/* PINCODE */}

                <div className="add-user-field">
                  <label>
                    Pincode
                  </label>

                  <input
                    type="text"
                    name="pinCode"
                    placeholder="Enter pincode"
                    value={formData.pinCode}
                    onChange={(e) => {
                      const value = e.target.value;

                      // Only numbers allowed, maximum 6 digits
                      if (/^\d{0,6}$/.test(value)) {
                        handleChange(e);
                      }
                    }}
                  />
                </div>

              </div>

            </section>

          </div>

          <div className="add-user-bottom-grid">

            {/* NOTES */}

            <section className="add-user-card notes-card">

              <div className="add-user-card-header">

                <div className="add-user-card-icon">
                  <FileText size={22} />
                </div>

                <h2>
                  Notes / Remarks
                </h2>

              </div>

              <div className="notes-wrapper">

                <textarea
                  name="notes"
                  maxLength={500}
                  placeholder="Enter notes or remarks..."
                  value={formData.notes}
                  onChange={handleChange}
                />

                <span>
                  {formData.notes.length} / 500
                </span>

              </div>

            </section>
          </div>

        </form>

      )}

    </div>
  );
};

export default AddUser;