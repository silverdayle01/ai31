import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { 
  initializeFirestore, 
  getFirestore, 
  memoryLocalCache
} from 'firebase/firestore';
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
const app = initializeApp(firebaseConfig);

// Get Firestore instance
const firestoreDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID || localConfig.firestoreDatabaseId;
const dbId = (firestoreDatabaseId && firestoreDatabaseId !== "" && firestoreDatabaseId !== "(default)") 
  ? firestoreDatabaseId 
  : undefined;

// Use memoryLocalCache to prevent IndexedDB multi-tab TargetState corruption (ID: ca9 / ID: b815) in Firestore 12.x
const firestoreSettings = {
  localCache: memoryLocalCache(),
  experimentalAutoDetectLongPolling: true,
};

let dbInstance;
try {
  if (dbId) {
    dbInstance = initializeFirestore(app, firestoreSettings, dbId);
  } else {
    dbInstance = initializeFirestore(app, firestoreSettings);
  }
} catch (error: any) {
  if (error?.code === 'failed-precondition') {
    dbInstance = dbId ? getFirestore(app, dbId) : getFirestore(app);
  } else {
    try {
      dbInstance = dbId ? getFirestore(app, dbId) : getFirestore(app);
    } catch (fallbackError) {
      console.error("Critical error: Firestore failed to initialize:", fallbackError);
      throw fallbackError;
    }
  }
}

export const db = dbInstance;

export const auth = getAuth(app);

const SECONDARY_APP_NAME = 'admin-user-provisioning';

/**
 * Returns an isolated Firebase Auth instance on a secondary FirebaseApp so an Admin
 * can create or update username/password user credentials without affecting their own session.
 */
export function getSecondaryAuth() {
  const existing = getApps().find((a) => a.name === SECONDARY_APP_NAME);
  const secondaryApp = existing || initializeApp(firebaseConfig, SECONDARY_APP_NAME);
  return getAuth(secondaryApp);
}

