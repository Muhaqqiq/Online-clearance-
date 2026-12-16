// =====================================================
// ONLINE CLEARANCE MANAGEMENT SYSTEM
// INSTITUTION INITIAL SETUP
//
// FIREBASE:
// - Firebase Authentication
// - Cloud Firestore
// - NO Firebase Storage
//
// ARCHITECTURE:
//
// institutions/{institutionId}
//        |
//        └── Super Admins
//                |
//                └── users/{uid}
//
// FIRST SUPER ADMIN:
// - Full Control
//
// LOGO:
// - Original file maximum: 2 MB
// - Processed in browser
// - Stored as compressed Base64 data in Firestore
// - NEVER automatically downloaded
// =====================================================


// =====================================================
// FIREBASE AUTH
// =====================================================

import {
  createUserWithEmailAndPassword,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";


// =====================================================
// FIREBASE FIRESTORE
// =====================================================

import {
  collection,
  doc,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";


// =====================================================
// FIREBASE CONFIG
// =====================================================

import {
  auth,
  db
} from "./firebase-config.js";


// =====================================================
// DOM ELEMENTS
// =====================================================

const setupForm =
  document.getElementById("setupForm");

const institutionNameInput =
  document.getElementById("institutionName");

const institutionShortNameInput =
  document.getElementById("institutionShortName");

const institutionTypeInput =
  document.getElementById("institutionType");

const institutionLogoInput =
  document.getElementById("institutionLogo");

const logoPreview =
  document.getElementById("logoPreview");

const primaryColorInput =
  document.getElementById("primaryColor");

const secondaryColorInput =
  document.getElementById("secondaryColor");

const primaryColorValue =
  document.getElementById("primaryColorValue");

const secondaryColorValue =
  document.getElementById("secondaryColorValue");

const fullNameInput =
  document.getElementById("fullName");

const emailInput =
  document.getElementById("email");

const passwordInput =
  document.getElementById("password");

const confirmPasswordInput =
  document.getElementById("confirmPassword");

const agreeTerms =
  document.getElementById("agreeTerms");

const createSetupBtn =
  document.getElementById("createSetupBtn");

const errorMessage =
  document.getElementById("errorMessage");

const successMessage =
  document.getElementById("successMessage");

const togglePassword =
  document.getElementById("togglePassword");

const toggleConfirmPassword =
  document.getElementById("toggleConfirmPassword");

const termsLink =
  document.getElementById("termsLink");

const termsModal =
  document.getElementById("termsModal");

const closeTerms =
  document.getElementById("closeTerms");

const acceptTerms =
  document.getElementById("acceptTerms");


// =====================================================
// CONSTANTS
// =====================================================

// Maximum original logo file size.
// User selects a logo <= 2 MB.
const MAX_LOGO_SIZE =
  2 * 1024 * 1024;


// Maximum processed Base64 data size.
// This is deliberately kept well below Firestore's
// approximately 1 MiB document limit.
const MAX_LOGO_DATA_SIZE =
  250 * 1024;


// Maximum processed logo dimension.
const MAX_LOGO_DIMENSION =
  500;


// Minimum dimension allowed when reducing
// a logo that is still too large.
const MIN_LOGO_DIMENSION =
  150;


// Supported image types.
const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp"
];


// Default branding.
const DEFAULT_PRIMARY_COLOR =
  "#0F2D6B";

const DEFAULT_SECONDARY_COLOR =
  "#D4AF37";


// =====================================================
// TEMPORARY PREVIEW URL
// =====================================================
//
// This variable stores only the temporary browser
// object URL used for preview.
//
// It is NOT a download URL.
// It is NOT stored in Firestore.
// =====================================================

let currentPreviewUrl = null;


// =====================================================
// MESSAGE FUNCTIONS
// =====================================================

function showError(message) {

  if (!errorMessage) {
    return;
  }


  errorMessage.textContent =
    "⚠️ " + message;


  errorMessage.classList.remove(
    "hidden"
  );


  if (successMessage) {

    successMessage.classList.add(
      "hidden"
    );

  }


  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

}


// =====================================================

function showSuccess(message) {

  if (!successMessage) {
    return;
  }


  successMessage.textContent =
    "✓ " + message;


  successMessage.classList.remove(
    "hidden"
  );


  if (errorMessage) {

    errorMessage.classList.add(
      "hidden"
    );

  }

}


// =====================================================

function clearMessages() {

  errorMessage?.classList.add(
    "hidden"
  );

  successMessage?.classList.add(
    "hidden"
  );

}


// =====================================================
// PASSWORD VISIBILITY
// =====================================================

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

      const isPassword =
        input.type === "password";


      input.type =
        isPassword
          ? "text"
          : "password";


      button.textContent =
        isPassword
          ? "Hide"
          : "Show";


      button.setAttribute(
        "aria-label",
        isPassword
          ? "Hide password"
          : "Show password"
      );

    }
  );

}


