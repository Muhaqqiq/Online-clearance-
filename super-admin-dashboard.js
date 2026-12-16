// =====================================================
// ONLINE CLEARANCE MANAGEMENT SYSTEM
// SUPER ADMIN DASHBOARD
//
// MULTI-INSTITUTION ARCHITECTURE
//
// Every institution-specific operation is restricted
// to the logged-in Super Admin's institutionId.
//
// Platform Super Admin is intentionally NOT implemented.
// =====================================================
// =====================================================
// FIRESTORE IMPORTS
// =====================================================
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  updateDoc,
  addDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";
// ========================================// FIREBASE AUTH IMPORTS
// =====================================================
import {
  getAuth,
  onAuthStateChanged,
  signOut,
  updateProfile,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  createUserWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
// =====================================================

// Testing//
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// FIREBASE CONFIG
// =====================================================
import {
  auth,
  db,
  firebaseConfig
} from "./firebase-config.js";

// FIREBASE APP IMPORT
// =====================================================
import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";

// =====================================================
// SECONDARY FIREBASE AUTH
// USED TO CREATE OFFICER ACCOUNTS
// WITHOUT LOGGING OUT SUPER ADMIN
// =====================================================

const officerCreationApp =
  initializeApp(
    firebaseConfig,
    "OfficerCreationApp"
  );

const secondaryAuth =
  getAuth(officerCreationApp);
  
  
// =====================================================
// COLLECTION NAMES
// =====================================================
const INSTITUTIONS_COLLECTION =
  "institutions";

const USERS_COLLECTION =
  "users";

const STUDENTS_COLLECTION =
  "students";

const STUDENT_VERIFICATION_COLLECTION =
  "studentVerifications";

const OFFICERS_COLLECTION =
  "officers";

const FACULTIES_COLLECTION =
  "faculties";

const DEPARTMENTS_COLLECTION =
  "departments";

const PROGRAMMES_COLLECTION =
  "programmes";

const DOCUMENTS_COLLECTION =
  "clearanceDocuments";

const CLEARANCE_COLLECTION =
  "clearances";

const SETTINGS_COLLECTION =
  "institutionSettings";

const ACTIVITY_COLLECTION =
  "activityLogs";
// =====================================================
// APPLICATION STATE
// =====================================================
let currentUser = null;
let currentAdmin = null;
let currentInstitution = null;
let currentSection = "dashboard";
let students = [];
let officers = [];
let faculties = [];
let departments = [];
let programmes = [];
let documents = [];
let clearances = [];
let superAdmins = [];
let activities = [];
// =====================================================
// CLEARANCE SELECTION STATE
// =====================================================

let clearanceFaculties = [];
let clearanceDepartments = [];
let clearanceProgrammes = [];

// =====================================================
// DOM ELEMENTS
// =====================================================
const dashboardLoading =
  document.getElementById(
    "dashboardLoading"
  );
const dashboardMessage =
  document.getElementById(
    "dashboardMessage"
  );
const sidebar =
  document.getElementById(
    "sidebar"
  );
const mobileOverlay =
  document.getElementById(
    "mobileOverlay"
  );
const mobileMenuButton =
  document.getElementById(
    "mobileMenuButton"
  );
const logoutButton =
  document.getElementById(
    "logoutButton"
  );
const pageTitle =
  document.getElementById(
    "pageTitle"
  );
const currentYear =
  document.getElementById(
    "currentYear"
  );
// =====================================================
// PAGE YEAR
// =====================================================
if (currentYear) {
  currentYear.textContent =
    new Date().getFullYear();
}
// =====================================================
// MESSAGE SYSTEM
// =====================================================
//
// This function is used for success, error,
// warning and information messages.
//
// It does NOT show the old "coming soon"
// placeholder messages.
// =====================================================
function showMessage(
  message,
  type = "info"
) {
  if (!dashboardMessage) {
    return;
  }
  dashboardMessage.textContent =
    message;
  dashboardMessage.className =
    `dashboard-message ${type}`;
}
function hideMessage() {
  if (!dashboardMessage) {
    return;
  }
  dashboardMessage.textContent =
    "";
  dashboardMessage.className =
    "dashboard-message hidden";
}

// =====================================================
// AUTHENTICATION STATE
// =====================================================
onAuthStateChanged(
  auth,
  async user => {
    if (!user) {
      window.location.href =
        "login.html";
      return;
    }
    currentUser =
      user;
    try {
      await initializeDashboard();
    } catch (error) {
      console.error(
        "Dashboard initialization failed:",
        error
      );
      showMessage(
        getFirebaseErrorMessage(error),
        "error"
      );
    } finally {
      hideDashboardLoading();
    }
  }
);
// =====================================================
// INITIALIZE DASHBOARD
// =====================================================
async function initializeDashboard() {
  if (!currentUser) {
    return;
  }
  // ---------------------------------------------------
  // LOAD LOGGED-IN USER PROFILE
  // ---------------------------------------------------
  const userRef =
    doc(
      db,
      USERS_COLLECTION,
      currentUser.uid
    );
  const userSnapshot =
    await getDoc(
      userRef
    );
  if (!userSnapshot.exists()) {
    await signOut(auth);
    window.location.href =
      "login.html";
    return;
  }
  currentAdmin = {
    uid:
      currentUser.uid,
    ...userSnapshot.data()
  };
  // ---------------------------------------------------
  // VERIFY SUPER ADMIN ROLE
  // ---------------------------------------------------
  if (
    currentAdmin.role !==
    "super_admin"
  ) {
    console.error(
      "Unauthorized dashboard access."
    );
    await signOut(auth);
    window.location.href =
      "login.html";
    return;
  }
  // ---------------------------------------------------
  // VERIFY INSTITUTION ID
  // ---------------------------------------------------
  const institutionId =
    currentAdmin.institutionId;
  if (!institutionId) {
    throw new Error(
      "INSTITUTION_ID_MISSING"
    );
  }
  // ---------------------------------------------------
  // LOAD INSTITUTION
  // ---------------------------------------------------
  const institutionRef =
    doc(
      db,
      INSTITUTIONS_COLLECTION,
      institutionId
    );
  const institutionSnapshot =
    await getDoc(
      institutionRef
    );
  if (
    !institutionSnapshot.exists()
  ) {
    throw new Error(
      "INSTITUTION_NOT_FOUND"
    );
  }
  currentInstitution = {
    id:
      institutionSnapshot.id,
    ...institutionSnapshot.data()
  };
  // ---------------------------------------------------
  // APPLY INSTITUTION BRANDING
  // ---------------------------------------------------
  applyInstitutionBranding();
  // ---------------------------------------------------
  // UPDATE ADMIN INTERFACE
  // ---------------------------------------------------
  updateAdminInterface();
  // ---------------------------------------------------
  // LOAD DASHBOARD DATA
  // ---------------------------------------------------
  //
  // Promise.allSettled() is intentionally used so that
  // failure of one optional collection does not prevent
  // the entire dashboard from opening.
  // ---------------------------------------------------
  await Promise.allSettled([
    loadStudents(),
    loadOfficers(),
    loadFaculties(),
    loadDepartments(),
    loadProgrammes(),
    loadDocuments(),
    loadClearances(),
    loadSuperAdmins(),
    loadActivities()
  ]);
  // ---------------------------------------------------
  // UPDATE STATISTICS
  // ---------------------------------------------------
  updateStatistics();
  // ---------------------------------------------------
  // SETUP UI EVENTS
  // ---------------------------------------------------
  setupNavigation();
  setupHeaderEvents();
  setupDashboardActions();
  // ---------------------------------------------------
  // DEFAULT SECTION
  // ---------------------------------------------------
  navigateToSection(
    "dashboard"
  );
}
// =====================================================
// INSTITUTION BRANDING
// =====================================================
function applyInstitutionBranding() {
  if (!currentInstitution) {
    return;
  }
  const primary =
    currentInstitution.primaryColor ||
    "#0F2D6B";
  const secondary =
    currentInstitution.secondaryColor ||
    "#D4AF37";
  // ---------------------------------------------------
  // CSS VARIABLES
  // ---------------------------------------------------
  document.documentElement
    .style
    .setProperty(
      "--primary",
      primary
    );
  document.documentElement
    .style
    .setProperty(
      "--secondary",
      secondary
    );
  document.documentElement
    .style
    .setProperty(
      "--primary-dark",
      darkenColor(
        primary,
        18
      )
    );
  // ---------------------------------------------------
  // BROWSER THEME COLOR
  // ---------------------------------------------------
  const themeColor =
    document.getElementById(
      "themeColor"
    );
  if (themeColor) {
    themeColor.content =
      primary;
  }
  // ---------------------------------------------------
  // INSTITUTION DETAILS
  // ---------------------------------------------------
  const institutionName =
    currentInstitution.name ||
    "Institution";
  const shortName =
    currentInstitution.shortName ||
    "";
  const logo =
    currentInstitution.logoUrl ||
    "logo.png";
  // ---------------------------------------------------
  // LOGOS
  // ---------------------------------------------------
  setImage(
    "sidebarInstitutionLogo",
    logo,
    institutionName
  );
  setImage(
    "welcomeInstitutionLogo",
    logo,
    institutionName
  );
  setImage(
    "settingsInstitutionLogo",
    logo,
    institutionName
  );
  // ---------------------------------------------------
  // TEXT
  // ---------------------------------------------------
  setText(
    "sidebarInstitutionName",
    institutionName
  );
  setText(
    "headerInstitutionShortName",
    shortName ||
    institutionName
  );
  setText(
    "footerInstitutionName",
    institutionName
  );
  setText(
    "settingsInstitutionName",
    institutionName
  );
  setText(
    "settingsInstitutionShortName",
    shortName
  );
  // ---------------------------------------------------
  // COLORS
  // ---------------------------------------------------
  setText(
    "primaryColorText",
    primary.toUpperCase()
  );
  setText(
    "secondaryColorText",
    secondary.toUpperCase()
  );
  const primaryColorBox =
    document.getElementById(
      "primaryColorBox"
    );
  const secondaryColorBox =
    document.getElementById(
      "secondaryColorBox"
    );
  if (primaryColorBox) {
    primaryColorBox.style.background =
      primary;
  }
  if (secondaryColorBox) {
    secondaryColorBox.style.background =
      secondary;
  }
}
// =====================================================
// SAFE IMAGE SETTER
// =====================================================
function setImage(
  id,
  src,
  alt = ""
) {
  const image =
    document.getElementById(
      id
    );
  if (!image) {
    return;
  }
  image.src =
    src;
  image.alt =
    alt;
  image.onerror =
    () => {
      if (
        image.src.endsWith(
          "logo.png"
        )
      ) {
        return;
      }
      image.src =
        "logo.png";
    };
}
// =====================================================
// SAFE TEXT SETTER
// =====================================================
function setText(
  id,
  value
) {
  const element =
    document.getElementById(
      id
    );
  if (element) {
    element.textContent =
      value || "";
  }
}
// =====================================================
// DARKEN COLOR
// =====================================================
function darkenColor(
  hex,
  amount
) {
  let color =
    String(hex || "")
      .replace(
        "#",
        ""
      );
  if (
    color.length === 3
  ) {
    color =
      color
        .split("")
        .map(
          character =>
            character +
            character
        )
        .join("");
  }
  if (
    !/^[0-9a-fA-F]{6}$/.test(
      color
    )
  ) {
    return "#0A2050";
  }
  const number =
    parseInt(
      color,
      16
    );
  const red =
    Math.max(
      0,
      (number >> 16) -
      amount
    );
  const green =
    Math.max(
      0,
      ((number >> 8) & 0xFF) -
      amount
    );
  const blue =
    Math.max(
      0,
      (number & 0xFF) -
      amount
    );
  return (
    "#" +
    (
      (red << 16) |
      (green << 8) |
      blue
    )
      .toString(16)
      .padStart(
        6,
        "0"
      )
  );
}
// =====================================================
// ADMIN INTERFACE
// =====================================================
function updateAdminInterface() {
  if (!currentAdmin) {
    return;
  }
  const name =
    currentAdmin.fullName ||
    "Super Admin";
  const email =
    currentAdmin.email ||
    currentUser?.email ||
    "";
  const access =
    currentAdmin.superAdminType ||
    "standard_control";
  // ---------------------------------------------------
  // HEADER
  // ---------------------------------------------------
  setText(
    "headerAdminName",
    name
  );
  setText(
    "welcomeAdminName",
    name
  );
  // ---------------------------------------------------
  // PROFILE
  // ---------------------------------------------------
  setText(
    "profileFullName",
    name
  );
  setText(
    "profileEmail",
    email
  );
  setText(
    "profileInstitution",
    currentInstitution?.name ||
    ""
  );
  setText(
    "profileAccessLevel",
    formatAccessLevel(
      access
    )
  );
  setText(
    "profileRole",
    access === "full_control"
      ? "Full-Control Super Admin"
      : "Standard-Control Super Admin"
  );
  // ---------------------------------------------------
  // AVATAR INITIALS
  // ---------------------------------------------------
  const initials =
    getInitials(
      name
    );
  setText(
    "headerProfileAvatar",
    initials
  );
  setText(
    "profileAvatar",
    initials
  );
}
// =====================================================
// ACCESS LEVEL FORMATTER
// =====================================================
function formatAccessLevel(
  value
) {
  if (
    value ===
    "full_control"
  ) {
    return "Full Control";
  }
  return "Standard Control";
}
// =====================================================
// INITIALS
// =====================================================
function getInitials(
  name
) {
  return String(
    name || "SA"
  )
    .trim()
    .split(/\s+/)
    .slice(
      0,
      2
    )
    .map(
      word =>
        word[0]?.toUpperCase()
    )
    .join("") ||
    "SA";
}
// =====================================================
// LOAD STUDENTS
// =====================================================
async function loadStudents() {
  if (!currentInstitution) return;

  try {
    const studentsQuery = query(
      collection(db, STUDENTS_COLLECTION),
      where(
        "institutionId",
        "==",
        currentInstitution.id
      )
    );

    const snapshot =
      await getDocs(studentsQuery);

    students = [];

    snapshot.forEach(studentDoc => {
      students.push({
        id: studentDoc.id,
        ...studentDoc.data()
      });
    });

    students.sort((a, b) =>
      String(a.fullName || "")
        .localeCompare(
          String(b.fullName || "")
        )
    );

    renderStudents(students);

    setupStudentSearch();

  } catch (error) {
    console.error(
      "Failed to load students:",
      error
    );

    students = [];

    renderStudents([]);

    showMessage(
      getFirebaseErrorMessage(error),
      "error"
    );
  }
}

// =====================================================
// LOAD OFFICERS
// =====================================================
async function loadOfficers() {
  if (!currentInstitution) {
    return;
  }
  try {
    const officersQuery =
      query(
        collection(
          db,
          OFFICERS_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        )
      );
    const snapshot =
      await getDocs(
        officersQuery
      );
    officers = [];
    snapshot.forEach(
      item => {
        officers.push({
          id:
            item.id,
          ...item.data()
        });
      }
    );
    renderOfficers(
      officers
    );
  } catch (error) {
    console.error(
      "Failed to load officers:",
      error
    );
    officers = [];
  }
}
// =====================================================
// LOAD FACULTIES
// =====================================================
async function loadFaculties() {
  if (!currentInstitution) {
    return;
  }
  try {
    const facultiesQuery =
      query(
        collection(
          db,
          FACULTIES_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        )
      );
    const snapshot =
      await getDocs(
        facultiesQuery
      );
    faculties = [];
    snapshot.forEach(
      item => {
        faculties.push({
          id:
            item.id,
          ...item.data()
        });
      }
    );
    renderFaculties(
      faculties
    );
  } catch (error) {
    console.error(
      "Failed to load faculties:",
      error
    );
    faculties = [];
  }
}
// =====================================================
// LOAD DEPARTMENTS
// =====================================================
async function loadDepartments() {
  if (!currentInstitution) {
    return;
  }
  try {
    const departmentsQuery =
      query(
        collection(
          db,
          DEPARTMENTS_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        )
      );
    const snapshot =
      await getDocs(
        departmentsQuery
      );
    departments = [];
    snapshot.forEach(
      item => {
        departments.push({
          id:
            item.id,
          ...item.data()
        });
      }
    );
    renderDepartments(
      departments
    );
  } catch (error) {
    console.error(
      "Failed to load departments:",
      error
    );
    departments = [];
  }
}
// =====================================================
// LOAD PROGRAMMES
// =====================================================
async function loadProgrammes() {
  if (!currentInstitution) {
    return;
  }
  try {
    const programmesQuery =
      query(
        collection(
          db,
          PROGRAMMES_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        )
      );
    const snapshot =
      await getDocs(
        programmesQuery
      );
    programmes = [];
    snapshot.forEach(
      item => {
        programmes.push({
          id:
            item.id,
          ...item.data()
        });
      }
    );
    renderProgrammes(
      programmes
    );
  } catch (error) {
    console.error(
      "Failed to load programmes:",
      error
    );
    programmes = [];
  }
}
// =====================================================
// LOAD DOCUMENT REQUIREMENTS
// =====================================================
async function loadDocuments() {
  if (!currentInstitution) {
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
          currentInstitution.id
        )
      );
    const snapshot =
      await getDocs(
        documentsQuery
      );
    documents = [];
    snapshot.forEach(
      item => {
        documents.push({
          id:
            item.id,
          ...item.data()
        });
      }
    );
    renderDocuments(
      documents
    );
  } catch (error) {
    console.error(
      "Failed to load documents:",
      error
    );
    documents = [];
  }
}
// =====================================================
// LOAD CLEARANCES
// =====================================================
async function loadClearances() {
  if (!currentInstitution) {
    return;
  }

  try {
    const clearancesQuery = query(
      collection(db, CLEARANCE_COLLECTION),
      where(
        "institutionId",
        "==",
        currentInstitution.id
      )
    );

    const snapshot = await getDocs(clearancesQuery);

    clearances = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    clearances.sort(
      (a, b) =>
        getActivityTimestamp(b.createdAt) -
        getActivityTimestamp(a.createdAt)
    );

    renderClearanceProcesses(clearances);

  } catch (error) {
    console.error(
      "Failed to load clearances:",
      error
    );

    clearances = [];

    renderClearanceProcesses([]);
  }
}


// =====================================================
// LOAD SUPER ADMINS
// =====================================================
async function loadSuperAdmins() {
  if (!currentInstitution) {
    return;
  }
  try {
    const adminsQuery =
      query(
        collection(
          db,
          USERS_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        ),
        where(
          "role",
          "==",
          "super_admin"
        )
      );
    const snapshot =
      await getDocs(
        adminsQuery
      );
    superAdmins = [];
    snapshot.forEach(
      item => {
        superAdmins.push({
          id:
            item.id,
          ...item.data()
        });
      }
    );
    renderSuperAdmins(
      superAdmins
    );
  } catch (error) {
    console.error(
      "Failed to load Super Admins:",
      error
    );
    superAdmins = [];
  }
}
// =====================================================
// LOAD ACTIVITY LOG
// =====================================================

async function loadActivities() {

  activities = [];

  if (!currentInstitution?.id) {
    renderActivities();
    return;
  }

  try {

    const q = query(
      collection(
        db,
        ACTIVITY_COLLECTION
      ),
      where(
        "institutionId",
        "==",
        currentInstitution.id
      )
    );

    const snapshot =
      await getDocs(q);

    activities =
      snapshot.docs
        .map(activityDoc => ({
          id: activityDoc.id,
          ...activityDoc.data()
        }))
        .sort((a, b) => {

          const dateA =
            getActivityTimestamp(
              a.createdAt
            );

          const dateB =
            getActivityTimestamp(
              b.createdAt
            );

          return dateB - dateA;

        })
        .slice(0, 20);

    renderActivities();

  } catch (error) {

    console.error(
      "Failed to load activity logs:",
      error
    );

    activities = [];

    renderActivities();

  }
}


// =====================================================
// ACTIVITY TIMESTAMP
// =====================================================
function getActivityTimestamp(timestamp) {
  if (!timestamp) {
    return 0;
  }

  if (typeof timestamp.toMillis === "function") {
    return timestamp.toMillis();
  }

  if (timestamp instanceof Date) {
    return timestamp.getTime();
  }

  const parsed = new Date(timestamp).getTime();

  return Number.isNaN(parsed) ? 0 : parsed;
}


// =====================================================
// GENERAL TIMESTAMP VALUE
// =====================================================
function getTimestampValue(timestamp) {
  if (!timestamp) {
    return 0;
  }

  if (typeof timestamp.toMillis === "function") {
    return timestamp.toMillis();
  }

  if (timestamp instanceof Date) {
    return timestamp.getTime();
  }

  if (
    typeof timestamp === "object" &&
    typeof timestamp.seconds === "number"
  ) {
    return (
      timestamp.seconds * 1000 +
      Math.floor(
        (timestamp.nanoseconds || 0) / 1000000
      )
    );
  }

  if (typeof timestamp === "number") {
    return timestamp;
  }

  const parsed = new Date(timestamp).getTime();

  return Number.isNaN(parsed) ? 0 : parsed;
}


// =====================================================
// RENDER OFFICERS
// =====================================================
function renderOfficers(
  list
) {
  const container =
    document.getElementById(
      "officerGrid"
    );
  if (!container) {
    return;
  }
  if (
    !list ||
    list.length === 0
  ) {
    container.innerHTML = `
      <div class="empty-state small">
        <span class="empty-icon">👮</span>
        <p>No officers found.</p>
      </div>
    `;
    return;
  }
  container.innerHTML =
    "";
  list
    .slice(
      0,
      50
    )
    .forEach(
      officer => {
        const card =
          document.createElement(
            "div"
          );
        card.className =
          "feature-card";
        card.innerHTML = `
          <span>👮</span>

          <h3>
            ${escapeHtml(
              officer.fullName ||
              officer.name ||
              "Officer"
            )}
          </h3>

          <p>
            ${escapeHtml(
              officer.role ||
              "Clearance Officer"
            )}
          </p>
        `;
        container.appendChild(
          card
        );
      }
    );
}
// =====================================================
// RENDER FACULTIES
// =====================================================
function renderFaculties(
  list
) {
  const container =
    document.getElementById(
      "facultyGrid"
    );
  if (!container) {
    return;
  }
  if (
    !list ||
    list.length === 0
  ) {
    container.innerHTML = `
      <div class="empty-state small">
        <span class="empty-icon">🏛️</span>
        <p>No faculties found.</p>
      </div>
    `;
    return;
  }
  container.innerHTML =
    "";
  list.forEach(
    faculty => {
      const card =
        document.createElement(
          "div"
        );
      card.className =
        "feature-card";
      card.innerHTML = `
        <span>🏛️</span>

        <h3>
          ${escapeHtml(
            faculty.name ||
            faculty.facultyName ||
            "Faculty"
          )}
        </h3>

        <p>
          ${escapeHtml(
            faculty.code ||
            ""
          )}
        </p>
      `;
      container.appendChild(
        card
      );
    }
  );
}
// =====================================================
// RENDER DEPARTMENTS
// =====================================================
function renderDepartments(
  list
) {
  const container =
    document.getElementById(
      "departmentGrid"
    );
  if (!container) {
    return;
  }
  if (
    !list ||
    list.length === 0
  ) {
    container.innerHTML = `
      <div class="empty-state small">
        <span class="empty-icon">🏢</span>
        <p>No departments found.</p>
      </div>
    `;
    return;
  }
  container.innerHTML =
    "";
  list.forEach(
    department => {
      const card =
        document.createElement(
          "div"
        );
      card.className =
        "feature-card";
      card.innerHTML = `
        <span>🏢</span>

        <h3>
          ${escapeHtml(
            department.name ||
            department.departmentName ||
            "Department"
          )}
        </h3>

        <p>
          ${escapeHtml(
            department.code ||
            ""
          )}
        </p>
      `;
      container.appendChild(
        card
      );
    }
  );
}

// =====================================================
// RENDER PROGRAMMES
// =====================================================
function renderProgrammes(
  list
) {
  const container =
    document.getElementById(
      "programmeGrid"
    );
  if (!container) {
    return;
  }
  if (
    !list ||
    list.length === 0
  ) {
    container.innerHTML = `
      <div class="empty-state small">
        <span class="empty-icon">🎓</span>
        <p>No programmes found.</p>
      </div>
    `;
    return;
  }
  container.innerHTML =
    "";
  list.forEach(
    programme => {
      const card =
        document.createElement(
          "div"
        );
      card.className =
        "feature-card";
      card.innerHTML = `
        <span>🎓</span>

        <h3>
          ${escapeHtml(
            programme.name ||
            programme.programmeName ||
            "Programme"
          )}
        </h3>

        <p>
          ${escapeHtml(
            programme.code ||
            ""
          )}
        </p>
      `;
      container.appendChild(
        card
      );
    }
  );
}
// =====================================================
// RENDER DOCUMENTS
// =====================================================

