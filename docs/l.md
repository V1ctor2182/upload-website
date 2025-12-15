# Leader Q&A Cheat Sheet

## 常见追问与参考回答

### 1) 产品/技术定位
- **可能追问：** 前后端、数据库与核心依赖是什么？
- **回答要点：** 前端 Next.js 14 + React/TypeScript + Tailwind；后端 Node.js 18 + Express 5 + TypeScript，路由覆盖 auth/oauth/upload/data/export；数据库 PostgreSQL 14+，存储 8 张核心表（users、data_sources、heart_rate、hrv、sleep_sessions、steps、workouts、raw_uploads）；上传使用 Multer，解析层基于 fast-xml-parser、csv-parser、fit-parser 等。引用系统架构文档中的栈表格与组件分层。\
  - 参考：`docs/architecture/system-architecture.md` 的“Technology Stack”和“Component Breakdown”章节。【F:docs/architecture/system-architecture.md†L1-L214】

### 2) OAuth 与手动上传的数据流
- **可能追问：** OAuth 流程、手动上传流程分别是怎样的？
- **回答要点：** OAuth：前端调用 `/api/v1/oauth/:provider/authorize` 获取授权 URL；设备回调 `/oauth/:provider/callback` 后，后端换取 access/refresh token（AES-256 加密存入 data_sources），后台拉取近 30 天心率/睡眠/步数并入库。\
  手动上传：前端 `multipart/form-data` POST `/upload`，后端校验类型/大小后存入 `/uploads/{user_id}/{upload_id}` 并在 `raw_uploads` 记录 pending，异步 worker 解析 ZIP/FIT/CSV/XML/TCX/GPX/JSON，标准化后批量写入心率、睡眠、步数、HRV、workouts 等表，状态流转 pending → processing → completed/failed。\
  - 参考：系统架构文档的“Data Flow”章节。【F:docs/architecture/system-architecture.md†L340-L385】

### 3) 大文件处理策略
- **可能追问：** Apple Health 等 100MB+ 压缩包如何处理？
- **回答要点：** 已实现批处理与异步解析：上传限制 100MB；`raw_uploads` 入队后由 worker 异步解析；Apple Health 使用 ZIP 解压 + 流式 XML 解析，数据分批（约 1000 条/批）落库；解析完成再更新状态并返回处理记录数。\
  - 参考：`TESTING_SETUP_COMPLETE.md` 的 Milestone 4 功能清单（100MB 限制、批处理），以及设备矩阵中对 Apple Health 的流式解析提示。【F:docs/TESTING_SETUP_COMPLETE.md†L89-L198】【F:docs/architecture/device-support-matrix.md†L770-L791】

### 4) 并发与扩展方案
- **可能追问：** 现在的并发/吞吐如何，遇到大流量怎么办？
- **回答要点：** MVP 现状为单实例、解析线程与 API 同进程，主要靠异步 worker 与批插入减轻阻塞；后续扩展计划：
  1. 将解析作业迁移到消息队列（RabbitMQ/SQS）+ 独立 worker；
  2. 后端多实例 + 负载均衡，保持无状态（JWT）；
  3. 数据库分区/连接池、读副本支撑分析查询；
  4. Redis 用于会话、限流与热数据缓存。\
  - 参考：系统架构的“Scalability Considerations”与“Current MVP Constraints/Future Scaling Strategies”。【F:docs/architecture/system-architecture.md†L498-L539】

### 5) 还未落地的改进如何表述
- **可能追问：** 如果目前还没做队列/多实例，怎么说明计划？
- **回答要点：** 明确当前版本已完成的安全与数据流（AES-256 token、异步解析、状态跟踪），并附上迭代路线：
  - 短期：拆分解析 worker 进程，增加失败重试与可配置批大小；
  - 中期：接入队列 + 多实例，开启数据库分区（按月分表心率/HRV/运动）；
  - 长期：加 Redis 缓存、指标监控（Prometheus/Grafana），并针对高频查询做只读副本。\
  - 参考：同上“Scalability Considerations”，以及数据库分区建议。【F:docs/architecture/system-architecture.md†L498-L539】【F:docs/architecture/database-schema.md†L410-L418】
