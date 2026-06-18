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
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency, formatDateTime } from '@/utils/helpers';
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
    </div>
  );
}
