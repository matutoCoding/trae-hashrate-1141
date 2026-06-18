import { useState, useMemo, useEffect } from 'react';
import { useStore } from '@/store';
import { StatusBadge } from '@/components/StatusBadge';
import { ChevronLeft, ChevronRight, CalendarDays, User, Clock, GripVertical } from 'lucide-react';
import { formatDate, formatDateTime, getEquipmentModelById } from '@/utils/helpers';

export function Schedule() {
  const { equipments, equipmentModels, orders, activateReservations, markOverdueOrders } = useStore();

  useEffect(() => {
    activateReservations();
    markOverdueOrders();
  }, []);
  const [selectedModel, setSelectedModel] = useState<string>('all');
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
    if (selectedModel === 'all') return equipments;
    return equipments.filter((e) => e.modelId === selectedModel);
  }, [equipments, selectedModel]);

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

      <div className="card p-5">
        <h3 className="text-lg font-display font-semibold text-white mb-4">即将到期（3天内）</h3>
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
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
              {orders
                .filter((o) => {
                  if (o.status !== 'active' && o.status !== 'overdue') return false;
                  const now = new Date();
                  const expected = new Date(o.expectedEnd);
                  const diffDays = (expected.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
                  return diffDays <= 3;
                })
                .sort((a, b) => new Date(a.expectedEnd).getTime() - new Date(b.expectedEnd).getTime())
                .map((order) => {
                  const eq = equipments.find((e) => e.id === order.equipmentId);
                  const now = new Date();
                  const expected = new Date(order.expectedEnd);
                  const diffMs = expected.getTime() - now.getTime();
                  const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));
                  const overdue = diffMs < 0;
                  return (
                    <tr key={order.id}>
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
                          <Clock className={`w-3.5 h-3.5 ${overdue ? 'text-red-400' : 'text-amber-400'}`} />
                          <span className={`text-sm font-medium ${overdue ? 'text-red-400' : 'text-amber-300'}`}>
                            {overdue ? `逾期${Math.abs(diffHours)}小时` : `${diffHours}小时`}
                          </span>
                        </div>
                      </td>
                      <td><StatusBadge status={order.status} /></td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
