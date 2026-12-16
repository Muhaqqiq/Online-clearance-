import {
  onAuthStateChanged,
  signOut,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  query,
  where,
  limit,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

import {
  auth,
  db
} from "./firebase-config.js";


/*
  COLLECTION NAMES

  clearances:
  General clearance campaigns created by the Super Admin.

  clearanceDocuments:
  General document requirements created by the Super Admin.

  studentClearances:
  Student-specific clearance task records.

  A student action is saved here so that the status
  remains available after refresh or a new login.
*/

const INSTITUTIONS_COLLECTION = "institutions";
const USERS_COLLECTION = "users";
const STUDENTS_COLLECTION = "students";
const STUDENT_VERIFICATION_COLLECTION = "studentVerifications";
const DOCUMENTS_COLLECTION = "clearanceDocuments";
const CLEARANCE_COLLECTION = "clearances";
const STUDENT_CLEARANCE_COLLECTION = "studentClearances";
const NOTIFICATIONS_COLLECTION = "notifications";
const ACTIVITY_COLLECTION = "activityLogs";


/*
  GLOBAL STATE
*/

let currentUser = null;
let currentInstitution = null;

let studentProfile = null;
let masterStudent = null;
let verificationStudent = null;

let clearanceRecords = [];
let studentDocuments = [];
let studentClearanceTasks = [];
let notifications = [];
let activities = [];

let elements = {};

let dashboardInitialized = false;


/*
  FIND FIRST AVAILABLE ELEMENT
*/

function queryFirst(...selectors) {
  for (const selector of selectors) {
    const element = document.querySelector(selector);

    if (element) {
      return element;
    }
  }

  return null;
}


/*
  CACHE HTML ELEMENTS

  These IDs/classes are matched to the new
  student-dashboard.html.
*/

function cacheElements() {
  elements = {
    dashboard: queryFirst(
      ".student-dashboard",
      "#studentDashboard"
    ),

    sidebar: queryFirst(
      ".student-sidebar",
      "#studentSidebar"
    ),

    sidebarOverlay: queryFirst(
      ".sidebar-overlay",
      "#sidebarOverlay"
    ),

    mobileMenuButton: queryFirst(
      "#mobileMenuButton",
      ".mobile-menu-button"
    ),

    pageHeading: queryFirst(
      "#pageHeading",
      ".page-heading"
    ),

    pageSubtitle: queryFirst(
      "#pageSubtitle",
      ".page-subtitle"
    ),

    institutionName: queryFirst(
      "#institutionName",
      ".institution-name"
    ),

    institutionShortName: queryFirst(
      "#institutionShortName",
      ".institution-short-name"
    ),

    institutionLogo: queryFirst(
      "#institutionLogo",
      ".institution-logo"
    ),

    institutionLogoPlaceholder: queryFirst(
      "#institutionLogoPlaceholder",
      ".institution-logo-placeholder"
    ),

    headerInstitutionName: queryFirst(
      "#headerInstitutionName",
      ".header-institution-name"
    ),

    sidebarInstitutionName: queryFirst(
      "#sidebarInstitutionName",
      ".sidebar-institution-name"
    ),

    headerStudentName: queryFirst(
      "#headerStudentName",
      ".header-student-name"
    ),

    sidebarStudentName: queryFirst(
      "#sidebarStudentName",
      ".sidebar-student-name"
    ),

    headerStudentAvatar: queryFirst(
      "#headerStudentAvatar",
      ".header-student-avatar"
    ),

    sidebarStudentAvatar: queryFirst(
      "#sidebarStudentAvatar",
      ".sidebar-student-avatar"
    ),

    dashboardLoading: queryFirst(
      "#dashboardLoading",
      ".dashboard-loading"
    ),

    dashboardContent: queryFirst(
      "#dashboardContent",
      ".dashboard-content"
    ),

    toastContainer: queryFirst(
      "#toastContainer",
      ".toast-container"
    ),

    modalOverlay: queryFirst(
      "#studentModal",
      ".modal-overlay"
    ),

    modalTitle: queryFirst(
      "#modalTitle"
    ),

    modalSubtitle: queryFirst(
      "#modalSubtitle"
    ),

    modalBody: queryFirst(
      "#modalBody"
    ),

    modalFooter: queryFirst(
      "#modalFooter"
    ),

    modalCloseButton: queryFirst(
      "#modalCloseButton"
    ),

    logoutModal: queryFirst(
      "#logoutModal"
    ),

    logoutModalClose: queryFirst(
      "#logoutModalClose"
    ),

    cancelLogoutButton: queryFirst(
      "#cancelLogoutButton"
    ),

    confirmLogoutButton: queryFirst(
      "#confirmLogoutButton"
    ),

    notificationNavBadge: queryFirst(
      "#notificationNavBadge"
    ),

    headerNotificationBadge: queryFirst(
      "#headerNotificationBadge"
    ),

    currentYear: queryFirst(
      "#currentYear"
    ),

    welcomeStudentName: queryFirst(
      "#welcomeStudentName",
      ".welcome-student-name"
    ),

    welcomeStudentAvatar: queryFirst(
      "#welcomeStudentAvatar",
      ".welcome-student-avatar"
    ),

    summaryMatricNumber: queryFirst(
      "#summaryMatricNumber"
    ),

    summaryJambNumber: queryFirst(
      "#summaryJambNumber"
    ),

    summaryFaculty: queryFirst(
      "#summaryFaculty"
    ),

    summaryDepartment: queryFirst(
      "#summaryDepartment"
    ),

    summaryProgramme: queryFirst(
      "#summaryProgramme"
    ),

    summaryLevel: queryFirst(
      "#summaryLevel"
    ),

    summaryAcademicSession: queryFirst(
      "#summaryAcademicSession"
    ),

    summaryStudentStatus: queryFirst(
      "#summaryStudentStatus"
    ),

    totalRequirements: queryFirst(
      "#totalRequirements"
    ),

    completedRequirements: queryFirst(
      "#completedRequirements"
    ),

    pendingRequirements: queryFirst(
      "#pendingRequirements"
    ),

    rejectedRequirements: queryFirst(
      "#rejectedRequirements"
    ),

    clearanceProgressPercentage:
      queryFirst(
        "#clearanceProgressPercentage"
      ),

    clearanceProgressBar:
      queryFirst(
        "#clearanceProgressBar"
      ),

    progressCompletedText:
      queryFirst(
        "#progressCompletedText"
      ),

    progressRemainingText:
      queryFirst(
        "#progressRemainingText"
      ),

    recentActivityList:
      queryFirst(
        "#recentActivityList"
      ),

    profileName:
      queryFirst(
        "#profileName"
      ),

    profileAvatar:
      queryFirst(
        "#profileAvatar"
      ),

    profileStatus:
      queryFirst(
        "#profileStatus"
      ),

    profileFullName:
      queryFirst(
        "#profileFullName"
      ),

    profileMatricNumber:
      queryFirst(
        "#profileMatricNumber"
      ),

    profileJambNumber:
      queryFirst(
        "#profileJambNumber"
      ),

    profileEmail:
      queryFirst(
        "#profileEmail"
      ),

    profilePhone:
      queryFirst(
        "#profilePhone"
      ),

    profileDateOfBirth:
      queryFirst(
        "#profileDateOfBirth"
      ),

    profileFaculty:
      queryFirst(
        "#profileFaculty"
      ),

    profileDepartment:
      queryFirst(
        "#profileDepartment"
      ),

    profileProgramme:
      queryFirst(
        "#profileProgramme"
      ),

    profileLevel:
      queryFirst(
        "#profileLevel"
      ),

    profileAcademicSession:
      queryFirst(
        "#profileAcademicSession"
      ),

    profileAdmissionYear:
      queryFirst(
        "#profileAdmissionYear"
      ),

    profileGraduationYear:
      queryFirst(
        "#profileGraduationYear"
      ),

    profileAdmissionType:
      queryFirst(
        "#profileAdmissionType"
      ),

    profileCreatedAt:
      queryFirst(
        "#profileCreatedAt"
      ),

    clearanceOverallStatus:
      queryFirst(
        "#clearanceOverallStatus"
      ),

    clearanceCircle:
      queryFirst(
        "#clearanceCircle"
      ),

    clearanceCirclePercentage:
      queryFirst(
        "#clearanceCirclePercentage"
      ),

    refreshClearanceButton:
      queryFirst(
        "#refreshClearanceButton"
      ),

    clearanceRequirementsList:
      queryFirst(
        "#clearanceRequirementsList"
      ),

    refreshDocumentsButton:
      queryFirst(
        "#refreshDocumentsButton"
      ),

    documentsTableBody:
      queryFirst(
        "#documentsTableBody"
      ),

    notificationList:
      queryFirst(
        "#notificationList"
      ),

    markNotificationsReadButton:
      queryFirst(
        "#markNotificationsReadButton"
      ),

    announcementList:
      queryFirst(
        "#announcementList"
      ),

    historyTableBody:
      queryFirst(
        "#historyTableBody"
      ),

    clearanceGuideButton:
      queryFirst(
        "#clearanceGuideButton"
      ),

    contactSupportButton:
      queryFirst(
        "#contactSupportButton"
      ),

    faqButton:
      queryFirst(
        "#faqButton"
      ),

    settingsEmail:
      queryFirst(
        "#settingsEmail"
      ),

    settingsAccountStatus:
      queryFirst(
        "#settingsAccountStatus"
      ),

    changePasswordButton:
      queryFirst(
        "#changePasswordButton"
      ),

    settingsLogoutButton:
      queryFirst(
        "#settingsLogoutButton"
      ),

    pageError:
      queryFirst(
        "#pageError"
      ),

    pageErrorMessage:
      queryFirst(
        "#pageErrorMessage"
      ),

    retryDashboardButton:
      queryFirst(
        "#retryDashboardButton"
      ),

    returnToLoginButton:
      queryFirst(
        "#returnToLoginButton"
      )
  };
}


/*
  INITIALIZE DASHBOARD
*/

function initializeDashboard() {
  if (dashboardInitialized) {
    return;
  }

  dashboardInitialized = true;

  cacheElements();

  if (elements.currentYear) {
    elements.currentYear.textContent =
      new Date().getFullYear();
  }

  setupNavigation();
  setupMobileSidebar();
  setupDashboardActions();
  setupModal();
  setupLogout();
  setupNotificationButton();
  setupDashboardButtons();

  disableAnnouncementsFeature();

  showLoading(true);

  onAuthStateChanged(
    auth,
    async (user) => {
      if (!user) {
        redirectToLogin();
        return;
      }

      currentUser = user;

      try {
        await loadStudentDashboard();

        hidePageError();

        showDashboardSection(
          "dashboard"
        );
      } catch (error) {
        console.error(
          "Student dashboard initialization error:",
          error
        );

        showPageError(
          getFirebaseErrorMessage(error)
        );
      } finally {
        showLoading(false);
      }
    }
  );
}


/*
  LOAD COMPLETE STUDENT DASHBOARD
*/

async function loadStudentDashboard() {
  resetDashboardState();

  await loadStudentUserProfile();

  if (!studentProfile) {
    throw new Error(
      "Student profile could not be found."
    );
  }

  await loadInstitutionData();

  await Promise.allSettled([
    loadMasterStudentRecord(),
    loadStudentVerificationRecord()
  ]);

  await Promise.allSettled([
    loadClearanceRecords(),
    loadStudentDocuments(),
    loadStudentClearanceTasks(),
    loadNotifications(),
    loadActivities()
  ]);

  renderInstitutionBranding();
  renderStudentIdentity();
  renderStudentSummary();
  renderProfile();
  renderStatistics();
  renderClearanceProgress();
  renderClearanceOverview();
  renderClearanceRequirements();
  renderDocumentsTable();
  renderNotifications();
  renderActivities();
  renderHistory();
  renderSettings();

  hidePageError();
}


/*
  RESET TEMPORARY DASHBOARD STATE
*/

function resetDashboardState() {
  clearanceRecords = [];
  studentDocuments = [];
  studentClearanceTasks = [];
  notifications = [];
  activities = [];

  masterStudent = null;
  verificationStudent = null;
}


/*
  LOAD USER PROFILE
*/

async function loadStudentUserProfile() {
  const userReference = doc(
    db,
    USERS_COLLECTION,
    currentUser.uid
  );

  const userSnapshot =
    await getDoc(userReference);

  if (!userSnapshot.exists()) {
    throw new Error(
      "Student user profile was not found."
    );
  }

  const data =
    userSnapshot.data();

  if (
    data.role &&
    data.role !== "student"
  ) {
    throw new Error(
      "This account is not registered as a student."
    );
  }

  if (
    data.accountStatus &&
    data.accountStatus !== "active"
  ) {
    throw new Error(
      "This student account is not active."
    );
  }

  studentProfile = {
    id: userSnapshot.id,
    ...data
  };
}


/*
  LOAD INSTITUTION
*/

async function loadInstitutionData() {
  currentInstitution = null;

  const institutionId =
    studentProfile?.institutionId;

  if (!institutionId) {
    throw new Error(
      "Your student account is not connected to an institution."
    );
  }

  const institutionReference =
    doc(
      db,
      INSTITUTIONS_COLLECTION,
      institutionId
    );

  const institutionSnapshot =
    await getDoc(
      institutionReference
    );

  if (!institutionSnapshot.exists()) {
    throw new Error(
      "Your institution record could not be found."
    );
  }

  currentInstitution = {
    id: institutionSnapshot.id,
    ...institutionSnapshot.data()
  };
}


/*
  LOAD MASTER STUDENT RECORD
*/

async function loadMasterStudentRecord() {
  masterStudent = null;

  const studentId =
    studentProfile?.originalStudentId ||
    studentProfile?.studentId;

  if (!studentId) {
    return;
  }

  try {
    const studentReference =
      doc(
        db,
        STUDENTS_COLLECTION,
        studentId
      );

    const studentSnapshot =
      await getDoc(
        studentReference
      );

    if (studentSnapshot.exists()) {
      masterStudent = {
        id: studentSnapshot.id,
        ...studentSnapshot.data()
      };
    }
  } catch (error) {
    console.warn(
      "Could not load master student record:",
      error
    );
  }
}


/*
  LOAD VERIFICATION RECORD
*/

async function loadStudentVerificationRecord() {
  verificationStudent = null;

  const verificationId =
    studentProfile?.studentVerificationId;

  if (!verificationId) {
    return;
  }

  try {
    const verificationReference =
      doc(
        db,
        STUDENT_VERIFICATION_COLLECTION,
        verificationId
      );

    const verificationSnapshot =
      await getDoc(
        verificationReference
      );

    if (
      verificationSnapshot.exists()
    ) {
      verificationStudent = {
        id: verificationSnapshot.id,
        ...verificationSnapshot.data()
      };
    }
  } catch (error) {
    console.warn(
      "Could not load verification record:",
      error
    );
  }
}


/*
  COMBINE STUDENT INFORMATION

  Priority:
  Master student record
  → user profile
  → verification record

  This makes the master student data the
  preferred source for academic information.
*/

function getStudentData() {
  return {
    ...(verificationStudent || {}),
    ...(studentProfile || {}),
    ...(masterStudent || {})
  };
}


/*
  RETURN FIRST VALID VALUE
*/

function firstValue(...values) {
  for (const value of values) {
    if (
      value !== undefined &&
      value !== null &&
      String(value).trim() !== ""
    ) {
      return value;
    }
  }

  return "Not provided";
}


/*
  STUDENT NAME
*/

function getStudentName() {
  const data =
    getStudentData();

  return firstValue(
    data.fullName,
    data.studentName,
    data.name,
    data.displayName,
    currentUser?.displayName,
    currentUser?.email?.split("@")[0],
    "Student"
  );
}


/*
  STUDENT INITIALS
*/

function getStudentInitials(name) {
  if (!name) {
    return "ST";
  }

  const parts =
    String(name)
      .trim()
      .split(/\s+/)
      .filter(Boolean);

  if (parts.length === 1) {
    return parts[0]
      .substring(0, 2)
      .toUpperCase();
  }

  return (
    parts[0][0] +
    parts[parts.length - 1][0]
  ).toUpperCase();
}


/*
  GET STUDENT FIELD
*/

function getStudentField(field) {
  const data =
    getStudentData();

  const fields = {
    matricNumber: [
      data.matricNumber,
      data.matric,
      data.matricNo,
      data.registrationNumber
    ],

    jambNumber: [
      data.jambNumber,
      data.jamb,
      data.jambRegNumber,
      data.jambRegistrationNumber
    ],

    phone: [
      data.phone,
      data.phoneNumber,
      data.mobile
    ],

    email: [
      data.email,
      currentUser?.email
    ],

    dateOfBirth: [
      data.dateOfBirth,
      data.dob,
      data.birthDate
    ],

    faculty: [
      data.facultyName,
      data.faculty,
      data.facultyTitle
    ],

    department: [
      data.departmentName,
      data.department,
      data.departmentTitle
    ],

    programme: [
      data.programmeName,
      data.programme,
      data.programName,
      data.programmeTitle
    ],

    level: [
      data.level,
      data.studentLevel,
      data.currentLevel
    ],

    academicSession: [
      data.academicSession,
      data.session,
      data.academicYear
    ],

    admissionYear: [
      data.admissionYear
    ],

    graduationYear: [
      data.graduationYear,
      data.yearOfGraduation
    ],

    admissionType: [
      data.admissionType,
      data.admissionCategory
    ],

    status: [
      data.status,
      data.studentStatus,
      data.accountStatus
    ]
  };

  return firstValue(
    ...(fields[field] || [])
  );
}


/*
  RENDER INSTITUTION BRANDING
*/

function renderInstitutionBranding() {
  if (!currentInstitution) {
    return;
  }

  const name =
    firstValue(
      currentInstitution.name,
      currentInstitution.institutionName,
      "Institution"
    );

  const shortName =
    firstValue(
      currentInstitution.shortName,
      currentInstitution.acronym,
      ""
    );

  const logo =
    currentInstitution.logoUrl ||
    currentInstitution.logo ||
    "";

  if (elements.institutionName) {
    elements.institutionName.textContent =
      name;
  }

  if (elements.institutionShortName) {
    elements.institutionShortName.textContent =
      shortName === "Not provided"
        ? ""
        : shortName;
  }

  if (elements.headerInstitutionName) {
    elements.headerInstitutionName.textContent =
      name;
  }

  if (elements.sidebarInstitutionName) {
    elements.sidebarInstitutionName.textContent =
      name;
  }

  if (elements.institutionLogo) {
    if (logo) {
      elements.institutionLogo.src =
        logo;

      elements.institutionLogo.alt =
        name;

      elements.institutionLogo.style.display =
        "";
    } else {
      elements.institutionLogo.removeAttribute(
        "src"
      );

      elements.institutionLogo.style.display =
        "none";
    }
  }

  if (
    elements.institutionLogoPlaceholder
  ) {
    elements.institutionLogoPlaceholder.style.display =
      logo ? "none" : "";
  }

  document.title =
    `${name} - Student Dashboard`;
}


/*
  RENDER STUDENT IDENTITY
*/

function renderStudentIdentity() {
  const name =
    getStudentName();

  const initials =
    getStudentInitials(name);

  const status =
    getStudentField("status");

  if (elements.headerStudentName) {
    elements.headerStudentName.textContent =
      name;
  }

  if (elements.sidebarStudentName) {
    elements.sidebarStudentName.textContent =
      name;
  }

  if (elements.welcomeStudentName) {
    elements.welcomeStudentName.textContent =
      name;
  }

  if (elements.profileName) {
    elements.profileName.textContent =
      name;
  }

  if (elements.headerStudentAvatar) {
    elements.headerStudentAvatar.textContent =
      initials;
  }

  if (elements.sidebarStudentAvatar) {
    elements.sidebarStudentAvatar.textContent =
      initials;
  }

  if (elements.welcomeStudentAvatar) {
    elements.welcomeStudentAvatar.textContent =
      initials;
  }

  if (elements.profileAvatar) {
    elements.profileAvatar.textContent =
      initials;
  }

  if (elements.profileStatus) {
    elements.profileStatus.textContent =
      formatStatus(status);
  }
}

/*
  RENDER STUDENT SUMMARY
*/

function renderStudentSummary() {
  setText(
    elements.summaryMatricNumber,
    getStudentField("matricNumber")
  );

  setText(
    elements.summaryJambNumber,
    getStudentField("jambNumber")
  );

  setText(
    elements.summaryFaculty,
    getStudentField("faculty")
  );

  setText(
    elements.summaryDepartment,
    getStudentField("department")
  );

  setText(
    elements.summaryProgramme,
    getStudentField("programme")
  );

  setText(
    elements.summaryLevel,
    getStudentField("level")
  );

  setText(
    elements.summaryAcademicSession,
    getStudentField("academicSession")
  );

  setText(
    elements.summaryStudentStatus,
    formatStatus(
      getStudentField("status")
    )
  );
}


/*
  RENDER PROFILE

  The new HTML already contains individual
  profile fields, so we populate each one
  directly instead of replacing the whole
  profile container.
*/

function renderProfile() {
  setText(
    elements.profileFullName,
    getStudentName()
  );

  setText(
    elements.profileMatricNumber,
    getStudentField("matricNumber")
  );

  setText(
    elements.profileJambNumber,
    getStudentField("jambNumber")
  );

  setText(
    elements.profileEmail,
    getStudentField("email")
  );

  setText(
    elements.profilePhone,
    getStudentField("phone")
  );

  setText(
    elements.profileDateOfBirth,
    getStudentField("dateOfBirth")
  );

  setText(
    elements.profileFaculty,
    getStudentField("faculty")
  );

  setText(
    elements.profileDepartment,
    getStudentField("department")
  );

  setText(
    elements.profileProgramme,
    getStudentField("programme")
  );

  setText(
    elements.profileLevel,
    getStudentField("level")
  );

  setText(
    elements.profileAcademicSession,
    getStudentField("academicSession")
  );

  setText(
    elements.profileAdmissionYear,
    getStudentField("admissionYear")
  );

  setText(
    elements.profileGraduationYear,
    getStudentField("graduationYear")
  );

  setText(
    elements.profileAdmissionType,
    getStudentField("admissionType")
  );

  const createdAt =
    firstValue(
      masterStudent?.createdAt,
      studentProfile?.createdAt
    );

  setText(
    elements.profileCreatedAt,
    createdAt === "Not provided"
      ? createdAt
      : formatTimestamp(createdAt)
  );
}


/*
  SAFE TEXT SETTER
*/

function setText(element, value) {
  if (!element) {
    return;
  }

  element.textContent =
    value === undefined ||
    value === null ||
    String(value).trim() === ""
      ? "Not provided"
      : String(value);
}

/*
  LOAD GENERAL CLEARANCES
*/

async function loadClearanceRecords() {
  clearanceRecords = [];

  if (!studentProfile?.institutionId) {
    return;
  }

  try {
    const clearanceQuery =
      query(
        collection(
          db,
          CLEARANCE_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          studentProfile.institutionId
        ),
        limit(100)
      );

    const snapshot =
      await getDocs(
        clearanceQuery
      );

    snapshot.forEach((item) => {
      clearanceRecords.push({
        id: item.id,
        ...item.data()
      });
    });

    clearanceRecords.sort(
      (a, b) =>
        getTimestampValue(
          b.createdAt
        ) -
        getTimestampValue(
          a.createdAt
        )
    );
  } catch (error) {
    console.warn(
      "Could not load clearance records:",
      error
    );

    clearanceRecords = [];
  }
}


/*
  LOAD STUDENT-SPECIFIC CLEARANCE TASKS

  Every task is connected to:
  - institutionId
  - studentUid
  - studentId
  - clearanceId
  - documentId

  This is what makes student actions persistent.
*/

async function loadStudentClearanceTasks() {
  studentClearanceTasks = [];

  if (
    !studentProfile?.institutionId ||
    !currentUser?.uid
  ) {
    return;
  }

  try {
    const tasksQuery =
      query(
        collection(
          db,
          STUDENT_CLEARANCE_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          studentProfile.institutionId
        ),
        where(
          "studentUid",
          "==",
          currentUser.uid
        ),
        limit(300)
      );

    const snapshot =
      await getDocs(tasksQuery);

    snapshot.forEach((item) => {
      studentClearanceTasks.push({
        id: item.id,
        ...item.data()
      });
    });

    studentClearanceTasks.sort(
      (a, b) =>
        getTimestampValue(
          b.updatedAt ||
          b.createdAt
        ) -
        getTimestampValue(
          a.updatedAt ||
          a.createdAt
        )
    );
  } catch (error) {
    console.warn(
      "Could not load student clearance tasks:",
      error
    );

    studentClearanceTasks = [];
  }
}


/*
  LOAD CLEARANCE DOCUMENT REQUIREMENTS
*/

async function loadStudentDocuments() {
  studentDocuments = [];

  if (!studentProfile?.institutionId) {
    return;
  }

  try {
    const documentsQuery =
      query(
        collection(
          db,
          DOCUMENTS_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          studentProfile.institutionId
        ),
        limit(200)
      );

    const snapshot =
      await getDocs(
        documentsQuery
      );

    snapshot.forEach((item) => {
      const data =
        item.data();

      if (
        String(data.status || "")
          .toLowerCase() ===
        "inactive"
      ) {
        return;
      }

      studentDocuments.push({
        id: item.id,
        ...data
      });
    });

    studentDocuments.sort(
      (a, b) =>
        String(
          a.title ||
          a.name ||
          ""
        ).localeCompare(
          String(
            b.title ||
            b.name ||
            ""
          )
        )
    );
  } catch (error) {
    console.warn(
      "Could not load clearance documents:",
      error
    );

    studentDocuments = [];
  }
}


/*
  FIND TASK FOR A DOCUMENT
*/

function findStudentTask(
  documentId,
  clearanceId = null
) {
  if (!documentId) {
    return null;
  }

  return (
    studentClearanceTasks.find(
      (task) => {
        const sameDocument =
          String(
            task.documentId || ""
          ) ===
          String(documentId);

        if (!sameDocument) {
          return false;
        }

        if (!clearanceId) {
          return true;
        }

        return (
          String(
            task.clearanceId || ""
          ) ===
          String(clearanceId)
        );
      }
    ) || null
  );
}


/*
  FIND GENERAL CLEARANCE
*/

function findClearance(
  clearanceId
) {
  if (!clearanceId) {
    return null;
  }

  return (
    clearanceRecords.find(
      (item) =>
        String(item.id) ===
        String(clearanceId)
    ) || null
  );
}


/*
  GET STATUS FROM STUDENT TASK
*/

function getTaskStatus(
  documentId,
  clearanceId = null
) {
  const task =
    findStudentTask(
      documentId,
      clearanceId
    );

  if (!task) {
    return "pending";
  }

  return getRecordStatus(task);
}


/*
  CHECK WHETHER TASK IS COMPLETED
*/

function isCompletedStatus(
  status
) {
  return [
    "approved",
    "completed",
    "complete",
    "verified",
    "accepted",
    "cleared"
  ].includes(
    String(status)
      .toLowerCase()
  );
}


/*
  CHECK WHETHER TASK IS REJECTED
*/

function isRejectedStatus(
  status
) {
  return [
    "rejected",
    "declined",
    "failed"
  ].includes(
    String(status)
      .toLowerCase()
  );
}


/*
  GET GENERAL RECORD STATUS
*/

function getRecordStatus(
  record
) {
  return String(
    record?.status ||
    record?.verificationStatus ||
    record?.clearanceStatus ||
    "pending"
  ).toLowerCase();
}


/*
  GET ACTIVE CLEARANCE

  A student can see the clearance campaigns
  created for the institution.

  Additional matching by category/programme
  is supported when those fields exist.
*/

function getApplicableClearances() {
  const data =
    getStudentData();

  const normalize =
    value =>
      String(value ?? "")
        .trim()
        .toLowerCase();

  const studentFacultyId =
    normalize(
      data.facultyId ||
      data.facultyID
    );

  const studentDepartmentId =
    normalize(
      data.departmentId ||
      data.departmentID
    );

  const studentProgrammeId =
    normalize(
      data.programmeId ||
      data.programID
    );

  const studentFacultyName =
    normalize(
      data.facultyName ||
      data.faculty ||
      data.facultyTitle
    );

  const studentDepartmentName =
    normalize(
      data.departmentName ||
      data.department ||
      data.departmentTitle
    );

  const studentProgrammeName =
    normalize(
      data.programmeName ||
      data.programme ||
      data.programmeTitle
    );

  const studentCategory =
    normalize(
      data.studentCategory ||
      data.category
    );

  const studentLevel =
    normalize(
      data.level ||
      data.studentLevel ||
      data.currentLevel
    );

  return clearanceRecords.filter(
    clearance => {
      const status =
        normalize(
          clearance.status ||
          "active"
        );

      if (
        [
          "inactive",
          "deleted",
          "closed"
        ].includes(status)
      ) {
        return false;
      }

      // ==========================================
      // STUDENT CATEGORY
      // ==========================================

      const clearanceCategory =
        normalize(
          clearance.studentCategory
        );

      let categoryMatches =
        true;

      if (
        clearanceCategory &&
        clearanceCategory !== "all" &&
        clearanceCategory !==
          "all students"
      ) {
        categoryMatches =
          clearanceCategory ===
          studentCategory;

        if (
          !categoryMatches &&
          clearanceCategory ===
            "final year students"
        ) {
          categoryMatches =
            [
              "400l",
              "500l",
              "400",
              "500",
              "final year"
            ].includes(
              studentLevel
            );
        }

        if (
          !categoryMatches &&
          clearanceCategory ===
            "graduating students"
        ) {
          categoryMatches =
            [
              "400l",
              "500l",
              "400",
              "500",
              "final year",
              "graduating"
            ].includes(
              studentLevel
            );
        }
      }

      if (!categoryMatches) {
        return false;
      }

      // ==========================================
      // FACULTY
      // ==========================================

      const clearanceFacultyId =
        normalize(
          clearance.facultyId
        );

      const clearanceFacultyName =
        normalize(
          clearance.facultyName ||
          clearance.faculty
        );

      const facultyMatches =
        !clearanceFacultyId ||
        clearanceFacultyId === "all" ||
        (
          clearanceFacultyId ===
            studentFacultyId
        ) ||
        (
          clearanceFacultyName &&
          clearanceFacultyName ===
            studentFacultyName
        );

      if (!facultyMatches) {
        return false;
      }

      // ==========================================
      // DEPARTMENT
      // ==========================================

      const clearanceDepartmentId =
        normalize(
          clearance.departmentId
        );

      const clearanceDepartmentName =
        normalize(
          clearance.departmentName ||
          clearance.department
        );

      const departmentMatches =
        !clearanceDepartmentId ||
        clearanceDepartmentId === "all" ||
        (
          clearanceDepartmentId ===
            studentDepartmentId
        ) ||
        (
          clearanceDepartmentName &&
          clearanceDepartmentName ===
            studentDepartmentName
        );

      if (!departmentMatches) {
        return false;
      }

      // ==========================================
      // PROGRAMME
      // ==========================================

      const clearanceProgrammeId =
        normalize(
          clearance.programmeId
        );

      const clearanceProgrammeName =
        normalize(
          clearance.programmeName ||
          clearance.programme
        );

      const programmeMatches =
        !clearanceProgrammeId ||
        clearanceProgrammeId === "all" ||
        (
          clearanceProgrammeId ===
            studentProgrammeId
        ) ||
        (
          clearanceProgrammeName &&
          clearanceProgrammeName ===
            studentProgrammeName
        );

      if (!programmeMatches) {
        return false;
      }

      return true;
    }
  );
}

/*
  GET REQUIREMENTS FOR CLEARANCE
*/

function getRequirementsForClearance(
  clearance
) {
  if (!clearance) {
    return [];
  }

  const requirementIds =
    Array.isArray(
      clearance.requirementIds
    )
      ? clearance.requirementIds
      : [];

  if (!requirementIds.length) {
    return studentDocuments;
  }

  return studentDocuments.filter(
    (documentItem) =>
      requirementIds.includes(
        documentItem.id
      )
  );
}


/*
  CREATE STUDENT CLEARANCE TASK

  The task is written to Firestore.
*/

async function createStudentClearanceTask(
  clearance,
  documentItem
) {
  if (
    !currentUser ||
    !studentProfile ||
    !currentInstitution
  ) {
    throw new Error(
      "Student session information is unavailable."
    );
  }

  const existingTask =
    findStudentTask(
      documentItem.id,
      clearance?.id
    );

  if (existingTask) {
    return existingTask;
  }

  const studentId =
    masterStudent?.id ||
    studentProfile.originalStudentId ||
    studentProfile.studentId ||
    null;

  const taskData = {
    institutionId:
      currentInstitution.id,

    studentUid:
      currentUser.uid,

    studentId,

    studentName:
      getStudentName(),

    matricNumber:
      getStudentField(
        "matricNumber"
      ),

    clearanceId:
      clearance?.id || null,

    clearanceTitle:
      clearance?.title ||
      "Clearance",

    documentId:
      documentItem.id,

    documentTitle:
      firstValue(
        documentItem.title,
        documentItem.name,
        "Document Requirement"
      ),

    status:
      "pending",

    submitted:
      false,

    createdBy:
      currentUser.uid,

    createdAt:
      serverTimestamp(),

    updatedAt:
      serverTimestamp()
  };

  const reference =
    await addDoc(
      collection(
        db,
        STUDENT_CLEARANCE_COLLECTION
      ),
      taskData
    );

  return {
    id: reference.id,
    ...taskData
  };
}


/*
  STUDENT SUBMITS A DOCUMENT TASK

  This is the important persistent action.

  The action is stored in Firestore.
  After the write succeeds, the local state
  is updated and the dashboard is rendered again.
*/

async function submitDocumentTask(
  documentId,
  clearanceId = null
) {
  const documentItem =
    studentDocuments.find(
      (item) =>
        String(item.id) ===
        String(documentId)
    );

  if (!documentItem) {
    showToast(
      "The document requirement could not be found.",
      "error"
    );

    return;
  }

  const clearance =
    clearanceId
      ? findClearance(
          clearanceId
        )
      : getApplicableClearances()[0] ||
        null;

  try {
    showLoading(true);

    let task =
      findStudentTask(
        documentId,
        clearance?.id
      );

    if (!task) {
      task =
        await createStudentClearanceTask(
          clearance,
          documentItem
        );

      studentClearanceTasks.push(
        task
      );
    }

    const currentStatus =
      getRecordStatus(task);

    if (
      isCompletedStatus(
        currentStatus
      )
    ) {
      showToast(
        "This requirement has already been approved.",
        "info"
      );

      return;
    }

    const taskReference =
      doc(
        db,
        STUDENT_CLEARANCE_COLLECTION,
        task.id
      );

    await updateDoc(
      taskReference,
      {
        status: "submitted",

        submitted: true,

        submittedBy:
          currentUser.uid,

        submittedAt:
          serverTimestamp(),

        updatedBy:
          currentUser.uid,

        updatedAt:
          serverTimestamp()
      }
    );

    task.status =
      "submitted";

    task.submitted =
      true;

    task.submittedBy =
      currentUser.uid;

    task.submittedAt =
      new Date();

    task.updatedAt =
      new Date();

    await createStudentActivity(
      "Requirement Submitted",
      `${firstValue(
        documentItem.title,
        documentItem.name,
        "Document requirement"
      )} was submitted.`,
      task.id
    );

    renderStatistics();
    renderClearanceProgress();
    renderClearanceOverview();
    renderClearanceRequirements();
    renderDocumentsTable();
    renderHistory();

    showToast(
      "Requirement submitted successfully.",
      "success"
    );
  } catch (error) {
    console.error(
      "Could not submit document requirement:",
      error
    );

    showToast(
      getFirebaseErrorMessage(
        error
      ),
      "error"
    );
  } finally {
    showLoading(false);
  }
}


/*
  OPEN DOCUMENT TASK

  The student sees the current status and can
  submit the requirement when allowed.
*/

function openDocumentSubmission(
  documentId,
  clearanceId = null
) {
  const documentItem =
    studentDocuments.find(
      (item) =>
        String(item.id) ===
        String(documentId)
    );

  if (!documentItem) {
    showToast(
      "Document requirement could not be found.",
      "error"
    );

    return;
  }

  const clearance =
    clearanceId
      ? findClearance(
          clearanceId
        )
      : getApplicableClearances()[0] ||
        null;

  const task =
    findStudentTask(
      documentId,
      clearance?.id
    );

  const status =
    getRecordStatus(task);

  const title =
    firstValue(
      documentItem.title,
      documentItem.name,
      "Document Requirement"
    );

  let actionHtml = "";

  if (
    isCompletedStatus(status)
  ) {
    actionHtml = `
      <div class="status-message success">
        This requirement has been approved.
      </div>
    `;
  } else if (
    isRejectedStatus(status)
  ) {
    actionHtml = `
      <div class="status-message error">
        This requirement was rejected.
      </div>

      <button
        type="button"
        class="btn btn-primary"
        data-action="submit-document"
        data-id="${escapeAttribute(
          documentItem.id
        )}"
        data-clearance-id="${escapeAttribute(
          clearance?.id || ""
        )}"
        data-confirm-submit="true"
      >
        Resubmit Requirement
      </button>
    `;
  } else if (
    status === "submitted"
  ) {
    actionHtml = `
      <div class="status-message info">
        This requirement has been submitted
        and is waiting for review.
      </div>
    `;
  } else {
    actionHtml = `
      <button
        type="button"
        class="btn btn-primary"
        data-action="submit-document"
        data-id="${escapeAttribute(
          documentItem.id
        )}"
        data-clearance-id="${escapeAttribute(
          clearance?.id || ""
        )}"
        data-confirm-submit="true"
      >
        Submit Requirement
      </button>
    `;
  }

  openModal({
    title,
    subtitle:
      clearance?.title ||
      "Clearance Requirement",
    body: `
      <div class="task-details">
        <p>
          ${escapeHtml(
            firstValue(
              documentItem.description,
              "This document is required for clearance."
            )
          )}
        </p>

        <div class="task-status-row">
          <strong>Status:</strong>
          <span class="status-badge status-${escapeAttribute(
            status
          )}">
            ${escapeHtml(
              formatStatus(status)
            )}
          </span>
        </div>

        ${
          task?.submittedAt
            ? `
              <p>
                <strong>Submitted:</strong>
                ${escapeHtml(
                  formatTimestamp(
                    task.submittedAt
                  )
                )}
              </p>
            `
            : ""
        }
      </div>
    `,
    footer: actionHtml
  });
}


/*
  RENDER CLEARANCE REQUIREMENTS
*/

function renderClearanceRequirements() {
  if (
    !elements.clearanceRequirementsList
  ) {
    return;
  }

  const clearances =
    getApplicableClearances();

  if (!clearances.length) {
    elements.clearanceRequirementsList.innerHTML =
      `
        <div class="empty-state">
          <h3>No Clearance Available</h3>
          <p>
            There is currently no clearance assigned
            to your account.
          </p>
        </div>
      `;

    return;
  }

  const items = [];

  clearances.forEach(
    (clearance) => {
      const requirements =
        getRequirementsForClearance(
          clearance
        );

      requirements.forEach(
        (documentItem) => {
          const task =
            findStudentTask(
              documentItem.id,
              clearance.id
            );

          const status =
            getRecordStatus(task);

          items.push({
            clearance,
            documentItem,
            task,
            status
          });
        }
      );
    }
  );

  if (!items.length) {
    elements.clearanceRequirementsList.innerHTML =
      `
        <div class="empty-state">
          <h3>No Requirements</h3>
          <p>
            No document requirements have been
            attached to the available clearance.
          </p>
        </div>
      `;

    return;
  }

  elements.clearanceRequirementsList.innerHTML =
    items
      .map(
        ({
          clearance,
          documentItem,
          status
        }) => `
          <div class="clearance-requirement-item">
            <div class="clearance-requirement-content">

              <h3>
                ${escapeHtml(
                  firstValue(
                    documentItem.title,
                    documentItem.name,
                    "Requirement"
                  )
                )}
              </h3>

              <p>
                ${escapeHtml(
                  clearance.title ||
                  "Clearance"
                )}
              </p>

              <span class="status-badge status-${escapeAttribute(
                status
              )}">
                ${escapeHtml(
                  formatStatus(status)
                )}
              </span>

            </div>

            <div class="clearance-requirement-action">

              <button
                type="button"
                class="btn btn-primary"
                data-action="submit-document"
                data-id="${escapeAttribute(
                  documentItem.id
                )}"
                data-clearance-id="${escapeAttribute(
                  clearance.id
                )}"
              >
                ${
                  isCompletedStatus(status)
                    ? "View"
                    : status === "submitted"
                    ? "View Status"
                    : "Continue"
                }
              </button>

            </div>
          </div>
        `
      )
      .join("");
}


/*
  RENDER DOCUMENTS TABLE
*/

function renderDocumentsTable() {
  if (
    !elements.documentsTableBody
  ) {
    return;
  }

  if (!studentDocuments.length) {
    elements.documentsTableBody.innerHTML =
      `
        <tr>
          <td
            colspan="5"
            class="empty-table-message"
          >
            No document requirements available.
          </td>
        </tr>
      `;

    return;
  }

  const clearances =
    getApplicableClearances();

  const defaultClearance =
    clearances[0] || null;

  elements.documentsTableBody.innerHTML =
    studentDocuments
      .map(
        (documentItem) => {
          const clearance =
            clearances.find(
              (item) =>
                Array.isArray(
                  item.requirementIds
                ) &&
                item.requirementIds.includes(
                  documentItem.id
                )
            ) ||
            defaultClearance;

          const task =
            findStudentTask(
              documentItem.id,
              clearance?.id
            );

          const status =
            getRecordStatus(task);

          return `
            <tr>
              <td>
                <strong>
                  ${escapeHtml(
                    firstValue(
                      documentItem.title,
                      documentItem.name,
                      "Document Requirement"
                    )
                  )}
                </strong>
              </td>

              <td>
                ${escapeHtml(
                  firstValue(
                    documentItem.description,
                    "Required clearance document."
                  )
                )}
              </td>

              <td>
                <span class="status-badge status-${escapeAttribute(
                  status
                )}">
                  ${escapeHtml(
                    formatStatus(status)
                  )}
                </span>
              </td>

              <td>
                ${escapeHtml(
                  task?.submittedAt
                    ? formatTimestamp(
                        task.submittedAt
                      )
                    : "Not submitted"
                )}
              </td>

              <td>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-action="submit-document"
                  data-id="${escapeAttribute(
                    documentItem.id
                  )}"
                  data-clearance-id="${escapeAttribute(
                    clearance?.id || ""
                  )}"
                >
                  ${
                    isCompletedStatus(
                      status
                    )
                      ? "View"
                      : status ===
                        "submitted"
                      ? "View"
                      : "Continue"
                  }
                </button>
              </td>
            </tr>
          `;
        }
      )
      .join("");
}


/*
  RENDER STATISTICS

  Statistics are based on the student's own
  persistent tasks, not general clearance records.
*/

function renderStatistics() {
  let total = 0;
  let completed = 0;
  let rejected = 0;
  let pending = 0;

  const clearances =
    getApplicableClearances();

  clearances.forEach(
    (clearance) => {
      const requirements =
        getRequirementsForClearance(
          clearance
        );

      requirements.forEach(
        (documentItem) => {
          total++;

          const task =
            findStudentTask(
              documentItem.id,
              clearance.id
            );

          const status =
            getRecordStatus(task);

          if (
            isCompletedStatus(
              status
            )
          ) {
            completed++;
          } else if (
            isRejectedStatus(
              status
            )
          ) {
            rejected++;
          } else {
            pending++;
          }
        }
      );
    }
  );

  if (!clearances.length) {
    total =
      studentDocuments.length;

    studentDocuments.forEach(
      (documentItem) => {
        const task =
          findStudentTask(
            documentItem.id
          );

        const status =
          getRecordStatus(task);

        if (
          isCompletedStatus(status)
        ) {
          completed++;
        } else if (
          isRejectedStatus(status)
        ) {
          rejected++;
        } else {
          pending++;
        }
      }
    );
  }

  setText(
    elements.totalRequirements,
    total
  );

  setText(
    elements.completedRequirements,
    completed
  );

  setText(
    elements.pendingRequirements,
    pending
  );

  setText(
    elements.rejectedRequirements,
    rejected
  );
}


/*
  RENDER CLEARANCE PROGRESS
*/

function renderClearanceProgress() {
  let total = 0;
  let completed = 0;

  const clearances =
    getApplicableClearances();

  clearances.forEach(
    (clearance) => {
      const requirements =
        getRequirementsForClearance(
          clearance
        );

      requirements.forEach(
        (documentItem) => {
          total++;

          const task =
            findStudentTask(
              documentItem.id,
              clearance.id
            );

          if (
            task &&
            isCompletedStatus(
              getRecordStatus(task)
            )
          ) {
            completed++;
          }
        }
      );
    }
  );

  if (
    !clearances.length
  ) {
    total =
      studentDocuments.length;

    completed =
      studentDocuments.filter(
        (documentItem) => {
          const task =
            findStudentTask(
              documentItem.id
            );

          return (
            task &&
            isCompletedStatus(
              getRecordStatus(task)
            )
          );
        }
      ).length;
  }

  const percentage =
    total > 0
      ? Math.round(
          (completed / total) *
          100
        )
      : 0;

  if (
    elements.clearanceProgressBar
  ) {
    elements.clearanceProgressBar.style.width =
      `${percentage}%`;

    elements.clearanceProgressBar.setAttribute(
      "aria-valuenow",
      String(percentage)
    );
  }

  setText(
    elements.clearanceProgressPercentage,
    `${percentage}%`
  );

  setText(
    elements.progressCompletedText,
    `${completed} completed`
  );

  setText(
    elements.progressRemainingText,
    `${Math.max(
      total - completed,
      0
    )} remaining`
  );
}


/*
  RENDER CLEARANCE OVERVIEW
*/

function renderClearanceOverview() {
  const clearances =
    getApplicableClearances();

  let total = 0;
  let completed = 0;
  let rejected = 0;
  let submitted = 0;

  clearances.forEach(
    (clearance) => {
      const requirements =
        getRequirementsForClearance(
          clearance
        );

      requirements.forEach(
        (documentItem) => {
          total++;

          const task =
            findStudentTask(
              documentItem.id,
              clearance.id
            );

          const status =
            getRecordStatus(task);

          if (
            isCompletedStatus(status)
          ) {
            completed++;
          } else if (
            isRejectedStatus(status)
          ) {
            rejected++;
          } else if (
            status === "submitted"
          ) {
            submitted++;
          }
        }
      );
    }
  );

  let overallStatus =
    "Pending";

  if (
    total > 0 &&
    completed === total
  ) {
    overallStatus =
      "Completed";
  } else if (
    rejected > 0
  ) {
    overallStatus =
      "Action Required";
  } else if (
    submitted > 0
  ) {
    overallStatus =
      "Under Review";
  }

  setText(
    elements.clearanceOverallStatus,
    overallStatus
  );

  const percentage =
    total > 0
      ? Math.round(
          (completed / total) *
          100
        )
      : 0;

  setText(
    elements.clearanceCirclePercentage,
    `${percentage}%`
  );

  if (
    elements.clearanceCircle
  ) {
    elements.clearanceCircle.style.setProperty(
      "--progress",
      `${percentage}%`
    );

    elements.clearanceCircle.setAttribute(
      "aria-valuenow",
      String(percentage)
    );
  }
}

/*
  LOAD NOTIFICATIONS
*/

async function loadNotifications() {
  notifications = [];

  if (!studentProfile?.institutionId) {
    return;
  }

  try {
    const notificationQuery =
      query(
        collection(
          db,
          NOTIFICATIONS_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          studentProfile.institutionId
        ),
        limit(100)
      );

    const snapshot =
      await getDocs(
        notificationQuery
      );

    snapshot.forEach((item) => {
      const data =
        item.data();

      if (
        notificationBelongsToStudent(
          data
        )
      ) {
        notifications.push({
          id: item.id,
          ...data
        });
      }
    });

    notifications.sort(
      (a, b) =>
        getTimestampValue(
          b.createdAt
        ) -
        getTimestampValue(
          a.createdAt
        )
    );
  } catch (error) {
    console.warn(
      "Could not load notifications:",
      error
    );

    notifications = [];
  }
}


/*
  CHECK NOTIFICATION RECIPIENT
*/

function notificationBelongsToStudent(
  notification
) {
  if (!notification) {
    return false;
  }

  const recipientType =
    String(
      notification.recipientType ||
      notification.audience ||
      ""
    ).toLowerCase();

  if (
    [
      "all_students",
      "all",
      "students"
    ].includes(
      recipientType
    )
  ) {
    return true;
  }

  return belongsToCurrentStudent(
    notification
  );
}


/*
  CHECK RECORD BELONGS TO CURRENT STUDENT
*/

function belongsToCurrentStudent(
  record
) {
  if (
    !record ||
    !currentUser
  ) {
    return false;
  }

  const possibleIds = [
    currentUser.uid,
    studentProfile?.studentId,
    studentProfile?.originalStudentId,
    masterStudent?.id,
    masterStudent?.studentId
  ]
    .filter(Boolean)
    .map(String);

  const recordIds = [
    record.studentId,
    record.originalStudentId,
    record.studentUid,
    record.userId,
    record.uid
  ]
    .filter(Boolean)
    .map(String);

  return recordIds.some(
    (id) =>
      possibleIds.includes(id)
  );
}

/*
  LOAD ACTIVITY LOGS
*/

async function loadActivities() {
  activities = [];

  const studentId =
    masterStudent?.id ||
    studentProfile?.originalStudentId ||
    studentProfile?.studentId;

  if (
    !studentProfile?.institutionId ||
    !studentId
  ) {
    return;
  }

  try {
    const activitiesQuery =
      query(
        collection(
          db,
          ACTIVITY_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          studentProfile.institutionId
        ),
        where(
          "studentId",
          "==",
          studentId
        ),
        limit(50)
      );

    const snapshot =
      await getDocs(
        activitiesQuery
      );

    snapshot.forEach((item) => {
      activities.push({
        id: item.id,
        ...item.data()
      });
    });

    activities.sort(
      (a, b) =>
        getTimestampValue(
          b.createdAt
        ) -
        getTimestampValue(
          a.createdAt
        )
    );
  } catch (error) {
    console.warn(
      "Could not load student activities:",
      error
    );

    activities = [];
  }
}


/*
  CREATE STUDENT ACTIVITY

  This activity is connected to the student's
  own studentId.
*/

async function createStudentActivity(
  action,
  description,
  taskId = null
) {
  const studentId =
    masterStudent?.id ||
    studentProfile?.originalStudentId ||
    studentProfile?.studentId;

  if (
    !currentInstitution ||
    !currentUser ||
    !studentId
  ) {
    return;
  }

  try {
    const activityData = {
      institutionId:
        currentInstitution.id,

      studentId,

      studentUid:
        currentUser.uid,

      action,

      description,

      performedBy:
        currentUser.uid,

      performedByName:
        getStudentName(),

      createdAt:
        serverTimestamp()
    };

    if (taskId) {
      activityData.taskId =
        taskId;
    }

    const reference =
      await addDoc(
        collection(
          db,
          ACTIVITY_COLLECTION
        ),
        activityData
      );

    activities.unshift({
      id: reference.id,
      ...activityData,
      createdAt: new Date()
    });
  } catch (error) {
    console.warn(
      "Student activity could not be recorded:",
      error
    );
  }
}


/*
  RENDER ACTIVITIES
*/

function renderActivities() {
  if (
    !elements.recentActivityList
  ) {
    return;
  }

  if (!activities.length) {
    elements.recentActivityList.innerHTML =
      `
        <div class="empty-state">
          <h3>No Activity Yet</h3>
          <p>
            Your recent activity will appear here.
          </p>
        </div>
      `;

    return;
  }

  elements.recentActivityList.innerHTML =
    activities
      .slice(0, 10)
      .map(
        (activity) => `
          <div class="activity-item">

            <div class="activity-content">

              <h3>
                ${escapeHtml(
                  firstValue(
                    activity.action,
                    "Activity"
                  )
                )}
              </h3>

              <p>
                ${escapeHtml(
                  firstValue(
                    activity.description,
                    "Activity recorded."
                  )
                )}
              </p>

              <small>
                ${escapeHtml(
                  formatTimestamp(
                    activity.createdAt
                  )
                )}
              </small>

            </div>

          </div>
        `
      )
      .join("");
}


/*
  RENDER NOTIFICATIONS
*/

function renderNotifications() {
  const unreadCount =
    notifications.filter(
      (notification) =>
        notification.read !== true &&
        notification.isRead !== true
    ).length;

  updateNotificationBadge(
    unreadCount
  );

  if (!elements.notificationList) {
    return;
  }

  if (!notifications.length) {
    elements.notificationList.innerHTML =
      `
        <div class="empty-state">
          <h3>No Notifications</h3>
          <p>
            You do not have any notifications at the moment.
          </p>
        </div>
      `;

    return;
  }

  elements.notificationList.innerHTML =
    notifications
      .map(
        (notification) => {
          const unread =
            notification.read !== true &&
            notification.isRead !== true;

          return `
            <div
              class="notification-item ${
                unread
                  ? "unread"
                  : ""
              }"
              data-notification-id="${escapeAttribute(
                notification.id
              )}"
            >

              <div class="notification-content">

                <h3>
                  ${escapeHtml(
                    firstValue(
                      notification.title,
                      notification.subject,
                      "Notification"
                    )
                  )}
                </h3>

                <p>
                  ${escapeHtml(
                    firstValue(
                      notification.message,
                      notification.body,
                      notification.description,
                      "You have a new notification."
                    )
                  )}
                </p>

                <small>
                  ${escapeHtml(
                    formatTimestamp(
                      notification.createdAt
                    )
                  )}
                </small>

              </div>

            </div>
          `;
        }
      )
      .join("");
}


/*
  UPDATE NOTIFICATION BADGE
*/

function updateNotificationBadge(
  count
) {
  const badges = [
    elements.notificationNavBadge,
    elements.headerNotificationBadge
  ].filter(Boolean);

  badges.forEach(
    (badge) => {
      badge.textContent =
        count > 0
          ? String(count)
          : "";

      badge.style.display =
        count > 0
          ? ""
          : "none";
    }
  );
}


/*
  MARK ALL NOTIFICATIONS AS READ

  Only notifications that belong to this
  student are changed.
*/

async function markAllNotificationsRead() {
  const unread =
    notifications.filter(
      (notification) =>
        notification.read !== true &&
        notification.isRead !== true
    );

  if (!unread.length) {
    showToast(
      "There are no unread notifications.",
      "info"
    );

    return;
  }

  try {
    showLoading(true);

    const batch =
      writeBatch(db);

    unread.forEach(
      (notification) => {
        const reference =
          doc(
            db,
            NOTIFICATIONS_COLLECTION,
            notification.id
          );

        batch.update(
          reference,
          {
            read: true,
            isRead: true,
            readAt:
              serverTimestamp(),
            readBy:
              currentUser.uid
          }
        );
      }
    );

    await batch.commit();

    notifications.forEach(
      (notification) => {
        notification.read = true;
        notification.isRead = true;
        notification.readAt =
          new Date();
      }
    );

    renderNotifications();

    showToast(
      "All notifications have been marked as read.",
      "success"
    );
  } catch (error) {
    console.error(
      "Could not mark notifications as read:",
      error
    );

    showToast(
      getFirebaseErrorMessage(
        error
      ),
      "error"
    );
  } finally {
    showLoading(false);
  }
}


/*
  RENDER HISTORY
*/

function renderHistory() {
  if (
    !elements.historyTableBody
  ) {
    return;
  }

  const historyItems = [];

  studentClearanceTasks.forEach(
    (task) => {
      historyItems.push({
        date:
          task.updatedAt ||
          task.submittedAt ||
          task.createdAt,

        title:
          firstValue(
            task.documentTitle,
            "Clearance Requirement"
          ),

        type:
          "Clearance Requirement",

        status:
          getRecordStatus(task)
      });
    }
  );

  activities.forEach(
    (activity) => {
      historyItems.push({
        date:
          activity.createdAt,

        title:
          firstValue(
            activity.description,
            activity.action,
            "Activity"
          ),

        type:
          "Activity",

        status:
          "recorded"
      });
    }
  );

  historyItems.sort(
    (a, b) =>
      getTimestampValue(
        b.date
      ) -
      getTimestampValue(
        a.date
      )
  );

  if (!historyItems.length) {
    elements.historyTableBody.innerHTML =
      `
        <tr>
          <td
            colspan="4"
            class="empty-table-message"
          >
            No history available.
          </td>
        </tr>
      `;

    return;
  }

  elements.historyTableBody.innerHTML =
    historyItems
      .slice(0, 100)
      .map(
        (item) => `
          <tr>

            <td>
              ${escapeHtml(
                formatTimestamp(
                  item.date
                )
              )}
            </td>

            <td>
              ${escapeHtml(
                item.title
              )}
            </td>

            <td>
              ${escapeHtml(
                item.type
              )}
            </td>

            <td>
              <span
                class="status-badge status-${escapeAttribute(
                  item.status
                )}"
              >
                ${escapeHtml(
                  formatStatus(
                    item.status
                  )
                )}
              </span>
            </td>

          </tr>
        `
      )
      .join("");
}


/*
  RENDER SETTINGS
*/

function renderSettings() {
  setText(
    elements.settingsEmail,
    currentUser?.email ||
      getStudentField("email")
  );

  setText(
    elements.settingsAccountStatus,
    formatStatus(
      studentProfile?.accountStatus ||
      "active"
    )
  );
}


/*
  CLEARANCE GUIDE
*/

function openClearanceGuide() {
  openModal({
    title:
      "Clearance Guide",

    subtitle:
      "How to complete your clearance",

    body: `
      <div class="help-content">

        <ol>
          <li>
            Open the Clearance section.
          </li>

          <li>
            Review each requirement assigned
            to your clearance.
          </li>

          <li>
            Open a requirement using
            the Continue button.
          </li>

          <li>
            Submit the requirement.
          </li>

          <li>
            Wait for the appropriate officer
            to review your submission.
          </li>

          <li>
            Approved requirements will be
            marked as completed.
          </li>

          <li>
            Rejected requirements will require
            your attention and possible resubmission.
          </li>
        </ol>

      </div>
    `,

    footer: `
      <button
        type="button"
        class="btn btn-secondary"
        data-modal-close
      >
        Close
      </button>
    `
  });
}


/*
  CONTACT SUPPORT
*/

function openContactSupport() {
  const institutionEmail =
    currentInstitution?.supportEmail ||
    currentInstitution?.email ||
    "";

  const institutionPhone =
    currentInstitution?.supportPhone ||
    currentInstitution?.phone ||
    "";

  openModal({
    title:
      "Contact Support",

    subtitle:
      "Student support information",

    body: `
      <div class="help-content">

        ${
          institutionEmail
            ? `
              <p>
                <strong>Email:</strong>
                ${escapeHtml(
                  institutionEmail
                )}
              </p>
            `
            : ""
        }

        ${
          institutionPhone
            ? `
              <p>
                <strong>Phone:</strong>
                ${escapeHtml(
                  institutionPhone
                )}
              </p>
            `
            : ""
        }

        ${
          !institutionEmail &&
          !institutionPhone
            ? `
              <p>
                Please contact your institution's
                clearance office or student affairs
                office for assistance.
              </p>
            `
            : ""
        }

      </div>
    `,

    footer: `
      <button
        type="button"
        class="btn btn-secondary"
        data-modal-close
      >
        Close
      </button>
    `
  });
}


/*
  FAQ
*/

function openFaq() {
  openModal({
    title:
      "Frequently Asked Questions",

    subtitle:
      "Clearance help",

    body: `
      <div class="help-content">

        <h3>
          What does Pending mean?
        </h3>

        <p>
          The requirement has not yet been
          submitted or completed.
        </p>

        <h3>
          What does Submitted mean?
        </h3>

        <p>
          Your requirement has been submitted
          and is waiting for review.
        </p>

        <h3>
          What does Approved mean?
        </h3>

        <p>
          The requirement has been reviewed
          and accepted.
        </p>

        <h3>
          What does Rejected mean?
        </h3>

        <p>
          The requirement needs your attention
          and may need to be submitted again.
        </p>

      </div>
    `,

    footer: `
      <button
        type="button"
        class="btn btn-secondary"
        data-modal-close
      >
        Close
      </button>
    `
  });
}


/*
  CHANGE PASSWORD

  Firebase Auth requires the current
  password to reauthenticate the user
  before changing it.
*/

async function changeStudentPassword() {
  if (!currentUser) {
    return;
  }

  if (!currentUser.email) {
    showToast(
      "This account does not have an email address.",
      "error"
    );

    return;
  }

  const currentPassword =
    window.prompt(
      "Enter your current password:"
    );

  if (
    currentPassword === null
  ) {
    return;
  }

  const newPassword =
    window.prompt(
      "Enter your new password:"
    );

  if (
    newPassword === null
  ) {
    return;
  }

  if (
    String(newPassword).length < 6
  ) {
    showToast(
      "The new password must contain at least 6 characters.",
      "error"
    );

    return;
  }

  try {
    const credential =
      EmailAuthProvider.credential(
        currentUser.email,
        currentPassword
      );

    await reauthenticateWithCredential(
      currentUser,
      credential
    );

    await updatePassword(
      currentUser,
      newPassword
    );

    showToast(
      "Your password was changed successfully.",
      "success"
    );
  } catch (error) {
    console.error(
      "Password change error:",
      error
    );

    showToast(
      getFirebaseErrorMessage(
        error
      ),
      "error"
    );
  }
}


/*
  NAVIGATION SETUP
*/

function setupNavigation() {
  document.addEventListener(
    "click",
    handleNavigationClick
  );
}


function handleNavigationClick(
  event
) {
  const navigationElement =
    event.target.closest(
      ".nav-item, [data-page], [data-section]"
    );

  if (!navigationElement) {
    return;
  }

  const target =
    getNavigationTarget(
      navigationElement
    );

  if (!target) {
    return;
  }

  event.preventDefault();

  showDashboardSection(
    target
  );

  closeMobileSidebar();

  if (
    window.location.hash !==
    `#${target}`
  ) {
    history.replaceState(
      null,
      "",
      `#${target}`
    );
  }
}


/*
  GET NAVIGATION TARGET
*/

function getNavigationTarget(
  element
) {
  if (!element) {
    return null;
  }

  let target =
    element.dataset.page ||
    element.dataset.section ||
    element.getAttribute("href");

  if (!target) {
    return null;
  }

  target =
    String(target)
      .trim()
      .replace(/^#/, "")
      .replace(
        /^section-/,
        ""
      );

  return normalizeSectionName(
    target
  );
}


/*
  NORMALIZE SECTION NAME
*/

function normalizeSectionName(
  name
) {
  if (!name) {
    return null;
  }

  const value =
    String(name)
      .trim()
      .toLowerCase();

  const aliases = {
    home: "dashboard",
    index: "dashboard",
    main: "dashboard",

    clearances: "clearance",
    clearance: "clearance",

    documents: "documents",
    document: "documents",

    notification: "notifications",
    notifications: "notifications",

    announcement: "announcements",
    announcements: "announcements",

    activity: "history",
    activities: "history",
    "activity-log": "history",
    "activity-logs": "history",

    history: "history",

    profile: "profile",

    settings: "settings",

    help: "help"
  };

  return (
    aliases[value] ||
    value
  );
}


/*
  SHOW DASHBOARD SECTION
*/

function showDashboardSection(
  sectionName
) {
  const normalized =
    normalizeSectionName(
      sectionName
    );

  if (!normalized) {
    return;
  }

  const sections =
    Array.from(
      document.querySelectorAll(
        ".dashboard-section"
      )
    );

  if (!sections.length) {
    return;
  }

  let targetSection = null;

  for (
    const section of sections
  ) {
    const candidates = [
      section.dataset.section,
      section.dataset.page,
      section.id
    ]
      .filter(Boolean)
      .map(
        normalizeSectionName
      );

    if (
      candidates.includes(
        normalized
      ) ||
      section.id ===
        normalized ||
      section.id ===
        `section-${normalized}`
    ) {
      targetSection =
        section;

      break;
    }
  }

  if (!targetSection) {
    console.warn(
      `Dashboard section "${normalized}" was not found.`
    );

    return;
  }

  sections.forEach(
    (section) => {
      const active =
        section ===
        targetSection;

      section.classList.toggle(
        "active",
        active
      );

      section.style.display =
        active
          ? ""
          : "none";
    }
  );

  const navigationItems =
    document.querySelectorAll(
      ".nav-item, [data-page], [data-section]"
    );

  navigationItems.forEach(
    (item) => {
      const itemTarget =
        getNavigationTarget(
          item
        );

      item.classList.toggle(
        "active",
        itemTarget ===
          normalized
      );
    }
  );

  updatePageHeading(
    normalized
  );
}


/*
  UPDATE PAGE HEADING
*/

function updatePageHeading(
  section
) {
  if (
    elements.pageHeading
  ) {
    const headings = {
      dashboard:
        "Dashboard",

      profile:
        "My Profile",

      clearance:
        "Clearance",

      documents:
        "Documents",

      notifications:
        "Notifications",

      announcements:
        "Announcements",

      history:
        "History",

      help:
        "Help",

      settings:
        "Settings"
    };

    elements.pageHeading.textContent =
      headings[section] ||
      formatStatus(section);
  }

  if (
    elements.pageSubtitle
  ) {
    const subtitles = {
      dashboard:
        "Welcome to your student dashboard.",

      profile:
        "View your student information.",

      clearance:
        "Manage and track your clearance requirements.",

      documents:
        "View your clearance document requirements.",

      notifications:
        "View your latest notifications.",

      announcements:
        "View institution announcements.",

      history:
        "View your clearance activity history.",

      help:
        "Get help with your clearance.",

      settings:
        "Manage your account settings."
    };

    elements.pageSubtitle.textContent =
      subtitles[section] ||
      "";
  }
}


/*
  MOBILE SIDEBAR
*/

function setupMobileSidebar() {
  const button =
    elements.mobileMenuButton;

  const sidebar =
    elements.sidebar;

  const overlay =
    elements.sidebarOverlay;

  if (button) {
    button.addEventListener(
      "click",
      (event) => {
        event.preventDefault();
        toggleMobileSidebar();
      }
    );
  }

  if (overlay) {
    overlay.addEventListener(
      "click",
      () => {
        closeMobileSidebar();
      }
    );
  }

  document.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key ===
        "Escape"
      ) {
        closeMobileSidebar();
        closeModal();
        closeLogoutModal();
      }
    }
  );
}


