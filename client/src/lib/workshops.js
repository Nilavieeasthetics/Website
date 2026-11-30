import { STUDIO } from './studio';

export const STATUS_LABELS = {
  upcoming: 'Upcoming',
  registration_open: 'Registration Open',
  filling_fast: 'Filling Fast',
  fully_booked: 'Fully Booked',
  registration_closed: 'Registration Closed',
  completed: 'Completed'
};

export const REG_STATUS_LABELS = {
  new: 'New Enquiry',
  pending: 'Pending Confirmation',
  contacted: 'Contacted',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled'
};

export const formatPrice = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

// "2027-03-10" -> "Wed, 10 Mar 2027"
export function formatDate(iso, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-IN', opts);
}

// "13:00" -> "1:00 PM"
export function formatTime(t) {
  if (!/^\d{2}:\d{2}$/.test(t || '')) return '';
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

export const formatTimeRange = (start, end) => [formatTime(start), formatTime(end)].filter(Boolean).join(' – ');

export function workshopEnquiryMessage(w) {
  return `Hello ${STUDIO.name}, I would like to know more about the workshop "${w.title}". Please share the details.`;
}

// Message the admin sends to a participant; the admin can edit it before sending.
export function registrationReplyMessage(reg, workshopTitle) {
  const first = String(reg.participantName || '').trim().split(/\s+/)[0] || 'there';
  return [
    `Hello ${first}!`,
    '',
    `Thank you for registering for ${workshopTitle || reg.workshopTitle} at ${STUDIO.name} – ${STUDIO.tagline}.`,
    '',
    'We have received your registration request.',
    '',
    'Our team will share the registration confirmation and further workshop details with you shortly.',
    '',
    `Thank you for choosing ${STUDIO.name}!`
  ].join('\n');
}
