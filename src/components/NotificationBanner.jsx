import React, { useEffect } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const ICON_MAP = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

export function NotificationBanner({ notification, onDismiss }) {
  useEffect(() => {
    if (!notification || notification.type === 'error') return undefined;
    const timer = setTimeout(() => {
      onDismiss();
    }, 6000);
    return () => clearTimeout(timer);
  }, [notification, onDismiss]);

  if (!notification) return null;
  const Icon = ICON_MAP[notification.type] || Info;

  return (
    <div className="toast-region" aria-live="polite">
      <div
        className={`toast-card is-${notification.type}`}
        role={notification.type === 'error' ? 'alert' : 'status'}
      >
        <Icon size={17} className="toast-icon" aria-hidden="true" />
        <p className="toast-message">{notification.message}</p>
        <button
          type="button"
          className="toast-close"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
