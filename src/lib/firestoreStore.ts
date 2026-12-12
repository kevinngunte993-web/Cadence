import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db } from './googleAuth';
import type {
  MissionRecord,
  PaymentRecord,
  PreferredAiTier,
  WalletSummary,
  WorkspaceService,
} from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export interface StoredUserAccountSnapshot {
  walletToken: string;
  preferredTier: PreferredAiTier;
  trialClaimed: boolean;
}

export async function readUserAccountSnapshot(
  uid: string
): Promise<StoredUserAccountSnapshot | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      walletToken: typeof data.walletToken === 'string' ? data.walletToken : '',
      preferredTier:
        data.preferredTier === 'open_source' || data.preferredTier === 'pro'
          ? data.preferredTier
          : 'auto',
      trialClaimed: Boolean(data.trialClaimed),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function persistWalletToFirestore(
  user: User,
  wallet: WalletSummary
): Promise<void> {
  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  const displayName = (user.displayName || '').slice(0, 120);

  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        uid: user.uid,
        email: (user.email || wallet.email).slice(0, 320),
        displayName,
        role: wallet.role,
        accountPaid: wallet.accountPaid,
        planId: wallet.planId,
        trialClaimed: Boolean(wallet.trialClaimed),
        creditsBalance: wallet.creditsBalance,
        totalCreditsPurchased: wallet.totalCreditsPurchased,
        totalCreditsSpent: wallet.totalCreditsSpent,
        walletToken: wallet.walletToken.slice(0, 8192),
        preferredTier: wallet.preferredTier,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        displayName,
        accountPaid: wallet.accountPaid,
        planId: wallet.planId,
        trialClaimed: Boolean(wallet.trialClaimed),
        creditsBalance: wallet.creditsBalance,
        totalCreditsPurchased: wallet.totalCreditsPurchased,
        totalCreditsSpent: wallet.totalCreditsSpent,
        walletToken: wallet.walletToken.slice(0, 8192),
        preferredTier: wallet.preferredTier,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function timestampToIso(val: unknown): string {
  if (val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function recordMissionInFirestore(
  uid: string,
  mission: Omit<MissionRecord, 'createdAt'>
): Promise<void> {
  const safeId = mission.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/missions/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'missions', safeId), {
      id: safeId,
      ownerId: uid,
      promptSummary: mission.promptSummary.slice(0, 500),
      modelUsed: mission.modelUsed.slice(0, 120),
      providerType: mission.providerType,
      tier: mission.tier,
      creditsCharged: mission.creditsCharged,
      status: mission.status,
      services: mission.services.slice(0, 6),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function recordPaymentInFirestore(
  uid: string,
  payment: Omit<PaymentRecord, 'createdAt'>
): Promise<void> {
  const safeId = payment.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/payments/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'payments', safeId), {
      id: safeId,
      ownerId: uid,
      stripeSessionId: payment.stripeSessionId.slice(0, 200),
      packId: payment.packId,
      amountEur: payment.amountEur,
      creditsGranted: payment.creditsGranted,
      status: 'paid',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserMissions(uid: string): Promise<MissionRecord[]> {
  const path = `users/${uid}/missions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'missions'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    const rows: MissionRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || uid),
        promptSummary: String(data.promptSummary || ''),
        modelUsed: String(data.modelUsed || ''),
        providerType: data.providerType === 'open_source' ? 'open_source' : 'gemini',
        tier: data.tier === 'pro' ? 'pro' : 'standard',
        creditsCharged: Number(data.creditsCharged || 0),
        status:
          data.status === 'pending_confirmation' || data.status === 'failed'
            ? data.status
            : 'completed',
        services: Array.isArray(data.services)
          ? (data.services.slice(0, 6) as WorkspaceService[])
          : [],
        createdAt: timestampToIso(data.createdAt),
      };
    });
    return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listUserPayments(uid: string): Promise<PaymentRecord[]> {
  const path = `users/${uid}/payments`;
  try {
    const q = query(
      collection(db, 'users', uid, 'payments'),
      where('ownerId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    const rows: PaymentRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || uid),
        stripeSessionId: String(data.stripeSessionId || ''),
        packId:
          data.packId === 'builder' || data.packId === 'studio' || data.packId === 'owner'
            ? data.packId
            : 'starter',
        amountEur: Number(data.amountEur || 0),
        creditsGranted: Number(data.creditsGranted || 0),
        status: 'paid',
        createdAt: timestampToIso(data.createdAt),
      };
    });
    return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
