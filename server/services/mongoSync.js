import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Settings from '../models/settings.js';
import UserModel from '../models/user.js';
import { getOfficialAdminEmail } from '../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = path.join(__dirname, '..', 'data', 'nilavi_db.json');

let seededOnce = false;

/**
 * Initializes and syncs initial data from nilavi_db.json and ensures the
 * official studio administrator email from .env exists in MongoDB.
 */
export async function seedMongoFromLocalData() {
  if (seededOnce) return;
  syncedCheck: try {
    const officialEmail = getOfficialAdminEmail();
    const existingSettingsCount = await Settings.estimatedDocumentCount();

    if (existingSettingsCount === 0 && fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const data = JSON.parse(raw);

      if (data.siteSettings) {
        console.log('📦 Initializing default siteSettings into MongoDB...');
        await Settings.create(data.siteSettings);
        console.log('✅ siteSettings successfully saved in MongoDB!');
      }
    }

    // Ensure official admin user from .env exists in MongoDB
    if (officialEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(officialEmail)) {
      await UserModel.updateOne(
        { email: officialEmail },
        {
          $setOnInsert: {
            email: officialEmail,
            name: 'Nilaviee Official Admin',
            role: 'SUPER_ADMIN',
            isVerified: true,
            isActive: true
          }
        },
        { upsert: true }
      );

      // Ensure websiteDetails.email is populated with official studio email when blank
      await Settings.updateOne(
        {
          $or: [
            { 'websiteDetails.email': { $exists: false } },
            { 'websiteDetails.email': '' },
            { 'websiteDetails.email': null }
          ]
        },
        { $set: { 'websiteDetails.email': officialEmail } }
      );
    }

    seededOnce = true;
    console.log('🚀 All studio and CRM data is fully synchronized and powered by MongoDB.');
  } catch (err) {
    console.warn('⚠️ Notice during MongoDB startup check:', err.message);
    break syncedCheck;
  }
}
