import { create } from 'zustand';
import type {
  Equipment,
  EquipmentModel,
  EquipmentStatus,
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

const STORAGE_KEY = 'rental-station-data';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {}
  return fallback;
}

function saveToStorage(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {}
}

interface PersistedState {
  equipmentModels: EquipmentModel[];
  equipments: Equipment[];
  orders: RentalOrder[];
  bills: Bill[];
}

interface AppState extends PersistedState {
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
  activateReservations: () => void;
  markOverdueOrders: () => void;
  exportData: () => string;
  importData: (json: string) => boolean;
  resetData: () => void;
}

function getPersistedData(): PersistedState {
  const stored = loadFromStorage<PersistedState | null>(STORAGE_KEY, null);
  if (stored && stored.equipments && stored.orders && stored.bills && stored.equipmentModels) {
    return stored;
  }
  return {
    equipmentModels: initialEquipmentModels,
    equipments: initialEquipments,
    orders: initialOrders,
    bills: initialBills,
  };
}

const initial = getPersistedData();

function persist(state: PersistedState) {
  saveToStorage(STORAGE_KEY, {
    equipmentModels: state.equipmentModels,
    equipments: state.equipments,
    orders: state.orders,
    bills: state.bills,
  });
}

export const useStore = create<AppState>((set, get) => ({
  equipmentModels: initial.equipmentModels,
  equipments: initial.equipments,
  orders: initial.orders,
  bills: initial.bills,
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
    set((state) => {
      const next = { equipments: [...state.equipments, newEq] };
      persist({ ...state, ...next });
      return next;
    });
    get().addToast('success', `设备 ${newEq.name} 已创建`);
  },

  updateEquipment: (id, updates) => {
    set((state) => {
      const next = {
        equipments: state.equipments.map((eq) =>
          eq.id === id ? { ...eq, ...updates } : eq
        ),
      };
      persist({ ...state, ...next });
      return next;
    });
  },

  addEquipmentModel: (model) => {
    const newModel: EquipmentModel = { ...model, id: generateId('MDL') };
    set((state) => {
      const next = { equipmentModels: [...state.equipmentModels, newModel] };
      persist({ ...state, ...next });
      return next;
    });
    get().addToast('success', `设备型号 ${newModel.name} 已创建`);
  },

  updateEquipmentModel: (id, updates) => {
    set((state) => {
      const next = {
        equipmentModels: state.equipmentModels.map((m) =>
          m.id === id ? { ...m, ...updates } : m
        ),
      };
      persist({ ...state, ...next });
      return next;
    });
  },

  createRental: (params) => {
    const { equipmentModels, equipments } = get();
    const model = equipmentModels.find((m) => m.id === params.equipmentModelId);
    const equipment = equipments.find((e) => e.id === params.equipmentId);

    if (!model || !equipment) {
      get().addToast('error', '设备或型号不存在');
      return null;
    }

    const isFuture = new Date(params.startTime).getTime() > Date.now();
    const orderStatus = isFuture ? 'reserved' : 'active';

    const order: RentalOrder = {
      id: generateId('ORD'),
      ...params,
      status: orderStatus,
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
      depositHeld: model.deposit,
      depositDeducted: 0,
      depositRefund: 0,
      supplementAmount: 0,
      totalAmount: baseRent,
      paymentStatus: 'unpaid',
      createdAt: new Date().toISOString(),
    };

    set((state) => {
      const next = {
        orders: [...state.orders, order],
        bills: [...state.bills, bill],
        equipments: state.equipments.map((eq) =>
          eq.id === params.equipmentId && !isFuture
            ? { ...eq, status: 'rented' as const }
            : eq
        ),
      };
      persist({ ...state, ...next });
      return next;
    });

    const statusText = isFuture ? '已预约' : '已分配';
    get().addToast('success', `租赁订单 ${order.id} ${statusText}，设备 ${equipment.name}`);
    return { order, bill };
  },

  returnEquipment: (orderId, params) => {
    const { orders, equipmentModels, equipments, bills } = get();
    const order = orders.find((o) => o.id === orderId);
    if (!order) {
      get().addToast('error', '订单不存在');
      return null;
    }

    if (new Date(params.actualEnd).getTime() < new Date(order.startTime).getTime()) {
      get().addToast('error', '实际归还时间不能早于租用开始时间');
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
    const totalFees = baseRent + overtimePenalty + params.cleaningFee + params.damageFee;
    const deposit = order.deposit;

    let depositDeducted: number;
    let depositRefund: number;
    let supplementAmount: number;

    if (totalFees <= deposit) {
      depositDeducted = totalFees;
      depositRefund = deposit - totalFees;
      supplementAmount = 0;
    } else {
      depositDeducted = deposit;
      depositRefund = 0;
      supplementAmount = totalFees - deposit;
    }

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
        depositHeld: deposit,
        depositDeducted: 0,
        depositRefund: 0,
        supplementAmount: 0,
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
      depositHeld: deposit,
      depositDeducted,
      depositRefund,
      supplementAmount,
      totalAmount: totalFees,
    };

    const newEquipmentStatus =
      (params.cleaningStatus === 'needs_repair' ? 'maintenance' : 'idle') as EquipmentStatus;

    set((state) => {
      const next = {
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
      };
      persist({ ...state, ...next });
      return next;
    });

    get().addToast('success', `设备已归还，账单 ${updatedBill.id} 已更新`);
    return updatedBill;
  },

  updateBillPayment: (billId, status) => {
    set((state) => {
      const next = {
        bills: state.bills.map((b) =>
          b.id === billId
            ? {
                ...b,
                paymentStatus: status,
                paidAt: status === 'paid' ? new Date().toISOString() : b.paidAt,
              }
            : b
        ),
      };
      persist({ ...state, ...next });
      return next;
    });
    get().addToast('success', `账单状态已更新为${status === 'paid' ? '已支付' : status === 'refunded' ? '已退款' : '待支付'}`);
  },

  activateReservations: () => {
    const now = Date.now();
    set((state) => {
      let equipmentUpdates = new Map<string, string>();
      const updatedOrders = state.orders.map((o) => {
        if (o.status === 'reserved' && new Date(o.startTime).getTime() <= now) {
          const eq = state.equipments.find((e) => e.id === o.equipmentId);
          if (eq && eq.status === 'idle') {
            equipmentUpdates.set(o.equipmentId, 'rented');
          }
          return { ...o, status: 'active' as const };
        }
        return o;
      });

      if (equipmentUpdates.size === 0 && updatedOrders === state.orders) return state;

      const updatedEquipments = state.equipments.map((eq) => {
        const newStatus = equipmentUpdates.get(eq.id);
        return newStatus ? { ...eq, status: newStatus as Equipment['status'] } : eq;
      });

      const next = { orders: updatedOrders, equipments: updatedEquipments };
      persist({ ...state, ...next });
      return next;
    });
  },

  markOverdueOrders: () => {
    const now = Date.now();
    set((state) => {
      const updatedOrders = state.orders.map((o) => {
        if (o.status === 'active' && new Date(o.expectedEnd).getTime() < now) {
          return { ...o, status: 'overdue' as const };
        }
        return o;
      });
      const changed = updatedOrders.some((o, i) => o !== state.orders[i]);
      if (!changed) return state;
      const next = { orders: updatedOrders };
      persist({ ...state, ...next });
      return next;
    });
  },

  exportData: () => {
    const { equipmentModels, equipments, orders, bills } = get();
    return JSON.stringify({ equipmentModels, equipments, orders, bills, exportedAt: new Date().toISOString() }, null, 2);
  },

  importData: (json) => {
    try {
      const data = JSON.parse(json);
      if (!data.equipments || !data.orders || !data.bills || !data.equipmentModels) {
        get().addToast('error', '数据格式不正确，缺少必要字段');
        return false;
      }
      set((state) => {
        const next = {
          equipmentModels: data.equipmentModels,
          equipments: data.equipments,
          orders: data.orders,
          bills: data.bills,
        };
        persist({ ...state, ...next });
        return next;
      });
      get().addToast('success', '数据导入成功');
      return true;
    } catch {
      get().addToast('error', '数据格式错误，请检查JSON格式');
      return false;
    }
  },

  resetData: () => {
    set((state) => {
      const next = {
        equipmentModels: initialEquipmentModels,
        equipments: initialEquipments,
        orders: initialOrders,
        bills: initialBills,
      };
      persist({ ...state, ...next });
      return next;
    });
    get().addToast('success', '数据已重置为初始状态');
  },
}));
