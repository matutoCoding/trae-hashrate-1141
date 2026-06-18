import type { Equipment, RentalOrder } from '@/types';

function hasScheduleConflict(
  order: RentalOrder,
  startTime: Date | string,
  endTime: Date | string
): boolean {
  if (order.status === 'returned' || order.status === 'cancelled') {
    if (!order.actualEnd) return false;
  }

  const orderStart = new Date(order.startTime).getTime();
  const orderEnd = order.actualEnd
    ? new Date(order.actualEnd).getTime()
    : new Date(order.expectedEnd).getTime();

  const reqStart = typeof startTime === 'string' ? new Date(startTime).getTime() : startTime.getTime();
  const reqEnd = typeof endTime === 'string' ? new Date(endTime).getTime() : endTime.getTime();

  return reqStart < orderEnd && reqEnd > orderStart;
}

export function allocateEquipment(
  equipments: Equipment[],
  orders: RentalOrder[],
  modelId: string,
  startTime: Date | string,
  endTime: Date | string
): Equipment | null {
  const sameModelEquipments = equipments.filter(
    (eq) => eq.modelId === modelId && eq.status === 'idle'
  );

  if (sameModelEquipments.length === 0) return null;

  const availableEquipments = sameModelEquipments.filter((eq) => {
    const eqOrders = orders.filter((o) => o.equipmentId === eq.id);
    return !eqOrders.some((o) => hasScheduleConflict(o, startTime, endTime));
  });

  if (availableEquipments.length === 0) return null;

  availableEquipments.sort((a, b) => a.totalUsageHours - b.totalUsageHours);

  return availableEquipments[0];
}

export function getAvailableCount(
  equipments: Equipment[],
  orders: RentalOrder[],
  modelId: string,
  startTime: Date | string,
  endTime: Date | string
): number {
  const sameModelEquipments = equipments.filter(
    (eq) => eq.modelId === modelId && eq.status === 'idle'
  );

  const availableEquipments = sameModelEquipments.filter((eq) => {
    const eqOrders = orders.filter((o) => o.equipmentId === eq.id);
    return !eqOrders.some((o) => hasScheduleConflict(o, startTime, endTime));
  });

  return availableEquipments.length;
}

export function getEquipmentSchedule(
  orders: RentalOrder[],
  equipmentId: string
): RentalOrder[] {
  return orders
    .filter((o) => o.equipmentId === equipmentId && o.status !== 'cancelled')
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
}
