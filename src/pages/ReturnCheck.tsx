import { useState, useMemo, useEffect } from 'react';
import { useStore } from '@/store';
import { StatusBadge } from '@/components/StatusBadge';
import {
  PackageCheck, Search, Wrench, User, Clock, DollarSign, AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import { calculateOvertimePenalty, calculateBaseRent } from '@/utils/pricing';
import {
  formatCurrency, formatDateTime, hoursBetween, toLocalInputValue } from '@/utils/helpers';
import type { CleaningStatus } from '@/types';

export function ReturnCheck() {
  const { orders, equipments, equipmentModels, returnEquipment, addToast, activateReservations, markOverdueOrders } = useStore();

  const [search, setSearch] = useState('');
  const [step, setStep] = useState<'search' | 'check'>('search');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [actualEnd, setActualEnd] = useState(toLocalInputValue(new Date()));
  const [returnTimeError, setReturnTimeError] = useState('');

  const [cleaningStatus, setCleaningStatus] = useState<CleaningStatus>('qualified');
  const [cleaningFee, setCleaningFee] = useState(0);
  const [damageFee, setDamageFee] = useState(0);
  const [damageRemark, setDamageRemark] = useState('');

  useEffect(() => {
    activateReservations();
    markOverdueOrders();
  }, [activateReservations, markOverdueOrders]);

  const activeOrders = orders.filter(
    (o) => o.status === 'active' || o.status === 'overdue'
  );

  const filteredOrders = activeOrders.filter((o) => {
    const eq = equipments.find((e) => e.id === o.equipmentId);
    const model = equipmentModels.find((m) => m.id === o.equipmentModelId);
    const searchText = `${o.id} ${o.tenantName} ${o.tenantPhone} ${eq?.name || ''} ${model?.name || ''} ${eq?.id || ''}`.toLowerCase();
    return search === '' || searchText.includes(search.toLowerCase());
  });

  const selectedOrder = orders.find((o) => o.id === selectedOrderId);
  const selectedEquipment = selectedOrder
    ? equipments.find((e) => e.id === selectedOrder.equipmentId)
    : null;
  const selectedModel = selectedOrder
    ? equipmentModels.find((m) => m.id === selectedOrder.equipmentModelId)
    : null;

  const preview = useMemo(() => {
    if (!selectedOrder || !selectedModel) return null;
    const baseRent = calculateBaseRent(selectedModel, selectedOrder.startTime, actualEnd);
    const overtimePenalty = calculateOvertimePenalty(
      selectedModel, selectedOrder.expectedEnd, actualEnd
    );
    const total = baseRent + overtimePenalty + cleaningFee + damageFee;
    const usageHours = hoursBetween(selectedOrder.startTime, actualEnd);
    return { baseRent, overtimePenalty, total, usageHours };
  }, [selectedOrder, selectedModel, actualEnd, cleaningFee, damageFee]);

  const selectOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    setStep('check');
    setCleaningStatus('qualified');
    setCleaningFee(0);
    setDamageFee(0);
    setDamageRemark('');
    setActualEnd(toLocalInputValue(new Date()));
    setReturnTimeError('');
  };

  const handleSubmit = () => {
    if (!selectedOrderId || !preview) return;
    if (selectedOrder && new Date(actualEnd) < new Date(selectedOrder.startTime)) {
      addToast('error', '归还时间不能早于租用开始时间');
      return;
    }
    returnEquipment(selectedOrderId, {
      actualEnd: new Date(actualEnd).toISOString(),
      cleaningStatus,
      cleaningFee,
      damageFee,
      damageRemark: damageRemark || undefined,
    });
    setStep('search');
    setSelectedOrderId(null);
    setReturnTimeError('');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      {step === 'search' && (
        <>
          <div className="card p-6">
            <h3 className="text-lg font-display font-semibold text-white mb-5 flex items-center gap-2">
              <Search className="w-5 h-5 text-industrial-400" />
              选择归还订单
            </h3>
            <div className="relative mb-5">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="输入订单号、设备编号、租客姓名或设备名称搜索..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 input"
              />
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {filteredOrders.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <PackageCheck className="w-12 h-12 mx-auto mb-3 opacity-40" />
                  <p>暂无进行中的租赁订单</p>
                </div>
              ) : (
                filteredOrders.map((order) => {
                  const eq = equipments.find((e) => e.id === order.equipmentId);
                  const model = equipmentModels.find((m) => m.id === order.equipmentModelId);
                  const isOverdue = order.status === 'overdue';
                  return (
                    <button
                      key={order.id}
                      onClick={() => selectOrder(order.id)}
                      className="w-full text-left p-4 rounded-xl bg-slate-800/40 border border-slate-700/50 hover:border-industrial-600/40 hover:bg-slate-800/80 transition-all flex items-center gap-4 group"
                    >
                      <div className="p-3 rounded-xl bg-slate-800 group-hover:bg-industrial-600/20 transition-colors">
                        <Wrench className={`w-6 h-6 ${isOverdue ? 'text-red-400' : 'text-industrial-400'}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-mono text-sm text-industrial-400">{order.id}</p>
                          <StatusBadge status={order.status} size="sm" />
                        </div>
                        <p className="text-white font-medium mt-1">{eq?.name}</p>
                        <div className="flex items-center gap-4 mt-1 text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {order.tenantName}
                          </span>
                          <span>{model?.name}</span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs text-slate-400">预计归还</p>
                        <p className={`text-sm font-medium ${isOverdue ? 'text-red-400' : 'text-white'}`}>
                          {formatDateTime(order.expectedEnd)}
                        </p>
                        {isOverdue && (
                          <p className="text-xs text-red-400 flex items-center justify-end gap-1 mt-0.5">
                            <AlertTriangle className="w-3 h-3" />
                            已逾期
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      {step === 'check' && selectedOrder && selectedEquipment && selectedModel && preview && (
        <>
          <button
            onClick={() => {
              setStep('search');
              setSelectedOrderId(null);
              setReturnTimeError('');
            }}
            className="btn-secondary"
          >
            ← 返回选择
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="card p-6">
                <h3 className="text-lg font-display font-semibold text-white mb-5 flex items-center gap-2">
                  <PackageCheck className="w-5 h-5 text-industrial-400" />
                  设备归还检查
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="sm:col-span-2 p-4 rounded-lg bg-slate-800/40">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-slate-400">设备</p>
                        <p className="text-white font-semibold text-lg">{selectedEquipment.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {selectedModel.name} · {selectedEquipment.id}
                        </p>
                      </div>
                      <StatusBadge status={selectedEquipment.status} />
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-700/50 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <span className="text-slate-500">租客</span>
                        <p className="text-white">{selectedOrder.tenantName}</p>
                      </div>
                      <div>
                        <span className="text-slate-500">联系电话</span>
                        <p className="text-white">{selectedOrder.tenantPhone}</p>
                      </div>
                      <div>
                        <span className="text-slate-500">租用开始</span>
                        <p className="text-white">{formatDateTime(selectedOrder.startTime)}</p>
                      </div>
                      <div>
                        <span className="text-slate-500">预计归还</span>
                        <p className={`${selectedOrder.status === 'overdue' ? 'text-red-400' : 'text-white'}`}>
                          {formatDateTime(selectedOrder.expectedEnd)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="label flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      实际归还时间
                    </label>
                    <input
                      type="datetime-local"
                      value={actualEnd}
                      onChange={(e) => {
                        setActualEnd(e.target.value);
                        if (selectedOrder && new Date(e.target.value) < new Date(selectedOrder.startTime)) {
                          setReturnTimeError('归还时间不能早于租用开始时间');
                        } else {
                          setReturnTimeError('');
                        }
                      }}
                      className="input"
                    />
                    {returnTimeError && <p className="text-xs text-red-400 mt-1">{returnTimeError}</p>}
                    {preview.usageHours > 0 && (
                      <p className="text-xs text-slate-400 mt-1">
                        实际使用时长：{preview.usageHours} 小时
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="card p-6">
                <h4 className="text-base font-semibold text-white mb-4">清洁检查</h4>
                <div className="space-y-4">
                  <div>
                    <label className="label">清洁状态</label>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { value: 'qualified', label: '合格', color: 'emerald' },
                        { value: 'needs_cleaning', label: '需清洁', color: 'amber' },
                        { value: 'needs_repair', label: '需维修', color: 'red' },
                      ].map((opt) => {
                        const active = cleaningStatus === opt.value;
                        const colorMap = {
                          emerald: active
                            ? 'bg-emerald-600/20 border-emerald-500/60 text-emerald-300 ring-emerald-500/30'
                            : 'bg-slate-800/60 border-slate-700/50 text-slate-300 hover:border-slate-600',
                          amber: active
                            ? 'bg-amber-600/20 border-amber-500/60 text-amber-300 ring-amber-500/30'
                            : 'bg-slate-800/60 border-slate-700/50 text-slate-300 hover:border-slate-600',
                          red: active
                            ? 'bg-red-600/20 border-red-500/60 text-red-300 ring-red-500/30'
                            : 'bg-slate-800/60 border-slate-700/50 text-slate-300 hover:border-slate-600',
                        } as const;
                        return (
                          <button
                            key={opt.value}
                            onClick={() => {
                              setCleaningStatus(opt.value as CleaningStatus);
                              if (opt.value === 'needs_cleaning' && cleaningFee === 0) setCleaningFee(50);
                              if (opt.value === 'needs_repair' && cleaningFee === 0) setCleaningFee(100);
                              if (opt.value === 'qualified') setCleaningFee(0);
                            }}
                            className={`p-3 rounded-lg border transition-all ${colorMap[opt.color]} ${active ? 'ring-2' : ''}`}
                          >
                            <p className="text-sm font-medium">{opt.label}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="label">清洁费用（元）</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={cleaningFee}
                      onChange={(e) => setCleaningFee(Number(e.target.value))}
                      className="input"
                    />
                  </div>
                </div>
              </div>

              <div className="card p-6">
                <h4 className="text-base font-semibold text-white mb-4">损坏检查</h4>
                <div className="space-y-4">
                  <div>
                    <label className="label">损坏赔偿费用（元）</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={damageFee}
                      onChange={(e) => setDamageFee(Number(e.target.value))}
                      className="input"
                    />
                  </div>
                  <div>
                    <label className="label">损坏备注</label>
                    <textarea
                      value={damageRemark}
                      onChange={(e) => setDamageRemark(e.target.value)}
                      className="input min-h-[80px]"
                      placeholder="描述损坏情况，无损坏请留空"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-1">
              <div className="card p-6 sticky top-4">
                <h4 className="text-sm font-medium text-slate-300 mb-4 flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-industrial-400" />
                  费用汇总
                </h4>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">基础租金</span>
                    <span className="text-white font-medium">{formatCurrency(preview.baseRent)}</span>
                  </div>

                  {preview.overtimePenalty > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-red-400 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        超期罚金
                      </span>
                      <span className="text-red-300 font-medium">
                        {formatCurrency(preview.overtimePenalty)}
                      </span>
                    </div>
                  )}
                  {cleaningFee > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">清洁费用</span>
                      <span className="text-white font-medium">{formatCurrency(cleaningFee)}</span>
                    </div>
                  )}
                  {damageFee > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-red-400">损坏赔偿</span>
                      <span className="text-red-300 font-medium">{formatCurrency(damageFee)}</span>
                    </div>
                  )}
                  <div className="border-t border-slate-700/50 my-2" />
                  <div className="text-xs text-slate-400 mb-2 font-medium">押金结算</div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 text-sm">收取押金</span>
                    <span className="text-amber-300">{formatCurrency(selectedModel.deposit)}</span>
                  </div>
                  {preview.total <= selectedModel.deposit ? (
                    <>
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-slate-400 text-sm">押金抵扣</span>
                        <span className="text-white">-{formatCurrency(preview.total)}</span>
                      </div>
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-emerald-400 text-sm">退还押金</span>
                        <span className="text-emerald-400 font-medium">{formatCurrency(selectedModel.deposit - preview.total)}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-slate-400 text-sm">押金抵扣</span>
                        <span className="text-white">-{formatCurrency(selectedModel.deposit)}</span>
                      </div>
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-red-400 text-sm">需补收</span>
                        <span className="text-red-400 font-medium">{formatCurrency(preview.total - selectedModel.deposit)}</span>
                      </div>
                    </>
                  )}
                </div>

                <button
                  onClick={handleSubmit}
                  disabled={!!returnTimeError}
                  className="w-full mt-6 btn-success py-3 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  确认归还
                </button>

                <p className="mt-3 text-xs text-slate-500 text-center">
                  <Sparkles className="w-3 h-3 inline mr-1" />
                  系统将自动更新设备状态并生成最终账单
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
