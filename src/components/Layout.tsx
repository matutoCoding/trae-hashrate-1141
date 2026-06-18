import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Wrench,
  CalendarDays,
  FilePlus2,
  ClipboardList,
  Receipt,
  PackageCheck,
  Settings,
  User,
  Bell,
  Search,
  Menu,
  X,
  Download,
  Upload,
  RotateCcw,
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { ToastContainer } from './Toast';
import { Modal } from './Modal';
import { useStore } from '@/store';

const navItems = [
  { to: '/', label: '仪表盘', icon: LayoutDashboard },
  { to: '/equipment', label: '设备管理', icon: Wrench },
  { to: '/schedule', label: '排期中心', icon: CalendarDays },
  { to: '/rental/new', label: '新建租赁', icon: FilePlus2 },
  { to: '/rental/list', label: '订单列表', icon: ClipboardList },
  { to: '/bills', label: '账单管理', icon: Receipt },
  { to: '/reconciliation', label: '月度对账', icon: Receipt },
  { to: '/return', label: '归还检查', icon: PackageCheck },
];

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const location = useLocation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { exportData, importData, resetData, addToast, activateReservations, markOverdueOrders } = useStore();

  useEffect(() => {
    activateReservations();
    markOverdueOrders();
    const interval = setInterval(() => {
      activateReservations();
      markOverdueOrders();
    }, 60000);
    return () => clearInterval(interval);
  }, [activateReservations, markOverdueOrders]);

  const getPageTitle = () => {
    const item = navItems.find((n) => {
      if (n.to === '/') return location.pathname === '/';
      return location.pathname.startsWith(n.to);
    });
    return item?.label || '设备租赁站管理系统';
  };

  const handleExport = () => {
    const json = exportData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rental-station-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('success', '数据已导出');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      importData(text);
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleReset = () => {
    if (window.confirm('确定要重置所有数据吗？此操作不可撤销，建议先导出备份。')) {
      resetData();
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-950 bg-grid">
      <aside
        className={`${
          sidebarOpen ? 'w-64' : 'w-20'
        } transition-all duration-300 bg-slate-900/70 border-r border-slate-800 flex flex-col fixed h-full z-30`}
      >
        <div className="h-16 flex items-center px-5 border-b border-slate-800">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-industrial-500 to-industrial-700 flex items-center justify-center flex-shrink-0">
            <Wrench className="w-5 h-5 text-white" />
          </div>
          {sidebarOpen && (
            <div className="ml-3 animate-fade-in">
              <h1 className="text-white font-display font-bold text-base leading-tight">租赁站</h1>
              <p className="text-xs text-slate-500">设备管理系统</p>
            </div>
          )}
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-industrial-600/20 text-industrial-300 border border-industrial-500/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`
              }
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {sidebarOpen && <span className="animate-fade-in">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <button
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-all"
          >
            <Settings className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && <span>系统设置</span>}
          </button>
        </div>
      </aside>

      <div className={`flex-1 flex flex-col ${sidebarOpen ? 'ml-64' : 'ml-20'} transition-all duration-300`}>
        <header className="h-16 bg-slate-900/50 backdrop-blur-sm border-b border-slate-800 flex items-center px-6 sticky top-0 z-20">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="ml-4">
            <h2 className="text-lg font-display font-semibold text-white">{getPageTitle()}</h2>
          </div>

          <div className="flex-1" />

          <div className="relative hidden md:block mr-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="搜索订单、设备、账单..."
              className="pl-9 pr-4 py-2 bg-slate-800/60 border border-slate-700 rounded-lg text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-industrial-500/50 focus:border-industrial-500 w-64 transition-all"
            />
          </div>

          <button className="relative p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
          </button>

          <div className="ml-3 flex items-center gap-3 pl-4 border-l border-slate-800">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-industrial-500 to-industrial-700 flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
            <div className="hidden md:block">
              <p className="text-sm font-medium text-white">管理员</p>
              <p className="text-xs text-slate-500">admin@rental.com</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      <ToastContainer />

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="系统设置" size="md">
        <div className="space-y-6">
          <div className="p-5 rounded-xl bg-slate-800/40 border border-slate-700/50">
            <h4 className="text-white font-medium mb-2">数据备份与恢复</h4>
            <p className="text-sm text-slate-400 mb-4">导出当前租赁站全部数据为JSON文件，或从备份文件恢复数据。所有数据已自动保存到浏览器本地存储。</p>
            <div className="flex flex-col sm:flex-row gap-3">
              <button onClick={handleExport} className="btn-primary flex-1">
                <Download className="w-4 h-4" />
                导出备份
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary flex-1"
              >
                <Upload className="w-4 h-4" />
                导入恢复
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImport}
                className="hidden"
              />
            </div>
          </div>

          <div className="p-5 rounded-xl bg-red-900/10 border border-red-700/30">
            <h4 className="text-red-300 font-medium mb-2">重置数据</h4>
            <p className="text-sm text-slate-400 mb-4">将所有数据重置为初始示例状态，此操作不可撤销。建议先导出备份。</p>
            <button onClick={handleReset} className="btn-danger">
              <RotateCcw className="w-4 h-4" />
              重置为初始数据
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
