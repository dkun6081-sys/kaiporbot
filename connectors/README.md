# KaiporBot 连接器清单

`kaiporbot-inventory.json` 是 0.1.221 候选的代码级连接器清单。它以 `feature/finance-app-onboarding@73c2516d` 为本地功能基线，并把可由源码枚举的应用 ID 纳入 CI 防漏门禁。

## 本候选范围

- 基线 29 项：20 个 hosted MCP、2 个财务 MCP、6 个原生应用卡片和 Telegram。
- 本次增加 4 项：飞书、抖音、微信视频号、小红书。
- 候选共登记 33 个具体应用 ID；清单和 `pnpm check:connectors` 同步校验 `HOSTED_MCP_APPS`、`FINANCE_MCP_APPS`、Apps 原生卡片和 Telegram 连接入口。

## 新增或迁移应用

1. 先给应用分配永久 ID，已用 ID 不复用。
2. 在对应应用注册表登记并补齐清单项的名称、连接方式、权限依据、读写能力、状态、源码 marker 与验收证据。
3. 远端 provider 才能决定的 OAuth scope 或 MCP 工具必须标成运行时提供；不能从应用名称推断权限。
4. 运行 `pnpm check:connectors`。源码注册但没有清单项、清单出现重复 ID、基线 ID 消失或源码 marker 不存在时，检查失败。

## 运行时目录边界

`registries` 中的 Composio toolkit 目录和用户自定义 MCP 服务目录由运行时/API 与应用数据提供，不是这份源码快照中的静态 ID 列表。当前 CI 证明两个目录入口仍在代码中，不证明某次运行时目录返回了哪些 provider toolkits、scope 或用户自定义服务；验收这些内容需单独导出不含凭证的 ID、工具和权限快照。凭证不得写入本清单。
