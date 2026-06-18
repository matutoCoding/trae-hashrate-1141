import { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '@/store';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import { ChevronLeft, ChevronRight, CalendarDays, User, Clock, GripVertical, Search } from 'lucide-react';
import { formatDate, formatDateTime, formatCurrency, getEquipmentModelById } from '@/utils/helpers';

export function Schedule() {
  const { equipments, equipmentModels, orders, bills, activateReservations, markOverdueOrders } = useStore();

  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    activateReservations();
    markOverdueOrders();
  }, []);
  const [selectedModel, setSelectedModel] = useState<string>('all');
  const [tenantFilter, setTenantFilter] = useState('');

  useEffect(() => {
    const modelFromUrl = searchParams.get('model');
    if (modelFromUrl && equipmentModels.some((m) => m.id === modelFromUrl)) {
      setSelectedModel(modelFromUrl);
    }
    const tenantFromUrl = searchParams.get('tenant');
    if (tenantFromUrl) {
      setTenantFilter(tenantFromUrl);
    }
  }, [searchParams, equipmentModels]);

  useEffect(() => {
    const params: Record<string, string> = {};
    if (selectedModel !== 'all') params.model = selectedModel;
    if (tenantFilter.trim() !== '') params.tenant = tenantFilter;
    setSearchParams(params, { replace: true });
  }, [selectedModel, tenantFilter, setSearchParams]);
  const [selectedScheduleOrder, setSelectedScheduleOrder] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d;
  });
  const daysToShow = 14;

  const dates = useMemo(() => {
    return Array.from({ length: daysToShow }, (_, i) => {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [startDate, daysToShow]);

  const filteredEquipments = useMemo(() => {
    let result = equipments;
    if (selectedModel !== 'all') {
      result = result.filter((e) => e.modelId === selectedModel);
    }
    if (tenantFilter.trim() !== '') {
      const lower = tenantFilter.toLowerCase();
      result = result.filter((eq) => {
        const eqOrders = orders.filter(
          (o) => o.equipmentId === eq.id && o.status !== 'cancelled'
        );
        return eqOrders.some((o) => o.tenantName.toLowerCase().includes(lower));
      });
    }
    return result;
  }, [equipments, selectedModel, tenantFilter, orders]);

  const getEquipmentOrders = (equipmentId: string) => {
    return orders.filter(
      (o) => o.equipmentId === equipmentId && o.status !== 'cancelled'
    );
  };

  const getOrderPosition = (order: { startTime: string; expectedEnd: string; actualEnd?: string }) => {
    const orderStart = new Date(order.startTime);
    const orderEnd = order.actualEnd ? new Date(order.actualEnd) : new Date(order.expectedEnd);

    const firstDate = new Date(dates[0]);
    firstDate.setHours(0, 0, 0, 0);
    const lastDate = new Date(dates[dates.length - 1]);
    lastDate.setHours(23, 59, 59, 999);

    const viewStart = firstDate.getTime();
    const viewEnd = lastDate.getTime();
    const viewSpan = viewEnd - viewStart;

    const effectiveStart = Math.max(orderStart.getTime(), viewStart);
    const effectiveEnd = Math.min(orderEnd.getTime(), viewEnd);

    if (effectiveEnd <= viewStart || effectiveStart >= viewEnd) {
      return null;
    }

    const left = ((effectiveStart - viewStart) / viewSpan) * 100;
    const width = Math.max(((effectiveEnd - effectiveStart) / viewSpan) * 100, 2);

    return { left: `${left}%`, width: `${width}%` };
  };

  const orderColors: Record<string, string> = {
    active: 'bg-industrial-600/80 border-industrial-400/60',
    returned: 'bg-emerald-700/60 border-emerald-500/40',
    overdue: 'bg-red-600/80 border-red-400/60',
    reserved: 'bg-sky-500/70 border-sky-400/60',
  };

  const shiftDate = (days: number) => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + days);
    setStartDate(d);
  };

  const selectedOrder = selectedScheduleOrder
    ? orders.find((o) => o.id === selectedScheduleOrder)
    : null;

  const selectedBill = selectedOrder
    ? bills.find((b) => b.orderId === selectedOrder.id)
    : null;

  const selectedEquipment = selectedOrder
    ? equipments.find((e) => e.id === selectedOrder.equipmentId)
    : null;

  const selectedModelObj = selectedOrder
    ? getEquipmentModelById(equipmentModels, selectedOrder.equipmentModelId)
    : null;

  type AlertType = 'starting' | 'expiring' | 'overdue';

  const alertOrders = useMemo(() => {
    const now = new Date();
    const result: { order: typeof orders[0]; alertType: AlertType; urgency: number }[] = [];

    for (const o of orders) {
      if (o.status === 'cancelled' || o.status === 'returned') continue;

      if (o.status === 'reserved') {
        const start = new Date(o.startTime);
        const hoursUntilStart = (start.getTime() - now.getTime()) / (1000 * 60 * 60);
        if (hoursUntilStart > 0 && hoursUntilStart <= 24) {
          result.push({ order: o, alertType: 'starting', urgency: 2000 + hoursUntilStart });
        }
      }

      if (o.status === 'active') {
        const expected = new Date(o.expectedEnd);
        const diffHours = (expected.getTime() - now.getTime()) / (1000 * 60 * 60);
        if (diffHours <= 72) {
          const isOverdue = diffHours < 0;
          result.push({
            order: o,
            alertType: isOverdue ? 'overdue' : 'expiring',
            urgency: isOverdue ? Math.abs(diffHours) : 1000 + diffHours,
          });
        }
      }

      if (o.status === 'overdue') {
        const expected = new Date(o.expectedEnd);
        const diffHours = (now.getTime() - expected.getTime()) / (1000 * 60 * 60);
        result.push({ order: o, alertType: 'overdue', urgency: diffHours });
      }
    }

    result.sort((a, b) => b.urgency - a.urgency);
    return result;
  }, [orders]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="card p-5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => shiftDate(-7)}
              className="p-2 rounded-md bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 px-4 py-2 rounded-md bg-slate-800/60 border border-slate-700">
              <CalendarDays className="w-4 h-4 text-industrial-400" />
              <span className="text-sm text-white font-medium">
                {formatDate(dates[0])} ~ {formatDate(dates[dates.length - 1])}
              </span>
            </div>
            <button
              onClick={() => shiftDate(7)}
              className="p-2 rounded-md bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                const d = new Date();
                d.setDate(d.getDate() - 1);
                setStartDate(d);
              }}
              className="btn-secondary text-sm"
            >
              今天
            </button>
          </div>

          <div className="flex-1" />

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="input-sm w-full lg:w-64"
            >
              <option value="all">全部型号</option>
              {equipmentModels.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="筛选租客姓名..."
                value={tenantFilter}
                onChange={(e) => setTenantFilter(e.target.value)}
                className="pl-9 input-sm w-full lg:w-64"
              />
            </div>

            <button
              onClick={() => {
                setSelectedModel('all');
                setTenantFilter('');
              }}
              className="btn-secondary text-sm whitespace-nowrap"
            >
              重置筛选
            </button>

            {(selectedModel !== 'all' || tenantFilter !== '') && (
              <button
                onClick={() => {
                  setSelectedModel('all');
                  setTenantFilter('');
                  setSearchParams({});
                }}
                className="btn-secondary text-sm whitespace-nowrap"
              >
                清除筛选
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-industrial-600/80" />
            <span className="text-slate-400">进行中</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-red-600/80" />
            <span className="text-slate-400">已逾期</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-700/60" />
            <span className="text-slate-400">已归还</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-sky-500/70" />
            <span className="text-slate-400">已预约</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-600/60 border border-amber-400/40" />
            <span className="text-slate-400">今日</span>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <div style={{ minWidth: Math.max(1000, filteredEquipments.length > 0 ? 800 : 0) }}>
            <div className="sticky top-0 z-10 bg-slate-900/95 border-b border-slate-800">
              <div className="flex">
                <div className="w-56 flex-shrink-0 p-3 border-r border-slate-800">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">设备</p>
                </div>
                <div className="flex flex-1">
                  {dates.map((d, i) => {
                    const isToday = d.toDateString() === new Date().toDateString();
                    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                    return (
                      <div
                        key={i}
                        className={`flex-1 p-2 text-center border-r border-slate-800 min-w-[80px] ${
                          isToday ? 'bg-amber-600/10' : isWeekend ? 'bg-slate-800/30' : ''
                        }`}
                      >
                        <p className={`text-xs font-medium ${isToday ? 'text-amber-300' : 'text-slate-400'}`}>
                          {['日', '一', '二', '三', '四', '五', '六'][d.getDay()]}
                        </p>
                        <p className={`text-sm font-semibold ${isToday ? 'text-amber-200' : 'text-slate-200'}`}>
                          {d.getMonth() + 1}/{d.getDate()}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              {filteredEquipments.length === 0 ? (
                <p className="text-center text-slate-500 py-12">暂无设备数据</p>
              ) : (
                filteredEquipments.map((eq) => {
                  const model = getEquipmentModelById(equipmentModels, eq.modelId);
                  const eqOrders = getEquipmentOrders(eq.id);

                  return (
                    <div key={eq.id} className="flex border-b border-slate-800/60 hover:bg-slate-800/30 transition-colors">
                      <div className="w-56 flex-shrink-0 p-3 border-r border-slate-800 flex items-start gap-2">
                        <GripVertical className="w-4 h-4 text-slate-600 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-white truncate">{eq.name}</p>
                          <p className="text-xs text-slate-500 truncate">{model?.name}</p>
                          <div className="mt-1">
                            <StatusBadge status={eq.status} size="sm" />
                          </div>
                        </div>
                      </div>
                      <div className="relative flex-1 h-16">
                        {dates.map((d, i) => {
                          const isToday = d.toDateString() === new Date().toDateString();
                          const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                          return (
                            <div
                              key={i}
                              className={`absolute top-0 bottom-0 border-r border-slate-800/40 min-w-[80px] ${
                                isToday ? 'bg-amber-600/5' : isWeekend ? 'bg-slate-800/10' : ''
                              }`}
                              style={{ left: `${(i / daysToShow) * 100}%`, width: `${100 / daysToShow}%` }}
                            />
                          );
                        })}

                        {eqOrders.map((order) => {
                          const pos = getOrderPosition(order);
                          if (!pos) return null;
                          return (
                            <div
                              key={order.id}
                              className={`absolute top-2 bottom-2 rounded-md border ${orderColors[order.status] || orderColors.active} overflow-hidden group cursor-pointer transition-all hover:z-10`}
                              style={pos}
                              title={`${order.tenantName} - ${formatDateTime(order.startTime)} ~ ${formatDateTime(order.expectedEnd)}`}
                              onClick={() => setSelectedScheduleOrder(order.id)}
                            >
                              <div className="h-full px-2 py-1 flex items-center min-w-0">
                                <User className="w-3 h-3 text-white/80 flex-shrink-0" />
                                <span className="text-xs text-white ml-1 truncate font-medium">
                                  {order.tenantName}
                                </span>
                              </div>
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors pointer-events-none" />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={!!selectedScheduleOrder}
        onClose={() => setSelectedScheduleOrder(null)}
        title="订单详情"
        size="md"
      >
        {selectedOrder && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-slate-500 mb-1">订单号</p>
                <p className="text-sm font-mono text-industrial-400">{selectedOrder.id}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">订单状态</p>
                <StatusBadge status={selectedOrder.status} size="sm" />
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">租客姓名</p>
                <p className="text-sm text-white">{selectedOrder.tenantName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">联系电话</p>
                <p className="text-sm text-slate-300">{selectedOrder.tenantPhone}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">开始时间</p>
                <p className="text-sm text-slate-300">{formatDateTime(selectedOrder.startTime)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">预计结束</p>
                <p className="text-sm text-slate-300">{formatDateTime(selectedOrder.expectedEnd)}</p>
              </div>
              {selectedOrder.actualEnd && (
                <div>
                  <p className="text-xs text-slate-500 mb-1">实际结束</p>
                  <p className="text-sm text-slate-300">{formatDateTime(selectedOrder.actualEnd)}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-slate-500 mb-1">设备名称</p>
                <p className="text-sm text-white">{selectedEquipment?.name || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">设备型号</p>
                <p className="text-sm text-slate-300">{selectedModelObj?.name || '-'}</p>
              </div>
            </div>

            {selectedBill && (
              <div className="border-t border-slate-700 pt-4">
                <p className="text-xs text-slate-500 mb-2">账单信息</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-500 mb-0.5">账单金额</p>
                    <p className="text-sm font-medium text-white">{formatCurrency(selectedBill.totalAmount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-0.5">支付状态</p>
                    <StatusBadge status={selectedBill.paymentStatus} size="sm" />
                  </div>
                </div>
              </div>
            )}

            <div className="border-t border-slate-700 pt-4 flex items-center gap-4">
              <Link
                to="/rental/list"
                className="btn-secondary text-sm"
                onClick={() => setSelectedScheduleOrder(null)}
              >
                查看订单
              </Link>
              <Link
                to="/schedule"
                className="btn-secondary text-sm"
                onClick={() => setSelectedScheduleOrder(null)}
              >
                查看排期
              </Link>
            </div>
          </div>
        )}
      </Modal>

      <div className="card p-5">
        <h3 className="text-lg font-display font-semibold text-white mb-4">临近提醒</h3>
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>类型</th>
                <th>订单号</th>
                <th>租客</th>
                <th>设备</th>
                <th>租用开始</th>
                <th>预计归还</th>
                <th>剩余时间</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {alertOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-slate-500 py-8">暂无临近提醒</td>
                </tr>
              ) : (
                alertOrders.map(({ order, alertType }) => {
                  const eq = equipments.find((e) => e.id === order.equipmentId);
                  const now = new Date();
                  const expected = new Date(order.expectedEnd);
                  const diffMs = expected.getTime() - now.getTime();
                  const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));
                  const overdue = diffMs < 0;

                  const start = new Date(order.startTime);
                  const hoursUntilStart = Math.ceil((start.getTime() - now.getTime()) / (1000 * 60 * 60));

                  let typeLabel: string;
                  let typeStyle: string;
                  if (alertType === 'starting') {
                    typeLabel = '即将开始';
                    typeStyle = 'bg-sky-600/20 text-sky-300 border-sky-500/30';
                  } else if (alertType === 'overdue') {
                    typeLabel = '已逾期';
                    typeStyle = 'bg-red-600/20 text-red-300 border-red-500/30';
                  } else {
                    typeLabel = '即将到期';
                    typeStyle = 'bg-amber-600/20 text-amber-300 border-amber-500/30';
                  }

                  return (
                    <tr
                      key={order.id}
                      className="cursor-pointer hover:bg-slate-800/60 transition-colors"
                      onClick={() => setSelectedScheduleOrder(order.id)}
                    >
                      <td>
                        <span className={`badge border px-2 py-0.5 text-xs ${typeStyle}`}>
                          {typeLabel}
                        </span>
                      </td>
                      <td className="font-mono text-xs text-industrial-400">{order.id}</td>
                      <td>
                        <p className="text-white">{order.tenantName}</p>
                        <p className="text-xs text-slate-500">{order.tenantPhone}</p>
                      </td>
                      <td className="text-slate-200">{eq?.name}</td>
                      <td className="text-slate-400 text-sm">{formatDateTime(order.startTime)}</td>
                      <td className="text-sm">
                        <span className={overdue ? 'text-red-400 font-medium' : 'text-slate-300'}>
                          {formatDateTime(order.expectedEnd)}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <Clock className={`w-3.5 h-3.5 ${alertType === 'overdue' ? 'text-red-400' : alertType === 'starting' ? 'text-sky-400' : 'text-amber-400'}`} />
                          <span className={`text-sm font-medium ${alertType === 'overdue' ? 'text-red-400' : alertType === 'starting' ? 'text-sky-300' : 'text-amber-300'}`}>
                            {alertType === 'starting'
                              ? `${hoursUntilStart}小时后开始`
                              : overdue
                                ? `逾期${Math.abs(diffHours)}小时`
                                : `${diffHours}小时`}
                          </span>
                        </div>
                      </td>
                      <td><StatusBadge status={order.status} /></td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