setupPasswordToggle(
  togglePassword,
  passwordInput
);


setupPasswordToggle(
  toggleConfirmPassword,
  confirmPasswordInput
);


// =====================================================
// COLOR DISPLAY
// =====================================================

if (
  primaryColorInput &&
  primaryColorValue
) {

  primaryColorInput.addEventListener(
    "input",
    () => {

      primaryColorValue.textContent =
        primaryColorInput.value.toUpperCase();

    }
  );

}


// =====================================================

if (
  secondaryColorInput &&
  secondaryColorValue
) {

  secondaryColorInput.addEventListener(
    "input",
    () => {

      secondaryColorValue.textContent =
        secondaryColorInput.value.toUpperCase();

    }
  );

}


// =====================================================
// LOGO VALIDATION
// =====================================================

function validateLogoFile(file) {

  if (!file) {

    throw new Error(
      "LOGO_REQUIRED"
    );

  }


  // ---------------------------------------------------
  // File type
  // ---------------------------------------------------

  if (
    !ALLOWED_IMAGE_TYPES.includes(
      file.type
    )
  ) {

    throw new Error(
      "INVALID_IMAGE_TYPE"
    );

  }


  // ---------------------------------------------------
  // File size
  // ---------------------------------------------------

  if (
    file.size >
    MAX_LOGO_SIZE
  ) {

    throw new Error(
      "LOGO_FILE_TOO_LARGE"
    );

  }


  // ---------------------------------------------------
  // Empty file
  // ---------------------------------------------------

  if (
    file.size <= 0
  ) {

    throw new Error(
      "EMPTY_IMAGE"
    );

  }

}


// =====================================================
// LOAD IMAGE
// =====================================================
//
// IMPORTANT:
//
// This function ONLY reads the selected local file
// for processing.
//
// It does NOT download the image.
//
// It does NOT create an <a download>.
//
// It does NOT redirect the browser.
//
// It does NOT save anything to the device.
// =====================================================

function loadImageFromFile(file) {

  return new Promise(
    (resolve, reject) => {

      let objectUrl = null;


      try {

        objectUrl =
          URL.createObjectURL(
            file
          );

      } catch (error) {

        console.error(
          "Could not create image object URL:",
          error
        );


        reject(
          new Error(
            "IMAGE_URL_FAILED"
          )
        );

        return;

      }


      const image =
        new Image();


      image.onload =
        () => {

          URL.revokeObjectURL(
            objectUrl
          );


          if (
            !image.naturalWidth ||
            !image.naturalHeight
          ) {

            reject(
              new Error(
                "INVALID_IMAGE_DIMENSIONS"
              )
            );

            return;

          }


          resolve(
            image
          );

        };


      image.onerror =
        () => {

          URL.revokeObjectURL(
            objectUrl
          );


          reject(
            new Error(
              "INVALID_IMAGE"
            )
          );

        };


      image.src =
        objectUrl;

    }
  );

}


