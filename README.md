# HR 简历筛选系统

一个企业级 HR 简历筛选工具，支持多格式简历解析、智能标签提取、岗位匹配和招聘漏斗管理。

## 项目结构

```
ah3/
├── server/                 # 后端服务
│   ├── src/
│   │   ├── modules/        # 核心业务模块
│   │   │   ├── parser/     # 简历解析模块
│   │   │   ├── extractor/  # 数据清洗与标签提取
│   │   │   └── matcher/    # 岗位匹配模块
│   │   ├── middleware/     # 中间件（认证、错误处理）
│   │   ├── routes/         # API 路由
│   │   └── index.ts        # 入口文件
│   └── prisma/             # 数据库 schema
└── client/                 # 前端应用
    └── src/
        ├── pages/          # 页面组件
        ├── api/            # API 封装
        ├── store/          # 状态管理
        ├── layouts/        # 布局组件
        └── styles/         # 全局样式
```

## 核心模块

### 1. 简历解析模块 ([resumeParser.ts](file:///Users/kl/Documents/trae_projects1/ah3/server/src/modules/parser/resumeParser.ts))

**支持格式：**
- **PDF**: 使用 `pdf-parse` 提取文本
- **Word (.doc/.docx)**: 使用 `mammoth` 解析
- **图片 OCR**: 使用 `tesseract.js` 支持中英文识别

### 2. 数据清洗与标签提取 ([dataExtractor.ts](file:///Users/kl/Documents/trae_projects1/ah3/server/src/modules/extractor/dataExtractor.ts))

**提取字段：**
- 基本信息：姓名、邮箱、电话
- 教育背景：高中/大专/本科/硕士/博士
- 工作年限：自动计算
- 技能标签：50+ 常见技能关键词
- 分类标签：岗位方向、城市、名校/海归标识
- 工作经历：公司、职位、时间段

### 3. 岗位匹配模块 ([jobMatcher.ts](file:///Users/kl/Documents/trae_projects1/ah3/server/src/modules/matcher/jobMatcher.ts))

**匹配维度与权重：**
- 技能匹配 (40%)
- 学历要求 (25%)
- 工作经验 (25%)
- 标签关联 (10%)

**支持功能：**
- 批量自动匹配
- 匹配度打分
- 详细匹配解释

### 4. 权限管理 ([auth.ts](file:///Users/kl/Documents/trae_projects1/ah3/server/src/middleware/auth.ts))

**角色系统：**
- **ADMIN**: 管理员，所有权限
- **HR**: HR 专员，候选人/岗位管理
- **RECRUITER**: 招聘专员，简历上传/评审
- **VIEWER**: 只读用户

## 前端功能

### 页面列表

| 页面 | 路径 | 功能 |
|------|------|------|
| 数据看板 | `/dashboard` | 统计概览、学历/年限分布、热门标签 |
| 候选人库 | `/candidates` | 候选人列表、多维筛选、搜索 |
| 候选人详情 | `/candidates/:id` | 完整信息、编辑、工作经历 |
| 简历上传 | `/upload` | 拖拽上传、解析预览 |
| 岗位管理 | `/jobs` | 岗位 CRUD、技能/要求配置 |
| 智能匹配 | `/matches` | 一键匹配、状态流转、匹配度展示 |
| 漏斗看板 | `/funnel` | 招聘漏斗、转化率分析 |

### 漏斗看板特性

- 六阶段漏斗：待筛选 → 评审中 → 面试中 → Offer → 已录用 / 已拒绝
- 阶段转化率自动计算
- 柱状图分布展示
- 整体录用率统计

## 快速开始

### 安装依赖

```bash
# 安装根目录依赖
npm install

# 安装后端依赖
cd server && npm install

# 安装前端依赖
cd ../client && npm install
```

### 初始化数据库

```bash
cd server

# 初始化 Prisma
npx prisma generate

# 创建数据库
npx prisma migrate dev --name init
```

### 启动服务

```bash
# 启动后端 (端口 4000)
cd server && npm run dev

# 启动前端 (端口 5173)
cd client && npm run dev
```

### 访问应用

打开浏览器访问: `http://localhost:5173`

## API 接口

### 认证
- `POST /api/auth/register` - 注册
- `POST /api/auth/login` - 登录
- `GET /api/auth/me` - 获取当前用户

### 候选人
- `POST /api/candidates/upload` - 上传并解析简历
- `POST /api/candidates/parse-only` - 仅解析预览
- `GET /api/candidates` - 候选人列表（支持筛选）
- `GET /api/candidates/stats` - 候选人统计
- `GET /api/candidates/:id` - 候选人详情
- `PUT /api/candidates/:id` - 更新候选人
- `DELETE /api/candidates/:id` - 删除候选人

### 岗位
- `POST /api/jobs` - 创建岗位
- `GET /api/jobs` - 岗位列表
- `GET /api/jobs/:id` - 岗位详情
- `PUT /api/jobs/:id` - 更新岗位
- `DELETE /api/jobs/:id` - 删除岗位

### 匹配
- `POST /api/matches/run` - 运行智能匹配
- `GET /api/matches` - 匹配列表
- `GET /api/matches/funnel` - 漏斗数据
- `PATCH /api/matches/:id` - 更新匹配状态

## 技术栈

### 后端
- **框架**: Express + TypeScript
- **数据库**: SQLite + Prisma ORM
- **认证**: JWT + bcrypt
- **简历解析**: pdf-parse, mammoth, tesseract.js
- **验证**: Zod

### 前端
- **框架**: React 18 + TypeScript
- **UI**: Ant Design 5
- **路由**: React Router v6
- **状态管理**: Zustand
- **图表**: @ant-design/charts
- **构建**: Vite

## 配置说明

### 环境变量 (server/.env)

```env
DATABASE_URL="file:./dev.db"       # 数据库路径
JWT_SECRET="your-secret-key"        # JWT 签名密钥
PORT=4000                           # 服务端口
```

### 生产部署建议

1. 将 SQLite 替换为 PostgreSQL/MySQL
2. 配置 HTTPS
3. 设置合理的 JWT 过期时间
4. 启用文件上传大小限制
5. 配置 CORS 白名单

## 使用流程

1. **注册账号** → 选择角色（HR/管理员）
2. **创建岗位** → 配置技能要求、学历、工作年限
3. **上传简历** → 系统自动解析并提取信息
4. **运行匹配** → 一键为所有候选人匹配岗位
5. **漏斗管理** → 推进候选人状态，跟踪招聘进度
