import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Ensure Firebase Auth persists across browser reloads and sessions without reactivation
void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback to default persistence if storage is restricted
});

export async function getFirebaseIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken();
}

function createGoogleProvider(selectAccount = false, loginHint?: string): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  const params: Record<string, string> = {};
  if (selectAccount) {
    params.prompt = 'select_account';
  }
  if (loginHint) {
    params.login_hint = loginHint;
  }
  if (Object.keys(params).length > 0) {
    provider.setCustomParameters(params);
  }
  return provider;
}

export const initAuth = (onAuthChange: (user: User | null) => void) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    onAuthChange(user);
  });
};

export const googleSignIn = async (
  selectAccount = false,
  loginHint?: string
): Promise<{ user: User }> => {
  const hint = loginHint || auth.currentUser?.email || undefined;
  const provider = createGoogleProvider(selectAccount, hint);
  const result = await signInWithPopup(auth, provider);
  return { user: result.user };
};

export const logoutGoogle = async (): Promise<void> => {
  await auth.signOut();
};
