# KaiporBot 仓库治理与开工门禁

> 状态快照：2026-12-15。除基线 SHA 外，GitHub 设置会变化；合并前和发布前都应重新核验。

## 1. 仓库与历史边界

- 仓库保持私有；本准备变更不改变可见性。
- 默认开发分支为 `kaiporbot/develop`，当前起点为 `7ba542e05ee533c97db254984ba2e2b185a483f3`。
- `kaiporbot/v0.1.206` 指向同一基线；将其作为只读源码基线。
- `main` 指向独立历史 `89fb73808fff4622e741f1ab9b914fde640e8870`，与源码基线没有共同祖先。保留其历史；不得把它与基线常规合并或重写。
- 新工作从 `kaiporbot/develop` 建分支并以 PR 回到该分支。上游同步使用独立、可审查的 PR，记录上游版本/SHA、差异范围、冲突取舍和回归证据。

## 2. 开发分支门禁

- `kaiporbot/develop` 的经典分支保护要求严格通过 `CI` 检查、解决 PR 对话、对管理员生效，并禁止强推和删除。
- 活动 ruleset `KaiporBot develop - pull request required` 仅作用于 `kaiporbot/develop`，要求通过 PR 更新、无绕过者；已设置至少 1 个审批，并要求最后一次推送需经他人批准。
- 当前仓库协作者列表只有所有者 `dkun6081-sys`。因此审批规则已 fail-closed，但在添加经项目负责人授权的独立协作者前，任何 PR 都无法获得有效的独立批准并合并。
- `.github/CODEOWNERS` 对敏感路径引用 `@milind-soni`，该账号不在当前协作者列表中；目前未启用 Code Owner 强制审批。负责人需确认该账号是否获授权，或指定 KaiporBot 的实际代码所有者。
- `main` 和 `kaiporbot/v0.1.206` 均已启用分支锁定；保留其现有提交和独立历史，不用于日常开发。

## 3. CI 与工作流

- 仓库已有名为 `CI` 的工作流，且它是 `kaiporbot/develop` 的必需检查。准备 PR 的初次草稿运行中，静态预检通过，但完整测试作业被跳过、汇总检查失败；不能将其视为完整 CI 通过。
- `full-ci` 标签已添加到准备 PR，但截至最近一次核查尚未出现新的工作流运行。需将 PR 标记为 Ready 后重新核验当前 head SHA 的完整结果。
- 仓库有多个 Actions 工作流，当前允许全部 Action，且未要求完整 commit SHA。暂不强制 SHA pinning，以免未审计引用导致工作流失效；后续盘点全部 `uses:`，验证固定版本和工作流后再启用。
- 发布、上游同步或涉及外部凭据的工作流，只有在权限、密钥和目标仓库均经审查后才可启用；本变更不启用发布或部署。

## 4. Dependabot

- Dependabot 安全更新已开启，漏洞告警功能有返回结果；`.github/dependabot.yml` 为 npm 生态每周一 09:00（Asia/Shanghai）检查 `kaiporbot/develop`，开放 PR 上限 5，并将 minor/patch 更新分组。
- 当前至少有一个开放的高危 `tar` 告警（GHSA-gvrf-jx37-rjv5，受影响范围 `<8.0.0`）；需要独立评估依赖影响并通过单独的修复 PR 验证，不应在此治理 PR 中擅自升级依赖。
- 自动合并保持关闭。Dependabot 提议必须由维护者审查和测试，尤其是主版本升级。

## 5. 安全与许可边界

- Code Scanning 当前未启用；GitHub 返回需启用 GitHub Advanced Security 的提示。不得宣称 GitHub 原生代码扫描或告警已覆盖本仓库，需确定可用的替代扫描方案或记录风险负责人。
- 根目录 `SECURITY.md` 仍指向 OpenMausBot 上游的邮箱和报告链接。KaiporBot 专属安全联系方式尚未确认；对外招募贡献者或分发产品前，须替换为 KaiporBot 控制的私密报告渠道。私密漏洞报告状态查询当前返回 404，不能据此宣称该能力已启用。
- 仓库有 `LICENSE`、`LICENSING.md`、`NOTICE`，并存在 `enterprise/` 独立许可边界。根许可证不能替代逐目录、依赖和发行物审查；未确认的 Enterprise 代码和第三方素材不得进入拟发行内容。

## 6. 开工验收清单

### GitHub 治理准备

- [x] 仓库保持私有，默认开发分支和基线 SHA 已记录。
- [x] `kaiporbot/develop` 已配置必需 `CI`、对话解决、PR-only、至少 1 个审批和最后一次推送审批。
- [x] `main` 与 `kaiporbot/v0.1.206` 的分支锁定已核验。
- [x] Dependabot 安全更新已开启；版本更新策略已纳入准备 PR。
- [ ] 准备 PR 的当前 head SHA 完整 CI 通过；草稿运行不算通过。
- [ ] 添加经授权的独立评审人，并确认/修正 `CODEOWNERS` 负责人。
- [ ] 审计全部 Actions 引用、固定完整 SHA 并验证工作流后，再启用 SHA pinning。
- [ ] 指定 KaiporBot 私密安全报告渠道并更新 `SECURITY.md`。
- [ ] 负责人完成适用许可证、NOTICE、Enterprise 边界和第三方依赖的发行审查。
- [ ] 评估并修复或正式接受开放的高危 `tar` 依赖告警。

### 进入产品功能开发前

- 准备 PR 的完整 CI 已通过。
- 独立评审人已授权并能实际审批；没有把文档约定误当成 GitHub 强制门禁。
- 高危依赖告警已有处置结论和负责人。
- 安全扫描方案有明确决策，或已记录风险与负责人。
- 已确认首批开发不越过尚未审查的许可证/Enterprise 边界。

品牌素材、目标操作系统和发行方式仍由产品方确认；本文件不预设这些产品决定，也不替代完整需求确认。
