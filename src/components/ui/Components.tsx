import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { MembershipStatus, PaymentStatus } from '@/types';
import { MEMBERSHIP_STATUS_META } from '@/utils/membership';
import { PAYMENT_STATUS_LABELS } from '@/utils/format';
import { useApp } from '@/context/AppContext';

export const StatusBadge: React.FC<{ status: MembershipStatus }> = ({ status }) => {
  const meta = MEMBERSHIP_STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.badgeClass}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {meta.label}
    </span>
  );
};

export const PaymentBadge: React.FC<{ status: PaymentStatus }> = ({ status }) => {
  const styles: Record<PaymentStatus, string> = {
    succeeded: 'bg-successgreen/15 text-successgreen border-successgreen/30',
    pending: 'bg-warningorange/15 text-warningorange border-warningorange/30',
    cancelled: 'bg-mutedgray/20 text-mutedgray border-mutedgray/30',
    refunded: 'bg-dangerred/15 text-dangerred border-dangerred/30',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status]}`}>
      {PAYMENT_STATUS_LABELS[status]}
    </span>
  );
};

export const Panel: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`rounded-card border border-gray-200 dark:border-darkgray bg-white dark:bg-charcoal ${className}`}>
    {children}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, children, maxWidth = 'max-w-lg' }) => (
  <AnimatePresence>
    {open && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.16 }}
          className={`relative z-10 w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-card border border-gray-200 dark:border-darkgray bg-white dark:bg-charcoal p-5 shadow-2xl`}
        >
          <div className="mb-4 flex items-center justify-between border-b border-gray-200 dark:border-darkgray pb-3">
            <h3 className="font-display text-2xl font-bold tracking-wide uppercase">{title}</h3>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-mutedgray hover:bg-gray-100 dark:hover:bg-darkgray hover:text-midnight dark:hover:text-offwhite"
              aria-label="Tutup"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
    <div className="mb-3 rounded-xl border border-gray-200 dark:border-darkgray bg-gray-100 dark:bg-midnight p-3 text-mutedgray">
      {icon}
    </div>
    <p className="font-display text-xl font-semibold tracking-wide">{title}</p>
    <p className="mt-1 max-w-sm text-sm text-mutedgray">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  const icons = {
    success: <CheckCircle2 className="h-5 w-5 text-successgreen shrink-0" />,
    warning: <AlertTriangle className="h-5 w-5 text-warningorange shrink-0" />,
    error: <XCircle className="h-5 w-5 text-dangerred shrink-0" />,
    info: <Info className="h-5 w-5 text-limeaccent shrink-0" />,
  };
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            className="flex items-start gap-3 rounded-card border border-gray-200 dark:border-darkgray bg-white dark:bg-charcoal p-3.5 shadow-xl"
          >
            {icons[t.type]}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.message && <p className="mt-0.5 text-xs text-mutedgray">{t.message}</p>}
            </div>
            <button onClick={() => dismissToast(t.id)} className="text-mutedgray hover:text-offwhite">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
