import { useState, useMemo, useEffect } from 'react';
import { useStore } from '@/store';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import { ChevronDown, ChevronRight, CalendarDays, DollarSign, ArrowDownToLine, ArrowUpFromLine, AlertTriangle, Eye, User, Wrench, Receipt, Clock, Download } from 'lucide-react';
import { formatCurrency, formatDateTime } from '@/utils/helpers';

function getMonthKey(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
}

function getCurrentMonth(): string {
  return getMonthKey(new Date().toISOString());
}

function isDateInMonth(dateStr: string, monthKey: string): boolean {
  return getMonthKey(dateStr) === monthKey;
}

interface TenantReconRow {
  key: string;
  tenantName: string;
  tenantPhone: string;
  orderIds: string[];
  billIds: string[];
  paidAmount: number;
  unpaidAmount: number;
  depositHeld: number;
}

export function Reconciliation() {
  const { bills, orders, equipments, equipmentModels, activateReservations, markOverdueOrders } = useStore();
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonth());
  const [expandedTenantKey, setExpandedTenantKey] = useState<string | null>(null);
  const [selectedBill, setSelectedBill] = useState<string | null>(null);

  useEffect(() => {
    activateReservations();
    markOverdueOrders();
  }, [activateReservations, markOverdueOrders]);

  const monthsList = useMemo<string[]>(() => {
    const monthSet = new Set<string>();
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthSet.add(`${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`);
    }
    for (const bill of bills) {
      monthSet.add(getMonthKey(bill.createdAt));
      if (bill.paidAt) monthSet.add(getMonthKey(bill.paidAt));
    }
    for (const order of orders) {
      monthSet.add(getMonthKey(order.createdAt));
      monthSet.add(getMonthKey(order.startTime));
      monthSet.add(getMonthKey(order.expectedEnd));
      if (order.actualEnd) monthSet.add(getMonthKey(order.actualEnd));
    }
    return Array.from(monthSet).sort((a, b) => b.localeCompare(a));
  }, [bills, orders]);

  const monthStats = useMemo(() => {
    let paidRentIncome = 0;
    let depositDeductedSum = 0;
    let depositRefundSum = 0;
    let supplementSum = 0;
    let depositHeldSum = 0;
    let unpaidAmount = 0;

    const paidBills = bills.filter((b) => b.paymentStatus === 'paid' && b.paidAt && isDateInMonth(b.paidAt, selectedMonth));
    for (const bill of paidBills) {
      paidRentIncome += bill.baseRent + bill.overtimePenalty + bill.cleaningFee + bill.damageFee;
      depositDeductedSum += bill.depositDeducted;
      depositRefundSum += bill.depositRefund;
      supplementSum += bill.supplementAmount;
    }

    const refundedBills = bills.filter((b) => b.paymentStatus === 'refunded' && b.paidAt && isDateInMonth(b.paidAt, selectedMonth));
    for (const bill of refundedBills) {
      depositRefundSum += bill.depositRefund;
    }

    const monthOrders = orders.filter((o) => isDateInMonth(o.startTime, selectedMonth));
    for (const order of monthOrders) {
      depositHeldSum += order.deposit;
    }

    const unpaidBills = bills.filter((b) => b.paymentStatus === 'unpaid' && isDateInMonth(b.createdAt, selectedMonth));
    for (const bill of unpaidBills) {
      unpaidAmount += bill.totalAmount;
    }

    const netCashFlow = paidRentIncome + supplementSum - depositRefundSum;

    return {
      paidRentIncome,
      depositDeductedSum,
      depositRefundSum,
      supplementSum,
      depositHeldSum,
      unpaidAmount,
      netCashFlow,
    };
  }, [bills, orders, selectedMonth]);

  const tenantRows = useMemo<TenantReconRow[]>(() => {
    const tenantMap = new Map<string, TenantReconRow>();

    const monthOrders = orders.filter((o) => isDateInMonth(o.startTime, selectedMonth));
    const monthPaidBills = bills.filter((b) => b.paymentStatus === 'paid' && b.paidAt && isDateInMonth(b.paidAt, selectedMonth));
    const monthUnpaidBills = bills.filter((b) => b.paymentStatus === 'unpaid' && isDateInMonth(b.createdAt, selectedMonth));

    const relevantOrderIds = new Set<string>();
    for (const order of monthOrders) relevantOrderIds.add(order.id);
    for (const bill of monthPaidBills) relevantOrderIds.add(bill.orderId);
    for (const bill of monthUnpaidBills) relevantOrderIds.add(bill.orderId);

    for (const orderId of relevantOrderIds) {
      const order = orders.find((o) => o.id === orderId);
      if (!order) continue;

      const key = `${order.tenantName}||${order.tenantPhone}`;
      if (!tenantMap.has(key)) {
        tenantMap.set(key, {
          key,
          tenantName: order.tenantName,
          tenantPhone: order.tenantPhone,
          orderIds: [],
          billIds: [],
          paidAmount: 0,
          unpaidAmount: 0,
          depositHeld: 0,
        });
      }
      const row = tenantMap.get(key)!;

      if (!row.orderIds.includes(order.id)) {
        row.orderIds.push(order.id);
        if (order.status !== 'returned') {
          row.depositHeld += order.deposit;
        }
      }

      const tenantPaidBills = monthPaidBills.filter((b) => b.orderId === order.id);
      for (const bill of tenantPaidBills) {
        if (!row.billIds.includes(bill.id)) {
          row.billIds.push(bill.id);
          row.paidAmount += bill.totalAmount;
        }
      }

      const tenantUnpaidBills = monthUnpaidBills.filter((b) => b.orderId === order.id);
      for (const bill of tenantUnpaidBills) {
        if (!row.billIds.includes(bill.id)) {
          row.billIds.push(bill.id);
          row.unpaidAmount += bill.totalAmount;
        }
      }
    }

    return Array.from(tenantMap.values()).sort((a, b) => b.paidAmount + b.unpaidAmount - (a.paidAmount + a.unpaidAmount));
  }, [bills, orders, selectedMonth]);

  const bill = bills.find((b) => b.id === selectedBill);
  const billOrder = bill ? orders.find((o) => o.id === bill.orderId) : null;
  const billEquipment = billOrder ? equipments.find((e) => e.id === billOrder.equipmentId) : null;
  const billModel = billOrder ? equipmentModels.find((m) => m.id === billOrder.equipmentModelId) : null;

  const hasData = tenantRows.length > 0 ||
    monthStats.paidRentIncome > 0 ||
    monthStats.depositHeldSum > 0 ||
    monthStats.unpaidAmount > 0 ||
    monthStats.supplementSum > 0 ||
    monthStats.depositRefundSum > 0;

  const getTenantOrders = (row: TenantReconRow) => {
    return orders.filter((o) => row.orderIds.includes(o.id));
  };

  const getTenantBills = (row: TenantReconRow) => {
    return bills.filter((b) => row.billIds.includes(b.id));
  };

  const handleExportCSV = () => {
    const headers = ['月份', '租客姓名', '租客电话', '订单笔数', '账单笔数', '已付金额', '未付金额', '押金占用'];
    const lines: string[] = [headers.join(',')];

    let totalPaid = 0;
    let totalUnpaid = 0;
    let totalDeposit = 0;

    for (const row of tenantRows) {
      totalPaid += row.paidAmount;
      totalUnpaid += row.unpaidAmount;
      totalDeposit += row.depositHeld;
      lines.push([
        selectedMonth,
        `"${row.tenantName}"`,
        `"${row.tenantPhone}"`,
        row.orderIds.length,
        row.billIds.length,
        row.paidAmount,
        row.unpaidAmount,
        row.depositHeld,
      ].join(','));
    }

    lines.push([
      selectedMonth,
      '"合计"',
      '""',
      '',
      '',
      totalPaid,
      totalUnpaid,
      totalDeposit,
    ].join(','));

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reconciliation-${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-industrial-400" />
            <label className="text-sm font-medium text-slate-300">对账月份</label>
          </div>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="input w-full sm:w-auto"
          >
            {monthsList.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="input w-full sm:w-auto"
          />
          <button
            onClick={handleExportCSV}
            className="btn-secondary text-sm flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            导出对账CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-slate-400 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5" />
                净现金流
              </p>
              <p className={`text-2xl font-bold font-display mt-1 ${monthStats.netCashFlow >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {formatCurrency(monthStats.netCashFlow)}
              </p>
            </div>
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${monthStats.netCashFlow >= 0 ? 'bg-emerald-600/20' : 'bg-red-600/20'}`}>
              <ArrowDownToLine className={`w-5 h-5 ${monthStats.netCashFlow >= 0 ? 'text-emerald-400' : 'text-red-400'}`} />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">已收租金 + 补收 - 退款</p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-slate-400 flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5" />
                已收租金
              </p>
              <p className="text-2xl font-bold text-emerald-400 font-display mt-1">
                {formatCurrency(monthStats.paidRentIncome)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-600/20 flex items-center justify-center">
              <Receipt className="w-5 h-5 text-emerald-400" />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">含租金/罚金/清洁/损坏费</p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-slate-400 flex items-center gap-1.5">
                <ArrowUpFromLine className="w-3.5 h-3.5" />
                补收金额
              </p>
              <p className="text-2xl font-bold text-amber-400 font-display mt-1">
                {formatCurrency(monthStats.supplementSum)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-amber-600/20 flex items-center justify-center">
              <ArrowUpFromLine className="w-5 h-5 text-amber-400" />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">押金不足时的补收款项</p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-slate-400 flex items-center gap-1.5">
                <ArrowDownToLine className="w-3.5 h-3.5" />
                退款金额
              </p>
              <p className="text-2xl font-bold text-red-400 font-display mt-1">
                {formatCurrency(monthStats.depositRefundSum)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-red-600/20 flex items-center justify-center">
              <ArrowDownToLine className="w-5 h-5 text-red-400" />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">押金退还现金流出</p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                押金占用
              </p>
              <p className="text-2xl font-bold text-sky-400 font-display mt-1">
                {formatCurrency(monthStats.depositHeldSum)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-sky-600/20 flex items-center justify-center">
              <Clock className="w-5 h-5 text-sky-400" />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">当月起始订单押金合计</p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-slate-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                未收账单
              </p>
              <p className="text-2xl font-bold text-amber-400 font-display mt-1">
                {formatCurrency(monthStats.unpaidAmount)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-amber-600/20 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">当月创建但未支付的账单</p>
        </div>
      </div>

      <div className="card p-5">
        <h4 className="text-sm font-medium text-slate-300 mb-4 flex items-center gap-1.5">
          <DollarSign className="w-4 h-4 text-industrial-400" />
          {selectedMonth} 月度对账说明
        </h4>
        <div className="space-y-3 text-sm">
          <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/50">
            <p className="text-slate-300">
              <span className="text-industrial-400 font-medium">净现金流：</span>
              本月实际现金收支 = 已收租金 {formatCurrency(monthStats.paidRentIncome)}
              {monthStats.supplementSum > 0 && <> + 补收 {formatCurrency(monthStats.supplementSum)}</>}
              {monthStats.depositRefundSum > 0 && <> - 退款 {formatCurrency(monthStats.depositRefundSum)}</>}
              {' = '}
              <span className={monthStats.netCashFlow >= 0 ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                {formatCurrency(monthStats.netCashFlow)}
              </span>
            </p>
          </div>
          {monthStats.depositDeductedSum > 0 && (
            <div className="p-3 rounded-lg bg-slate-800/30 border border-slate-700/30">
              <p className="text-slate-400 text-xs">
                <span className="text-sky-400">押金抵扣 {formatCurrency(monthStats.depositDeductedSum)}</span> 已包含在已收租金中，不重复计入现金流。
                这代表租客用押金支付了部分/全部租金，无需额外收现。
              </p>
            </div>
          )}
          <div className="p-3 rounded-lg bg-slate-800/30 border border-slate-700/30">
            <p className="text-slate-400 text-xs">
              <span className="text-sky-400">押金占用 {formatCurrency(monthStats.depositHeldSum)}</span> 为当月起始订单押金合计，
              代表本月被租赁占用的押金资本，不构成当期现金流。
            </p>
          </div>
          {monthStats.unpaidAmount > 0 && (
            <div className="p-3 rounded-lg bg-amber-900/10 border border-amber-700/30">
              <p className="text-slate-400 text-xs">
                <span className="text-amber-400">未收账单 {formatCurrency(monthStats.unpaidAmount)}</span> 为当月创建但尚未支付的账单总额，
                请及时跟进催收。
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="px-5 py-4 border-b border-slate-700/50">
          <h4 className="text-sm font-medium text-slate-300 flex items-center gap-1.5">
            <User className="w-4 h-4 text-industrial-400" />
            租客对账明细
            <span className="ml-2 text-xs text-slate-500">（{tenantRows.length} 位租客）</span>
          </h4>
        </div>

        {!hasData ? (
          <div className="py-16 text-center">
            <Receipt className="w-12 h-12 text-slate-700 mx-auto mb-4" />
            <p className="text-slate-500">当月暂无对账数据</p>
            <p className="text-xs text-slate-600 mt-1">请选择其他月份或创建新的租赁订单</p>
          </div>
        ) : tenantRows.length === 0 ? (
          <div className="py-16 text-center">
            <User className="w-12 h-12 text-slate-700 mx-auto mb-4" />
            <p className="text-slate-500">暂无租客明细</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-700/40">
            {tenantRows.map((row) => {
              const isExpanded = expandedTenantKey === row.key;
              const tenantOrders = getTenantOrders(row);
              const tenantBills = getTenantBills(row);
              return (
                <div key={row.key}>
                  <button
                    onClick={() => setExpandedTenantKey(isExpanded ? null : row.key)}
                    className="w-full px-5 py-4 flex items-center gap-4 hover:bg-slate-800/30 transition-colors text-left"
                  >
                    <div className="flex-shrink-0">
                      {isExpanded ? (
                        <ChevronDown className="w-5 h-5 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-white font-medium truncate">{row.tenantName}</p>
                        <span className="text-xs text-slate-500">{row.tenantPhone}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                        <span>订单 {row.orderIds.length} 笔</span>
                        <span>账单 {row.billIds.length} 笔</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-6 text-right">
                      <div>
                        <p className="text-xs text-slate-500">已付</p>
                        <p className="text-sm font-semibold text-emerald-400">{formatCurrency(row.paidAmount)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">未付</p>
                        <p className="text-sm font-semibold text-amber-400">{formatCurrency(row.unpaidAmount)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">押金占用</p>
                        <p className="text-sm font-semibold text-sky-400">{formatCurrency(row.depositHeld)}</p>
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-5 pb-5 animate-fade-in">
                      <div className="pl-9 space-y-5">
                        <div>
                          <h5 className="text-xs font-medium text-slate-400 mb-2 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            相关订单 ({tenantOrders.length})
                          </h5>
                          <div className="table-wrapper">
                            <table className="table table-sm">
                              <thead>
                                <tr>
                                  <th>订单号</th>
                                  <th>起始时间</th>
                                  <th>预计结束</th>
                                  <th>状态</th>
                                  <th>押金</th>
                                </tr>
                              </thead>
                              <tbody>
                                {tenantOrders.map((o) => {
                                  const eq = equipments.find((e) => e.id === o.equipmentId);
                                  return (
                                    <tr key={o.id}>
                                      <td className="font-mono text-xs text-industrial-400">{o.id}</td>
                                      <td className="text-slate-300 text-sm">{formatDateTime(o.startTime)}</td>
                                      <td className="text-slate-400 text-sm">{formatDateTime(o.expectedEnd)}</td>
                                      <td><StatusBadge status={o.status} size="sm" /></td>
                                      <td className="text-white text-sm">{formatCurrency(o.deposit)}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <div>
                          <h5 className="text-xs font-medium text-slate-400 mb-2 flex items-center gap-1">
                            <Receipt className="w-3.5 h-3.5" />
                            相关账单 ({tenantBills.length})
                          </h5>
                          <div className="table-wrapper">
                            <table className="table table-sm">
                              <thead>
                                <tr>
                                  <th>账单号</th>
                                  <th>创建时间</th>
                                  <th>支付时间</th>
                                  <th>总额</th>
                                  <th>状态</th>
                                  <th>操作</th>
                                </tr>
                              </thead>
                              <tbody>
                                {tenantBills.map((b) => (
                                  <tr key={b.id}>
                                    <td className="font-mono text-xs text-industrial-400">{b.id}</td>
                                    <td className="text-slate-400 text-sm">{formatDateTime(b.createdAt)}</td>
                                    <td className="text-slate-400 text-sm">
                                      {b.paidAt ? formatDateTime(b.paidAt) : <span className="text-slate-600">-</span>}
                                    </td>
                                    <td className="text-white font-medium text-sm">{formatCurrency(b.totalAmount)}</td>
                                    <td><StatusBadge status={b.paymentStatus} size="sm" /></td>
                                    <td>
                                      <button
                                        onClick={() => setSelectedBill(b.id)}
                                        className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                                        title="查看详情"
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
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
          </div>
        )}
      </Modal>
    </div>
  );
}
