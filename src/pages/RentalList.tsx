import { useState, useEffect } from 'react';
import { useStore } from '@/store';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import { Search, Eye, Calendar, User, Wrench, Clock, Receipt } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDateTime, formatCurrency } from '@/utils/helpers';

export function RentalList() {
  const { orders, equipments, equipmentModels, bills, activateReservations, markOverdueOrders } = useStore();

  useEffect(() => {
    activateReservations();
    markOverdueOrders();
  }, [activateReservations, markOverdueOrders]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);

  const filteredOrders = orders
    .filter((o) => {
      const eq = equipments.find((e) => e.id === o.equipmentId);
      const model = equipmentModels.find((m) => m.id === o.equipmentModelId);
      const searchText = `${o.id} ${o.tenantName} ${o.tenantPhone} ${eq?.name || ''} ${model?.name || ''}`.toLowerCase();
      const matchesSearch = search === '' || searchText.includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || o.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const viewOrder = (orderId: string) => {
    setSelectedOrder(orderId);
  };

  const order = orders.find((o) => o.id === selectedOrder);
  const orderEquipment = order ? equipments.find((e) => e.id === order.equipmentId) : null;
  const orderModel = order ? equipmentModels.find((m) => m.id === order.equipmentModelId) : null;
  const orderBill = order ? bills.find((b) => b.orderId === order.id) : null;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="搜索订单号、租客、设备..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 input"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-sm w-full sm:w-auto"
          >
            <option value="all">全部状态</option>
            <option value="reserved">已预约</option>
            <option value="active">进行中</option>
            <option value="returned">已归还</option>
            <option value="overdue">已逾期</option>
            <option value="cancelled">已取消</option>
          </select>
          <Link to="/rental/new" className="btn-primary">
            新建租赁
          </Link>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>订单号</th>
                <th>租客</th>
                <th>设备</th>
                <th>租期</th>
                <th>预计归还</th>
                <th>押金</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((o) => {
                const eq = equipments.find((e) => e.id === o.equipmentId);
                const model = equipmentModels.find((m) => m.id === o.equipmentModelId);
                return (
                  <tr key={o.id}>
                    <td className="font-mono text-xs text-industrial-400">{o.id}</td>
                    <td>
                      <p className="text-white">{o.tenantName}</p>
                      <p className="text-xs text-slate-500">{o.tenantPhone}</p>
                    </td>
                    <td>
                      <p className="text-slate-200">{eq?.name}</p>
                      <p className="text-xs text-slate-500">{model?.name}</p>
                    </td>
                    <td className="text-slate-400 text-sm">{formatDateTime(o.startTime)}</td>
                    <td>
                      <span className={o.status === 'overdue' ? 'text-red-400' : 'text-slate-300'}>
                        {formatDateTime(o.expectedEnd)}
                      </span>
                    </td>
                    <td className="text-amber-300">{formatCurrency(o.deposit)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td>
                      <button
                        onClick={() => viewOrder(o.id)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filteredOrders.length === 0 && (
          <p className="text-center text-slate-500 py-12">暂无订单数据</p>
        )}
      </div>

      <Modal
        open={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title="订单详情"
        size="lg"
      >
        {order && orderEquipment && orderModel && (
          <div className="space-y-5">
            <div className="flex items-center justify-between p-4 rounded-lg bg-slate-800/50 border border-slate-700/50">
              <div>
                <p className="text-xs text-slate-400">订单号</p>
                <p className="font-mono text-lg text-industrial-300 font-semibold">{order.id}</p>
              </div>
              <StatusBadge status={order.status} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-slate-800/40">
                <h4 className="text-xs text-slate-400 mb-3 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  租客信息
                </h4>
                <p className="text-white font-medium">{order.tenantName}</p>
                <p className="text-sm text-slate-400 mt-1">{order.tenantPhone}</p>
              </div>

              <div className="p-4 rounded-lg bg-slate-800/40">
                <h4 className="text-xs text-slate-400 mb-3 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" />
                  设备信息
                </h4>
                <p className="text-white font-medium">{orderEquipment.name}</p>
                <p className="text-sm text-slate-400 mt-1">{orderModel.name} · {orderEquipment.id}</p>
              </div>

              <div className="p-4 rounded-lg bg-slate-800/40">
                <h4 className="text-xs text-slate-400 mb-3 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  租用时间
                </h4>
                <p className="text-white">{formatDateTime(order.startTime)}</p>
              </div>

              <div className="p-4 rounded-lg bg-slate-800/40">
                <h4 className="text-xs text-slate-400 mb-3 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {order.actualEnd ? '实际归还' : '预计归还'}
                </h4>
                <p className={`${order.status === 'overdue' ? 'text-red-400' : 'text-white'}`}>
                  {formatDateTime(order.actualEnd || order.expectedEnd)}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-800/40">
              <h4 className="text-xs text-slate-400 mb-3">租金参数</h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div>
                  <span className="text-slate-500">起步价</span>
                  <p className="text-white">{formatCurrency(orderModel.basePrice)}（{orderModel.baseDays}天）</p>
                </div>
                <div>
                  <span className="text-slate-500">日单价</span>
                  <p className="text-white">{formatCurrency(orderModel.dailyRate)}</p>
                </div>
                <div>
                  <span className="text-slate-500">封顶价</span>
                  <p className="text-white">{formatCurrency(orderModel.capPrice)}（{orderModel.capDays}天）</p>
                </div>
                <div>
                  <span className="text-slate-500">押金</span>
                  <p className="text-amber-300">{formatCurrency(order.deposit)}</p>
                </div>
              </div>
            </div>

            {orderBill && (
              <div className="p-4 rounded-lg bg-industrial-900/30 border border-industrial-700/40">
                <h4 className="text-xs text-slate-400 mb-3 flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5 text-industrial-400" />
                  关联账单
                </h4>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-white">{orderBill.id}</p>
                    <StatusBadge status={orderBill.paymentStatus} />
                  </div>
                  <p className="text-xl font-bold text-white font-display">
                    {formatCurrency(orderBill.totalAmount)}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
