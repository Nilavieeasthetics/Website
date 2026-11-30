import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

import mongoose from 'mongoose';
import { uploadToCloudinary } from '../server/config/cloudinary.js';

async function migrate() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB Atlas');
  const coll = mongoose.connection.collection('settings');
  const doc = await coll.findOne();
  if (doc && doc.servicesImages) {
    let updated = false;
    for (const [k, v] of Object.entries(doc.servicesImages)) {
      if (typeof v === 'string' && v.startsWith('data:image/')) {
        console.log(`Found base64 image in servicesImages.${k}. Uploading to Cloudinary...`);
        const url = await uploadToCloudinary(v, 'nilavi/categories');
        console.log(`Uploaded to Cloudinary: ${url}`);
        doc.servicesImages[k] = url;
        updated = true;
      }
    }
    if (updated) {
      await coll.updateOne({ _id: doc._id }, { $set: { servicesImages: doc.servicesImages } });
      console.log('✅ Successfully updated MongoDB with Cloudinary URLs!');
    } else {
      console.log('All images are already Cloudinary URLs.');
    }
  }
  await mongoose.disconnect();
}
migrate().catch(console.error);
