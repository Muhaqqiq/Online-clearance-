// =====================================================
// ONLINE CLEARANCE MANAGEMENT SYSTEM
// PUBLIC LOGIN
//
// VERSION:
// Firebase JS SDK 12.18.0
//
// FEATURES:
// - Email login
// - Username login
// - Password visibility
// - Remember me
// - Forgot password
// - Student verification redirect
// - Email verification handling
// - Account status checking
// - Role-based dashboard redirect
//
// FIRESTORE STRUCTURE:
//
// users/{uid}
//
// loginIdentifiers/{username}
//
// IMPORTANT:
// This page is PUBLIC.
// Institution-specific branding/data is NOT required
// before login.
// =====================================================


import {

  signInWithEmailAndPassword,

  sendPasswordResetEmail,

  setPersistence,

  browserLocalPersistence,

  browserSessionPersistence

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
  document.getElementById(
    "loginForm"
  );


const loginIdentifier =
  document.getElementById(
    "loginIdentifier"
  );


const loginPassword =
  document.getElementById(
    "loginPassword"
  );


const loginButton =
  document.getElementById(
    "loginButton"
  );


const loginButtonContent =
  document.getElementById(
    "loginButtonContent"
  );


const passwordToggle =
  document.getElementById(
    "passwordToggle"
  );


const eyeIcon =
  document.getElementById(
    "eyeIcon"
  );


const rememberMe =
  document.getElementById(
    "rememberMe"
  );


const forgotPassword =
  document.getElementById(
    "forgotPassword"
  );


const verifyStudentButton =
  document.getElementById(
    "verifyStudentButton"
  );


const errorMessage =
  document.getElementById(
    "errorMessage"
  );


const successMessage =
  document.getElementById(
    "successMessage"
  );


const currentYear =
  document.getElementById(
    "currentYear"
  );


// =====================================================
// CONSTANTS
// =====================================================

const REMEMBERED_LOGIN_KEY =
  "clearanceRememberedLogin";


// =====================================================
// MESSAGE FUNCTIONS
// =====================================================

function showError(message) {

  if (errorMessage) {

    errorMessage.textContent =
      "⚠️ " + message;

    errorMessage.classList.remove(
      "hidden"
    );

  }


  if (successMessage) {

    successMessage.classList.add(
      "hidden"
    );

  }

}


function showSuccess(message) {

  if (successMessage) {

    successMessage.textContent =
      "✓ " + message;

    successMessage.classList.remove(
      "hidden"
    );

  }


  if (errorMessage) {

    errorMessage.classList.add(
      "hidden"
    );

  }

}


function clearMessages() {

  if (errorMessage) {

    errorMessage.classList.add(
      "hidden"
    );

    errorMessage.textContent =
      "";

  }


  if (successMessage) {

    successMessage.classList.add(
      "hidden"
    );

    successMessage.textContent =
      "";

  }

}


// =====================================================
// NORMALIZE USERNAME
// =====================================================

function normalizeUsername(username) {

  return username
    .trim()
    .toLowerCase();

}


// =====================================================
// VALIDATE EMAIL
// =====================================================

function isValidEmail(email) {

  const pattern =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  return pattern.test(
    email
  );

}


// =====================================================
// GET EMAIL FROM USERNAME
//
// FIRESTORE:
//
// loginIdentifiers/{username}
//
// {
//   email: "...",
//   uid: "...",
//   active: true
// }
// =====================================================

async function getEmailFromUsername(
  username
) {

  const normalizedUsername =
    normalizeUsername(
      username
    );


  if (!normalizedUsername) {

    throw new Error(
      "USERNAME_REQUIRED"
    );

  }


  const identifierRef =
    doc(
      db,
      "loginIdentifiers",
      normalizedUsername
    );


  const identifierSnapshot =
    await getDoc(
      identifierRef
    );


  if (
    !identifierSnapshot.exists()
  ) {

    throw new Error(
      "USER_NOT_FOUND"
    );

  }


  const data =
    identifierSnapshot.data();


  if (
    data.active === false
  ) {

    throw new Error(
      "ACCOUNT_DISABLED"
    );

  }


  if (
    !data.email
  ) {

    throw new Error(
      "LOGIN_IDENTIFIER_INVALID"
    );

  }


  return String(
    data.email
  )
    .trim()
    .toLowerCase();

}


// =====================================================
// RESOLVE LOGIN IDENTIFIER
//
// EMAIL:
// use directly.
//
// USERNAME:
// find email from loginIdentifiers.
// =====================================================

async function resolveLoginIdentifier(
  identifier
) {

  const value =
    identifier
      .trim()
      .toLowerCase();


  if (!value) {

    throw new Error(
      "USERNAME_REQUIRED"
    );

  }


  if (
    isValidEmail(value)
  ) {

    return value;

  }


  return await getEmailFromUsername(
    value
  );

}


// =====================================================
// PASSWORD VISIBILITY
// =====================================================

if (
  passwordToggle &&
  loginPassword
) {

  passwordToggle.addEventListener(
    "click",
    () => {

      const showingPassword =
        loginPassword.type ===
        "text";


      loginPassword.type =
        showingPassword
          ? "password"
          : "text";


      passwordToggle.setAttribute(
        "aria-label",
        showingPassword
          ? "Show password"
          : "Hide password"
      );


      if (eyeIcon) {

        if (showingPassword) {

          eyeIcon.innerHTML = `

            <path
              d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"
            />

            <circle
              cx="12"
              cy="12"
              r="2.5"
            />

          `;

        } else {

          eyeIcon.innerHTML = `

            <path
              d="M3 3l18 18"
            />

            <path
              d="M10.6 10.6a2 2 0 0 0 2.8 2.8"
            />

            <path
              d="M9.9 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.5 17.5 0 0 1-3.2 3.9"
            />

            <path
              d="M6.6 6.6C3.6 8.4 2 12 2 12s3.5 7 10 7a10.7 10.7 0 0 0 4.1-.8"
            />

          `;

        }

      }

    }
  );

}


// =====================================================
// REMEMBERED LOGIN
// =====================================================

function loadRememberedLogin() {

  try {

    const remembered =
      localStorage.getItem(
        REMEMBERED_LOGIN_KEY
      );


    if (
      remembered &&
      loginIdentifier
    ) {

      loginIdentifier.value =
        remembered;


      if (rememberMe) {

        rememberMe.checked =
          true;

      }

    }

  } catch (error) {

    console.warn(
      "Could not load remembered login:",
      error
    );

  }

}


// =====================================================
// SAVE REMEMBERED LOGIN
// =====================================================

function saveRememberedLogin(
  identifier
) {

  if (!rememberMe) {

    return;

  }


  try {

    if (
      rememberMe.checked
    ) {

      localStorage.setItem(
        REMEMBERED_LOGIN_KEY,
        identifier.trim()
      );

    } else {

      localStorage.removeItem(
        REMEMBERED_LOGIN_KEY
      );

    }

  } catch (error) {

    console.warn(
      "Could not save remembered login:",
      error
    );

  }

}


// =====================================================
// FIREBASE AUTH PERSISTENCE
//
// REMEMBER ME = LOCAL
//
// NOT REMEMBER ME = SESSION
// =====================================================

async function configurePersistence() {

  if (!rememberMe) {

    await setPersistence(
      auth,
      browserSessionPersistence
    );

    return;

  }


  if (
    rememberMe.checked
  ) {

    await setPersistence(
      auth,
      browserLocalPersistence
    );

  } else {

    await setPersistence(
      auth,
      browserSessionPersistence
    );

  }

}


// =====================================================
// LOGIN LOADING STATE
// =====================================================

function setLoginLoading(
  loading
) {

  if (!loginButton) {

    return;

  }


  loginButton.disabled =
    loading;


  if (loading) {

    if (loginButtonContent) {

      loginButtonContent.innerHTML = `

        <span class="spinner"></span>

        <span>
          Signing In...
        </span>

      `;

    }

  } else {

    if (loginButtonContent) {

      loginButtonContent.innerHTML = `

        <svg
          class="button-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >

          <rect
            x="3"
            y="11"
            width="18"
            height="10"
            rx="2"
          />

          <path
            d="M7 11V7a5 5 0 0 1 10 0v4"
          />

          <circle
            cx="12"
            cy="16"
            r="1"
          />

        </svg>

        <span>
          Login
        </span>

      `;

    }

  }

}

// =====================================================
// GET USER PROFILE
//
// FIRESTORE:
//
// users/{uid}
//
// Expected important fields:
//
// {
//   role: "super_admin" | "officer" | "student",
//   accountStatus: "active" | "pending" |
//                  "suspended" | "disabled",
//   email: "...",
//   username: "...",
//   institutionId: "..."
// }
// =====================================================

async function getUserProfile(
  uid
) {

  if (!uid) {

    throw new Error(
      "USER_PROFILE_NOT_FOUND"
    );

  }


  const userRef =
    doc(
      db,
      "users",
      uid
    );


  const userSnapshot =
    await getDoc(
      userRef
    );


  if (
    !userSnapshot.exists()
  ) {

    throw new Error(
      "USER_PROFILE_NOT_FOUND"
    );

  }


  return userSnapshot.data();

}


// =====================================================
// CHECK ACCOUNT STATUS
// =====================================================

function checkAccountStatus(
  userData
) {

  const status =
    userData.accountStatus;


  if (
    status === "disabled"
  ) {

    throw new Error(
      "ACCOUNT_DISABLED"
    );

  }


  if (
    status === "suspended"
  ) {

    throw new Error(
      "ACCOUNT_SUSPENDED"
    );

  }


  if (
    status === "pending"
  ) {

    throw new Error(
      "ACCOUNT_PENDING"
    );

  }


  /*
    If accountStatus is missing, we do not
    automatically block an old account.

    However, newly-created accounts should
    always have accountStatus in users/{uid}.
  */

}


// =====================================================
// CHECK EMAIL VERIFICATION
//
// We deliberately keep this separate from
// accountStatus.
//
// Firebase Authentication is the authority for
// emailVerified.
//
// Students can be handled differently if the
// student-verification flow creates them according
// to the final student account rules.
// =====================================================

function checkEmailVerification(
  firebaseUser,
  userData
) {

  if (!firebaseUser) {

    throw new Error(
      "AUTH_USER_NOT_FOUND"
    );

  }


  const role =
    userData.role;


  /*
    Super admins and officers must verify email
    before entering their dashboards.

    Students are not blocked here because the
    student onboarding/verification flow may use
    a different verification process.
  */

  if (
    role !== "student" &&
    firebaseUser.emailVerified !== true
  ) {

    throw new Error(
      "EMAIL_NOT_VERIFIED"
    );

  }

}


// =====================================================
// ROLE REDIRECTION
// =====================================================

function redirectByRole(
  userData
) {

  const role =
    userData.role;


  // =================================================
  // SUPER ADMIN
  // =================================================

  if (
    role === "super_admin"
  ) {

    window.location.href =
      "super-admin-dashboard.html";

    return;

  }


  // =================================================
  // OFFICER
  // =================================================

  if (
    role === "officer"
  ) {

    window.location.href =
      "officer-dashboard.html";

    return;

  }


  // =================================================
  // STUDENT
  // =================================================

  if (
    role === "student"
  ) {

    window.location.href =
      "student-dashboard.html";

    return;

  }


  // =================================================
  // UNKNOWN ROLE
  // =================================================

  throw new Error(
    "UNKNOWN_ROLE"
  );

}


// =====================================================
// FIREBASE ERROR MESSAGE
// =====================================================

function getFirebaseErrorMessage(
  error
) {

  switch (
    error.code
  ) {

    case "auth/invalid-credential":

      return
        "Incorrect email/username or password.";


    case "auth/invalid-login-credentials":

      return
        "Incorrect email/username or password.";


    case "auth/user-not-found":

      return
        "No account was found with these login details.";


    case "auth/wrong-password":

      return
        "Incorrect password.";


    case "auth/too-many-requests":

      return
        "Too many unsuccessful login attempts. Please wait a while and try again.";


    case "auth/user-disabled":

      return
        "This account has been disabled. Please contact the administrator.";


    case "auth/network-request-failed":

      return
        "Network error. Please check your internet connection.";


    case "auth/api-key-not-valid":

      return
        "Firebase configuration error. Please check the Firebase configuration.";


    case "auth/operation-not-allowed":

      return
        "Email/Password authentication is not enabled in Firebase.";


    case "auth/invalid-email":

      return
        "The email address is invalid.";


    case "auth/weak-password":

      return
        "The password does not meet the required security rules.";


    case "auth/internal-error":

      return
        "A Firebase internal error occurred. Please try again.";


    default:

      return
        "Unable to sign in. Please check your details and try again.";

  }

}


// =====================================================
// APPLICATION ERROR MESSAGES
// =====================================================

function getApplicationErrorMessage(
  error
) {

  switch (
    error.message
  ) {

    case "USERNAME_REQUIRED":

      return
        "Please enter your email address or username.";


    case "USER_NOT_FOUND":

      return
        "No account was found with this username.";


    case "LOGIN_IDENTIFIER_INVALID":

      return
        "This username is not configured correctly. Please contact the administrator.";


    case "ACCOUNT_DISABLED":

      return
        "Your account has been disabled. Please contact your administrator.";


    case "ACCOUNT_SUSPENDED":

      return
        "Your account has been suspended. Please contact your administrator.";


    case "ACCOUNT_PENDING":

      return
        "Your account is still pending approval.";


    case "USER_PROFILE_NOT_FOUND":

      return
        "Your authentication account exists, but your user profile could not be found. Please contact the administrator.";


    case "EMAIL_NOT_VERIFIED":

      return
        "Please verify your email address before logging in. Check your email for the verification link.";


    case "AUTH_USER_NOT_FOUND":

      return
        "Authentication account could not be found. Please contact the administrator.";


    case "UNKNOWN_ROLE":

      return
        "Your account does not have a valid system role. Please contact the administrator.";


    default:

      return null;

  }

}


// =====================================================
// RESEND EMAIL VERIFICATION
//
// This is used when an admin/officer/student account
// has authenticated successfully but email is not yet
// verified.
//
// The user remains on login page.
// =====================================================

async function resendVerificationEmail() {

  /*
    Importing sendEmailVerification dynamically keeps
    the main login module lightweight until it is
    actually needed.
  */

  const {
    sendEmailVerification
  } = await import(
    "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js"
  );


  const currentUser =
    auth.currentUser;


  if (!currentUser) {

    throw new Error(
      "AUTH_USER_NOT_FOUND"
    );

  }


  await sendEmailVerification(
    currentUser
  );

}


// =====================================================
// EMAIL VERIFICATION ERROR HANDLER
// =====================================================

async function handleEmailVerificationError() {

  try {

    await resendVerificationEmail();


    showSuccess(
      "Your email is not verified yet. A new verification email has been sent. Verify your email, then return and log in again."
    );

  } catch (error) {

    console.error(
      "Verification email could not be sent:",
      error
    );


    if (
      error.code ===
      "auth/too-many-requests"
    ) {

      showError(
        "Too many verification email requests. Please wait a while before requesting another."
      );

      return;

    }


    if (
      error.code ===
      "auth/network-request-failed"
    ) {

      showError(
        "Network error. Please check your internet connection and try again."
      );

      return;

    }


    showError(
      "Your email is not verified. Please check your email for the verification link and try again."
    );

  }

}


// =====================================================
// LOGIN
// =====================================================

if (
  loginForm
) {

  loginForm.addEventListener(
    "submit",
    async (event) => {

      event.preventDefault();


      clearMessages();


      // =================================================
      // GET VALUES
      // =================================================

      const identifier =
        loginIdentifier
          ? loginIdentifier.value.trim()
          : "";


      const password =
        loginPassword
          ? loginPassword.value
          : "";


      // =================================================
      // VALIDATION
      // =================================================

      if (!identifier) {

        showError(
          "Please enter your email address or username."
        );


        if (loginIdentifier) {

          loginIdentifier.focus();

        }


        return;

      }


      if (!password) {

        showError(
          "Please enter your password."
        );


        if (loginPassword) {

          loginPassword.focus();

        }


        return;

      }


      if (
        password.length < 6
      ) {

        showError(
          "Please enter a valid password."
        );


        if (loginPassword) {

          loginPassword.focus();

        }


        return;

      }


      setLoginLoading(
        true
      );


      try {

        // =============================================
        // AUTH PERSISTENCE
        // =============================================

        await configurePersistence();


        // =============================================
        // RESOLVE EMAIL / USERNAME
        // =============================================

        const email =
          await resolveLoginIdentifier(
            identifier
          );


        // =============================================
        // FIREBASE AUTHENTICATION
        // =============================================

        const userCredential =
          await signInWithEmailAndPassword(
            auth,
            email,
            password
          );


        const firebaseUser =
          userCredential.user;


        // =============================================
        // GET APPLICATION PROFILE
        // =============================================

        const userData =
          await getUserProfile(
            firebaseUser.uid
          );


        // =============================================
        // CHECK ACCOUNT STATUS
        // =============================================

        checkAccountStatus(
          userData
        );


        // =============================================
        // EMAIL VERIFICATION
        // =============================================

        try {

          checkEmailVerification(
            firebaseUser,
            userData
          );

        } catch (verificationError) {

          if (
            verificationError.message ===
            "EMAIL_NOT_VERIFIED"
          ) {

            await handleEmailVerificationError();

            return;

          }


          throw verificationError;

        }


        // =============================================
        // SAVE REMEMBERED LOGIN
        // =============================================

        saveRememberedLogin(
          identifier
        );


        // =============================================
        // REDIRECT
        // =============================================

        redirectByRole(
          userData
        );

      } catch (error) {

        console.error(
          "Login failed:",
          error
        );


        const applicationMessage =
          getApplicationErrorMessage(
            error
          );


        if (
          applicationMessage
        ) {

          showError(
            applicationMessage
          );

        } else if (
          error.code
        ) {

          showError(
            getFirebaseErrorMessage(
              error
            )
          );

        } else {

          showError(
            "Unable to sign in. Please try again."
          );

        }

      } finally {

        setLoginLoading(
          false
        );

      }

    }
  );

}

// =====================================================
// FORGOT PASSWORD
//
// EMAIL:
// send reset email directly.
//
// USERNAME:
// resolve username → email → send reset email.
// =====================================================

if (
  forgotPassword
) {

  forgotPassword.addEventListener(
    "click",
    async () => {

      clearMessages();


      const identifier =
        loginIdentifier
          ? loginIdentifier.value.trim()
          : "";


      if (!identifier) {

        showError(
          "Enter your email address or username first, then select Forgot Password."
        );


        if (loginIdentifier) {

          loginIdentifier.focus();

        }


        return;

      }


      forgotPassword.disabled =
        true;


      const originalText =
        forgotPassword.textContent;


      forgotPassword.textContent =
        "Sending...";


      try {

        // =============================================
        // RESOLVE EMAIL / USERNAME
        // =============================================

        const email =
          await resolveLoginIdentifier(
            identifier
          );


        // =============================================
        // SEND PASSWORD RESET
        // =============================================

        await sendPasswordResetEmail(
          auth,
          email
        );


        showSuccess(
          "Password reset instructions have been sent to your email address."
        );


      } catch (error) {

        console.error(
          "Password reset failed:",
          error
        );


        const applicationMessage =
          getApplicationErrorMessage(
            error
          );


        if (
          applicationMessage
        ) {

          showError(
            applicationMessage
          );

        } else if (
          error.code
        ) {

          switch (
            error.code
          ) {

            case "auth/user-not-found":

              showError(
                "No account was found with this email address."
              );

              break;


            case "auth/invalid-email":

              showError(
                "The email address is invalid."
              );

              break;


            case "auth/too-many-requests":

              showError(
                "Too many password reset requests. Please try again later."
              );

              break;


            case "auth/network-request-failed":

              showError(
                "Network error. Please check your internet connection."
              );

              break;


            default:

              showError(
                "Unable to send the password reset email. Please try again."
              );

          }

        } else {

          showError(
            "Unable to process the password reset request."
          );

        }

      } finally {

        forgotPassword.disabled =
          false;

        forgotPassword.textContent =
          originalText;

      }

    }
  );

}


// =====================================================
// STUDENT VERIFICATION BUTTON
//
// New students do not login here first.
//
// They go through:
//
// verify-student.html
//
// That page should verify the student's institutional
// information and then create/activate the student
// account according to the student onboarding rules.
// =====================================================

if (
  verifyStudentButton
) {

  verifyStudentButton.addEventListener(
    "click",
    () => {

      verifyStudentButton.disabled =
        true;


      window.location.href =
        "verify-student.html";

    }
  );

}


// =====================================================
// CURRENT YEAR
// =====================================================

if (
  currentYear
) {

  currentYear.textContent =
    new Date().getFullYear();

}


// =====================================================
// LOAD REMEMBERED LOGIN
// =====================================================

loadRememberedLogin();


// =====================================================
// ENTER KEY SUPPORT
//
// Normal HTML form submission already handles Enter,
// but this makes the experience predictable on mobile
// keyboards as well.
// =====================================================

if (
  loginIdentifier
) {

  loginIdentifier.addEventListener(
    "keydown",
    (event) => {

      if (
        event.key === "Enter"
      ) {

        event.preventDefault();


        if (loginPassword) {

          loginPassword.focus();

        }

      }

    }
  );

}


// =====================================================
// PASSWORD ENTER SUPPORT
// =====================================================

if (
  loginPassword
) {

  loginPassword.addEventListener(
    "keydown",
    (event) => {

      if (
        event.key === "Enter"
      ) {

        event.preventDefault();


        if (
          loginForm &&
          !loginButton?.disabled
        ) {

          loginForm.requestSubmit();

        }

      }

    }
  );

}


// =====================================================
// PLATFORM LOGO SAFETY
//
// If platform-logo.png does not exist, the image simply
// disappears. The page itself does not break.
// =====================================================

const platformLogo =
  document.getElementById(
    "platformLogo"
  );


if (
  platformLogo
) {

  platformLogo.addEventListener(
    "error",
    () => {

      platformLogo.style.display =
        "none";

    }
  );

}


// =====================================================
// STARTUP
// =====================================================

console.log(
  "Online Clearance Management System login initialized."
);


console.log(
  "Cross-platform responsive login interface ready."
);


// =====================================================
// SECURITY NOTE
// =====================================================
//
// The frontend does NOT decide whether a user is
// actually authorized.
//
// Firebase Authentication + Firestore Security Rules
// must remain the final authority.
//
// The role, institutionId, accountStatus, and other
// sensitive permissions must also be validated by
// Firestore Security Rules / trusted backend logic.
//
// Never depend on this JavaScript alone to protect
// administrative data.
// =====================================================