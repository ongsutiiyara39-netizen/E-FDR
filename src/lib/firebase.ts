import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  runTransaction,
  serverTimestamp,
  addDoc,
  collection,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const ACCOUNTANT_EMAIL = 'ongsutiiyara39@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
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

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'site_settings', 'public'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Connexion Firebase hors ligne — vérifiez la configuration.');
      return false;
    }
    return true;
  }
}

export function isValidFirestoreId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export async function generateSequentialNumber(
  counterType: 'invoices' | 'quotes',
  prefix: string
): Promise<string> {
  const year = new Date().getFullYear();
  const counterId = `${counterType}_${year}`;
  const counterRef = doc(db, 'counters', counterId);
  try {
    const nextSeq = await runTransaction(db, async (tx) => {
      const snap = await tx.get(counterRef);
      const currentSeq = snap.exists() ? Number(snap.data().seq || 0) : 0;
      const updatedSeq = currentSeq + 1;
      tx.set(
        counterRef,
        {
          year,
          seq: updatedSeq,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return updatedSeq;
    });
    return `${prefix}-${year}-${String(nextSeq).padStart(4, '0')}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `counters/${counterId}`);
  }
}

export async function logAuditEvent(
  action: string,
  entityType: string,
  summary: string,
  entityId?: string
): Promise<void> {
  const email = auth.currentUser?.email;
  if (!email) return;
  try {
    await addDoc(collection(db, 'audit_logs'), {
      action: action.slice(0, 100),
      entityType: entityType.slice(0, 60),
      ...(entityId ? { entityId: entityId.slice(0, 128) } : {}),
      summary: summary.slice(0, 600),
      actorEmail: email.slice(0, 120),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Audit log write warning:', error);
  }
}
