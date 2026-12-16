/*
 * =========================================================
 * ACCOUNT CREATION
 * ONLINE CLEARANCE MANAGEMENT SYSTEM
 * =========================================================
 *
 * This page is opened after successful student verification.
 *
 * IMPORTANT:
 * - We do NOT read students/{studentId} here.
 * - Student master records remain protected.
 * - We use studentVerifications/{verificationId}.
 * - Full Name and Matric Number remain uneditable.
 *
 * =========================================================
 */


/*
 * =========================================================
 * FIREBASE AUTH IMPORTS
 * =========================================================
 */

import {
  createUserWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";


/*
 * =========================================================
 * FIRESTORE IMPORTS
 * =========================================================
 */

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";


/*
 * =========================================================
 * FIREBASE CONFIG
 * =========================================================
 */

import {
  auth,
  db
} from "./firebase-config.js";


/*
 * =========================================================
 * COLLECTIONS
 * =========================================================
 */

const VERIFIED_SESSION_KEY =
  "verifiedStudent";

const INSTITUTIONS_COLLECTION =
  "institutions";

const STUDENTS_COLLECTION =
  "students";

const STUDENT_VERIFICATION_COLLECTION =
  "studentVerifications";

const USERS_COLLECTION =
  "users";


/*
 * =========================================================
 * STATE
 * =========================================================
 */

let verifiedStudent = null;

let institutionData = null;

let verificationData = null;


/*
 * =========================================================
 * DOM ELEMENTS
 * =========================================================
 *
 * IMPORTANT:
 * These IDs now exactly match the HTML you provided.
 * =========================================================
 */


/*
 * Verified student information
 */

const studentFullName =
  document.getElementById("studentFullName");

const studentMatricNumber =
  document.getElementById("studentMatricNumber");


/*
 * Institution
 */

const institutionLogo =
  document.getElementById("institutionLogo");

const institutionName =
  document.getElementById("institutionName");

const institutionShortName =
  document.getElementById("institutionShortName");


/*
 * Account form
 */

const accountForm =
  document.getElementById("accountCreationForm");

const emailInput =
  document.getElementById("email");

const passwordInput =
  document.getElementById("password");

const confirmPasswordInput =
  document.getElementById("confirmPassword");

const termsCheckbox =
  document.getElementById("agreeTerms");

const createAccountButton =
  document.getElementById("createAccountButton");


/*
 * Password buttons
 */

const passwordToggle =
  document.getElementById("togglePassword");

const confirmPasswordToggle =
  document.getElementById("toggleConfirmPassword");


/*
 * Message
 */

const messageContainer =
  document.getElementById("accountMessage");


/*
 * Terms
 */

const termsModal =
  document.querySelector(".terms-modal-box");

const termsLink =
  document.getElementById("termsLink");

const closeTermsButton =
  document.getElementById("closeTerms");

const acceptTermsButton =
  document.getElementById("acceptTerms");


/*
 * Footer year
 */

const currentYear =
  document.getElementById("currentYear");


/*
 * =========================================================
 * BASIC UTILITY
 * =========================================================
 */

function cleanValue(value) {

  if (
    value === null ||
    value === undefined
  ) {
    return "";
  }

  return String(value).trim();
}


/*
 * =========================================================
 * MESSAGE
 * =========================================================
 */

function showMessage(
  message,
  type = "error"
) {

  if (!messageContainer) {
    console.error(message);
    return;
  }


  messageContainer.textContent =
    message;

  messageContainer.className =
    `account-message ${type}`;

  messageContainer.style.display =
    "block";
}


function showSuccess(message) {

  showMessage(
    message,
    "success"
  );
}


function hideMessage() {

  if (!messageContainer) {
    return;
  }


  messageContainer.textContent =
    "";

  messageContainer.className =
    "account-message";

  messageContainer.style.display =
    "none";
}


/*
 * =========================================================
 * FIREBASE ERROR MESSAGE
 * =========================================================
 */

function getFirebaseErrorMessage(error) {

  console.error(
    "Firebase Error:",
    error
  );


  switch (error?.code) {

    case "auth/email-already-in-use":

      return (
        "This email address already has an account. " +
        "Please use another email address or login."
      );


    case "auth/invalid-email":

      return (
        "Please enter a valid email address."
      );


    case "auth/weak-password":

      return (
        "Password is too weak. " +
        "Please create a stronger password."
      );


    case "auth/network-request-failed":

      return (
        "Network connection failed. " +
        "Please check your internet connection and try again."
      );


    case "auth/too-many-requests":

      return (
        "Too many attempts. " +
        "Please wait and try again."
      );


    case "permission-denied":

      return (
        "Database access was denied. " +
        "Please contact the institution administrator."
      );


    default:

      return (
        error?.message ||
        "Something went wrong. Please try again."
      );
  }
}


/*
 * =========================================================
 * LOAD VERIFIED STUDENT SESSION
 * =========================================================
 */

function loadVerifiedStudent() {

  try {

    const storedData =
      sessionStorage.getItem(
        VERIFIED_SESSION_KEY
      );


    /*
     * No verification session.
     */

    if (!storedData) {

      showMessage(
        "Your verification session has expired. Please verify your student information again.",
        "error"
      );

      disableAccountForm();

      return false;
    }


    const data =
      JSON.parse(storedData);


    /*
     * Validate basic information.
     */

    if (
      !data ||
      !data.institutionId ||
      !data.jambNumber ||
      !(
        data.studentName ||
        data.fullName
      )
    ) {

      showMessage(
        "Invalid verification information. Please verify your student information again.",
        "error"
      );

      disableAccountForm();

      return false;
    }


    /*
     * Verification expires after 15 minutes.
     */

    if (data.verifiedAt) {

      const verifiedAt =
        new Date(
          data.verifiedAt
        ).getTime();

      const now =
        Date.now();

      const sessionDuration =
        15 * 60 * 1000;


      if (
        Number.isFinite(verifiedAt) &&
        now - verifiedAt >
          sessionDuration
      ) {

        sessionStorage.removeItem(
          VERIFIED_SESSION_KEY
        );


        showMessage(
          "Your verification session has expired. Please verify again.",
          "error"
        );


        disableAccountForm();

        return false;
      }
    }


    /*
     * Store the session.
     */

    verifiedStudent =
      data;


    /*
     * Display verified information.
     */

    displayVerifiedStudent();


    return true;

  } catch (error) {

    console.error(
      "Failed to load verification session:",
      error
    );


    showMessage(
      "The verification information could not be loaded. Please verify again.",
      "error"
    );


    disableAccountForm();

    return false;
  }
}


/*
 * =========================================================
 * DISPLAY VERIFIED STUDENT
 * =========================================================
 *
 * Full Name and Matric Number are displayed in DIV elements.
 *
 * They are NOT input fields.
 *
 * Therefore the student cannot edit them.
 * =========================================================
 */

function displayVerifiedStudent() {

  if (!verifiedStudent) {
    return;
  }


  const fullName =
    cleanValue(
      verifiedStudent.fullName ||
      verifiedStudent.studentName ||
      verifiedStudent.name
    );


  const matricNumber =
    cleanValue(
      verifiedStudent.matricNumber ||
      verifiedStudent.registrationNumber ||
      verifiedStudent.regNumber
    );


  if (studentFullName) {

    studentFullName.textContent =
      fullName ||
      "Not available";
  }


  if (studentMatricNumber) {

    studentMatricNumber.textContent =
      matricNumber ||
      "Not available";
  }
}


/*
 * =========================================================
 * LOAD INSTITUTION
 * =========================================================
 */

async function loadInstitutionData() {

  if (
    !verifiedStudent?.institutionId
  ) {

    return false;
  }


  try {

    const institutionRef =
      doc(
        db,
        INSTITUTIONS_COLLECTION,
        verifiedStudent.institutionId
      );


    const snapshot =
      await getDoc(
        institutionRef
      );


    if (!snapshot.exists()) {

      showMessage(
        "Institution information could not be found.",
        "error"
      );

      disableAccountForm();

      return false;
    }


    institutionData = {
      id: snapshot.id,
      ...snapshot.data()
    };


    displayInstitutionData();


    return true;

  } catch (error) {

    console.error(
      "Failed to load institution:",
      error
    );


    showMessage(
      getFirebaseErrorMessage(error),
      "error"
    );


    disableAccountForm();

    return false;
  }
}


/*
 * =========================================================
 * DISPLAY INSTITUTION
 * =========================================================
 */

function displayInstitutionData() {

  if (!institutionData) {
    return;
  }


  if (institutionName) {

    institutionName.textContent =
      institutionData.name ||
      "Institution";
  }


  if (institutionShortName) {

    institutionShortName.textContent =
      institutionData.shortName ||
      "Student Account Creation";
  }


  if (
    institutionLogo &&
    institutionData.logoUrl
  ) {

    institutionLogo.src =
      institutionData.logoUrl;

    institutionLogo.alt =
      institutionData.name ||
      "Institution Logo";

    institutionLogo.style.display =
      "block";
  }


  /*
   * Institution primary color.
   */

  if (
    institutionData.primaryColor
  ) {

    document.documentElement.style.setProperty(
      "--institution-primary",
      institutionData.primaryColor
    );
  }


  /*
   * Institution secondary color.
   */

  if (
    institutionData.secondaryColor
  ) {

    document.documentElement.style.setProperty(
      "--institution-secondary",
      institutionData.secondaryColor
    );
  }
}


/*
 * =========================================================
 * LOAD VERIFICATION RECORD
 * =========================================================
 *
 * IMPORTANT:
 *
 * We do NOT read:
 *
 * students/{studentId}
 *
 * because the student master collection is protected.
 *
 * We only read:
 *
 * studentVerifications/{verificationId}
 * =========================================================
 */

async function loadVerificationRecord() {

  if (!verifiedStudent) {

    return false;
  }


  /*
   * The verification page stores the document ID here.
   */

  const verificationId =
    cleanValue(
      verifiedStudent.verificationId ||
      verifiedStudent.verificationToken
    );


  if (!verificationId) {

    console.error(
      "Verification ID is missing."
    );


    showMessage(
      "Your verification information is incomplete. Please verify again.",
      "error"
    );


    disableAccountForm();

    return false;
  }


  try {

    const verificationRef =
      doc(
        db,
        STUDENT_VERIFICATION_COLLECTION,
        verificationId
      );


    const snapshot =
      await getDoc(
        verificationRef
      );


    if (!snapshot.exists()) {

      showMessage(
        "Your student verification record could not be found. Please verify again.",
        "error"
      );


      disableAccountForm();

      return false;
    }


    verificationData = {
      id: snapshot.id,
      ...snapshot.data()
    };


    /*
     * Confirm institution.
     */

    if (
      verificationData.institutionId !==
      verifiedStudent.institutionId
    ) {

      showMessage(
        "The verification information does not match the institution.",
        "error"
      );


      disableAccountForm();

      return false;
    }


    /*
     * If account already exists.
     */

    if (
      verificationData.accountCreated === true ||
      verificationData.accountStatus === "active"
    ) {

      verifiedStudent.hasAccount =
        true;


      disableAccountForm();


      showMessage(
        "This student already has an account. Please use the login page.",
        "error"
      );


      return false;
    }


    /*
     * Use verification record as the latest source
     * for student identity.
     */

    verifiedStudent.fullName =
      verificationData.fullName ||
      verifiedStudent.fullName ||
      verifiedStudent.studentName;


    verifiedStudent.studentName =
      verificationData.fullName ||
      verifiedStudent.studentName;


    verifiedStudent.matricNumber =
      verificationData.matricNumber ||
      verifiedStudent.matricNumber;


    verifiedStudent.studentId =
      verificationData.studentId ||
      verifiedStudent.studentId;


    verifiedStudent.jambNumber =
      verificationData.jambNumber ||
      verifiedStudent.jambNumber;


    /*
     * Make absolutely sure verificationId is the
     * Firestore document ID.
     */

    verifiedStudent.verificationId =
      snapshot.id;


    /*
     * Refresh displayed information.
     */

    displayVerifiedStudent();


    return true;

  } catch (error) {

    console.error(
      "Failed to load verification record:",
      error
    );


    showMessage(
      getFirebaseErrorMessage(error),
      "error"
    );


    disableAccountForm();

    return false;
  }
}


/*
 * =========================================================
 * FORM ENABLE / DISABLE
 * =========================================================
 */

function disableAccountForm() {

  if (!accountForm) {
    return;
  }


  const fields =
    accountForm.querySelectorAll(
      "input, button, select, textarea"
    );


  fields.forEach(field => {

    field.disabled = true;

  });
}


function enableAccountForm() {

  if (!accountForm) {
    return;
  }


  const fields =
    accountForm.querySelectorAll(
      "input, button, select, textarea"
    );


  fields.forEach(field => {

    field.disabled = false;

  });
}


/*
 * =========================================================
 * EMAIL VALIDATION
 * =========================================================
 */

function isValidEmail(email) {

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    .test(email);
}


/*
 * =========================================================
 * PASSWORD VALIDATION
 * =========================================================
 */

function validatePassword(password) {

  /*
   * HTML requires minimum 8 characters.
   */

  if (!password) {

    return "Password is required.";
  }


  if (password.length < 8) {

    return (
      "Password must contain at least 8 characters."
    );
  }


  return null;
}


/*
 * =========================================================
 * PASSWORD VISIBILITY
 * =========================================================
 */

function setupPasswordToggle(
  button,
  input
) {

  if (!button || !input) {
    return;
  }


  button.addEventListener(
    "click",
    () => {

      const showingPassword =
        input.type === "text";


      if (showingPassword) {

        input.type =
          "password";

        button.textContent =
          "Show";

      } else {

        input.type =
          "text";

        button.textContent =
          "Hide";
      }
    }
  );
}


/*
 * =========================================================
 * TERMS MODAL
 * =========================================================
 */

function openTermsModal() {

  if (!termsModal) {
    return;
  }


  termsModal.style.display =
    "block";
}


function closeTermsModal() {

  if (!termsModal) {
    return;
  }


  termsModal.style.display =
    "none";
}


function acceptTerms() {

  if (termsCheckbox) {

    termsCheckbox.checked =
      true;
  }


  closeTermsModal();
}


/*
 * =========================================================
 * ACCOUNT CREATION
 * =========================================================
 */

async function handleAccountCreation(event) {

  /*
   * THIS IS VERY IMPORTANT.
   *
   * It prevents the browser from refreshing the page.
   */

  event.preventDefault();

  event.stopPropagation();


  hideMessage();


  /*
   * Make sure verification data exists.
   */

  if (
    !verifiedStudent ||
    !verificationData
  ) {

    showMessage(
      "Your student verification information is not available. Please verify again.",
      "error"
    );

    return;
  }


  /*
   * Read email.
   */

  const email =
    cleanValue(
      emailInput?.value
    );


  /*
   * Read password.
   */

  const password =
    passwordInput?.value ||
    "";


  /*
   * Read confirmation.
   */

  const confirmPassword =
    confirmPasswordInput?.value ||
    "";


  /*
   * Validate email.
   */

  if (!email) {

    showMessage(
      "Please enter your email address.",
      "error"
    );


    emailInput?.focus();

    return;
  }


  if (!isValidEmail(email)) {

    showMessage(
      "Please enter a valid email address.",
      "error"
    );


    emailInput?.focus();

    return;
  }


  /*
   * Validate password.
   */

  const passwordError =
    validatePassword(
      password
    );


  if (passwordError) {

    showMessage(
      passwordError,
      "error"
    );


    passwordInput?.focus();

    return;
  }


  /*
   * Confirm password.
   */

  if (
    password !==
    confirmPassword
  ) {

    showMessage(
      "Passwords do not match.",
      "error"
    );


    confirmPasswordInput?.focus();

    return;
  }


  /*
   * Terms.
   */

  if (
    termsCheckbox &&
    !termsCheckbox.checked
  ) {

    showMessage(
      "Please accept the Terms and Conditions before creating your account.",
      "error"
    );

    return;
  }


  /*
   * Verification ID.
   */

  const verificationId =
    cleanValue(
      verifiedStudent.verificationId
    );


  /*
   * Student ID.
   */

  const studentId =
    cleanValue(
      verificationData.studentId ||
      verifiedStudent.studentId
    );


  /*
   * Institution.
   */

  const institutionId =
    cleanValue(
      verifiedStudent.institutionId
    );


  /*
   * Student identity.
   */

  const fullName =
    cleanValue(
      verificationData.fullName ||
      verifiedStudent.fullName ||
      verifiedStudent.studentName
    );


  const matricNumber =
    cleanValue(
      verificationData.matricNumber ||
      verifiedStudent.matricNumber
    );


  const jambNumber =
    cleanValue(
      verificationData.jambNumber ||
      verifiedStudent.jambNumber
    );


  /*
   * Make sure all required information exists.
   */

  if (
    !verificationId ||
    !studentId ||
    !institutionId ||
    !fullName ||
    !matricNumber ||
    !jambNumber
  ) {

    console.error({
      verificationId,
      studentId,
      institutionId,
      fullName,
      matricNumber,
      jambNumber
    });


    showMessage(
      "Your verified student information is incomplete. Please verify again.",
      "error"
    );


    return;
  }


  /*
   * Prevent duplicate account creation.
   */

  if (
    verificationData.accountCreated === true ||
    verificationData.accountStatus === "active"
  ) {

    showMessage(
      "This student already has an account. Please use the login page.",
      "error"
    );


    disableAccountForm();

    return;
  }


  /*
   * Disable form while creating account.
   */

  disableAccountForm();


  if (createAccountButton) {

    createAccountButton.disabled =
      true;

    createAccountButton.innerHTML =
      '<span class="loading-spinner"></span> Creating Account...';
  }


  try {

    /*
     * =======================================================
     * STEP 1
     * =======================================================
     *
     * Create Firebase Authentication account.
     */

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );


    const user =
      credential.user;


    /*
     * =======================================================
     * STEP 2
     * =======================================================
     *
     * Set Firebase Authentication display name.
     */

    try {

      await updateProfile(
        user,
        {
          displayName:
            fullName
        }
      );

    } catch (profileError) {

      /*
       * This is not a fatal error.
       */

      console.warn(
        "Could not update Auth display name:",
        profileError
      );
    }


    /*
     * =======================================================
     * STEP 3
     * =======================================================
     *
     * Build student profile.
     */

    const studentProfile = {

      uid:
        user.uid,

      role:
        "student",

      accountStatus:
        "active",

      institutionId:
        institutionId,

      studentVerificationId:
        verificationId,

      originalStudentId:
        studentId,

      fullName:
        fullName,

      matricNumber:
        matricNumber,

      jambNumber:
        jambNumber,

      email:
        email,

      phone:
        verificationData.phone ||
        verifiedStudent.phone ||
        "",

      dateOfBirth:
        verificationData.dateOfBirth ||
        verifiedStudent.dateOfBirth ||
        "",


      /*
       * Academic information.
       */

      facultyId:
        verificationData.facultyId ||
        verifiedStudent.facultyId ||
        "",

      facultyName:
        verificationData.facultyName ||
        verifiedStudent.facultyName ||
        "",

      departmentId:
        verificationData.departmentId ||
        verifiedStudent.departmentId ||
        "",

      departmentName:
        verificationData.departmentName ||
        verifiedStudent.departmentName ||
        "",

      programmeId:
        verificationData.programmeId ||
        verifiedStudent.programmeId ||
        "",

      programmeName:
        verificationData.programmeName ||
        verifiedStudent.programmeName ||
        "",

      level:
        verificationData.level ||
        verifiedStudent.level ||
        "",

      academicSession:
        verificationData.academicSession ||
        verifiedStudent.academicSession ||
        "",

      admissionYear:
        verificationData.admissionYear ||
        verifiedStudent.admissionYear ||
        "",

      graduationYear:
        verificationData.graduationYear ||
        verifiedStudent.graduationYear ||
        "",

      admissionType:
        verificationData.admissionType ||
        verifiedStudent.admissionType ||
        "",


      /*
       * Account information.
       */

      accountCreated:
        true,

      studentVerificationStatus:
        "verified",

      emailVerified:
        user.emailVerified ||
        false,

      termsAccepted:
        true,

      termsAcceptedAt:
        serverTimestamp(),

      createdAt:
        serverTimestamp(),

      updatedAt:
        serverTimestamp()
    };


    /*
     * =======================================================
     * STEP 4
     * =======================================================
     *
     * Create users/{uid}.
     */

    const userRef =
      doc(
        db,
        USERS_COLLECTION,
        user.uid
      );


    await setDoc(
      userRef,
      studentProfile
    );


    /*
     * =======================================================
     * STEP 5
     * =======================================================
     *
     * Update student verification record.
     */

    const verificationRef =
      doc(
        db,
        STUDENT_VERIFICATION_COLLECTION,
        verificationId
      );


    await updateDoc(
      verificationRef,
      {

        accountCreated:
          true,

        accountStatus:
          "active",

        accountUid:
          user.uid,

        accountEmail:
          email,

        updatedAt:
          serverTimestamp()
      }
    );


    /*
     * =======================================================
     * STEP 6
     * =======================================================
     *
     * SUCCESS
     * =======================================================
     */

    showSuccess(
      "Student account created successfully. Redirecting to login..."
    );


    /*
     * Remove temporary verification session.
     */

    sessionStorage.removeItem(
      VERIFIED_SESSION_KEY
    );


    /*
     * Redirect to login.
     */

    setTimeout(
      () => {

        window.location.href =
          "login.html";

      },
      1800
    );

  } catch (error) {

    console.error(
      "Student account creation failed:",
      error
    );


    /*
     * Show the actual Firebase error.
     */

    showMessage(
      getFirebaseErrorMessage(error),
      "error"
    );


    /*
     * Re-enable form.
     */

    enableAccountForm();


    if (createAccountButton) {

      createAccountButton.disabled =
        false;

      createAccountButton.textContent =
        "Create Account";
    }
  }
}


