import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, getFirestore } from 'firebase/firestore';
import localConfig from '../firebase-applet-config.json';

// Support for environment variables (useful for Vercel deployment)
let authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || localConfig.authDomain;

// FORCE FIX: If there's a typo in the environment/secrets, fix it here
if (authDomain && authDomain.endsWith('.firebaseapp.co')) {
  console.warn("Detected typo in authDomain (.co), forcing .com");
  authDomain = authDomain.replace('.firebaseapp.co', '.firebaseapp.com');
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || localConfig.apiKey,
  authDomain: authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || localConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || localConfig.storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || localConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || localConfig.appId,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || localConfig.measurementId
};

// Initialize Firebase SDK
console.log("Firebase Config:", {
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain,
  databaseId: localConfig.firestoreDatabaseId
});
const app = initializeApp(firebaseConfig);

// Get Firestore instance
const firestoreDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID || localConfig.firestoreDatabaseId;
const dbId = (firestoreDatabaseId && firestoreDatabaseId !== "" && firestoreDatabaseId !== "(default)") 
  ? firestoreDatabaseId 
  : undefined;

// Use initializeFirestore with experimentalForceLongPolling to bypass WebSocket blocks (Avast/iFrame)
const firestoreSettings = { 
  experimentalForceLongPolling: true,
  experimentalAutoDetectLongPolling: false,
  useFetchStreams: false, // Can help in some restricted environments
} as any;

console.log("Initializing Firestore with dbId:", dbId || "(default)", "and settings:", firestoreSettings);
console.log("Full Firebase Config being used:", { ...firebaseConfig, apiKey: firebaseConfig.apiKey?.substring(0, 5) + "..." });

let dbInstance;
try {
  // Try with settings first
  // Signature: initializeFirestore(app, settings, databaseId?)
  if (dbId) {
    dbInstance = initializeFirestore(app, firestoreSettings, dbId);
  } else {
    dbInstance = initializeFirestore(app, firestoreSettings);
  }
  console.log("Firestore initialized successfully with settings.");
} catch (error: any) {
  console.error("Error initializing Firestore with settings:", error);
  
  // If it's already initialized, just get the existing instance
  if (error?.code === 'failed-precondition') {
    console.log("Firestore already initialized, getting existing instance.");
    dbInstance = dbId ? getFirestore(app, dbId) : getFirestore(app);
  } else {
    // Fallback to basic initialization
    try {
      dbInstance = dbId ? getFirestore(app, dbId) : getFirestore(app);
      console.log("Firestore initialized with fallback (no settings).");
    } catch (fallbackError) {
      console.error("Critical error: Firestore failed to initialize even with fallback:", fallbackError);
      throw fallbackError;
    }
  }
}

export const db = dbInstance;

export const auth = getAuth(app);
