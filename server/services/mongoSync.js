import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Settings from '../models/settings.js';
import UserModel from '../models/user.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = path.join(__dirname, '..', 'data', 'nilavi_db.json');

export const OFFICIAL_ADMIN_EMAIL = 'nilavieeastheticisandbeautystu@gmail.com';

/**
 * Initializes and syncs initial data from nilavi_db.json and ensures the
 * official studio administrator email exists in MongoDB.
 */
export async function seedMongoFromLocalData() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const data = JSON.parse(raw);

      const existingSettings = await Settings.findOne();
      if (!existingSettings && data.siteSettings) {
        console.log('📦 Initializing default siteSettings into MongoDB...');
        await Settings.create(data.siteSettings);
        console.log('✅ siteSettings successfully saved in MongoDB!');
      }
    }

    // Ensure official admin user exists in MongoDB
    await UserModel.updateOne(
      { email: OFFICIAL_ADMIN_EMAIL },
      {
        $setOnInsert: {
          email: OFFICIAL_ADMIN_EMAIL,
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
      { $set: { 'websiteDetails.email': OFFICIAL_ADMIN_EMAIL } }
    );

    console.log('🚀 All studio and CRM data is fully synchronized and powered by MongoDB.');
  } catch (err) {
    console.warn('⚠️ Notice during MongoDB startup check:', err.message);
  }
}