// =====================================================
// COMPRESS LOGO
// =====================================================
//
// Processing:
//
// Original file
//      ↓
// Validate
//      ↓
// Read image
//      ↓
// Resize maximum 500px
//      ↓
// Convert to JPEG
//      ↓
// Compress
//      ↓
// Check Base64 size
//      ↓
// Store in Firestore
//
// No Firebase Storage.
// =====================================================

async function compressLogo(file) {

  validateLogoFile(
    file
  );


  const image =
    await loadImageFromFile(
      file
    );


  let width =
    image.naturalWidth;

  let height =
    image.naturalHeight;


  // ---------------------------------------------------
  // Resize to maximum dimension
  // ---------------------------------------------------

  if (
    width >
    MAX_LOGO_DIMENSION ||
    height >
    MAX_LOGO_DIMENSION
  ) {

    if (
      width >=
      height
    ) {

      height =
        Math.round(
          height *
          MAX_LOGO_DIMENSION /
          width
        );


      width =
        MAX_LOGO_DIMENSION;

    } else {

      width =
        Math.round(
          width *
          MAX_LOGO_DIMENSION /
          height
        );


      height =
        MAX_LOGO_DIMENSION;

    }

  }


  // ---------------------------------------------------
  // Create canvas
  // ---------------------------------------------------

  let canvas =
    document.createElement(
      "canvas"
    );


  let context =
    canvas.getContext(
      "2d"
    );


  if (!context) {

    throw new Error(
      "CANVAS_ERROR"
    );

  }


  canvas.width =
    width;

  canvas.height =
    height;


  context.imageSmoothingEnabled =
    true;

  context.imageSmoothingQuality =
    "high";


  // ---------------------------------------------------
  // Draw image
  // ---------------------------------------------------

  context.clearRect(
    0,
    0,
    width,
    height
  );


  context.drawImage(
    image,
    0,
    0,
    width,
    height
  );


  // ---------------------------------------------------
  // Compression loop
  // ---------------------------------------------------

  let quality =
    0.85;

  let dataUrl =
    "";


  while (
    quality >=
    0.20
  ) {

    dataUrl =
      canvas.toDataURL(
        "image/jpeg",
        quality
      );


    if (
      dataUrl.length <=
      MAX_LOGO_DATA_SIZE
    ) {

      return dataUrl;

    }


    quality -=
      0.05;

  }


  // ---------------------------------------------------
  // Reduce dimensions if still too large
  // ---------------------------------------------------

  let reducedWidth =
    width;

  let reducedHeight =
    height;


  while (
    dataUrl.length >
    MAX_LOGO_DATA_SIZE &&
    (
      reducedWidth >
      MIN_LOGO_DIMENSION ||
      reducedHeight >
      MIN_LOGO_DIMENSION
    )
  ) {

    reducedWidth =
      Math.max(
        MIN_LOGO_DIMENSION,
        Math.round(
          reducedWidth *
          0.85
        )
      );


    reducedHeight =
      Math.max(
        MIN_LOGO_DIMENSION,
        Math.round(
          reducedHeight *
          0.85
        )
      );


    canvas.width =
      reducedWidth;

    canvas.height =
      reducedHeight;


    context =
      canvas.getContext(
        "2d"
      );


    if (!context) {

      throw new Error(
        "CANVAS_ERROR"
      );

    }


    context.imageSmoothingEnabled =
      true;

    context.imageSmoothingQuality =
      "high";


    context.clearRect(
      0,
      0,
      reducedWidth,
      reducedHeight
    );


    context.drawImage(
      image,
      0,
      0,
      reducedWidth,
      reducedHeight
    );


    dataUrl =
      canvas.toDataURL(
        "image/jpeg",
        0.55
      );

  }


  // ---------------------------------------------------
  // Final size check
  // ---------------------------------------------------

  if (
    dataUrl.length >
    MAX_LOGO_DATA_SIZE
  ) {

    throw new Error(
      "LOGO_TOO_LARGE"
    );

  }


  return dataUrl;

}


