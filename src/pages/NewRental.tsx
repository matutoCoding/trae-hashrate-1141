import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { AllocationResult } from '@/types';
import { StatusBadge } from '@/components/StatusBadge';
import {
  User,
  Phone,
  Wrench,
  Calendar,
  Clock,
  DollarSign,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { allocateEquipment, getAvailableCount } from '@/utils/allocation';
import { calculateBaseRent, getRentBreakdown, estimateRentRange } from '@/utils/pricing';
import {
  formatCurrency,
  formatDateTime,
  daysBetween,
  hoursBetween,
  toLocalInputValue,
} from '@/utils/helpers';

export function NewRental() {
  const navigate = useNavigate();
  const { equipmentModels, equipments, orders, createRental } = useStore();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(now);
  nextWeek.setDate(nextWeek.getDate() + 4);

  const [form, setForm] = useState({
    tenantName: '',
    tenantPhone: '',
    equipmentModelId: equipmentModels[0]?.id || '',
    startTime: toLocalInputValue(tomorrow),
    expectedEnd: toLocalInputValue(nextWeek),
  });

  const selectedModel = equipmentModels.find((m) => m.id === form.equipmentModelId);

  const availableCount = useMemo(() => {
    if (!form.equipmentModelId || !form.startTime || !form.expectedEnd) return 0;
    return getAvailableCount(
      equipments,
      orders,
      form.equipmentModelId,
      form.startTime,
      form.expectedEnd
    );
  }, [equipments, orders, form.equipmentModelId, form.startTime, form.expectedEnd]);

  const allocationResult = useMemo(() => {
    if (!form.equipmentModelId || !form.startTime || !form.expectedEnd) return null;
    return allocateEquipment(
      equipments,
      orders,
      form.equipmentModelId,
      form.startTime,
      form.expectedEnd
    );
  }, [equipments, orders, form.equipmentModelId, form.startTime, form.expectedEnd]);

  const rentalDays = useMemo(() => {
    if (!form.startTime || !form.expectedEnd) return 0;
    return Math.max(1, daysBetween(form.startTime, form.expectedEnd));
  }, [form.startTime, form.expectedEnd]);

  const rentalHours = useMemo(() => {
    if (!form.startTime || !form.expectedEnd) return 0;
    return hoursBetween(form.startTime, form.expectedEnd);
  }, [form.startTime, form.expectedEnd]);

  const rentPreview = useMemo(() => {
    if (!selectedModel || !form.startTime || !form.expectedEnd) return null;
    return {
      breakdown: getRentBreakdown(selectedModel, form.startTime, form.expectedEnd),
      estimated: estimateRentRange(selectedModel, rentalDays),
      baseRent: calculateBaseRent(selectedModel, form.startTime, form.expectedEnd),
    };
  }, [selectedModel, form.startTime, form.expectedEnd, rentalDays]);

  const canProceedStep1 =
    form.tenantName.trim() !== '' &&
    form.tenantPhone.trim() !== '' &&
    form.equipmentModelId !== '' &&
    form.startTime !== '' &&
    form.expectedEnd !== '' &&
    new Date(form.expectedEnd) > new Date(form.startTime);

  const canProceedStep2 = allocationResult !== null;

  const handleSubmit = async () => {
    if (!allocationResult) return;
    setSubmitting(true);

    await new Promise((r) => setTimeout(r, 600));

    const result = createRental({
      tenantName: form.tenantName,
      tenantPhone: form.tenantPhone,
      equipmentId: allocationResult.equipment.id,
      equipmentModelId: form.equipmentModelId,
      startTime: new Date(form.startTime).toISOString(),
      expectedEnd: new Date(form.expectedEnd).toISOString(),
    });

    setSubmitting(false);
    if (result) {
      navigate(`/bills`);
    }
  };

  useEffect(() => {
    setStep(1);
  }, []);

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      <div className="card p-5">
        <div className="flex items-center justify-between">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center flex-1">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold transition-all ${
                  step >= s
                    ? 'bg-industrial-600 text-white shadow-lg shadow-industrial-600/30'
                    : 'bg-slate-800 text-slate-500 border border-slate-700'
                }`}
              >
                {step > s ? <CheckCircle2 className="w-5 h-5" /> : s}
              </div>
              <div className="ml-3">
                <p className={`text-sm font-medium ${step >= s ? 'text-white' : 'text-slate-500'}`}>
                  {s === 1 ? '填写信息' : s === 2 ? '系统分配' : '确认订单'}
                </p>
                <p className={`text-xs ${step >= s ? 'text-slate-400' : 'text-slate-600'}`}>
                  {s === 1 ? '租客与租期信息' : s === 2 ? '自动择优分配设备' : '确认费用并提交'}
                </p>
              </div>
              {s < 3 && <ChevronRight className={`w-5 h-5 mx-4 ${step > s ? 'text-industrial-500' : 'text-slate-700'}`} />}
            </div>
          ))}
        </div>
      </div>

      {step === 1 && (
        <div className="card p-6 animate-slide-up">
          <h3 className="text-lg font-display font-semibold text-white mb-5 flex items-center gap-2">
            <User className="w-5 h-5 text-industrial-400" />
            租客与租期信息
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="label flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-500" />
                租客姓名
              </label>
              <input
                type="text"
                value={form.tenantName}
                onChange={(e) => setForm({ ...form, tenantName: e.target.value })}
                className="input"
                placeholder="请输入租客姓名"
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-500" />
                联系电话
              </label>
              <input
                type="tel"
                value={form.tenantPhone}
                onChange={(e) => setForm({ ...form, tenantPhone: e.target.value })}
                className="input"
                placeholder="请输入联系电话"
              />
            </div>

            <div className="md:col-span-2">
              <label className="label flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-slate-500" />
                设备型号
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {equipmentModels.map((model) => {
                  const selected = form.equipmentModelId === model.id;
                  return (
                    <button
                      key={model.id}
                      onClick={() => setForm({ ...form, equipmentModelId: model.id })}
                      className={`p-4 rounded-lg border text-left transition-all ${
                        selected
                          ? 'bg-industrial-600/20 border-industrial-500/60 ring-2 ring-industrial-500/30'
                          : 'bg-slate-800/50 border-slate-700 hover:border-slate-600 hover:bg-slate-800'
                      }`}
                    >
                      <p className={`font-medium text-sm ${selected ? 'text-white' : 'text-slate-200'}`}>
                        {model.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{model.category}</p>
                      <p className="text-xs text-industrial-400 mt-2">{formatCurrency(model.basePrice)} 起</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="label flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                租用开始时间
              </label>
              <input
                type="datetime-local"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                预计归还时间
              </label>
              <input
                type="datetime-local"
                value={form.expectedEnd}
                onChange={(e) => setForm({ ...form, expectedEnd: e.target.value })}
                className="input"
              />
            </div>
          </div>

          {selectedModel && form.startTime && form.expectedEnd && new Date(form.expectedEnd) > new Date(form.startTime) && (
            <div className="mt-6 p-5 rounded-xl bg-gradient-to-br from-industrial-900/40 to-slate-900/80 border border-industrial-700/30">
              <div className="flex items-start justify-between flex-wrap gap-4">
                <div>
                  <p className="text-xs text-slate-400 mb-1">租期</p>
                  <p className="text-2xl font-bold text-white font-display">
                    {rentalDays} 天 <span className="text-base text-slate-400 font-normal">（{rentalHours}小时）</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400 mb-1">预估租金</p>
                  <p className="text-2xl font-bold text-industrial-300 font-display">
                    {rentPreview && rentPreview.estimated.min === rentPreview.estimated.max
                      ? formatCurrency(rentPreview.estimated.min)
                      : `${formatCurrency(rentPreview?.estimated.min || 0)} ~ ${formatCurrency(rentPreview?.estimated.max || 0)}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400 mb-1">可用设备</p>
                  <p className={`text-2xl font-bold font-display ${availableCount > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {availableCount} 台
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400 mb-1">需支付押金</p>
                  <p className="text-2xl font-bold text-amber-300 font-display">
                    {formatCurrency(selectedModel.deposit)}
                  </p>
                </div>
              </div>

              {rentPreview && (
                <div className="mt-4 pt-4 border-t border-slate-700/60 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">计费方式</p>
                    <p className="text-slate-300 mt-1">
                      {rentPreview.breakdown.days <= selectedModel.baseDays
                        ? `短租起步价（${selectedModel.baseDays}天内）`
                        : rentPreview.breakdown.appliedCap
                        ? `已达封顶价（${selectedModel.capDays}天或${formatCurrency(selectedModel.capPrice)}）`
                        : `起步价 + 追加${rentPreview.breakdown.extraDays}天`}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">费用明细</p>
                    <p className="text-slate-300 mt-1">
                      {formatCurrency(rentPreview.breakdown.basePrice)} × 起步
                      {rentPreview.breakdown.extraDays > 0 && (
                        <>
                          {' + '}
                          {formatCurrency(rentPreview.breakdown.dailyRate)} × {rentPreview.breakdown.extraDays}天
                        </>
                      )}
                      {rentPreview.breakdown.appliedCap && (
                        <span className="text-amber-400 ml-1">（封顶拦截）</span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">超期规则</p>
                    <p className="text-slate-300 mt-1">
                      {formatCurrency(selectedModel.overtimeRate)}/小时，每日上限 {formatCurrency(selectedModel.overtimeDailyCap)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {form.expectedEnd && form.startTime && new Date(form.expectedEnd) <= new Date(form.startTime) && (
            <div className="mt-4 p-4 rounded-lg bg-red-900/20 border border-red-700/40 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <p className="text-sm text-red-300">预计归还时间必须晚于租用开始时间</p>
            </div>
          )}

          {selectedModel && availableCount === 0 && canProceedStep1 && (
            <div className="mt-4 p-4 rounded-lg bg-amber-900/20 border border-amber-700/40 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0" />
              <p className="text-sm text-amber-300">该时段内此型号暂无可用设备，请调整时间或选择其他型号</p>
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <button
              onClick={() => setStep(2)}
              disabled={!canProceedStep1 || availableCount === 0}
              className="btn-primary"
            >
              <Sparkles className="w-4 h-4" />
              智能分配设备
            </button>
          </div>
        </div>
      )}

      {step === 2 && allocationResult && selectedModel && (
        <div className="card p-6 animate-slide-up">
          <h3 className="text-lg font-display font-semibold text-white mb-5 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-industrial-400" />
            系统自动分配结果
          </h3>

          <div className="p-5 rounded-xl bg-gradient-to-br from-emerald-900/30 via-slate-900/80 to-industrial-900/20 border border-emerald-700/30">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-xl bg-emerald-600/20 text-emerald-400">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <p className="text-white font-semibold text-lg">分配成功</p>
                <p className="text-sm text-slate-400">系统综合负载均衡、清洁状态、排期灵活度等多因子评分，从 {availableCount} 台可用设备中择优分配</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-800/60">
                  <span className="text-slate-400 text-sm">设备编号</span>
                  <span className="text-white font-mono text-sm">{allocationResult.equipment.id}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-800/60">
                  <span className="text-slate-400 text-sm">设备名称</span>
                  <span className="text-white font-medium">{allocationResult.equipment.name}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-800/60">
                  <span className="text-slate-400 text-sm">设备型号</span>
                  <span className="text-white">{selectedModel.name}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-800/60">
                  <span className="text-slate-400 text-sm">当前状态</span>
                  <StatusBadge status={allocationResult.equipment.status} />
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-800/60">
                  <span className="text-slate-400 text-sm">累计使用</span>
                  <span className="text-white">{allocationResult.equipment.totalUsageHours} 小时</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-800/60">
                  <span className="text-slate-400 text-sm">最近清洁</span>
                  <span className="text-white">{allocationResult.equipment.lastCleanDate}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-800/60">
                  <span className="text-slate-400 text-sm">购置日期</span>
                  <span className="text-white">{allocationResult.equipment.purchaseDate}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 p-4 rounded-lg bg-slate-800/40 border border-slate-700/50">
              <h4 className="text-sm font-medium text-white mb-3">分配依据（综合评分 {allocationResult.score} 分）</h4>
              <ul className="space-y-2">
                {allocationResult.reasons.map((reason, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className="text-emerald-400 mt-0.5">●</span>
                    <span className="text-slate-300">{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-slate-800/50 border border-slate-700/50">
              <p className="text-xs text-slate-500">租期</p>
              <p className="text-white font-semibold mt-1">{rentalDays}天</p>
            </div>
            <div className="p-4 rounded-lg bg-slate-800/50 border border-slate-700/50">
              <p className="text-xs text-slate-500">基础租金</p>
              <p className="text-industrial-300 font-semibold mt-1">{formatCurrency(rentPreview?.baseRent || 0)}</p>
            </div>
            <div className="p-4 rounded-lg bg-slate-800/50 border border-slate-700/50">
              <p className="text-xs text-slate-500">押金</p>
              <p className="text-amber-300 font-semibold mt-1">{formatCurrency(selectedModel.deposit)}</p>
            </div>
            <div className="p-4 rounded-lg bg-slate-800/50 border border-slate-700/50">
              <p className="text-xs text-slate-500">合计预付</p>
              <p className="text-white font-bold text-lg mt-1">
                {formatCurrency((rentPreview?.baseRent || 0) + selectedModel.deposit)}
              </p>
            </div>
          </div>

          <div className="mt-6 flex justify-between">
            <button onClick={() => setStep(1)} className="btn-secondary">
              返回修改
            </button>
            <button onClick={() => setStep(3)} disabled={!canProceedStep2} className="btn-primary">
              确认并提交
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && allocationResult && selectedModel && (
        <div className="card p-6 animate-slide-up">
          <h3 className="text-lg font-display font-semibold text-white mb-5 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-industrial-400" />
            确认订单信息
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-5">
              <div className="p-4 rounded-lg bg-slate-800/40 border border-slate-700/50">
                <h4 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-slate-500" />
                  租客信息
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">姓名</span>
                    <span className="text-white">{form.tenantName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">电话</span>
                    <span className="text-white">{form.tenantPhone}</span>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-800/40 border border-slate-700/50">
                <h4 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-slate-500" />
                  设备信息
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">型号</span>
                    <span className="text-white">{selectedModel.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">设备编号</span>
                    <span className="text-white font-mono">{allocationResult.equipment.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">设备名称</span>
                    <span className="text-white">{allocationResult.equipment.name}</span>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-800/40 border border-slate-700/50">
                <h4 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-slate-500" />
                  租期信息
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">开始时间</span>
                    <span className="text-white">{formatDateTime(form.startTime)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">预计归还</span>
                    <span className="text-white">{formatDateTime(form.expectedEnd)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">租期时长</span>
                    <span className="text-white">{rentalDays}天（{rentalHours}小时）</span>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="p-5 rounded-xl bg-gradient-to-br from-industrial-900/40 to-slate-900/80 border border-industrial-700/30 sticky top-4">
                <h4 className="text-sm font-medium text-slate-300 mb-4 flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-industrial-400" />
                  费用明细
                </h4>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">基础租金</span>
                    <span className="text-white font-medium">{formatCurrency(rentPreview?.baseRent || 0)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-slate-500">
                    <span>
                      {rentPreview?.breakdown.days && rentPreview.breakdown.days <= selectedModel.baseDays
                        ? `短租起步（${selectedModel.baseDays}天内）`
                        : rentPreview?.breakdown.appliedCap
                        ? `封顶价拦截`
                        : `起步 + ${rentPreview?.breakdown.extraDays}天追加`}
                    </span>
                  </div>
                  <div className="border-t border-slate-700/50 my-2" />
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">押金（可退）</span>
                    <span className="text-amber-300 font-medium">{formatCurrency(selectedModel.deposit)}</span>
                  </div>
                  <div className="border-t border-slate-700/50 my-2" />
                  <div className="flex justify-between items-center pt-2">
                    <span className="text-white font-medium text-base">应付总额</span>
                    <span className="text-white font-bold text-2xl font-display">
                      {formatCurrency((rentPreview?.baseRent || 0) + selectedModel.deposit)}
                    </span>
                  </div>
                </div>

                <div className="mt-5 p-3 rounded-lg bg-slate-800/50 border border-slate-700/50">
                  <p className="text-xs text-slate-400">
                    <strong className="text-slate-300">超期说明：</strong>超期 {formatCurrency(selectedModel.overtimeRate)}/小时罚金，每日上限 {formatCurrency(selectedModel.overtimeDailyCap)}。归还时需通过清洁检查。
                  </p>
                </div>

                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="w-full mt-5 btn-success py-3 text-base"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      提交中...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      确认提交订单
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <button onClick={() => setStep(2)} className="btn-secondary">
              返回上一步
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
