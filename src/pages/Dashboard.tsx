import { useStore } from '@/store';
import { StatCard } from '@/components/StatCard';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Wrench,
  Package,
  AlertTriangle,
  DollarSign,
  ArrowRight,
  FilePlus2,
  PackageCheck,
  Receipt,
  Clock,
  CalendarClock,
  TrendingUp,
  Eye,
  Calendar,
  Calculator,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency, formatDateTime } from '@/utils/helpers';
import { calculateBaseRent, calculateOvertimePenalty } from '@/utils/pricing';
import { useEffect } from 'react';

export function Dashboard() {
  const { equipments, orders, bills, equipmentModels, activateReservations, markOverdueOrders } = useStore();

  useEffect(() => {
    activateReservations();
    markOverdueOrders();
  }, [activateReservations, markOverdueOrders]);

  const idleCount = equipments.filter((e) => e.status === 'idle').length;
  const rentedCount = equipments.filter((e) => e.status === 'rented').length;
  const maintenanceCount = equipments.filter((e) => e.status === 'maintenance').length;
  const reservedOrders = orders.filter((o) => o.status === 'reserved');
  const activeOrders = orders.filter((o) => o.status === 'active' || o.status === 'overdue');
  const overdueOrders = orders.filter((o) => o.status === 'overdue');
  const today = new Date();
  const todayDueOrders = orders.filter((o) => {
    if (o.status !== 'active') return false;
    const due = new Date(o.expectedEnd);
    return due.toDateString() === today.toDateString();
  });
  const monthlyRevenue = bills
    .filter((b) => b.paymentStatus === 'paid')
    .reduce((sum, b) => sum + b.totalAmount, 0);
  const pendingAmount = bills
    .filter((b) => b.paymentStatus === 'unpaid')
    .reduce((sum, b) => sum + b.totalAmount, 0);
  const utilizationRate =
    equipments.length > 0 ? Math.round((rentedCount / equipments.length) * 100) : 0;

  const recentBills = [...bills]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const modelStats = equipmentModels.map((model) => {
    const modelEquipments = equipments.filter((e) => e.modelId === model.id);
    const rented = modelEquipments.filter((e) => e.status === 'rented').length;
    return {
      ...model,
      total: modelEquipments.length,
      rented,
      idle: modelEquipments.filter((e) => e.status === 'idle').length,
    };
  });

  const now = new Date();
  const ms24h = 24 * 60 * 60 * 1000;

  const startingWithin24h = orders.filter((o) => {
    if (o.status !== 'reserved') return false;
    const start = new Date(o.startTime).getTime();
    return start > now.getTime() && start - now.getTime() <= ms24h;
  });

  const dueWithin24h = orders.filter((o) => {
    if (o.status !== 'active') return false;
    const due = new Date(o.expectedEnd).getTime();
    return due > now.getTime() && due - now.getTime() <= ms24h;
  });

  const opsModelCards = equipmentModels.map((model) => {
    const modelEquipments = equipments.filter((e) => e.modelId === model.id);
    const modelRented = modelEquipments.filter((e) => e.status === 'rented').length;
    const modelTotal = modelEquipments.length;
    const modelUtilRate = modelTotal > 0 ? Math.round((modelRented / modelTotal) * 100) : 0;

    const modelReservedCount = orders.filter(
      (o) => o.status === 'reserved' && o.equipmentModelId === model.id
    ).length;

    const modelOrders = orders.filter((o) => o.equipmentModelId === model.id);
    const returnedOrders = modelOrders.filter((o) => o.status === 'returned');

    const avgTurnoverDays = (() => {
      if (returnedOrders.length === 0) return 0;
      const totalDays = returnedOrders.reduce((sum, order) => {
        const start = new Date(order.startTime).getTime();
        const end = new Date(order.actualEnd!).getTime();
        return sum + Math.max(0, (end - start) / ms24h);
      }, 0);
      return Math.round((totalDays / returnedOrders.length) * 10) / 10;
    })();

    const idleEquipmentCount = modelEquipments.filter((e) => e.status === 'idle').length;
    const idleRate = modelTotal > 0 ? Math.round((idleEquipmentCount / modelTotal) * 100) : 0;

    const overdueCount = modelOrders.filter((o) => {
      if (o.status === 'overdue') return true;
      if (o.status === 'returned' && o.actualEnd && o.expectedEnd) {
        return new Date(o.actualEnd).getTime() > new Date(o.expectedEnd).getTime();
      }
      return false;
    }).length;

    const maintenanceCountForModel = modelEquipments.filter(
      (e) => e.status === 'maintenance'
    ).length;

    const modelOrderIds = new Set(modelOrders.map((o) => o.id));
    const returnedOrderIds = new Set(returnedOrders.map((o) => o.id));
    const pastActualRevenue = bills
      .filter((b) => b.paymentStatus === 'paid' && modelOrderIds.has(b.orderId) && returnedOrderIds.has(b.orderId))
      .reduce((sum, b) => sum + b.baseRent + b.overtimePenalty, 0);

    const inProgressOrders = orders.filter(
      (o) => (o.status === 'active' || o.status === 'overdue') && o.equipmentModelId === model.id
    );
    const inProgressEstimate = inProgressOrders.reduce((sum, order) => {
      const startTime = new Date(order.startTime);
      const expectedEnd = new Date(order.expectedEnd);
      const minEnd = new Date(startTime.getTime() + ms24h);
      const effectiveEnd = now.getTime() < minEnd.getTime() ? minEnd : now;
      const estBaseRent = calculateBaseRent(model, startTime, effectiveEnd);
      const estOvertime = calculateOvertimePenalty(model, expectedEnd, effectiveEnd);
      return sum + estBaseRent + estOvertime;
    }, 0);

    const reservedOrderList = orders.filter(
      (o) => o.status === 'reserved' && o.equipmentModelId === model.id
    );
    const reservedEstimate = reservedOrderList.reduce((sum, order) => {
      return sum + calculateBaseRent(model, order.startTime, order.expectedEnd);
    }, 0);

    return {
      id: model.id,
      name: model.name,
      category: model.category,
      reservedCount: modelReservedCount,
      rentedCount: modelRented,
      totalCount: modelTotal,
      utilRate: modelUtilRate,
      pastActualRevenue,
      inProgressEstimate,
      reservedEstimate,
      avgTurnoverDays,
      idleEquipmentCount,
      currentlyIdleCount: idleEquipmentCount,
      idleRate,
      overdueCount,
      maintenanceCount: maintenanceCountForModel,
    };
  });

  const totalReservedEstimate = opsModelCards.reduce((sum, c) => sum + c.reservedEstimate, 0);
  const totalInProgressEstimate = opsModelCards.reduce((sum, c) => sum + c.inProgressEstimate, 0);
  const totalPastActualRevenue = opsModelCards.reduce((sum, c) => sum + c.pastActualRevenue, 0);
  const grandTotalEstimate = totalReservedEstimate + totalInProgressEstimate + totalPastActualRevenue;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="设备总数"
          value={equipments.length}
          icon={Wrench}
          iconBg="bg-industrial-600/30 text-industrial-300"
          gradient="from-industrial-800/30 to-slate-900/60"
          trend={{ value: `空闲 ${idleCount} / 在租 ${rentedCount}`, up: true }}
        />
        <StatCard
          title="预约订单"
          value={reservedOrders.length}
          icon={CalendarClock}
          iconBg="bg-sky-600/30 text-sky-300"
          gradient="from-sky-800/20 to-slate-900/60"
          trend={{ value: '等待生效', up: true }}
        />
        <StatCard
          title="进行中订单"
          value={activeOrders.length}
          icon={Package}
          iconBg="bg-emerald-600/30 text-emerald-300"
          gradient="from-emerald-800/20 to-slate-900/60"
          trend={{ value: `今日到期 ${todayDueOrders.length}`, up: true }}
        />
        <StatCard
          title="逾期订单"
          value={overdueOrders.length}
          icon={AlertTriangle}
          iconBg="bg-red-600/30 text-red-300"
          gradient="from-red-800/20 to-slate-900/60"
          trend={{ value: '需及时处理', up: false }}
        />
        <StatCard
          title="本月营收"
          value={formatCurrency(monthlyRevenue)}
          icon={DollarSign}
          iconBg="bg-amber-600/30 text-amber-300"
          gradient="from-amber-800/20 to-slate-900/60"
          trend={{ value: `待收款 ${formatCurrency(pendingAmount)}`, up: true }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-display font-semibold text-white">快捷操作</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link
              to="/rental/new"
              className="card-hover p-5 flex items-center gap-4 group"
            >
              <div className="p-3 rounded-xl bg-industrial-600/20 text-industrial-400 group-hover:bg-industrial-600/30 transition-colors">
                <FilePlus2 className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h4 className="text-white font-medium">新建租赁</h4>
                <p className="text-xs text-slate-400 mt-0.5">租客提交租用时间</p>
              </div>
              <ArrowRight className="w-5 h-5 text-slate-600 group-hover:text-industrial-400 transition-colors" />
            </Link>

            <Link
              to="/return"
              className="card-hover p-5 flex items-center gap-4 group"
            >
              <div className="p-3 rounded-xl bg-emerald-600/20 text-emerald-400 group-hover:bg-emerald-600/30 transition-colors">
                <PackageCheck className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h4 className="text-white font-medium">设备归还</h4>
                <p className="text-xs text-slate-400 mt-0.5">检查清洁与损坏</p>
              </div>
              <ArrowRight className="w-5 h-5 text-slate-600 group-hover:text-emerald-400 transition-colors" />
            </Link>

            <Link
              to="/bills"
              className="card-hover p-5 flex items-center gap-4 group"
            >
              <div className="p-3 rounded-xl bg-amber-600/20 text-amber-400 group-hover:bg-amber-600/30 transition-colors">
                <Receipt className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h4 className="text-white font-medium">账单查询</h4>
                <p className="text-xs text-slate-400 mt-0.5">查看费用明细</p>
              </div>
              <ArrowRight className="w-5 h-5 text-slate-600 group-hover:text-amber-400 transition-colors" />
            </Link>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-800">
            <h4 className="text-white font-medium mb-4">设备利用率</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="flex items-center gap-4">
                <div className="relative w-20 h-20 flex-shrink-0">
                  <svg className="w-20 h-20 -rotate-90">
                    <circle cx="40" cy="40" r="34" stroke="currentColor" strokeWidth="6" fill="none" className="text-slate-800" />
                    <circle
                      cx="40"
                      cy="40"
                      r="34"
                      stroke="currentColor"
                      strokeWidth="6"
                      fill="none"
                      strokeDasharray={2 * Math.PI * 34}
                      strokeDashoffset={2 * Math.PI * 34 * (1 - utilizationRate / 100)}
                      strokeLinecap="round"
                      className="text-industrial-500 transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-lg font-bold text-white">{utilizationRate}%</span>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-slate-400">整体利用率</p>
                  <p className="text-white">
                    {rentedCount} / {equipments.length} 台在租
                  </p>
                  <p className="text-xs text-slate-500 mt-1">维修中 {maintenanceCount} 台</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-display font-semibold text-white">最近账单</h3>
            <Link to="/bills" className="text-xs text-industrial-400 hover:text-industrial-300 transition-colors">
              查看全部
            </Link>
          </div>
          <div className="space-y-3">
            {recentBills.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">暂无账单记录</p>
            ) : (
              recentBills.map((bill) => (
                <div key={bill.id} className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/40 hover:bg-slate-800/60 transition-colors">
                  <div className="p-2 rounded-md bg-slate-800">
                    <Receipt className="w-4 h-4 text-industrial-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{bill.id}</p>
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDateTime(bill.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-white">{formatCurrency(bill.totalAmount)}</p>
                    <StatusBadge status={bill.paymentStatus} size="sm" />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="text-lg font-display font-semibold text-white mb-5">各型号设备状态</h3>
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>设备型号</th>
                <th>类别</th>
                <th>起步价</th>
                <th>日单价</th>
                <th>封顶价</th>
                <th>总数</th>
                <th>空闲</th>
                <th>在租</th>
                <th>利用率</th>
              </tr>
            </thead>
            <tbody>
              {modelStats.map((model) => {
                const rate = model.total > 0 ? Math.round((model.rented / model.total) * 100) : 0;
                return (
                  <tr key={model.id}>
                    <td className="font-medium text-white">{model.name}</td>
                    <td className="text-slate-400">{model.category}</td>
                    <td>{formatCurrency(model.basePrice)}</td>
                    <td>{formatCurrency(model.dailyRate)}/天</td>
                    <td>{formatCurrency(model.capPrice)}</td>
                    <td>{model.total}</td>
                    <td><span className="text-emerald-400">{model.idle}</span></td>
                    <td><span className="text-amber-400">{model.rented}</span></td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-industrial-500 rounded-full transition-all"
                            style={{ width: `${rate}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-400">{rate}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2 rounded-lg bg-industrial-600/20 text-industrial-400">
            <TrendingUp className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-display font-semibold text-white">运营看板</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="p-4 rounded-xl bg-sky-900/15 border border-sky-700/30">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 rounded-md bg-sky-600/20 text-sky-400">
                <CalendarClock className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium text-sky-300">全型号未来预约合计</span>
            </div>
            <p className="text-xl font-bold text-sky-300">{formatCurrency(totalReservedEstimate)}</p>
          </div>

          <div className="p-4 rounded-xl bg-amber-900/15 border border-amber-700/30">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 rounded-md bg-amber-600/20 text-amber-400">
                <Clock className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium text-amber-300">全型号进行中预计合计</span>
            </div>
            <p className="text-xl font-bold text-amber-300">{formatCurrency(totalInProgressEstimate)}</p>
          </div>

          <div className="p-4 rounded-xl bg-emerald-900/15 border border-emerald-700/30">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 rounded-md bg-emerald-600/20 text-emerald-400">
                <DollarSign className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium text-emerald-300">全型号历史已收合计</span>
            </div>
            <p className="text-xl font-bold text-emerald-300">{formatCurrency(totalPastActualRevenue)}</p>
          </div>

          <div className="p-4 rounded-xl bg-industrial-900/30 border border-industrial-700/40">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 rounded-md bg-industrial-600/20 text-industrial-400">
                <Calculator className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium text-industrial-300">总计预计</span>
            </div>
            <p className="text-xl font-bold text-white">{formatCurrency(grandTotalEstimate)}</p>
          </div>
        </div>

        <div className="mb-6 p-4 rounded-xl bg-slate-800/50 border border-slate-700/50">
          <h4 className="text-sm font-display font-semibold text-amber-400 mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            紧急提醒
          </h4>
          <div className="space-y-2">
            {startingWithin24h.length > 0 && (
              <Link
                to="/rental/list"
                className="flex items-center gap-3 p-3 rounded-lg bg-sky-900/20 border border-sky-700/30 hover:bg-sky-900/30 transition-colors group"
              >
                <div className="p-2 rounded-md bg-sky-600/20 text-sky-400">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-sky-300">
                    24小时内启动的预约 ({startingWithin24h.length})
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {startingWithin24h.map((o) => o.tenantName).join('、')}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-sky-400 transition-colors" />
              </Link>
            )}

            {dueWithin24h.length > 0 && (
              <Link
                to="/rental/list"
                className="flex items-center gap-3 p-3 rounded-lg bg-amber-900/20 border border-amber-700/30 hover:bg-amber-900/30 transition-colors group"
              >
                <div className="p-2 rounded-md bg-amber-600/20 text-amber-400">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-amber-300">
                    24小时内到期 ({dueWithin24h.length})
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {dueWithin24h.map((o) => o.tenantName).join('、')}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-amber-400 transition-colors" />
              </Link>
            )}

            {overdueOrders.length > 0 && (
              <Link
                to="/rental/list"
                className="flex items-center gap-3 p-3 rounded-lg bg-red-900/20 border border-red-700/30 hover:bg-red-900/30 transition-colors group"
              >
                <div className="p-2 rounded-md bg-red-600/20 text-red-400">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-red-300">
                    逾期订单 ({overdueOrders.length})
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {overdueOrders.map((o) => o.tenantName).join('、')}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-red-400 transition-colors" />
              </Link>
            )}

            {startingWithin24h.length === 0 && dueWithin24h.length === 0 && overdueOrders.length === 0 && (
              <p className="text-sm text-slate-500 text-center py-4">暂无紧急提醒</p>
            )}
          </div>
        </div>

        <h4 className="text-sm font-display font-semibold text-slate-300 mb-4 flex items-center gap-2">
          <Eye className="w-4 h-4 text-industrial-400" />
          各型号运营分析
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {opsModelCards.map((card) => {
            const idleColorClass =
              card.idleRate > 50 ? 'text-red-300' : card.idleRate > 25 ? 'text-slate-300' : 'text-emerald-300';
            const overdueColorClass = card.overdueCount > 0 ? 'text-red-300' : 'text-slate-400';
            const maintenanceColorClass = card.maintenanceCount > 0 ? 'text-amber-300' : 'text-slate-400';

            return (
              <div
                key={card.id}
                className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/40 hover:border-industrial-500/30 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h5 className="text-white font-medium">{card.name}</h5>
                    <p className="text-xs text-slate-500">{card.category}</p>
                  </div>
                  {card.overdueCount > 0 && (
                    <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-red-600/20 text-red-300 border border-red-500/30">
                      {card.overdueCount}逾期
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5" />
                      预约数
                    </span>
                    <span className="text-sky-300 font-medium">{card.reservedCount}</span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="text-slate-400 flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5" />
                        出租率
                      </span>
                      <span className="text-industrial-300 font-medium">{card.utilRate}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-industrial-500 rounded-full transition-all"
                        style={{ width: `${card.utilRate}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {card.rentedCount} / {card.totalCount} 台在租
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5" />
                      未来预约
                    </span>
                    <span className="text-sky-300 font-medium">{formatCurrency(card.reservedEstimate)}</span>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      进行中预计
                    </span>
                    <span className="text-amber-300 font-medium">{formatCurrency(card.inProgressEstimate)}</span>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5" />
                      历史已收
                    </span>
                    <span className="text-emerald-300 font-medium">{formatCurrency(card.pastActualRevenue)}</span>
                  </div>

                  <Link
                    to="/rental/list"
                    className="flex items-center justify-between text-sm hover:bg-slate-700/30 -mx-2 px-2 py-1 rounded-md transition-colors"
                  >
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-industrial-400" />
                      周转天数
                    </span>
                    <span className="text-industrial-300 font-medium">{card.avgTurnoverDays}天</span>
                  </Link>

                  <Link
                    to={`/schedule?model=${card.id}`}
                    className="flex items-center justify-between text-sm hover:bg-slate-700/30 -mx-2 px-2 py-1 rounded-md transition-colors"
                  >
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      空置台数
                    </span>
                    <span className={`font-medium ${idleColorClass}`}>
                      {card.idleEquipmentCount}台 ({card.idleRate}%)
                    </span>
                  </Link>

                  <Link
                    to="/rental/list"
                    className="flex items-center justify-between text-sm hover:bg-slate-700/30 -mx-2 px-2 py-1 rounded-md transition-colors"
                  >
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      逾期次数
                    </span>
                    <span className={`font-medium ${overdueColorClass}`}>{card.overdueCount}</span>
                  </Link>

                  <Link
                    to="/equipment"
                    className="flex items-center justify-between text-sm hover:bg-slate-700/30 -mx-2 px-2 py-1 rounded-md transition-colors"
                  >
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5" />
                      维修占用
                    </span>
                    <span className={`font-medium ${maintenanceColorClass}`}>{card.maintenanceCount}台</span>
                  </Link>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-700/50">
                    <Link
                      to="/schedule"
                      className="flex-1 text-center text-xs py-1.5 rounded-md bg-industrial-600/15 text-industrial-300 hover:bg-industrial-600/25 transition-colors"
                    >
                      <Calendar className="w-3.5 h-3.5 inline-block mr-1 -mt-0.5" />
                      查看排期
                    </Link>
                    <Link
                      to="/rental/list"
                      className="flex-1 text-center text-xs py-1.5 rounded-md bg-slate-700/40 text-slate-300 hover:bg-slate-700/60 transition-colors"
                    >
                      <Package className="w-3.5 h-3.5 inline-block mr-1 -mt-0.5" />
                      查看订单
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {opsModelCards.length === 0 && (
          <p className="text-sm text-slate-500 text-center py-8">暂无型号数据</p>
        )}
      </div>
    </div>
  );
}