/*
  TOGGLE MOBILE SIDEBAR
*/

function toggleMobileSidebar() {
  const sidebar =
    elements.sidebar;

  const overlay =
    elements.sidebarOverlay;

  const button =
    elements.mobileMenuButton;

  if (!sidebar) {
    return;
  }

  const isOpen =
    sidebar.classList.contains(
      "open"
    );

  if (isOpen) {
    closeMobileSidebar();

    return;
  }

  sidebar.classList.add(
    "open"
  );

  if (overlay) {
    overlay.classList.add(
      "active"
    );
  }

  document.body.classList.add(
    "sidebar-open"
  );

  if (button) {
    button.setAttribute(
      "aria-expanded",
      "true"
    );

    button.setAttribute(
      "aria-label",
      "Close menu"
    );
  }
}


/*
  CLOSE MOBILE SIDEBAR
*/

function closeMobileSidebar() {
  if (
    elements.sidebar
  ) {
    elements.sidebar.classList.remove(
      "open"
    );
  }

  if (
    elements.sidebarOverlay
  ) {
    elements.sidebarOverlay.classList.remove(
      "active"
    );
  }

  document.body.classList.remove(
    "sidebar-open"
  );

  if (
    elements.mobileMenuButton
  ) {
    elements.mobileMenuButton.setAttribute(
      "aria-expanded",
      "false"
    );

    elements.mobileMenuButton.setAttribute(
      "aria-label",
      "Open menu"
    );
  }
}


