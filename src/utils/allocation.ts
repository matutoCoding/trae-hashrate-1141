import type { Equipment, RentalOrder, AllocationResult } from '@/types';

function hasScheduleConflict(
  order: RentalOrder,
  startTime: Date | string,
  endTime: Date | string
): boolean {
  if (order.status === 'cancelled') return false;
  if (order.status === 'returned' && order.actualEnd) {
    const returnedEnd = new Date(order.actualEnd).getTime();
    const reqStart = typeof startTime === 'string' ? new Date(startTime).getTime() : startTime.getTime();
    if (reqStart >= returnedEnd) return false;
  }

  const orderStart = new Date(order.startTime).getTime();
  const orderEnd = order.actualEnd
    ? new Date(order.actualEnd).getTime()
    : new Date(order.expectedEnd).getTime();

  const reqStart = typeof startTime === 'string' ? new Date(startTime).getTime() : startTime.getTime();
  const reqEnd = typeof endTime === 'string' ? new Date(endTime).getTime() : endTime.getTime();

  return reqStart < orderEnd && reqEnd > orderStart;
}

function scoreEquipment(
  eq: Equipment,
  orders: RentalOrder[],
  now: number
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;

  if (eq.status === 'idle') {
    score += 30;
    reasons.push('当前空闲，可立即使用');
  } else if (eq.status === 'rented') {
    const activeOrders = orders.filter(
      (o) => o.equipmentId === eq.id && (o.status === 'active' || o.status === 'overdue')
    );
    if (activeOrders.length > 0) {
      const nearestEnd = Math.min(...activeOrders.map((o) => new Date(o.expectedEnd).getTime()));
      const gapHours = Math.round((nearestEnd - now) / (1000 * 60 * 60));
      if (gapHours > 0) {
        score += 10;
        reasons.push(`当前在租，预计${gapHours}小时后空闲`);
      } else {
        score -= 10;
        reasons.push('当前在租且已逾期，空闲时间不确定');
      }
    }
  }

  if (eq.totalUsageHours < 100) {
    score += 25;
    reasons.push(`低负载设备（累计${eq.totalUsageHours}h）`);
  } else if (eq.totalUsageHours < 300) {
    score += 10;
    reasons.push(`中等负载设备（累计${eq.totalUsageHours}h）`);
  } else {
    score -= 5;
    reasons.push(`高负载设备（累计${eq.totalUsageHours}h），优先休息`);
  }

  const lastClean = new Date(eq.lastCleanDate).getTime();
  const daysSinceClean = Math.floor((now - lastClean) / (1000 * 60 * 60 * 24));
  if (daysSinceClean <= 3) {
    score += 20;
    reasons.push(`最近清洁（${daysSinceClean}天前），卫生状况良好`);
  } else if (daysSinceClean <= 7) {
    score += 5;
    reasons.push(`清洁尚可（${daysSinceClean}天前）`);
  } else {
    score -= 10;
    reasons.push(`清洁较久（${daysSinceClean}天前），建议先清洁`);
  }

  const futureOrders = orders.filter(
    (o) => o.equipmentId === eq.id && (o.status === 'reserved' || o.status === 'active')
  );
  if (futureOrders.length === 0) {
    score += 15;
    reasons.push('暂无其他预约，排期灵活');
  } else if (futureOrders.length === 1) {
    score += 5;
    reasons.push(`已有${futureOrders.length}个预约，需注意排期`);
  } else {
    score -= 5;
    reasons.push(`已有${futureOrders.length}个预约，排期紧张`);
  }

  const avgDailyUsage = eq.totalUsageHours / Math.max(
    1,
    Math.floor((now - new Date(eq.purchaseDate).getTime()) / (1000 * 60 * 60 * 24))
  );
  if (avgDailyUsage < 4) {
    score += 10;
    reasons.push('日均使用强度低，磨损较小');
  } else if (avgDailyUsage > 8) {
    score -= 5;
    reasons.push('日均使用强度较高，注意维护');
  }

  return { score, reasons };
}

export function allocateEquipment(
  equipments: Equipment[],
  orders: RentalOrder[],
  modelId: string,
  startTime: Date | string,
  endTime: Date | string
): AllocationResult | null {
  const sameModelEquipments = equipments.filter(
    (eq) => eq.modelId === modelId && eq.status !== 'maintenance'
  );

  if (sameModelEquipments.length === 0) return null;

  const now = Date.now();
  const availableEquipments = sameModelEquipments.filter((eq) => {
    const eqOrders = orders.filter((o) => o.equipmentId === eq.id);
    return !eqOrders.some((o) => hasScheduleConflict(o, startTime, endTime));
  });

  if (availableEquipments.length === 0) return null;

  const scored = availableEquipments.map((eq) => {
    const { score, reasons } = scoreEquipment(eq, orders, now);
    return { equipment: eq, score, reasons };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored[0];
}

export function getAvailableCount(
  equipments: Equipment[],
  orders: RentalOrder[],
  modelId: string,
  startTime: Date | string,
  endTime: Date | string
): number {
  const sameModelEquipments = equipments.filter(
    (eq) => eq.modelId === modelId && eq.status !== 'maintenance'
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
