// =====================================================
// ONLINE CLEARANCE MANAGEMENT SYSTEM
// STUDENT VERIFICATION
//
// UPDATED VERSION
//
// Features:
// - Multi-institution support
// - Searchable institution selector
// - Alphabetical institution order
// - JAMB + Date of Birth verification
// - No verification attempt limit
// - Does NOT read private students collection
// - Uses studentVerifications as verification source
// - Detects existing account from verification record
// - New student -> account-creation.html
// - Existing student -> login.html
// - Uses sessionStorage for verified student information
// - 15-minute verification session
// =====================================================


import {
  collection,
  getDocs,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

import {
  db
} from "./firebase-config.js";


// =====================================================
// COLLECTIONS
// =====================================================

const INSTITUTIONS_COLLECTION =
  "institutions";

const VERIFICATION_COLLECTION =
  "studentVerifications";


// =====================================================
// ELEMENTS
// =====================================================

const verifyForm =
  document.getElementById("verifyForm");

const institutionPicker =
  document.getElementById("institutionPicker");

const institutionSelector =
  document.getElementById("institutionSelector");

const institutionSearch =
  document.getElementById("institutionSearch");

const institutionList =
  document.getElementById("institutionList");

const selectedInstitutionLogo =
  document.getElementById(
    "selectedInstitutionLogo"
  );

const selectedInstitutionName =
  document.getElementById(
    "selectedInstitutionName"
  );

const jambNumberInput =
  document.getElementById(
    "jambNumber"
  );


// =====================================================
// DATE OF BIRTH
//
// Supports both:
// dateOfBirth
// date0fBirth
//
// The correct ID is:
// dateOfBirth
// =====================================================

const dateOfBirthInput =
  document.getElementById(
    "dateOfBirth"
  ) ||
  document.getElementById(
    "date0fBirth"
  );


const verifyButton =
  document.getElementById(
    "verifyButton"
  );

const errorMessage =
  document.getElementById(
    "errorMessage"
  );

const successCard =
  document.getElementById(
    "successCard"
  );

const verifiedInstitution =
  document.getElementById(
    "verifiedInstitution"
  );

const verifiedStudentName =
  document.getElementById(
    "verifiedStudentName"
  );

const verifiedMatric =
  document.getElementById(
    "verifiedMatric"
  ) ||
  document.getElementById(
    "verifiedStudentMatric"
  );

const accountCreationButton =
  document.getElementById(
    "accountCreationButton"
  );

const verifyAgainButton =
  document.getElementById(
    "verifyAgainButton"
  );

const currentYear =
  document.getElementById(
    "currentYear"
  );


// =====================================================
// IMPORTANT
// "Already have an account? Login"
//
// Wannan yana verification screen kawai.
// Ba zai bayyana a success screen ba.
// =====================================================

const loginLinkSection =
  document.getElementById(
    "loginLinkSection"
  );


// =====================================================
// STATE
// =====================================================

let institutions = [];

let selectedInstitution = null;

let isLoadingInstitutions = false;

let isVerifying = false;


// =====================================================
// CONSTANTS
// =====================================================

const VERIFICATION_SESSION_KEY =
  "verifiedStudent";

const MAX_SESSION_AGE =
  15 * 60 * 1000;


// =====================================================
// CURRENT YEAR
// =====================================================

if (currentYear) {

  currentYear.textContent =
    new Date().getFullYear();

}


// =====================================================
// MESSAGE
// =====================================================

function showError(message) {

  if (!errorMessage) {
    return;
  }

  errorMessage.textContent =
    "⚠️ " + message;

  errorMessage.classList.remove(
    "success"
  );

  errorMessage.classList.add(
    "error"
  );

  errorMessage.style.display =
    "block";

}


function showSuccessMessage(message) {

  if (!errorMessage) {
    return;
  }

  errorMessage.textContent =
    "✓ " + message;

  errorMessage.classList.remove(
    "error"
  );

  errorMessage.classList.add(
    "success"
  );

  errorMessage.style.display =
    "block";

}


function hideError() {

  if (!errorMessage) {
    return;
  }

  errorMessage.textContent =
    "";

  errorMessage.classList.remove(
    "error",
    "success"
  );

  errorMessage.style.display =
    "none";

}


// =====================================================
// NORMALIZE TEXT
// =====================================================

function normalizeText(value) {

  return String(value || "")
    .trim()
    .toLowerCase();

}


// =====================================================
// NORMALIZE JAMB
// =====================================================

function normalizeJamb(value) {

  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");

}


// =====================================================
// NORMALIZE DATE
// =====================================================

function normalizeDate(value) {

  return String(value || "")
    .trim();

}


// =====================================================
// FORMAT INSTITUTION TYPE
// =====================================================

function formatInstitutionType(type) {

  if (!type) {
    return "Institution";
  }

  return String(type)
    .replace(/_/g, " ")
    .replace(
      /\b\w/g,
      letter =>
        letter.toUpperCase()
    );

}


// =====================================================
// GET INSTITUTION LOGO
// =====================================================

function getInstitutionLogo(
  institution
) {

  if (
    institution &&
    institution.logoUrl
  ) {

    return institution.logoUrl;

  }

  return "logo.png";

}


// =====================================================
// LOAD INSTITUTIONS
// =====================================================

async function loadInstitutions() {

  if (isLoadingInstitutions) {
    return;
  }

  isLoadingInstitutions = true;


  if (institutionList) {

    institutionList.innerHTML = `
      <div class="no-institution">
        Loading institutions...
      </div>
    `;

  }


  try {

    const snapshot =
      await getDocs(
        collection(
          db,
          INSTITUTIONS_COLLECTION
        )
      );


    institutions = [];


    snapshot.forEach(
      institutionSnapshot => {

        const data =
          institutionSnapshot.data();


        if (
          data.status &&
          data.status !== "active"
        ) {

          return;

        }


        institutions.push({

          id:
            institutionSnapshot.id,

          institutionId:
            data.institutionId ||
            institutionSnapshot.id,

          name:
            data.name || "",

          shortName:
            data.shortName || "",

          type:
            data.type || "other",

          logoUrl:
            data.logoUrl ||
            "logo.png",

          primaryColor:
            data.primaryColor ||
            "#0F2D6B",

          secondaryColor:
            data.secondaryColor ||
            "#D4AF37",

          status:
            data.status ||
            "active"

        });

      }
    );


    institutions.sort(
      (a, b) =>
        a.name.localeCompare(
          b.name,
          undefined,
          {
            sensitivity: "base"
          }
        )
    );


    renderInstitutions(
      institutions
    );


  } catch (error) {

    console.error(
      "Failed to load institutions:",
      error
    );


    if (institutionList) {

      institutionList.innerHTML = `
        <div class="no-institution">
          Unable to load institutions.
          Please refresh the page and try again.
        </div>
      `;

    }

  } finally {

    isLoadingInstitutions =
      false;

  }

}


// =====================================================
// RENDER INSTITUTIONS
// =====================================================

function renderInstitutions(
  list
) {

  if (!institutionList) {
    return;
  }


  institutionList.innerHTML =
    "";


  if (
    !Array.isArray(list) ||
    list.length === 0
  ) {

    institutionList.innerHTML = `
      <div class="no-institution">
        No institutions found.
      </div>
    `;

    return;

  }


  list.forEach(
    institution => {

      const option =
        document.createElement(
          "div"
        );


      option.className =
        "institution-option";


      option.setAttribute(
        "role",
        "option"
      );


      option.setAttribute(
        "tabindex",
        "0"
      );


      option.dataset.id =
        institution.id;


      const logo =
        document.createElement(
          "img"
        );


      logo.className =
        "institution-option-logo";


      logo.src =
        getInstitutionLogo(
          institution
        );


      logo.alt =
        "";


      logo.onerror =
        () => {

          if (
            !logo.src.endsWith(
              "logo.png"
            )
          ) {

            logo.src =
              "logo.png";

          }

        };


      const details =
        document.createElement(
          "div"
        );


      details.className =
        "institution-option-details";


      const name =
        document.createElement(
          "div"
        );


      name.className =
        "institution-option-name";


      name.textContent =
        institution.name;


      const type =
        document.createElement(
          "div"
        );


      type.className =
        "institution-option-type";


      type.textContent =
        institution.shortName
          ? `${institution.shortName} • ${formatInstitutionType(institution.type)}`
          : formatInstitutionType(
              institution.type
            );


      details.appendChild(
        name
      );

      details.appendChild(
        type
      );


      option.appendChild(
        logo
      );

      option.appendChild(
        details
      );


      option.addEventListener(
        "click",
        () => {

          selectInstitution(
            institution
          );

        }
      );


      option.addEventListener(
        "keydown",
        event => {

          if (
            event.key === "Enter" ||
            event.key === " "
          ) {

            event.preventDefault();

            selectInstitution(
              institution
            );

          }

        }
      );


      institutionList.appendChild(
        option
      );

    }
  );

}


// =====================================================
// SEARCH INSTITUTIONS
// =====================================================

if (institutionSearch) {

  institutionSearch.addEventListener(
    "input",
    () => {

      const search =
        normalizeText(
          institutionSearch.value
        );


      if (!search) {

        renderInstitutions(
          institutions
        );

        return;

      }


      const filtered =
        institutions.filter(
          institution => {

            const name =
              normalizeText(
                institution.name
              );

            const shortName =
              normalizeText(
                institution.shortName
              );


            return (
              name.includes(
                search
              ) ||
              shortName.includes(
                search
              )
            );

          }
        );


      renderInstitutions(
        filtered
      );

    }
  );

}


// =====================================================
// OPEN / CLOSE INSTITUTION PICKER
// =====================================================

if (institutionSelector) {

  institutionSelector.addEventListener(
    "click",
    event => {

      event.stopPropagation();


      if (
        institutionPicker &&
        institutionPicker.classList.contains(
          "open"
        )
      ) {

        closeInstitutionPicker();

      } else {

        openInstitutionPicker();

      }

    }
  );

}


// =====================================================
// OPEN PICKER
// =====================================================

function openInstitutionPicker() {

  if (!institutionPicker) {
    return;
  }


  institutionPicker.classList.add(
    "open"
  );


  if (institutionSelector) {

    institutionSelector.setAttribute(
      "aria-expanded",
      "true"
    );

  }


  setTimeout(
    () => {

      if (institutionSearch) {

        institutionSearch.focus();

      }

    },
    50
  );

}


// =====================================================
// CLOSE PICKER
// =====================================================

function closeInstitutionPicker() {

  if (!institutionPicker) {
    return;
  }


  institutionPicker.classList.remove(
    "open"
  );


  if (institutionSelector) {

    institutionSelector.setAttribute(
      "aria-expanded",
      "false"
    );

  }


  if (institutionSearch) {

    institutionSearch.value =
      "";

    renderInstitutions(
      institutions
    );

  }

}


// =====================================================
// CLICK OUTSIDE
// =====================================================

document.addEventListener(
  "click",
  event => {

    if (
      institutionPicker &&
      !institutionPicker.contains(
        event.target
      )
    ) {

      closeInstitutionPicker();

    }

  }
);


// =====================================================
// SELECT INSTITUTION
// =====================================================

function selectInstitution(
  institution
) {

  selectedInstitution =
    institution;


  if (selectedInstitutionName) {

    selectedInstitutionName.textContent =
      institution.name;

    selectedInstitutionName.className =
      "selected-institution-name";

  }


  if (selectedInstitutionLogo) {

    selectedInstitutionLogo.src =
      getInstitutionLogo(
        institution
      );

    selectedInstitutionLogo.style.display =
      "block";

    selectedInstitutionLogo.alt =
      institution.name;


    selectedInstitutionLogo.onerror =
      () => {

        selectedInstitutionLogo.src =
          "logo.png";

      };

  }


  closeInstitutionPicker();

  hideError();

}


// =====================================================
// JAMB INPUT
// =====================================================

if (jambNumberInput) {

  jambNumberInput.addEventListener(
    "input",
    () => {

      jambNumberInput.value =
        normalizeJamb(
          jambNumberInput.value
        );

    }
  );

}


// =====================================================
// DATE LIMIT
// =====================================================

function setDateLimits() {

  if (!dateOfBirthInput) {
    return;
  }


  const today =
    new Date();


  const year =
    today.getFullYear();


  const month =
    String(
      today.getMonth() + 1
    ).padStart(
      2,
      "0"
    );


  const day =
    String(
      today.getDate()
    ).padStart(
      2,
      "0"
    );


  dateOfBirthInput.max =
    `${year}-${month}-${day}`;


  dateOfBirthInput.min =
    "1900-01-01";

}


setDateLimits();


// =====================================================
// VALIDATE JAMB
// =====================================================

function validateJamb(
  jamb
) {

  if (!jamb) {

    showError(
      "Please enter your JAMB registration number."
    );

    if (jambNumberInput) {

      jambNumberInput.focus();

    }

    return false;

  }


  if (jamb.length < 5) {

    showError(
      "Please enter a valid JAMB registration number."
    );

    if (jambNumberInput) {

      jambNumberInput.focus();

    }

    return false;

  }


  return true;

}


// =====================================================
// VALIDATE DATE OF BIRTH
// =====================================================

function validateDateOfBirth(
  date
) {

  if (!date) {

    showError(
      "Please select your date of birth."
    );

    if (dateOfBirthInput) {

      dateOfBirthInput.focus();

    }

    return false;

  }


  const selectedDate =
    new Date(
      `${date}T00:00:00`
    );


  if (
    Number.isNaN(
      selectedDate.getTime()
    )
  ) {

    showError(
      "Please enter a valid date of birth."
    );

    return false;

  }


  const today =
    new Date();


  today.setHours(
    0,
    0,
    0,
    0
  );


  if (
    selectedDate > today
  ) {

    showError(
      "Date of birth cannot be in the future."
    );

    if (dateOfBirthInput) {

      dateOfBirthInput.focus();

    }

    return false;

  }


  return true;

}


// =====================================================
// CREATE VERIFICATION KEY
// =====================================================

async function createVerificationKey(
  institutionId,
  jambNumber,
  dateOfBirth
) {

  const rawValue =
    `${institutionId}|${jambNumber}|${dateOfBirth}`;


  const encoder =
    new TextEncoder();


  const data =
    encoder.encode(
      rawValue
    );


  const hashBuffer =
    await crypto.subtle.digest(
      "SHA-256",
      data
    );


  const hashArray =
    Array.from(
      new Uint8Array(
        hashBuffer
      )
    );


  return hashArray
    .map(
      byte =>
        byte
          .toString(16)
          .padStart(
            2,
            "0"
          )
    )
    .join("");

}


// =====================================================
// GET STUDENT VERIFICATION RECORD
// =====================================================

async function getStudentVerificationRecord(
  institutionId,
  jambNumber,
  dateOfBirth
) {

  const verificationKey =
    await createVerificationKey(
      institutionId,
      jambNumber,
      dateOfBirth
    );


  const verificationRef =
    doc(
      db,
      VERIFICATION_COLLECTION,
      verificationKey
    );


  const verificationSnapshot =
    await getDoc(
      verificationRef
    );


  if (
    !verificationSnapshot.exists()
  ) {

    return null;

  }


  const data =
    verificationSnapshot.data();


  if (
    data.status &&
    data.status !== "active"
  ) {

    return null;

  }


  if (
    data.institutionId &&
    data.institutionId !==
      institutionId
  ) {

    return null;

  }


  if (
    data.jambNumber
  ) {

    const storedJamb =
      normalizeJamb(
        data.jambNumber
      );


    if (
      storedJamb !==
      jambNumber
    ) {

      return null;

    }

  }


  if (
    data.dateOfBirth
  ) {

    const storedDate =
      normalizeDate(
        data.dateOfBirth
      );


    if (
      storedDate !==
      dateOfBirth
    ) {

      return null;

    }

  }


  return {

    id:
      verificationSnapshot.id,

    ...data

  };

}


// =====================================================
// DETECT EXISTING ACCOUNT
// =====================================================

function checkExistingStudentAccount(
  record
) {

  if (!record) {

    return false;

  }


  // ---------------------------------------------------
  // PRIMARY ACCOUNT FLAG
  // ---------------------------------------------------

  if (
    record.accountCreated === true
  ) {

    return true;

  }


  // ---------------------------------------------------
  // OTHER ACCOUNT FLAGS
  // ---------------------------------------------------

  if (
    record.hasAccount === true ||
    record.accountExists === true
  ) {

    return true;

  }


  // ---------------------------------------------------
  // FIREBASE ACCOUNT UID
  // ---------------------------------------------------

  if (
    record.accountUid ||
    record.userUid
  ) {

    return true;

  }


  // ---------------------------------------------------
  // ACCOUNT STATUS
  // ---------------------------------------------------

  if (
    record.accountStatus === "active" ||
    record.accountStatus === "created"
  ) {

    return true;

  }


  return false;

}


// =====================================================
// SAVE VERIFIED STUDENT SESSION
// =====================================================

function saveVerifiedStudentSession(
  record,
  studentName,
  jamb,
  dateOfBirth,
  hasAccount
) {

  if (!selectedInstitution) {
    return;
  }

  const verifiedStudent = {

    // Firestore institution document ID
    institutionId:
      selectedInstitution.id,

    institutionName:
      selectedInstitution.name,

    institutionShortName:
      selectedInstitution.shortName,

    institutionType:
      selectedInstitution.type,

    institutionLogo:
      getInstitutionLogo(
        selectedInstitution
      ),

    institutionPrimaryColor:
      selectedInstitution.primaryColor,

    institutionSecondaryColor:
      selectedInstitution.secondaryColor,

    // Master student ID
    studentId:
      record.studentId ||
      null,

    // Student full name
    studentName:
      studentName,

    fullName:
      studentName,

    // Student matric number
    matricNumber:
      record.matricNumber ||
      record.registrationNumber ||
      record.regNumber ||
      "",

    registrationNumber:
      record.registrationNumber ||
      record.matricNumber ||
      record.regNumber ||
      "",

    // JAMB number
    jambNumber:
      jamb,

    // Date of birth
    dateOfBirth:
      record.dateOfBirth ||
      dateOfBirth,

    // Account status
    hasAccount:
      hasAccount,

    accountStatus:
      record.accountStatus ||
      null,

    accountUid:
      record.accountUid ||
      record.userUid ||
      null,

    // IMPORTANT:
    // This is the studentVerifications document ID.
    verificationId:
      record.id,

    verificationToken:
      record.id,

    // Used for 15-minute session expiration
    verifiedAt:
      Date.now()
  };

  sessionStorage.setItem(
    VERIFICATION_SESSION_KEY,
    JSON.stringify(
      verifiedStudent
    )
  );
}


// =====================================================
// DISPLAY VERIFIED STUDENT
// =====================================================

function displayVerifiedStudent(
  record
) {

  const studentName =
    record.fullName ||
    record.studentName ||
    record.name ||
    "Verified Student";


  const matricNumber =
    record.matricNumber ||
    record.registrationNumber ||
    record.regNumber ||
    "Not available";


  if (verifiedInstitution) {

    verifiedInstitution.textContent =
      selectedInstitution
        ? selectedInstitution.name
        : "";

  }


  if (verifiedStudentName) {

    verifiedStudentName.textContent =
      studentName;

  }


  if (verifiedMatric) {

    verifiedMatric.textContent =
      matricNumber;

  }


  return {

    studentName,

    matricNumber

  };

}


// =====================================================
// SHOW ACCOUNT ACTION
//
// If student already has account:
//     Button = Go to Login
//
// If student has no account:
//     Button = Go to Account Creation
// =====================================================

function showAccountAction(
  hasAccount
) {

  if (!accountCreationButton) {
    return;
  }


  const successTitle =
    successCard
      ? successCard.querySelector(
          "h3"
        )
      : null;


  const successText =
    successCard
      ? successCard.querySelector(
          "p"
        )
      : null;


  // ===================================================
  // EXISTING ACCOUNT
  // ===================================================

  if (hasAccount) {

    if (successTitle) {

      successTitle.textContent =
        "Verification Successful";

    }


    if (successText) {

      successText.textContent =
        "Your student information has been verified successfully. You already have an account. Please continue to the login page.";

    }


    accountCreationButton.textContent =
      "Go to Login";


    accountCreationButton.dataset.destination =
      "login";


    return;

  }


  // ===================================================
  // NEW ACCOUNT
  // ===================================================

  if (successTitle) {

    successTitle.textContent =
      "Verification Successful";

  }


  if (successText) {

    successText.textContent =
      "Your student information has been verified successfully. You can now create your account.";

  }


  accountCreationButton.textContent =
    "Go to Account Creation";


  accountCreationButton.dataset.destination =
    "account-creation";

}


// =====================================================
// HIDE VERIFICATION FIELDS
//
// IMPORTANT:
// successCard yana cikin verifyForm.
//
// Saboda haka ba za mu ɓoye verifyForm gaba ɗaya ba.
// =====================================================

function hideVerificationFields() {

  if (!verifyForm) {
    return;
  }


  Array.from(
    verifyForm.children
  ).forEach(
    element => {

      if (
        element === successCard
      ) {

        return;

      }


      element.style.display =
        "none";

    }
  );

}


// =====================================================
// SHOW VERIFICATION FIELDS
// =====================================================

function showVerificationFields() {

  if (!verifyForm) {
    return;
  }


  Array.from(
    verifyForm.children
  ).forEach(
    element => {

      if (
        element === successCard
      ) {

        return;

      }


      element.style.display =
        "";

    }
  );

}


// =====================================================
// HIDE LOGIN LINK
//
// "Already have an account? Login"
// zai ɓoye bayan verification success.
// =====================================================

function hideLoginLink() {

  if (!loginLinkSection) {
    return;
  }


  loginLinkSection.style.display =
    "none";

}


// =====================================================
// SHOW LOGIN LINK
//
// Ana dawo da shi idan an danna Verify Again.
// =====================================================

function showLoginLink() {

  if (!loginLinkSection) {
    return;
  }


  loginLinkSection.style.display =
    "";

}


// =====================================================
// DISPLAY SUCCESS RESULT
// =====================================================

function displayVerificationResult(
  record,
  jamb,
  dateOfBirth,
  hasAccount
) {

  const {
    studentName
  } =
    displayVerifiedStudent(
      record
    );


  // ---------------------------------------------
  // Save temporary session
  // ---------------------------------------------

  saveVerifiedStudentSession(
    record,
    studentName,
    jamb,
    dateOfBirth,
    hasAccount
  );


  // ---------------------------------------------
  // Hide verification fields
  // ---------------------------------------------

  hideVerificationFields();


  // ---------------------------------------------
  // IMPORTANT:
  // Hide "Already have an account? Login"
  // ---------------------------------------------

  hideLoginLink();


  hideError();


  // ---------------------------------------------
  // Show success card
  // ---------------------------------------------

  if (successCard) {

    successCard.style.display =
      "block";

  }


  // ---------------------------------------------
  // Change button depending on account status
  // ---------------------------------------------

  showAccountAction(
    hasAccount
  );


  // ---------------------------------------------
  // Scroll
  // ---------------------------------------------

  if (successCard) {

    successCard.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

  }

}


// =====================================================
// VERIFY FORM
// =====================================================

if (verifyForm) {

  verifyForm.addEventListener(
    "submit",
    async event => {

      event.preventDefault();


      if (isVerifying) {
        return;
      }


      hideError();


      // =================================================
      // INSTITUTION
      // =================================================

      if (!selectedInstitution) {

        showError(
          "Please select your institution."
        );

        openInstitutionPicker();

        return;

      }


      // =================================================
      // JAMB
      // =================================================

      const jamb =
        normalizeJamb(
          jambNumberInput
            ? jambNumberInput.value
            : ""
        );


      if (
        !validateJamb(
          jamb
        )
      ) {

        return;

      }


      // =================================================
      // DATE OF BIRTH
      // =================================================

      const dateOfBirth =
        normalizeDate(
          dateOfBirthInput
            ? dateOfBirthInput.value
            : ""
        );


      if (
        !validateDateOfBirth(
          dateOfBirth
        )
      ) {

        return;

      }


      // =================================================
      // START LOADING
      // =================================================

      isVerifying = true;


      if (verifyButton) {

        verifyButton.disabled =
          true;

        verifyButton.innerHTML = `
          <span class="loading-spinner"></span>
          Verifying Student...
        `;

      }


      try {
      
      // =================================================
        // GET VERIFICATION RECORD
        // =================================================

        const record =
  await getStudentVerificationRecord(
    selectedInstitution.id,
    jamb,
    dateOfBirth
  );


        // =================================================
        // STUDENT NOT FOUND
        // =================================================

        if (!record) {

          showError(
            "Student not found. Please check your details or contact your school administrator."
          );

          return;

        }


        // =================================================
        // STUDENT NAME
        // =================================================

        const studentName =
          record.fullName ||
          record.studentName ||
          record.name ||
          "";


        if (!studentName) {

          showError(
            "Student record was found, but the student's name is missing. Please contact your school administrator."
          );

          return;

        }


        // =================================================
        // CHECK ACCOUNT
        // =================================================

        const hasAccount =
          checkExistingStudentAccount(
            record
          );


        // =================================================
        // DISPLAY SUCCESS
        // =================================================

        displayVerificationResult(
          record,
          jamb,
          dateOfBirth,
          hasAccount
        );


      } catch (error) {

        console.error(
          "Student verification failed:",
          error
        );


        let message =
          "Unable to verify your details. Please try again.";


        if (
          error &&
          error.code ===
            "permission-denied"
        ) {

          message =
            "Verification access was denied. Please contact the system administrator.";

        }


        if (
          error &&
          error.code ===
            "unavailable"
        ) {

          message =
            "The verification service is temporarily unavailable. Please check your internet connection and try again.";

        }


        if (
          error &&
          error.code ===
            "failed-precondition"
        ) {

          message =
            "The verification service is not properly configured. Please contact the system administrator.";

        }


        showError(
          message
        );

      } finally {

        isVerifying =
          false;


        if (verifyButton) {

          verifyButton.disabled =
            false;

          verifyButton.innerHTML =
            "🛡️ &nbsp; Verify Student";

        }

      }

    }
  );

}


// =====================================================
// ACCOUNT / LOGIN BUTTON
// =====================================================

if (accountCreationButton) {

  accountCreationButton.addEventListener(
    "click",
    () => {

      const stored =
        sessionStorage.getItem(
          VERIFICATION_SESSION_KEY
        );


      // ---------------------------------------------
      // No session
      // ---------------------------------------------

      if (!stored) {

        showError(
          "Your verification session has expired. Please verify your details again."
        );

        return;

      }


      try {

        const data =
          JSON.parse(
            stored
          );


        // ---------------------------------------------
        // Session age
        // ---------------------------------------------

        const age =
          Date.now() -
          Number(
            data.verifiedAt || 0
          );


        if (
          !data.verifiedAt ||
          age > MAX_SESSION_AGE
        ) {

          sessionStorage.removeItem(
            VERIFICATION_SESSION_KEY
          );


          showError(
            "Your verification session has expired. Please verify your details again."
          );

          return;

        }


        // ---------------------------------------------
        // Existing account
        // ---------------------------------------------

        if (
          data.hasAccount === true
        ) {

          window.location.href =
            "login.html";

          return;

        }


        // ---------------------------------------------
        // New account
        // ---------------------------------------------

        window.location.href =
          "account-creation.html";

      } catch (error) {

        console.error(
          "Invalid verification session:",
          error
        );


        sessionStorage.removeItem(
          VERIFICATION_SESSION_KEY
        );


        showError(
          "Your verification session is invalid. Please verify your details again."
        );

      }

    }
  );

}


// =====================================================
// VERIFY AGAIN
// =====================================================

if (verifyAgainButton) {

  verifyAgainButton.addEventListener(
    "click",
    () => {

      // ---------------------------------------------
      // Clear temporary verification session
      // ---------------------------------------------

      sessionStorage.removeItem(
        VERIFICATION_SESSION_KEY
      );


      // ---------------------------------------------
      // Hide success card
      // ---------------------------------------------

      if (successCard) {

        successCard.style.display =
          "none";

      }


      // ---------------------------------------------
      // Show form fields again
      // ---------------------------------------------

      showVerificationFields();


      // ---------------------------------------------
      // IMPORTANT:
      // Show "Already have an account? Login"
      // again because we are back on verification screen.
      // ---------------------------------------------

      showLoginLink();


      // ---------------------------------------------
      // Reset form
      // ---------------------------------------------

      if (verifyForm) {

        verifyForm.reset();

      }


      // ---------------------------------------------
      // Clear selected institution
      // ---------------------------------------------

      selectedInstitution =
        null;


      if (selectedInstitutionName) {

        selectedInstitutionName.textContent =
          "Select your institution";

        selectedInstitutionName.className =
          "selected-institution-placeholder";

      }


      if (selectedInstitutionLogo) {

        selectedInstitutionLogo.style.display =
          "none";

        selectedInstitutionLogo.removeAttribute(
          "src"
        );

      }


      hideError();


      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });

    }
  );

}


// =====================================================
// CLEAR EXPIRED SESSION
// =====================================================

function checkVerificationSession() {

  const stored =
    sessionStorage.getItem(
      VERIFICATION_SESSION_KEY
    );


  if (!stored) {
    return;
  }


  try {

    const data =
      JSON.parse(
        stored
      );


    const verifiedAt =
      Number(
        data.verifiedAt || 0
      );


    const age =
      Date.now() -
      verifiedAt;


    if (
      !verifiedAt ||
      age > MAX_SESSION_AGE
    ) {

      sessionStorage.removeItem(
        VERIFICATION_SESSION_KEY
      );

    }

  } catch {

    sessionStorage.removeItem(
      VERIFICATION_SESSION_KEY
    );

  }

}


// =====================================================
// INITIALIZE
// =====================================================

checkVerificationSession();

loadInstitutions();


// =====================================================
// DEBUG
// =====================================================

console.log(
  "Student verification system initialized successfully."
);

