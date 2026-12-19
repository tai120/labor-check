# 🧹 卫生检查登记系统

把纸质的《教室卫生检查表》搬到网页上：工作日每天检查一次，结果分优秀 / 合格 / 不合格三档，每次检查必须拍现场照片，随时可查、可统计、可导出 Excel。

- 📱 手机竖屏优先，检查员拿手机边走边录
- 🗄️ 数据统一存在云端（Supabase 免费版），换手机、换人接手都不用迁移
- 🚀 托管在 GitHub Pages，push 代码自动发布，不用自己买服务器

## 功能一览

| 功能 | 说明 |
|---|---|
| 登记检查 | 选教室自动带出班级和老师，拍照（自动压缩到 300KB 以内）、打档、提交后自动跳下一间未检查教室 |
| 今日进度 | 全校已检查 / 总教室数、各楼栋完成度、还剩哪些没查 |
| 记录与筛选 | 按日期、楼栋、教室、班级、老师、结果筛选，点开看照片、修改、删除 |
| 不合格台账 | 待整改和逾期未改汇总，按期限排序，一键复查标记已整改 |
| 数据统计 | 本月检查次数、三档占比、优秀率趋势、问题最多的教室和班级排行 |
| Excel 导出 | 按筛选结果导出，列与页面一致，照片以链接形式放在最后一列 |
| 账号权限 | 管理员看全校；检查员只能看和录自己负责楼栋 |
| 基础信息维护 | 教室、班级、老师、检查员账号增删改，教室支持 Excel 批量导入 |

## 角色说明

- **劳动委员（管理员）**：维护教室与班级对应关系、管理检查员账号、查看全校记录、导出汇总表
- **检查员**：只登记自己负责楼栋的教室，看不到别的楼栋的数据
- **班主任 / 任课老师**：登录后按班级查看检查结果、扣分项和整改要求（用检查员账号或管理员账号查看即可）

> 本版本中，班主任直接登录检查员/管理员账号查看自己班级的记录。如果需要独立的"老师只读账号"，请提 Issue。

## 技术栈

Vue 3 + Vite ｜ Element Plus ｜ Vue Router + Pinia ｜ ECharts ｜ SheetJS ｜ Supabase（数据库 + 登录 + 照片存储）｜ ESLint + Prettier ｜ GitHub Actions + GitHub Pages

## 一、本地跑起来

需要 Node.js 18 以上。

```bash
npm install
cp .env.example .env   # Windows 用 copy 命令
# 编辑 .env，填入 Supabase 的 URL 和 anon key（见下一步）
npm run dev
```

浏览器打开 http://localhost:5173

## 二、初始化 Supabase（一次性，约 10 分钟）