// =====================================================
// LOGO PREVIEW
// =====================================================
//
// IMPORTANT:
//
// Selecting the image will ONLY display a preview.
//
// There is NO download operation here.
// =====================================================

if (institutionLogoInput) {

  institutionLogoInput.addEventListener(
    "change",
    async () => {

      clearMessages();


      const file =
        institutionLogoInput.files?.[0];


      // -------------------------------------------------
      // Clear preview if no file
      // -------------------------------------------------

      if (!file) {

        clearLogoPreview();

        return;

      }


      // -------------------------------------------------
      // Validate file
      // -------------------------------------------------

      try {

        validateLogoFile(
          file
        );

      } catch (error) {

        console.error(
          "Logo validation failed:",
          error
        );


        showLogoError(
          error
        );


        institutionLogoInput.value =
          "";


        clearLogoPreview();

        return;

      }


      // -------------------------------------------------
      // Clear previous preview URL
      // -------------------------------------------------

      clearLogoPreview();


      // -------------------------------------------------
      // Create temporary preview URL
      // -------------------------------------------------

      try {

        currentPreviewUrl =
          URL.createObjectURL(
            file
          );


        if (!logoPreview) {
          return;
        }


        logoPreview.src =
          currentPreviewUrl;


        logoPreview.style.display =
          "block";


        logoPreview.onload =
          () => {

            // Do NOT revoke immediately before
            // the image has loaded.
            //
            // After loading, the browser already
            // has the image available for display.

            if (
              currentPreviewUrl
            ) {

              URL.revokeObjectURL(
                currentPreviewUrl
              );

              currentPreviewUrl =
                null;

            }

          };


        logoPreview.onerror =
          () => {

            clearLogoPreview();


            showError(
              "The selected institution logo could not be previewed. Please choose another image."
            );


            institutionLogoInput.value =
              "";

          };

      } catch (error) {

        console.error(
          "Logo preview error:",
          error
        );


        showError(
          "The selected institution logo could not be previewed. Please choose another image."
        );


        institutionLogoInput.value =
          "";


        clearLogoPreview();

      }

    }
  );

}


// =====================================================
// CLEAR LOGO PREVIEW
// =====================================================

function clearLogoPreview() {

  if (
    currentPreviewUrl
  ) {

    try {

      URL.revokeObjectURL(
        currentPreviewUrl
      );

    } catch (error) {

      console.warn(
        "Could not revoke preview URL:",
        error
      );

    }


    currentPreviewUrl =
      null;

  }


  if (logoPreview) {

    logoPreview.src =
      "";

    logoPreview.style.display =
      "none";

  }

}


// =====================================================
// LOGO ERROR MESSAGES
// =====================================================

function showLogoError(error) {

  if (!error) {

    showError(
      "The selected institution logo could not be processed."
    );

    return;

  }


  switch (
    error.message
  ) {

    case "LOGO_REQUIRED":

      showError(
        "Please select an institution logo."
      );

      break;


    case "INVALID_IMAGE_TYPE":

      showError(
        "Please select a PNG, JPG or WebP image."
      );

      break;


    case "LOGO_FILE_TOO_LARGE":

      showError(
        "Institution logo must not be larger than 2 MB."
      );

      break;


    case "EMPTY_IMAGE":

      showError(
        "The selected image is empty. Please choose another logo."
      );

      break;


    case "IMAGE_URL_FAILED":

      showError(
        "The browser could not read the selected logo. Please choose another image."
      );

      break;


    case "INVALID_IMAGE":

      showError(
        "The selected institution logo is invalid or corrupted."
      );

      break;


    case "INVALID_IMAGE_DIMENSIONS":

      showError(
        "The selected image has invalid dimensions. Please choose another logo."
      );

      break;


    case "CANVAS_ERROR":

      showError(
        "The browser could not process the institution logo."
      );

      break;


    case "LOGO_TOO_LARGE":

      showError(
        "The institution logo is still too large after compression. Please choose a smaller image."
      );

      break;


    default:

      showError(
        "The selected institution logo could not be processed. Please choose another image."
      );

      break;

  }

}


