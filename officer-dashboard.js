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
  query,
  where,
  orderBy,
  limit,
  updateDoc,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

import {
  auth,
  db
} from "./firebase-config.js";

const app = document.getElementById("officerDashboardApp");
const sidebar = document.getElementById("sidebar");
const mobileOverlay = document.getElementById("mobileOverlay");
const mobileMenuButton = document.getElementById("mobileMenuButton");
const sidebarCloseButton = document.getElementById("sidebarCloseButton");
const logoutButton = document.getElementById("logoutButton");
const dashboardLoading = document.getElementById("dashboardLoading");
const dashboardMessage = document.getElementById("dashboardMessage");

const notificationButton =
  document.getElementById("notificationButton");

const notificationPanel =
  document.getElementById("notificationPanel");

const closeNotificationPanel =
  document.getElementById("closeNotificationPanel");

const notificationList =
  document.getElementById("notificationList");

const notificationPageList =
  document.getElementById("notificationPageList");

const profileDropdown =
  document.getElementById("profileDropdown");

const headerProfileButton =
  document.getElementById("headerProfileButton");

const sidebarProfileButton =
  document.getElementById("sidebarProfileButton");

const modalOverlay =
  document.getElementById("modalOverlay");

const modalClose =
  document.getElementById("modalClose");

const modalContent =
  document.getElementById("modalContent");

const pageTitle =
  document.getElementById("pageTitle");

let currentUser = null;
let currentOfficer = null;
let currentInstitution = null;

let students = [];
let clearanceRecords = [];
let documents = [];
let activities = [];
let notifications = [];

let currentStudent = null;

const DEFAULT_PRIMARY = "#0F2D6B";
const DEFAULT_SECONDARY = "#D4AF37";

function $(id) {
  return document.getElementById(id);
}

function showMessage(message, type = "success") {
  if (!dashboardMessage) return;

  dashboardMessage.textContent = message;
  dashboardMessage.className =
    `dashboard-message ${type}`;

  clearTimeout(showMessage.timer);

  showMessage.timer = setTimeout(() => {
    dashboardMessage.classList.add("hidden");
  }, 5000);
}

function hideLoading() {
  dashboardLoading?.classList.add("hidden");
}

function showLoading() {
  dashboardLoading?.classList.remove("hidden");
}

