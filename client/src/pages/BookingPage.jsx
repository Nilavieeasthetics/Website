import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  ShieldCheck,
  User,
  Phone,
  Mail,
  FileText
} from 'lucide-react';
import WhatsAppIcon from '../components/WhatsAppIcon';
import { optimizeImage } from '../lib/img';
import { readCachedSettings, readCachedServices, fetchSettings, fetchServices } from '../lib/siteCache';

const timeSlots = [
  { label: '9:30 AM', period: 'Morning' },
  { label: '10:30 AM', period: 'Morning' },
  { label: '11:30 AM', period: 'Morning' },
  { label: '12:30 PM', period: 'Afternoon' },
  { label: '1:30 PM', period: 'Afternoon' },
  { label: '2:30 PM', period: 'Afternoon' },
  { label: '3:30 PM', period: 'Afternoon' },
  { label: '4:30 PM', period: 'Evening' },
  { label: '5:30 PM', period: 'Evening' },
  { label: '6:30 PM', period: 'Evening' },
  { label: '7:30 PM', period: 'Evening' },
  { label: '8:30 PM', period: 'Evening' }
];

import { bookingRequestMessage, formatDate, waLink } from '../lib/whatsapp';

export default function BookingPage({
  onNavigate,
  initialServiceId = null,
  whatsappNumber = import.meta.env.VITE_WHATSAPP_NUMBER || '916383643060',
  serviceCategories: propServiceCategories = null,
  servicesImages: propServicesImages = {}
}) {
  const mapServices = (list) => (Array.isArray(list) ? list : []).map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category || '',
    dur: s.dur || s.duration || '60 min',
    price: Number(s.price) || 0,
    desc: s.description || 'Personalized treatment with our studio specialists.',
    image: s.image || ''
  }));

  const [services, setServices] = useState(() => mapServices(readCachedServices()));

  const [siteCategories, setSiteCategories] = useState(() => (
    Array.isArray(propServiceCategories) && propServiceCategories.length > 0
      ? propServiceCategories
      : (readCachedSettings()?.serviceCategories || [])
  ));

  useEffect(() => {
    if (Array.isArray(propServiceCategories) && propServiceCategories.length > 0) {
      setSiteCategories(propServiceCategories);
    } else {
      fetchSettings().then((data) => {
        if (data && Array.isArray(data.serviceCategories)) {
          setSiteCategories(data.serviceCategories);
        }
      });
    }
  }, [propServiceCategories]);

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [takenSlots, setTakenSlots] = useState([]);

  const [customerDetails, setCustomerDetails] = useState({
    name: '',
    phone: '',
    email: '',
    notes: ''
  });

  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [bookingError, setBookingError] = useState('');

  // Fetch dynamic services from shared cache
  useEffect(() => {
    fetchServices().then((data) => {
      if (Array.isArray(data)) setServices(mapServices(data));
    });
  }, []);

  // Pre-select service from URL param or props
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const svcParam = initialServiceId || params.get('service');
    if (svcParam && services.length > 0) {
      const match = services.find(s => s.id === svcParam);
      if (match) {
        setSelectedService(match);
      }
    }
  }, [initialServiceId, services]);

  // Load the slots already taken on the chosen day so they can't be picked twice
  const loadAvailability = (iso) => {
    if (!iso) return;
    fetch(`/api/bookings/availability?date=${iso}`)
      .then(r => r.json())
      .then(res => {
        const taken = res.success && Array.isArray(res.taken) ? res.taken : [];
        setTakenSlots(taken);
        setSelectedTime(prev => (taken.includes(prev) ? '' : prev));
      })
      .catch(() => setTakenSlots([]));
  };

  useEffect(() => {
    setTakenSlots([]);
    if (selectedDate?.iso) loadAvailability(selectedDate.iso);
  }, [selectedDate?.iso]);

  // Generate 14 selectable days starting tomorrow/today
  const availableDays = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const isMonday = false; // Open every day
      days.push({
        dateObj: d,
        iso,
        dayNum: d.getDate(),
        weekday: i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
        month: d.toLocaleDateString('en-IN', { month: 'short' }),
        isClosed: isMonday,
        closedReason: isMonday ? 'Closed (Sanitation)' : null
      });
    }
    return days;
  }, []);

  const fmtCurrency = (n) => (Number(n) === 0 ? 'Free' : `₹${(n || 0).toLocaleString('en-IN')}`);

  // Unified dynamic category pills: strictly studio categories registered in settings/DB
  const categoryTabs = useMemo(() => {
    const tabs = [{ id: 'all', name: 'All' }];
    const seen = new Set(['all']);

    // From studio configured categories in settings/DB only
    if (Array.isArray(siteCategories) && siteCategories.length > 0) {
      siteCategories.forEach(cat => {
        const idKey = (cat.id || '').toLowerCase().trim();
        if (idKey && !seen.has(idKey)) {
          seen.add(idKey);
          tabs.push({
            id: cat.id,
            name: cat.name || cat.id,
            image: cat.image
          });
        }
      });
    }

    return tabs;
  }, [siteCategories]);

  const resolveServiceImage = (svc) => {
    if (svc.image) return svc.image;
    const sCat = (svc.category || '').toLowerCase().trim();
    const catObj = categoryTabs.find(
      c => c.id?.toLowerCase() === sCat || c.name?.toLowerCase() === sCat
    );
    if (catObj?.image) return catObj.image;
    if (propServicesImages && propServicesImages[svc.category]) return propServicesImages[svc.category];
    if (propServicesImages && propServicesImages[sCat]) return propServicesImages[sCat];
    return null;
  };

  const filteredServices = useMemo(() => {
    if (categoryFilter === 'all') return services;

    const filterLower = categoryFilter.toLowerCase().trim();
    const matchingTab = categoryTabs.find(
      t => t.id?.toLowerCase() === filterLower || t.name?.toLowerCase() === filterLower
    );
    const tabId = matchingTab?.id?.toLowerCase();
    const tabName = matchingTab?.name?.toLowerCase();

    return services.filter(s => {
      const sCat = (s.category || '').toLowerCase().trim();
      return sCat === filterLower || (tabId && sCat === tabId) || (tabName && sCat === tabName);
    });
  }, [services, categoryFilter, categoryTabs]);

  // Step Navigators
  const goToNextStep = () => {
    setFormErrors({});
    if (currentStep === 1) {
      if (!selectedService) {
        setFormErrors({ service: 'Please select a treatment to proceed.' });
        return;
      }
      setCurrentStep(2);
    } else if (currentStep === 2) {
      if (!selectedDate) {
        setFormErrors({ date: 'Please select your preferred date.' });
        return;
      }
      setCurrentStep(3);
    } else if (currentStep === 3) {
      if (!selectedTime) {
        setFormErrors({ time: 'Please choose an available appointment slot.' });
        return;
      }
      setCurrentStep(4);
    } else if (currentStep === 4) {
      const cleanPhone = customerDetails.phone.replace(/\D/g, '');
      const errs = {};
      if (!customerDetails.name.trim()) errs.name = 'Please provide your name.';
      if (!cleanPhone || cleanPhone.length < 10) errs.phone = 'Please provide a valid 10-digit phone number.';
      if (Object.keys(errs).length > 0) {
        setFormErrors(errs);
        return;
      }
      setCurrentStep(5);
    }
  };

  const goToPrevStep = () => {
    setFormErrors({});
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  // Final Submission to /api/bookings
  const handleFinalSubmit = async () => {
    setIsSubmitting(true);
    setBookingError('');

    const payload = {
      customerName: customerDetails.name.trim(),
      customerPhone: customerDetails.phone.replace(/\D/g, ''),
      customerEmail: customerDetails.email.trim(),
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      servicePrice: selectedService.price,
      date: selectedDate.iso,
      timeSlot: selectedTime,
      notes: customerDetails.notes.trim()
    };

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        setConfirmedBooking(data.data);
      } else {
        setBookingError(data.message || 'Unable to confirm appointment slot. Please try another slot.');
        if (res.status === 409) {
          // Someone else took the slot while this form was open: go back to the time step
          loadAvailability(payload.date);
          setSelectedTime('');
          setCurrentStep(3);
        }
      }
    } catch {
      // Never pretend a booking was saved when the server could not be reached
      setBookingError('We could not reach the studio just now, so your appointment has not been saved. Please try again in a moment, or message us on WhatsApp.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const restartBooking = () => {
    setCurrentStep(1);
    setSelectedService(null);
    setSelectedDate(null);
    setSelectedTime('');
    setCustomerDetails({ name: '', phone: '', email: '', notes: '' });
    setConfirmedBooking(null);
    setBookingError('');
  };

  // WhatsApp confirmation message link
  const waConfirmationLink = useMemo(() => {
    if (!confirmedBooking) return '#';
    return waLink(whatsappNumber, bookingRequestMessage(confirmedBooking));
  }, [confirmedBooking, whatsappNumber]);

  return (
    <div className="bk-booking-page-wrap">
      {/* Editorial Page Hero */}
      <section className="bk-page-hero">
        <div className="nv-wrap">
          <nav className="bk-page-breadcrumb" aria-label="Breadcrumb">
            <button className="bk-breadcrumb-link" onClick={() => onNavigate('/')}>Home</button>
            <span className="bk-breadcrumb-sep">/</span>
            <span className="bk-breadcrumb-current">Book Appointment</span>
          </nav>

          <span className="bk-page-eyebrow">Studio Calendar</span>
          <h1 className="bk-page-title">
            Reserve your <em>studio visit.</em>
          </h1>
          <p className="bk-page-lead">
            Select your preferred treatment, convenient date, and time slot. We guarantee single-client attention and strict sterilization protocols.
          </p>
        </div>
      </section>

      {/* Main Wizard Area */}
      <section className="bk-wizard-main-section">
        <div className="nv-wrap">
          {!confirmedBooking ? (
            <div className="bk-layout">
            <div className="bk-wizard-box-container">
              {/* Stepper Progress Bar */}
              <div className="bk-wizard-progress-bar" role="progressbar" aria-valuenow={currentStep} aria-valuemin="1" aria-valuemax="5">
                {[
                  { step: 1, title: 'Treatment' },
                  { step: 2, title: 'Date' },
                  { step: 3, title: 'Time Slot' },
                  { step: 4, title: 'Your Details' },
                  { step: 5, title: 'Confirm' }
                ].map(item => (
                  <div
                    key={item.step}
                    className={`bk-progress-step-item ${currentStep === item.step ? 'active' : currentStep > item.step ? 'completed' : ''}`}
                  >
                    <div className="bk-step-circle">
                      {currentStep > item.step ? <CheckCircle2 size={16} /> : item.step}
                    </div>
                    <span className="bk-step-label">{item.title}</span>
                  </div>
                ))}
              </div>

              {/* Wizard Dynamic Step Content */}
              <div className="bk-wizard-card-surface">
                {/* STEP 1: SELECT TREATMENT */}
                {currentStep === 1 && (
                  <div className="bk-step-content">
                    <div className="bk-step-heading-block">
                      <span className="bk-step-indicator-tag">Step 1 of 5</span>
                      <h2>Choose a Service</h2>
                      <p>Select the treatment you would like to reserve today.</p>
                    </div>

                    {formErrors.service && (
                      <div className="bk-wizard-alert-error">
                        <AlertCircle size={16} />
                        <span>{formErrors.service}</span>
                      </div>
                    )}

                    {/* Category tabs */}
                    <div className="bk-step-category-tabs">
                      {categoryTabs.map(cat => {
                        const isActive =
                          categoryFilter === cat.id ||
                          (categoryFilter !== 'all' && cat.id !== 'all' && categoryFilter.toLowerCase() === cat.id.toLowerCase());
                        return (
                          <button
                            key={cat.id}
                            className={`bk-cat-tab-btn ${isActive ? 'active' : ''}`}
                            onClick={() => setCategoryFilter(cat.id)}
                          >
                            {cat.id === 'all' ? 'All' : (cat.name || cat.id).toUpperCase()}
                          </button>
                        );
                      })}
                    </div>

                    {/* Services cards selection */}
                    {filteredServices.length === 0 ? (
                      <div className="bk-empty">
                        <p>No treatments are currently available in this category.</p>
                      </div>
                    ) : (
                      <div className="bk-service-selection-grid">
                        {filteredServices.map(svc => {
                          const isSelected = selectedService?.id === svc.id;
                          const svcImg = resolveServiceImage(svc);
                          const sCat = (svc.category || '').toLowerCase().trim();
                          const catObj = categoryTabs.find(
                            c => c.id?.toLowerCase() === sCat || c.name?.toLowerCase() === sCat
                          );
                          const catLabel = (catObj?.name || svc.category || '').toUpperCase();

                          return (
                            <div
                              key={svc.id}
                              className={`bk-service-option-card ${isSelected ? 'selected' : ''}`}
                              onClick={() => {
                                setSelectedService(svc);
                                setFormErrors({});
                              }}
                            >
                              {svcImg && (
                                <div className="bk-service-option-img-wrap">
                                  <img src={optimizeImage(svcImg, 240)} alt="" decoding="async" />
                                </div>
                              )}

                              <div className="bk-service-card-top">
                                <span className="bk-service-cat-pill">{catLabel}</span>
                                <div className="bk-service-card-duration">
                                  <Clock size={13} />
                                  <span>{svc.dur}</span>
                                </div>
                              </div>

                              <h4>{svc.name}</h4>
                              <p>{svc.desc}</p>

                              <div className="bk-service-card-bottom">
                                <span className="bk-service-price-tag">{fmtCurrency(svc.price)}</span>
                                <div className="bk-selection-radio-circle">
                                  {isSelected && <div className="bk-radio-inner" />}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* STEP 2: SELECT DATE */}
                {currentStep === 2 && (
                  <div className="bk-step-content">
                    <div className="bk-step-heading-block">
                      <span className="bk-step-indicator-tag">Step 2 of 5</span>
                      <h2>Select Your Visit Date</h2>
                      <p>Available dates over the next 14 days (open every day, 9:30 AM to 9:00 PM).</p>
                    </div>

                    {formErrors.date && (
                      <div className="bk-wizard-alert-error">
                        <AlertCircle size={16} />
                        <span>{formErrors.date}</span>
                      </div>
                    )}

                    <div className="bk-days-selection-grid">
                      {availableDays.map((d, idx) => {
                        const isSelected = selectedDate?.iso === d.iso;
                        return (
                          <button
                            key={idx}
                            disabled={d.isClosed}
                            className={`bk-day-card-btn ${isSelected ? 'selected' : ''} ${d.isClosed ? 'is-closed' : ''}`}
                            onClick={() => {
                              if (!d.isClosed) {
                                setSelectedDate(d);
                                setFormErrors({});
                              }
                            }}
                          >
                            <span className="bk-day-weekday">{d.weekday}</span>
                            <b className="bk-day-num">{d.dayNum}</b>
                            <span className="bk-day-month">{d.month}</span>
                            {d.isClosed && <span className="bk-closed-label">Closed</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* STEP 3: SELECT TIME SLOT */}
                {currentStep === 3 && (
                  <div className="bk-step-content">
                    <div className="bk-step-heading-block">
                      <span className="bk-step-indicator-tag">Step 3 of 5</span>
                      <h2>Pick an Appointment Slot</h2>
                      <p>
                        Selected Date: <b>{selectedDate?.weekday}, {selectedDate?.month} {selectedDate?.dayNum}</b>
                      </p>
                    </div>

                    {formErrors.time && (
                      <div className="bk-wizard-alert-error">
                        <AlertCircle size={16} />
                        <span>{formErrors.time}</span>
                      </div>
                    )}

                    {['Morning', 'Afternoon', 'Evening'].map(period => (
                      <div key={period} className="bk-time-period-group">
                        <h4 className="bk-period-title">{period} Hours</h4>
                        <div className="bk-slots-grid">
                          {timeSlots
                            .filter(t => t.period === period)
                            .map((slot, i) => {
                              const isSelected = selectedTime === slot.label;
                              const isTaken = takenSlots.includes(slot.label);
                              return (
                                <button
                                  key={i}
                                  className={`bk-slot-pill-btn ${isSelected ? 'selected' : ''} ${isTaken ? 'is-taken' : ''}`}
                                  disabled={isTaken}
                                  title={isTaken ? 'This time is already booked' : undefined}
                                  onClick={() => {
                                    setSelectedTime(slot.label);
                                    setFormErrors({});
                                  }}
                                >
                                  <Clock size={14} />
                                  <span>{slot.label}</span>
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* STEP 4: CUSTOMER DETAILS */}
                {currentStep === 4 && (
                  <div className="bk-step-content">
                    <div className="bk-step-heading-block">
                      <span className="bk-step-indicator-tag">Step 4 of 5</span>
                      <h2>Your Contact Details</h2>
                      <p>We use this information to confirm your appointment and send visit reminders.</p>
                    </div>

                    <div className="bk-wizard-form-fields">
                      <div className="bk-form-group">
                        <label className="bk-form-label">
                          Full Name <span className="bk-req">*</span>
                        </label>
                        <div className="bk-input-with-icon">
                          <User size={16} />
                          <input
                            type="text"
                            placeholder="e.g. Priya Ramanathan"
                            className={`bk-form-input ${formErrors.name ? 'has-error' : ''}`}
                            value={customerDetails.name}
                            onChange={(e) => setCustomerDetails({ ...customerDetails, name: e.target.value })}
                          />
                        </div>
                        {formErrors.name && <span className="bk-form-error-msg">{formErrors.name}</span>}
                      </div>

                      <div className="bk-form-row-two">
                        <div className="bk-form-group">
                          <label className="bk-form-label">
                            Mobile Number <span className="bk-req">*</span>
                          </label>
                          <div className="bk-input-with-icon">
                            <Phone size={16} />
                            <input
                              type="tel"
                              placeholder="10-digit mobile number"
                              className={`bk-form-input ${formErrors.phone ? 'has-error' : ''}`}
                              value={customerDetails.phone}
                              onChange={(e) => setCustomerDetails({ ...customerDetails, phone: e.target.value })}
                            />
                          </div>
                          {formErrors.phone && <span className="bk-form-error-msg">{formErrors.phone}</span>}
                        </div>

                        <div className="bk-form-group">
                          <label className="bk-form-label">Email (Optional)</label>
                          <div className="bk-input-with-icon">
                            <Mail size={16} />
                            <input
                              type="email"
                              placeholder="e.g. priya@gmail.com"
                              className="bk-form-input"
                              value={customerDetails.email}
                              onChange={(e) => setCustomerDetails({ ...customerDetails, email: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="bk-form-group">
                        <label className="bk-form-label">Personal Preferences / Allergies / Notes</label>
                        <div className="bk-input-with-icon bk-textarea-icon">
                          <FileText size={16} />
                          <textarea
                            rows="3"
                            placeholder="e.g. Sensitive skin, bridal trial preferences, or specific requests..."
                            className="bk-form-textarea"
                            value={customerDetails.notes}
                            onChange={(e) => setCustomerDetails({ ...customerDetails, notes: e.target.value })}
                          ></textarea>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 5: REVIEW & CONFIRM */}
                {currentStep === 5 && (
                  <div className="bk-step-content">
                    <div className="bk-step-heading-block">
                      <span className="bk-step-indicator-tag">Step 5 of 5</span>
                      <h2>Review &amp; Confirm Booking</h2>
                      <p>Please review your appointment summary before final confirmation.</p>
                    </div>

                    {bookingError && (
                      <div className="bk-wizard-alert-error">
                        <AlertCircle size={16} />
                        <span>{bookingError}</span>
                      </div>
                    )}

                    <div className="bk-booking-summary-card">
                      <div className="bk-summary-section">
                        <h4>Selected Treatment</h4>
                        <div className="bk-summary-item-row">
                          <div>
                            <b>{selectedService?.name}</b>
                            <small>{selectedService?.dur} session</small>
                          </div>
                          <span className="bk-summary-price">{fmtCurrency(selectedService?.price)}</span>
                        </div>
                      </div>

                      <div className="bk-summary-section">
                        <h4>Date &amp; Time</h4>
                        <div className="bk-summary-meta-grid">
                          <div className="bk-meta-pair">
                            <Calendar size={15} />
                            <span>{selectedDate?.weekday}, {selectedDate?.month} {selectedDate?.dayNum}, {selectedDate?.dateObj.getFullYear()}</span>
                          </div>
                          <div className="bk-meta-pair">
                            <Clock size={15} />
                            <span>{selectedTime}</span>
                          </div>
                        </div>
                      </div>

                      <div className="bk-summary-section">
                        <h4>Client Details</h4>
                        <p>
                          <b>{customerDetails.name}</b> · {customerDetails.phone}
                          {customerDetails.email && ` · ${customerDetails.email}`}
                        </p>
                        {customerDetails.notes && (
                          <div className="bk-summary-notes-quote">
                            "{customerDetails.notes}"
                          </div>
                        )}
                      </div>

                      <div className="bk-summary-total-footer">
                        <span>Total Due at Studio</span>
                        <b>{fmtCurrency(selectedService?.price)}</b>
                      </div>
                    </div>
                  </div>
                )}

                {/* Wizard Footer Navigation Actions */}
                <div className="bk-wizard-footer-actions">
                  {currentStep > 1 && (
                    <button
                      type="button"
                      className="nv-btn nv-btn-outline"
                      onClick={goToPrevStep}
                      disabled={isSubmitting}
                    >
                      <ArrowLeft size={15} />
                      <span>Previous Step</span>
                    </button>
                  )}

                  <div className="bk-footer-next">
                    {currentStep < 5 ? (
                      <button
                        type="button"
                        className="nv-btn nv-btn-primary"
                        onClick={goToNextStep}
                      >
                        <span>Continue</span>
                        <ArrowRight size={15} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="nv-btn nv-btn-primary"
                        onClick={handleFinalSubmit}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? (
                          <span>Reserving Slot...</span>
                        ) : (
                          <>
                            <CheckCircle2 size={16} />
                            <span>Confirm &amp; Book Appointment</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <aside className="bk-aside" aria-label="Your visit so far">
              <span className="bk-aside-eyebrow">Your visit</span>
              <dl className="bk-aside-list">
                <div>
                  <dt>Treatment</dt>
                  <dd className={selectedService ? '' : 'is-empty'}>{selectedService?.name || 'Not chosen yet'}</dd>
                  {selectedService?.dur && <small>{selectedService.dur}</small>}
                </div>
                <div>
                  <dt>Date</dt>
                  <dd className={selectedDate ? '' : 'is-empty'}>
                    {selectedDate ? `${selectedDate.weekday}, ${selectedDate.dayNum} ${selectedDate.month}` : 'Pick a day'}
                  </dd>
                </div>
                <div>
                  <dt>Time</dt>
                  <dd className={selectedTime ? '' : 'is-empty'}>{selectedTime || 'Pick a slot'}</dd>
                </div>
              </dl>
              <div className="bk-aside-total">
                <span>Estimated total</span>
                <b>{selectedService ? fmtCurrency(selectedService.price) : '—'}</b>
              </div>
              <p className="bk-aside-note">
                <ShieldCheck size={15} aria-hidden="true" />
                <span>Paid at the studio. We confirm your slot by call or WhatsApp.</span>
              </p>
            </aside>
            </div>
          ) : (
            /* Booking Confirmation Screen */
            <div className="bk-booking-confirmation-screen">
              <div className="bk-confirmation-card">
                <div className="bk-confirmation-crest-wrap">
                  <CheckCircle2 size={36} />
                </div>

                <span className="bk-confirmation-badge">Request Received</span>
                <h2>We Look Forward to Welcoming You!</h2>
                <p className="bk-confirmation-subtext">
                  Your appointment request is saved in our studio calendar and this slot is held for you. We will confirm it shortly. Tap the WhatsApp button below to send us these details for a faster reply.
                </p>

                <div className="bk-confirmed-details-card">
                  <div className="bk-detail-row">
                    <span>Reference ID:</span>
                    <b>{confirmedBooking.id}</b>
                  </div>
                  <div className="bk-detail-row">
                    <span>Treatment:</span>
                    <b>{confirmedBooking.serviceName}</b>
                  </div>
                  <div className="bk-detail-row">
                    <span>Date &amp; Time:</span>
                    <b>{formatDate(confirmedBooking.date)} at {confirmedBooking.timeSlot}</b>
                  </div>
                  <div className="bk-detail-row">
                    <span>Client:</span>
                    <b>{confirmedBooking.customerName} ({confirmedBooking.customerPhone})</b>
                  </div>
                  <div className="bk-detail-row total">
                    <span>Estimated Amount:</span>
                    <b className="bk-total-gold">{fmtCurrency(confirmedBooking.servicePrice)}</b>
                  </div>
                </div>

                <div className="bk-confirmation-actions-strip">
                  <a
                    href={waConfirmationLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="nv-btn nv-btn-wa"
                  >
                    <WhatsAppIcon size={16} strokeWidth={1.8} />
                    <span>Send WhatsApp Confirmation</span>
                  </a>

                  <button
                    className="nv-btn nv-btn-outline"
                    onClick={restartBooking}
                  >
                    <span>Book Another Service</span>
                  </button>

                  <button
                    className="nv-btn nv-btn-outline"
                    onClick={() => onNavigate('/')}
                  >
                    <span>Return to Home</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