// =====================================================
// TERMS MODAL
// =====================================================

if (
  termsLink &&
  termsModal
) {

  termsLink.addEventListener(
    "click",
    event => {

      event.preventDefault();


      termsModal.classList.remove(
        "hidden"
      );

    }
  );

}


// =====================================================

if (
  closeTerms &&
  termsModal
) {

  closeTerms.addEventListener(
    "click",
    () => {

      termsModal.classList.add(
        "hidden"
      );

    }
  );

}


// =====================================================

if (
  acceptTerms &&
  termsModal
) {

  acceptTerms.addEventListener(
    "click",
    () => {

      if (agreeTerms) {

        agreeTerms.checked =
          true;

      }


      termsModal.classList.add(
        "hidden"
      );

    }
  );

}


// =====================================================
// CLOSE MODAL WHEN CLICKING OUTSIDE
// =====================================================

if (termsModal) {

  termsModal.addEventListener(
    "click",
    event => {

      if (
        event.target ===
        termsModal
      ) {

        termsModal.classList.add(
          "hidden"
        );

      }

    }
  );

}


// =====================================================
// FORM VALIDATION
// =====================================================

function validateForm() {

  if (
    !institutionNameInput ||
    !institutionShortNameInput ||
    !institutionTypeInput ||
    !institutionLogoInput ||
    !fullNameInput ||
    !emailInput ||
    !passwordInput ||
    !confirmPasswordInput ||
    !agreeTerms
  ) {

    showError(
      "Some required form fields are missing."
    );

    return false;

  }


  const institutionName =
    institutionNameInput.value.trim();


  const shortName =
    institutionShortNameInput.value
      .trim()
      .toUpperCase();


  const institutionType =
    institutionTypeInput.value;


  const fullName =
    fullNameInput.value.trim();


  const email =
    emailInput.value
      .trim()
      .toLowerCase();


  const password =
    passwordInput.value;


  const confirmPassword =
    confirmPasswordInput.value;


  const logo =
    institutionLogoInput.files?.[0];


  // ---------------------------------------------------
  // Institution name
  // ---------------------------------------------------

  if (
    institutionName.length <
    3
  ) {

    showError(
      "Please enter a valid institution name."
    );


    institutionNameInput.focus();


    return false;

  }


  // ---------------------------------------------------
  // Short name
  // ---------------------------------------------------

  if (
    shortName.length <
    2
  ) {

    showError(
      "Please enter a valid institution short name."
    );


    institutionShortNameInput.focus();


    return false;

  }


  // ---------------------------------------------------
  // Institution type
  // ---------------------------------------------------

  if (
    !institutionType
  ) {

    showError(
      "Please select the institution type."
    );


    institutionTypeInput.focus();


    return false;

  }


  // ---------------------------------------------------
  // Logo
  // ---------------------------------------------------

  if (!logo) {

    showError(
      "Please select an institution logo."
    );


    institutionLogoInput.focus();


    return false;

  }


  try {

    validateLogoFile(
      logo
    );

  } catch (error) {

    showLogoError(
      error
    );


    return false;

  }


  // ---------------------------------------------------
  // Full name
  // ---------------------------------------------------

  if (
    fullName.length <
    3
  ) {

    showError(
      "Please enter the Super Admin's full name."
    );


    fullNameInput.focus();


    return false;

  }


  // ---------------------------------------------------
  // Email
  // ---------------------------------------------------

  const emailPattern =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


  if (
    !emailPattern.test(
      email
    )
  ) {

    showError(
      "Please enter a valid email address."
    );


    emailInput.focus();


    return false;

  }


  // ---------------------------------------------------
  // Password
  // ---------------------------------------------------

  if (
    password.length <
    8
  ) {

    showError(
      "Password must contain at least 8 characters."
    );


    passwordInput.focus();


    return false;

  }


  // ---------------------------------------------------
  // Confirm password
  // ---------------------------------------------------

  if (
    password !==
    confirmPassword
  ) {

    showError(
      "Passwords do not match."
    );


    confirmPasswordInput.focus();


    return false;

  }


  // ---------------------------------------------------
  // Terms
  // ---------------------------------------------------

  if (
    !agreeTerms.checked
  ) {

    showError(
      "Please agree to the Terms and Conditions."
    );


    agreeTerms.focus();


    return false;

  }


  return true;

}