1. 到 [supabase.com](https://supabase.com) 免费注册并 **New project**（地区选离学校近的即可，如 Singapore）。
2. 项目建好后，左侧 **SQL Editor** → **New query**，把本仓库 `database.sql` 的**全部内容**粘贴进去，点 **Run**。
   - 这一步建好了 5 张表、权限策略、照片存储桶和示例数据（教学楼/实验楼共 8 间教室）。
3. 左侧 **Project Settings → API**，复制 **Project URL** 和 **anon public key**，填入 `.env`。
4. （建议）**Authentication → Providers → Email**，把 **Confirm email** 关掉，学生注册后不用去邮箱验证。
5. 刷新本地页面，注册第一个账号——**第一个注册的账号自动成为管理员**，后面注册的都是检查员。

> Supabase 免费版含 1GB 照片存储。照片上传前已在手机端压缩到 300KB 以内（多数在 100-200KB）。按全校每天 40 张、一年 200 个检查日估算约 1.2GB，接近上限。建议每学期末由管理员清理上一学期的照片，或按需升级存储额度。

## 三、发布到 GitHub Pages

1. GitHub 新建仓库（如 `labor-check`），把本目录推上去：

   ```bash
   git init
   git add .
   git commit -m "init: 卫生检查登记系统"
   git branch -M main
   git remote add origin https://github.com/你的用户名/labor-check.git
   git push -u origin main
   ```

2. 仓库 **Settings → Pages**：Source 选 **GitHub Actions**。
3. 把 Supabase 的 Project URL 和 anon key 填进本仓库的 `.env.production`（anon 是公开密钥，随仓库提交是安全的）。
4. 之后每次 push 到 `main`，Actions 自动构建并发布，几分钟后线上生效。网址形如 `https://用户名.github.io/labor-check/`。

> 不想把配置放进仓库的话，也可以改用仓库 Secrets：在 Settings → Secrets and variables → Actions 添加 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY`，构建时环境变量会优先于 `.env.production`。

## 四、日常使用说明

### 管理员第一天要做的事

1. 登录（第一个注册的账号）→ **设置**：
   - 在「教室」页维护真实教室，或用模板 Excel 批量导入；
   - 在「班级」「老师」页建好对应关系；
   - 在「检查员账号」页给每个检查员分配楼栋和角色；
   - 在「非检查日」页添加节假日。
2. 在「记录」页定期导出 Excel 发给老师，或作为冷备份存档。

### 检查员每天要做的事

1. 打开网站 → **登记**：选教室（自动带出班级老师）→ 拍照 → 选档 → 不合格就填问题和期限 → 提交。
2. 提交后自动跳到下一间未检查教室，直到全部完成。
3. 漏检了：登记页把日期改成那天即可**补登**（记录会带"补登"标记）。
4. 有不合格的教室整改完成后，到 **整改** 页复查，拍照确认、标记已整改。

### 关于整改状态

数据库只存「待整改 / 已整改」两种状态，「逾期未改」是系统按整改期限自动算出来的，到期自动变红提醒，不用人工改。

## 数据备份

数据都存在 Supabase 云端。建议管理员每月在「记录」页**导出一次 Excel** 存档，作为冷备份。

## 目录结构

```
labor-check/
├── .github/
│   ├── workflows/deploy.yml        # push 后自动构建发布到 Pages
│   ├── ISSUE_TEMPLATE/             # Issue 模板
│   └── pull_request_template.md
├── public/
├── src/
│   ├── api/                        # Supabase 读写封装，按表拆分
│   │   ├── supabase.js             # 客户端与错误转中文提示
│   │   ├── classrooms.js / classes.js / teachers.js
│   │   ├── inspections.js / profiles.js / holidays.js
│   ├── assets/main.css             # 全局样式（白底、三档固定色）
│   ├── components/
│   │   ├── LayoutShell.vue         # 桌面侧边栏 + 手机底部导航
│   │   ├── InspectionForm.vue      # 登记/修改共用的检查表单
│   │   ├── PhotoUploader.vue       # 拍照、压缩、上传
│   │   ├── ResultTag.vue / StatusTag.vue
│   │   └── settings/               # 设置页五个标签
│   ├── views/
│   │   ├── Login.vue               # 登录 / 注册
│   │   ├── Dashboard.vue           # 概览：进度、楼栋、复查提醒、本月优秀率
│   │   ├── CheckIn.vue             # 登记：选教室→拍照→打档→提交→下一间
│   │   ├── Records.vue             # 记录：筛选、详情、修改、删除、导出
│   │   ├── Todo.vue                # 不合格整改台账
│   │   ├── Stats.vue               # 统计：占比、趋势、排行、导出
│   │   └── Settings.vue            # 基础信息维护（仅管理员）
│   ├── router/index.js
│   ├── stores/auth.js              # 登录用户与权限
│   ├── stores/base.js              # 教室/班级/老师/非检查日缓存
│   └── utils/
│       ├── image.js                # 照片压缩
│       ├── export.js               # Excel 导出与导入解析
│       └── format.js               # 三档色、整改状态、检查日判断
├── database.sql                    # 建表 + 权限 + 存储桶 + 示例数据
├── .env.example                    # Supabase 配置占位
├── LICENSE                         # MIT
└── vite.config.js
```

## 数据表

| 表 | 字段 | 说明 |
|---|---|---|
| classrooms | code、name、building、floor、class_id、teacher_id | 教室，一个班可负责多个教室 |
| classes | name、grade、head_teacher、monitor | 班级 |
| teachers | name、phone、class_id | 老师 |
| inspections | classroom_id、date、result、photos、items、note、deadline、status、inspector_id、created_at | 检查记录；date+classroom_id 唯一，保证同教室同一天一条 |
| profiles | name、email、role、building | 检查员账号，role 区分管理员/检查员 |
| holidays | date、note | 非检查日 |

## 常见问题

**Q：管理员怎么交接给下一届？**
新管理员注册后，老管理员在「设置 → 检查员账号」把新账号角色改成管理员即可（不能改自己的角色，防止手滑）。

**Q：检查员注册了但看不到任何数据？**
管理员没给他分配楼栋。去「设置 → 检查员账号」编辑，选上负责楼栋。

**Q：照片存哪儿了？会不会太大？**
Supabase Storage 的 `photos` 公开桶。上传前已在手机端压缩到 300KB 以内。

**Q：能本地离线用吗？**
按需求文档的取舍，数据直接上云端，不做两套代码。本地只缓存登录状态和未提交的检查草稿。

**Q：忘记密码怎么办？**
登录页目前没有找回入口，管理员可以在 Supabase 后台 Authentication → Users 里重置密码，或者删掉该用户让他重新注册。

## 开发约定

- 新功能开分支 → 提 PR（有模板）→ 合并到 main 自动发布，出问题可以回滚。
- 提交前跑 `npm run lint` 和 `npm run build`。
- 三档结果色全站固定：优秀绿 `#16a34a`、合格蓝 `#2b6cb0`、不合格红 `#dc2626`，已通过色觉障碍对比度校验，不要随意改。

## License

MIT
