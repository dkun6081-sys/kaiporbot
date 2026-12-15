# KaiporBot 仓库治理与开工门禁

> 状态快照：2026-12-15。除基线 SHA 外，GitHub 设置会变化；合并前和发布前都应重新核验。

## 1. 仓库与历史边界

- 仓库保持私有；本准备变更不改变可见性。
- 默认开发分支为 `kaiporbot/develop`，当前起点为 `7ba542e05ee533c97db254984ba2e2b185a483f3`。
- `kaiporbot/v0.1.206` 指向同一基线；将其作为只读源码基线。
- `main` 指向独立历史 `89fb73808fff4622e741f1ab9b914fde640e8870`，与源码基线没有共同祖先。保留其历史；不得把它与基线常规合并或重写。
- 新工作从 `kaiporbot/develop` 建分支并以 PR 回到该分支。上游同步使用独立、可审查的 PR，记录上游版本/SHA、差异范围、冲突取舍和回归证据。

## 2. 开发分支门禁

- `kaiporbot/develop` 已有经典分支保护：要求严格通过 `CI` 检查、解决 PR 对话、对管理员生效，并禁止强推和删除。
- 本准备变更新增活动 ruleset `KaiporBot develop - pull request required`：只作用于 `kaiporbot/develop`，要求通过 PR 更新，未配置绕过者；保留现有 merge / squash / rebase 方法。
- 当前规则集审批数为 0。原因是仓库协作者列表目前只有仓库所有者 `dkun6081-sys`。这是避免单人仓库无法合并的临时设置，不等于独立代码审查。
- 在首个产品功能 PR 合并前，应添加一位经项目负责人授权的独立协作者，再把开发分支审批门槛提升到至少 1 人，并复核 CODEOWNERS。不要自行猜测评审人账号。
- 当前 `.github/CODEOWNERS` 对敏感路径引用 `@milind-soni`，但该账号不在当前协作者列表中。未确认其权限和职责前，不将其视作有效的 KaiporBot 审核人，也不启用依赖该文件的强制 Code Owner 审批。
- `main` 与 `kaiporbot/v0.1.206` 保持现有锁定状态，不纳入这次开发规则变更。

## 3. CI 与工作流

- 仓库已有名为 `CI` 的工作流，且它是 `kaiporbot/develop` 的必需检查；截至本快照，开发分支没有可见的 workflow run 或 check run。因此“已配置”不等于“已验证”。
- 本准备 PR 用来验证 PR 是否能触发 `CI`。合并治理 PR 前，检查该工作流确实启动、完成成功，并出现在必需检查列表；失败时修复后再继续。
- 仓库现有多个 Actions 工作流，Actions 当前允许全部 Action，未要求 Action 使用完整 commit SHA。此次不直接开启 SHA 限制，以免未审计的标签引用导致 CI 全面失败。后续需盘点所有 `uses:` 引用、固定到经核验的完整 SHA、跑通相关工作流，再启用该限制。
- 发布、上游同步或涉及外部凭据的工作流，只有在其权限、密钥和目标仓库均经审查后才可启用；本变更不启用发布或部署。

## 4. Dependabot

- 仓库已有开放的 Dependabot 漏洞告警，说明依赖告警正在工作；此前安全更新 PR 关闭，本次已开启。
- `.github/dependabot.yml` 配置 npm/pnpm 依赖每周一 09:00（Asia/Shanghai）检查，针对 `kaiporbot/develop`，开放 PR 上限为 5，并把 minor/patch 更新分组。
- 安全修复以 PR 形式交给维护者审查；仓库自动合并当前关闭。不得把 Dependabot 提议视为已兼容或已测试，尤其是主版本升级。

## 5. 安全与许可边界

- 当前 Code Scanning 默认配置查询返回 403，提示仓库尚未启用 code scanning。不得宣称 GitHub 原生代码扫描或安全告警已覆盖本仓库；后续由负责人决定采用可用的托管功能或在 CI 中增加经过评估的扫描步骤。
- 根目录 `SECURITY.md` 目前仍指向 OpenMausBot 上游的报告渠道。KaiporBot 专属安全联系渠道尚未确认；在对外招募贡献者或分发产品前，必须由负责人提供并替换为 KaiporBot 控制的私密报告方式。不要把 KaiporBot 漏洞细节发送给上游或公开 Issue。
- 仓库有 `LICENSE`、`LICENSING.md`、`NOTICE`，并存在 `enterprise/` 独立许可边界。仓库根部的许可证标注不能替代逐目录、依赖和发行物的许可审查；未确认的 Enterprise 代码和第三方素材不得进入拟发行内容。

## 6. 开工验收清单

### GitHub 治理准备

- [x] 仓库保持私有，默认开发分支和基线 SHA 已记录。
- [x] `kaiporbot/develop` 有必需 CI 检查、对话解决要求及 PR-only 规则。
- [x] Dependabot 安全修复已开启；版本更新策略已纳入准备 PR。
- [ ] 本 PR 的 `CI` 实际运行并成功；在本次运行前不将 CI 门禁标记为已验证。
- [ ] 添加一名经授权的独立协作者；将开发分支审批数设为至少 1；再检查 CODEOWNERS。
- [ ] 审计全部 Actions 引用后固定 SHA，再启用仓库级 SHA pinning。
- [ ] 指定 KaiporBot 私密安全报告渠道并更新 `SECURITY.md`。
- [ ] 负责人完成适用许可证、NOTICE、Enterprise 边界和第三方依赖的发行审查。

### 进入产品功能开发前

- 仓库准备 PR 的 CI 已通过。
- 独立评审人和审批规则已实际生效；没有把文档约定误当成 GitHub 强制门禁。
- 代码安全扫描方案有明确决策，或明确记录接受的风险与负责人。
- 已确认本次功能不越过尚未审查的许可证/Enterprise 边界。

品牌素材、目标操作系统和发行方式仍由产品方确认；本文件不预设这些产品决定，也不替代完整需求确认。