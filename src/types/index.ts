export type EquipmentStatus = 'idle' | 'rented' | 'maintenance';
export type OrderStatus = 'active' | 'returned' | 'overdue' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type CleaningStatus = 'qualified' | 'needs_cleaning' | 'needs_repair';

export interface EquipmentModel {
  id: string;
  name: string;
  category: string;
  basePrice: number;
  dailyRate: number;
  capPrice: number;
  baseDays: number;
  capDays: number;
  overtimeRate: number;
  overtimeDailyCap: number;
  deposit: number;
}

export interface Equipment {
  id: string;
  modelId: string;
  name: string;
  status: EquipmentStatus;
  totalUsageHours: number;
  lastCleanDate: string;
  purchaseDate: string;
  remark?: string;
}

export interface RentalOrder {
  id: string;
  tenantName: string;
  tenantPhone: string;
  equipmentId: string;
  equipmentModelId: string;
  startTime: string;
  expectedEnd: string;
  actualEnd?: string;
  status: OrderStatus;
  deposit: number;
  createdAt: string;
}

export interface Bill {
  id: string;
  orderId: string;
  baseRent: number;
  overtimePenalty: number;
  cleaningFee: number;
  damageFee: number;
  damageRemark?: string;
  cleaningStatus?: CleaningStatus;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  createdAt: string;
  paidAt?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}