/*
  DASHBOARD ACTION BUTTONS
*/

function setupDashboardButtons() {
  if (
    elements.refreshClearanceButton
  ) {
    elements.refreshClearanceButton.addEventListener(
      "click",
      async () => {
        await refreshDashboard();
      }
    );
  }

  if (
    elements.refreshDocumentsButton
  ) {
    elements.refreshDocumentsButton.addEventListener(
      "click",
      async () => {
        await refreshDashboard();
      }
    );
  }

  if (
    elements.markNotificationsReadButton
  ) {
    elements.markNotificationsReadButton.addEventListener(
      "click",
      async () => {
        await markAllNotificationsRead();
      }
    );
  }

  if (
    elements.clearanceGuideButton
  ) {
    elements.clearanceGuideButton.addEventListener(
      "click",
      openClearanceGuide
    );
  }

  if (
    elements.contactSupportButton
  ) {
    elements.contactSupportButton.addEventListener(
      "click",
      openContactSupport
    );
  }

  if (
    elements.faqButton
  ) {
    elements.faqButton.addEventListener(
      "click",
      openFaq
    );
  }

  if (
    elements.changePasswordButton
  ) {
    elements.changePasswordButton.addEventListener(
      "click",
      changeStudentPassword
    );
  }

  if (
    elements.settingsLogoutButton
  ) {
    elements.settingsLogoutButton.addEventListener(
      "click",
      openLogoutModal
    );
  }

  if (
    elements.retryDashboardButton
  ) {
    elements.retryDashboardButton.addEventListener(
      "click",
      refreshDashboard
    );
  }

  if (
    elements.returnToLoginButton
  ) {
    elements.returnToLoginButton.addEventListener(
      "click",
      redirectToLogin
    );
  }
}


