"use client";

/**
 * Auth context for the PWA dashboard.
 *
 * After sign-in, the user's ID token is inspected for the tenant_id
 * and role custom claims minted by the backend provisioning flow
 * (FTLD 1.3.2). Accounts without valid claims are rejected — they
 * were not created through the invite-only pipeline.
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { getFirebaseAuth, ensureAuthSessionPersistence } from "./firebase";
import { recordLoginAudit } from "./api";

export type UserRole = "Admin" | "Agent";

export interface SessionClaims {
  tenantId: string;
  role: UserRole;
}

interface AuthContextValue {
  user: User | null;
  claims: SessionClaims | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Generic message per SAD Section 4 — never reveal why login failed. */
export const GENERIC_LOGIN_ERROR = "Invalid email or password.";

async function readClaims(user: User): Promise<SessionClaims | null> {
  const tokenResult = await user.getIdTokenResult();
  const tenantId = tokenResult.claims.tenant_id;
  const role = tokenResult.claims.role;
  if (
    typeof tenantId === "string" &&
    tenantId.length > 0 &&
    (role === "Admin" || role === "Agent")
  ) {
    return { tenantId, role };
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [claims, setClaims] = useState<SessionClaims | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    async function initAuthListener() {
      const auth = getFirebaseAuth();
      await ensureAuthSessionPersistence();
      if (cancelled) return;

      unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        if (!firebaseUser) {
          setUser(null);
          setClaims(null);
          setLoading(false);
          return;
        }
        const sessionClaims = await readClaims(firebaseUser);
        if (!sessionClaims) {
          // Account exists but was not provisioned through the
          // invite-only pipeline — refuse the session.
          await firebaseSignOut(auth);
          setUser(null);
          setClaims(null);
          setLoading(false);
          return;
        }
        setUser(firebaseUser);
        setClaims(sessionClaims);
        setLoading(false);
      });
    }

    void initAuthListener();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  async function signIn(email: string, password: string): Promise<void> {
    const auth = getFirebaseAuth();
    try {
      await ensureAuthSessionPersistence();
      await signInWithEmailAndPassword(auth, email, password);
      // Best-effort audit trail — login must not fail if the backend
      // is unreachable (FTLD 15.3.1).
      try {
        await recordLoginAudit();
      } catch {
        /* audit logging is non-blocking */
      }
    } catch {
      // Collapse every failure (wrong password, unknown email,
      // disabled account, rate limit) into one generic message so
      // account existence is never exposed (FTLD 1.3.4).
      throw new Error(GENERIC_LOGIN_ERROR);
    }
  }

  async function signOut(): Promise<void> {
    await firebaseSignOut(getFirebaseAuth());
  }

  return (
    <AuthContext.Provider value={{ user, claims, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
