import type { EquipmentStatus, OrderStatus, PaymentStatus, CleaningStatus } from '@/types';
import { getStatusLabel } from '@/utils/helpers';

const statusStyles: Record<string, string> = {
  idle: 'bg-emerald-600/20 text-emerald-300 border-emerald-500/30',
  rented: 'bg-amber-600/20 text-amber-300 border-amber-500/30',
  maintenance: 'bg-red-600/20 text-red-300 border-red-500/30',
  reserved: 'bg-sky-600/20 text-sky-300 border-sky-500/30',
  active: 'bg-industrial-600/20 text-industrial-300 border-industrial-500/30',
  returned: 'bg-emerald-600/20 text-emerald-300 border-emerald-500/30',
  overdue: 'bg-red-600/20 text-red-300 border-red-500/30',
  cancelled: 'bg-slate-600/20 text-slate-300 border-slate-500/30',
  unpaid: 'bg-amber-600/20 text-amber-300 border-amber-500/30',
  paid: 'bg-emerald-600/20 text-emerald-300 border-emerald-500/30',
  refunded: 'bg-slate-600/20 text-slate-300 border-slate-500/30',
  qualified: 'bg-emerald-600/20 text-emerald-300 border-emerald-500/30',
  needs_cleaning: 'bg-amber-600/20 text-amber-300 border-amber-500/30',
  needs_repair: 'bg-red-600/20 text-red-300 border-red-500/30',
};

interface StatusBadgeProps {
  status: EquipmentStatus | OrderStatus | PaymentStatus | CleaningStatus | string;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const style = statusStyles[status] || 'bg-slate-600/20 text-slate-300 border-slate-500/30';
  const padding = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span className={`badge border ${style} ${padding}`}>
      {getStatusLabel(status)}
    </span>
  );
}