/*
  GENERAL DASHBOARD ACTIONS
*/

function setupDashboardActions() {
  document.addEventListener(
    "click",
    async (event) => {
      const button =
        event.target.closest(
          "[data-action]"
        );

      if (!button) {
        return;
      }

      const action =
        button.dataset.action;

      switch (action) {
        case "refresh":
          event.preventDefault();
          await refreshDashboard();
          break;

        case "mobile-menu":
          event.preventDefault();
          toggleMobileSidebar();
          break;

        case "notifications":
        case "notification":
          event.preventDefault();
          showDashboardSection(
            "notifications"
          );
          break;

        case "profile":
          event.preventDefault();
          showDashboardSection(
            "profile"
          );
          break;

        case "settings":
          event.preventDefault();
          showDashboardSection(
            "settings"
          );
          break;

        case "help":
          event.preventDefault();
          showDashboardSection(
            "help"
          );
          break;

        case "clearance":
        case "clearances":
          event.preventDefault();
          showDashboardSection(
            "clearance"
          );
          break;

        case "documents":
        case "document":
          event.preventDefault();
          showDashboardSection(
            "documents"
          );
          break;

        case "history":
        case "activity":
        case "activities":
          event.preventDefault();
          showDashboardSection(
            "history"
          );
          break;

        case "view-clearance":
          event.preventDefault();
          viewClearance(
            button.dataset.id
          );
          break;

        case "submit-document":
          event.preventDefault();

          if (
            button.dataset.confirmSubmit ===
            "true"
          ) {
            await submitDocumentTask(
              button.dataset.id,
              button.dataset.clearanceId ||
                null
            );

            closeModal();

            return;
          }

          openDocumentSubmission(
            button.dataset.id,
            button.dataset.clearanceId ||
              null
          );

          break;

        case "logout":
          event.preventDefault();
          openLogoutModal();
          break;

        default:
          break;
      }
    }
  );
}


