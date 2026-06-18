import { useState, useEffect, useMemo } from 'react';
import { useStore } from '@/store';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import { Search, Eye, Receipt, User, Wrench, DollarSign, AlertTriangle, CheckCircle2, Calendar, Filter, Download } from 'lucide-react';
import { formatCurrency, formatDateTime } from '@/utils/helpers';
import type { PaymentStatus } from '@/types';

type FlowType = '租金' | '押金抵扣' | '补收' | '退款';

interface FlowEntry {
  id: string;
  billId: string;
  date: string;
  tenantName: string;
  type: FlowType;
  amount: number;
}

const flowTypeStyles: Record<FlowType, string> = {
  '租金': 'bg-emerald-600/20 text-emerald-300 border-emerald-500/30',
  '押金抵扣': 'bg-sky-600/20 text-sky-300 border-sky-500/30',
  '补收': 'bg-amber-600/20 text-amber-300 border-amber-500/30',
  '退款': 'bg-red-600/20 text-red-300 border-red-500/30',
};

export function Bills() {
  const { bills, orders, equipments, equipmentModels, updateBillPayment, activateReservations, markOverdueOrders } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedBill, setSelectedBill] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'bills' | 'flow'>('bills');

  const [flowStartDate, setFlowStartDate] = useState('');
  const [flowEndDate, setFlowEndDate] = useState('');
  const [flowTenantSearch, setFlowTenantSearch] = useState('');
  const [flowTypeFilter, setFlowTypeFilter] = useState<string>('all');

  useEffect(() => {
    activateReservations();
    markOverdueOrders();
  }, [activateReservations, markOverdueOrders]);

  const flowEntries = useMemo<FlowEntry[]>(() => {
    const entries: FlowEntry[] = [];
    for (const bill of bills) {
      if (bill.paymentStatus !== 'paid' || !bill.paidAt) continue;
      const order = orders.find((o) => o.id === bill.orderId);
      const tenantName = order?.tenantName || '';
      const date = bill.paidAt;

      const rentAmount = bill.baseRent + bill.overtimePenalty + bill.cleaningFee + bill.damageFee;
      if (rentAmount > 0) {
        entries.push({
          id: `${bill.id}-rent`,
          billId: bill.id,
          date,
          tenantName,
          type: '租金',
          amount: rentAmount,
        });
      }

      if (bill.depositDeducted > 0) {
        entries.push({
          id: `${bill.id}-deduct`,
          billId: bill.id,
          date,
          tenantName,
          type: '押金抵扣',
          amount: bill.depositDeducted,
        });
      }

      if (bill.supplementAmount > 0) {
        entries.push({
          id: `${bill.id}-supplement`,
          billId: bill.id,
          date,
          tenantName,
          type: '补收',
          amount: bill.supplementAmount,
        });
      }

      if (bill.depositRefund > 0) {
        entries.push({
          id: `${bill.id}-refund`,
          billId: bill.id,
          date,
          tenantName,
          type: '退款',
          amount: -bill.depositRefund,
        });
      }
    }
    return entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [bills, orders]);

  const filteredFlowEntries = useMemo(() => {
    return flowEntries.filter((e) => {
      if (flowStartDate && new Date(e.date) < new Date(flowStartDate)) return false;
      if (flowEndDate) {
        const end = new Date(flowEndDate);
        end.setHours(23, 59, 59, 999);
        if (new Date(e.date) > end) return false;
      }
      if (flowTenantSearch && !e.tenantName.toLowerCase().includes(flowTenantSearch.toLowerCase())) return false;
      if (flowTypeFilter !== 'all' && e.type !== flowTypeFilter) return false;
      return true;
    });
  }, [flowEntries, flowStartDate, flowEndDate, flowTenantSearch, flowTypeFilter]);

  const flowSummary = useMemo(() => {
    const totalRent = filteredFlowEntries.filter((e) => e.type === '租金').reduce((s, e) => s + e.amount, 0);
    const totalDeduct = filteredFlowEntries.filter((e) => e.type === '押金抵扣').reduce((s, e) => s + e.amount, 0);
    const totalSupplement = filteredFlowEntries.filter((e) => e.type === '补收').reduce((s, e) => s + e.amount, 0);
    const totalRefund = filteredFlowEntries.filter((e) => e.type === '退款').reduce((s, e) => s + e.amount, 0);
    const netTotal = totalRent + totalSupplement + totalRefund;
    return { totalRent, totalDeduct, totalSupplement, totalRefund, netTotal };
  }, [filteredFlowEntries]);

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

  const handleExportCSV = () => {
    const headers = [
      '账单号', '创建时间', '支付时间', '租客姓名', '租客电话',
      '设备名称', '设备型号', '订单号', '订单状态',
      '基础租金', '超期罚金', '清洁费', '损坏费', '应付总额',
      '收取押金', '押金抵扣', '退还押金', '补收金额', '净现金流',
      '账单支付状态'
    ];

    const statusMap: Record<string, string> = {
      reserved: '已预订',
      active: '租赁中',
      returned: '已归还',
      overdue: '已超期',
      cancelled: '已取消',
    };

    const paymentStatusMap: Record<string, string> = {
      unpaid: '待支付',
      paid: '已支付',
      refunded: '已退款',
    };

    const rows = filteredBills.map((b) => {
      const order = orders.find((o) => o.id === b.orderId);
      const eq = order ? equipments.find((e) => e.id === order.equipmentId) : null;
      const model = order ? equipmentModels.find((m) => m.id === order.equipmentModelId) : null;
      const netCashFlow = b.baseRent + b.overtimePenalty + b.cleaningFee + b.damageFee + b.supplementAmount - b.depositRefund;
      return [
        b.id,
        b.createdAt,
        b.paidAt || '',
        order?.tenantName || '',
        order?.tenantPhone || '',
        eq?.name || '',
        model?.name || '',
        order?.id || '',
        order ? statusMap[order.status] || order.status : '',
        b.baseRent,
        b.overtimePenalty,
        b.cleaningFee,
        b.damageFee,
        b.totalAmount,
        b.depositHeld,
        b.depositDeducted,
        b.depositRefund,
        b.supplementAmount,
        netCashFlow,
        paymentStatusMap[b.paymentStatus] || b.paymentStatus,
      ];
    });

    const escapeCSV = (val: any) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return '"' + str.replace(/"/g, '""') + '"';
      }
      return str;
    };

    const csvContent = [headers, ...rows].map((row) => row.map(escapeCSV).join(',')).join('\r\n');
    const BOM = '\ufeff';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    link.href = url;
    link.download = `bills-export-${yyyy}-${mm}-${dd}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex gap-2 mb-4">
        <button onClick={() => setActiveTab('bills')} className={activeTab === 'bills' ? 'btn-primary' : 'btn-ghost'}>
          账单列表
        </button>
        <button onClick={() => setActiveTab('flow')} className={activeTab === 'flow' ? 'btn-primary' : 'btn-ghost'}>
          收款流水
        </button>
      </div>

      {activeTab === 'bills' && (
        <>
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
              <button
                onClick={handleExportCSV}
                className="btn-secondary text-sm flex items-center gap-1.5 w-full sm:w-auto justify-center"
              >
                <Download className="w-4 h-4" />
                导出CSV
              </button>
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
        </>
      )}

      {activeTab === 'flow' && (
        <>
          <div className="card p-5">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="flex items-end gap-2">
                <div>
                  <label className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    开始日期
                  </label>
                  <input
                    type="date"
                    value={flowStartDate}
                    onChange={(e) => setFlowStartDate(e.target.value)}
                    className="input-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    结束日期
                  </label>
                  <input
                    type="date"
                    value={flowEndDate}
                    onChange={(e) => setFlowEndDate(e.target.value)}
                    className="input-sm"
                  />
                </div>
              </div>
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="搜索租客名称..."
                  value={flowTenantSearch}
                  onChange={(e) => setFlowTenantSearch(e.target.value)}
                  className="pl-9 input"
                />
              </div>
              <select
                value={flowTypeFilter}
                onChange={(e) => setFlowTypeFilter(e.target.value)}
                className="input-sm w-full sm:w-auto"
              >
                <option value="all">全部类型</option>
                <option value="租金">租金</option>
                <option value="押金抵扣">押金抵扣</option>
                <option value="补收">补收</option>
                <option value="退款">退款</option>
              </select>
            </div>
          </div>

          <div className="card">
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>账单号</th>
                    <th>租客</th>
                    <th>类型</th>
                    <th>金额</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFlowEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td className="text-slate-400 text-sm">{formatDateTime(entry.date)}</td>
                      <td className="font-mono text-xs text-industrial-400">{entry.billId}</td>
                      <td className="text-white">{entry.tenantName}</td>
                      <td>
                        <span className={`badge border px-2 py-0.5 text-xs ${flowTypeStyles[entry.type]}`}>
                          {entry.type}
                        </span>
                      </td>
                      <td className={entry.amount < 0 ? 'text-red-400 font-semibold' : entry.type === '租金' ? 'text-emerald-400 font-semibold' : 'text-white font-semibold'}>
                        {entry.amount < 0 ? '-' : ''}{formatCurrency(Math.abs(entry.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredFlowEntries.length === 0 && (
              <p className="text-center text-slate-500 py-12">暂无流水数据</p>
            )}
          </div>

          <div className="card p-5">
            <h4 className="text-sm font-medium text-slate-300 mb-4 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-industrial-400" />
              流水汇总
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              <div>
                <p className="text-xs text-slate-400">租金收入</p>
                <p className="text-lg font-bold text-emerald-400 font-display mt-1">{formatCurrency(flowSummary.totalRent)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">押金抵扣</p>
                <p className="text-lg font-bold text-sky-400 font-display mt-1">{formatCurrency(flowSummary.totalDeduct)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">补收金额</p>
                <p className="text-lg font-bold text-amber-400 font-display mt-1">{formatCurrency(flowSummary.totalSupplement)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">退款金额</p>
                <p className="text-lg font-bold text-red-400 font-display mt-1">{formatCurrency(Math.abs(flowSummary.totalRefund))}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">净收入</p>
                <p className={`text-lg font-bold font-display mt-1 ${flowSummary.netTotal >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {formatCurrency(flowSummary.netTotal)}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-4">说明：押金抵扣为支付方式不计入净收入，净收入=租金+补收-退款</p>
          </div>
        </>
      )}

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

            <div className="p-4 rounded-lg bg-slate-800/40">
              <h4 className="text-xs text-slate-400 mb-4 flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5" />
                审计时间线
              </h4>
              <div className="relative pl-5">
                <div className="absolute left-1.5 top-1.5 bottom-1.5 w-0.5 border-l-2 border-slate-700" />
                <div className="space-y-4">
                  {bill.createdAt && (
                    <div className="relative">
                      <div className="absolute -left-[1.1rem] top-1.5 w-3 h-3 rounded-full bg-slate-500" />
                      <div>
                        <p className="text-xs text-slate-500">{formatDateTime(bill.createdAt)}</p>
                        <p className="text-sm text-slate-200">📄 账单创建</p>
                      </div>
                    </div>
                  )}
                  {(bill.paymentStatus === 'paid' || bill.paymentStatus === 'refunded') && bill.paidAt && (
                    <div className="relative">
                      <div className="absolute -left-[1.1rem] top-1.5 w-3 h-3 rounded-full bg-emerald-500" />
                      <div>
                        <p className="text-xs text-slate-500">{formatDateTime(bill.paidAt)}</p>
                        <p className="text-sm text-slate-200">💰 收款完成</p>
                      </div>
                    </div>
                  )}
                  {billOrder?.actualEnd && (
                    <div className="relative">
                      <div className="absolute -left-[1.1rem] top-1.5 w-3 h-3 rounded-full bg-industrial-500" />
                      <div>
                        <p className="text-xs text-slate-500">{formatDateTime(billOrder.actualEnd)}</p>
                        <p className="text-sm text-slate-200">✅ 归还结算</p>
                      </div>
                    </div>
                  )}
                  {bill.depositDeducted > 0 && bill.paidAt && (
                    <div className="relative">
                      <div className="absolute -left-[1.1rem] top-1.5 w-3 h-3 rounded-full bg-sky-500" />
                      <div>
                        <p className="text-xs text-slate-500">{formatDateTime(bill.paidAt)}</p>
                        <p className="text-sm text-slate-200 flex items-center gap-2">
                          🔽 押金抵扣 <span className="text-white font-medium">{formatCurrency(bill.depositDeducted)}</span>
                        </p>
                      </div>
                    </div>
                  )}
                  {bill.supplementAmount > 0 && bill.paidAt && (
                    <div className="relative">
                      <div className="absolute -left-[1.1rem] top-1.5 w-3 h-3 rounded-full bg-amber-500" />
                      <div>
                        <p className="text-xs text-slate-500">{formatDateTime(bill.paidAt)}</p>
                        <p className="text-sm text-slate-200 flex items-center gap-2">
                          ⬆️ 补收 <span className="text-white font-medium">{formatCurrency(bill.supplementAmount)}</span>
                        </p>
                      </div>
                    </div>
                  )}
                  {(bill.depositRefund > 0 || bill.paymentStatus === 'refunded') && (
                    <div className="relative">
                      <div className="absolute -left-[1.1rem] top-1.5 w-3 h-3 rounded-full bg-red-500" />
                      <div>
                        <p className="text-xs text-slate-500">{formatDateTime(bill.paidAt || bill.createdAt)}</p>
                        <p className="text-sm text-slate-200 flex items-center gap-2">
                          ⬇️ 退款 <span className="text-white font-medium">{formatCurrency(bill.depositRefund > 0 ? bill.depositRefund : bill.totalAmount)}</span>
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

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
