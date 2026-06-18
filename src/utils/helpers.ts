import type { EquipmentModel } from '@/types';

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toISOString().split('T')[0];
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatCurrency(amount: number): string {
  return `¥${amount.toFixed(2)}`;
}

export function formatHours(hours: number): string {
  if (hours < 24) return `${hours}小时`;
  const days = Math.floor(hours / 24);
  const remain = hours % 24;
  return remain > 0 ? `${days}天${remain}小时` : `${days}天`;
}

export function daysBetween(start: Date | string, end: Date | string): number {
  const s = typeof start === 'string' ? new Date(start) : new Date(start);
  const e = typeof end === 'string' ? new Date(end) : new Date(end);
  const diff = e.getTime() - s.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export function hoursBetween(start: Date | string, end: Date | string): number {
  const s = typeof start === 'string' ? new Date(start) : new Date(start);
  const e = typeof end === 'string' ? new Date(end) : new Date(end);
  const diff = e.getTime() - s.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60)));
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export function getStatusLabel(status: string): string {
  const map: Record<string, string> = {
    idle: '空闲',
    rented: '出租中',
    maintenance: '维修中',
    reserved: '已预约',
    active: '进行中',
    returned: '已归还',
    overdue: '已逾期',
    cancelled: '已取消',
    unpaid: '待支付',
    paid: '已支付',
    refunded: '已退款',
    qualified: '合格',
    needs_cleaning: '需清洁',
    needs_repair: '需维修',
  };
  return map[status] || status;
}

export function getEquipmentModelById(models: EquipmentModel[], id: string): EquipmentModel | undefined {
  return models.find((m) => m.id === id);
}

export function toLocalInputValue(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