/*
  NOTIFICATION BUTTON
*/

function setupNotificationButton() {
  document.addEventListener(
    "click",
    (event) => {
      const button =
        event.target.closest(
          ".notification-button, " +
          ".notification-icon, " +
          "[data-notifications]"
        );

      if (!button) {
        return;
      }

      event.preventDefault();

      showDashboardSection(
        "notifications"
      );
    }
  );
}


/*
  LOGOUT SETUP
*/

function setupLogout() {
  document.addEventListener(
    "click",
    (event) => {
      const button =
        event.target.closest(
          '[data-action="logout"], .logout-button'
        );

      if (!button) {
        return;
      }

      event.preventDefault();

      openLogoutModal();
    }
  );

  if (
    elements.confirmLogoutButton
  ) {
    elements.confirmLogoutButton.addEventListener(
      "click",
      logoutStudent
    );
  }

  if (
    elements.cancelLogoutButton
  ) {
    elements.cancelLogoutButton.addEventListener(
      "click",
      closeLogoutModal
    );
  }

  if (
    elements.logoutModalClose
  ) {
    elements.logoutModalClose.addEventListener(
      "click",
      closeLogoutModal
    );
  }
}


/*
  OPEN LOGOUT MODAL
*/

function openLogoutModal() {
  if (
    !elements.logoutModal
  ) {
    logoutStudent();
    return;
  }

  elements.logoutModal.classList.add(
    "active"
  );

  elements.logoutModal.style.display =
    "flex";

  document.body.classList.add(
    "modal-open"
  );
}


