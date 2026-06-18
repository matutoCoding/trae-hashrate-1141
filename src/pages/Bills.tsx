import { useState, useEffect } from 'react';
import { useStore } from '@/store';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import { Search, Eye, Receipt, User, Wrench, DollarSign, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { formatCurrency, formatDateTime } from '@/utils/helpers';
import type { PaymentStatus } from '@/types';

export function Bills() {
  const { bills, orders, equipments, equipmentModels, updateBillPayment, activateReservations, markOverdueOrders } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedBill, setSelectedBill] = useState<string | null>(null);

  useEffect(() => {
    activateReservations();
    markOverdueOrders();
  }, [activateReservations, markOverdueOrders]);

  const filteredBills = bills
    .filter((b) => {
      const order = orders.find((o) => o.id === b.orderId);
      const eq = order ? equipments.find((e) => e.id === order.equipmentId) : null;
      const searchText = `${b.id} ${order?.tenantName || ''} ${eq?.name || ''}`.toLowerCase();
      const matchesSearch = search === '' || searchText.includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || b.paymentStatus === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const totalRevenue = bills
    .filter((b) => b.paymentStatus === 'paid')
    .reduce((s, b) => s + b.totalAmount, 0);
  const pendingAmount = bills
    .filter((b) => b.paymentStatus === 'unpaid')
    .reduce((s, b) => s + b.totalAmount, 0);

  const bill = bills.find((b) => b.id === selectedBill);
  const billOrder = bill ? orders.find((o) => o.id === bill.orderId) : null;
  const billEquipment = billOrder ? equipments.find((e) => e.id === billOrder.equipmentId) : null;
  const billModel = billOrder ? equipmentModels.find((m) => m.id === billOrder.equipmentModelId) : null;

  const handleMarkPaid = (billId: string) => {
    updateBillPayment(billId, 'paid');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5">
          <p className="text-sm text-slate-400">账单总数</p>
          <p className="text-2xl font-bold text-white font-display mt-1">{bills.length}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-slate-400">已收款</p>
          <p className="text-2xl font-bold text-emerald-400 font-display mt-1">{formatCurrency(totalRevenue)}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-slate-400">待收款</p>
          <p className="text-2xl font-bold text-amber-400 font-display mt-1">{formatCurrency(pendingAmount)}</p>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="搜索账单号、租客、设备..."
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
            <option value="unpaid">待支付</option>
            <option value="paid">已支付</option>
            <option value="refunded">已退款</option>
          </select>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>账单号</th>
                <th>租客</th>
                <th>设备</th>
                <th>基础租金</th>
                <th>其他费用</th>
                <th>总额</th>
                <th>状态</th>
                <th>创建时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredBills.map((b) => {
                const order = orders.find((o) => o.id === b.orderId);
                const eq = order ? equipments.find((e) => e.id === order.equipmentId) : null;
                const otherFee = b.overtimePenalty + b.cleaningFee + b.damageFee;
                return (
                  <tr key={b.id}>
                    <td className="font-mono text-xs text-industrial-400">{b.id}</td>
                    <td>
                      <p className="text-white">{order?.tenantName}</p>
                      <p className="text-xs text-slate-500">{order?.tenantPhone}</p>
                    </td>
                    <td className="text-slate-200">{eq?.name}</td>
                    <td className="text-slate-300">{formatCurrency(b.baseRent)}</td>
                    <td>
                      {otherFee > 0 ? (
                      <span className="text-amber-300">
                        +{formatCurrency(otherFee)}
                        {b.overtimePenalty > 0 && <span className="text-red-400"> (罚金)</span>}
                      </span>
                    ) : (
                      <span className="text-slate-500">-</span>
                    )}
                    </td>
                    <td className="text-white font-semibold">{formatCurrency(b.totalAmount)}</td>
                    <td><StatusBadge status={b.paymentStatus} /></td>
                    <td className="text-slate-400 text-sm">{formatDateTime(b.createdAt)}</td>
                    <td>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setSelectedBill(b.id)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {b.paymentStatus === 'unpaid' && (
                          <button
                            onClick={() => handleMarkPaid(b.id)}
                            className="p-1.5 rounded-md text-emerald-400 hover:text-emerald-300 hover:bg-emerald-900/30 transition-colors"
                            title="标记已支付"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filteredBills.length === 0 && (
          <p className="text-center text-slate-500 py-12">暂无账单数据</p>
        )}
      </div>

      <Modal
        open={!!selectedBill}
        onClose={() => setSelectedBill(null)}
        title="账单详情"
        size="lg"
      >
        {bill && billOrder && billEquipment && billModel && (
          <div className="space-y-5">
            <div className="flex items-center justify-between p-4 rounded-lg bg-slate-800/50 border border-slate-700/50">
              <div>
                <p className="text-xs text-slate-400">账单号</p>
                <p className="font-mono text-lg text-industrial-300 font-semibold">{bill.id}</p>
              </div>
              <StatusBadge status={bill.paymentStatus} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-slate-800/40">
                <h4 className="text-xs text-slate-400 mb-3 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  租客信息
                </h4>
                <p className="text-white font-medium">{billOrder.tenantName}</p>
                <p className="text-sm text-slate-400 mt-1">{billOrder.tenantPhone}</p>
              </div>

              <div className="p-4 rounded-lg bg-slate-800/40">
                <h4 className="text-xs text-slate-400 mb-3 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" />
                  设备信息
                </h4>
                <p className="text-white font-medium">{billEquipment.name}</p>
                <p className="text-sm text-slate-400 mt-1">{billModel.name}</p>
              </div>
            </div>

            <div className="p-5 rounded-xl bg-gradient-to-br from-industrial-900/40 to-slate-900/80 border border-industrial-700/30">
              <h4 className="text-sm font-medium text-slate-300 mb-4 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-industrial-400" />
                费用明细
              </h4>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">基础租金</span>
                  <span className="text-white font-medium">{formatCurrency(bill.baseRent)}</span>
                </div>
                {bill.overtimePenalty > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-red-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      超期罚金
                    </span>
                    <span className="text-red-300 font-medium">{formatCurrency(bill.overtimePenalty)}</span>
                  </div>
                )}
                {bill.cleaningFee > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">清洁费用</span>
                    <span className="text-white font-medium">{formatCurrency(bill.cleaningFee)}</span>
                  </div>
                )}
                {bill.damageFee > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-red-400">损坏赔偿 {bill.damageRemark && <span className="text-xs">（{bill.damageRemark}）</span>}</span>
                    <span className="text-red-300 font-medium">{formatCurrency(bill.damageFee)}</span>
                  </div>
                )}
                <div className="border-t border-slate-700/50 my-2" />
                <div className="flex justify-between items-center pt-2">
                  <span className="text-white font-semibold text-lg">应付总额</span>
                  <span className="text-white font-bold text-2xl font-display">
                    {formatCurrency(bill.totalAmount)}
                  </span>
                </div>
                {(bill.depositHeld > 0 || bill.depositRefund > 0 || bill.supplementAmount > 0) && (
                  <>
                    <div className="border-t border-slate-700/50 my-2" />
                    <div className="text-xs text-slate-400 mb-2 font-medium">押金结算</div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">收取押金</span>
                      <span className="text-amber-300">{formatCurrency(bill.depositHeld)}</span>
                    </div>
                    {bill.depositDeducted > 0 && (
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-slate-400">押金抵扣</span>
                        <span className="text-white">-{formatCurrency(bill.depositDeducted)}</span>
                      </div>
                    )}
                    {bill.depositRefund > 0 && (
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-emerald-400">退还押金</span>
                        <span className="text-emerald-400 font-medium">{formatCurrency(bill.depositRefund)}</span>
                      </div>
                    )}
                    {bill.supplementAmount > 0 && (
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-red-400">需补收</span>
                        <span className="text-red-400 font-medium">{formatCurrency(bill.supplementAmount)}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
              {bill.paidAt && (
                <p className="mt-4 pt-4 border-t border-slate-700/50 text-sm text-slate-400">
                  支付时间：{formatDateTime(bill.paidAt)}
                </p>
              )}
            </div>

            {(bill.cleaningStatus || bill.damageRemark) && (
              <div className="p-4 rounded-lg bg-slate-800/40">
                <h4 className="text-xs text-slate-400 mb-3">归还检查</h4>
                <div className="space-y-2 text-sm">
                  {bill.cleaningStatus && (
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">清洁状态：</span>
                      <StatusBadge status={bill.cleaningStatus} />
                    </div>
                  )}
                  {bill.damageRemark && (
                    <div>
                      <span className="text-slate-500">损坏备注：</span>
                      <span className="text-slate-300">{bill.damageRemark}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {bill.paymentStatus === 'unpaid' && (
              <button onClick={() => handleMarkPaid(bill.id)} className="w-full btn-success py-3">
                <CheckCircle2 className="w-5 h-5" />
                确认收款
              </button>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
