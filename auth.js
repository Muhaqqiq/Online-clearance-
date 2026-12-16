// =====================================================
// ONLINE CLEARANCE MANAGEMENT SYSTEM
// AUTHENTICATION
// =====================================================

import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";

import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

import {
  auth,
  db
} from "./firebase-config.js";


// =====================================================
// ELEMENTS
// =====================================================

const loginForm =
  document.getElementById("loginForm");

const loginIdentifier =
  document.getElementById("loginIdentifier");

const loginPassword =
  document.getElementById("loginPassword");

const loginButton =
  document.getElementById("loginButton");

const loginButtonText =
  document.getElementById("loginButtonText");

const togglePassword =
  document.getElementById("togglePassword");

const loginError =
  document.getElementById("loginError");

const loginSuccess =
  document.getElementById("loginSuccess");

const rememberMe =
  document.getElementById("rememberMe");

const forgotPassword =
  document.getElementById("forgotPassword");

const forgotPasswordModal =
  document.getElementById("forgotPasswordModal");

const closeForgotPassword =
  document.getElementById("closeForgotPassword");

const resetEmail =
  document.getElementById("resetEmail");

const sendResetEmail =
  document.getElementById("sendResetEmail");

const resetMessage =
  document.getElementById("resetMessage");

const studentVerificationButton =
  document.getElementById(
    "studentVerificationButton"
  );

const institutionName =
  document.getElementById(
    "institutionName"
  );

const institutionSubtitle =
  document.getElementById(
    "institutionSubtitle"
  );

const institutionLogo =
  document.getElementById(
    "institutionLogo"
  );

const footerInstitutionName =
  document.getElementById(
    "footerInstitutionName"
  );

const currentYear =
  document.getElementById(
    "currentYear"
  );


// =====================================================
// DEFAULT BRANDING
// =====================================================

const DEFAULT_INSTITUTION_NAME =
  "Online Clearance Management System";

const DEFAULT_SUBTITLE =
  "Student Clearance Management Portal";

const DEFAULT_LOGO =
  "logo.png";


// =====================================================
// MESSAGE FUNCTIONS
// =====================================================

function showLoginError(message) {

  loginError.textContent =
    "⚠️ " + message;

  loginError.classList.remove(
    "hidden"
  );

  loginSuccess.classList.add(
    "hidden"
  );

}


function showLoginSuccess(message) {

  loginSuccess.textContent =
    "✓ " + message;

  loginSuccess.classList.remove(
    "hidden"
  );

  loginError.classList.add(
    "hidden"
  );

}


function clearLoginMessages() {

  loginError.classList.add(
    "hidden"
  );

  loginSuccess.classList.add(
    "hidden"
  );

}


// =====================================================
// LOAD SYSTEM BRANDING
// =====================================================

async function loadInstitutionBranding() {

  try {

    const configRef =
      doc(
        db,
        "system",
        "config"
      );


    const configSnapshot =
      await getDoc(
        configRef
      );


    if (!configSnapshot.exists()) {

      institutionName.textContent =
        DEFAULT_INSTITUTION_NAME;

      institutionSubtitle.textContent =
        DEFAULT_SUBTITLE;

      institutionLogo.src =
        DEFAULT_LOGO;

      footerInstitutionName.textContent =
        DEFAULT_INSTITUTION_NAME;

      return;

    }


    const config =
      configSnapshot.data();


    const institutionId =
      config.institutionId;


    if (!institutionId) {

      return;

    }


    const institutionRef =
      doc(
        db,
        "institutions",
        institutionId
      );


    const institutionSnapshot =
      await getDoc(
        institutionRef
      );


    if (!institutionSnapshot.exists()) {

      return;

    }


    const institution =
      institutionSnapshot.data();


    // -------------------------------------------------
    // Institution name
    // -------------------------------------------------

    if (institution.name) {

      institutionName.textContent =
        institution.name;

      footerInstitutionName.textContent =
        institution.name;

      document.title =
        "Login | " +
        institution.name;

    }


    // -------------------------------------------------
    // Subtitle
    // -------------------------------------------------

    if (institution.subtitle) {

      institutionSubtitle.textContent =
        institution.subtitle;

    }


    // -------------------------------------------------
    // Logo
    // -------------------------------------------------

    if (institution.logoUrl) {

      institutionLogo.src =
        institution.logoUrl;

    }


    // -------------------------------------------------
    // Institution colors
    // -------------------------------------------------

    if (institution.primaryColor) {

      document.documentElement.style
        .setProperty(
          "--primary-color",
          institution.primaryColor
        );

    }


    if (institution.secondaryColor) {

      document.documentElement.style
        .setProperty(
          "--secondary-color",
          institution.secondaryColor
        );

    }

  } catch (error) {

    console.error(
      "Unable to load institution branding:",
      error
    );

  }

}