/*
  CLOSE LOGOUT MODAL
*/

function closeLogoutModal() {
  if (
    !elements.logoutModal
  ) {
    return;
  }

  elements.logoutModal.classList.remove(
    "active"
  );

  elements.logoutModal.style.display =
    "none";

  document.body.classList.remove(
    "modal-open"
  );
}


/*
  LOGOUT
*/

async function logoutStudent() {
  try {
    if (
      elements.confirmLogoutButton
    ) {
      elements.confirmLogoutButton.disabled =
        true;
    }

    await signOut(auth);

    window.location.href =
      "login.html";
  } catch (error) {
    console.error(
      "Logout error:",
      error
    );

    if (
      elements.confirmLogoutButton
    ) {
      elements.confirmLogoutButton.disabled =
        false;
    }

    showToast(
      getFirebaseErrorMessage(
        error
      ),
      "error"
    );
  }
}


/*
  REDIRECT TO LOGIN
*/

function redirectToLogin() {
  window.location.href =
    "login.html";
}


/*
  REFRESH DASHBOARD
*/

async function refreshDashboard() {
  if (!currentUser) {
    redirectToLogin();
    return;
  }

  showLoading(true);

  try {
    await loadStudentDashboard();

    showToast(
      "Dashboard refreshed successfully.",
      "success"
    );
  } catch (error) {
    console.error(
      "Dashboard refresh error:",
      error
    );

    showToast(
      getFirebaseErrorMessage(
        error
      ),
      "error"
    );
  } finally {
    showLoading(false);
  }
}