// =====================================================
// RENDER CLEARANCES
// =====================================================
function renderClearances(
  list
) {
  const container =
    document.getElementById(
      "clearanceCardGrid"
    );
  if (!container) {
    return;
  }
  if (
    !list ||
    list.length === 0
  ) {
    container.innerHTML = `
      <div class="empty-state small">
        <span class="empty-icon">📋</span>
        <p>No clearance records found.</p>
      </div>
    `;
    return;
  }
  container.innerHTML =
    "";
  list
    .slice(
      0,
      50
    )
    .forEach(
      clearance => {
        const card =
          document.createElement(
            "div"
          );
        card.className =
          "feature-card";
        card.innerHTML = `
          <span>📋</span>

          <h3>
            ${escapeHtml(
              clearance.title ||
              clearance.name ||
              "Clearance"
            )}
          </h3>

          <p>
            ${escapeHtml(
              clearance.status ||
              "Active"
            )}
          </p>
        `;
        container.appendChild(
          card
        );
      }
    );
}
// =====================================================
// RENDER SUPER ADMINS
// =====================================================
function renderSuperAdmins(
  list
) {
  const container =
    document.getElementById(
      "superAdminList"
    );
  if (!container) {
    return;
  }
  if (
    !list ||
    list.length === 0
  ) {
    container.innerHTML = `
      <div class="empty-state small">
        <span class="empty-icon">🛡️</span>
        <p>No Super Admin records found.</p>
      </div>
    `;
    return;
  }
  container.innerHTML =
    "";
  list.forEach(
    admin => {
      const card =
        document.createElement(
          "div"
        );
      card.className =
        "activity-item";
      const fullControl =
        admin.superAdminType ===
        "full_control";
      card.innerHTML = `
        <div class="activity-icon">
          🛡️
        </div>

        <div>
          <strong>
            ${escapeHtml(
              admin.fullName ||
              "Super Admin"
            )}
          </strong>

          <span>
            ${escapeHtml(
              admin.email ||
              ""
            )}
          </span>

          <span>
            ${
              fullControl
                ? "Full-Control Super Admin"
                : "Standard-Control Super Admin"
            }

            ${
              admin.uid === currentUser?.uid
                ? " • You"
                : ""
            }
          </span>
        </div>
      `;
      container.appendChild(
        card
      );
    }
  );
}
// =====================================================
// RENDER ACTIVITIES
// =====================================================
function renderActivities() {
  const activityContainer =
    document.getElementById("activityList") ||
    document.getElementById("activityLogList");

  if (!activityContainer) {
    return;
  }

  if (!activities.length) {
    activityContainer.innerHTML = `
      <div class="empty-state">
        <p>No activity has been recorded yet.</p>
      </div>
    `;

    return;
  }

  activityContainer.innerHTML = activities
    .map(activity => {

      const action =
        activity.action ||
        activity.title ||
        "System Activity";

      const description =
        activity.description ||
        activity.message ||
        "";

      const date =
        formatActivityDate(activity.createdAt);

      return `
        <div class="activity-item">
          <div class="activity-content">
            <strong>${escapeHtml(action)}</strong>

            ${
              description
                ? `<p>${escapeHtml(description)}</p>`
                : ""
            }

            <small>${escapeHtml(date)}</small>
          </div>
        </div>
      `;
    })
    .join("");
}

function formatActivityDate(timestamp) {
  if (!timestamp) {
    return "Unknown date";
  }

  let date;

  if (typeof timestamp.toDate === "function") {
    date = timestamp.toDate();
  } else if (timestamp instanceof Date) {
    date = timestamp;
  } else {
    date = new Date(timestamp);
  }

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleString();
}

// =====================================================
// DASHBOARD STATISTICS
// =====================================================
function updateStatistics() {
  const totalStudents =
    students.length;
  const studentAccounts =
    students.filter(
      student =>
        student.accountCreated === true ||
        student.hasAccount === true
    ).length;
  const verifiedStudents =
    students.filter(
      student =>
        student.verificationStatus === "verified" ||
        student.verified === true ||
        student.fullName
    ).length;
  const pending =
    clearances.filter(
      clearance =>
        clearance.status === "pending"
    ).length;
  const completed =
    clearances.filter(
      clearance =>
        clearance.status === "completed"
    ).length;
  const rejected =
    clearances.filter(
      clearance =>
        clearance.status === "rejected"
    ).length;
  setText(
    "totalStudents",
    formatNumber(
      totalStudents
    )
  );
  setText(
    "studentAccounts",
    formatNumber(
      studentAccounts
    )
  );
  setText(
    "verifiedStudents",
    formatNumber(
      verifiedStudents
    )
  );
  setText(
    "totalOfficers",
    formatNumber(
      officers.length
    )
  );
  setText(
    "totalFaculties",
    formatNumber(
      faculties.length
    )
  );
  setText(
    "totalDepartments",
    formatNumber(
      departments.length
    )
  );
  setText(
    "totalProgrammes",
    formatNumber(
      programmes.length
    )
  );
  setText(
    "pendingClearance",
    formatNumber(
      pending
    )
  );
  setText(
    "completedClearance",
    formatNumber(
      completed
    )
  );
  setText(
    "clearancePendingMini",
    formatNumber(
      pending
    )
  );
  setText(
    "clearanceCompletedMini",
    formatNumber(
      completed
    )
  );
  setText(
    "clearanceRejectedMini",
    formatNumber(
      rejected
    )
  );
  const totalClearances =
    clearances.length;
  const percentage =
    totalClearances > 0
      ? Math.round(
          (
            completed /
            totalClearances
          ) * 100
        )
      : 0;
  setText(
    "clearancePercentage",
    `${percentage}%`
  );
}
// =====================================================
// NAVIGATION
// =====================================================
function setupNavigation() {
  document
    .querySelectorAll(
      ".nav-item, [data-section]"
    )
    .forEach(
      element => {
        if (
          element.dataset.navigationBound
        ) {
          return;
        }
        if (
          !element.dataset.section
        ) {
          return;
        }
        element.dataset.navigationBound =
          "true";
        element.addEventListener(
          "click",
          event => {
            event.preventDefault();
            navigateToSection(
              element.dataset.section
            );
          }
        );
      }
    );
}
// =====================================================
// NAVIGATE TO SECTION
// =====================================================
function navigateToSection(
  section
) {
  const target =
    document.getElementById(
      `section-${section}`
    );
  if (!target) {
    console.warn(
      `Dashboard section not found: ${section}`
    );
    return;
  }
  currentSection =
    section;
  document
    .querySelectorAll(
      ".dashboard-section"
    )
    .forEach(
      item => {
        item.classList.remove(
          "active"
        );
      }
    );
  target.classList.add(
    "active"
  );
  document
    .querySelectorAll(
      ".nav-item"
    )
    .forEach(
      item => {
        item.classList.toggle(
          "active",
          item.dataset.section ===
            section
        );
      }
    );
  const titles = {
    dashboard:
      "Dashboard",
    students:
      "Students",
    officers:
      "Officers",
    "super-admins":
      "Super Admins",
    clearance:
      "Clearance",
    documents:
      "Documents",
    faculties:
      "Faculties",
    departments:
      "Departments",
    programmes:
      "Programmes",
    reports:
      "Reports",
    activity:
      "Activity Log",
    settings:
      "Institution Settings",
    profile:
      "My Profile"
  };
  setText(
    "pageTitle",
    titles[section] ||
    "Dashboard"
  );
  closeMobileMenu();
  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}
// =====================================================
// HEADER EVENTS
// =====================================================
function setupHeaderEvents() {
  mobileMenuButton?.addEventListener(
    "click",
    event => {
      event.stopPropagation();
      sidebar?.classList.add(
        "mobile-open"
      );
      mobileOverlay?.classList.add(
        "open"
      );
    }
  );
  mobileOverlay?.addEventListener(
    "click",
    closeMobileMenu
  );
  document
    .getElementById(
      "notificationButton"
    )
    ?.addEventListener(
      "click",
      event => {
        event.stopPropagation();
        document
          .getElementById(
            "notificationPanel"
          )
          ?.classList.toggle(
            "open"
          );
        document
          .getElementById(
            "profileDropdown"
          )
          ?.classList.remove(
            "open"
          );
      }
    );
  document
    .getElementById(
      "closeNotificationPanel"
    )
    ?.addEventListener(
      "click",
      () => {
        document
          .getElementById(
            "notificationPanel"
          )
          ?.classList.remove(
            "open"
          );
      }
    );
  document
    .getElementById(
      "headerProfileButton"
    )
    ?.addEventListener(
      "click",
      event => {
        event.stopPropagation();
        document
          .getElementById(
            "profileDropdown"
          )
          ?.classList.toggle(
            "open"
          );
        document
          .getElementById(
            "notificationPanel"
          )
          ?.classList.remove(
            "open"
          );
      }
    );
  document.addEventListener(
    "click",
    () => {
      document
        .getElementById(
          "profileDropdown"
        )
        ?.classList.remove(
          "open"
        );
      document
        .getElementById(
          "notificationPanel"
        )
        ?.classList.remove(
          "open"
        );
    }
  );
}
// =====================================================
// MOBILE MENU
// =====================================================
function closeMobileMenu() {
  sidebar?.classList.remove(
    "mobile-open"
  );
  mobileOverlay?.classList.remove(
    "open"
  );
}
// =====================================================
// HIDE DASHBOARD LOADING
// =====================================================
function hideDashboardLoading() {
  dashboardLoading?.classList.add(
    "hidden"
  );
}
// =====================================================
// FORMAT NUMBER
// =====================================================
function formatNumber(
  value
) {
  return Number(
    value || 0
  ).toLocaleString();
}
// =====================================================
// FIREBASE ERROR MESSAGE
// =====================================================
//
// Converts technical Firebase errors into messages
// that are easier for the administrator to understand.
// =====================================================
function getFirebaseErrorMessage(
  error
) {
  if (!error) {
    return "An unexpected error occurred.";
  }
  const code =
    error.code ||
    "";
  switch (code) {
    case "permission-denied":
      return "You do not have permission to perform this operation.";
    case "unauthenticated":
      return "Your session has expired. Please login again.";
    case "not-found":
      return "The requested record could not be found.";
    case "already-exists":
      return "This record already exists.";
    case "failed-precondition":
      return "This operation requires an additional Firebase configuration or index.";
    case "auth/wrong-password":
      return "The current password is incorrect.";
    case "auth/weak-password":
      return "The new password is too weak.";
    case "auth/requires-recent-login":
      return "For security, please login again before changing sensitive account information.";
    default:
      if (
        error.message
      ) {
        return error.message;
      }
      return "An unexpected error occurred.";
  }
}


// =====================================================
// DASHBOARD ACTIONS
// =====================================================

function setupDashboardActions() {
  // ---------------------------------------------------
  // PROFILE
  // ---------------------------------------------------

  // ---------------------------------------------------
// CREATE CLEARANCE
// ---------------------------------------------------

document
  .getElementById("createClearanceButton")
  ?.addEventListener("click", async () => {
    try {
      await openCreateClearanceForm();
    } catch (error) {
      console.error(
        "Failed to open create clearance form:",
        error
      );

      showMessage(
        getFirebaseErrorMessage(error),
        "error"
      );
    }
  });
  // ---------------------------------------------------
  // ADD STUDENT
  // ---------------------------------------------------

  document.getElementById("addStudentButton")?.addEventListener("click", openAddStudentForm);

  // ---------------------------------------------------
  // ADD OFFICER
  // ---------------------------------------------------

  document.getElementById("addOfficerButton")?.addEventListener("click", openAddOfficerForm);

  // ---------------------------------------------------
  // ADD FACULTY
  // ---------------------------------------------------

  document.getElementById("addFacultyButton")?.addEventListener("click", openAddFacultyForm);

  // ---------------------------------------------------
  // ADD DEPARTMENT
  // ---------------------------------------------------

  document.getElementById("addDepartmentButton")?.addEventListener("click", openAddDepartmentForm);

  // ---------------------------------------------------
  // ADD PROGRAMME
  // ---------------------------------------------------

  document.getElementById("addProgrammeButton")?.addEventListener("click", openAddProgrammeForm);

  // ---------------------------------------------------
  // ADD DOCUMENT
  // ---------------------------------------------------

  document.getElementById("addDocumentButton")?.addEventListener("click", openAddDocumentForm);
  
  // ---------------------------------------------------
  // ADD SUPER ADMIN
  // ---------------------------------------------------

  document.getElementById("addSuperAdminButton")?.addEventListener("click", openAddSuperAdminForm);

  // ---------------------------------------------------
  // INSTITUTION SETTINGS
  // ---------------------------------------------------

  document.getElementById("editBrandingButton")?.addEventListener("click", openBrandingForm);
  document.getElementById("academicSettingsButton")?.addEventListener("click", openAcademicSettingsForm);
  document.getElementById("clearanceSettingsButton")?.addEventListener("click", openClearanceSettingsForm);
  document.getElementById("verificationSettingsButton")?.addEventListener("click", openVerificationSettingsForm);
  document.getElementById("notificationSettingsButton")?.addEventListener("click", openNotificationSettingsForm);

  // ---------------------------------------------------
  // EXIT INSTITUTION
  // ---------------------------------------------------

  document.getElementById("exitInstitutionButton")?.addEventListener("click", handleExitInstitution);

  // ---------------------------------------------------
  // DELETE INSTITUTION
  // ---------------------------------------------------

  document.getElementById("deleteInstitutionButton")?.addEventListener("click", handleDeleteInstitution);

  // ---------------------------------------------------
  // LOGOUT
  // ---------------------------------------------------

  logoutButton?.addEventListener("click", handleLogout);

  // ---------------------------------------------------
  // PROFILE DROPDOWN ACTIONS
  // ---------------------------------------------------

  document.querySelectorAll("[data-profile-action]").forEach(button => {
    if (button.dataset.actionBound) {
      return;
    }

    button.dataset.actionBound = "true";

    button.addEventListener("click", () => {
      const action = button.dataset.profileAction;

      if (action === "profile") {
        navigateToSection("profile");
      }

      if (action === "settings") {
        navigateToSection("settings");
      }

      if (action === "logout") {
        handleLogout();
      }
    });
  });

  // ---------------------------------------------------
  // STUDENT SEARCH
  // ---------------------------------------------------

  const studentSearch = document.getElementById("studentSearch");

  studentSearch?.addEventListener("input", () => {
    const value = studentSearch.value.trim().toLowerCase();

    if (!value) {
      renderStudents(students);
      return;
    }

    const filtered = students.filter(student => {
      const text = [
        student.fullName,
        student.studentName,
        student.matricNumber,
        student.registrationNumber,
        student.jambNumber,
        student.email,
        student.programme,
        student.department,
        student.faculty
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return text.includes(value);
    });

    renderStudents(filtered);
  });

  // ---------------------------------------------------
  // IMPORT STUDENTS
  // ---------------------------------------------------

  document.getElementById("importStudentsButton")?.addEventListener("click", openImportStudentsForm);

  // ---------------------------------------------------
  // TABLE VIEW STUDENT
  // ---------------------------------------------------

  document.getElementById("studentsTableBody")?.addEventListener("click", event => {
    const button = event.target.closest("[data-student-id]");

    if (!button) {
      return;
    }

    const student = students.find(item => item.id === button.dataset.studentId);

    if (student) {
      openStudentView(student);
    }
  });
}

// =====================================================
// MODAL CORE
// =====================================================

function openModal(title, html, onSubmit = null) {
  const overlay = document.getElementById("modalOverlay");
  const content = document.getElementById("modalContent");

  if (!overlay || !content) {
    showMessage("Dashboard modal is missing from the HTML.", "error");
    return;
  }

  content.innerHTML = `
    <div class="dashboard-modal-content">
      <span class="section-kicker">Online Clearance</span>
      <h2 style="color:var(--primary);margin:6px 0 18px;">
        ${escapeHtml(title)}
      </h2>
      ${html}
    </div>
  `;

  overlay.classList.remove("hidden");

  const form = content.querySelector("form");

  if (form && onSubmit) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      await onSubmit(new FormData(form), form);
    });
  }
}

// =====================================================
// FORM FIELD HELPERS
// =====================================================

function field(name, label, type = "text", required = true, value = "", extra = "") {
  return `
    <div style="margin-bottom:14px;">
      <label for="form_${escapeHtml(name)}" style="display:block;font-weight:600;margin-bottom:6px;color:var(--text);">
        ${escapeHtml(label)}
        ${required ? "<span style='color:var(--danger);'> *</span>" : ""}
      </label>
      <input id="form_${escapeHtml(name)}" name="${escapeHtml(name)}" type="${escapeHtml(type)}" value="${escapeHtml(value)}" ${required ? "required" : ""} ${extra} style="width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid var(--border);border-radius:9px;outline:none;font:inherit;">
    </div>
  `;
}

function selectField(name, label, options, required = true, selected = "") {
  const optionHtml = options.map(option => {
    const value = typeof option === "string" ? option : option.value;
    const text = typeof option === "string" ? option : option.label;

    return `
      <option value="${escapeHtml(value)}" ${value === selected ? "selected" : ""}>
        ${escapeHtml(text)}
      </option>
    `;
  }).join("");

  return `
    <div style="margin-bottom:14px;">
      <label style="display:block;font-weight:600;margin-bottom:6px;">
        ${escapeHtml(label)}
        ${required ? "<span style='color:var(--danger);'> *</span>" : ""}
      </label>
      <select name="${escapeHtml(name)}" ${required ? "required" : ""} style="width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid var(--border);border-radius:9px;background:white;font:inherit;">
        <option value="">Select ${escapeHtml(label)}</option>
        ${optionHtml}
      </select>
    </div>
  `;
}

function textareaField(name, label, required = false, value = "") {
  return `
    <div style="margin-bottom:14px;">
      <label style="display:block;font-weight:600;margin-bottom:6px;">
        ${escapeHtml(label)}
      </label>
      <textarea name="${escapeHtml(name)}" ${required ? "required" : ""} rows="4" style="width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid var(--border);border-radius:9px;resize:vertical;font:inherit;">${escapeHtml(value)}</textarea>
    </div>
  `;
}

function formButtons(submitText = "Save") {
  return `
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;">
      <button type="button" class="secondary-button" data-modal-cancel>Cancel</button>
      <button type="submit" class="primary-button" data-submit-button>${escapeHtml(submitText)}</button>
    </div>
  `;
}

// =====================================================
// MODAL BUTTON HANDLING
// =====================================================

document.addEventListener("click", event => {
  if (event.target.closest("[data-modal-cancel]")) {
    closeModal();
  }
});


// =====================================================
// ADD STUDENT FORM
// =====================================================

function openAddStudentForm() {

  const facultyOptions = [
    {
      value: "",
      label: "Select Faculty"
    },

    ...faculties
      .filter(
        item =>
          item.status !== "inactive"
      )
      .map(item => ({
        value: item.id,
        label:
          item.name ||
          item.facultyName ||
          "Unnamed Faculty"
      }))
  ];


  const departmentOptions = [
    {
      value: "",
      label: "Select Department"
    },

    ...departments
      .filter(
        item =>
          item.status !== "inactive"
      )
      .map(item => ({
        value: item.id,
        label:
          item.name ||
          item.departmentName ||
          "Unnamed Department"
      }))
  ];


  const programmeOptions = [
    {
      value: "",
      label: "Select Programme"
    },

    ...programmes
      .filter(
        item =>
          item.status !== "inactive"
      )
      .map(item => ({
        value: item.id,
        label:
          item.name ||
          item.programmeName ||
          "Unnamed Programme"
      }))
  ];


  openModal(
    "Add Student",
    `
      <form id="addStudentForm">

        <div class="form-section-title">
          1. Student Information
        </div>

        ${field(
          "fullName",
          "Full Name",
          "text",
          true
        )}

        ${field(
          "matricNumber",
          "Matriculation Number",
          "text",
          true
        )}

        <small class="form-help">
          Capital letters, numbers, /, - and _
          are allowed.
        </small>

        ${field(
          "jambNumber",
          "JAMB Registration Number",
          "text",
          true
        )}

        ${field(
          "phone",
          "Phone Number",
          "tel",
          false
        )}

        ${field(
          "email",
          "Email Address",
          "email",
          false
        )}

        ${field(
          "dateOfBirth",
          "Date of Birth",
          "date",
          true
        )}


        <div class="form-section-title">
          2. Academic Information
        </div>

        ${selectField(
          "facultyId",
          "Faculty",
          facultyOptions,
          true
        )}

        ${selectField(
          "departmentId",
          "Department",
          departmentOptions,
          true
        )}

        ${selectField(
          "programmeId",
          "Programme",
          programmeOptions,
          true
        )}

        ${selectField(
          "level",
          "Level",
          [
            {
              value: "100",
              label: "100L"
            },
            {
              value: "200",
              label: "200L"
            },
            {
              value: "300",
              label: "300L"
            },
            {
              value: "400",
              label: "400L"
            },
            {
              value: "500",
              label: "500L"
            },
            {
              value: "600",
              label: "600L"
            }
          ],
          true
        )}

        ${field(
          "academicSession",
          "Academic Session",
          "text",
          true
        )}

        <small class="form-help">
          Example: 2025/2026
        </small>


        <div class="form-section-title">
          3. Admission Information
        </div>

        ${field(
          "admissionYear",
          "Admission Year",
          "number",
          true
        )}

        ${field(
          "graduationYear",
          "Year of Graduation",
          "number",
          true
        )}

        ${selectField(
          "admissionType",
          "Admission Type",
          [
            {
              value: "UTME",
              label: "UTME"
            },
            {
              value: "Direct Entry",
              label: "Direct Entry"
            },
            {
              value: "Transfer",
              label: "Transfer"
            },
            {
              value: "Other",
              label: "Other"
            }
          ],
          true
        )}


        <div class="form-section-title">
          4. Student Status
        </div>

        ${selectField(
          "status",
          "Student Status",
          [
            {
              value: "active",
              label: "Active"
            },
            {
              value: "inactive",
              label: "Inactive"
            },
            {
              value: "graduated",
              label: "Graduated"
            }
          ],
          true,
          "active"
        )}

        ${formButtons(
          "Create Student"
        )}

      </form>
    `,

    saveStudent
  );


  const matricInput =
    document.getElementById(
      "matricNumber"
    );

  if (matricInput) {

    matricInput.addEventListener(
      "input",
      () => {

        matricInput.value =
          matricInput.value.toUpperCase();

      }
    );
  }


  const jambInput =
    document.getElementById(
      "jambNumber"
    );

  if (jambInput) {

    jambInput.addEventListener(
      "input",
      () => {

        jambInput.value =
          jambInput.value.toUpperCase();

      }
    );
  }
}


// =====================================================
// SAVE STUDENT
// =====================================================

