## 1. 架构设计

```mermaid
graph TB
    subgraph "前端 (Frontend"
        UI["UI 层<br/>React 组件"]
        State["状态管理<br/>Zustand Store"]
        Router["路由层<br/>React Router"]
        Utils["工具层<br/>租金计算/分配算法"]
    end

    subgraph "数据层 (Data)"
        Mock["Mock 数据<br/>设备/排期/账单"]
        Types["类型定义<br/>TypeScript Interface"]
    end

    UI --> Router
    UI --> State
    State --> Utils
    Utils --> Mock
    UI --> Types
    State --> Types
    Utils --> Types
```

---

## 2. 技术描述

- **前端框架**：React@18 + TypeScript
- **构建工具**：Vite@5
- **样式方案**：Tailwind CSS@3
- **状态管理**：Zustand@4
- **路由管理**：React Router DOM@6
- **图标库**：Lucide React
- **后端**：无（纯前端 Mock 数据，使用 localStorage 持久化）
- **数据持久化**：localStorage + 内置 Mock 数据
- **图表**：原生 SVG 实现（避免引入额外图表库）

---

## 3. 路由定义

| 路由 | 用途 |
|-------|------|
| `/` | 仪表盘（数据概览 + 快捷操作） |
| `/equipment` | 设备管理（设备列表 + 建档编辑） |
| `/schedule` | 排期中心（甘特图排期视图） |
| `/rental/new` | 新建租赁申请 |
| `/rental/list` | 租赁订单列表 |
| `/bills` | 账单管理（账单列表 + 详情） |
| `/return` | 归还检查（归还登记 + 清洁/损坏检查） |

---

## 4. 数据模型

### 4.1 ER 图

```mermaid
erDiagram
    EQUIPMENT_MODEL ||--o{ EQUIPMENT : "包含"
    EQUIPMENT_MODEL {
        string id PK "型号ID"
        string name "型号名称"
        string category "设备类别"
        decimal base_price "起步价"
        decimal daily_rate "日单价"
        decimal cap_price "封顶价"
        int base_days "起步天数"
        int cap_days "封顶天数"
        decimal overtime_rate "超期小时费率"
        decimal overtime_daily_cap "超期日罚金上限"
        decimal deposit "押金金额"
    }
    EQUIPMENT ||--o{ RENTAL_ORDER : "被租用"
    EQUIPMENT {
        string id PK "设备编号"
        string model_id FK "型号ID"
        string name "设备名称"
        string status "状态: idle/rented/maintenance"
        int total_usage_hours "累计使用时长(小时)"
        date last_clean_date "最近清洁日期"
        date purchase_date "购置日期"
        string remark "备注"
    }
    RENTAL_ORDER ||--|| BILL : "生成"
    RENTAL_ORDER {
        string id PK "订单编号"
        string tenant_name "租客姓名"
        string tenant_phone "租客电话"
        string equipment_id FK "设备编号"
        string equipment_model FK "设备型号"
        datetime start_time "租用开始时间"
        datetime expected_end "预计归还时间"
        datetime actual_end "实际归还时间"
        string status "状态: active/returned/overdue"
        decimal deposit "押金"
    }
    BILL {
        string id PK "账单编号"
        string order_id FK "订单编号"
        decimal base_rent "基础租金"
        decimal overtime_penalty "超期罚金"
        decimal cleaning_fee "清洁费用"
        decimal damage_fee "损坏赔偿"
        decimal total_amount "应付总额"
        string payment_status "支付状态: unpaid/paid/refunded"
        datetime created_at "创建时间"
        datetime paid_at "支付时间"
    }
```

### 4.2 类型定义

