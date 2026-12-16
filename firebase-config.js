// =====================================================
// ONLINE CLEARANCE MANAGEMENT SYSTEM
// FIREBASE CONFIGURATION
// =====================================================

import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";


// =====================================================
// FIREBASE CONFIGURATION
// =====================================================

const firebaseConfig = {

  apiKey:
    "AIzaSyAnVaejeyNIZ1wJMcA7ef-PhzSBkEGvIZQ",

  authDomain:
    "online-clearance-ceefd.firebaseapp.com",

  projectId:
    "online-clearance-ceefd",

  storageBucket:
    "online-clearance-ceefd.firebasestorage.app",

  messagingSenderId:
    "109025775987",

  appId:
    "1:109025775987:web:f717a7e05fa504100cf506"

};


// =====================================================
// INITIALIZE FIREBASE
// =====================================================

const app =
  initializeApp(firebaseConfig);


// =====================================================
// FIREBASE AUTHENTICATION
// =====================================================

const auth =
  getAuth(app);


// =====================================================
// FIRESTORE DATABASE
// =====================================================

const db =
  getFirestore(app);


// =====================================================
// EXPORT
// =====================================================

export {
  app,
  auth,
  db,
  firebaseConfig
};