function initials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word.charAt(0).toUpperCase())
    .join("") || "OF";
}

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDate(value) {
  if (!value) return "—";

  try {
    if (typeof value.toDate === "function") {
      return value.toDate().toLocaleString();
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return date.toLocaleString();
  } catch {
    return "—";
  }
}

function normalizeStatus(value) {
  return String(value || "pending")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}

function statusBadge(status) {
  const normalized = normalizeStatus(status);

  let className = "status-pending";

  if (
    normalized === "approved" ||
    normalized === "completed" ||
    normalized === "active"
  ) {
    className = "status-approved";
  }

  if (
    normalized === "issue" ||
    normalized === "rejected" ||
    normalized === "inactive"
  ) {
    className = "status-issue";
  }

  return `
    <span class="status-badge ${className}">
      ${escapeHTML(status || "Pending")}
    </span>
  `;
}

function closeSidebar() {
  sidebar?.classList.remove("open");
  mobileOverlay?.classList.remove("open");
  mobileMenuButton?.setAttribute("aria-expanded", "false");
}

function openSidebar() {
  sidebar?.classList.add("open");
  mobileOverlay?.classList.add("open");
  mobileMenuButton?.setAttribute("aria-expanded", "true");
}

mobileMenuButton?.addEventListener(
  "click",
  () => {
    if (sidebar?.classList.contains("open")) {
      closeSidebar();
    } else {
      openSidebar();
    }
  }
);

sidebarCloseButton?.addEventListener(
  "click",
  closeSidebar
);

mobileOverlay?.addEventListener(
  "click",
  closeSidebar
);

function navigate(section, action = null) {
  const sections =
    document.querySelectorAll(".dashboard-section");

  const navItems =
    document.querySelectorAll(".nav-item");

  sections.forEach(item => {
    item.classList.toggle(
      "active",
      item.id === `section-${section}`
    );
  });

  navItems.forEach(item => {
    item.classList.toggle(
      "active",
      item.dataset.section === section
    );
  });

  const titles = {
    dashboard: "Officer Dashboard",
    students: "Students",
    verification: "Verification",
    clearance: "My Clearance",
    documents: "Documents",
    activity: "Activity Log",
    notifications: "Notifications",
    profile: "My Profile"
  };

  if (pageTitle) {
    pageTitle.textContent =
      titles[section] || "Officer Dashboard";
  }

  closeSidebar();

  if (section === "students") {
    renderStudents();
  }

  if (section === "clearance") {
    renderClearance();
  }

  if (section === "documents") {
    renderDocuments();
  }

  if (section === "activity") {
    renderActivities();
  }

  if (section === "notifications") {
    renderNotifications();
  }

  if (
    section === "students" &&
    action === "add-student"
  ) {
    showMessage(
      "Student registration is managed by authorized administrators.",
      "warning"
    );
  }
}

document.querySelectorAll(
  ".nav-item"
).forEach(button => {
  button.addEventListener(
    "click",
    () => {
      navigate(button.dataset.section);
    }
  );
});

document.querySelectorAll(
  "[data-section]"
).forEach(button => {
  if (
    button.classList.contains("nav-item")
  ) {
    return;
  }

  button.addEventListener(
    "click",
    () => {
      navigate(
        button.dataset.section,
        button.dataset.action || null
      );
    }
  );
});

function toggleNotifications() {
  profileDropdown?.classList.remove("open");
  notificationPanel?.classList.toggle("open");
}

notificationButton?.addEventListener(
  "click",
  event => {
    event.stopPropagation();
    toggleNotifications();
  }
);

closeNotificationPanel?.addEventListener(
  "click",
  () => {
    notificationPanel?.classList.remove("open");
  }
);

function toggleProfileDropdown() {
  notificationPanel?.classList.remove("open");
  profileDropdown?.classList.toggle("open");
}

headerProfileButton?.addEventListener(
  "click",
  event => {
    event.stopPropagation();
    toggleProfileDropdown();
  }
);

sidebarProfileButton?.addEventListener(
  "click",
  () => {
    profileDropdown?.classList.remove("open");
    navigate("profile");
  }
);

document.addEventListener(
  "click",
  event => {
    if (
      notificationPanel &&
      !notificationPanel.contains(event.target) &&
      !notificationButton?.contains(event.target)
    ) {
      notificationPanel.classList.remove("open");
    }

    if (
      profileDropdown &&
      !profileDropdown.contains(event.target) &&
      !headerProfileButton?.contains(event.target)
    ) {
      profileDropdown.classList.remove("open");
    }
  }
);

document.querySelectorAll(
  "[data-profile-action]"
).forEach(button => {
  button.addEventListener(
    "click",
    () => {
      const action =
        button.dataset.profileAction;

      profileDropdown?.classList.remove("open");

      if (action === "profile") {
        navigate("profile");
      }

      if (action === "notifications") {
        navigate("notifications");
      }

      if (action === "logout") {
        logout();
      }
    }
  );
});

function applyBranding(institution) {
  const primary =
    institution?.primaryColor ||
    DEFAULT_PRIMARY;

  const secondary =
    institution?.secondaryColor ||
    DEFAULT_SECONDARY;

  document.documentElement.style.setProperty(
    "--primary-color",
    primary
  );

  document.documentElement.style.setProperty(
    "--secondary-color",
    secondary
  );

  document.documentElement.style.setProperty(
    "--primary-dark",
    primary
  );

  const themeColor =
    document.getElementById("themeColor");

  if (themeColor) {
    themeColor.content = primary;
  }

  const logos =
    document.querySelectorAll(
      "[data-institution-logo]"
    );

  const logo =
    institution?.logoUrl ||
    "logo.png";

  logos.forEach(image => {
    image.src = logo;

    image.onerror = () => {
      if (image.src !== location.origin + "/logo.png") {
        image.src = "logo.png";
      }
    };
  });

  const name =
    institution?.name ||
    "Institution";

  const shortName =
    institution?.shortName ||
    name;

  const institutionNameElements = [
    $("sidebarInstitutionName"),
    $("settingsInstitutionName"),
    $("footerInstitutionName"),
    $("profileInstitution")
  ];

  institutionNameElements.forEach(element => {
    if (element) {
      element.textContent = name;
    }
  });

  if ($("headerInstitutionShortName")) {
    $("headerInstitutionShortName").textContent =
      shortName;
  }

  if ($("settingsInstitutionShortName")) {
    $("settingsInstitutionShortName").textContent =
      shortName;
  }

  if ($("primaryColorBox")) {
    $("primaryColorBox").style.background = primary;
  }

  if ($("secondaryColorBox")) {
    $("secondaryColorBox").style.background = secondary;
  }

  if ($("primaryColorText")) {
    $("primaryColorText").textContent =
      primary.toUpperCase();
  }

  if ($("secondaryColorText")) {
    $("secondaryColorText").textContent =
      secondary.toUpperCase();
  }
}

async function loadOfficerData(user) {
  const userRef =
    doc(db, "users", user.uid);

  const snapshot =
    await getDoc(userRef);

  if (!snapshot.exists()) {
    throw new Error(
      "Officer profile was not found."
    );
  }

  const data = snapshot.data();

  if (
    data.role !== "officer" &&
    data.role !== "clearance_officer"
  ) {
    throw new Error(
      "This account does not have officer access."
    );
  }

  currentOfficer = {
    id: snapshot.id,
    ...data
  };

  return currentOfficer;
}

async function loadInstitutionData() {
  if (!currentOfficer?.institutionId) {
    throw new Error(
      "Institution information is missing from your account."
    );
  }

  const institutionRef =
    doc(
      db,
      "institutions",
      currentOfficer.institutionId
    );

  const snapshot =
    await getDoc(institutionRef);

  if (!snapshot.exists()) {
    throw new Error(
      "Your institution record could not be found."
    );
  }

  currentInstitution = {
    id: snapshot.id,
    ...snapshot.data()
  };

  applyBranding(currentInstitution);
}

function setOfficerInterface() {
  const name =
    currentOfficer?.fullName ||
    currentOfficer?.name ||
    "Officer";

  const email =
    currentOfficer?.email ||
    currentUser?.email ||
    "—";

  const role =
    currentOfficer?.officerType ||
    currentOfficer?.roleLabel ||
    "Clearance Officer";

  const avatar =
    initials(name);

  [
    "headerOfficerName",
    "welcomeOfficerName",
    "profileFullName"
  ].forEach(id => {
    const element = $(id);
    if (element) {
      element.textContent = name;
    }
  });

  if ($("headerOfficerRole")) {
    $("headerOfficerRole").textContent =
      role;
  }

  if ($("profileRole")) {
    $("profileRole").textContent =
      role;
  }

  if ($("headerProfileAvatar")) {
    $("headerProfileAvatar").textContent =
      avatar;
  }

  if ($("profileAvatar")) {
    $("profileAvatar").textContent =
      avatar;
  }

  if ($("profileEmail")) {
    $("profileEmail").textContent =
      email;
  }

  if ($("profileDepartment")) {
    $("profileDepartment").textContent =
      currentOfficer?.departmentName ||
      currentOfficer?.department ||
      "—";
  }

  if ($("profileStatus")) {
    $("profileStatus").innerHTML =
      statusBadge(
        currentOfficer?.accountStatus ||
        "active"
      );
  }

  if ($("profileAccessLevel")) {
    $("profileAccessLevel").textContent =
      "Officer";
  }
}

async function loadStudents() {
  students = [];

  if (!currentInstitution?.id) {
    return;
  }

  try {
    const studentsRef =
      collection(db, "students");

    const q =
      query(
        studentsRef,
        where(
          "institutionId",
          "==",
          currentInstitution.id
        )
      );

    const snapshot =
      await getDocs(q);

    snapshot.forEach(item => {
      students.push({
        id: item.id,
        ...item.data()
      });
    });
  } catch (error) {
    console.error(
      "Students loading failed:",
      error
    );
  }

  updateStudentCounts();
  renderStudents();
}

function updateStudentCounts() {
  const count =
    students.length;

  if ($("studentNavCount")) {
    $("studentNavCount").textContent =
      count;
  }

  if ($("totalAssignedStudents")) {
    $("totalAssignedStudents").textContent =
      count;
  }
}

function getStudentName(student) {
  return (
    student.fullName ||
    student.name ||
    [
      student.firstName,
      student.middleName,
      student.lastName
    ].filter(Boolean).join(" ") ||
    "Unknown Student"
  );
}

function getStudentMatric(student) {
  return (
    student.matricNumber ||
    student.matricNo ||
    student.matric ||
    "—"
  );
}

function getStudentProgramme(student) {
  return (
    student.programme ||
    student.program ||
    student.course ||
    "—"
  );
}

function getStudentLevel(student) {
  return (
    student.level ||
    student.currentLevel ||
    "—"
  );
}

function renderStudents() {
  const tbody =
    $("studentsTableBody");

  if (!tbody) return;

  const search =
    $("studentSearch")?.value
      ?.trim()
      .toLowerCase() || "";

  const filtered =
    students.filter(student => {
      if (!search) return true;

      const text = [
        getStudentName(student),
        getStudentMatric(student),
        student.jambNumber,
        getStudentProgramme(student),
        getStudentLevel(student)
      ]
        .join(" ")
        .toLowerCase();

      return text.includes(search);
    });

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="table-empty">
          No students found.
        </td>
      </tr>
    `;

    return;
  }

  tbody.innerHTML =
    filtered.map(student => {
      const status =
        student.clearanceStatus ||
        "Pending";

      return `
        <tr>
          <td>
            <strong>
              ${escapeHTML(
                getStudentName(student)
              )}
            </strong>
          </td>

          <td>
            ${escapeHTML(
              getStudentMatric(student)
            )}
          </td>

          <td>
            ${escapeHTML(
              getStudentProgramme(student)
            )}
          </td>

          <td>
            ${escapeHTML(
              getStudentLevel(student)
            )}
          </td>

          <td>
            ${statusBadge(status)}
          </td>

          <td>
            <button
              type="button"
              class="small-action"
              data-view-student="${escapeHTML(
                student.id
              )}"
            >
              View
            </button>
          </td>
        </tr>
      `;
    }).join("");

  tbody.querySelectorAll(
    "[data-view-student]"
  ).forEach(button => {
    button.addEventListener(
      "click",
      () => {
        const student =
          students.find(
            item =>
              item.id ===
              button.dataset.viewStudent
          );

        if (student) {
          openStudentModal(student);
        }
      }
    );
  });
}

$("studentSearch")?.addEventListener(
  "input",
  renderStudents
);

$("refreshStudentsButton")?.addEventListener(
  "click",
  async () => {
    await loadStudents();
    showMessage(
      "Student records refreshed."
    );
  }
);

function openStudentModal(student) {
  currentStudent = student;

  openModal(`
    <h2 class="modal-title">
      Student Information
    </h2>

    <p class="modal-description">
      Review the student's registered information.
    </p>

    <div class="student-profile-header">
      <div class="student-avatar">
        ${escapeHTML(
          initials(getStudentName(student))
        )}
      </div>

      <div>
        <h3>
          ${escapeHTML(
            getStudentName(student)
          )}
        </h3>

        <p>
          ${escapeHTML(
            getStudentMatric(student)
          )}
        </p>
      </div>
    </div>

    <div class="detail-grid">

      <div class="detail-item">
        <span>Matric Number</span>
        <strong>
          ${escapeHTML(
            getStudentMatric(student)
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>JAMB Number</span>
        <strong>
          ${escapeHTML(
            student.jambNumber ||
            student.jambNo ||
            "—"
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>Programme</span>
        <strong>
          ${escapeHTML(
            getStudentProgramme(student)
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>Level</span>
        <strong>
          ${escapeHTML(
            getStudentLevel(student)
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>Faculty</span>
        <strong>
          ${escapeHTML(
            student.facultyName ||
            student.faculty ||
            "—"
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>Department</span>
        <strong>
          ${escapeHTML(
            student.departmentName ||
            student.department ||
            "—"
          )}
        </strong>
      </div>

    </div>

    <div class="modal-actions">
      <button
        type="button"
        class="secondary-button"
        id="modalStudentVerificationButton"
      >
        Verify Student
      </button>
    </div>
  `);

  $("modalStudentVerificationButton")
    ?.addEventListener(
      "click",
      () => {
        closeModal();
        navigate("verification");
        showVerificationResult(student);
      }
    );
}

async function searchStudentForVerification() {
  const input =
    $("verificationSearch");

  const value =
    input?.value?.trim();

  if (!value) {
    showMessage(
      "Enter a matriculation number.",
      "warning"
    );
    return;
  }

  const normalized =
    value.toLowerCase();

  const localStudent =
    students.find(student => {
      const matric =
        getStudentMatric(student)
          .toLowerCase();

      return matric === normalized;
    });

  if (localStudent) {
    showVerificationResult(
      localStudent
    );
    return;
  }

  try {
    const q =
      query(
        collection(db, "students"),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        ),
        where(
          "matricNumber",
          "==",
          value
        ),
        limit(1)
      );

    const snapshot =
      await getDocs(q);

    if (snapshot.empty) {
      showVerificationEmpty(
        "No student was found with that matriculation number."
      );
      return;
    }

    const item =
      snapshot.docs[0];

    const student = {
      id: item.id,
      ...item.data()
   };

    showVerificationResult(student);
  } catch (error) {
    console.error(
      "Verification search failed:",
      error
    );

    showMessage(
      "Unable to search for the student.",
      "error"
    );
  }
}

$("verifyStudentSearchButton")
  ?.addEventListener(
    "click",
    searchStudentForVerification
  );

$("verificationSearch")
  ?.addEventListener(
    "keydown",
    event => {
      if (event.key === "Enter") {
        event.preventDefault();
        searchStudentForVerification();
      }
    }
  );

function showVerificationEmpty(message) {
  const panel =
    $("verificationResultPanel");

  if (!panel) return;

  panel.innerHTML = `
    <div class="empty-state">
      <span class="empty-icon">🔍</span>
      <h3>No student selected</h3>
      <p>${escapeHTML(message)}</p>
    </div>
  `;
}

function showVerificationResult(student) {
  currentStudent = student;

  const panel =
    $("verificationResultPanel");

  if (!panel) return;

  panel.innerHTML = `
    <div class="verification-result">

      <div class="student-profile-header">

        <div class="student-avatar">
          ${escapeHTML(
            initials(getStudentName(student))
          )}
        </div>

        <div>
          <h3>
            ${escapeHTML(
              getStudentName(student)
            )}
          </h3>

          <p>
            ${escapeHTML(
              getStudentMatric(student)
            )}
          </p>
        </div>

      </div>

      <div class="detail-grid">

        <div class="detail-item">
          <span>Full Name</span>
          <strong>
            ${escapeHTML(
              getStudentName(student)
            )}
          </strong>
        </div>

        <div class="detail-item">
          <span>Matric Number</span>
          <strong>
            ${escapeHTML(
              getStudentMatric(student)
            )}
          </strong>
        </div>

        <div class="detail-item">
          <span>JAMB Number</span>
          <strong>
            ${escapeHTML(
              student.jambNumber ||
              student.jambNo ||
              "—"
            )}
          </strong>
        </div>

        <div class="detail-item">
          <span>Programme</span>
          <strong>
            ${escapeHTML(
              getStudentProgramme(student)
            )}
          </strong>
        </div>

        <div class="detail-item">
          <span>Faculty</span>
          <strong>
            ${escapeHTML(
              student.facultyName ||
              student.faculty ||
              "—"
            )}
          </strong>
        </div>

        <div class="detail-item">
          <span>Department</span>
          <strong>
            ${escapeHTML(
              student.departmentName ||
              student.department ||
              "—"
            )}
          </strong>
        </div>

      </div>

      <div class="verification-actions">

        <button
          type="button"
          class="primary-button"
          id="approveVerificationButton"
        >
          ✓ Approve Verification
        </button>

        <button
          type="button"
          class="danger-outline-button"
          id="flagVerificationButton"
        >
          Report Issue
        </button>

      </div>

    </div>
  `;

  $("approveVerificationButton")
    ?.addEventListener(
      "click",
      () => updateStudentVerification(
        student,
        "approved"
      )
    );

  $("flagVerificationButton")
    ?.addEventListener(
      "click",
      () => updateStudentVerification(
        student,
        "issue"
      )
    );
}

async function updateStudentVerification(
  student,
  status
) {
  if (!student?.id) return;

  try {
    await updateDoc(
      doc(
        db,
        "students",
        student.id
      ),
      {
        verificationStatus: status,
        verifiedBy: currentUser.uid,
        verifiedByName:
          currentOfficer.fullName || "",
        verifiedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );

    student.verificationStatus =
      status;

    showVerificationResult(student);

    showMessage(
      status === "approved"
        ? "Student verification approved."
        : "Student verification has been flagged for review."
    );

    await writeActivity(
      status === "approved"
        ? "Student verified"
        : "Student verification issue",
      `Matric number: ${getStudentMatric(student)}`,
      "verification"
    );

  } catch (error) {
    console.error(
      "Verification update failed:",
      error
    );

    showMessage(
      "Unable to update student verification.",
      "error"
    );
  }
}

async function loadClearance() {
  clearanceRecords = [];

  try {
    const q =
      query(
        collection(db, "clearance"),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        )
      );

    const snapshot =
      await getDocs(q);

    snapshot.forEach(item => {
      clearanceRecords.push({
        id: item.id,
        ...item.data()
      });
    });
  } catch (error) {
    console.warn(
      "Clearance collection could not be loaded:",
      error
    );
  }

  updateClearanceStatistics();
  renderClearance();
}

function updateClearanceStatistics() {
  const pending =
    clearanceRecords.filter(
      item =>
        normalizeStatus(
          item.status
        ) === "pending"
    ).length;

  const approved =
    clearanceRecords.filter(
      item =>
        normalizeStatus(
          item.status
        ) === "approved"
    ).length;

  const issues =
    clearanceRecords.filter(
      item =>
        normalizeStatus(
          item.status
        ) === "issue"
    ).length;

  if ($("totalPendingClearance")) {
    $("totalPendingClearance").textContent =
      pending;
  }

  if ($("totalApprovedClearance")) {
    $("totalApprovedClearance").textContent =
      approved;
  }

  if ($("totalIssuesClearance")) {
    $("totalIssuesClearance").textContent =
      issues;
  }

  if ($("pendingNavCount")) {
    $("pendingNavCount").textContent =
      pending;
  }

  if ($("clearancePendingMini")) {
    $("clearancePendingMini").textContent =
      pending;
  }

  if ($("clearanceApprovedMini")) {
    $("clearanceApprovedMini").textContent =
      approved;
  }

  if ($("clearanceIssueMini")) {
    $("clearanceIssueMini").textContent =
      issues;
  }

  const total =
    pending + approved + issues;

  const percentage =
    total > 0
      ? Math.round(
          (approved / total) * 100
        )
      : 0;

  if ($("clearancePercentage")) {
    $("clearancePercentage").textContent =
      `${percentage}%`;
  }

  if ($("clearanceProgress")) {
    $("clearanceProgress").style.width =
      `${percentage}%`;
  }
}

function renderClearance() {
  const tbody =
    $("clearanceTableBody");

  if (!tbody) return;

  const search =
    $("clearanceSearch")?.value
      ?.trim()
      .toLowerCase() || "";

  const filter =
    $("clearanceStatusFilter")?.value ||
    "all";

  const filtered =
    clearanceRecords.filter(item => {
      const status =
        normalizeStatus(item.status);

      if (
        filter !== "all" &&
        status !== filter
      ) {
        return false;
      }

      if (!search) return true;

      const text = [
        item.studentName,
        item.fullName,
        item.matricNumber,
        item.matricNo,
        item.itemName,
        item.clearanceItem
      ]
        .join(" ")
        .toLowerCase();

      return text.includes(search);
    });

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="table-empty">
          No clearance records found.
        </td>
      </tr>
    `;

    return;
  }

  tbody.innerHTML =
    filtered.map(item => `
      <tr>

        <td>
          <strong>
            ${escapeHTML(
              item.studentName ||
              item.fullName ||
              "Unknown Student"
            )}
          </strong>
        </td>

        <td>
          ${escapeHTML(
            item.matricNumber ||
            item.matricNo ||
            "—"
          )}
        </td>

        <td>
          ${escapeHTML(
            item.itemName ||
            item.clearanceItem ||
            "Clearance"
          )}
        </td>

        <td>
          ${escapeHTML(
            formatDate(
              item.submittedAt ||
              item.createdAt
            )
          )}
        </td>

        <td>
          ${statusBadge(
            item.status || "Pending"
          )}
        </td>

        <td>
          <button
            type="button"
            class="small-action"
            data-clearance-id="${escapeHTML(
              item.id
            )}"
          >
            Review
          </button>
        </td>

      </tr>
    `).join("");
    
   tbody.querySelectorAll(
    "[data-clearance-id]"
  ).forEach(button => {
    button.addEventListener(
      "click",
      () => {
        const item =
          clearanceRecords.find(
            record =>
              record.id ===
              button.dataset.clearanceId
          );

        if (item) {
          openClearanceModal(item);
        }
      }
    );
  });
}

$("clearanceSearch")?.addEventListener(
  "input",
  renderClearance
);

$("clearanceStatusFilter")
  ?.addEventListener(
    "change",
    renderClearance
  );

$("refreshClearanceButton")
  ?.addEventListener(
    "click",
    async () => {
      await loadClearance();

      showMessage(
        "Clearance records refreshed."
      );
    }
  );

function openClearanceModal(item) {
  openModal(`
    <h2 class="modal-title">
      Clearance Review
    </h2>

    <p class="modal-description">
      Review this clearance item and update its status.
    </p>

    <div class="detail-grid">

      <div class="detail-item">
        <span>Student</span>
        <strong>
          ${escapeHTML(
            item.studentName ||
            item.fullName ||
            "Unknown"
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>Matric Number</span>
        <strong>
          ${escapeHTML(
            item.matricNumber ||
            item.matricNo ||
            "—"
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>Clearance Item</span>
        <strong>
          ${escapeHTML(
            item.itemName ||
            item.clearanceItem ||
            "—"
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>Current Status</span>
        <strong>
          ${statusBadge(
            item.status || "Pending"
          )}
        </strong>
      </div>

    </div>

    <div class="form-group" style="margin-top:18px;">
      <label for="clearanceDecision">
        Decision
      </label>

      <select id="clearanceDecision">
        <option value="pending">Pending</option>
        <option value="approved">Approved</option>
        <option value="issue">Issue</option>
        <option value="completed">Completed</option>
      </select>
    </div>

    <div class="form-group">
      <label for="clearanceNote">
        Note
      </label>

      <textarea
        id="clearanceNote"
        placeholder="Optional note..."
      ></textarea>
    </div>

    <div class="modal-actions">

      <button
        type="button"
        class="secondary-button"
        id="cancelClearanceReview"
      >
        Cancel
      </button>

      <button
        type="button"
        class="primary-button"
        id="saveClearanceReview"
      >
        Save Decision
      </button>

    </div>
  `);

  const select =
    $("clearanceDecision");

  if (select) {
    select.value =
      normalizeStatus(
        item.status || "pending"
      );
  }

  $("cancelClearanceReview")
    ?.addEventListener(
      "click",
      closeModal
    );

  $("saveClearanceReview")
    ?.addEventListener(
      "click",
      async () => {
        const status =
          $("clearanceDecision")?.value;

        const note =
          $("clearanceNote")?.value.trim();

        await updateClearance(
          item,
          status,
          note
        );
      }
    );
}

async function updateClearance(
  item,
  status,
  note
) {
  try {
    await updateDoc(
      doc(
        db,
        "clearance",
        item.id
      ),
      {
        status,
        officerId: currentUser.uid,
        officerName:
          currentOfficer.fullName || "",
        officerNote: note || "",
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );

    item.status = status;

    closeModal();

    updateClearanceStatistics();
    renderClearance();

    showMessage(
      "Clearance decision saved successfully."
    );

    await writeActivity(
      "Clearance updated",
      `${item.studentName || item.matricNumber || "Student"} — ${status}`,
      "clearance"
    );

  } catch (error) {
    console.error(
      "Clearance update failed:",
      error
    );

    showMessage(
      "Unable to save the clearance decision.",
      "error"
    );
  }
}

async function loadDocuments() {
  documents = [];

  try {
    const q =
      query(
        collection(db, "documents"),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        )
      );

    const snapshot =
      await getDocs(q);

    snapshot.forEach(item => {
      documents.push({
        id: item.id,
        ...item.data()
      });
    });
  } catch (error) {
    console.warn(
      "Documents could not be loaded:",
      error
    );
  }

  renderDocuments();
}

function renderDocuments() {
  const tbody =
    $("documentsTableBody");

  if (!tbody) return;

  const search =
    $("documentSearch")?.value
      ?.trim()
      .toLowerCase() || "";

  const filter =
    $("documentStatusFilter")?.value ||
    "all";

  const filtered =
    documents.filter(item => {
      const status =
        normalizeStatus(item.status);

      if (
        filter !== "all" &&
        status !== filter
      ) {
        return false;
      }

      if (!search) return true;

      const text = [
        item.studentName,
        item.fullName,
        item.matricNumber,
        item.documentName,
        item.name
      ]
        .join(" ")
        .toLowerCase();

      return text.includes(search);
    });

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="table-empty">
          No documents found.
        </td>
      </tr>
    `;

    return;
  }

  tbody.innerHTML =
    filtered.map(item => `
      <tr>

        <td>
          <strong>
            ${escapeHTML(
              item.studentName ||
              item.fullName ||
              "Unknown"
            )}
          </strong>
        </td>

        <td>
          ${escapeHTML(
            item.documentName ||
            item.name ||
            "Document"
          )}
        </td>

        <td>
          ${escapeHTML(
            formatDate(
              item.submittedAt ||
              item.createdAt
            )
          )}
        </td>

        <td>
          ${statusBadge(
            item.status || "Pending"
          )}
        </td>

        <td>
          ${escapeHTML(
            item.reviewedByName ||
            "Not reviewed"
          )}
        </td>

        <td>
          <button
            type="button"
            class="small-action"
            data-document-id="${escapeHTML(
              item.id
            )}"
          >
            Review
          </button>
        </td>

      </tr>
    `).join("");

  tbody.querySelectorAll(
    "[data-document-id]"
  ).forEach(button => {
    button.addEventListener(
      "click",
      () => {
        const item =
          documents.find(
            document =>
              document.id ===
              button.dataset.documentId
          );

        if (item) {
          openDocumentModal(item);
        }
      }
    );
  });
}

$("documentSearch")?.addEventListener(
  "input",
  renderDocuments
);

$("documentStatusFilter")
  ?.addEventListener(
    "change",
    renderDocuments
  );

$("refreshDocumentsButton")
  ?.addEventListener(
    "click",
    async () => {
      await loadDocuments();

      showMessage(
        "Documents refreshed."
      );
    }
  );

function openDocumentModal(item) {
  openModal(`
    <h2 class="modal-title">
      Document Review
    </h2>

    <p class="modal-description">
      Review the document submission and update its status.
    </p>

    <div class="detail-grid">

      <div class="detail-item">
        <span>Student</span>
        <strong>
          ${escapeHTML(
            item.studentName ||
            item.fullName ||
            "Unknown"
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>Matric Number</span>
        <strong>
          ${escapeHTML(
            item.matricNumber ||
            item.matricNo ||
            "—"
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>Document</span>
        <strong>
          ${escapeHTML(
            item.documentName ||
            item.name ||
            "Document"
          )}
        </strong>
      </div>

      <div class="detail-item">
        <span>Current Status</span>
        <strong>
          ${statusBadge(
            item.status || "Pending"
          )}
        </strong>
      </div>

    </div>

    ${
      item.fileUrl
        ? `
          <div class="modal-actions">
            <a
              href="${escapeHTML(
                item.fileUrl
              )}"
              target="_blank"
              rel="noopener noreferrer"
              class="secondary-button"
              style="text-decoration:none;"
            >
              View Document
            </a>
          </div>
        `
        : ""
    }

    <div class="form-group" style="margin-top:18px;">
      <label for="documentDecision">
        Decision
      </label>

      <select id="documentDecision">
        <option value="pending">Pending</option>
        <option value="approved">Approved</option>
        <option value="issue">Issue</option>
      </select>
    </div>

    <div class="form-group">
      <label for="documentNote">
        Review Note
      </label>

      <textarea
        id="documentNote"
        placeholder="Optional review note..."
      ></textarea>
    </div>

    <div class="modal-actions">

      <button
        type="button"
        class="secondary-button"
        id="cancelDocumentReview"
      >
        Cancel
      </button>

      <button
        type="button"
        class="primary-button"
        id="saveDocumentReview"
      >
        Save Review
      </button>

    </div>
  `);

  $("documentDecision").value =
    normalizeStatus(
      item.status || "pending"
    );

  $("cancelDocumentReview")
    ?.addEventListener(
      "click",
      closeModal
    );

  $("saveDocumentReview")
    ?.addEventListener(
      "click",
      async () => {
        await updateDocumentReview(
          item,
          $("documentDecision")?.value,
          $("documentNote")?.value.trim()
        );
      }
    );
}

async function updateDocumentReview(
  item,
  status,
  note
) {
  try {
    await updateDoc(
      doc(
        db,
        "documents",
        item.id
      ),
      {
        status,
        reviewedBy:
          currentUser.uid,
        reviewedByName:
          currentOfficer.fullName || "",
        reviewNote:
          note || "",
        reviewedAt:
          serverTimestamp(),
        updatedAt:
          serverTimestamp()
      }
    );

    item.status = status;
    item.reviewedByName =
      currentOfficer.fullName || "";

    closeModal();
    renderDocuments();

    showMessage(
      "Document review saved successfully."
    );

    await writeActivity(
      "Document reviewed",
      `${item.documentName || item.name || "Document"} — ${status}`,
      "document"
    );

  } catch (error) {
    console.error(
      "Document update failed:",
      error
    );

    showMessage(
      "Unable to update the document.",
      "error"
    );
  }
}

async function loadActivities() {
  activities = [];

  try {
    const q =
      query(
        collection(db, "activityLogs"),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        ),
        where(
          "userId",
          "==",
          currentUser.uid
        ),
        orderBy(
          "createdAt",
          "desc"
        ),
        limit(100)
      );

    const snapshot =
      await getDocs(q);

    snapshot.forEach(item => {
      activities.push({
        id: item.id,
        ...item.data()
      });
    });
  } catch (error) {
    console.warn(
      "Activity logs could not be loaded:",
      error
    );
  }

  renderActivities();
  renderRecentActivities();
}

async function writeActivity(
  title,
  description,
  category = "general"
) {
  if (
    !currentUser ||
    !currentInstitution
  ) {
    return;
  }

  try {
    await addDoc(
      collection(
        db,
        "activityLogs"
      ),
      {
        institutionId:
          currentInstitution.id,
        userId:
          currentUser.uid,
        userName:
          currentOfficer?.fullName || "",
        role:
          "officer",
        title,
        description,
        category,
        createdAt:
          serverTimestamp()
      }
    );
  } catch (error) {
    console.warn(
      "Activity log failed:",
      error
    );
  }
}

function renderRecentActivities() {
  const container =
    $("recentActivityList");

  if (!container) return;

  const recent =
    activities.slice(0, 5);

  if (!recent.length) {
    container.innerHTML = `
      <div class="empty-state small">
        <span class="empty-icon">📝</span>
        <p>No recent activities yet.</p>
      </div>
    `;

    return;
  }

  container.innerHTML =
    recent.map(item => `
      <div class="activity-card">

        <div class="activity-icon">
          📝
        </div>

        <div>

          <strong>
            ${escapeHTML(
              item.title ||
              "Activity"
            )}
          </strong>

          <p>
            ${escapeHTML(
              item.description ||
              ""
            )}
          </p>

          <time>
            ${escapeHTML(
              formatDate(
                item.createdAt
              )
            )}
          </time>

        </div>

      </div>
    `).join("");
}

function renderActivities() {
  const container =
    $("activityLogList");

  if (!container) return;

  const search =
    $("activitySearch")?.value
      ?.trim()
      .toLowerCase() || "";

  const filter =
    $("activityFilter")?.value ||
    "all";

  const filtered =
    activities.filter(item => {
      if (
        filter !== "all" &&
        item.category !== filter
      ) {
        return false;
      }

      if (!search) return true;

      const text = [
        item.title,
        item.description,
        item.category
      ]
        .join(" ")
        .toLowerCase();

      return text.includes(search);
    });
    
      if (!filtered.length) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">📝</span>
        <h3>No activity records</h3>
        <p>
          Your administrative activities will appear here.
        </p>
      </div>
    `;

    return;
  }

  container.innerHTML =
    filtered.map(item => `
      <div class="activity-card">

        <div class="activity-icon">
          📝
        </div>

        <div>

          <strong>
            ${escapeHTML(
              item.title ||
              "Activity"
            )}
          </strong>

          <p>
            ${escapeHTML(
              item.description ||
              ""
            )}
          </p>

          <time>
            ${escapeHTML(
              formatDate(
                item.createdAt
              )
            )}
          </time>

        </div>

      </div>
    `).join("");
}

$("activitySearch")?.addEventListener(
  "input",
  renderActivities
);

$("activityFilter")?.addEventListener(
  "change",
  renderActivities
);

$("refreshActivityButton")
  ?.addEventListener(
    "click",
    async () => {
      await loadActivities();

      showMessage(
        "Activity log refreshed."
      );
    }
  );

async function loadNotifications() {
  notifications = [];

  try {
    const q =
      query(
        collection(db, "notifications"),
        where(
          "institutionId",
          "==",
          currentInstitution.id
        ),
        where(
          "userId",
          "==",
          currentUser.uid
        ),
        orderBy(
          "createdAt",
          "desc"
        ),
        limit(50)
      );

    const snapshot =
      await getDocs(q);

    snapshot.forEach(item => {
      notifications.push({
        id: item.id,
        ...item.data()
      });
    });
  } catch (error) {
    console.warn(
      "Notifications could not be loaded:",
      error
    );
  }

  renderNotifications();
}

function renderNotifications() {
  const unread =
    notifications.filter(
      item => item.read !== true
    ).length;

  if ($("notificationNavCount")) {
    $("notificationNavCount").textContent =
      unread;
  }

  if ($("notificationDot")) {
    $("notificationDot")
      .classList.toggle(
        "show",
        unread > 0
      );
  }

  const html =
    notifications.length
      ? notifications.map(item => `
          <div class="notification-card ${
            item.read === true
              ? ""
              : "unread"
          }">

            <div class="notification-icon">
              🔔
            </div>

            <div>

              <strong>
                ${escapeHTML(
                  item.title ||
                  "Notification"
                )}
              </strong>

              <p>
                ${escapeHTML(
                  item.message ||
                  item.description ||
                  ""
                )}
              </p>

              <time>
                ${escapeHTML(
                  formatDate(
                    item.createdAt
                  )
                )}
              </time>

            </div>

          </div>
        `).join("")
      : `
        <div class="empty-state">
          <span class="empty-icon">🔔</span>
          <h3>No notifications</h3>
          <p>
            New notifications will appear here.
          </p>
        </div>
      `;

  if (notificationList) {
    notificationList.innerHTML =
      html;
  }

  if (notificationPageList) {
    notificationPageList.innerHTML =
      html;
  }
}

$("markAllNotificationsButton")
  ?.addEventListener(
    "click",
    async () => {

      const unread =
        notifications.filter(
          item => item.read !== true
        );

      if (!unread.length) {
        showMessage(
          "There are no unread notifications."
        );
        return;
      }

      try {
        await Promise.all(
          unread.map(item =>
            updateDoc(
              doc(
                db,
                "notifications",
                item.id
              ),
              {
                read: true,
                readAt:
                  serverTimestamp()
              }
            )
          )
        );

        unread.forEach(item => {
          item.read = true;
        });

        renderNotifications();

        showMessage(
          "All notifications marked as read."
        );

      } catch (error) {
        console.error(
          "Notification update failed:",
          error
        );

        showMessage(
          "Unable to update notifications.",
          "error"
        );
      }
    }
  );

function openModal(content) {
  if (!modalOverlay || !modalContent) {
    return;
  }

  modalContent.innerHTML =
    content;

  modalOverlay.classList.remove(
    "hidden"
  );

  document.body.style.overflow =
    "hidden";
}

function closeModal() {
  modalOverlay?.classList.add(
    "hidden"
  );

  if (modalContent) {
    modalContent.innerHTML = "";
  }

  document.body.style.overflow =
    "";
}

modalClose?.addEventListener(
  "click",
  closeModal
);

modalOverlay?.addEventListener(
  "click",
  event => {
    if (
      event.target ===
      modalOverlay
    ) {
      closeModal();
    }
  }
);

document.addEventListener(
  "keydown",
  event => {
    if (
      event.key === "Escape" &&
      modalOverlay &&
      !modalOverlay.classList.contains(
        "hidden"
      )
    ) {
      closeModal();
    }
  }
);

$("editProfileButton")
  ?.addEventListener(
    "click",
    () => {
      openProfileEditModal();
    }
  );

function openProfileEditModal() {
  const currentName =
    currentOfficer?.fullName || "";

  openModal(`
    <h2 class="modal-title">
      Edit Profile
    </h2>

    <p class="modal-description">
      Update your officer profile information.
    </p>

    <div class="form-group">
      <label for="profileNameInput">
        Full Name
      </label>

      <input
        id="profileNameInput"
        type="text"
        value="${escapeHTML(
          currentName
        )}"
      >
    </div>

    <div class="form-group">
      <label>
        Email
      </label>

      <input
        type="email"
        value="${escapeHTML(
          currentOfficer?.email ||
          currentUser?.email ||
          ""
        )}"
        disabled
      >
    </div>

    <div class="modal-actions">

      <button
        type="button"
        class="secondary-button"
        id="cancelProfileEdit"
      >
        Cancel
      </button>

      <button
        type="button"
        class="primary-button"
        id="saveProfileEdit"
      >
        Save Changes
      </button>

    </div>
  `);

  $("cancelProfileEdit")
    ?.addEventListener(
      "click",
      closeModal
    );

  $("saveProfileEdit")
    ?.addEventListener(
      "click",
      saveProfileEdit
    );
}

async function saveProfileEdit() {
  const name =
    $("profileNameInput")
      ?.value
      ?.trim();

  if (!name || name.length < 3) {
    showMessage(
      "Please enter a valid full name.",
      "warning"
    );
    return;
  }

  try {
    await updateDoc(
      doc(
        db,
        "users",
        currentUser.uid
      ),
      {
        fullName: name,
        updatedAt:
          serverTimestamp()
      }
    );

    currentOfficer.fullName =
      name;

    setOfficerInterface();
    closeModal();

    showMessage(
      "Profile updated successfully."
    );

    await writeActivity(
      "Profile updated",
      "Officer profile information was updated.",
      "settings"
    );

  } catch (error) {
    console.error(
      "Profile update failed:",
      error
    );

    showMessage(
      "Unable to update your profile.",
      "error"
    );
  }
}

$("changePasswordButton")
  ?.addEventListener(
    "click",
    openChangePasswordModal
  );

async function openChangePasswordModal() {
  openModal(`
    <h2 class="modal-title">
      Change Password
    </h2>

    <p class="modal-description">
      Enter your current password and choose a new password.
    </p>

    <div class="form-group">
      <label for="currentPasswordInput">
        Current Password
      </label>

      <input
        id="currentPasswordInput"
        type="password"
      >
    </div>

    <div class="form-group">
      <label for="newPasswordInput">
        New Password
      </label>

      <input
        id="newPasswordInput"
        type="password"
      >
    </div>

    <div class="form-group">
      <label for="confirmNewPasswordInput">
        Confirm New Password
      </label>

      <input
        id="confirmNewPasswordInput"
        type="password"
      >
    </div>

    <div class="modal-actions">

      <button
        type="button"
        class="secondary-button"
        id="cancelPasswordChange"
      >
        Cancel
      </button>

      <button
        type="button"
        class="primary-button"
        id="savePasswordChange"
      >
        Change Password
      </button>

    </div>
  `);

  $("cancelPasswordChange")
    ?.addEventListener(
      "click",
      closeModal
    );

  $("savePasswordChange")
    ?.addEventListener(
      "click",
      changePassword
    );
}

async function changePassword() {
  const currentPassword =
    $("currentPasswordInput")
      ?.value;

  const newPassword =
    $("newPasswordInput")
      ?.value;

  const confirmPassword =
    $("confirmNewPasswordInput")
      ?.value;

  if (!currentPassword) {
    showMessage(
      "Enter your current password.",
      "warning"
    );
    return;
  }

  if (!newPassword || newPassword.length < 8) {
    showMessage(
      "New password must contain at least 8 characters.",
      "warning"
    );
    return;
  }

  if (
    newPassword !==
    confirmPassword
  ) {
    showMessage(
      "New passwords do not match.",
      "warning"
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

    closeModal();

    showMessage(
      "Password changed successfully."
    );

    await writeActivity(
      "Password changed",
      "Officer account password was changed.",
      "settings"
    );

  } catch (error) {
    console.error(
      "Password change failed:",
      error
    );

    let message =
      "Unable to change your password.";

    if (
      error.code ===
      "auth/invalid-credential"
    ) {
      message =
        "The current password is incorrect.";
    }

    if (
      error.code ===
      "auth/wrong-password"
    ) {
      message =
        "The current password is incorrect.";
    }

    if (
      error.code ===
      "auth/weak-password"
    ) {
      message =
        "The new password is too weak.";
    }

    showMessage(
      message,
      "error"
    );
  }
}

async function logout() {
  try {
    await signOut(auth);

    window.location.href =
      "login.html";

  } catch (error) {
    console.error(
      "Logout failed:",
      error
    );

    showMessage(
      "Unable to logout. Please try again.",
      "error"
    );
  }
}

logoutButton?.addEventListener(
  "click",
  logout
);

$("currentYear").textContent =
  new Date().getFullYear();

async function loadDashboardData() {
  await Promise.allSettled([
    loadStudents(),
    loadClearance(),
    loadDocuments(),
    loadActivities(),
    loadNotifications()
  ]);

  updateClearanceStatistics();
  renderStudents();
  renderClearance();
  renderDocuments();
  renderActivities();
  renderRecentActivities();
  renderNotifications();
}

onAuthStateChanged(
  auth,
  async user => {

    if (!user) {
      window.location.href =
        "login.html";
      return;
    }

    currentUser = user;

    showLoading();

    try {

      await loadOfficerData(
        user
      );

      await loadInstitutionData();

      setOfficerInterface();

      await loadDashboardData();

      hideLoading();

    } catch (error) {

      console.error(
        "Officer dashboard initialization failed:",
        error
      );

      hideLoading();

      showMessage(
        error.message ||
        "Unable to load the officer dashboard.",
        "error"
      );

      setTimeout(
        () => {
          if (
            error.message?.includes(
              "officer access"
            )
          ) {
            window.location.href =
              "login.html";
          }
        },
        2500
      );
    }
  }
);