```typescript
type EquipmentStatus = 'idle' | 'rented' | 'maintenance';
type OrderStatus = 'active' | 'returned' | 'overdue' | 'cancelled';
type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
type CleaningStatus = 'qualified' | 'needs_cleaning' | 'needs_repair';

interface EquipmentModel {
  id: string;
  name: string;
  category: string;
  basePrice: number;
  dailyRate: number;
  capPrice: number;
  baseDays: number;
  capDays: number;
  overtimeRate: number;
  overtimeDailyCap: number;
  deposit: number;
}

interface Equipment {
  id: string;
  modelId: string;
  name: string;
  status: EquipmentStatus;
  totalUsageHours: number;
  lastCleanDate: string;
  purchaseDate: string;
  remark?: string;
}

interface RentalOrder {
  id: string;
  tenantName: string;
  tenantPhone: string;
  equipmentId: string;
  equipmentModelId: string;
  startTime: string;
  expectedEnd: string;
  actualEnd?: string;
  status: OrderStatus;
  deposit: number;
}

interface Bill {
  id: string;
  orderId: string;
  baseRent: number;
  overtimePenalty: number;
  cleaningFee: number;
  damageFee: number;
  damageRemark?: string;
  cleaningStatus?: CleaningStatus;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  createdAt: string;
  paidAt?: string;
}
```

---

## 5. 核心算法

### 5.1 设备择优分配算法（负载均衡）

```
输入: 设备型号 modelId, 时间段 [startTime, expectedEnd]
步骤:
  1. 筛选: 从 EQUIPMENT 表找出 modelId 匹配且 status='idle' 的设备列表
  2. 排期冲突检测: 对每台设备检查 [startTime, expectedEnd] 是否与已有 RENTAL_ORDER 冲突
  3. 排序: 无冲突设备按 totalUsageHours 升序（最少使用优先）
  4. 返回: 排序后的第一台设备
输出: 最优设备 或 null（无可用设备）
```

### 5.2 租金计算算法（起步价 + 封顶价）

```
输入: 型号 pricingConfig, 租期 durationDays
公式:
  1. 若 durationDays <= baseDays:
       rent = basePrice
  2. 若 baseDays < durationDays <= capDays:
       rent = basePrice + dailyRate * (durationDays - baseDays)
     （注: 此金额不得超过 capPrice，若超出则取 capPrice）
  3. 若 durationDays > capDays:
       rent = capPrice
输出: 基础租金金额
```

### 5.3 超期罚金计算

```
输入: 预计归还 expectedEnd, 实际归还 actualEnd, 型号 pricingConfig
步骤:
  1. 计算超期秒数 = actualEnd - expectedEnd，若 <= 0 则罚金为 0
  2. 超期小时数 = ceil(超期秒数 / 3600)
  3. 超期天数 = floor(超期小时数 / 24)
  4. 剩余小时 = 超期小时数 % 24
  5. 基础罚金 = 超期天数 * overtimeDailyCap
              + min(剩余小时 * overtimeRate, overtimeDailyCap)
输出: 超期罚金总额
  （单日罚金不超过 overtimeDailyCap
```

---

## 6. 目录结构

```
src/
├── components/        # 通用组件
│   ├── Layout.tsx          # 布局组件（侧栏+顶栏）
│   ├── StatCard.tsx        # 数据卡片
│   ├── StatusBadge.tsx       # 状态徽章
│   ├── Modal.tsx           # 弹窗
│   └── Toast.tsx           # 通知
├── pages/           # 页面组件
│   ├── Dashboard.tsx       # 仪表盘
│   ├── Equipment.tsx      # 设备管理
│   ├── Schedule.tsx       # 排期中心
│   ├── NewRental.tsx     # 新建租赁
│   ├── RentalList.tsx      # 订单列表
│   ├── Bills.tsx          # 账单管理
│   └── ReturnCheck.tsx    # 归还检查
├── store/           # Zustand 状态管理
│   └── index.ts
├── utils/           # 工具函数
│   ├── pricing.ts         # 租金计算
│   ├── allocation.ts      # 设备分配
│   └── helpers.ts       # 通用工具
├── types/           # 类型定义
│   └── index.ts
├── data/            # Mock 数据
│   └── mockData.ts
├── App.tsx
├── main.tsx
└── index.css
```
