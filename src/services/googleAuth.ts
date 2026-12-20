import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'] as const;

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account',
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export type GoogleSignInResult =
  | { ok: true; user: User; accessToken: string }
  | { ok: false; code: string; message: string };

export const googleSignIn = async (): Promise<GoogleSignInResult> => {
  if (isSigningIn) {
    return {
      ok: false,
      code: 'auth/in-progress',
      message: 'A Google sign-in window is already open.',
    };
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      return {
        ok: false,
        code: 'auth/missing-token',
        message: 'Google sign-in completed without a Sheets access token. Please try again.',
      };
    }

    cachedAccessToken = credential.accessToken;
    return { ok: true, user: result.user, accessToken: cachedAccessToken };
  } catch (error: unknown) {
    const firebaseCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';

    if (
      firebaseCode === 'auth/popup-closed-by-user' ||
      firebaseCode === 'auth/cancelled-popup-request'
    ) {
      return {
        ok: false,
        code: firebaseCode,
        message: 'Sign-in pop-up was closed before finishing. Click "Sign in with Google" to try again.',
      };
    }

    if (firebaseCode === 'auth/popup-blocked') {
      return {
        ok: false,
        code: firebaseCode,
        message: 'Your browser blocked the Google sign-in pop-up. Please allow pop-ups and try again.',
      };
    }

    const fallbackMessage =
      error instanceof Error
        ? error.message
        : 'Unable to complete Google sign-in. Please try again.';

    return {
      ok: false,
      code: firebaseCode || 'auth/unknown',
      message: fallbackMessage,
    };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logout = async () => {
  cachedAccessToken = null;
  await auth.signOut();
};
