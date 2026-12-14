import mongoose from 'mongoose';

const formFieldSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true, maxlength: 160 },
    type: {
      type: String,
      enum: ['text', 'textarea', 'email', 'tel', 'number', 'date', 'select', 'radio', 'checkbox', 'image'],
      default: 'text'
    },
    placeholder: { type: String, default: '', trim: true, maxlength: 200 },
    helperText: { type: String, default: '', trim: true, maxlength: 300 },
    required: { type: Boolean, default: false },
    options: { type: [String], default: [] },
    imageUrl: { type: String, default: '' }
  },
  { _id: false }
);

const registrationFormSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true, index: true },
    title: { type: String, default: 'Registration Form', trim: true, maxlength: 160 },
    subtitle: {
      type: String,
      default: 'Complete the form below to register with Nilaviee Aesthetics & Beauty Studio.',
      trim: true,
      maxlength: 1200
    },
    bannerImage: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    closedMessage: {
      type: String,
      default: 'Registrations are currently closed. Please contact the studio for updates.',
      trim: true,
      maxlength: 500
    },
    submitButtonText: { type: String, default: 'Submit Registration', trim: true, maxlength: 60 },
    successMessage: {
      type: String,
      default: 'Thank you! Your registration has been received. Our studio team will reach out shortly.',
      trim: true,
      maxlength: 600
    },
    payment: {
      enabled: { type: Boolean, default: false },
      title: { type: String, default: 'Payment & QR Verification', trim: true, maxlength: 140 },
      instructions: {
        type: String,
        default: 'Scan the QR code below with any UPI app to pay the registration fee, then upload your payment screenshot.',
        trim: true,
        maxlength: 800
      },
      upiId: { type: String, default: '', trim: true, maxlength: 120 },
      amountLabel: { type: String, default: '', trim: true, maxlength: 80 },
      qrImage: { type: String, default: '' },
      allowScreenshot: { type: Boolean, default: true },
      requireScreenshot: { type: Boolean, default: false },
      screenshotLabel: { type: String, default: 'Upload Payment Screenshot', trim: true, maxlength: 140 }
    },
    fields: {
      type: [formFieldSchema],
      default: () => [
        {
          id: 'full_name',
          label: 'Full Name',
          type: 'text',
          placeholder: 'Enter your full name',
          helperText: '',
          required: true,
          options: [],
          imageUrl: ''
        },
        {
          id: 'phone',
          label: 'Phone / WhatsApp Number',
          type: 'tel',
          placeholder: '+91 98765 43210',
          helperText: '',
          required: true,
          options: [],
          imageUrl: ''
        },
        {
          id: 'email',
          label: 'Email Address',
          type: 'email',
          placeholder: 'you@example.com',
          helperText: '',
          required: false,
          options: [],
          imageUrl: ''
        }
      ]
    }
  },
  { timestamps: true }
);

const answerEntrySchema = new mongoose.Schema(
  {
    fieldId: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, default: 'text' },
    value: { type: mongoose.Schema.Types.Mixed, default: '' }
  },
  { _id: false }
);

const registrationSubmissionSchema = new mongoose.Schema(
  {
    formKey: { type: String, default: 'default', index: true },
    answers: { type: [answerEntrySchema], default: [] },
    paymentScreenshot: { type: String, default: '' },
    status: {
      type: String,
      enum: ['new', 'verified', 'contacted'],
      default: 'new'
    },
    notes: { type: String, default: '', trim: true, maxlength: 500 }
  },
  { timestamps: true }
);

export const RegistrationForm =
  mongoose.models.RegistrationForm || mongoose.model('RegistrationForm', registrationFormSchema);

export const RegistrationSubmission =
  mongoose.models.RegistrationSubmission ||
  mongoose.model('RegistrationSubmission', registrationSubmissionSchema);
