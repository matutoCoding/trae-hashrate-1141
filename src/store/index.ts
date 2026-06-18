import { create } from 'zustand';
import type {
  Equipment,
  EquipmentModel,
  RentalOrder,
  Bill,
  ToastMessage,
  CleaningStatus,
  PaymentStatus,
} from '@/types';
import {
  initialEquipmentModels,
  initialEquipments,
  initialOrders,
  initialBills,
} from '@/data/mockData';
import { generateId, hoursBetween } from '@/utils/helpers';
import { calculateBaseRent, calculateOvertimePenalty } from '@/utils/pricing';

interface AppState {
  equipmentModels: EquipmentModel[];
  equipments: Equipment[];
  orders: RentalOrder[];
  bills: Bill[];
  toasts: ToastMessage[];
  addToast: (type: ToastMessage['type'], message: string) => void;
  removeToast: (id: string) => void;
  addEquipment: (equipment: Omit<Equipment, 'id'>) => void;
  updateEquipment: (id: string, updates: Partial<Equipment>) => void;
  addEquipmentModel: (model: Omit<EquipmentModel, 'id'>) => void;
  updateEquipmentModel: (id: string, updates: Partial<EquipmentModel>) => void;
  createRental: (
    params: {
      tenantName: string;
      tenantPhone: string;
      equipmentId: string;
      equipmentModelId: string;
      startTime: string;
      expectedEnd: string;
    }
  ) => { order: RentalOrder; bill: Bill } | null;
  returnEquipment: (
    orderId: string,
    params: {
      actualEnd: string;
      cleaningStatus: CleaningStatus;
      cleaningFee: number;
      damageFee: number;
      damageRemark?: string;
    }
  ) => Bill | null;
  updateBillPayment: (billId: string, status: PaymentStatus) => void;
}

export const useStore = create<AppState>((set, get) => ({
  equipmentModels: initialEquipmentModels,
  equipments: initialEquipments,
  orders: initialOrders,
  bills: initialBills,
  toasts: [],

  addToast: (type, message) => {
    const id = generateId('TOAST');
    set((state) => ({ toasts: [...state.toasts, { id, type, message }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 3000);
  },

  removeToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },

  addEquipment: (equipment) => {
    const newEq: Equipment = { ...equipment, id: generateId('EQ') };
    set((state) => ({ equipments: [...state.equipments, newEq] }));
    get().addToast('success', `设备 ${newEq.name} 已创建`);
  },

  updateEquipment: (id, updates) => {
    set((state) => ({
      equipments: state.equipments.map((eq) =>
        eq.id === id ? { ...eq, ...updates } : eq
      ),
    }));
  },

  addEquipmentModel: (model) => {
    const newModel: EquipmentModel = { ...model, id: generateId('MDL') };
    set((state) => ({ equipmentModels: [...state.equipmentModels, newModel] }));
    get().addToast('success', `设备型号 ${newModel.name} 已创建`);
  },

  updateEquipmentModel: (id, updates) => {
    set((state) => ({
      equipmentModels: state.equipmentModels.map((m) =>
        m.id === id ? { ...m, ...updates } : m
      ),
    }));
  },

  createRental: (params) => {
    const { equipmentModels, equipments } = get();
    const model = equipmentModels.find((m) => m.id === params.equipmentModelId);
    const equipment = equipments.find((e) => e.id === params.equipmentId);

    if (!model || !equipment) {
      get().addToast('error', '设备或型号不存在');
      return null;
    }

    const order: RentalOrder = {
      id: generateId('ORD'),
      ...params,
      status: 'active',
      deposit: model.deposit,
      createdAt: new Date().toISOString(),
    };

    const baseRent = calculateBaseRent(model, params.startTime, params.expectedEnd);

    const bill: Bill = {
      id: generateId('BILL'),
      orderId: order.id,
      baseRent,
      overtimePenalty: 0,
      cleaningFee: 0,
      damageFee: 0,
      totalAmount: baseRent,
      paymentStatus: 'unpaid',
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      orders: [...state.orders, order],
      bills: [...state.bills, bill],
      equipments: state.equipments.map((eq) =>
        eq.id === params.equipmentId ? { ...eq, status: 'rented' as const } : eq
      ),
    }));

    get().addToast('success', `租赁订单 ${order.id} 已创建，已分配设备 ${equipment.name}`);
    return { order, bill };
  },

  returnEquipment: (orderId, params) => {
    const { orders, equipmentModels, equipments, bills } = get();
    const order = orders.find((o) => o.id === orderId);
    if (!order) {
      get().addToast('error', '订单不存在');
      return null;
    }

    const model = equipmentModels.find((m) => m.id === order.equipmentModelId);
    if (!model) {
      get().addToast('error', '设备型号不存在');
      return null;
    }

    const baseRent = calculateBaseRent(model, order.startTime, params.actualEnd);
    const overtimePenalty = calculateOvertimePenalty(
      model,
      order.expectedEnd,
      params.actualEnd
    );
    const totalAmount =
      baseRent + overtimePenalty + params.cleaningFee + params.damageFee;
    const usageHours = hoursBetween(order.startTime, params.actualEnd);

    const updatedOrder: RentalOrder = {
      ...order,
      actualEnd: params.actualEnd,
      status: 'returned',
    };

    const existingBill = bills.find((b) => b.orderId === orderId);
    const updatedBill: Bill = {
      ...(existingBill || {
        id: generateId('BILL'),
        orderId,
        baseRent: 0,
        overtimePenalty: 0,
        cleaningFee: 0,
        damageFee: 0,
        totalAmount: 0,
        paymentStatus: 'unpaid' as const,
        createdAt: new Date().toISOString(),
      }),
      baseRent,
      overtimePenalty,
      cleaningFee: params.cleaningFee,
      damageFee: params.damageFee,
      damageRemark: params.damageRemark,
      cleaningStatus: params.cleaningStatus,
      totalAmount,
    };

    const newEquipmentStatus =
      params.cleaningStatus === 'needs_repair' ? 'maintenance' : 'idle';

    set((state) => ({
      orders: state.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
      bills: existingBill
        ? state.bills.map((b) => (b.id === existingBill.id ? updatedBill : b))
        : [...state.bills, updatedBill],
      equipments: state.equipments.map((eq) =>
        eq.id === order.equipmentId
          ? {
              ...eq,
              status: newEquipmentStatus,
              totalUsageHours: eq.totalUsageHours + usageHours,
              lastCleanDate: new Date().toISOString().split('T')[0],
            }
          : eq
      ),
    }));

    get().addToast('success', `设备已归还，账单 ${updatedBill.id} 已更新`);
    return updatedBill;
  },

  updateBillPayment: (billId, status) => {
    set((state) => ({
      bills: state.bills.map((b) =>
        b.id === billId
          ? {
              ...b,
              paymentStatus: status,
              paidAt: status === 'paid' ? new Date().toISOString() : b.paidAt,
            }
          : b
      ),
    }));
    get().addToast('success', `账单状态已更新为${status === 'paid' ? '已支付' : status === 'refunded' ? '已退款' : '待支付'}`);
  },
}));
