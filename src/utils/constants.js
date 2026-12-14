export const STARTING_CREDITS = 10;
export const MAX_ACTIVE_BOOKINGS = 3;
export const CANCELLATION_FULL_REFUND_HOURS = 2;
export const MIN_CREDIT_COST = 1;
export const MAX_CREDIT_COST = 5;

export const CATEGORIES = [
  'Programming & Web',
  'Data & AI',
  'Design & UI/UX',
  'Math & Science',
  'Communication & Career',
  'Music & Creative',
];

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export const DURATIONS = [30, 60];

export const BOOKING_STATUSES = {
  BOOKED: 'Booked',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const TRANSACTION_TYPES = {
  BOOKING: 'Booking',
  REFUND: 'Refund',
  EARNING: 'Earning',
};

export const STORAGE_KEY = 'skillswap_platform_state_v1';