/*
  LOADING
*/

function showLoading(show) {
  if (
    elements.dashboardLoading
  ) {
    elements.dashboardLoading.style.display =
      show
        ? ""
        : "none";
  }
}


/*
  PAGE ERROR
*/

function showPageError(
  message
) {
  if (
    elements.pageError
  ) {
    elements.pageError.style.display =
      "";

    setText(
      elements.pageErrorMessage,
      message
    );
  }

  if (
    elements.dashboardContent
  ) {
    elements.dashboardContent.classList.add(
      "has-page-error"
    );
  }
}


/*
  HIDE PAGE ERROR
*/

function hidePageError() {
  if (
    elements.pageError
  ) {
    elements.pageError.style.display =
      "none";
  }

  if (
    elements.dashboardContent
  ) {
    elements.dashboardContent.classList.remove(
      "has-page-error"
    );
  }
}


/*
  ANNOUNCEMENTS

  The feature remains disabled until the
  announcement backend is implemented.
*/

function disableAnnouncementsFeature() {
  const announcementElements =
    document.querySelectorAll(
      "[data-page='announcements'], " +
      "[data-section='announcements'], " +
      "[href='#announcements']"
    );

  announcementElements.forEach(
    (element) => {
      element.style.display =
        "none";
    }
  );
}