/*
 * =========================================================
 * EVENT LISTENERS
 * =========================================================
 */

function setupEventListeners() {


  /*
   * -------------------------------------------------------
   * ACCOUNT FORM SUBMIT
   * -------------------------------------------------------
   *
   * This is the important fix for the page refresh.
   */

  if (accountForm) {

    accountForm.addEventListener(
      "submit",
      handleAccountCreation
    );

  } else {

    console.error(
      "ERROR: accountCreationForm was not found."
    );
  }


  /*
   * Password toggle.
   */

  setupPasswordToggle(
    passwordToggle,
    passwordInput
  );


  setupPasswordToggle(
    confirmPasswordToggle,
    confirmPasswordInput
  );


  /*
   * Terms link.
   */

  if (termsLink) {

    termsLink.addEventListener(
      "click",
      event => {

        event.preventDefault();

        openTermsModal();

      }
    );
  }


  /*
   * Close terms.
   */

  if (closeTermsButton) {

    closeTermsButton.addEventListener(
      "click",
      closeTermsModal
    );
  }


  /*
   * Accept terms.
   */

  if (acceptTermsButton) {

    acceptTermsButton.addEventListener(
      "click",
      acceptTerms
    );
  }


  /*
   * Confirm password validation.
   */

  if (confirmPasswordInput) {

    confirmPasswordInput.addEventListener(
      "input",
      () => {

        if (
          passwordInput &&
          passwordInput.value &&
          confirmPasswordInput.value &&
          passwordInput.value !==
            confirmPasswordInput.value
        ) {

          confirmPasswordInput.setCustomValidity(
            "Passwords do not match."
          );

        } else {

          confirmPasswordInput.setCustomValidity(
            ""
          );
        }
      }
    );
  }


  /*
   * Footer year.
   */

  if (currentYear) {

    currentYear.textContent =
      new Date().getFullYear();
  }
}


/*
 * =========================================================
 * INITIALIZE PAGE
 * =========================================================
 */

async function initializePage() {

  /*
   * Disable form while loading.
   */

  disableAccountForm();


  /*
   * Load verified student.
   */

  const sessionLoaded =
    loadVerifiedStudent();


  if (!sessionLoaded) {

    return;
  }


  /*
   * Load institution.
   */

  const institutionLoaded =
    await loadInstitutionData();


  if (!institutionLoaded) {

    return;
  }


  /*
   * Load verification record.
   */

  const verificationLoaded =
    await loadVerificationRecord();


  if (!verificationLoaded) {

    return;
  }


  /*
   * Everything is ready.
   */

  enableAccountForm();


  if (createAccountButton) {

    createAccountButton.disabled =
      false;

    createAccountButton.textContent =
      "Create Account";
  }
}


/*
 * =========================================================
 * START
 * =========================================================
 */

setupEventListeners();

initializePage();