// =====================================================
// PASSWORD VISIBILITY
// =====================================================

if (togglePassword) {

  togglePassword.addEventListener(
    "click",
    () => {

      const isPassword =
        loginPassword.type === "password";


      loginPassword.type =
        isPassword
          ? "text"
          : "password";


      togglePassword.textContent =
        isPassword
          ? "Hide"
          : "Show";


      togglePassword.setAttribute(
        "aria-label",
        isPassword
          ? "Hide password"
          : "Show password"
      );

    }
  );

}


// =====================================================
// LOGIN
// =====================================================

loginForm.addEventListener(
  "submit",
  async (event) => {

    event.preventDefault();

    clearLoginMessages();


    const identifier =
      loginIdentifier.value
        .trim()
        .toLowerCase();


    const password =
      loginPassword.value;


    // -------------------------------------------------
    // Validation
    // -------------------------------------------------

    if (!identifier) {

      showLoginError(
        "Please enter your email or username."
      );

      loginIdentifier.focus();

      return;

    }


    if (!password) {

      showLoginError(
        "Please enter your password."
      );

      loginPassword.focus();

      return;

    }


    // -------------------------------------------------
    // Currently Firebase Authentication uses email.
    // Username login will be connected when the
    // officer/student account system is implemented.
    // -------------------------------------------------

    if (!identifier.includes("@")) {

      showLoginError(
        "Username login will be available when your Officer account is created. Please use your email for now."
      );

      loginIdentifier.focus();

      return;

    }


    // -------------------------------------------------
    // Loading state
    // -------------------------------------------------

    loginButton.disabled =
      true;

    loginButtonText.textContent =
      "Logging in...";


    try {

      // =================================================
      // FIREBASE LOGIN
      // =================================================

      const userCredential =
        await signInWithEmailAndPassword(
          auth,
          identifier,
          password
        );


      const user =
        userCredential.user;


      // =================================================
      // GET USER PROFILE
      // =================================================

      const userRef =
        doc(
          db,
          "users",
          user.uid
        );


      const userSnapshot =
        await getDoc(
          userRef
        );


      if (!userSnapshot.exists()) {

        await signOut(auth);

        throw new Error(
          "USER_PROFILE_NOT_FOUND"
        );

      }


      const userData =
        userSnapshot.data();


      // =================================================
      // ACCOUNT STATUS
      // =================================================

      if (
        userData.accountStatus &&
        userData.accountStatus !== "active"
      ) {

        await signOut(auth);

        throw new Error(
          "ACCOUNT_NOT_ACTIVE"
        );

      }


      // =================================================
      // ROLE
      // =================================================

      const role =
        userData.role;


      showLoginSuccess(
        "Login successful. Redirecting..."
      );


      // =================================================
      // ROLE-BASED REDIRECTION
      // =================================================

      setTimeout(
        () => {

          switch (role) {


            // -------------------------------------------
            // SUPER ADMIN
            // -------------------------------------------

            case "super_admin":

              window.location.href =
                "admin-dashboard.html";

              break;


            // -------------------------------------------
            // OFFICER
            // -------------------------------------------

            case "officer":

              window.location.href =
                "officer-dashboard.html";

              break;


            // -------------------------------------------
            // STUDENT
            // -------------------------------------------

            case "student":

              window.location.href =
                "student-dashboard.html";

              break;


            // -------------------------------------------
            // UNKNOWN ROLE
            // -------------------------------------------

            default:

              signOut(auth);

              showLoginError(
                "Your account role is not recognized. Please contact the system administrator."
              );

              loginButton.disabled =
                false;

              loginButtonText.textContent =
                "Login";

          }

        },
        500
      );


    } catch (error) {

      console.error(
        "Login failed:",
        error
      );


      let message =
        "Unable to login. Please check your credentials.";


      if (
        error.code ===
        "auth/invalid-credential"
      ) {

        message =
          "Incorrect email or password.";

      }


      else if (
        error.code ===
        "auth/user-not-found"
      ) {

        message =
          "No account was found with this email.";

      }


      else if (
        error.code ===
        "auth/wrong-password"
      ) {

        message =
          "Incorrect password.";

      }


      else if (
        error.code ===
        "auth/too-many-requests"
      ) {

        message =
          "Too many unsuccessful login attempts. Please try again later.";

      }


      else if (
        error.code ===
        "auth/network-request-failed"
      ) {

        message =
          "Network error. Please check your internet connection.";

      }


      else if (
        error.message ===
        "USER_PROFILE_NOT_FOUND"
      ) {

        message =
          "Your account exists, but your system profile was not found. Please contact the administrator.";

      }


      else if (
        error.message ===
        "ACCOUNT_NOT_ACTIVE"
      ) {

        message =
          "Your account is currently inactive. Please contact the administrator.";

      }


      showLoginError(
        message
      );


      loginButton.disabled =
        false;

      loginButtonText.textContent =
        "Login";

    }

  }
);


