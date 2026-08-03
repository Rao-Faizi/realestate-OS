/**
 * Firebase client initialization for this instance.
 *
 * All values come from per-instance environment configuration
 * (Zero-Hardcoding Mandate, TAD Section 5). NEXT_PUBLIC_* keys are
 * public client identifiers — security is enforced by Firestore
 * Security Rules and Firebase Auth, never by hiding these values.
 */

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, setPersistence, browserSessionPersistence, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";

function sanitizeEnv(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/^['"]|['"]$/g, "");
}

function resolveStorageBucket(projectId: string | undefined): string | undefined {
  const fromEnv = sanitizeEnv(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET);
  if (fromEnv) return fromEnv;
  if (projectId) return `${projectId}.firebasestorage.app`;
  return undefined;
}

const firebaseConfig = {
  apiKey: sanitizeEnv(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
  authDomain: sanitizeEnv(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
  projectId: sanitizeEnv(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
  storageBucket: resolveStorageBucket(sanitizeEnv(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)),
  messagingSenderId: sanitizeEnv(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  appId: sanitizeEnv(process.env.NEXT_PUBLIC_FIREBASE_APP_ID),
};

const useEmulators = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let auth: Auth | undefined;
let authPersistencePromise: Promise<void> | null = null;
let storage: FirebaseStorage | undefined;

function assertConfig(): void {
  if (!firebaseConfig.apiKey || !firebaseConfig.authDomain || !firebaseConfig.projectId) {
    throw new Error(
      "Missing Firebase configuration. Copy frontend/.env.local.example to " +
        "frontend/.env.local and fill in this instance's Firebase values."
    );
  }
}

function initFirebaseApp(): FirebaseApp | null {
  if (!firebaseConfig.projectId) return null;
  if (cachedApp) return cachedApp;

  assertConfig();
  cachedApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  return cachedApp;
}

function initFirestore(): Firestore | null {
  if (cachedDb) return cachedDb;
  if (typeof window === "undefined") return null;
  if (!firebaseConfig.projectId) return null;

  try {
    const app = initFirebaseApp();
    if (!app) return null;

    cachedDb = getFirestore(app);
    if (useEmulators) {
      connectFirestoreEmulator(cachedDb, "localhost", 8080);
    }
    return cachedDb;
  } catch {
    return null;
  }
}

// Prevent initialization crash if env variables are missing during build/SSR.
export const db: Firestore | null = initFirestore();

/** Returns the shared Firestore instance — always a real Firestore object, never a Proxy. */
export function getDb(): Firestore {
  const instance = initFirestore();
  if (!instance) {
    throw new Error(
      "Missing Firebase configuration. Copy frontend/.env.local.example to " +
        "frontend/.env.local and fill in this instance's Firebase values."
    );
  }
  return instance;
}

export function getFirebaseAppInstance(): FirebaseApp {
  const app = initFirebaseApp();
  if (!app) {
    throw new Error(
      "Firebase is not configured. Set NEXT_PUBLIC_FIREBASE_* values in frontend/.env.local."
    );
  }
  return app;
}

/** Resolve the default Storage bucket (env var or `{projectId}.firebasestorage.app`). */
export function getStorageBucket(): string {
  const bucket = firebaseConfig.storageBucket;
  if (bucket) return bucket;
  throw new Error(
    "Missing Firebase Storage bucket. Set NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET in " +
      "frontend/.env.local (e.g. your-project-id.firebasestorage.app) and restart the dev server."
  );
}

export function getFirebaseAuth(): Auth {
  if (!auth) {
    auth = getAuth(getFirebaseAppInstance());
    if (useEmulators && typeof window !== "undefined") {
      connectAuthEmulator(auth, "http://localhost:9099", { disableWarnings: true });
    }
  }
  return auth;
}

/**
 * Binds Auth to the current browser tab session only. Survives in-tab
 * refresh (F5); cleared when the tab/window closes. New tabs require login.
 */
export function ensureAuthSessionPersistence(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }
  if (!authPersistencePromise) {
    authPersistencePromise = setPersistence(getFirebaseAuth(), browserSessionPersistence);
  }
  return authPersistencePromise;
}

/** Firebase Storage — bucket URL passed explicitly so uploads work even if the
 *  app singleton was created before storageBucket was added to env config. */
export function getFirebaseStorage(): FirebaseStorage {
  if (!storage) {
    const bucket = getStorageBucket();
    storage = getStorage(getFirebaseAppInstance(), `gs://${bucket}`);
    if (useEmulators && typeof window !== "undefined") {
      connectStorageEmulator(storage, "localhost", 9199);
    }
  }
  return storage;
}