// =====================================================
// DISABLE FORM
// =====================================================

function disableFormFields() {

  if (!setupForm) {
    return;
  }


  setupForm
    .querySelectorAll(
      "input, select"
    )
    .forEach(
      element => {

        element.disabled =
          true;

      }
    );

}


// =====================================================
// ENABLE FORM
// =====================================================

function enableFormFields() {

  if (!setupForm) {
    return;
  }


  setupForm
    .querySelectorAll(
      "input, select"
    )
    .forEach(
      element => {

        element.disabled =
          false;

      }
    );

}


// =====================================================
// REDIRECT TO LOGIN
// =====================================================

function redirectToLogin() {

  window.location.href =
    "login.html";

}


// =====================================================
// FIREBASE ERROR MESSAGE
// =====================================================

function getFirebaseErrorMessage(error) {

  if (!error) {

    return "Unable to initialize the institution.";

  }


  switch (
    error.code
  ) {

    case "auth/email-already-in-use":

      return (
        "This email address is already registered. " +
        "Please use another email address."
      );


    case "auth/invalid-email":

      return (
        "Please enter a valid email address."
      );


    case "auth/weak-password":

      return (
        "The password is too weak. " +
        "Use at least 8 characters."
      );


    case "auth/operation-not-allowed":

      return (
        "Email/Password authentication is not enabled in Firebase."
      );


    case "auth/network-request-failed":

      return (
        "Network error. Please check your internet connection."
      );


    case "auth/too-many-requests":

      return (
        "Too many requests were made. " +
        "Please wait and try again."
      );


    case "permission-denied":

    case "firestore/permission-denied":

      return (
        "Firebase denied the database operation. " +
        "Please check your Firestore Security Rules."
      );


    case "failed-precondition":

    case "firestore/failed-precondition":

      return (
        "The Firestore operation could not be completed. " +
        "Please check your Firebase configuration and database."
      );


    case "unavailable":

    case "firestore/unavailable":

      return (
        "Firestore is temporarily unavailable. " +
        "Please check your internet connection and try again."
      );


    default:

      return (
        "Unable to initialize the institution. " +
        "Please try again."
      );

  }

}


// =====================================================
// LOGO ERROR CHECK
// =====================================================

function getLogoErrorMessage(error) {

  if (!error) {
    return null;
  }


  switch (
    error.message
  ) {

    case "LOGO_REQUIRED":

      return (
        "Please select an institution logo."
      );


    case "INVALID_IMAGE_TYPE":

      return (
        "Please select a PNG, JPG or WebP image."
      );


    case "LOGO_FILE_TOO_LARGE":

      return (
        "The institution logo must not be larger than 2 MB."
      );


    case "EMPTY_IMAGE":

      return (
        "The selected institution logo is empty. Please choose another image."
      );


    case "IMAGE_URL_FAILED":

      return (
        "The browser could not read the selected logo. Please choose another image."
      );


    case "INVALID_IMAGE":

      return (
        "The selected institution logo is invalid or corrupted."
      );


    case "INVALID_IMAGE_DIMENSIONS":

      return (
        "The selected logo has invalid dimensions. Please choose another logo."
      );


    case "CANVAS_ERROR":

      return (
        "The browser could not process the institution logo."
      );


    case "LOGO_TOO_LARGE":

      return (
        "The institution logo is still too large after compression. Please choose a smaller image."
      );


    default:

      return null;

  }

}


// =====================================================
// SUBMIT SETUP FORM
// =====================================================