/*
  MODAL SETUP
*/

function setupModal() {
  if (
    elements.modalCloseButton
  ) {
    elements.modalCloseButton.addEventListener(
      "click",
      closeModal
    );
  }

  if (
    elements.modalOverlay
  ) {
    elements.modalOverlay.addEventListener(
      "click",
      (event) => {
        if (
          event.target ===
          elements.modalOverlay
        ) {
          closeModal();
        }
      }
    );
  }

  document.addEventListener(
    "click",
    (event) => {
      const closeButton =
        event.target.closest(
          "[data-modal-close]"
        );

      if (closeButton) {
        event.preventDefault();
        closeModal();
      }
    }
  );
}


/*
  OPEN GENERAL MODAL

  The modal HTML already exists in the
  new student-dashboard.html, so we fill
  its separate fields instead of replacing
  the whole modal.
*/

function openModal({
  title = "",
  subtitle = "",
  body = "",
  footer = ""
} = {}) {
  if (
    !elements.modalOverlay
  ) {
    showToast(
      "This action is not available right now.",
      "error"
    );

    return;
  }

  setText(
    elements.modalTitle,
    title
  );

  setText(
    elements.modalSubtitle,
    subtitle
  );

  if (
    elements.modalBody
  ) {
    elements.modalBody.innerHTML =
      body;
  }

  if (
    elements.modalFooter
  ) {
    elements.modalFooter.innerHTML =
      footer;
  }

  elements.modalOverlay.classList.add(
    "active"
  );

  elements.modalOverlay.style.display =
    "flex";

  document.body.classList.add(
    "modal-open"
  );
}


/*
  CLOSE GENERAL MODAL
*/

function closeModal() {
  if (
    !elements.modalOverlay
  ) {
    return;
  }

  elements.modalOverlay.classList.remove(
    "active"
  );

  elements.modalOverlay.style.display =
    "none";

  if (
    elements.modalBody
  ) {
    elements.modalBody.innerHTML =
      "";
  }

  if (
    elements.modalFooter
  ) {
    elements.modalFooter.innerHTML =
      "";
  }

  document.body.classList.remove(
    "modal-open"
  );
}


/*
  VIEW CLEARANCE
*/

function viewClearance(
  clearanceId
) {
  const clearance =
    findClearance(
      clearanceId
    );

  if (!clearance) {
    showToast(
      "Clearance information could not be found.",
      "error"
    );

    return;
  }

  const requirements =
    getRequirementsForClearance(
      clearance
    );

  const completed =
    requirements.filter(
      (documentItem) => {
        const task =
          findStudentTask(
            documentItem.id,
            clearance.id
          );

        return (
          task &&
          isCompletedStatus(
            getRecordStatus(task)
          )
        );
      }
    ).length;

  const percentage =
    requirements.length > 0
      ? Math.round(
          (completed /
            requirements.length) *
          100
        )
      : 0;

  openModal({
    title:
      firstValue(
        clearance.title,
        "Clearance"
      ),

    subtitle:
      firstValue(
        clearance.session,
        "Clearance Details"
      ),

    body: `
      <div class="clearance-details">

        <p>
          ${escapeHtml(
            firstValue(
              clearance.description,
              "No description provided."
            )
          )}
        </p>

        <p>
          <strong>Session:</strong>
          ${escapeHtml(
            firstValue(
              clearance.session
            )
          )}
        </p>

        <p>
          <strong>Start Date:</strong>
          ${escapeHtml(
            firstValue(
              clearance.startDate
            )
          )}
        </p>

        <p>
          <strong>End Date:</strong>
          ${escapeHtml(
            firstValue(
              clearance.endDate
            )
          )}
        </p>

        <p>
          <strong>Progress:</strong>
          ${percentage}%
        </p>

        <p>
          <strong>Requirements:</strong>
          ${requirements.length}
        </p>

      </div>
    `,

    footer: `
      <button
        type="button"
        class="btn btn-secondary"
        data-modal-close
      >
        Close
      </button>
    `
  });
}


/*
  TOAST
*/

function showToast(
  message,
  type = "info"
) {
  let container =
    elements.toastContainer;

  if (!container) {
    container =
      document.createElement(
        "div"
      );

    container.className =
      "toast-container";

    document.body.appendChild(
      container
    );

    elements.toastContainer =
      container;
  }

  const toast =
    document.createElement(
      "div"
    );

  toast.className =
    `toast toast-${type}`;

  toast.innerHTML = `
    <div class="toast-message">
      ${escapeHtml(message)}
    </div>
  `;

  container.appendChild(
    toast
  );

  requestAnimationFrame(
    () => {
      toast.classList.add(
        "show"
      );
    }
  );

  setTimeout(
    () => {
      toast.classList.remove(
        "show"
      );

      setTimeout(
        () => {
          toast.remove();
        },
        300
      );
    },
    3500
  );
}


/*
  FIREBASE ERROR MESSAGE
*/

function getFirebaseErrorMessage(
  error
) {
  if (!error) {
    return "An unexpected error occurred.";
  }

  switch (error.code) {
    case "permission-denied":
      return "You do not have permission to access this information.";

    case "unauthenticated":
      return "Your session has expired. Please login again.";

    case "unavailable":
      return "The service is temporarily unavailable. Please try again.";

    case "network-request-failed":
      return "Network connection failed. Please check your internet connection.";

    case "not-found":
      return "The requested information was not found.";

    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "The current password is incorrect.";

    case "auth/weak-password":
      return "The new password is too weak.";

    default:
      return (
        error.message ||
        "An unexpected error occurred."
      );
  }
}


/*
  TIMESTAMP VALUE
*/

function getTimestampValue(
  timestamp
) {
  if (!timestamp) {
    return 0;
  }

  if (
    typeof timestamp.toMillis ===
    "function"
  ) {
    return timestamp.toMillis();
  }

  if (
    typeof timestamp.toDate ===
    "function"
  ) {
    return timestamp
      .toDate()
      .getTime();
  }

  if (
    timestamp instanceof Date
  ) {
    return timestamp.getTime();
  }

  if (
    typeof timestamp ===
    "number"
  ) {
    return timestamp;
  }

  const parsed =
    new Date(
      timestamp
    ).getTime();

  return Number.isNaN(parsed)
    ? 0
    : parsed;
}


/*
  FORMAT TIMESTAMP
*/

function formatTimestamp(
  timestamp
) {
  const value =
    getTimestampValue(
      timestamp
    );

  if (!value) {
    return "Date unavailable";
  }

  try {
    return new Intl.DateTimeFormat(
      undefined,
      {
        dateStyle:
          "medium",

        timeStyle:
          "short"
      }
    ).format(
      new Date(value)
    );
  } catch {
    return new Date(
      value
    ).toLocaleString();
  }
}


/*
  FORMAT STATUS
*/

function formatStatus(
  status
) {
  if (!status) {
    return "Pending";
  }

  return String(status)
    .replace(
      /[-_]/g,
      " "
    )
    .replace(
      /\b\w/g,
      (letter) =>
        letter.toUpperCase()
    );
}


/*
  HTML ESCAPE
*/

function escapeHtml(
  value
) {
  if (
    value === undefined ||
    value === null
  ) {
    return "";
  }

  return String(value)
    .replace(
      /&/g,
      "&amp;"
    )
    .replace(
      /</g,
      "&lt;"
    )
    .replace(
      />/g,
      "&gt;"
    )
    .replace(
      /"/g,
      "&quot;"
    )
    .replace(
      /'/g,
      "&#039;"
    );
}


/*
  ATTRIBUTE ESCAPE
*/

function escapeAttribute(
  value
) {
  return escapeHtml(
    value
  );
}


/*
  HANDLE INITIAL HASH
*/

function handleInitialHash() {
  const hash =
    window.location.hash
      .replace(
        /^#/,
        ""
      )
      .trim();

  if (hash) {
    showDashboardSection(
      hash
    );

    return;
  }

  showDashboardSection(
    "dashboard"
  );
}


/*
  BROWSER BACK/FORWARD
*/

window.addEventListener(
  "hashchange",
  () => {
    const hash =
      window.location.hash
        .replace(
          /^#/,
          ""
        );

    if (hash) {
      showDashboardSection(
        hash
      );
    }
  }
);


/*
  START DASHBOARD
*/

if (
  document.readyState ===
  "loading"
) {
  document.addEventListener(
    "DOMContentLoaded",
    () => {
      initializeDashboard();

      setTimeout(
        handleInitialHash,
        100
      );
    }
  );
} else {
  initializeDashboard();

  setTimeout(
    handleInitialHash,
    100
  );
}


/*
  EXPOSE USEFUL FUNCTIONS

  This also supports any existing inline
  handlers in the HTML.
*/

window.showDashboardSection =
  showDashboardSection;

window.toggleMobileSidebar =
  toggleMobileSidebar;

window.closeMobileSidebar =
  closeMobileSidebar;

window.closeModal =
  closeModal;

window.refreshDashboard =
  refreshDashboard;

window.logoutStudent =
  logoutStudent;

window.viewClearance =
  viewClearance;

window.openDocumentSubmission =
  openDocumentSubmission;

window.submitDocumentTask =
  submitDocumentTask;

window.markAllNotificationsRead =
  markAllNotificationsRead;