async function saveStudent(
  formData,
  form
) {

  if (
    !currentInstitution ||
    !currentUser
  ) {

    showMessage(
      "Your session is not ready. Please login again.",
      "error"
    );

    return;
  }


  const fullName =
    cleanValue(
      formData.get("fullName")
    );


  const matricNumber =
    cleanValue(
      formData.get("matricNumber")
    )
      .replace(/\s+/g, "")
      .toUpperCase();


  const jambNumber =
    cleanValue(
      formData.get("jambNumber")
    )
      .replace(/\s+/g, "")
      .toUpperCase();


  const phone =
    cleanValue(
      formData.get("phone")
    );


  const email =
    cleanValue(
      formData.get("email")
    );


  const dateOfBirth =
    cleanValue(
      formData.get("dateOfBirth")
    );


  const facultyId =
    cleanValue(
      formData.get("facultyId")
    );


  const departmentId =
    cleanValue(
      formData.get("departmentId")
    );


  const programmeId =
    cleanValue(
      formData.get("programmeId")
    );


  const level =
    cleanValue(
      formData.get("level")
    );


  const academicSession =
    cleanValue(
      formData.get("academicSession")
    );


  const admissionYear =
    Number(
      cleanValue(
        formData.get("admissionYear")
      )
    );


  const graduationYear =
    Number(
      cleanValue(
        formData.get("graduationYear")
      )
    );


  const admissionType =
    cleanValue(
      formData.get("admissionType")
    );


  const status =
    cleanValue(
      formData.get("status")
    ) || "active";


  // ===================================================
  // REQUIRED VALIDATION
  // ===================================================

  if (
    !fullName ||
    !matricNumber ||
    !jambNumber ||
    !dateOfBirth ||
    !facultyId ||
    !departmentId ||
    !programmeId ||
    !level ||
    !academicSession ||
    !admissionYear ||
    !graduationYear ||
    !admissionType
  ) {

    showMessage(
      "Please complete all required student information.",
      "error"
    );

    return;
  }


  // ===================================================
  // MATRIC NUMBER VALIDATION
  // ===================================================

  const matricPattern =
    /^[A-Z0-9\/_-]+$/;

  if (
    !matricPattern.test(
      matricNumber
    )
  ) {

    showMessage(
      "Matriculation Number must use capital letters, numbers, /, - or _ only.",
      "error"
    );

    return;
  }


  // ===================================================
  // JAMB VALIDATION
  // ===================================================

  const jambPattern =
    /^[A-Z0-9]+$/;

  if (
    !jambPattern.test(
      jambNumber
    )
  ) {

    showMessage(
      "JAMB Registration Number must contain only letters and numbers.",
      "error"
    );

    return;
  }


  // ===================================================
  // ACADEMIC SESSION
  // ===================================================

  const sessionPattern =
    /^\d{4}\/\d{4}$/;

  if (
    !sessionPattern.test(
      academicSession
    )
  ) {

    showMessage(
      "Academic Session must be in this format: 2025/2026.",
      "error"
    );

    return;
  }


  // ===================================================
  // YEAR VALIDATION
  // ===================================================

  if (
    admissionYear < 1900 ||
    admissionYear > 2100
  ) {

    showMessage(
      "Please enter a valid Admission Year.",
      "error"
    );

    return;
  }


  if (
    graduationYear < 1900 ||
    graduationYear > 2100
  ) {

    showMessage(
      "Please enter a valid Year of Graduation.",
      "error"
    );

    return;
  }


  if (
    graduationYear <= admissionYear
  ) {

    showMessage(
      "Year of Graduation must be after Admission Year.",
      "error"
    );

    return;
  }


  // ===================================================
  // FIND ACADEMIC RECORDS
  // ===================================================

  const selectedFaculty =
    faculties.find(
      item =>
        item.id === facultyId
    );


  const selectedDepartment =
    departments.find(
      item =>
        item.id === departmentId
    );


  const selectedProgramme =
    programmes.find(
      item =>
        item.id === programmeId
    );


  if (!selectedFaculty) {

    showMessage(
      "Selected Faculty was not found.",
      "error"
    );

    return;
  }


  if (!selectedDepartment) {

    showMessage(
      "Selected Department was not found.",
      "error"
    );

    return;
  }


  if (!selectedProgramme) {

    showMessage(
      "Selected Programme was not found.",
      "error"
    );

    return;
  }


  const facultyName =
    selectedFaculty.name ||
    selectedFaculty.facultyName ||
    "";


  const departmentName =
    selectedDepartment.name ||
    selectedDepartment.departmentName ||
    "";


  const programmeName =
    selectedProgramme.name ||
    selectedProgramme.programmeName ||
    "";


  setFormLoading(
    form,
    true,
    "Creating Student..."
  );


  try {

    // =================================================
    // LOAD EXISTING STUDENTS
    // =================================================

    const studentsQuery =
      query(
        collection(
          db,
          STUDENTS_COLLECTION
        ),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        )
      );


    const snapshot =
      await getDocs(
        studentsQuery
      );


    // =================================================
    // DUPLICATE JAMB
    // =================================================

    const duplicateJamb =
      snapshot.docs.find(
        item => {

          const existing =
            item.data();

          return (
            cleanValue(
              existing.jambNumber
            ).toUpperCase() ===
            jambNumber
          );

        }
      );


    if (duplicateJamb) {

      showMessage(
        "A student with this JAMB Registration Number already exists.",
        "error"
      );

      return;
    }


    // =================================================
    // DUPLICATE MATRIC
    // =================================================

    const duplicateMatric =
      snapshot.docs.find(
        item => {

          const existing =
            item.data();

          return (
            cleanValue(
              existing.matricNumber
            ).toUpperCase() ===
            matricNumber
          );

        }
      );


    if (duplicateMatric) {

      showMessage(
        "A student with this Matriculation Number already exists.",
        "error"
      );

      return;
    }


    // =================================================
    // CREATE VERIFICATION KEY
    // =================================================

    const verificationKey =
      await createStudentVerificationKey(
        currentInstitution.id,
        jambNumber,
        dateOfBirth
      );


    // =================================================
    // STABLE STUDENT ID
    // =================================================

    const studentId =
      crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()
            .toString(36)
            .substring(2)}`;


    // =================================================
    // STUDENT DATA
    // =================================================

    const data = {

      institutionId:
        currentInstitution.id,

      studentId,

      fullName,

      matricNumber,

      jambNumber,

      phone,

      email,

      dateOfBirth,


      // Academic
      facultyId,

      faculty:
        facultyName,

      departmentId,

      department:
        departmentName,

      programmeId,

      programme:
        programmeName,

      level,

      academicSession,


      // Admission
      admissionYear,

      graduationYear,

      admissionType,


      // Status
      status,


      // Account
      accountCreated:
        false,

      accountStatus:
        "not_created",


      // Verification
      verificationStatus:
        "verified",

      verified:
        true,


      // Audit
      createdBy:
        currentUser.uid,

      createdAt:
        serverTimestamp(),

      updatedBy:
        currentUser.uid,

      updatedAt:
        serverTimestamp()
    };


    // =================================================
    // IMPORTANT
    //
    // DO NOT USE addDoc() HERE.
    //
    // verify-student.js expects:
    //
    // studentVerifications/{verificationKey}
    // =================================================

    // =====================================================
// SAVE STUDENT + VERIFICATION RECORD
// =====================================================

// Keep the complete/private student record
// inside the students collection.

const studentData = {
  ...data,

  verificationKey,

  studentId
};


// Public verification record.
// Only information required for student verification
// is stored here.

const verificationData = {

  institutionId:
    currentInstitution.id,

  studentId,

  fullName,

  matricNumber,

  jambNumber,

  dateOfBirth,

  status,

  accountCreated:
    false,

  accountStatus:
    "not_created",

  verificationStatus:
    "verified",

  verified:
    true,

  createdAt:
    serverTimestamp(),

  updatedAt:
    serverTimestamp()

};


// =====================================================
// WRITE BOTH RECORDS
// =====================================================

const batch =
  writeBatch(db);


// Private student record

batch.set(
  doc(
    db,
    STUDENTS_COLLECTION,
    studentId
  ),
  studentData
);


// Public verification record

batch.set(
  doc(
    db,
    STUDENT_VERIFICATION_COLLECTION,
    verificationKey
  ),
  verificationData
);


// Commit both at the same time

await batch.commit();

    // =================================================
    // ACTIVITY
    // =================================================

    await createActivity(
  "Student Added",
  `${fullName} (${matricNumber}) was added to the student records.`,
  studentId
);


    closeModal();


    showMessage(
      `Student "${fullName}" was added successfully.`,
      "success"
    );


    // =================================================
    // RELOAD TABLE
    // =================================================

    await loadStudents();

    updateStatistics();


  } catch (error) {

    console.error(
      "Failed to add student:",
      error
    );

    showMessage(
      getFirebaseErrorMessage(error),
      "error"
    );

  } finally {

    setFormLoading(
      form,
      false,
      "Create Student"
    );
  }
}



// =====================================================
// STUDENT SEARCH
// =====================================================

function setupStudentSearch() {

  const searchInput =
    document.getElementById(
      "studentSearch"
    );


  if (!searchInput) {
    return;
  }


  if (
    searchInput.dataset.searchReady ===
    "true"
  ) {
    return;
  }


  searchInput.dataset.searchReady =
    "true";


  searchInput.addEventListener(
    "input",
    event => {

      const search =
        String(
          event.target.value || ""
        )
          .trim()
          .toLowerCase();


      const filtered =
        students.filter(
          student => {

            const searchableText = [
              student.fullName,
              student.matricNumber,
              student.jambNumber,
              student.faculty,
              student.department,
              student.programme,
              student.level,
              student.academicSession
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();


            return searchableText
              .includes(search);
          }
        );


      renderStudents(
        filtered
      );

    }
  );
}

 // =====================================================  
// VIEW STUDENT  
// =====================================================  
  
function viewStudent(studentId) {  
  
  const student =  
    students.find(  
      item =>  
        item.id === studentId  
    );  
  
  if (!student) {  
  
    showMessage(  
      "Student record could not be found.",  
      "error"  
    );  
  
    return;  
  }  
  
  
  const accountStatus =  
    student.accountStatus ||  
    (  
      student.accountCreated  
        ? "active"  
        : "not_created"  
    );  
  
  
  openModal(  
    "Student Information",  
    `  
      <div class="student-view">  
  
        <div class="student-view-row">  
          <strong>Full Name</strong>  
          <span>${escapeHtml(student.fullName || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Matriculation Number</strong>  
          <span>${escapeHtml(student.matricNumber || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>JAMB Registration Number</strong>  
          <span>${escapeHtml(student.jambNumber || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Gender</strong>  
          <span>${escapeHtml(student.gender || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Date of Birth</strong>  
          <span>${escapeHtml(student.dateOfBirth || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Phone</strong>  
          <span>${escapeHtml(student.phone || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Email</strong>  
          <span>${escapeHtml(student.email || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Faculty</strong>  
          <span>${escapeHtml(student.faculty || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Department</strong>  
          <span>${escapeHtml(student.department || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Programme</strong>  
          <span>${escapeHtml(student.programme || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Level</strong>  
          <span>${escapeHtml(student.level ? student.level + "L" : "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Academic Session</strong>  
          <span>${escapeHtml(student.academicSession || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Admission Year</strong>  
          <span>${escapeHtml(student.admissionYear || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Graduation Year</strong>  
          <span>${escapeHtml(student.graduationYear || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Admission Type</strong>  
          <span>${escapeHtml(student.admissionType || "-")}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Account Status</strong>  
          <span>${escapeHtml(accountStatus)}</span>  
        </div>  
  
        <div class="student-view-row">  
          <strong>Student Status</strong>  
          <span>${escapeHtml(student.status || "-")}</span>  
        </div>  
  
      </div>  
  
      <div class="modal-actions">  
        <button  
          type="button"  
          class="btn btn-secondary"  
          onclick="closeModal()"  
        >  
          Close  
        </button>  
  
        <button  
          type="button"  
          class="btn btn-primary"  
          onclick="editStudent('${student.id}')"  
        >  
          Edit Student  
        </button>  
      </div>  
    `  
  );  
}

// =====================================================  
// EDIT STUDENT  
// =====================================================  
  
function editStudent(studentId) {  
  
  const student =  
    students.find(  
      item =>  
        item.id === studentId  
    );  
  
  if (!student) {  
  
    showMessage(  
      "Student record could not be found.",  
      "error"  
    );  
  
    return;  
  }  
  
  
  const facultyOptions = [  
    {  
      value: "",  
      label: "Select Faculty"  
    },  
  
    ...faculties  
      .filter(item => item.status !== "inactive")  
      .map(item => ({  
        value: item.id,  
        label:  
          item.name ||  
          item.facultyName ||  
          "Unnamed Faculty"  
      }))  
  ];  
  
  
  const departmentOptions = [  
    {  
      value: "",  
      label: "Select Department"  
    },  
  
    ...departments  
      .filter(item => item.status !== "inactive")  
      .map(item => ({  
        value: item.id,  
        label:  
          item.name ||  
          item.departmentName ||  
          "Unnamed Department"  
      }))  
  ];  
  
  
  const programmeOptions = [  
    {  
      value: "",  
      label: "Select Programme"  
    },  
  
    ...programmes  
      .filter(item => item.status !== "inactive")  
      .map(item => ({  
        value: item.id,  
        label:  
          item.name ||  
          item.programmeName ||  
          "Unnamed Programme"  
      }))  
  ];  
  
  
  openModal(  
    "Edit Student",  
    `  
      <form id="editStudentForm">  
  
        <div class="form-section-title">  
          1. Student Information  
        </div>  
  
        ${field(  
          "fullName",  
          "Full Name",  
          "text",  
          true,  
          student.fullName || ""  
        )}  
  
        ${field(  
          "matricNumber",  
          "Matriculation Number",  
          "text",  
          true,  
          student.matricNumber || ""  
        )}  
  
        ${field(  
          "jambNumber",  
          "JAMB Registration Number",  
          "text",  
          true,  
          student.jambNumber || ""  
        )}  
  
        ${field(  
          "phone",  
          "Phone Number",  
          "tel",  
          false,  
          student.phone || ""  
        )}  
  
        ${field(  
          "email",  
          "Email Address",  
          "email",  
          false,  
          student.email || ""  
        )}  
  
        ${field(  
          "dateOfBirth",  
          "Date of Birth",  
          "date",  
          true,  
          student.dateOfBirth || ""  
        )}  
  
        ${selectField(  
          "gender",  
          "Gender",  
          [  
            {  
              value: "male",  
              label: "Male"  
            },  
            {  
              value: "female",  
              label: "Female"  
            }  
          ],  
          true,  
          student.gender || "male"  
        )}  
  
  
        <div class="form-section-title">  
          2. Academic Information  
        </div>  
  
        ${selectField(  
          "facultyId",  
          "Faculty",  
          facultyOptions,  
          true,  
          student.facultyId || ""  
        )}  
  
        ${selectField(  
          "departmentId",  
          "Department",  
          departmentOptions,  
          true,  
          student.departmentId || ""  
        )}  
  
        ${selectField(  
          "programmeId",  
          "Programme",  
          programmeOptions,  
          true,  
          student.programmeId || ""  
        )}  
  
        ${selectField(  
          "level",  
          "Level",  
          [  
            { value: "100", label: "100L" },  
            { value: "200", label: "200L" },  
            { value: "300", label: "300L" },  
            { value: "400", label: "400L" },  
            { value: "500", label: "500L" },  
            { value: "600", label: "600L" }  
          ],  
          true,  
          student.level || ""  
        )}  
  
        ${field(  
          "academicSession",  
          "Academic Session",  
          "text",  
          true,  
          student.academicSession || ""  
        )}  
  
  
        <div class="form-section-title">  
          3. Admission Information  
        </div>  
  
        ${field(  
          "admissionYear",  
          "Admission Year",  
          "number",  
          true,  
          student.admissionYear || ""  
        )}  
  
        ${field(  
          "graduationYear",  
          "Year of Graduation",  
          "number",  
          true,  
          student.graduationYear || ""  
        )}  
  
        ${selectField(  
          "admissionType",  
          "Admission Type",  
          [  
            { value: "UTME", label: "UTME" },  
            { value: "Direct Entry", label: "Direct Entry" },  
            { value: "Transfer", label: "Transfer" },  
            { value: "Other", label: "Other" }  
          ],  
          true,  
          student.admissionType || ""  
        )}  
  
  
        <div class="form-section-title">  
          4. Student Status  
        </div>  
  
        ${selectField(  
          "status",  
          "Student Status",  
          [  
            { value: "active", label: "Active" },  
            { value: "inactive", label: "Inactive" },  
            { value: "graduated", label: "Graduated" }  
          ],  
          true,  
          student.status || "active"  
        )}  
  
  
        ${formButtons("Update Student")}  
  
      </form>  
    `,  
  
    formData =>  
      updateStudent(  
        studentId,  
        formData,  
        document.getElementById(  
          "editStudentForm"  
        )  
      )  
  );  
  
  
  // ---------------------------------------------------  
  // Uppercase matriculation number  
  // ---------------------------------------------------  
  
  const matricInput =  
    document.getElementById(  
      "matricNumber"  
    );  
  
  if (matricInput) {  
  
    matricInput.addEventListener(  
      "input",  
      () => {  
  
        matricInput.value =  
          matricInput.value.toUpperCase();  
      }  
    );  
  }  
}


// =====================================================  
// UPDATE STUDENT  
// =====================================================  
  
async function updateStudent(  
  studentId,  
  formData,  
  form  
) {  
  
  const student =  
    students.find(  
      item =>  
        item.id === studentId  
    );  
  
  if (!student) {  
  
    showMessage(  
      "Student record could not be found.",  
      "error"  
    );  
  
    return;  
  }  
  
  
  const fullName =  
    cleanValue(  
      formData.get("fullName")  
    );  
  
  const matricNumber =  
    cleanValue(  
      formData.get("matricNumber")  
    ).toUpperCase();  
  
  const jambNumber =  
    cleanValue(  
      formData.get("jambNumber")  
    ).toUpperCase();  
  
  const phone =  
    cleanValue(  
      formData.get("phone")  
    );  
  
  const email =  
    cleanValue(  
      formData.get("email")  
    );  
  
  const dateOfBirth =  
    cleanValue(  
      formData.get("dateOfBirth")  
    );  
  
  const gender =  
    cleanValue(  
      formData.get("gender")  
    );  
  
  const facultyId =  
    cleanValue(  
      formData.get("facultyId")  
    );  
  
  const departmentId =  
    cleanValue(  
      formData.get("departmentId")  
    );  
  
  const programmeId =  
    cleanValue(  
      formData.get("programmeId")  
    );  
  
  const level =  
    cleanValue(  
      formData.get("level")  
    );  
  
  const academicSession =  
    cleanValue(  
      formData.get("academicSession")  
    );  
  
  const admissionYear =  
    Number(  
      cleanValue(  
        formData.get("admissionYear")  
      )  
    );  
  
  const graduationYear =  
    Number(  
      cleanValue(  
        formData.get("graduationYear")  
      )  
    );  
  
  const admissionType =  
    cleanValue(  
      formData.get("admissionType")  
    );  
  
  const status =  
    cleanValue(  
      formData.get("status")  
    ) || "active";  
  
  
  if (  
    !fullName ||  
    !matricNumber ||  
    !jambNumber ||  
    !dateOfBirth ||  
    !gender ||  
    !facultyId ||  
    !departmentId ||  
    !programmeId ||  
    !level ||  
    !academicSession ||  
    !admissionYear ||  
    !graduationYear ||  
    !admissionType  
  ) {  
  
    showMessage(  
      "Please complete all required fields.",  
      "error"  
    );  
  
    return;  
  }  
  
  
  const matricPattern =  
    /^[A-Z0-9\/_-]+$/;  
  
  if (  
    !matricPattern.test(  
      matricNumber  
    )  
  ) {  
  
    showMessage(  
      "Invalid Matriculation Number.",  
      "error"  
    );  
  
    return;  
  }  
  
  
  if (  
    graduationYear <=  
    admissionYear  
  ) {  
  
    showMessage(  
      "Year of Graduation must be after Admission Year.",  
      "error"  
    );  
  
    return;  
  }  
  
  
  const selectedFaculty =  
    faculties.find(  
      item =>  
        item.id === facultyId  
    );  
  
  const selectedDepartment =  
    departments.find(  
      item =>  
        item.id === departmentId  
    );  
  
  const selectedProgramme =  
    programmes.find(  
      item =>  
        item.id === programmeId  
    );  
  
  
  if (  
    !selectedFaculty ||  
    !selectedDepartment ||  
    !selectedProgramme  
  ) {  
  
    showMessage(  
      "Please select valid Faculty, Department and Programme.",  
      "error"  
    );  
  
    return;  
  }  
  
  
  setFormLoading(  
    form,  
    true,  
    "Updating..."  
  );  
  
  
  try {  
  
    // -------------------------------------------------  
    // Get all students in institution  
    // -------------------------------------------------  
  
    const snapshot =  
      await getDocs(  
        query(  
          collection(  
            db,  
            STUDENTS_COLLECTION  
          ),  
          where(  
            "institutionId",  
            "==",  
            currentInstitution.id  
          )  
        )  
      );  
  
  
    // -------------------------------------------------  
    // Duplicate checking  
    // Ignore the current student  
    // -------------------------------------------------  
  
    const duplicate =  
      snapshot.docs.find(  
        item => {  
  
          if (  
            item.id === studentId  
          ) {  
            return false;  
          }  
  
          const existing =  
            item.data();  
  
          const existingJamb =  
            cleanValue(  
              existing.jambNumber  
            ).toUpperCase();  
  
          const existingMatric =  
            cleanValue(  
              existing.matricNumber  
            ).toUpperCase();  
  
          return (  
            existingJamb === jambNumber ||  
            existingMatric === matricNumber  
          );  
        }  
      );  
  
  
    if (duplicate) {  
  
      const duplicateData =  
        duplicate.data();  
  
      if (  
        cleanValue(  
          duplicateData.jambNumber  
        ).toUpperCase() === jambNumber  
      ) {  
  
        showMessage(  
          "Another student already uses this JAMB Registration Number.",  
          "error"  
        );  
  
      } else {  
  
        showMessage(  
          "Another student already uses this Matriculation Number.",  
          "error"  
        );  
      }  
  
      return;  
    }  
  
  
    // -------------------------------------------------  
    // Update data  
    // -------------------------------------------------  
  
    const updatedData = {  
  
      fullName,  
  
      matricNumber,  
  
      jambNumber,  
  
      phone,  
  
      email,  
  
      dateOfBirth,  
  
      gender,  
  
      facultyId,  
  
      faculty:  
        selectedFaculty.name ||  
        selectedFaculty.facultyName ||  
        "",  
  
      departmentId,  
  
      department:  
        selectedDepartment.name ||  
        selectedDepartment.departmentName ||  
        "",  
  
      programmeId,  
  
      programme:  
        selectedProgramme.name ||  
        selectedProgramme.programmeName ||  
        "",  
  
      level,  
  
      academicSession,  
  
      admissionYear,  
  
      graduationYear,  
  
      admissionType,  
  
      status,  
  
      updatedAt:  
        serverTimestamp()  
    };  
  
  
    // -------------------------------------------------  
    // IMPORTANT:  
    // We do NOT modify accountCreated,  
    // accountStatus or verification fields.  
    //  
    // Therefore editing a student does not  
    // destroy the student's account information.  
    // -------------------------------------------------  
  
    await updateDoc(  
      doc(  
        db,  
        STUDENTS_COLLECTION,  
        studentId  
      ),  
      updatedData  
    );  
  
  
    await createActivity(  
      "Student Updated",  
      `${fullName}'s student record was updated.`  
    );  
  
  
    closeModal();  
  
  
    showMessage(  
      `Student "${fullName}" was updated successfully.`,  
      "success"  
    );  
  
  
    await loadStudents();  
  
    updateStatistics();  
  
  
  } catch (error) {  
  
    console.error(  
      "Failed to update student:",  
      error  
    );  
  
    showMessage(  
      getFirebaseErrorMessage(error),  
      "error"  
    );  
  
  } finally {  
  
    setFormLoading(  
      form,  
      false,  
      "Update Student"  
    );  
  }  
}

// =====================================================  
// DELETE STUDENT  
// =====================================================  
  
async function deleteStudent(studentId) {  
  
  const student =  
    students.find(  
      item =>  
        item.id === studentId  
    );  
  
  if (!student) {  
  
    showMessage(  
      "Student record could not be found.",  
      "error"  
    );  
  
    return;  
  }  
  
  
  const accountExists =  
    student.accountCreated === true ||  
    student.accountStatus === "active";  
  
  
  // ---------------------------------------------------  
  // If account exists, recommend deactivation  
  // ---------------------------------------------------  
  
  if (accountExists) {  
  
    const deactivate =  
      confirm(  
        `This student already has an account.\n\n` +  
        `Student: ${student.fullName}\n` +  
        `Matric: ${student.matricNumber}\n\n` +  
        `It is safer to deactivate the student instead of permanently deleting the record.\n\n` +  
        `Do you want to deactivate this student?`  
      );  
  
  
    if (deactivate) {  
  
      try {  
  
        await updateDoc(  
          doc(  
            db,  
            STUDENTS_COLLECTION,  
            studentId  
          ),  
          {  
            status: "inactive",  
            updatedAt:  
              serverTimestamp()  
          }  
        );  
  
  
        await createActivity(  
          "Student Deactivated",  
          `${student.fullName} was deactivated.`  
        );  
  
  
        showMessage(  
          `Student "${student.fullName}" has been deactivated.`,  
          "success"  
        );  
  
  
        await loadStudents();  
  
        updateStatistics();  
  
      } catch (error) {  
  
        console.error(  
          "Failed to deactivate student:",  
          error  
        );  
  
        showMessage(  
          getFirebaseErrorMessage(error),  
          "error"  
        );  
      }  
  
    }  
  
    return;  
  }  
  
  
  // ---------------------------------------------------  
  // Permanent deletion  
  // ---------------------------------------------------  
  
  const confirmed =  
    confirm(  
      `Delete Student?\n\n` +  
      `Name: ${student.fullName}\n` +  
      `Matric: ${student.matricNumber}\n\n` +  
      `This permanently removes the student record.\n` +  
      `This action should only be used when the student has no account or related records.\n\n` +  
      `Continue?`  
    );  
  
  
  if (!confirmed) {  
    return;  
  }  
  
  
  try {  
  
    await deleteDoc(  
      doc(  
        db,  
        STUDENTS_COLLECTION,  
        studentId  
      )  
    );  
  
  
    await createActivity(  
      "Student Deleted",  
      `${student.fullName} was removed from student records.`  
    );  
  
  
    showMessage(  
      `Student "${student.fullName}" was deleted successfully.`,  
      "success"  
    );  
  
  
    await loadStudents();  
  
    updateStatistics();  
  
  
  } catch (error) {  
  
    console.error(  
      "Failed to delete student:",  
      error  
    );  
  
    showMessage(  
      getFirebaseErrorMessage(error),  
      "error"  
    );  
  }  
}  
  
// =====================================================  
// RENDER STUDENTS TABLE  
// =====================================================  
  
function renderStudents(studentList) {  
  
  const tableBody =  
    document.getElementById(  
      "studentsTableBody"  
    );  
  
  if (!tableBody) {  
    return;  
  }  
  
  
  if (!studentList.length) {  
  
    tableBody.innerHTML = `  
      <tr>  
        <td  
          colspan="10"  
          class="empty-state"  
        >  
          No student records found.  
        </td>  
      </tr>  
    `;  
  
    return;  
  }  
  
  
  tableBody.innerHTML =  
    studentList.map(  
      student => {  
  
        const accountStatus =  
          student.accountStatus ||  
          (  
            student.accountCreated  
              ? "Active"  
              : "Not Created"  
          );  
  
  
        return `  
          <tr>  
  
            <td>  
              ${escapeHtml(  
                student.fullName || "-"  
              )}  
            </td>  
  
            <td>  
              ${escapeHtml(  
                student.matricNumber || "-"  
              )}  
            </td>  
  
            <td>  
              ${escapeHtml(  
                student.jambNumber || "-"  
              )}  
            </td>  
  
            <td>  
              ${escapeHtml(  
                student.faculty || "-"  
              )}  
            </td>  
  
            <td>  
              ${escapeHtml(  
                student.department || "-"  
              )}  
            </td>  
  
            <td>  
              ${escapeHtml(  
                student.programme || "-"  
              )}  
            </td>  
  
            <td>  
              ${escapeHtml(  
                student.level  
                  ? student.level + "L"  
                  : "-"  
              )}  
            </td>  
  
            <td>  
              ${escapeHtml(  
                accountStatus  
              )}  
            </td>  
  
            <td>  
              ${escapeHtml(  
                student.status || "-"  
              )}  
            </td>  
  
            <td>  
  
              <div class="table-actions">  
  
                <button  
                  type="button"  
                  class="btn btn-secondary btn-sm"  
                  onclick="viewStudent('${student.id}')"  
                >  
                  View  
                </button>  
  
                <button  
                  type="button"  
                  class="btn btn-primary btn-sm"  
                  onclick="editStudent('${student.id}')"  
                >  
                  Edit  
                </button>  
  
                <button  
                  type="button"  
                  class="btn btn-danger btn-sm"  
                  onclick="deleteStudent('${student.id}')"  
                >  
                  Delete  
                </button>  
  
              </div>  
  
            </td>  
  
          </tr>  
        `;  
      }  
    ).join("");  
}  


// =====================================================  
// VERIFY STUDENT  
// =====================================================  
  
async function verifyStudent() {  
  
  const jambNumber =  
    document  
      .getElementById("jambNumber")  
      ?.value  
      .trim()  
      .toUpperCase();  
  
  const dateOfBirth =  
    document  
      .getElementById("dateOfBirth")  
      ?.value  
      .trim();  
  
  
  if (  
    !jambNumber ||  
    !dateOfBirth  
  ) {  
  
    showMessage(  
      "Please enter your JAMB Registration Number and Date of Birth.",  
      "error"  
    );  
  
    return;  
  }  
  
  
  try {  
  
    // -------------------------------------------------  
    // Search using JAMB only  
    // -------------------------------------------------  
  
    const studentQuery =  
      query(  
        collection(  
          db,  
          "studentVerifications"  
        ),  
        where(  
          "jambNumber",  
          "==",  
          jambNumber  
        )  
      );  
  
  
    const snapshot =  
      await getDocs(  
        studentQuery  
      );  
  
  
    if (snapshot.empty) {  
  
      showMessage(  
        "Student not found. Please check your JAMB Registration Number.",  
        "error"  
      );  
  
      return;  
    }  
  
  
    // -------------------------------------------------  
    // Find matching Date of Birth in JavaScript  
    // -------------------------------------------------  
  
    let student = null;  
  
  
    snapshot.forEach(  
      item => {  
  
        const data =  
          item.data();  
  
        if (  
          cleanValue(  
            data.dateOfBirth  
          ) ===  
          dateOfBirth  
        ) {  
  
          student = {  
            id: item.id,  
            ...data  
          };  
        }  
      }  
    );  
  
  
    if (!student) {  
  
      showMessage(  
        "Student not found. The JAMB Number and Date of Birth do not match.",  
        "error"  
      );  
  
      return;  
    }  
  
  
    // =================================================  
    // STUDENT FOUND  
    // =================================================  
  
    const accountCreated =  
      student.accountCreated === true ||  
      student.accountStatus === "active";  
  
  
    if (accountCreated) {  
  
      showVerificationSuccess({  
        title:  
          "Verification Successful",  
  
        message:  
          "You already have an account. Please login to continue.",  
  
        fullName:  
          student.fullName,  
  
        matricNumber:  
          student.matricNumber,  
  
        actionText:  
          "Go to Login",  
  
        actionUrl:  
          "login.html"  
      });  
  
      return;  
    }  
  
  
    // =================================================  
    // STUDENT HAS NO ACCOUNT  
    // =================================================  
  
    showVerificationSuccess({  
  
      title:  
        "Verification Successful",  
  
      message:  
        "Your student record has been verified successfully. Please continue to create your account.",  
  
      fullName:  
        student.fullName,  
  
      matricNumber:  
        student.matricNumber,  
  
      actionText:  
        "Create Student Account",  
  
      actionUrl:  
        "student-account-creation.html"  
    });  
  
  
  } catch (error) {  
  
    console.error(  
      "Student verification failed:",  
      error  
    );  
  
    showMessage(  
      "Unable to verify student at the moment. Please try again.",  
      "error"  
    );  
  }  
}  
  
  
// =====================================================  
// SHOW VERIFICATION SUCCESS  
// =====================================================  
  
function showVerificationSuccess(data) {  
  
  const result =  
    document.getElementById(  
      "verificationResult"  
    );  
  
  
  if (!result) {  
    return;  
  }  
  
  
  result.innerHTML = `  
  
    <div class="verification-success">  
  
      <div class="verification-icon">  
        ✓  
      </div>  
  
      <h3>  
        ${escapeHtml(data.title)}  
      </h3>  
  
      <p>  
        ${escapeHtml(data.message)}  
      </p>  
  
      <div class="verified-student-info">  
  
        <div>  
          <strong>Full Name</strong>  
          <span>  
            ${escapeHtml(  
              data.fullName  
            )}  
          </span>  
        </div>  
  
        <div>  
          <strong>Matriculation Number</strong>  
          <span>  
            ${escapeHtml(  
              data.matricNumber  
            )}  
          </span>  
        </div>  
  
      </div>  
  
      <a  
        href="${escapeHtml(data.actionUrl)}"  
        class="btn btn-primary"  
      >  
        ${escapeHtml(data.actionText)}  
      </a>  
  
    </div>  
  
  `;  
}


   

// =====================================================
// ADD OFFICER FORM
// =====================================================

function openAddOfficerForm() {
  openModal(
    "Add Officer",
    `
      <form id="addOfficerForm">

        <!-- PERSONAL INFORMATION -->
        <div class="form-section-title">Personal Information</div>

        ${field("fullName", "Full Name")}
        ${field("email", "Email Address", "email")}
        ${field("phone", "Phone Number", "tel", false)}
        ${field("staffId", "Staff / Officer ID", "text", false)}

        <!-- ACCOUNT INFORMATION -->
        <div class="form-section-title">Officer Account</div>

        ${field("username", "Username")}

        ${field("password", "Temporary Password", "password")}

        ${field("confirmPassword", "Confirm Password", "password")}

        <!-- OFFICER ROLE -->
        <div class="form-section-title">Officer Role</div>

        ${selectField(
          "role",
          "Officer Type / Role",
          [
            "general_clearance_officer",
            "faculty_officer",
            "department_officer",
            "document_verification_officer",
            "student_verification_officer",
            "custom_officer"
          ],
          true,
          "department_officer"
        )}

        <!-- ASSIGNMENT -->
        <div class="form-section-title">Officer Assignment</div>

        ${selectField(
          "faculty",
          "Faculty",
          [
            "all",
            "specific"
          ],
          true,
          "specific"
        )}

        ${field("facultyName", "Assigned Faculty", "text", false)}

        ${field("department", "Assigned Department", "text", false)}

        ${field("programme", "Assigned Programme", "text", false)}

        ${selectField(
          "level",
          "Assigned Level",
          [
            "all",
            "100L",
            "200L",
            "300L",
            "400L",
            "500L"
          ],
          true,
          "all"
        )}

        <!-- ACCESS SCOPE -->
        <div class="form-section-title">Access Scope</div>

        ${selectField(
          "accessScope",
          "Student Access Scope",
          [
            "all_students",
            "specific_faculty",
            "specific_department",
            "specific_programme",
            "specific_level"
          ],
          true,
          "specific_department"
        )}

        <!-- PERMISSIONS -->
        <div class="form-section-title">Officer Permissions</div>

        <div class="permissions-container">

          <div class="permission-group">
            <h4>Students</h4>

            ${permissionCheckbox("viewStudents", "View Students", true)}
            ${permissionCheckbox("searchStudents", "Search Students", true)}
            ${permissionCheckbox("addStudent", "Add Student", false)}
            ${permissionCheckbox("editStudent", "Edit Student", false)}
            ${permissionCheckbox("deleteStudent", "Delete Student", false)}
          </div>

          <div class="permission-group">
            <h4>Student Verification</h4>

            ${permissionCheckbox("verifyStudent", "Verify Student", false)}
            ${permissionCheckbox("studentIssue", "Mark Student Issue", false)}
            ${permissionCheckbox("studentRemark", "Add Student Remark", false)}
            ${permissionCheckbox("viewStudentDocuments", "View Student Documents", true)}
          </div>

          <div class="permission-group">
            <h4>Clearance</h4>

            ${permissionCheckbox("viewClearance", "View Clearance", true)}
            ${permissionCheckbox("approveClearance", "Approve Clearance", false)}
            ${permissionCheckbox("clearanceIssue", "Raise Clearance Issue", false)}
            ${permissionCheckbox("clearanceRemark", "Add Clearance Remark", false)}
            ${permissionCheckbox("completeClearance", "Complete Clearance", false)}
          </div>

          <div class="permission-group">
            <h4>Documents</h4>

            ${permissionCheckbox("viewDocuments", "View Documents", true)}
            ${permissionCheckbox("verifyDocuments", "Verify Documents", false)}
            ${permissionCheckbox("approveDocuments", "Approve Documents", false)}
            ${permissionCheckbox("rejectDocuments", "Reject Documents", false)}
            ${permissionCheckbox("requestDocumentReplacement", "Request Document Replacement", false)}
          </div>

          <div class="permission-group">
            <h4>Reports</h4>

            ${permissionCheckbox("viewReports", "View Reports", false)}
            ${permissionCheckbox("generateReports", "Generate Reports", false)}
            ${permissionCheckbox("downloadReports", "Download / Print Reports", false)}
          </div>

          <div class="permission-group">
            <h4>Notifications</h4>

            ${permissionCheckbox("viewNotifications", "View Notifications", true)}
            ${permissionCheckbox("sendNotifications", "Send Notifications", false)}
          </div>

        </div>

        <!-- ACCOUNT STATUS -->
        <div class="form-section-title">Account Status</div>

        ${selectField(
          "status",
          "Status",
          ["active", "inactive"],
          true,
          "active"
        )}

        ${formButtons("Create Officer")}

      </form>
    `,
    saveOfficer
  );

  setupOfficerPermissionControls();
}

// =====================================================
// PERMISSION CHECKBOX
// =====================================================

function permissionCheckbox(name, label, checked = false) {
  return `
    <label class="permission-checkbox">
      <input
        type="checkbox"
        name="permission_${name}"
        value="true"
        ${checked ? "checked" : ""}
      >
      <span>${label}</span>
    </label>
  `;
}

// =====================================================
// PERMISSION CONTROL
// =====================================================

function setupOfficerPermissionControls() {
  const roleField = document.querySelector('[name="role"]');

  if (!roleField) return;

  roleField.addEventListener("change", function () {
    const role = this.value;

    const permissions = {
      general_clearance_officer: [
        "viewStudents",
        "searchStudents",
        "viewStudentDocuments",
        "viewClearance",
        "approveClearance",
        "clearanceIssue",
        "clearanceRemark",
        "completeClearance",
        "viewDocuments",
        "verifyDocuments",
        "approveDocuments",
        "rejectDocuments",
        "requestDocumentReplacement",
        "viewNotifications"
      ],

      faculty_officer: [
        "viewStudents",
        "searchStudents",
        "viewStudentDocuments",
        "viewClearance",
        "approveClearance",
        "clearanceIssue",
        "clearanceRemark",
        "viewDocuments",
        "verifyDocuments",
        "approveDocuments",
        "rejectDocuments",
        "viewNotifications"
      ],

      department_officer: [
        "viewStudents",
        "searchStudents",
        "viewStudentDocuments",
        "viewClearance",
        "approveClearance",
        "clearanceIssue",
        "clearanceRemark",
        "viewDocuments",
        "verifyDocuments",
        "approveDocuments",
        "rejectDocuments",
        "viewNotifications"
      ],

      document_verification_officer: [
        "viewStudents",
        "searchStudents",
        "viewStudentDocuments",
        "viewDocuments",
        "verifyDocuments",
        "approveDocuments",
        "rejectDocuments",
        "requestDocumentReplacement",
        "viewNotifications"
      ],

      student_verification_officer: [
        "viewStudents",
        "searchStudents",
        "verifyStudent",
        "studentIssue",
        "studentRemark",
        "viewStudentDocuments",
        "viewNotifications"
      ],

      custom_officer: []
    };

    document
      .querySelectorAll('[name^="permission_"]')
      .forEach((checkbox) => {
        const permissionName = checkbox.name.replace("permission_", "");

        if (permissions[role] && permissions[role].includes(permissionName)) {
          checkbox.checked = true;
        } else if (role !== "custom_officer") {
          checkbox.checked = false;
        }
      });
  });
}

// =====================================================
// SAVE OFFICER
// =====================================================

async function saveOfficer(formData, form) {
  const fullName = cleanValue(formData.get("fullName"));
  const email = cleanValue(formData.get("email")).toLowerCase();
  const phone = cleanValue(formData.get("phone"));
  const staffId = cleanValue(formData.get("staffId"));

  const username = cleanValue(formData.get("username")).toLowerCase();
  const password = formData.get("password") || "";
  const confirmPassword = formData.get("confirmPassword") || "";

  const role = cleanValue(formData.get("role"));
  const faculty = cleanValue(formData.get("faculty"));
  const facultyName = cleanValue(formData.get("facultyName"));
  const department = cleanValue(formData.get("department"));
  const programme = cleanValue(formData.get("programme"));
  const level = cleanValue(formData.get("level"));
  const accessScope = cleanValue(formData.get("accessScope"));

  const status = cleanValue(formData.get("status")) || "active";

  // ===================================================
  // VALIDATION
  // ===================================================

  if (!fullName || !email || !username || !password || !confirmPassword || !role) {
    showMessage(
      "Full Name, Email, Username, Password and Officer Role are required.",
      "error"
    );
    return;
  }

  if (password !== confirmPassword) {
    showMessage("Password and Confirm Password do not match.", "error");
    return;
  }

  if (password.length < 6) {
    showMessage(
      "Temporary Password must contain at least 6 characters.",
      "error"
    );
    return;
  }

  if (faculty === "specific" && !facultyName) {
    showMessage("Please enter the assigned Faculty.", "error");
    return;
  }

  if (accessScope === "specific_department" && !department) {
    showMessage("Please enter the assigned Department.", "error");
    return;
  }

  if (accessScope === "specific_programme" && !programme) {
    showMessage("Please enter the assigned Programme.", "error");
    return;
  }

  // ===================================================
  // COLLECT PERMISSIONS
  // ===================================================

  const permissions = {};

  form
    .querySelectorAll('[name^="permission_"]')
    .forEach((checkbox) => {
      const permissionName = checkbox.name.replace("permission_", "");
      permissions[permissionName] = checkbox.checked;
    });

  // ===================================================
  // DATA TO SAVE
  // ===================================================

  const officerData = {
    institutionId: currentInstitution.id,

    fullName,
    email,
    phone,
    staffId,

    username,

    role,

    assignment: {
      faculty: faculty || "specific",
      facultyName,
      department,
      programme,
      level: level || "all"
    },

    accessScope,

    permissions,

    status,

    createdBy: currentUser.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  setFormLoading(form, true, "Creating Officer...");

  try {

    // =================================================
    // CREATE FIREBASE AUTH ACCOUNT
    // =================================================

    /*
      IMPORTANT:
      The Auth account should be created using a secondary
      Firebase Auth instance so the current Super Admin
      does NOT get logged out.
    */

    let officerAuthUser = null;

    try {
      if (
        typeof secondaryAuth !== "undefined" &&
        secondaryAuth
      ) {
        const credential = await createUserWithEmailAndPassword(
          secondaryAuth,
          email,
          password
        );

        officerAuthUser = credential.user;
      }
    } catch (authError) {
      console.error("Officer Auth creation failed:", authError);

      if (authError.code === "auth/email-already-in-use") {
        showMessage(
          "This email address is already registered.",
          "error"
        );
      } else {
        showMessage(
          getFirebaseErrorMessage(authError),
          "error"
        );
      }

      return;
    }

    // =================================================
    // SAVE OFFICER RECORD TO FIRESTORE
    // =================================================

    if (officerAuthUser) {
      officerData.userId = officerAuthUser.uid;
    }

    const officerRef = await addDoc(
      collection(db, OFFICERS_COLLECTION),
      officerData
    );

    // =================================================
    // ACTIVITY LOG
    // =================================================

    await createActivity(
      "Officer Added",
      `${fullName} was added as ${role}.`
    );

    // =================================================
    // SUCCESS
    // =================================================

    closeModal();

    showMessage(
      `Officer "${fullName}" was created successfully.`,
      "success"
    );

    await loadOfficers();
    updateStatistics();

  } catch (error) {

    console.error(
      "Failed to add officer:",
      error
    );

    showMessage(
      getFirebaseErrorMessage(error),
      "error"
    );

  } finally {

    setFormLoading(
      form,
      false,
      "Create Officer"
    );

  }
}




// =====================================================
// ADD FACULTY
// =====================================================

function openAddFacultyForm() {
  openModal(
    "Add Faculty",
    `
      <form id="addFacultyForm">
        ${field("name", "Faculty Name")}
        ${field("code", "Faculty Code", "text", false)}
        ${field("dean", "Dean / Head", "text", false)}
        ${field("email", "Official Email", "email", false)}
        ${field("phone", "Phone Number", "tel", false)}
        ${selectField("status", "Status", ["active", "inactive"], true, "active")}
        ${textareaField("description", "Description")}
        ${formButtons("Save Faculty")}
      </form>
    `,
    saveFaculty
  );
}

// =====================================================
// SAVE FACULTY
// =====================================================

async function saveFaculty(formData, form) {
  const data = {
    institutionId: currentInstitution.id,
    name: cleanValue(formData.get("name")),
    code: cleanValue(formData.get("code")).toUpperCase(),
    dean: cleanValue(formData.get("dean")),
    email: cleanValue(formData.get("email")),
    phone: cleanValue(formData.get("phone")),
    status: cleanValue(formData.get("status")) || "active",
    description: cleanValue(formData.get("description")),
    createdBy: currentUser.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  if (!data.name) {
    showMessage("Faculty Name is required.", "error");
    return;
  }

  setFormLoading(form, true, "Saving...");

  try {
    await addDoc(collection(db, FACULTIES_COLLECTION), data);

    await createActivity("Faculty Added", `${data.name} was added as a faculty.`);

    closeModal();
    showMessage(`Faculty "${data.name}" was added successfully.`, "success");
    await loadFaculties();
    updateStatistics();
  } catch (error) {
    console.error("Failed to add faculty:", error);
    showMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    setFormLoading(form, false, "Save Faculty");
  }
}

// =====================================================
// ADD DEPARTMENT
// =====================================================

function openAddDepartmentForm() {
  const facultyOptions = faculties.map(faculty => ({
    value: faculty.id,
    label: faculty.name || faculty.facultyName || "Faculty"
  }));

  openModal(
    "Add Department",
    `
      <form id="addDepartmentForm">
        ${field("name", "Department Name")}
        ${field("code", "Department Code", "text", false)}
        ${facultyOptions.length ? selectField("facultyId", "Faculty", facultyOptions) : field("facultyName", "Faculty Name")}
        ${field("headOfDepartment", "Head of Department", "text", false)}
        ${field("email", "Department Email", "email", false)}
        ${selectField("status", "Status", ["active", "inactive"], true, "active")}
        ${formButtons("Save Department")}
      </form>
    `,
    saveDepartment
  );
}

// =====================================================
// SAVE DEPARTMENT
// =====================================================

async function saveDepartment(formData, form) {
  const facultyId = cleanValue(formData.get("facultyId"));
  let facultyName = cleanValue(formData.get("facultyName"));

  if (facultyId) {
    const faculty = faculties.find(item => item.id === facultyId);
    facultyName = faculty?.name || faculty?.facultyName || "";
  }

  const data = {
    institutionId: currentInstitution.id,
    name: cleanValue(formData.get("name")),
    code: cleanValue(formData.get("code")).toUpperCase(),
    facultyId: facultyId || null,
    facultyName,
    headOfDepartment: cleanValue(formData.get("headOfDepartment")),
    email: cleanValue(formData.get("email")),
    status: cleanValue(formData.get("status")) || "active",
    createdBy: currentUser.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  if (!data.name || !facultyName) {
    showMessage("Department Name and Faculty are required.", "error");
    return;
  }

  setFormLoading(form, true, "Saving...");

  try {
    await addDoc(collection(db, DEPARTMENTS_COLLECTION), data);

    await createActivity("Department Added", `${data.name} was added under ${facultyName}.`);

    closeModal();
    showMessage(`Department "${data.name}" was added successfully.`, "success");
    await loadDepartments();
    updateStatistics();
  } catch (error) {
    console.error("Failed to add department:", error);
    showMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    setFormLoading(form, false, "Save Department");
  }
}

// =====================================================
// ADD PROGRAMME
// =====================================================

function openAddProgrammeForm() {
  openModal(
    "Add Programme",
    `
      <form id="addProgrammeForm">
        ${field("name", "Programme Name")}
        ${field("code", "Programme Code", "text", false)}
        ${field("faculty", "Faculty")}
        ${field("department", "Department")}
        ${selectField("duration", "Programme Duration", ["2 years", "3 years", "4 years", "5 years", "6 years", "7 years"])}
        ${selectField("award", "Award", ["Certificate", "ND", "NCE", "HND", "B.Sc", "B.A", "B.Ed", "B.Tech", "LL.B", "MBBS", "M.Sc", "M.A", "Ph.D"])}
        ${selectField("status", "Status", ["active", "inactive"], true, "active")}
        ${textareaField("description", "Description")}
        ${formButtons("Save Programme")}
      </form>
    `,
    saveProgramme
  );
}

// =====================================================
// SAVE PROGRAMME
// =====================================================

async function saveProgramme(formData, form) {
  const data = {
    institutionId: currentInstitution.id,
    name: cleanValue(formData.get("name")),
    code: cleanValue(formData.get("code")).toUpperCase(),
    faculty: cleanValue(formData.get("faculty")),
    department: cleanValue(formData.get("department")),
    duration: cleanValue(formData.get("duration")),
    award: cleanValue(formData.get("award")),
    status: cleanValue(formData.get("status")) || "active",
    description: cleanValue(formData.get("description")),
    createdBy: currentUser.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  if (!data.name || !data.faculty || !data.department || !data.duration || !data.award) {
    showMessage("Please complete all required programme information.", "error");
    return;
  }

  setFormLoading(form, true, "Saving...");

  try {
    await addDoc(collection(db, PROGRAMMES_COLLECTION), data);

    await createActivity("Programme Added", `${data.name} was added successfully.`);

    closeModal();
    showMessage(`Programme "${data.name}" was added successfully.`, "success");
    await loadProgrammes();
    updateStatistics();
  } catch (error) {
    console.error("Failed to add programme:", error);
    showMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    setFormLoading(form, false, "Save Programme");
  }
}

// =====================================================
// ADD DOCUMENT REQUIREMENT
// =====================================================

// =====================================================
// DOCUMENT REQUIREMENTS
// COMPLETE MODULE
// =====================================================


// =====================================================
// HELPER: BUILD CHECKBOXES
// =====================================================

function buildDocumentCheckboxes(
  name,
  items,
  selectedValues = [],
  columns = 2
) {

  if (!Array.isArray(items) || !items.length) {
    return `
      <div class="document-empty-option">
        No records available.
      </div>
    `;
  }

  return `
    <div
      class="document-checkbox-grid"
      style="
        display:grid;
        grid-template-columns:repeat(${columns}, minmax(0, 1fr));
        gap:10px;
        margin-top:8px;
      "
    >

      ${items.map(item => {

        const value = item.value;
        const label = item.label;

        const checked =
          selectedValues.includes(value)
            ? "checked"
            : "";

        return `
          <label
            style="
              display:flex;
              align-items:center;
              gap:8px;
              padding:8px;
              cursor:pointer;
              line-height:1.4;
            "
          >

            <input
              type="checkbox"
              name="${name}"
              value="${escapeHtml(value)}"
              ${checked}
              style="
                width:18px;
                height:18px;
                flex-shrink:0;
              "
            >

            <span>
              ${escapeHtml(label)}
            </span>

          </label>
        `;

      }).join("")}

    </div>
  `;
}


// =====================================================
// GET FACULTY OPTIONS
// =====================================================

function getDocumentFacultyOptions() {

  return faculties.map(faculty => ({
    value: faculty.id,
    label:
      faculty.name ||
      faculty.facultyName ||
      faculty.title ||
      "Unnamed Faculty"
  }));

}


// =====================================================
// GET DEPARTMENT OPTIONS
// =====================================================

function getDocumentDepartmentOptions() {

  return departments.map(department => ({
    value: department.id,
    label:
      department.name ||
      department.departmentName ||
      department.title ||
      "Unnamed Department"
  }));

}


// =====================================================
// GET PROGRAMME OPTIONS
// =====================================================

function getDocumentProgrammeOptions() {

  return programmes.map(programme => ({
    value: programme.id,
    label:
      programme.name ||
      programme.programmeName ||
      programme.title ||
      "Unnamed Programme"
  }));

}


// =====================================================
// GET OFFICER OPTIONS
// =====================================================

function getDocumentOfficerOptions() {

  return officers.map(officer => ({
    value: officer.id,
    label:
      officer.fullName ||
      officer.name ||
      officer.officerName ||
      officer.username ||
      "Unnamed Officer"
  }));

}


// =====================================================
// LEVEL OPTIONS
// =====================================================

const DOCUMENT_LEVEL_OPTIONS = [
  {
    value: "100L",
    label: "100L"
  },
  {
    value: "200L",
    label: "200L"
  },
  {
    value: "300L",
    label: "300L"
  },
  {
    value: "400L",
    label: "400L"
  },
  {
    value: "500L",
    label: "500L"
  },
  {
    value: "600L",
    label: "600L"
  },
  {
    value: "all_levels",
    label: "All Levels"
  }
];


// =====================================================
// SUBMITTER OPTIONS
// =====================================================

const DOCUMENT_SUBMITTER_OPTIONS = [
  {
    value: "all_students",
    label: "All Students"
  },
  {
    value: "new_students",
    label: "New Students"
  },
  {
    value: "returning_students",
    label: "Returning Students"
  },
  {
    value: "final_year_student",
    label: "Final Year Student"
  },
  {
    value: "graduating_student",
    label: "Graduating Student"
  },
  {
    value: "specific_faculty",
    label: "Specific Faculty"
  },
  {
    value: "specific_department",
    label: "Specific Department"
  },
  {
    value: "specific_programme",
    label: "Specific Programme"
  }
];


// =====================================================
// FILE TYPE OPTIONS
// =====================================================

const DOCUMENT_FILE_TYPE_OPTIONS = [
  {
    value: "pdf",
    label: "PDF"
  },
  {
    value: "jpg_jpeg",
    label: "JPG / JPEG"
  },
  {
    value: "png",
    label: "PNG"
  },
  {
    value: "doc_docx",
    label: "DOC / DOCX"
  }
];


// =====================================================
// OPEN ADD DOCUMENT FORM
// =====================================================

function openAddDocumentForm() {

  const facultyOptions =
    getDocumentFacultyOptions();

  const departmentOptions =
    getDocumentDepartmentOptions();

  const programmeOptions =
    getDocumentProgrammeOptions();

  const officerOptions =
    getDocumentOfficerOptions();


  openModal(

    "Add Clearance Document Requirement",

    `

      <form id="addDocumentForm">

        <!-- =====================================
             1. BASIC INFORMATION
        ====================================== -->

        <div class="form-section">

          <h3>1. Basic Information</h3>

          ${field(
            "name",
            "Document Name",
            true,
            "e.g. School Fees Receipt"
          )}

          ${textareaField(
            "description",
            "Description",
            false
          )}

          ${selectField(
            "category",
            "Document Category",
            [
              "Academic",
              "Library",
              "Finance",
              "Department",
              "Faculty",
              "Health",
              "Student Affairs",
              "Security",
              "Personal",
              "General"
            ],
            true
          )}

        </div>


        <!-- =====================================
             2. DOCUMENT REQUIREMENT
        ====================================== -->

        <div class="form-section">

          <h3>2. Document Requirement</h3>

          ${selectField(
            "required",
            "Is this document required?",
            [
              {
                value: "yes",
                label: "Required"
              },
              {
                value: "no",
                label: "Optional"
              }
            ],
            true,
            "yes"
          )}


          <div class="form-group">

            <label>
              Who should submit this document?
            </label>

            ${buildDocumentCheckboxes(
              "submitterTypes",
              DOCUMENT_SUBMITTER_OPTIONS,
              ["all_students"],
              2
            )}

          </div>


          <div class="form-group">

            <label>
              Applicable Level
            </label>

            ${buildDocumentCheckboxes(
              "applicableLevels",
              DOCUMENT_LEVEL_OPTIONS,
              ["all_levels"],
              3
            )}

          </div>

        </div>


        <!-- =====================================
             3. SUBMISSION SETTINGS
        ====================================== -->

        <div class="form-section">

          <h3>3. Submission Settings</h3>

          ${selectField(
            "submissionType",
            "Submission Type",
            [
              {
                value: "upload",
                label: "Upload File"
              },
              {
                value: "information",
                label: "Enter Information"
              },
              {
                value: "both",
                label: "Both"
              }
            ],
            true,
            "upload"
          )}


          <div class="form-group">

            <label>
              Allowed File Types
            </label>

            ${buildDocumentCheckboxes(
              "allowedFileTypes",
              DOCUMENT_FILE_TYPE_OPTIONS,
              ["pdf"],
              2
            )}

          </div>


          ${field(
            "maxFileSizeMB",
            "Maximum File Size (MB)",
            true,
            "e.g. 5"
          )}


          ${field(
            "maxFiles",
            "Maximum Number of Files",
            true,
            "e.g. 1"
          )}


          ${selectField(
            "allowReplacement",
            "Allow document replacement?",
            [
              {
                value: "yes",
                label: "Yes"
              },
              {
                value: "no",
                label: "No"
              }
            ],
            true,
            "yes"
          )}

        </div>


        <!-- =====================================
             4. VERIFICATION SETTINGS
        ====================================== -->

        <div class="form-section">

          <h3>4. Verification Settings</h3>


          ${selectField(
            "verifierType",
            "Who verifies this document?",
            [
              {
                value: "specific_officer",
                label: "Specific Officer"
              },
              {
                value: "department_officer",
                label: "Department Officer"
              },
              {
                value: "faculty_officer",
                label: "Faculty Officer"
              },
              {
                value: "clearance_officer",
                label: "Any Clearance Officer"
              }
            ],
            true,
            "clearance_officer"
          )}


          <div class="form-group">

            <label>
              Specific Officer
            </label>

            ${
              officerOptions.length
                ? buildDocumentCheckboxes(
                    "specificOfficerIds",
                    officerOptions,
                    [],
                    1
                  )
                : `
                  <p class="form-help">
                    No officers have been added yet.
                  </p>
                `
            }

          </div>


          ${selectField(
            "verificationRequired",
            "Verification required?",
            [
              {
                value: "yes",
                label: "Yes"
              },
              {
                value: "no",
                label: "No"
              }
            ],
            true,
            "yes"
          )}


          ${selectField(
            "allowRejection",
            "Can officer reject it?",
            [
              {
                value: "yes",
                label: "Yes"
              },
              {
                value: "no",
                label: "No"
              }
            ],
            true,
            "yes"
          )}


          ${selectField(
            "requireRejectionReason",
            "Require rejection reason?",
            [
              {
                value: "yes",
                label: "Yes"
              },
              {
                value: "no",
                label: "No"
              }
            ],
            true,
            "yes"
          )}

        </div>


        <!-- =====================================
             5. ASSIGNMENT
        ====================================== -->

        <div class="form-section">

          <h3>5. Assignment</h3>


          <div class="form-group">

            <label>
              Faculty
            </label>

            ${
              facultyOptions.length
                ? buildDocumentCheckboxes(
                    "facultyIds",
                    facultyOptions,
                    [],
                    2
                  )
                : `
                  <p class="form-help">
                    No faculties have been added yet.
                  </p>
                `
            }

          </div>


          <div class="form-group">

            <label>
              Department
            </label>

            ${
              departmentOptions.length
                ? buildDocumentCheckboxes(
                    "departmentIds",
                    departmentOptions,
                    [],
                    2
                  )
                : `
                  <p class="form-help">
                    No departments have been added yet.
                  </p>
                `
            }

          </div>


          <div class="form-group">

            <label>
              Programme
            </label>

            ${
              programmeOptions.length
                ? buildDocumentCheckboxes(
                    "programmeIds",
                    programmeOptions,
                    [],
                    2
                  )
                : `
                  <p class="form-help">
                    No programmes have been added yet.
                  </p>
                `
            }

          </div>


          <div class="form-group">

            <label>
              Assignment Level
            </label>

            ${buildDocumentCheckboxes(
              "assignmentLevels",
              DOCUMENT_LEVEL_OPTIONS,
              ["all_levels"],
              3
            )}

          </div>

        </div>


        <!-- =====================================
             DOCUMENT STATUS
        ====================================== -->

        <div class="form-section">

          <h3>⚙️ Document Status</h3>

          ${selectField(
            "status",
            "Status",
            [
              {
                value: "active",
                label: "Active"
              },
              {
                value: "inactive",
                label: "Inactive"
              }
            ],
            true,
            "active"
          )}

        </div>


        <!-- =====================================
             PREVIEW AREA
        ====================================== -->

        <div
          id="documentPreviewArea"
          style="
            display:none;
            margin-top:20px;
            padding:20px;
            border:1px solid #ddd;
            border-radius:12px;
            background:#f8f9fa;
          "
        >

          <h3>
            👁️ Preview Document Requirement
          </h3>

          <div id="documentPreviewContent"></div>

          <button
            type="button"
            class="btn btn-secondary"
            id="backToDocumentFormButton"
          >
            ← Back to Edit
          </button>

        </div>


        <!-- =====================================
             FORM BUTTONS
        ====================================== -->

        <div id="documentFormActions">

          ${formButtons("Create Document")}

          <button
            type="button"
            class="btn btn-secondary"
            id="previewDocumentButton"
            style="margin-top:10px;"
          >
            👁️ Preview Document Requirement
          </button>

          <button
            type="button"
            class="btn btn-secondary"
            id="clearDocumentFormButton"
            style="margin-top:10px;"
          >
            Clear Form
          </button>

        </div>

      </form>

    `,

    saveDocument
  );


  // ==========================================
  // PREVIEW
  // ==========================================

  const previewButton =
    document.getElementById(
      "previewDocumentButton"
    );

  if (previewButton) {

    previewButton.addEventListener(
      "click",
      () => {

        const form =
          document.getElementById(
            "addDocumentForm"
          );

        if (!form) {
          return;
        }

        showDocumentPreview(form);

      }
    );

  }


  // ==========================================
  // BACK TO FORM
  // ==========================================

  const backButton =
    document.getElementById(
      "backToDocumentFormButton"
    );

  if (backButton) {

    backButton.addEventListener(
      "click",
      hideDocumentPreview
    );

  }


  // ==========================================
  // CLEAR FORM
  // ==========================================

  const clearButton =
    document.getElementById(
      "clearDocumentFormButton"
    );

  if (clearButton) {

    clearButton.addEventListener(
      "click",
      () => {

        const form =
          document.getElementById(
            "addDocumentForm"
          );

        if (!form) {
          return;
        }

        form.reset();

        const allStudents =
          form.querySelector(
            'input[name="submitterTypes"][value="all_students"]'
          );

        if (allStudents) {
          allStudents.checked = true;
        }

        const allLevels =
          form.querySelector(
            'input[name="applicableLevels"][value="all_levels"]'
          );

        if (allLevels) {
          allLevels.checked = true;
        }

        const assignmentAllLevels =
          form.querySelector(
            'input[name="assignmentLevels"][value="all_levels"]'
          );

        if (assignmentAllLevels) {
          assignmentAllLevels.checked = true;
        }

        const pdf =
          form.querySelector(
            'input[name="allowedFileTypes"][value="pdf"]'
          );

        if (pdf) {
          pdf.checked = true;
        }

      }
    );

  }

}


// =====================================================
// SHOW DOCUMENT PREVIEW
// =====================================================

function showDocumentPreview(form) {

  const formData =
    new FormData(form);

  const name =
    cleanValue(
      formData.get("name")
    ) ||
    "Untitled Document";

  const description =
    cleanValue(
      formData.get("description")
    ) ||
    "No description provided.";

  const category =
    cleanValue(
      formData.get("category")
    ) ||
    "General";

  const required =
    cleanValue(
      formData.get("required")
    ) === "yes";


  const submitters =
    formData.getAll(
      "submitterTypes"
    );


  const levels =
    formData.getAll(
      "applicableLevels"
    );


  const submissionType =
    cleanValue(
      formData.get("submissionType")
    );


  const allowedFiles =
    formData.getAll(
      "allowedFileTypes"
    );


  const verificationRequired =
    cleanValue(
      formData.get("verificationRequired")
    ) === "yes";


  const verifierType =
    cleanValue(
      formData.get("verifierType")
    );


  const status =
    cleanValue(
      formData.get("status")
    ) ||
    "active";


  const submitterLabels =
    submitters.map(
      value =>
        DOCUMENT_SUBMITTER_OPTIONS.find(
          item => item.value === value
        )?.label || value
    );


  const levelLabels =
    levels.map(
      value =>
        DOCUMENT_LEVEL_OPTIONS.find(
          item => item.value === value
        )?.label || value
    );


  const fileLabels =
    allowedFiles.map(
      value =>
        DOCUMENT_FILE_TYPE_OPTIONS.find(
          item => item.value === value
        )?.label || value
    );


  const verifierLabels = {
    specific_officer:
      "Specific Officer",

    department_officer:
      "Department Officer",

    faculty_officer:
      "Faculty Officer",

    clearance_officer:
      "Any Clearance Officer"
  };


  const previewContent =
    document.getElementById(
      "documentPreviewContent"
    );


  const previewArea =
    document.getElementById(
      "documentPreviewArea"
    );


  const formActions =
    document.getElementById(
      "documentFormActions"
    );


  if (!previewContent || !previewArea) {
    return;
  }


  previewContent.innerHTML = `

    <div
      style="
        background:white;
        padding:20px;
        border-radius:12px;
      "
    >

      <h2>
        ${escapeHtml(name)}
      </h2>

      <p>
        ${escapeHtml(description)}
      </p>

      <hr>

      <p>
        <strong>Category:</strong>
        ${escapeHtml(category)}
      </p>

      <p>
        <strong>Requirement:</strong>
        ${
          required
            ? "Required"
            : "Optional"
        }
      </p>

      <p>
        <strong>Who should submit:</strong>
        ${
          submitterLabels.length
            ? submitterLabels
                .map(
                  escapeHtml
                )
                .join(", ")
            : "Not specified"
        }
      </p>

      <p>
        <strong>Applicable Level:</strong>
        ${
          levelLabels.length
            ? levelLabels
                .map(
                  escapeHtml
                )
                .join(", ")
            : "Not specified"
        }
      </p>

      <p>
        <strong>Submission Type:</strong>
        ${escapeHtml(submissionType)}
      </p>

      <p>
        <strong>Allowed File Types:</strong>
        ${
          fileLabels.length
            ? fileLabels
                .map(
                  escapeHtml
                )
                .join(", ")
            : "Not specified"
        }
      </p>

      <p>
        <strong>Verification:</strong>
        ${
          verificationRequired
            ? "Required"
            : "Not Required"
        }
      </p>

      <p>
        <strong>Verifier:</strong>
        ${
          escapeHtml(
            verifierLabels[
              verifierType
            ] ||
            verifierType ||
            "Not specified"
          )
        }
      </p>

      <p>
        <strong>Status:</strong>
        ${escapeHtml(status)}
      </p>

    </div>

  `;


  previewArea.style.display =
    "block";


  if (formActions) {
    formActions.style.display =
      "none";
  }

}


// =====================================================
// HIDE DOCUMENT PREVIEW
// =====================================================

function hideDocumentPreview() {

  const previewArea =
    document.getElementById(
      "documentPreviewArea"
    );

  const formActions =
    document.getElementById(
      "documentFormActions"
    );


  if (previewArea) {
    previewArea.style.display =
      "none";
  }


  if (formActions) {
    formActions.style.display =
      "block";
  }

}


// =====================================================
// GET CHECKBOX VALUES
// =====================================================

function getDocumentCheckboxValues(
  form,
  name
) {

  return Array.from(
    form.querySelectorAll(
      `input[name="${name}"]:checked`
    )
  ).map(
    input => input.value
  );

}


// =====================================================
// SAVE DOCUMENT REQUIREMENT
// =====================================================

async function saveDocument(
  formData,
  form
) {

  const name =
    cleanValue(
      formData.get("name")
    );


  const description =
    cleanValue(
      formData.get("description")
    );


  const category =
    cleanValue(
      formData.get("category")
    );


  const required =
    cleanValue(
      formData.get("required")
    ) === "yes";


  const submitterTypes =
    formData.getAll(
      "submitterTypes"
    );


  const applicableLevels =
    formData.getAll(
      "applicableLevels"
    );


  const submissionType =
    cleanValue(
      formData.get("submissionType")
    );


  const allowedFileTypes =
    formData.getAll(
      "allowedFileTypes"
    );


  const maxFileSizeMB =
    Number(
      formData.get(
        "maxFileSizeMB"
      )
    );


  const maxFiles =
    Number(
      formData.get(
        "maxFiles"
      )
    );


  const allowReplacement =
    cleanValue(
      formData.get(
        "allowReplacement"
      )
    ) === "yes";


  const verifierType =
    cleanValue(
      formData.get(
        "verifierType"
      )
    );


  const specificOfficerIds =
    formData.getAll(
      "specificOfficerIds"
    );


  const verificationRequired =
    cleanValue(
      formData.get(
        "verificationRequired"
      )
    ) === "yes";


  const allowRejection =
    cleanValue(
      formData.get(
        "allowRejection"
      )
    ) === "yes";


  const requireRejectionReason =
    cleanValue(
      formData.get(
        "requireRejectionReason"
      )
    ) === "yes";


  const facultyIds =
    formData.getAll(
      "facultyIds"
    );


  const departmentIds =
    formData.getAll(
      "departmentIds"
    );


  const programmeIds =
    formData.getAll(
      "programmeIds"
    );


  const assignmentLevels =
    formData.getAll(
      "assignmentLevels"
    );


  const status =
    cleanValue(
      formData.get("status")
    ) ||
    "active";


  // ==========================================
  // VALIDATION
  // ==========================================

  if (!currentInstitution) {

    showMessage(
      "Institution information is not available.",
      "error"
    );

    return;

  }


  if (!currentUser) {

    showMessage(
      "Your account information is not available.",
      "error"
    );

    return;

  }


  if (!name) {

    showMessage(
      "Document Name is required.",
      "error"
    );

    return;

  }


  if (!category) {

    showMessage(
      "Document Category is required.",
      "error"
    );

    return;

  }


  if (!submitterTypes.length) {

    showMessage(
      "Select at least one student type.",
      "error"
    );

    return;

  }


  if (!applicableLevels.length) {

    showMessage(
      "Select at least one applicable level.",
      "error"
    );

    return;

  }


  if (
    submissionType === "upload" ||
    submissionType === "both"
  ) {

    if (!allowedFileTypes.length) {

      showMessage(
        "Select at least one allowed file type.",
        "error"
      );

      return;

    }

    if (
      !Number.isFinite(
        maxFileSizeMB
      ) ||
      maxFileSizeMB <= 0
    ) {

      showMessage(
        "Enter a valid maximum file size.",
        "error"
      );

      return;

    }

    if (
      !Number.isInteger(
        maxFiles
      ) ||
      maxFiles < 1
    ) {

      showMessage(
        "Maximum Number of Files must be at least 1.",
        "error"
      );

      return;

    }

  }


  if (
    verifierType ===
    "specific_officer" &&
    !specificOfficerIds.length
  ) {

    showMessage(
      "Select at least one specific officer.",
      "error"
    );

    return;

  }

// ==========================================
  // DATA STRUCTURE
  // ==========================================

  const data = {

    institutionId:
      currentInstitution.id,

    name,

    description,

    category,

    requirement: {

      required,

      submitterTypes,

      applicableLevels

    },

    submission: {

      type:
        submissionType,

      allowedFileTypes,

      maxFileSizeMB:
        submissionType === "information"
          ? 0
          : maxFileSizeMB,

      maxFiles:
        submissionType === "information"
          ? 0
          : maxFiles,

      allowReplacement

    },

    verification: {

      verifierType,

      specificOfficerIds,

      required:
        verificationRequired,

      allowRejection,

      requireRejectionReason

    },

    assignment: {

      facultyIds,

      departmentIds,

      programmeIds,

      levels:
        assignmentLevels

    },

    status,

    createdBy:
      currentUser.uid,

    createdAt:
      serverTimestamp(),

    updatedAt:
      serverTimestamp()

  };


  setFormLoading(
    form,
    true,
    "Saving..."
  );


  try {

    const documentRef =
      await addDoc(
        collection(
          db,
          DOCUMENTS_COLLECTION
        ),
        data
      );


    await createActivity(
      "Clearance Requirement Added",
      `${name} was added as a clearance requirement.`
    );


    closeModal();


    showMessage(
      `Requirement "${name}" was added successfully.`,
      "success"
    );


    await loadDocuments();


  } catch (error) {

    console.error(
      "Failed to add requirement:",
      error
    );


    showMessage(
      getFirebaseErrorMessage(
        error
      ),
      "error"
    );


  } finally {

    setFormLoading(
      form,
      false,
      "Create Document"
    );

  }

}


// =====================================================
// RENDER DOCUMENTS TABLE
// =====================================================

function renderDocuments(
  documentList = []
) {

  const tableBody =
    document.getElementById(
      "documentList"
    );


  if (!tableBody) {
    return;
  }


  if (!documentList.length) {

    tableBody.innerHTML = `

      <div
        class="empty-state"
        style="
          padding:30px;
          text-align:center;
        "
      >

        <h3>
          No Document Requirements
        </h3>

        <p>
          No clearance document requirements have been created yet.
        </p>

      </div>

    `;

    return;

  }


  tableBody.innerHTML = `

    <div
      style="
        width:100%;
        overflow-x:auto;
      "
    >

      <table
        class="data-table"
        style="
          width:100%;
          border-collapse:collapse;
          min-width:950px;
        "
      >

        <thead>

          <tr>

            <th>Document</th>

            <th>Category</th>

            <th>Required</th>

            <th>Applicable To</th>

            <th>Verifier</th>

            <th>Status</th>

            <th>Actions</th>

          </tr>

        </thead>


        <tbody>

          ${documentList.map(
            documentItem => {

              const requirement =
                documentItem.requirement ||
                {};

              const verification =
                documentItem.verification ||
                {};


              const levels =
                requirement.applicableLevels ||
                [];


              const required =
                requirement.required === true;


              const verifier =
                getVerifierLabel(
                  verification.verifierType
                );


              return `

                <tr>

                  <td>

                    <strong>
                      ${escapeHtml(
                        documentItem.name ||
                        "Unnamed Document"
                      )}
                    </strong>

                    <br>

                    <small>
                      ${escapeHtml(
                        documentItem.description ||
                        ""
                      )}
                    </small>

                  </td>


                  <td>
                    ${escapeHtml(
                      documentItem.category ||
                      "General"
                    )}
                  </td>


                  <td>

                    <span
                      class="status-badge"
                    >
                      ${
                        required
                          ? "Yes"
                          : "No"
                      }
                    </span>

                  </td>


                  <td>

                    ${
                      levels.length
                        ? levels
                            .map(
                              getLevelLabel
                            )
                            .map(
                              escapeHtml
                            )
                            .join(", ")
                        : "All Levels"
                    }

                  </td>


                  <td>
                    ${escapeHtml(
                      verifier
                    )}
                  </td>


                  <td>

                    <span
                      class="status-badge"
                    >
                      ${escapeHtml(
                        documentItem.status ||
                        "active"
                      )}
                    </span>

                  </td>


                  <td>

                    <div
                      style="
                        display:flex;
                        gap:6px;
                        flex-wrap:wrap;
                      "
                    >

                      <button
                        type="button"
                        class="btn btn-secondary"
                        onclick="viewDocumentRequirement('${documentItem.id}')"
                      >
                        View
                      </button>


                      <button
                        type="button"
                        class="btn btn-primary"
                        onclick="editDocumentRequirement('${documentItem.id}')"
                      >
                        Edit
                      </button>


                      <button
                        type="button"
                        class="btn btn-danger"
                        onclick="deleteDocumentRequirement('${documentItem.id}')"
                      >
                        Delete
                      </button>

                    </div>

                  </td>

                </tr>

              `;

            }
          ).join("")}

        </tbody>

      </table>

    </div>

  `;

}


// =====================================================
// GET VERIFIER LABEL
// =====================================================

function getVerifierLabel(
  verifierType
) {

  const labels = {

    specific_officer:
      "Specific Officer",

    department_officer:
      "Department Officer",

    faculty_officer:
      "Faculty Officer",

    clearance_officer:
      "Any Clearance Officer"

  };


  return (
    labels[verifierType] ||
    verifierType ||
    "Not specified"
  );

}


// =====================================================
// GET LEVEL LABEL
// =====================================================

function getLevelLabel(
  level
) {

  if (
    level ===
    "all_levels"
  ) {

    return "All Levels";

  }


  return level;

}


// =====================================================
// VIEW DOCUMENT
// =====================================================

function viewDocumentRequirement(
  documentId
) {

  const item =
    documents.find(
      documentItem =>
        documentItem.id ===
        documentId
    );


  if (!item) {

    showMessage(
      "Document requirement not found.",
      "error"
    );

    return;

  }


  const requirement =
    item.requirement ||
    {};


  const submission =
    item.submission ||
    {};


  const verification =
    item.verification ||
    {};


  const assignment =
    item.assignment ||
    {};


  openModal(

    "View Document Requirement",

    `

      <div
        class="document-view"
      >

        <h2>
          ${escapeHtml(
            item.name
          )}
        </h2>

        <p>
          ${escapeHtml(
            item.description ||
            "No description provided."
          )}
        </p>


        <hr>


        <p>
          <strong>
            Category:
          </strong>

          ${escapeHtml(
            item.category ||
            "General"
          )}
        </p>


        <p>
          <strong>
            Requirement:
          </strong>

          ${
            requirement.required
              ? "Required"
              : "Optional"
          }
        </p>


        <p>
          <strong>
            Applicable Levels:
          </strong>

          ${
            requirement
              .applicableLevels
              ?.map(
                getLevelLabel
              )
              .map(
                escapeHtml
              )
              .join(", ") ||
            "All Levels"
          }
        </p>


        <p>
          <strong>
            Submission Type:
          </strong>

          ${escapeHtml(
            submission.type ||
            "Not specified"
          )}
        </p>


        <p>
          <strong>
            Allowed Files:
          </strong>

          ${
            submission.allowedFileTypes
              ?.map(
                value =>
                  DOCUMENT_FILE_TYPE_OPTIONS.find(
                    item =>
                      item.value ===
                      value
                  )?.label ||
                  value
              )
              .map(
                escapeHtml
              )
              .join(", ") ||
            "None"
          }
        </p>


        <p>
          <strong>
            Maximum File Size:
          </strong>

          ${
            submission.maxFileSizeMB
              ? `${submission.maxFileSizeMB} MB`
              : "N/A"
          }
        </p>


        <p>
          <strong>
            Maximum Files:
          </strong>

          ${
            submission.maxFiles ||
            "N/A"
          }
        </p>


        <p>
          <strong>
            Replacement:
          </strong>

          ${
            submission.allowReplacement
              ? "Allowed"
              : "Not Allowed"
          }
        </p>


        <p>
          <strong>
            Verification:
          </strong>

          ${
            verification.required
              ? "Required"
              : "Not Required"
          }
        </p>


        <p>
          <strong>
            Verifier:
          </strong>

          ${escapeHtml(
            getVerifierLabel(
              verification.verifierType
            )
          )}
        </p>


        <p>
          <strong>
            Officer Rejection:
          </strong>

          ${
            verification.allowRejection
              ? "Allowed"
              : "Not Allowed"
          }
        </p>


        <p>
          <strong>
            Status:
          </strong>

          ${escapeHtml(
            item.status ||
            "active"
          )}
        </p>


        <br>


        <button
          type="button"
          class="btn btn-primary"
          onclick="editDocumentRequirement('${item.id}')"
        >
          Edit Document
        </button>

      </div>

    `,

    null

  );

}

// =====================================================
// EDIT DOCUMENT
// =====================================================

function editDocumentRequirement(
  documentId
) {

  const item =
    documents.find(
      documentItem =>
        documentItem.id ===
        documentId
    );


  if (!item) {

    showMessage(
      "Document requirement not found.",
      "error"
    );

    return;

  }


  const requirement =
    item.requirement ||
    {};


  const submission =
    item.submission ||
    {};


  const verification =
    item.verification ||
    {};


  const assignment =
    item.assignment ||
    {};


  const facultyOptions =
    getDocumentFacultyOptions();


  const departmentOptions =
    getDocumentDepartmentOptions();


  const programmeOptions =
    getDocumentProgrammeOptions();


  const officerOptions =
    getDocumentOfficerOptions();


  openModal(

    "Edit Document Requirement",

    `

      <form id="editDocumentForm">

        <div class="form-section">

          <h3>1. Basic Information</h3>

          ${field(
            "name",
            "Document Name",
            true
          )}

          ${textareaField(
            "description",
            "Description",
            false
          )}

          ${selectField(
            "category",
            "Document Category",
            [
              "Academic",
              "Library",
              "Finance",
              "Department",
              "Faculty",
              "Health",
              "Student Affairs",
              "Security",
              "Personal",
              "General"
            ],
            true,
            item.category
          )}

        </div>


        <div class="form-section">

          <h3>2. Document Requirement</h3>

          ${selectField(
            "required",
            "Is this document required?",
            [
              {
                value: "yes",
                label: "Required"
              },
              {
                value: "no",
                label: "Optional"
              }
            ],
            true,
            requirement.required
              ? "yes"
              : "no"
          )}


          <div class="form-group">

            <label>
              Who should submit?
            </label>

            ${buildDocumentCheckboxes(
              "submitterTypes",
              DOCUMENT_SUBMITTER_OPTIONS,
              requirement.submitterTypes ||
              [],
              2
            )}

          </div>


          <div class="form-group">

            <label>
              Applicable Level
            </label>

            ${buildDocumentCheckboxes(
              "applicableLevels",
              DOCUMENT_LEVEL_OPTIONS,
              requirement.applicableLevels ||
              [],
              3
            )}

          </div>

        </div>


        <div class="form-section">

          <h3>3. Submission Settings</h3>

          ${selectField(
            "submissionType",
            "Submission Type",
            [
              {
                value: "upload",
                label: "Upload File"
              },
              {
                value: "information",
                label: "Enter Information"
              },
              {
                value: "both",
                label: "Both"
              }
            ],
            true,
            submission.type ||
            "upload"
          )}


          <div class="form-group">

            <label>
              Allowed File Types
            </label>

            ${buildDocumentCheckboxes(
              "allowedFileTypes",
              DOCUMENT_FILE_TYPE_OPTIONS,
              submission.allowedFileTypes ||
              [],
              2
            )}

          </div>


          ${field(
            "maxFileSizeMB",
            "Maximum File Size (MB)",
            true,
            submission.maxFileSizeMB ||
            "5"
          )}


          ${field(
            "maxFiles",
            "Maximum Number of Files",
            true,
            submission.maxFiles ||
            "1"
          )}


          ${selectField(
            "allowReplacement",
            "Allow document replacement?",
            [
              {
                value: "yes",
                label: "Yes"
              },
              {
                value: "no",
                label: "No"
              }
            ],
            true,
            submission.allowReplacement
              ? "yes"
              : "no"
          )}

        </div>


        <div class="form-section">

          <h3>4. Verification Settings</h3>

          ${selectField(
            "verifierType",
            "Who verifies this document?",
            [
              {
                value: "specific_officer",
                label: "Specific Officer"
              },
              {
                value: "department_officer",
                label: "Department Officer"
              },
              {
                value: "faculty_officer",
                label: "Faculty Officer"
              },
              {
                value: "clearance_officer",
                label: "Any Clearance Officer"
              }
            ],
            true,
            verification.verifierType ||
            "clearance_officer"
          )}


          <div class="form-group">

            <label>
              Specific Officer
            </label>

            ${buildDocumentCheckboxes(
              "specificOfficerIds",
              officerOptions,
              verification.specificOfficerIds ||
              [],
              1
            )}

          </div>


          ${selectField(
            "verificationRequired",
            "Verification required?",
            [
              {
                value: "yes",
                label: "Yes"
              },
              {
                value: "no",
                label: "No"
              }
            ],
            true,
            verification.required
              ? "yes"
              : "no"
          )}


          ${selectField(
            "allowRejection",
            "Can officer reject it?",
            [
              {
                value: "yes",
                label: "Yes"
              },
              {
                value: "no",
                label: "No"
              }
            ],
            true,
            verification.allowRejection
              ? "yes"
              : "no"
          )}


          ${selectField(
            "requireRejectionReason",
            "Require rejection reason?",
            [
              {
                value: "yes",
                label: "Yes"
              },
              {
                value: "no",
                label: "No"
              }
            ],
            true,
            verification.requireRejectionReason
              ? "yes"
              : "no"
          )}

        </div>


        <div class="form-section">

          <h3>5. Assignment</h3>


          <div class="form-group">

            <label>
              Faculty
            </label>

            ${buildDocumentCheckboxes(
              "facultyIds",
              facultyOptions,
              assignment.facultyIds ||
              [],
              2
            )}

          </div>


          <div class="form-group">

            <label>
              Department
            </label>

            ${buildDocumentCheckboxes(
              "departmentIds",
              departmentOptions,
              assignment.departmentIds ||
              [],
              2
            )}

          </div>


          <div class="form-group">

            <label>
              Programme
            </label>

            ${buildDocumentCheckboxes(
              "programmeIds",
              programmeOptions,
              assignment.programmeIds ||
              [],
              2
            )}

          </div>


          <div class="form-group">

            <label>
              Assignment Level
            </label>

            ${buildDocumentCheckboxes(
              "assignmentLevels",
              DOCUMENT_LEVEL_OPTIONS,
              assignment.levels ||
              [],
              3
            )}

          </div>

        </div>


        <div class="form-section">

          <h3>⚙️ Document Status</h3>

          ${selectField(
            "status",
            "Status",
            [
              {
                value: "active",
                label: "Active"
              },
              {
                value: "inactive",
                label: "Inactive"
              }
            ],
            true,
            item.status ||
            "active"
          )}

        </div>


        ${formButtons("Save Changes")}

      </form>

    `,

    updateDocumentRequirement
  );


  const editForm =
    document.getElementById(
      "editDocumentForm"
    );


  if (editForm) {

    editForm.dataset.documentId =
      documentId;

  }

}


// =====================================================
// UPDATE DOCUMENT REQUIREMENT
// =====================================================

async function updateDocumentRequirement(
  formData,
  form
) {

  const documentId =
    form.dataset.documentId;


  if (!documentId) {

    showMessage(
      "Document ID is missing.",
      "error"
    );

    return;

  }


  const name =
    cleanValue(
      formData.get("name")
    );


  const description =
    cleanValue(
      formData.get("description")
    );


  const category =
    cleanValue(
      formData.get("category")
    );


  const submitterTypes =
    formData.getAll(
      "submitterTypes"
    );


  const applicableLevels =
    formData.getAll(
      "applicableLevels"
    );


  const submissionType =
    cleanValue(
      formData.get(
        "submissionType"
      )
    );


  const allowedFileTypes =
    formData.getAll(
      "allowedFileTypes"
    );


  const maxFileSizeMB =
    Number(
      formData.get(
        "maxFileSizeMB"
      )
    );


  const maxFiles =
    Number(
      formData.get(
        "maxFiles"
      )
    );


  const verification =
    {

      verifierType:
        cleanValue(
          formData.get(
            "verifierType"
          )
        ),

      specificOfficerIds:
        formData.getAll(
          "specificOfficerIds"
        ),

      required:
        cleanValue(
          formData.get(
            "verificationRequired"
          )
        ) === "yes",

      allowRejection:
        cleanValue(
          formData.get(
            "allowRejection"
          )
        ) === "yes",

      requireRejectionReason:
        cleanValue(
          formData.get(
            "requireRejectionReason"
          )
        ) === "yes"

    };


  const assignment =
    {

      facultyIds:
        formData.getAll(
          "facultyIds"
        ),

      departmentIds:
        formData.getAll(
          "departmentIds"
        ),

      programmeIds:
        formData.getAll(
          "programmeIds"
        ),

      levels:
        formData.getAll(
          "assignmentLevels"
        )

    };


  const data = {

    name,

    description,

    category,

    requirement: {

      required:
        cleanValue(
          formData.get(
            "required"
          )
        ) === "yes",

      submitterTypes,

      applicableLevels

    },

    submission: {

      type:
        submissionType,

      allowedFileTypes,

      maxFileSizeMB,

      maxFiles,

      allowReplacement:
        cleanValue(
          formData.get(
            "allowReplacement"
          )
        ) === "yes"

    },

    verification,

    assignment,

    status:
      cleanValue(
        formData.get(
          "status"
        )
      ) ||
      "active",

    updatedAt:
      serverTimestamp()

  };


  if (!name || !category) {

    showMessage(
      "Document Name and Category are required.",
      "error"
    );

    return;

  }


  setFormLoading(
    form,
    true,
    "Saving..."
  );


  try {

    /*
     * IMPORTANT:
     * We only update the document requirement.
     *
     * Existing student submissions are NOT deleted.
     */

    await updateDoc(

      doc(
        db,
        DOCUMENTS_COLLECTION,
        documentId
      ),

      data

    );


    await createActivity(
      "Clearance Requirement Updated",
      `${name} was updated. Existing submissions were preserved.`
    );


    closeModal();


    showMessage(
      `Requirement "${name}" was updated successfully.`,
      "success"
    );


    await loadDocuments();


  } catch (error) {

    console.error(
      "Failed to update requirement:",
      error
    );


    showMessage(
      getFirebaseErrorMessage(
        error
      ),
      "error"
    );


  } finally {

    setFormLoading(
      form,
      false,
      "Save Changes"
    );

  }

}

// =====================================================
// DELETE DOCUMENT REQUIREMENT
// =====================================================

async function deleteDocumentRequirement(
  documentId
) {

  const item =
    documents.find(
      documentItem =>
        documentItem.id ===
        documentId
    );


  if (!item) {

    showMessage(
      "Document requirement not found.",
      "error"
    );

    return;

  }


  const documentName =
    item.name ||
    "this document";


  openModal(

    "Delete Document Requirement",

    `

      <div
        style="
          padding:10px;
        "
      >

        <div
          style="
            padding:15px;
            border-radius:10px;
            background:#fff3cd;
            margin-bottom:20px;
          "
        >

          <strong>
            ⚠️ Warning
          </strong>

          <p>
            Deleting this document requirement may affect
            future student submissions and clearance records.
          </p>

        </div>


        <p>
          Are you sure you want to permanently delete:
        </p>


        <h3>
          ${escapeHtml(
            documentName
          )}
        </h3>


        <p>
          If students have already submitted this document,
          we recommend changing the status to
          <strong>Inactive</strong>
          instead of permanently deleting it.
        </p>


        <div
          style="
            display:flex;
            gap:10px;
            flex-wrap:wrap;
            margin-top:20px;
          "
        >

          <button
            type="button"
            class="btn btn-secondary"
            id="cancelDocumentDeleteButton"
          >
            Cancel
          </button>


          <button
            type="button"
            class="btn btn-warning"
            id="deactivateDocumentButton"
          >
            Deactivate Instead
          </button>


          <button
            type="button"
            class="btn btn-danger"
            id="confirmDocumentDeleteButton"
          >
            Delete Permanently
          </button>

        </div>

      </div>

    `,

    null

  );


  const cancelButton =
    document.getElementById(
      "cancelDocumentDeleteButton"
    );


  if (cancelButton) {

    cancelButton.onclick =
      closeModal;

  }


  const deactivateButton =
    document.getElementById(
      "deactivateDocumentButton"
    );


  if (deactivateButton) {

    deactivateButton.onclick =
      async () => {

        try {

          await updateDoc(

            doc(
              db,
              DOCUMENTS_COLLECTION,
              documentId
            ),

            {
              status:
                "inactive",

              updatedAt:
                serverTimestamp()
            }

          );


          await createActivity(
            "Clearance Requirement Deactivated",
            `${documentName} was deactivated instead of permanently deleted.`
          );


          closeModal();


          showMessage(
            `"${documentName}" has been deactivated.`,
            "success"
          );


          await loadDocuments();

        } catch (error) {

          console.error(
            "Failed to deactivate document:",
            error
          );


          showMessage(
            getFirebaseErrorMessage(
              error
            ),
            "error"
          );

        }

      };

  }


  const deleteButton =
    document.getElementById(
      "confirmDocumentDeleteButton"
    );


  if (deleteButton) {

    deleteButton.onclick =
      async () => {

        try {

          await deleteDoc(

            doc(
              db,
              DOCUMENTS_COLLECTION,
              documentId
            )

          );


          await createActivity(
            "Clearance Requirement Deleted",
            `${documentName} was permanently deleted.`
          );


          closeModal();


          showMessage(
            `"${documentName}" was deleted successfully.`,
            "success"
          );


          await loadDocuments();

        } catch (error) {

          console.error(
            "Failed to delete document:",
            error
          );


          showMessage(
            getFirebaseErrorMessage(
              error
            ),
            "error"
          );

        }

      };

  }

}

// =====================================================
// CLEARANCE COLLECTIONS
// =====================================================

async function loadClearanceSelectionData() {

  if (!currentInstitution?.id) {
    return;
  }

  try {

    const [
      facultySnap,
      departmentSnap,
      programmeSnap
    ] = await Promise.all([

      getDocs(
        query(
          collection(
            db,
            FACULTIES_COLLECTION
          ),
          where(
            "institutionId",
            "==",
            currentInstitution.id
          )
        )
      ),

      getDocs(
        query(
          collection(
            db,
            DEPARTMENTS_COLLECTION
          ),
          where(
            "institutionId",
            "==",
            currentInstitution.id
          )
        )
      ),

      getDocs(
        query(
          collection(
            db,
            PROGRAMMES_COLLECTION
          ),
          where(
            "institutionId",
            "==",
            currentInstitution.id
          )
        )
      )

    ]);


    clearanceFaculties =
      facultySnap.docs.map(
        item => ({
          id: item.id,
          ...item.data()
        })
      );


    clearanceDepartments =
      departmentSnap.docs.map(
        item => ({
          id: item.id,
          ...item.data()
        })
      );


    clearanceProgrammes =
      programmeSnap.docs.map(
        item => ({
          id: item.id,
          ...item.data()
        })
      );


    console.log(
      "Clearance selection data loaded:",
      {
        faculties:
          clearanceFaculties.length,

        departments:
          clearanceDepartments.length,

        programmes:
          clearanceProgrammes.length
      }
    );


} catch (error) {
  console.error(
    "Failed to load clearance selection data:",
    error
  );

  clearanceFaculties = [];
  clearanceDepartments = [];
  clearanceProgrammes = [];

    showMessage(
    "Failed to load Faculty, Department and Programme data.",
    "error"
  );
}

//

// =====================================================
// NAME HELPERS
// =====================================================

function getFacultyName(item) {
  return (
    item?.name ||
    item?.facultyName ||
    item?.title ||
    "Unnamed Faculty"
  );
}

function getDepartmentName(item) {
  return (
    item?.name ||
    item?.departmentName ||
    item?.title ||
    "Unnamed Department"
  );
}

function getProgrammeName(item) {
  return (
    item?.name ||
    item?.programmeName ||
    item?.title ||
    "Unnamed Programme"
  );
}


// =====================================================
// HTML ESCAPE
// =====================================================

function escapeClearanceHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


// =====================================================
// CREATE CLEARANCE FORM
// =====================================================

async function openCreateClearanceForm() {

  await loadClearanceSelectionData();


  openModal(
    "Create Clearance",
    `
      <form id="createClearanceForm">

        ${field(
          "title",
          "Clearance Title"
        )}


        ${field(
          "session",
          "Academic Session",
          "text",
          true,
          ""
        )}


        ${selectField(
          "studentCategory",
          "Student Category",
          [
            "All Students",
            "Final Year Students",
            "Graduating Students",
            "Returning Students"
          ],
          true,
          "All Students"
        )}
}
   <!-- =================================================
     FACULTY
================================================== -->

<div class="form-group">

  <label for="clearanceFaculty">
    Faculty
  </label>

  <select
    id="clearanceFaculty"
    name="facultyId"
    class="form-control"
  >

    <option value="all">
      All Faculties
    </option>

    ${clearanceFaculties.map(
      faculty => `
        <option
          value="${escapeClearanceHtml(
            faculty.id
          )}"
        >
          ${escapeClearanceHtml(
            getFacultyName(
              faculty
            )
          )}
        </option>
      `
    ).join("")}

  </select>

</div>    


        <!-- =================================================
             DEPARTMENT
        ================================================== -->

        <div class="form-group">

          <label for="clearanceDepartment">
            Department
          </label>

          <select
            id="clearanceDepartment"
            name="departmentId"
            class="form-control"
          >

            <option value="all">
              All Departments
            </option>

            ${clearanceDepartments.map(
              department => `
                <option
                  value="${escapeClearanceHtml(
                    department.id
                  )}"
                >
                  ${escapeClearanceHtml(
                    getDepartmentName(
                      department
                    )
                  )}
                </option>
              `
            ).join("")}

          </select>

        </div>


        <!-- =================================================
             PROGRAMME
        ================================================== -->

        <div class="form-group">

          <label for="clearanceProgramme">
            Programme
          </label>

          <select
            id="clearanceProgramme"
            name="programmeId"
            class="form-control"
          >

            <option value="all">
              All Programmes
            </option>

            ${clearanceProgrammes.map(
              programme => `
                <option
                  value="${escapeClearanceHtml(
                    programme.id
                  )}"
                >
                  ${escapeClearanceHtml(
                    getProgrammeName(
                      programme
                    )
                  )}
                </option>
              `
            ).join("")}

          </select>

        </div>


        ${field(
          "startDate",
          "Start Date",
          "date"
        )}


        ${field(
          "endDate",
          "End Date",
          "date"
        )}


        ${selectField(
          "status",
          "Status",
          [
            "draft",
            "active",
            "closed"
          ],
          true,
          "draft"
        )}


        ${textareaField(
          "description",
          "Clearance Description"
        )}


        <!-- =================================================
             CLEARANCE REQUIREMENTS
        ================================================== -->

        <div class="form-group">

          <label>
            Clearance Requirements
          </label>

          <div
            style="
              margin-top:8px;
              padding:12px;
              background:#f8fafc;
              border:1px solid #e2e8f0;
              border-radius:9px;
            "
          >

            ${
              documents?.length
                ? documents
                    .filter(
                      item =>
                        item.status !==
                        "inactive"
                    )
                    .map(
                      document => `
                        <label
                          style="
                            display:flex;
                            align-items:flex-start;
                            gap:10px;
                            padding:11px 4px;
                            cursor:pointer;
                            border-bottom:1px solid #e2e8f0;
                          "
                        >

                          <input
                            type="checkbox"
                            name="requirementIds"
                            value="${escapeClearanceHtml(
                              document.id
                            )}"
                            style="
                              margin-top:4px;
                            "
                          >

                          <span>

                            <strong
                              style="
                                display:block;
                              "
                            >
                              ${escapeClearanceHtml(
                                document.title ||
                                document.name ||
                                document.documentName ||
                                "Unnamed Document"
                              )}
                            </strong>

                            ${
                              document.description
                                ? `
                                  <small
                                    style="
                                      display:block;
                                      margin-top:3px;
                                      color:var(--muted);
                                    "
                                  >
                                    ${escapeClearanceHtml(
                                      document.description
                                    )}
                                  </small>
                                `
                                : ""
                            }

                          </span>

                        </label>
                      `
                    )
                    .join("")
                : `
                  <div
                    style="
                      color:var(--muted);
                      font-size:13px;
                    "
                  >
                    No active documents have been configured yet.
                  </div>
                `
            }

          </div>


          <small
            style="
              display:block;
              margin-top:6px;
              color:var(--muted);
            "
          >
            Select the documents that students
            must submit for this clearance.
          </small>

        </div>


        ${formButtons(
          "Create Clearance"
        )}

      </form>
    `,

    saveClearance
  );


  setupClearanceSelectors();
}


// =====================================================
// FACULTY → DEPARTMENT → PROGRAMME
// =====================================================

function setupClearanceSelectors() {

  const faculty =
    document.getElementById(
      "clearanceFaculty"
    );

  const department =
    document.getElementById(
      "clearanceDepartment"
    );

  const programme =
    document.getElementById(
      "clearanceProgramme"
    );


  if (
    !faculty ||
    !department ||
    !programme
  ) {
    return;
  }


  // ===================================================
  // LOAD DEPARTMENTS
  // ===================================================

  function loadDepartments(
    facultyId
  ) {

    department.innerHTML = `
      <option value="all">
        All Departments
      </option>
    `;

    programme.innerHTML = `
      <option value="all">
        All Programmes
      </option>
    `;


    let filteredDepartments = [];


    // -----------------------------------------------
    // ALL FACULTIES
    // -----------------------------------------------

    if (
      facultyId === "all"
    ) {

      filteredDepartments =
        clearanceDepartments;

    }

    // -----------------------------------------------
    // SPECIFIC FACULTY
    // -----------------------------------------------

    else {

      const selectedFaculty =
        clearanceFaculties.find(
          item =>
            String(item.id) ===
            String(facultyId)
        );


      const facultyName =
        selectedFaculty
          ? getFacultyName(
              selectedFaculty
            )
              .trim()
              .toLowerCase()
          : "";


      filteredDepartments =
        clearanceDepartments.filter(
          item => {

            const itemFacultyId =
              String(
                item.facultyId ||
                item.facultyID ||
                item.parentFacultyId ||
                ""
              );


            const itemFacultyName =
              String(
                item.facultyName ||
                item.faculty ||
                ""
              )
                .trim()
                .toLowerCase();


            return (
              itemFacultyId ===
                String(facultyId) ||

              (
                facultyName &&
                itemFacultyName ===
                  facultyName
              )
            );

          }
        );

    }


    filteredDepartments.forEach(
      item => {

        const option =
          document.createElement(
            "option"
          );


        option.value =
          item.id;


        option.textContent =
          getDepartmentName(
            item
          );


        department.appendChild(
          option
        );

      }
    );


    // When Faculty is All,
    // show ALL programmes too.

    loadProgrammes(
      "all"
    );
  }


  // ===================================================
  // LOAD PROGRAMMES
  // ===================================================

  function loadProgrammes(
    departmentId
  ) {

    programme.innerHTML = `
      <option value="all">
        All Programmes
      </option>
    `;


    let filteredProgrammes = [];


    // -----------------------------------------------
    // ALL DEPARTMENTS
    // -----------------------------------------------

    if (
      departmentId === "all"
    ) {

      filteredProgrammes =
        clearanceProgrammes;

    }

    // -----------------------------------------------
    // SPECIFIC DEPARTMENT
    // -----------------------------------------------

    else {

      const selectedDepartment =
        clearanceDepartments.find(
          item =>
            String(item.id) ===
            String(departmentId)
        );


      const departmentName =
        selectedDepartment
          ? getDepartmentName(
              selectedDepartment
            )
              .trim()
              .toLowerCase()
          : "";


      filteredProgrammes =
        clearanceProgrammes.filter(
          item => {

            const itemDepartmentId =
              String(
                item.departmentId ||
                item.departmentID ||
                item.parentDepartmentId ||
                ""
              );


            const itemDepartmentName =
              String(
                item.department ||
                item.departmentName ||
                ""
              )
                .trim()
                .toLowerCase();


            return (
              itemDepartmentId ===
                String(departmentId) ||

              (
                departmentName &&
                itemDepartmentName ===
                  departmentName
              )
            );

          }
        );

    }


    filteredProgrammes.forEach(
      item => {

        const option =
          document.createElement(
            "option"
          );


        option.value =
          item.id;


        option.textContent =
          getProgrammeName(
            item
          );


        programme.appendChild(
          option
        );

      }
    );

  }


  // ===================================================
  // FACULTY CHANGE
  // ===================================================

  faculty.addEventListener(
    "change",
    () => {

      loadDepartments(
        faculty.value
      );

    }
  );


  // ===================================================
  // DEPARTMENT CHANGE
  // ===================================================

  department.addEventListener(
    "change",
    () => {

      loadProgrammes(
        department.value
      );

    }
  );


  // ===================================================
  // INITIAL LOAD
  // ===================================================

  loadDepartments(
    faculty.value || "all"
  );

}

// =====================================================
// SAVE CLEARANCE
// =====================================================

async function saveClearance(
  formData,
  form
) {

const requirementIds =
  formData
    .getAll("requirementIds")
    .filter(Boolean);
    
  const facultyId =
    cleanValue(
      formData.get("facultyId")
    ) || "all";

  const departmentId =
    cleanValue(
      formData.get("departmentId")
    ) || "all";

  const programmeId =
    cleanValue(
      formData.get("programmeId")
    ) || "all";


  const faculty =
    clearanceFaculties.find(
      item =>
        item.id === facultyId
    );

  const department =
    clearanceDepartments.find(
      item =>
        item.id === departmentId
    );

  const programme =
    clearanceProgrammes.find(
      item =>
        item.id === programmeId
    );


  const data = {

  institutionId:
    currentInstitution.id,

  title:
    cleanValue(
      formData.get("title")
    ),

  session:
    cleanValue(
      formData.get("session")
    ),

  studentCategory:
    cleanValue(
      formData.get(
        "studentCategory"
      )
    ),

  facultyId,

  facultyName:
    faculty
      ? getFacultyName(faculty)
      : "All Faculties",

  departmentId,

  departmentName:
    department
      ? getDepartmentName(
          department
        )
      : "All Departments",

  programmeId,

  programmeName:
    programme
      ? getProgrammeName(
          programme
        )
      : "All Programmes",

  startDate:
    cleanValue(
      formData.get(
        "startDate"
      )
    ),

  endDate:
    cleanValue(
      formData.get(
        "endDate"
      )
    ),

  status:
    cleanValue(
      formData.get(
        "status"
      )
    ) || "draft",

  description:
    cleanValue(
      formData.get(
        "description"
      )
    ),

  // ONLY SELECTED DOCUMENTS
  requirementIds:
    formData
      .getAll(
        "requirementIds"
      )
      .filter(Boolean),

  createdBy:
    currentUser.uid,

  createdAt:
    serverTimestamp(),

  updatedAt:
    serverTimestamp()
};


  if (
    !data.title ||
    !data.session ||
    !data.studentCategory ||
    !data.startDate ||
    !data.endDate
  ) {
    showMessage(
      "Please complete all required clearance information.",
      "error"
    );

    return;
  }


 if (
  !data.requirementIds.length
) {

  showMessage(
    "Please select at least one clearance requirement.",
    "error"
  );

  return;
}}


  setFormLoading(
    form,
    true,
    "Creating..."
  );


  try {
    await addDoc(
      collection(
        db,
        CLEARANCE_COLLECTION
      ),
      data
    );


    await createActivity(
      "Clearance Created",
      `${data.title} for ${data.session} was created.`
    );


    closeModal();

    showMessage(
      `Clearance "${data.title}" was created successfully.`,
      "success"
    );


    await loadClearances();

    updateStatistics();

    renderClearanceProcesses(
      clearances
    );

  } catch (error) {
    console.error(
      "Failed to create clearance:",
      error
    );

    showMessage(
      getFirebaseErrorMessage(
        error
      ),
      "error"
    );

  } finally {
    setFormLoading(
      form,
      false,
      "Create Clearance"
    );
  }
}


// =====================================================
// CLEARANCE STATUS BADGE
// =====================================================

function clearanceStatusBadge(
  status
) {
  const value =
    String(
      status || "draft"
    ).toLowerCase();

  return `
    <span class="status-badge status-${escapeClearanceHtml(
      value
    )}">
      ${escapeClearanceHtml(
        value.charAt(0).toUpperCase() +
        value.slice(1)
      )}
    </span>
  `;
}


// =====================================================
// RENDER CLEARANCE PROCESSES
// =====================================================
function renderClearanceProcesses(items = []) {

  const container =
    document.getElementById("clearanceProcessGrid");

  if (!container) {
    console.error(
      "clearanceProcessGrid element not found"
    );
    return;
  }

  if (!items.length) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No Clearance Created</h3>
        <p>
          No clearance process has been created yet.
        </p>
      </div>
    `;
    return;
  }

  container.innerHTML = items.map(clearance => {

    const name =
      clearance.name ||
      clearance.title ||
      "Untitled Clearance";

    const description =
      clearance.description ||
      "No description provided.";

    const status =
      clearance.status ||
      "active";

    const createdDate =
      getActivityTimestamp(clearance.createdAt);

    const dateText =
      createdDate
        ? new Date(createdDate).toLocaleDateString()
        : "—";

    return `
      <div class="clearance-card">

        <div class="clearance-card-header">
          <div>
            <h3>
              ${escapeHtml(name)}
            </h3>

            <span class="clearance-status ${status}">
              ${escapeHtml(status)}
            </span>
          </div>
        </div>

        <div class="clearance-card-body">

          <p class="clearance-description">
            ${escapeHtml(description)}
          </p>

          <div class="clearance-meta">

            <div>
              <strong>Created:</strong>
              ${dateText}
            </div>

            <div>
              <strong>Faculty:</strong>
              ${escapeHtml(
                clearance.facultyName ||
                clearance.faculty ||
                "All Faculties"
              )}
            </div>

            <div>
              <strong>Department:</strong>
              ${escapeHtml(
                clearance.departmentName ||
                clearance.department ||
                "All Departments"
              )}
            </div>

          </div>

        </div>

        <div class="clearance-card-actions">

          <button
            type="button"
            class="secondary-button"
            onclick="viewClearance('${clearance.id}')"
          >
            View
          </button>

          <button
            type="button"
            class="secondary-button"
            onclick="editClearance('${clearance.id}')"
          >
            Edit
          </button>

          <button
            type="button"
            class="danger-button"
            onclick="deleteClearance('${clearance.id}')"
          >
            Delete
          </button>

        </div>

      </div>
    `;
  }).join("");
}


// =====================================================
// CLEARANCE CARD ACTIONS
// =====================================================

function setupClearanceCardActions() {
  document
    .querySelectorAll(
      "[data-view-clearance]"
    )
    .forEach(button => {
      button.onclick = () => {
        viewClearance(
          button.dataset.viewClearance
        );
      };
    });


  document
    .querySelectorAll(
      "[data-edit-clearance]"
    )
    .forEach(button => {
      button.onclick = () => {
        editClearance(
          button.dataset.editClearance
        );
      };
    });


  document
    .querySelectorAll(
      "[data-delete-clearance]"
    )
    .forEach(button => {
      button.onclick = () => {
        deleteClearance(
          button.dataset.deleteClearance
        );
      };
    });
}

// =====================================================
// FIND CLEARANCE
// =====================================================

function findClearanceById(clearanceId) {
  return (clearances || []).find(
    item => item.id === clearanceId
  );
}


// =====================================================
// VIEW CLEARANCE
// =====================================================

function viewClearance(clearanceId) {
  const clearance =
    findClearanceById(clearanceId);

  if (!clearance) {
    showMessage(
      "Clearance record was not found.",
      "error"
    );
    return;
  }

  const requirements =
    (clearance.requirementIds || [])
      .map(id =>
        (documents || []).find(
          item => item.id === id
        )
      )
      .filter(Boolean);

  openModal(
    "Clearance Details",
    `
      <div style="
        padding:4px 0;
      ">

        <div style="
          margin-bottom:18px;
        ">
          <h3 style="
            margin:0 0 5px;
            color:var(--primary,#0F2D6B);
          ">
            ${escapeClearanceHtml(
              clearance.title || "-"
            )}
          </h3>

          <div style="
            color:var(--muted);
            font-size:13px;
          ">
            ${escapeClearanceHtml(
              clearance.session || "-"
            )}
          </div>
        </div>


        <div style="
          display:grid;
          grid-template-columns:
            repeat(auto-fit,minmax(180px,1fr));
          gap:14px;
          margin-bottom:18px;
        ">

          <div>
            <small>Student Category</small>
            <strong style="display:block;">
              ${escapeClearanceHtml(
                clearance.studentCategory || "-"
              )}
            </strong>
          </div>

          <div>
            <small>Status</small>
            <div style="margin-top:5px;">
              ${clearanceStatusBadge(
                clearance.status
              )}
            </div>
          </div>

          <div>
            <small>Start Date</small>
            <strong style="display:block;">
              ${escapeClearanceHtml(
                clearance.startDate || "-"
              )}
            </strong>
          </div>

          <div>
            <small>End Date</small>
            <strong style="display:block;">
              ${escapeClearanceHtml(
                clearance.endDate || "-"
              )}
            </strong>
          </div>

        </div>


        <div style="
          margin-bottom:18px;
        ">
          <strong>Faculty</strong>

          <div style="
            margin-top:4px;
            color:var(--muted);
          ">
            ${escapeClearanceHtml(
              clearance.facultyName ||
              "All Faculties"
            )}
          </div>
        </div>


        <div style="
          margin-bottom:18px;
        ">
          <strong>Department</strong>

          <div style="
            margin-top:4px;
            color:var(--muted);
          ">
            ${escapeClearanceHtml(
              clearance.departmentName ||
              "All Departments"
            )}
          </div>
        </div>


        <div style="
          margin-bottom:18px;
        ">
          <strong>Programme</strong>

          <div style="
            margin-top:4px;
            color:var(--muted);
          ">
            ${escapeClearanceHtml(
              clearance.programmeName ||
              "All Programmes"
            )}
          </div>
        </div>


        <div style="
          margin-bottom:18px;
        ">
          <strong>Description</strong>

          <div style="
            margin-top:5px;
            color:var(--muted);
            line-height:1.6;
          ">
            ${escapeClearanceHtml(
              clearance.description ||
              "No description provided."
            )}
          </div>
        </div>


        <div>
          <strong>
            Clearance Requirements
          </strong>

          ${
            requirements.length
              ? `
                <div style="
                  margin-top:10px;
                  display:grid;
                  gap:8px;
                ">
                  ${requirements.map(
                    (item, index) => `
                      <div style="
                        padding:10px 12px;
                        background:#f8fafc;
                        border-radius:8px;
                      ">
                        ${index + 1}.
                        ${escapeClearanceHtml(
                          item.title ||
                          item.name ||
                          item.documentName ||
                          "Requirement"
                        )}
                      </div>
                    `
                  ).join("")}
                </div>
              `
              : `
                <div style="
                  margin-top:10px;
                  color:var(--muted);
                ">
                  No requirements assigned.
                </div>
              `
          }
        </div>

      </div>
    `,
    null
  );
}


// =====================================================
// EDIT CLEARANCE
// =====================================================

async function editClearance(
  clearanceId
) {
  const clearance =
    findClearanceById(clearanceId);

  if (!clearance) {
    showMessage(
      "Clearance record was not found.",
      "error"
    );
    return;
  }

  await loadClearanceSelectionData();

  openModal(
    "Edit Clearance",
    `
      <form id="editClearanceForm">

        ${field(
          "title",
          "Clearance Title",
          "text",
          true,
          clearance.title || ""
        )}

        ${field(
          "session",
          "Academic Session",
          "text",
          true,
          clearance.session || ""
        )}

        ${selectField(
          "studentCategory",
          "Student Category",
          [
            "All Students",
            "Final Year Students",
            "Graduating Students",
            "Returning Students"
          ],
          true,
          clearance.studentCategory ||
          "All Students"
        )}

        <div class="form-group">
          <label for="editClearanceFaculty">
            Faculty
          </label>

          <select
            id="editClearanceFaculty"
            name="facultyId"
            class="form-control"
          >
            <option value="all">
              All Faculties
            </option>

            ${clearanceFaculties.map(
              faculty => `
                <option
                  value="${escapeClearanceHtml(
                    faculty.id
                  )}"
                  ${
                    clearance.facultyId ===
                    faculty.id
                      ? "selected"
                      : ""
                  }
                >
                  ${escapeClearanceHtml(
                    getFacultyName(faculty)
                  )}
                </option>
              `
            ).join("")}
          </select>
        </div>


        <div class="form-group">
          <label for="editClearanceDepartment">
            Department
          </label>

          <select
            id="editClearanceDepartment"
            name="departmentId"
            class="form-control"
          >
            <option value="all">
              All Departments
            </option>
          </select>
        </div>


        <div class="form-group">
          <label for="editClearanceProgramme">
            Programme
          </label>

          <select
            id="editClearanceProgramme"
            name="programmeId"
            class="form-control"
          >
            <option value="all">
              All Programmes
            </option>
          </select>
        </div>


        ${field(
          "startDate",
          "Start Date",
          "date",
          true,
          clearance.startDate || ""
        )}

        ${field(
          "endDate",
          "End Date",
          "date",
          true,
          clearance.endDate || ""
        )}

        ${selectField(
          "status",
          "Status",
          [
            "draft",
            "active",
            "closed"
          ],
          true,
          clearance.status || "draft"
        )}

        ${textareaField(
          "description",
          "Clearance Description",
          clearance.description || ""
        )}


        <div style="
          padding:12px;
          background:#f8fafc;
          border-radius:9px;
          color:var(--muted);
          font-size:13px;
          margin-bottom:14px;
        ">
          ${
            (documents || []).length
              ? `${documents.length} clearance requirement(s) are currently configured.`
              : "No clearance requirements have been configured."
          }
        </div>


        ${formButtons(
          "Save Changes"
        )}

      </form>
    `,
    (
      formData,
      form
    ) =>
      updateClearance(
        clearanceId,
        formData,
        form
      )
  );


  setupEditClearanceSelectors(
    clearance
  );
}


// =====================================================
// EDIT DEPENDENT SELECTORS
// =====================================================

function setupEditClearanceSelectors(
  clearance
) {
  const faculty =
    document.getElementById(
      "editClearanceFaculty"
    );

  const department =
    document.getElementById(
      "editClearanceDepartment"
    );

  const programme =
    document.getElementById(
      "editClearanceProgramme"
    );

  if (
    !faculty ||
    !department ||
    !programme
  ) {
    return;
  }


  function loadDepartments(
    facultyId,
    selectedId = "all"
  ) {
    department.innerHTML = `
      <option value="all">
        All Departments
      </option>
    `;

    programme.innerHTML = `
      <option value="all">
        All Programmes
      </option>
    `;

    if (
      facultyId === "all"
    ) {
      return;
    }

    const list =
      clearanceDepartments.filter(
        item =>
          item.facultyId === facultyId ||
          item.facultyID === facultyId ||
          item.parentFacultyId === facultyId
      );

    list.forEach(item => {
      const option =
        document.createElement(
          "option"
        );

      option.value =
        item.id;

      option.textContent =
        getDepartmentName(
          item
        );

      if (
        item.id === selectedId
      ) {
        option.selected = true;
      }

      department.appendChild(
        option
      );
    });

    loadProgrammes(
      selectedId,
      clearance.programmeId || "all"
    );
  }


  function loadProgrammes(
    departmentId,
    selectedId = "all"
  ) {
    programme.innerHTML = `
      <option value="all">
        All Programmes
      </option>
    `;

    if (
      departmentId === "all"
    ) {
      return;
    }

    const list =
      clearanceProgrammes.filter(
        item =>
          item.departmentId === departmentId ||
          item.departmentID === departmentId ||
          item.parentDepartmentId === departmentId
      );

    list.forEach(item => {
      const option =
        document.createElement(
          "option"
        );

      option.value =
        item.id;

      option.textContent =
        getProgrammeName(
          item
        );

      if (
        item.id === selectedId
      ) {
        option.selected = true;
      }

      programme.appendChild(
        option
      );
    });
  }


  faculty.addEventListener(
    "change",
    () => {
      loadDepartments(
        faculty.value,
        "all"
      );
    }
  );


  department.addEventListener(
    "change",
    () => {
      loadProgrammes(
        department.value,
        "all"
      );
    }
  );


  loadDepartments(
    clearance.facultyId ||
      "all",
    clearance.departmentId ||
      "all"
  );
}


// =====================================================
// UPDATE CLEARANCE
// =====================================================

async function updateClearance(
  clearanceId,
  formData,
  form
) {
  const clearance =
    findClearanceById(
      clearanceId
    );

  if (!clearance) {
    showMessage(
      "Clearance record was not found.",
      "error"
    );
    return;
  }


  const facultyId =
    cleanValue(
      formData.get(
        "facultyId"
      )
    ) || "all";

  const departmentId =
    cleanValue(
      formData.get(
        "departmentId"
      )
    ) || "all";

  const programmeId =
    cleanValue(
      formData.get(
        "programmeId"
      )
    ) || "all";


  const faculty =
    clearanceFaculties.find(
      item =>
        item.id === facultyId
    );

  const department =
    clearanceDepartments.find(
      item =>
        item.id === departmentId
    );

  const programme =
    clearanceProgrammes.find(
      item =>
        item.id === programmeId
    );


  const updatedData = {
    title:
      cleanValue(
        formData.get("title")
      ),

    session:
      cleanValue(
        formData.get("session")
      ),

    studentCategory:
      cleanValue(
        formData.get(
          "studentCategory"
        )
      ),

    facultyId,

    facultyName:
      faculty
        ? getFacultyName(faculty)
        : "All Faculties",

    departmentId,

    departmentName:
      department
        ? getDepartmentName(
            department
          )
        : "All Departments",

    programmeId,

    programmeName:
      programme
        ? getProgrammeName(
            programme
          )
        : "All Programmes",

    startDate:
      cleanValue(
        formData.get(
          "startDate"
        )
      ),

    endDate:
      cleanValue(
        formData.get(
          "endDate"
        )
      ),

    status:
      cleanValue(
        formData.get(
          "status"
        )
      ) || "draft",

    description:
      cleanValue(
        formData.get(
          "description"
        )
      ),

    updatedBy:
      currentUser.uid,

    updatedAt:
      serverTimestamp()
  };


  if (
    !updatedData.title ||
    !updatedData.session ||
    !updatedData.studentCategory ||
    !updatedData.startDate ||
    !updatedData.endDate
  ) {
    showMessage(
      "Please complete all required clearance information.",
      "error"
    );
    return;
  }


  if (
    updatedData.endDate <
    updatedData.startDate
  ) {
    showMessage(
      "End Date cannot be earlier than Start Date.",
      "error"
    );
    return;
  }


  setFormLoading(
    form,
    true,
    "Saving..."
  );


  try {
    await updateDoc(
      doc(
        db,
        CLEARANCE_COLLECTION,
        clearanceId
      ),
      updatedData
    );


    await createActivity(
      "Clearance Updated",
      `${updatedData.title} was updated.`
    );


    closeModal();

    showMessage(
      "Clearance updated successfully.",
      "success"
    );


    await loadClearances();

    updateStatistics();

    renderClearanceProcesses(
      clearances
    );

  } catch (error) {
    console.error(
      "Failed to update clearance:",
      error
    );

    showMessage(
      getFirebaseErrorMessage(
        error
      ),
      "error"
    );

  } finally {
    setFormLoading(
      form,
      false,
      "Save Changes"
    );
  }
}


// =====================================================
// DELETE CLEARANCE
// =====================================================

async function deleteClearance(
  clearanceId
) {
  const clearance =
    findClearanceById(
      clearanceId
    );

  if (!clearance) {
    showMessage(
      "Clearance record was not found.",
      "error"
    );
    return;
  }


  const confirmed =
    window.confirm(
      `Are you sure you want to delete "${clearance.title}"?\n\nThis action cannot be undone.`
    );


  if (!confirmed) {
    return;
  }


  try {
    await deleteDoc(
      doc(
        db,
        CLEARANCE_COLLECTION,
        clearanceId
      )
    );


    await createActivity(
      "Clearance Deleted",
      `${clearance.title} for ${clearance.session || ""} was deleted.`
    );


    showMessage(
      "Clearance deleted successfully.",
      "success"
    );


    await loadClearances();

    updateStatistics();

    renderClearanceProcesses(
      clearances
    );

  } catch (error) {
    console.error(
      "Failed to delete clearance:",
      error
    );

    showMessage(
      getFirebaseErrorMessage(
        error
      ),
      "error"
    );
  }
}
    
    

// =====================================================
// ADD SUPER ADMIN
// =====================================================
//
// A secondary Firebase app is used here so that creating
// another Super Admin does NOT replace the current
// Super Admin's authentication session.
// =====================================================

function openAddSuperAdminForm() {
  if (currentAdmin?.superAdminType !== "full_control") {
    showMessage("Only a Full-Control Super Admin can add another Super Admin.", "error");
    return;
  }

  openModal(
    "Add Super Admin",
    `
      <form id="addSuperAdminForm">
        ${field("fullName", "Full Name")}
        ${field("email", "Email Address", "email")}
        ${field("password", "Temporary Password", "password")}
        ${field("confirmPassword", "Confirm Password", "password")}
        ${selectField(
          "superAdminType",
          "Access Level",
          [
            { value: "full_control", label: "Full Control" },
            { value: "standard_control", label: "Standard Control" }
          ],
          true,
          "standard_control"
        )}
        <div style="padding:12px;background:#fff8e1;border-radius:9px;margin-bottom:14px;font-size:13px;">
          The new Super Admin will receive an email verification request after the account is created.
        </div>
        ${formButtons("Create Super Admin")}
      </form>
    `,
    saveSuperAdmin
  );
}

// =====================================================
// SAVE SUPER ADMIN
// =====================================================

async function saveSuperAdmin(formData, form) {
  if (currentAdmin?.superAdminType !== "full_control") {
    showMessage("You do not have permission to create a Super Admin.", "error");
    return;
  }

  const fullName = cleanValue(formData.get("fullName"));
  const email = cleanValue(formData.get("email")).toLowerCase();
  const password = String(formData.get("password") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");
  const superAdminType = cleanValue(formData.get("superAdminType"));

  if (!fullName || !email || !password || !confirmPassword) {
    showMessage("Please complete all required fields.", "error");
    return;
  }

  if (password !== confirmPassword) {
    showMessage("Passwords do not match.", "error");
    return;
  }

  if (password.length < 6) {
    showMessage("Password must contain at least 6 characters.", "error");
    return;
  }

  setFormLoading(form, true, "Creating...");

  let secondaryApp = null;

  try {
    // -------------------------------------------------
    // Create a secondary Firebase app.
    // -------------------------------------------------

    const appName = `super-admin-creator-${Date.now()}`;
    secondaryApp = initializeApp(auth.app.options, appName);
    const secondaryAuth = getAuth(secondaryApp);

    // -------------------------------------------------
    // Create Firebase Authentication account without
    // replacing the current administrator's session.
    // -------------------------------------------------

    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      password
    );

    const newUser = credential.user;

    // -------------------------------------------------
    // Create the Firestore Super Admin profile.
    // -------------------------------------------------

    await setDoc(doc(db, USERS_COLLECTION, newUser.uid), {
      uid: newUser.uid,
      fullName,
      email,
      role: "super_admin",
      superAdminType: superAdminType || "standard_control",
      institutionId: currentInstitution.id,
      accountStatus: "active",
      emailVerified: false,
      createdBy: currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // -------------------------------------------------
    // Send email verification.
    // -------------------------------------------------

    await sendEmailVerification(newUser);

    await createActivity(
      "Super Admin Added",
      `${fullName} was added as a ${
        superAdminType === "full_control"
          ? "Full-Control"
          : "Standard-Control"
      } Super Admin.`
    );

    closeModal();
    showMessage(`Super Admin "${fullName}" was created successfully.`, "success");
    await loadSuperAdmins();
  } catch (error) {
    console.error("Failed to create Super Admin:", error);
    showMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    // -------------------------------------------------
    // The secondary authentication session is not used
    // for the dashboard.
    // -------------------------------------------------

    try {
      if (secondaryApp) {
        await secondaryApp.delete();
      }
    } catch (cleanupError) {
      console.warn("Secondary Firebase app cleanup failed:", cleanupError);
    }

    setFormLoading(form, false, "Create Super Admin");
  }
}

// =====================================================
// EDIT BRANDING
// =====================================================

function openBrandingForm() {
  if (currentAdmin?.superAdminType !== "full_control") {
    showMessage("Only a Full-Control Super Admin can change institution branding.", "error");
    return;
  }

  openModal(
    "Edit Institution Branding",
    `
      <form id="brandingForm">
        ${field("name", "Institution Name", "text", true, currentInstitution.name || "")}
        ${field("shortName", "Institution Short Name", "text", false, currentInstitution.shortName || "")}
        ${field("primaryColor", "Primary Color", "color", true, currentInstitution.primaryColor || "#0F2D6B")}
        ${field("secondaryColor", "Secondary Color", "color", true, currentInstitution.secondaryColor || "#D4AF37")}
        <div style="margin-bottom:14px;">
          <label style="display:block;font-weight:600;margin-bottom:6px;">
            Institution Logo
          </label>
          <input type="file" name="logo" accept="image/png,image/jpeg,image/webp" style="width:100%;box-sizing:border-box;">
          <small style="display:block;color:var(--muted);margin-top:6px;">
            PNG, JPG or WebP. Maximum original size: 2 MB.
          </small>
        </div>
        ${formButtons("Save Branding")}
      </form>
    `,
    saveBranding
  );
}

// =====================================================
// SAVE BRANDING
// =====================================================

async function saveBranding(formData, form) {
  if (currentAdmin?.superAdminType !== "full_control") {
    showMessage("You do not have permission to edit branding.", "error");
    return;
  }

  const name = cleanValue(formData.get("name"));
  const shortName = cleanValue(formData.get("shortName"));
  const primaryColor = cleanValue(formData.get("primaryColor"));
  const secondaryColor = cleanValue(formData.get("secondaryColor"));

  if (!name) {
    showMessage("Institution Name is required.", "error");
    return;
  }

  setFormLoading(form, true, "Saving...");

  try {
    let logoUrl = currentInstitution.logoUrl || "logo.png";
    const logoFile = formData.get("logo");

    if (logoFile && logoFile instanceof File && logoFile.size > 0) {
      if (logoFile.size > 2 * 1024 * 1024) {
        showMessage("Logo size must not exceed 2 MB.", "error");
        return;
      }

      logoUrl = await compressImageToDataUrl(logoFile);
    }

    const institutionRef = doc(db, INSTITUTIONS_COLLECTION, currentInstitution.id);

    await updateDoc(institutionRef, {
      name,
      shortName,
      primaryColor,
      secondaryColor,
      logoUrl,
      updatedBy: currentUser.uid,
      updatedAt: serverTimestamp()
    });

    currentInstitution = {
      ...currentInstitution,
      name,
      shortName,
      primaryColor,
      secondaryColor,
      logoUrl
    };

    applyInstitutionBranding();

    await createActivity(
      "Institution Branding Updated",
      "Institution branding information was updated."
    );

    closeModal();
    showMessage("Institution branding was updated successfully.", "success");
  } catch (error) {
    console.error("Failed to update branding:", error);
    showMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    setFormLoading(form, false, "Save Branding");
  }
}

// =====================================================
// IMAGE COMPRESSION
// =====================================================

function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = event => {
      const image = new Image();

      image.onload = () => {
        const maxDimension = 500;
        let width = image.width;
        let height = image.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round(height * (maxDimension / width));
            width = maxDimension;
          } else {
            width = Math.round(width * (maxDimension / height));
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);

        // ------------------------------------------------
        // Keep the Base64 logo reasonably small because
        // it is stored inside a Firestore document.
        // ------------------------------------------------

        if (dataUrl.length > 300000) {
          resolve(canvas.toDataURL("image/jpeg", 0.65));
          return;
        }

        resolve(dataUrl);
      };

      image.onerror = () => {
        reject(new Error("Unable to process the selected logo."));
      };

      image.src = event.target.result;
    };

    reader.onerror = () => {
      reject(new Error("Unable to read the selected logo."));
    };

    reader.readAsDataURL(file);
  });
}

// =====================================================
// ACADEMIC SETTINGS
// =====================================================

async function openAcademicSettingsForm() {
  const settings = await loadInstitutionSettings();

  openModal(
    "Academic Settings",
    `
      <form id="academicSettingsForm">
        ${field("currentSession", "Current Academic Session", "text", true, settings.currentSession || "")}
        ${selectField(
          "semesterSystem",
          "Academic System",
          [
            { value: "semester", label: "Semester" },
            { value: "trimester", label: "Trimester" },
            { value: "quarter", label: "Quarter" },
            { value: "term", label: "Term" }
          ],
          true,
          settings.semesterSystem || "semester"
        )}
        ${selectField(
          "currentSemester",
          "Current Semester",
          ["First Semester", "Second Semester", "Third Semester"],
          true,
          settings.currentSemester || "First Semester"
        )}
        ${field("gradingScale", "Grading Scale", "text", false, settings.gradingScale || "")}
        ${textareaField("notes", "Academic Notes", false, settings.notes || "")}
        ${formButtons("Save Academic Settings")}
      </form>
    `,
    saveAcademicSettings
  );
}

// =====================================================
// SAVE ACADEMIC SETTINGS
// =====================================================

async function saveAcademicSettings(formData, form) {
  const data = {
    currentSession: cleanValue(formData.get("currentSession")),
    semesterSystem: cleanValue(formData.get("semesterSystem")),
    currentSemester: cleanValue(formData.get("currentSemester")),
    gradingScale: cleanValue(formData.get("gradingScale")),
    notes: cleanValue(formData.get("notes"))
  };

  if (!data.currentSession) {
    showMessage("Current Academic Session is required.", "error");
    return;
  }

  setFormLoading(form, true, "Saving...");

  try {
    await saveSettings("academic", data);

    await createActivity(
      "Academic Settings Updated",
      "Academic settings were updated."
    );

    closeModal();
    showMessage("Academic settings saved successfully.", "success");
  } catch (error) {
    console.error("Academic settings error:", error);
    showMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    setFormLoading(form, false, "Save Academic Settings");
  }
}

// =====================================================
// CLEARANCE SETTINGS
// =====================================================

async function openClearanceSettingsForm() {
  const settings = await loadInstitutionSettings();

  openModal(
    "Clearance Settings",
    `
      <form id="clearanceSettingsForm">
        ${selectField(
          "allowStudentApplication",
          "Allow Students to Start Clearance?",
          [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" }
          ],
          true,
          settings.allowStudentApplication === false ? "no" : "yes"
        )}
        ${selectField(
          "requireAllDocuments",
          "Require All Documents?",
          [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" }
          ],
          true,
          settings.requireAllDocuments === false ? "no" : "yes"
        )}
        ${selectField(
          "allowOfficerRejection",
          "Allow Officer Rejection?",
          [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" }
          ],
          true,
          settings.allowOfficerRejection === false ? "no" : "yes"
        )}
        ${field(
          "clearanceValidityDays",
          "Clearance Validity (Days)",
          "number",
          true,
          settings.clearanceValidityDays || "30",
          'min="1"'
        )}
        ${textareaField(
          "instructions",
          "Clearance Instructions",
          false,
          settings.instructions || ""
        )}
        ${formButtons("Save Clearance Settings")}
      </form>
    `,
    saveClearanceSettings
  );
}

// =====================================================
// SAVE CLEARANCE SETTINGS
// =====================================================

async function saveClearanceSettings(formData, form) {
  const data = {
    allowStudentApplication: formData.get("allowStudentApplication") === "yes",
    requireAllDocuments: formData.get("requireAllDocuments") === "yes",
    allowOfficerRejection: formData.get("allowOfficerRejection") === "yes",
    clearanceValidityDays: Number(formData.get("clearanceValidityDays")),
    instructions: cleanValue(formData.get("instructions"))
  };

  if (!data.clearanceValidityDays || data.clearanceValidityDays < 1) {
    showMessage("Clearance validity must be at least 1 day.", "error");
    return;
  }

  setFormLoading(form, true, "Saving...");

  try {
    await saveSettings("clearance", data);

    await createActivity(
      "Clearance Settings Updated",
      "Clearance settings were updated."
    );

    closeModal();
    showMessage("Clearance settings saved successfully.", "success");
  } catch (error) {
    console.error("Clearance settings error:", error);
    showMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    setFormLoading(form, false, "Save Clearance Settings");
  }
}

// =====================================================
// VERIFICATION SETTINGS
// =====================================================

async function openVerificationSettingsForm() {
  const settings = await loadInstitutionSettings();

  openModal(
    "Verification Settings",
    `
      <form id="verificationSettingsForm">
        ${selectField(
          "enabled",
          "Student Verification",
          [
            { value: "yes", label: "Enabled" },
            { value: "no", label: "Disabled" }
          ],
          true,
          settings.enabled === false ? "no" : "yes"
        )}
        ${selectField(
          "requireJamb",
          "Require JAMB Number?",
          [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" }
          ],
          true,
          settings.requireJamb === false ? "no" : "yes"
        )}
        ${selectField(
          "requireDateOfBirth",
          "Require Date of Birth?",
          [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" }
          ],
          true,
          settings.requireDateOfBirth === false ? "no" : "yes"
        )}
        ${field(
          "verificationAttempts",
          "Maximum Verification Attempts",
          "number",
          true,
          settings.verificationAttempts || "5",
          'min="1"'
        )}
        ${textareaField(
          "message",
          "Verification Message",
          false,
          settings.message || ""
        )}
        ${formButtons("Save Verification Settings")}
      </form>
    `,
    saveVerificationSettings
  );
}

// =====================================================
// SAVE VERIFICATION SETTINGS
// =====================================================

async function saveVerificationSettings(formData, form) {
  const data = {
    enabled: formData.get("enabled") === "yes",
    requireJamb: formData.get("requireJamb") === "yes",
    requireDateOfBirth: formData.get("requireDateOfBirth") === "yes",
    verificationAttempts: Number(formData.get("verificationAttempts")),
    message: cleanValue(formData.get("message"))
  };

  if (!data.verificationAttempts || data.verificationAttempts < 1) {
    showMessage("Verification attempts must be at least 1.", "error");
    return;
  }

  setFormLoading(form, true, "Saving...");

  try {
    await saveSettings("verification", data);

    await createActivity(
      "Verification Settings Updated",
      "Student verification settings were updated."
    );

    closeModal();
    showMessage("Verification settings saved successfully.", "success");
  } catch (error) {
    console.error("Verification settings error:", error);
    showMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    setFormLoading(form, false, "Save Verification Settings");
  }
}

// =====================================================
// NOTIFICATION SETTINGS
// =====================================================

async function openNotificationSettingsForm() {
  const settings = await loadInstitutionSettings();

  openModal(
    "Notification Settings",
    `
      <form id="notificationSettingsForm">
        ${selectField(
          "emailNotifications",
          "Email Notifications",
          [
            { value: "yes", label: "Enabled" },
            { value: "no", label: "Disabled" }
          ],
          true,
          settings.emailNotifications === false ? "no" : "yes"
        )}
        ${selectField(
          "clearanceNotifications",
          "Clearance Notifications",
          [
            { value: "yes", label: "Enabled" },
            { value: "no", label: "Disabled" }
          ],
          true,
          settings.clearanceNotifications === false ? "no" : "yes"
        )}
        ${selectField(
          "verificationNotifications",
          "Verification Notifications",
          [
            { value: "yes", label: "Enabled" },
            { value: "no", label: "Disabled" }
          ],
          true,
          settings.verificationNotifications === false ? "no" : "yes"
        )}
        ${textareaField(
          "adminMessage",
          "Administrator Notification Message",
          false,
          settings.adminMessage || ""
        )}
        ${formButtons("Save Notification Settings")}
      </form>
    `,
    saveNotificationSettings
  );
}

// =====================================================
// SAVE NOTIFICATION SETTINGS
// =====================================================

async function saveNotificationSettings(formData, form) {
  const data = {
    emailNotifications: formData.get("emailNotifications") === "yes",
    clearanceNotifications: formData.get("clearanceNotifications") === "yes",
    verificationNotifications: formData.get("verificationNotifications") === "yes",
    adminMessage: cleanValue(formData.get("adminMessage"))
  };

  setFormLoading(form, true, "Saving...");

  try {
    await saveSettings("notifications", data);

    await createActivity(
      "Notification Settings Updated",
      "Notification settings were updated."
    );

    closeModal();
    showMessage("Notification settings saved successfully.", "success");
  } catch (error) {
    console.error("Notification settings error:", error);
    showMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    setFormLoading(form, false, "Save Notification Settings");
  }
}

// =====================================================
// LOAD INSTITUTION SETTINGS
// =====================================================

async function loadInstitutionSettings() {
  if (!currentInstitution) {
    return {};
  }

  try {
    const settingsRef = doc(db, SETTINGS_COLLECTION, currentInstitution.id);
    const snapshot = await getDoc(settingsRef);

    if (!snapshot.exists()) {
      return {};
    }

    return snapshot.data() || {};
  } catch (error) {
    
        console.warn("Unable to load institution settings:", error);
    return {};
  }
}

// =====================================================
// SAVE INSTITUTION SETTINGS
// =====================================================

async function saveSettings(section, data) {
  if (!currentInstitution) {
    throw new Error("INSTITUTION_NOT_FOUND");
  }

  const settingsRef = doc(db, SETTINGS_COLLECTION, currentInstitution.id);
  const existing = await getDoc(settingsRef);

  const update = {
    institutionId: currentInstitution.id,
    [section]: data,
    updatedBy: currentUser.uid,
    updatedAt: serverTimestamp()
  };

  if (existing.exists()) {
    await updateDoc(settingsRef, update);
  } else {
    await setDoc(settingsRef, {
      ...update,
      createdBy: currentUser.uid,
      createdAt: serverTimestamp()
    });
  }
}

// =====================================================
// EDIT PROFILE
// =====================================================

function openEditProfileForm() {
  openModal(
    "Edit My Profile",
    `
      <form id="editProfileForm">
        ${field("fullName", "Full Name", "text", true, currentAdmin.fullName || "")}
        ${field("email", "Email Address", "email", true, currentAdmin.email || currentUser.email || "")}
        ${formButtons("Save Profile")}
      </form>
    `,
    saveProfile
  );
}

// =====================================================
// SAVE PROFILE
// =====================================================

async function saveProfile(formData, form) {
  const fullName = cleanValue(formData.get("fullName"));
  const email = cleanValue(formData.get("email")).toLowerCase();

  if (!fullName || !email) {
    showMessage("Full Name and Email are required.", "error");
    return;
  }

  setFormLoading(form, true, "Saving...");

  try {
    const userRef = doc(db, USERS_COLLECTION, currentUser.uid);

    await updateDoc(userRef, {
      fullName,
      email,
      updatedAt: serverTimestamp()
    });

    // -------------------------------------------------
    // Firebase Auth display name.
    // -------------------------------------------------

    await updateProfile(currentUser, {
      displayName: fullName
    });

    currentAdmin = {
      ...currentAdmin,
      fullName,
      email
    };

    updateAdminInterface();

    await createActivity(
      "Profile Updated",
      "The Super Admin profile was updated."
    );

    closeModal();
    showMessage("Profile updated successfully.", "success");
  } catch (error) {
    console.error("Failed to update profile:", error);
    showMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    setFormLoading(form, false, "Save Profile");
  }
}

// =====================================================
// CHANGE PASSWORD
// =====================================================

function openChangePasswordForm() {
  openModal(
    "Change Password",
    `
      <form id="changePasswordForm">
        ${field("currentPassword", "Current Password", "password")}
        ${field("newPassword", "New Password", "password")}
        ${field("confirmPassword", "Confirm New Password", "password")}
        <div style="padding:12px;background:#f8fafc;border-radius:9px;color:var(--muted);font-size:13px;">
          For security, your current password will be verified before the new password is saved.
        </div>
        ${formButtons("Change Password")}
      </form>
    `,
    savePassword
  );
}

// =====================================================
// SAVE PASSWORD
// =====================================================

async function savePassword(formData, form) {
  const currentPassword = String(formData.get("currentPassword") || "");
  const newPassword = String(formData.get("newPassword") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");

  if (!currentPassword || !newPassword || !confirmPassword) {
    showMessage("Please complete all password fields.", "error");
    return;
  }

  if (newPassword !== confirmPassword) {
    showMessage("The new passwords do not match.", "error");
    return;
  }

  if (newPassword.length < 6) {
    showMessage("The new password must contain at least 6 characters.", "error");
    return;
  }

  setFormLoading(form, true, "Changing...");

  try {
    const email = currentUser.email;

    if (!email) {
      throw new Error("AUTH_EMAIL_MISSING");
    }

    const credential = EmailAuthProvider.credential(email, currentPassword);

    await reauthenticateWithCredential(currentUser, credential);
    await updatePassword(currentUser, newPassword);

    await createActivity(
      "Password Changed",
      "Super Admin account password was changed."
    );

    closeModal();
    showMessage("Password changed successfully.", "success");
  } catch (error) {
    console.error("Password change failed:", error);

    if (
      error.code === "auth/wrong-password" ||
      error.code === "auth/invalid-credential"
    ) {
      showMessage("The current password is incorrect.", "error");
    } else {
      showMessage(getFirebaseErrorMessage(error), "error");
    }
  } finally {
    setFormLoading(form, false, "Change Password");
  }
}

// =====================================================
// IMPORT STUDENTS
// =====================================================

function openImportStudentsForm() {
  openModal(
    "Import Students",
    `
      <form id="importStudentsForm">
        <div style="padding:12px;background:#f8fafc;border-radius:9px;color:var(--muted);font-size:13px;margin-bottom:15px;">
          Upload a CSV file containing student records. The first row should contain the column names.
        </div>
        <input type="file" name="csvFile" accept=".csv,text/csv" required style="width:100%;margin-bottom:15px;">
        <p style="font-size:12px;color:var(--muted);">
          Recommended columns: fullName, jambNumber, matricNumber, email, phone, dateOfBirth, gender, faculty, department, programme, level
        </p>
        ${formButtons("Import Students")}
      </form>
    `,
    importStudents
  );
}

// =====================================================
// IMPORT STUDENTS
// =====================================================

async function importStudents(formData, form) {
  const file = formData.get("csvFile");

  if (!file || !(file instanceof File)) {
    showMessage("Please select a CSV file.", "error");
    return;
  }

  setFormLoading(form, true, "Importing...");

  try {
    const text = await file.text();
    const rows = parseCSV(text);

    if (rows.length < 2) {
      throw new Error("CSV file does not contain enough records.");
    }

    const headers = rows[0].map(header => normalizeHeader(header));

    const records = rows
      .slice(1)
      .map(row => {
        const record = {};
        headers.forEach((header, index) => {
          record[header] = cleanValue(row[index]);
        });
        return record;
      })
      .filter(record => record.fullname || record.full_name);

    let imported = 0;

    for (const record of records) {
      const fullName = record.fullname || record.full_name || "";
      const jambNumber = (record.jambnumber || record.jamb_number || "").toUpperCase();
      const matricNumber = (record.matricnumber || record.matric_number || "").toUpperCase();

      if (!fullName || !jambNumber || !matricNumber) {
        continue;
      }

      await addDoc(collection(db, STUDENTS_COLLECTION), {
        institutionId: currentInstitution.id,
        fullName,
        jambNumber,
        matricNumber,
        email: record.email || "",
        phone: record.phone || "",
        dateOfBirth: record.dateofbirth || record.date_of_birth || "",
        gender: record.gender || "",
        faculty: record.faculty || "",
        department: record.department || "",
        programme: record.programme || "",
        level: record.level || "",
        accountCreated: false,
        verificationStatus: "verified",
        verified: true,
        createdBy: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      imported++;
    }

    await createActivity(
      "Students Imported",
      `${imported} student record(s) were imported.`
    );

    closeModal();
    showMessage(`${imported} student record(s) imported successfully.`, "success");
    await loadStudents();
    updateStatistics();
  } catch (error) {
    console.error("Student import failed:", error);
    showMessage(error.message || "Unable to import students.", "error");
  } finally {
    setFormLoading(form, false, "Import Students");
  }
}

// =====================================================
// SIMPLE CSV PARSER
// =====================================================

function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    const next = text[i + 1];

    if (character === '"' && insideQuotes && next === '"') {
      value += '"';
      i++;
      continue;
    }

    if (character === '"') {
      insideQuotes = !insideQuotes;
      continue;
    }

    if (character === "," && !insideQuotes) {
      row.push(value);
      value = "";
      continue;
    }

    if ((character === "\n" || character === "\r") && !insideQuotes) {
      if (character === "\r" && next === "\n") {
        i++;
      }

      row.push(value);
      rows.push(row);
      row = [];
      value = "";
      continue;
    }

    value += character;
  }

  if (value.length || row.length) {
    row.push(value);
    rows.push(row);
  }

  return rows;
}

// =====================================================
// NORMALIZE CSV HEADER
// =====================================================

function normalizeHeader(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

// =====================================================
// VIEW STUDENT
// =====================================================

function openStudentView(student) {
  openModal(
    "Student Information",
    `
      <div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;">
          ${detailItem("Full Name", student.fullName || student.studentName)}
          ${detailItem("JAMB Number", student.jambNumber)}
          ${detailItem("Matric Number", student.matricNumber || student.registrationNumber)}
          ${detailItem("Email", student.email)}
          ${detailItem("Phone", student.phone)}
          ${detailItem("Faculty", student.faculty)}
          ${detailItem("Department", student.department)}
          ${detailItem("Programme", student.programme)}
          ${detailItem("Level", student.level)}
          ${detailItem("Gender", student.gender)}
          ${detailItem("Date of Birth", student.dateOfBirth)}
          ${detailItem("Status", student.status)}
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:20px;">
          <button type="button" class="secondary-button" data-modal-cancel>
            Close
          </button>
        </div>
      </div>
    `
  );
}

// =====================================================
// DETAIL ITEM
// =====================================================

function detailItem(label, value) {
  return `
    <div style="border:1px solid var(--border);border-radius:9px;padding:12px;background:#fff;">
      <small style="display:block;color:var(--muted);margin-bottom:5px;">
        ${escapeHtml(label)}
      </small>
      <strong>
        ${escapeHtml(value || "—")}
      </strong>
    </div>
  `;
}

// =====================================================
// ACTIVITY CREATION
// =====================================================

async function createActivity(action, description, studentId = null) {
  if (!currentInstitution || !currentUser) {
    return;
  }

  try {
    const activityData = {
      institutionId: currentInstitution.id,
      action,
      description,
      performedBy: currentUser.uid,
      performedByName:
        currentAdmin?.fullName ||
        currentUser.email ||
        "Super Admin",
      createdAt: serverTimestamp()
    };

    // Add studentId only when the activity belongs
    // to a specific student.
    if (studentId) {
      activityData.studentId = studentId;
    }

    await addDoc(
      collection(db, ACTIVITY_COLLECTION),
      activityData
    );

    // Refresh the visible activity section.
    await loadActivities();

  } catch (error) {
    console.warn(
      "Activity log could not be created:",
      error
    );
  }
}

// =====================================================
// FORM LOADING STATE
// =====================================================

function setFormLoading(form, loading, text) {
  if (!form) {
    return;
  }

  const button = form.querySelector("[data-submit-button]");

  if (!button) {
    return;
  }

  button.disabled = loading;

  if (loading) {
    button.dataset.originalText = button.textContent;
    button.textContent = text || "Saving...";
  } else {
    button.textContent = text || button.dataset.originalText || "Save";
  }
}

// =====================================================
// CLEAN VALUE
// =====================================================

function cleanValue(value) {
  return String(value ?? "").trim();
}

// =====================================================
// EXIT INSTITUTION
// =====================================================

async function handleExitInstitution() {
  if (currentAdmin?.superAdminType !== "full_control") {
    showMessage("Only a Full-Control Super Admin can manage institution exit.", "error");
    return;
  }

  if (superAdmins.length <= 1) {
    showMessage("You cannot exit because you are the only Super Admin remaining. Add another Super Admin first.", "error");
    return;
  }

  const confirmed = window.confirm(
    "Are you sure you want to exit this institution? Your Super Admin account will no longer manage this institution."
  );

  if (!confirmed) {
    return;
  }

  showMessage(
    "Institution exit is a security-sensitive operation and requires removing the user's institution access in Firestore before signing out.",
    "info"
  );

  // ---------------------------------------------------
  // We do NOT silently delete the user account here.
  // The user must first have another institution or
  // another administrator available.
  // ---------------------------------------------------
}

// =====================================================
// DELETE INSTITUTION
// =====================================================

async function handleDeleteInstitution() {
  if (currentAdmin?.superAdminType !== "full_control") {
    showMessage("Only a Full-Control Super Admin can permanently delete an institution.", "error");
    return;
  }

  const first = window.confirm("WARNING: This is a permanent destructive action. Continue?");

  if (!first) {
    return;
  }

  const second = window.confirm("Confirm again: deleting an institution can affect all associated records.");

  if (!second) {
    return;
  }

  showMessage(
    "Institution deletion is intentionally protected from the browser client. Use a secured backend/Admin SDK deletion process for this destructive operation.",
    "error"
  );
}

// =====================================================
// LOGOUT
// =====================================================

async function handleLogout() {
  try {
    await signOut(auth);
    window.location.href = "login.html";
  } catch (error) {
    console.error("Logout failed:", error);
    showMessage("Unable to logout. Please try again.", "error");
  }
}

// =====================================================
// MODAL CLOSE
// =====================================================

document.getElementById("modalClose")?.addEventListener("click", closeModal);

document.getElementById("modalOverlay")?.addEventListener("click", event => {
  if (event.target.id === "modalOverlay") {
    closeModal();
  }
});

function closeModal() {
  document.getElementById("modalOverlay")?.classList.add("hidden");
}

// =====================================================
// FORMATTING
// =====================================================

function formatDate(value) {
  if (!value) {
    return "—";
  }

  try {
    if (typeof value.toDate === "function") {
      return value.toDate().toLocaleString();
    }

    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}




// =====================================================
// EXPOSE DOCUMENT ACTIONS TO HTML
// =====================================================

window.viewDocumentRequirement =
  viewDocumentRequirement;

window.editDocumentRequirement =
  editDocumentRequirement;

window.deleteDocumentRequirement =
  deleteDocumentRequirement;
  
  // =====================================================
// EXPOSE STUDENT ACTIONS
// =====================================================

window.viewStudent =
  viewStudent;

window.editStudent =
  editStudent;

window.deleteStudent =
  deleteStudent;
  
  
  window.openAddStudentForm = openAddStudentForm;
window.viewStudent = viewStudent;
window.editStudent = editStudent;
window.deleteStudent = deleteStudent;
  


// =====================================================
// CREATE STUDENT VERIFICATION KEY
// =====================================================

async function createStudentVerificationKey(
  institutionId,
  jambNumber,
  dateOfBirth
) {
  const rawKey = [
    String(institutionId).trim(),
    String(jambNumber).trim().toUpperCase(),
    String(dateOfBirth).trim()
  ].join("|");

  const encoder = new TextEncoder();

  const data =
    encoder.encode(rawKey);

  const hashBuffer =
    await crypto.subtle.digest(
      "SHA-256",
      data
    );

  return Array
    .from(new Uint8Array(hashBuffer))
    .map(
      byte =>
        byte
          .toString(16)
          .padStart(2, "0")
    )
    .join("");
}

// =====================================================
// GLOBAL CLEARANCE ACTIONS
// =====================================================

window.openCreateClearanceForm = openCreateClearanceForm;
window.viewClearance = viewClearance;
window.editClearance = editClearance;
window.deleteClearance = deleteClearance;