if (setupForm) {

  setupForm.addEventListener(
    "submit",
    async event => {

      event.preventDefault();
      event.stopPropagation();


      clearMessages();


      // -------------------------------------------------
      // Validate
      // -------------------------------------------------

      const isValid =
        validateForm();


      if (!isValid) {
        return;
      }


      // -------------------------------------------------
      // Collect values
      // -------------------------------------------------

      const institutionName =
        institutionNameInput.value
          .trim();


      const institutionShortName =
        institutionShortNameInput.value
          .trim()
          .toUpperCase();


      const institutionType =
        institutionTypeInput.value;


      const primaryColor =
        (
          primaryColorInput?.value ||
          DEFAULT_PRIMARY_COLOR
        ).toUpperCase();


      const secondaryColor =
        (
          secondaryColorInput?.value ||
          DEFAULT_SECONDARY_COLOR
        ).toUpperCase();


      const fullName =
        fullNameInput.value
          .trim();


      const email =
        emailInput.value
          .trim()
          .toLowerCase();


      const password =
        passwordInput.value;


      const logoFile =
        institutionLogoInput.files?.[0];


      // -------------------------------------------------
      // Disable form
      // -------------------------------------------------

      if (createSetupBtn) {

        createSetupBtn.disabled =
          true;

        createSetupBtn.textContent =
          "Processing...";

      }


      let createdUser =
        null;


      let institutionCreated =
        false;


      try {

        // =================================================
        // STEP 1
        // COMPRESS LOGO
        // =================================================

        if (createSetupBtn) {

          createSetupBtn.textContent =
            "Processing Institution Logo...";

        }


        let logoData;


        try {

          logoData =
            await compressLogo(
              logoFile
            );

        } catch (logoError) {

          const logoMessage =
            getLogoErrorMessage(
              logoError
            );


          if (logoMessage) {

            throw new Error(
              logoMessage
            );

          }


          throw logoError;

        }

    // =================================================
        // STEP 2
        // CREATE FIREBASE AUTH ACCOUNT
        // =================================================

        if (createSetupBtn) {

          createSetupBtn.textContent =
            "Creating Super Admin Account...";

        }


        const userCredential =
          await createUserWithEmailAndPassword(
            auth,
            email,
            password
          );


        createdUser =
          userCredential.user;


        // =================================================
        // STEP 3
        // CREATE INSTITUTION DOCUMENT ID
        // =================================================

        const institutionRef =
          doc(
            collection(
              db,
              "institutions"
            )
          );


        const institutionId =
          institutionRef.id;


        // =================================================
        // STEP 4
        // USER DOCUMENT
        // =================================================

        const userRef =
          doc(
            db,
            "users",
            createdUser.uid
          );


        // =================================================
        // STEP 5
        // FIRESTORE TRANSACTION
        // =================================================

        if (createSetupBtn) {

          createSetupBtn.textContent =
            "Saving Institution Information...";

        }


        await runTransaction(
          db,
          async transaction => {

            // =============================================
            // INSTITUTION DOCUMENT
            // =============================================

            transaction.set(
              institutionRef,
              {

                // -----------------------------------------
                // Identification
                // -----------------------------------------

                institutionId,

                name:
                  institutionName,

                shortName:
                  institutionShortName,

                type:
                  institutionType,


                // -----------------------------------------
                // Logo
                // -----------------------------------------

                logoUrl:
                  logoData,

                logoPath:
                  null,

                hasCustomLogo:
                  true,


                // -----------------------------------------
                // Branding
                // -----------------------------------------

                primaryColor,

                secondaryColor,


                // -----------------------------------------
                // Status
                // -----------------------------------------

                status:
                  "active",


                // -----------------------------------------
                // Creation
                // -----------------------------------------

                createdBy:
                  createdUser.uid,

                createdAt:
                  serverTimestamp(),

                updatedAt:
                  serverTimestamp()

              }
            );


            // =============================================
            // FIRST SUPER ADMIN
            // =============================================

            transaction.set(
              userRef,
              {

                // -----------------------------------------
                // User identification
                // -----------------------------------------

                uid:
                  createdUser.uid,

                fullName,

                email,


                // -----------------------------------------
                // Role
                // -----------------------------------------

                role:
                  "super_admin",

                superAdminType:
                  "full_control",


                // -----------------------------------------
                // Institution
                // -----------------------------------------

                institutionId,


                // -----------------------------------------
                // Account status
                // -----------------------------------------

                accountStatus:
                  "active",

                emailVerified:
                  false,


                // -----------------------------------------
                // Timestamps
                // -----------------------------------------

                createdAt:
                  serverTimestamp(),

                updatedAt:
                  serverTimestamp()

              }
            );

          }
        );


        institutionCreated =
          true;


        // =================================================
        // STEP 6
        // SEND EMAIL VERIFICATION
        // =================================================

        if (createSetupBtn) {

          createSetupBtn.textContent =
            "Sending Verification Email...";

        }


        let verificationSent =
          false;


        try {

          await sendEmailVerification(
            createdUser
          );


          verificationSent =
            true;

        } catch (verificationError) {

          console.warn(
            "Email verification could not be sent:",
            verificationError
          );

        }


        // =================================================
        // STEP 7
        // SUCCESS
        // =================================================

        if (
          verificationSent
        ) {

          showSuccess(
            "Institution created successfully. " +
            "Your Full-Control Super Admin account has been created, " +
            "and a verification email has been sent."
          );

        } else {

          showSuccess(
            "Institution created successfully. " +
            "Your Full-Control Super Admin account has been created. " +
            "Please continue to the login page and verify your email when possible."
          );

        }


        // -------------------------------------------------
        // Disable original form
        // -------------------------------------------------

        disableFormFields();


        // -------------------------------------------------
        // Change button to Login
        // -------------------------------------------------

        if (createSetupBtn) {

          createSetupBtn.disabled =
            false;

          createSetupBtn.type =
            "button";

          createSetupBtn.textContent =
            "Go to Login";


          createSetupBtn.onclick =
            redirectToLogin;

        }


      } catch (error) {

        console.error(
          "Institution setup failed:",
          error
        );


        // =================================================
        // IMPORTANT
        // =================================================
        //
        // If Firebase Auth account was created but
        // Firestore failed, the Auth account may remain.
        //
        // We do NOT automatically delete it from the
        // client because deleting another Auth account
        // requires elevated administrative privileges.
        //
        // The user can retry using the same account
        // after resolving the Firestore/security issue.
        // =================================================


        let message =
          getLogoErrorMessage(
            error
          );


        if (!message) {

          message =
            getFirebaseErrorMessage(
              error
            );

        }


        if (
          institutionCreated
        ) {

          message =
            "The institution was created, but part of the final setup could not be completed. Please do not create another institution until the issue is checked.";

        }


        showError(
          message
        );


        // -------------------------------------------------
        // Restore button
        // -------------------------------------------------

        if (createSetupBtn) {

          createSetupBtn.disabled =
            false;

          createSetupBtn.type =
            "submit";

          createSetupBtn.textContent =
            "Initialize System";

          createSetupBtn.onclick =
            null;

        }


        // -------------------------------------------------
        // Re-enable form
        // -------------------------------------------------

        enableFormFields();

      }

    }
  );

}


// =====================================================
// CLEANUP WHEN PAGE IS LEFT
// =====================================================

window.addEventListener(
  "beforeunload",
  () => {

    if (
      currentPreviewUrl
    ) {

      try {

        URL.revokeObjectURL(
          currentPreviewUrl
        );

      } catch (error) {

        console.warn(
          "Preview URL cleanup failed:",
          error
        );

      }


      currentPreviewUrl =
        null;

    }

  }
);


// =====================================================
// DEVELOPMENT CHECK
// =====================================================

console.log(
  "Online Clearance Management System - Institution Setup loaded."
);