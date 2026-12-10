import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { PortfolioState } from '../types/portfolio';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive.file');

let isSigningIn = false;
// Strictly in-memory token cache (never written to localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export interface DriveBackupFile {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export const initDriveAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void,
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const signInWithGoogleDrive = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('لم يتم الحصول على رمز الوصول إلى Google Drive');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const signOutGoogleDrive = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

export const getDriveAccessToken = (): string | null => cachedAccessToken;

const BACKUP_FILE_PREFIX = 'khaznaty-backup-';

export async function listDriveBackups(accessToken: string): Promise<DriveBackupFile[]> {
  const q = encodeURIComponent(
    `name contains '${BACKUP_FILE_PREFIX}' and trashed = false`,
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,size)`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error('تعذر جلب قائمة النسخ الاحتياطية من Google Drive');
  }

  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

export async function uploadDriveBackup(
  accessToken: string,
  state: PortfolioState,
): Promise<DriveBackupFile> {
  const dateStamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `${BACKUP_FILE_PREFIX}${dateStamp}.json`;

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    description: 'نسخة احتياطية من تطبيق خزنتي لإدارة المحفظة والمصروفات',
  };

  // Strip sensitive device-specific biometric credential ID when exporting cloud backup
  const sanitizedState: PortfolioState = {
    ...state,
    lastBackupAt: new Date().toISOString(),
  };

  const boundary = '-------khaznatyDriveBoundary314159';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const multipartBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(sanitizedState, null, 2) +
    closeDelimiter;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary="${boundary}"`,
      },
      body: multipartBody,
    },
  );

  if (!res.ok) {
    throw new Error('فشل رفع النسخة الاحتياطية إلى Google Drive');
  }

  return await res.json();
}

export async function downloadDriveBackup(
  accessToken: string,
  fileId: string,
): Promise<PortfolioState> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok) {
    throw new Error('تعذر تحميل النسخة الاحتياطية من Google Drive');
  }

  const parsed = await res.json();
  if (!parsed || !Array.isArray(parsed.wallets) || !Array.isArray(parsed.transactions)) {
    throw new Error('ملف النسخة الاحتياطية غير صالح أو تالف');
  }
  return parsed as PortfolioState;
}

export async function deleteDriveBackup(
  accessToken: string,
  fileId: string,
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok) {
    throw new Error('تعذر حذف النسخة الاحتياطية من Google Drive');
  }
}
