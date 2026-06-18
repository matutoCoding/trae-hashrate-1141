import { useState } from 'react';
import { useStore } from '@/store';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import { Plus, Search, Edit2, Save } from 'lucide-react';
import { formatCurrency, formatHours } from '@/utils/helpers';
import type { Equipment, EquipmentModel } from '@/types';

export function Equipment() {
  const {
    equipments,
    equipmentModels,
    addEquipment,
    updateEquipment,
    addEquipmentModel,
    updateEquipmentModel,
  } = useStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [modelFilter, setModelFilter] = useState<string>('all');

  const [eqModalOpen, setEqModalOpen] = useState(false);
  const [editingEq, setEditingEq] = useState<Equipment | null>(null);
  const [eqForm, setEqForm] = useState<Partial<Equipment>>({
    modelId: '',
    name: '',
    status: 'idle',
    totalUsageHours: 0,
    lastCleanDate: new Date().toISOString().split('T')[0],
    purchaseDate: new Date().toISOString().split('T')[0],
    remark: '',
  });

  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [editingModel, setEditingModel] = useState<EquipmentModel | null>(null);
  const [modelForm, setModelForm] = useState<Partial<EquipmentModel>>({
    name: '',
    category: '工程机械',
    basePrice: 0,
    dailyRate: 0,
    capPrice: 0,
    baseDays: 1,
    capDays: 7,
    overtimeRate: 0,
    overtimeDailyCap: 0,
    deposit: 0,
  });

  const filteredEquipments = equipments.filter((eq) => {
    const model = equipmentModels.find((m) => m.id === eq.modelId);
    const searchText = `${eq.id} ${eq.name} ${model?.name || ''}`.toLowerCase();
    const matchesSearch = search === '' || searchText.includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || eq.status === statusFilter;
    const matchesModel = modelFilter === 'all' || eq.modelId === modelFilter;
    return matchesSearch && matchesStatus && matchesModel;
  });

  const openEqModal = (eq?: Equipment) => {
    if (eq) {
      setEditingEq(eq);
      setEqForm({ ...eq });
    } else {
      setEditingEq(null);
      setEqForm({
        modelId: equipmentModels[0]?.id || '',
        name: '',
        status: 'idle',
        totalUsageHours: 0,
        lastCleanDate: new Date().toISOString().split('T')[0],
        purchaseDate: new Date().toISOString().split('T')[0],
        remark: '',
      });
    }
    setEqModalOpen(true);
  };

  const saveEq = () => {
    if (!eqForm.modelId || !eqForm.name) return;
    if (editingEq) {
      updateEquipment(editingEq.id, eqForm as Partial<Equipment>);
    } else {
      addEquipment(eqForm as Omit<Equipment, 'id'>);
    }
    setEqModalOpen(false);
  };

  const openModelModal = (model?: EquipmentModel) => {
    if (model) {
      setEditingModel(model);
      setModelForm({ ...model });
    } else {
      setEditingModel(null);
      setModelForm({
        name: '',
        category: '工程机械',
        basePrice: 0,
        dailyRate: 0,
        capPrice: 0,
        baseDays: 1,
        capDays: 7,
        overtimeRate: 0,
        overtimeDailyCap: 0,
        deposit: 0,
      });
    }
    setModelModalOpen(true);
  };

  const saveModel = () => {
    if (!modelForm.name) return;
    if (editingModel) {
      updateEquipmentModel(editingModel.id, modelForm as Partial<EquipmentModel>);
    } else {
      addEquipmentModel(modelForm as Omit<EquipmentModel, 'id'>);
    }
    setModelModalOpen(false);
  };

  const getModel = (id: string) => equipmentModels.find((m) => m.id === id);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="搜索设备编号、名称、型号..."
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
            <option value="idle">空闲</option>
            <option value="rented">出租中</option>
            <option value="maintenance">维修中</option>
          </select>
          <select
            value={modelFilter}
            onChange={(e) => setModelFilter(e.target.value)}
            className="input-sm w-full sm:w-auto"
          >
            <option value="all">全部型号</option>
            {equipmentModels.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          <button onClick={() => openModelModal()} className="btn-secondary">
            <Edit2 className="w-4 h-4" />
            型号管理
          </button>
          <button onClick={() => openEqModal()} className="btn-primary">
            <Plus className="w-4 h-4" />
            新增设备
          </button>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>设备编号</th>
                <th>设备名称</th>
                <th>型号</th>
                <th>状态</th>
                <th>累计使用</th>
                <th>最近清洁</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredEquipments.map((eq) => {
                const model = getModel(eq.modelId);
                return (
                  <tr key={eq.id}>
                    <td className="font-mono text-xs text-industrial-400">{eq.id}</td>
                    <td className="font-medium text-white">{eq.name}</td>
                    <td>
                      <div>
                        <p className="text-slate-200">{model?.name}</p>
                        <p className="text-xs text-slate-500">{model?.category}</p>
                      </div>
                    </td>
                    <td><StatusBadge status={eq.status} /></td>
                    <td>{formatHours(eq.totalUsageHours)}</td>
                    <td className="text-slate-400">{eq.lastCleanDate}</td>
                    <td>
                      <button
                        onClick={() => openEqModal(eq)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filteredEquipments.length === 0 && (
          <p className="text-center text-slate-500 py-12">暂无设备数据</p>
        )}
      </div>

      <Modal
        open={eqModalOpen}
        onClose={() => setEqModalOpen(false)}
        title={editingEq ? '编辑设备' : '新增设备'}
        size="lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">设备型号</label>
            <select
              value={eqForm.modelId || ''}
              onChange={(e) => setEqForm({ ...eqForm, modelId: e.target.value })}
              className="input"
            >
              {equipmentModels.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">设备名称</label>
            <input
              type="text"
              value={eqForm.name || ''}
              onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })}
              className="input"
              placeholder="如：小松PC30挖掘机 #1"
            />
          </div>
          <div>
            <label className="label">状态</label>
            <select
              value={eqForm.status || 'idle'}
              onChange={(e) => setEqForm({ ...eqForm, status: e.target.value as Equipment['status'] })}
              className="input"
            >
              <option value="idle">空闲</option>
              <option value="rented">出租中</option>
              <option value="maintenance">维修中</option>
            </select>
          </div>
          <div>
            <label className="label">累计使用时长（小时）</label>
            <input
              type="number"
              min="0"
              value={eqForm.totalUsageHours || 0}
              onChange={(e) => setEqForm({ ...eqForm, totalUsageHours: Number(e.target.value) })}
              className="input"
            />
          </div>
          <div>
            <label className="label">最近清洁日期</label>
            <input
              type="date"
              value={eqForm.lastCleanDate || ''}
              onChange={(e) => setEqForm({ ...eqForm, lastCleanDate: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">购置日期</label>
            <input
              type="date"
              value={eqForm.purchaseDate || ''}
              onChange={(e) => setEqForm({ ...eqForm, purchaseDate: e.target.value })}
              className="input"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">备注</label>
            <input
              type="text"
              value={eqForm.remark || ''}
              onChange={(e) => setEqForm({ ...eqForm, remark: e.target.value })}
              className="input"
              placeholder="可选"
            />
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => setEqModalOpen(false)} className="btn-secondary">取消</button>
          <button onClick={saveEq} className="btn-primary">
            <Save className="w-4 h-4" />
            保存
          </button>
        </div>
      </Modal>

      <Modal
        open={modelModalOpen}
        onClose={() => setModelModalOpen(false)}
        title={editingModel ? '编辑设备型号' : '新增设备型号'}
        size="xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">型号名称</label>
              <input
                type="text"
                value={modelForm.name || ''}
                onChange={(e) => setModelForm({ ...modelForm, name: e.target.value })}
                className="input"
                placeholder="如：小型挖掘机"
              />
            </div>
            <div>
              <label className="label">设备类别</label>
              <select
                value={modelForm.category || '工程机械'}
                onChange={(e) => setModelForm({ ...modelForm, category: e.target.value })}
                className="input"
              >
                <option>工程机械</option>
                <option>电动工具</option>
                <option>动力设备</option>
                <option>建筑器材</option>
                <option>物流设备</option>
              </select>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-800/50 border border-slate-700">
            <h4 className="text-sm font-medium text-white mb-3">租金参数</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <div>
                <label className="label">起步价</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={modelForm.basePrice || 0}
                  onChange={(e) => setModelForm({ ...modelForm, basePrice: Number(e.target.value) })}
                  className="input"
                />
              </div>
              <div>
                <label className="label">起步天数</label>
                <input
                  type="number"
                  min="1"
                  value={modelForm.baseDays || 1}
                  onChange={(e) => setModelForm({ ...modelForm, baseDays: Number(e.target.value) })}
                  className="input"
                />
              </div>
              <div>
                <label className="label">日单价</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={modelForm.dailyRate || 0}
                  onChange={(e) => setModelForm({ ...modelForm, dailyRate: Number(e.target.value) })}
                  className="input"
                />
              </div>
              <div>
                <label className="label">封顶价</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={modelForm.capPrice || 0}
                  onChange={(e) => setModelForm({ ...modelForm, capPrice: Number(e.target.value) })}
                  className="input"
                />
              </div>
              <div>
                <label className="label">封顶天数</label>
                <input
                  type="number"
                  min="1"
                  value={modelForm.capDays || 7}
                  onChange={(e) => setModelForm({ ...modelForm, capDays: Number(e.target.value) })}
                  className="input"
                />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-800/50 border border-slate-700">
            <h4 className="text-sm font-medium text-white mb-3">罚金与押金</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">超期小时费率</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={modelForm.overtimeRate || 0}
                  onChange={(e) => setModelForm({ ...modelForm, overtimeRate: Number(e.target.value) })}
                  className="input"
                />
              </div>
              <div>
                <label className="label">超期日罚金上限</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={modelForm.overtimeDailyCap || 0}
                  onChange={(e) => setModelForm({ ...modelForm, overtimeDailyCap: Number(e.target.value) })}
                  className="input"
                />
              </div>
              <div>
                <label className="label">押金金额</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={modelForm.deposit || 0}
                  onChange={(e) => setModelForm({ ...modelForm, deposit: Number(e.target.value) })}
                  className="input"
                />
              </div>
            </div>
          </div>

          {editingModel && (
            <div className="p-3 rounded-lg bg-industrial-900/30 border border-industrial-700/40">
              <p className="text-xs text-industrial-300">
                当前计费规则：{formatCurrency(modelForm.basePrice!)}起步（{modelForm.baseDays}天内），
                之后 {formatCurrency(modelForm.dailyRate!)}/天，
                {modelForm.capDays}天或 {formatCurrency(modelForm.capPrice!)} 封顶
              </p>
            </div>
          )}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => setModelModalOpen(false)} className="btn-secondary">取消</button>
          <button onClick={saveModel} className="btn-primary">
            <Save className="w-4 h-4" />
            保存
          </button>
        </div>

        {!editingModel && equipmentModels.length > 0 && (
          <div className="mt-6 pt-6 border-t border-slate-800">
            <h4 className="text-sm font-medium text-white mb-3">已有型号列表</h4>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {equipmentModels.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50 hover:bg-slate-800 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{m.name}</p>
                    <p className="text-xs text-slate-500">{m.category} · {formatCurrency(m.basePrice)}起 · {formatCurrency(m.capPrice)}封</p>
                  </div>
                  <button
                    onClick={() => openModelModal(m)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
