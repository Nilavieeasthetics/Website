import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config();

let authInstance = null;
let hasAdminCredential = false;

async function initFirebaseAuth() {
  if (authInstance) return authInstance;

  try {
    const { getApps, initializeApp, cert } = await import('firebase-admin/app');
    const { getAuth } = await import('firebase-admin/auth');

    const existingApps = getApps();
    let app;

    if (existingApps.length > 0) {
      app = existingApps[0];
    } else {
      const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'nilaviee';
      const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

      if (serviceAccountRaw && serviceAccountRaw.trim().startsWith('{')) {
        const serviceAccount = JSON.parse(serviceAccountRaw);
        hasAdminCredential = true;
        app = initializeApp({
          credential: cert(serviceAccount),
          projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id || projectId
        });
      } else if (serviceAccountRaw && fs.existsSync(serviceAccountRaw)) {
        const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountRaw, 'utf8'));
        hasAdminCredential = true;
        app = initializeApp({
          credential: cert(serviceAccount),
          projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id || projectId
        });
      } else if (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
        hasAdminCredential = true;
        app = initializeApp({
          credential: cert({
            projectId,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
          }),
          projectId
        });
      } else {
        app = initializeApp({ projectId });
      }
    }

    authInstance = getAuth(app);
    return authInstance;
  } catch (error) {
    console.error('⚠️ Firebase Admin initialization notice:', error.message);
    return null;
  }
}

/**
 * Cryptographically verifies a Firebase ID token.
 * Prevents spoofing, tampering, and expired sessions.
 * @param {string} idToken
 */
export async function verifyFirebaseIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing or invalid token format');
  }
  const auth = await initFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth not available');
  }
  return await auth.verifyIdToken(idToken.trim());
}

/**
 * Updates (or creates) a Firebase user's password when Firebase Admin service-account credentials are configured.
 */
export async function updateFirebaseUserPassword(email, newPassword) {
  const auth = await initFirebaseAuth();
  if (!auth || !hasAdminCredential) {
    return { updated: false, reason: 'Firebase service account credentials are not configured.' };
  }
  try {
    const existing = await auth.getUserByEmail(email);
    await auth.updateUser(existing.uid, { password: newPassword });
    return { updated: true, uid: existing.uid };
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      const created = await auth.createUser({ email, password: newPassword, emailVerified: true });
      return { updated: true, uid: created.uid };
    }
    console.warn('⚠️ Could not sync password to Firebase Auth:', err.message);
    return { updated: false, reason: err.message };
  }
}

export default { verifyFirebaseIdToken, updateFirebaseUserPassword };
