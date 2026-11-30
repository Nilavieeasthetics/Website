import mongoose from 'mongoose';

export const WORKSHOP_STATUSES = ['upcoming', 'registration_open', 'registration_closed', 'completed'];
export const REGISTRATION_STATUSES = ['new', 'pending', 'contacted', 'confirmed', 'cancelled'];

const moduleSchema = new mongoose.Schema({
  title: { type: String, trim: true, default: '' },
  description: { type: String, default: '' },
  image: { type: String, default: '' }
}, { _id: false });

const faqSchema = new mongoose.Schema({
  q: { type: String, trim: true, default: '' },
  a: { type: String, default: '' }
}, { _id: false });

const workshopSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, index: true, trim: true, lowercase: true },
  title: { type: String, required: true, trim: true },
  category: { type: String, default: '', trim: true },
  shortDescription: { type: String, default: '' },
  description: { type: String, default: '' },
  coverImage: { type: String, default: '' },
  galleryImages: { type: [String], default: [] },

  // Dates are stored as YYYY-MM-DD and times as HH:MM (same convention as bookings)
  date: { type: String, default: '' },
  startTime: { type: String, default: '' },
  endTime: { type: String, default: '' },
  duration: { type: String, default: '' },
  registrationDeadline: { type: String, default: '' },

  deliveryType: { type: String, enum: ['offline', 'online'], default: 'offline' },
  venue: {
    name: { type: String, default: '' },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    mapsUrl: { type: String, default: '' }
  },
  // PRIVATE: meetingLink and joiningInstructions never leave the admin API.
  online: {
    platform: { type: String, default: '' },
    sessionInfo: { type: String, default: '' },
    joiningInstructions: { type: String, default: '' },
    meetingLink: { type: String, default: '' }
  },

  fee: { type: Number, default: 0, min: 0 },
  offerFee: { type: Number, default: 0, min: 0 },
  earlyBirdFee: { type: Number, default: 0, min: 0 },
  earlyBirdUntil: { type: String, default: '' },

  maxParticipants: { type: Number, default: 0, min: 0 }, // 0 = unlimited
  seatsTaken: { type: Number, default: 0, min: 0 },
  showSeats: { type: Boolean, default: false },

  learningModules: { type: [moduleSchema], default: [] },
  requirements: { type: [String], default: [] },
  highlights: { type: [String], default: [] },
  inclusions: { type: [String], default: [] },
  faqs: { type: [faqSchema], default: [] },

  status: { type: String, enum: WORKSHOP_STATUSES, default: 'upcoming' },
  published: { type: Boolean, default: false },
  featured: { type: Boolean, default: false }
}, { timestamps: true });

workshopSchema.index({ published: 1, date: 1 });

export const Workshop = mongoose.models.Workshop || mongoose.model('Workshop', workshopSchema);

const registrationSchema = new mongoose.Schema({
  workshopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workshop', required: true, index: true },
  workshopTitle: { type: String, default: '' },
  participantName: { type: String, required: true, trim: true },
  whatsappNumber: { type: String, required: true, trim: true },
  email: { type: String, default: '', trim: true },
  additionalMessage: { type: String, default: '' },
  registrationStatus: { type: String, enum: REGISTRATION_STATUSES, default: 'new', index: true },
  registeredAt: { type: Date, default: Date.now },
  contactedAt: { type: Date, default: null },
  confirmedAt: { type: Date, default: null },
  adminNotes: { type: String, default: '' },
  // Set while the registration is active (not cancelled); the unique index makes
  // double submissions impossible even under concurrent requests.
  dupKey: { type: String }
}, { timestamps: true });

registrationSchema.index({ dupKey: 1 }, { unique: true, partialFilterExpression: { dupKey: { $type: 'string' } } });

export const WorkshopRegistration = mongoose.models.WorkshopRegistration || mongoose.model('WorkshopRegistration', registrationSchema);
export default Workshop;
