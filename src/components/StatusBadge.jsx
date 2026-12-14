import React from 'react';

const VARIANT_CLASSES = {
  Booked: 'badge badge-blue',
  Completed: 'badge badge-green',
  Cancelled: 'badge badge-neutral',
  'Fully Booked': 'badge badge-red',
  'Your Offer': 'badge badge-amber',
  Booking: 'badge badge-red',
  Refund: 'badge badge-amber',
  Earning: 'badge badge-green',
  Beginner: 'badge badge-green-soft',
  Intermediate: 'badge badge-blue-soft',
  Advanced: 'badge badge-slate-soft',
};

export function StatusBadge({ label, variant }) {
  const cls = VARIANT_CLASSES[variant || label] || 'badge badge-neutral';
  return <span className={cls}>{label}</span>;
}
