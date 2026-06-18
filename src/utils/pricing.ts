import type { EquipmentModel } from '@/types';
import { daysBetween, hoursBetween } from './helpers';

export function calculateBaseRent(
  model: EquipmentModel,
  startTime: Date | string,
  endTime: Date | string
): number {
  const days = daysBetween(startTime, endTime);
  if (days <= 0) return model.basePrice;

  if (days <= model.baseDays) {
    return model.basePrice;
  }

  if (days <= model.capDays) {
    const extraDays = days - model.baseDays;
    const calculated = model.basePrice + model.dailyRate * extraDays;
    return Math.min(calculated, model.capPrice);
  }

  return model.capPrice;
}

export function calculateOvertimePenalty(
  model: EquipmentModel,
  expectedEnd: Date | string,
  actualEnd: Date | string
): number {
  const overtimeHours = hoursBetween(expectedEnd, actualEnd);
  if (overtimeHours <= 0) return 0;

  const fullDays = Math.floor(overtimeHours / 24);
  const remainingHours = overtimeHours % 24;

  const fullDaysPenalty = fullDays * model.overtimeDailyCap;
  const remainingPenalty = Math.min(
    remainingHours * model.overtimeRate,
    model.overtimeDailyCap
  );

  return fullDaysPenalty + remainingPenalty;
}

export function estimateRentRange(model: EquipmentModel, days: number): { min: number; max: number } {
  if (days <= model.baseDays) {
    return { min: model.basePrice, max: model.basePrice };
  }
  if (days <= model.capDays) {
    const extraDays = days - model.baseDays;
    const calculated = model.basePrice + model.dailyRate * extraDays;
    return { min: model.basePrice, max: Math.min(calculated, model.capPrice) };
  }
  return { min: model.capPrice, max: model.capPrice };
}

export function getRentBreakdown(
  model: EquipmentModel,
  startTime: Date | string,
  endTime: Date | string
): {
  days: number;
  baseDays: number;
  extraDays: number;
  basePrice: number;
  dailyRate: number;
  capPrice: number;
  subtotal: number;
  final: number;
  appliedCap: boolean;
} {
  const days = daysBetween(startTime, endTime);
  const safeDays = Math.max(days, 1);
  const extraDays = Math.max(0, safeDays - model.baseDays);
  const subtotal = model.basePrice + model.dailyRate * extraDays;
  const final = calculateBaseRent(model, startTime, endTime);
  const appliedCap = safeDays > model.baseDays && subtotal >= model.capPrice;

  return {
    days: safeDays,
    baseDays: model.baseDays,
    extraDays,
    basePrice: model.basePrice,
    dailyRate: model.dailyRate,
    capPrice: model.capPrice,
    subtotal,
    final,
    appliedCap,
  };
}