// =====================================================
// FORGOT PASSWORD
// =====================================================

forgotPassword.addEventListener(
  "click",
  () => {

    resetEmail.value =
      loginIdentifier.value.includes("@")
        ? loginIdentifier.value
        : "";

    resetMessage.classList.add(
      "hidden"
    );

    forgotPasswordModal.classList.remove(
      "hidden"
    );

  }
);


// =====================================================
// CLOSE RESET MODAL
// =====================================================

closeForgotPassword.addEventListener(
  "click",
  () => {

    forgotPasswordModal.classList.add(
      "hidden"
    );

  }
);


forgotPasswordModal.addEventListener(
  "click",
  (event) => {

    if (
      event.target ===
      forgotPasswordModal
    ) {

      forgotPasswordModal.classList.add(
        "hidden"
      );

    }

  }
);


// =====================================================
// SEND PASSWORD RESET
// =====================================================

sendResetEmail.addEventListener(
  "click",
  async () => {

    const email =
      resetEmail.value
        .trim()
        .toLowerCase();


    if (!email) {

      resetMessage.textContent =
        "Please enter your email address.";

      resetMessage.className =
        "auth-message error-message";

      return;

    }


    if (
      !email.includes("@")
    ) {

      resetMessage.textContent =
        "Please enter a valid email address.";

      resetMessage.className =
        "auth-message error-message";

      return;

    }


    sendResetEmail.disabled =
      true;

    sendResetEmail.textContent =
      "Sending...";


    try {

      await sendPasswordResetEmail(
        auth,
        email
      );


      resetMessage.textContent =
        "Password reset link sent. Please check your email.";

      resetMessage.className =
        "auth-message success-message";


    } catch (error) {

      console.error(
        "Password reset error:",
        error
      );


      resetMessage.textContent =
        "Unable to send the reset email. Please check the email address.";

      resetMessage.className =
        "auth-message error-message";

    }


    sendResetEmail.disabled =
      false;

    sendResetEmail.textContent =
      "Send Reset Link";

  }
);


// =====================================================
// STUDENT VERIFICATION
// =====================================================

studentVerificationButton.addEventListener(
  "click",
  () => {

    window.location.href =
      "student-verification.html";

  }
);


// =====================================================
// REMEMBER ME
// =====================================================

if (rememberMe) {

  const savedEmail =
    localStorage.getItem(
      "clearanceLoginEmail"
    );


  if (savedEmail) {

    loginIdentifier.value =
      savedEmail;

    rememberMe.checked =
      true;

  }


  rememberMe.addEventListener(
    "change",
    () => {

      if (
        rememberMe.checked &&
        loginIdentifier.value.includes("@")
      ) {

        localStorage.setItem(
          "clearanceLoginEmail",
          loginIdentifier.value
        );

      }

      else {

        localStorage.removeItem(
          "clearanceLoginEmail"
        );

      }

    }
  );

}


// =====================================================
// YEAR
// =====================================================

currentYear.textContent =
  new Date().getFullYear();


// =====================================================
// STARTUP
// =====================================================

loadInstitutionBranding();