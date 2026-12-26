# 中国新媒体平台连接器：官方能力核对与实施门

核对日期：2026-12-26（Asia/Shanghai）  
目标：KaiporBot 桌面端 Apps 市场，为中国新媒体 Bot 接入抖音、视频号、小红书。  
边界：本文件是官方公开能力的实施前核对，不代表平台申请已提交、权限已获批或真实账号已连接。

## 执行结论

不能把三个入口同时写成“可授权、可发布、可回填”。官方公开权限显示，三家能力差异很大。应先满足应用类型和账号资格，再逐个平台实现和验收；任何平台不给发布 scope，就只能展示已获准能力，不得以网页自动化或非官方接口补齐。

## 顺序与退出门

### 1. 抖音：第一项，按“创作工具 + 受限账号”申请确认

- 当前抖音开放平台明确公开的投稿路径是移动应用 SDK 和网站应用 H5：把图文/视频带到抖音编辑页，用户自己检查和完成发布；H5 必须同时申请“发布内容至抖音”和“H5 场景”。2022 年旧文档中的 `upload_video` / `create_video` API 属于迁移前资料，本轮没有把它们当作当前可申请能力。
- 对“代替用户发布内容”的能力，官方规范要求仅服务企业内部或签约账号；用户必须亲自在第三方应用中操作并清楚看到目标抖音号和同步/删除内容，支持用户勾选同步与删除。
- SDK/H5 投稿能力仅对创作工具、社区、硬件配套、游戏类移动/网站应用开放；应用须为正式应用。企业宣传、商品介绍、诱导分享等营销内容不在开放场景内。移动应用需要应用商店包，网站应用需要可打开的网址；能力连续 90 天没有投稿/分享可能被回收。抖音开发者入驻资料允许企业、个体工商户、社会组织等多种主体；本轮没有证据支持将“注册资本 50 万元、成立满 1 年”作为该投稿能力的通用门槛。
- 用户操作必须显式展示当前内容和目标抖音账号，由用户在 KaiporBot 中确认本次同步/删除；Bot 不能后台静默发布。内容还须原创、不得用该能力发布违规营销、商品介绍或导流内容。
- **退出门：**先在抖音控制台确认原生桌面应用能否按网站/创作工具形态申请、H5/投稿能力覆盖的账号范围，以及“签约账号”如何认定。未确认前不能做面向任意创作者的自动发布承诺。
- 可准备的代码范围：若仅获批 SDK/H5 投稿，则先做内容交接到官方编辑页、用户手动发布和后续状态查验；若平台另行批准服务端 API，再做素材上传、发布 ID、审核状态读取与超时去重。最终工具列表和文案以获批权限为准。

### 2. 视频号：阻塞普通短视频发布闭环

- 微信官方公开的视频号助手 API 目录覆盖直播、留资、橱窗/电商和相关数据；目录中没有普通视频上传、发布、作品审核状态或普通作品级互动数据接口。
- 视频号管理员授权给第三方平台只能开放目录中已存在且账号有权使用的接口，不会产生未开放的普通视频发布能力。
- **退出门：**只有在微信官方给出适用于普通视频创作者的正式 API / 合作资格和权限说明后，才实现相应发布功能。不能把视频号小店、直播数据或公众号接口当成普通视频发布接口。

### 3. 小红书：可确认账号身份，笔记发布要人工准入

- 账号开放平台 `basic_info` 已开放，可取昵称、头像等基础身份信息。快速接入文档为无法保护 `app_secret` 的公开客户端列出 PKCE；但 OAuth 详情把 PKCE 写在移动 App-to-App 路径，并要求 Web 应用用 Device Authorization（扫码），由应用服务端持有 `app_secret`、device code 和 tokens。KaiporBot 原生桌面应用应走哪条获批形态、是否可把本地服务作为该“服务端”，公开文档没有明确说明，须向平台确认。
- `write_notes`（发布笔记）、`read_notes` 与 `user_profile` 当前列为内测。`write_notes` 需人工审核，仅特定场景开放。公开材料未确认普通创作者的草稿、素材上传、审核状态和笔记表现指标接口。
- **退出门：**若目标是完整发布闭环，先由小红书账号开放平台核准笔记写入权限和接口范围，并确认 KaiporBot 原生桌面端的 OAuth 模式。没有审批时不做“已连接即可发布”的市场卡。若只做账号身份连接，卡片必须明确仅识别账号，不支持发笔记或分析笔记数据。

## KaiporBot 内部实施门

每个平台独立完成以下项目后才可显示为正式可用：

1. 有官方获批应用及明确的用户授权方式、Scope 和发布者资格。
2. 用户账号与 token 安全保存并可撤权；账号连接与各 Bot 的访问许可分开。
3. 上传/发布前由用户核对目标账号、素材和文案；API 返回的受理、审核、公开可见分别记录。
4. 对超时、重复点击、token 过期和撤权做隔离测试；只回填 API 实际开放的字段。
5. 文案只写已批准且实现的能力；测试/真实账号、候选构建/正式签名版/目录可见分别记证据。

## 官方来源（本轮核对）

- 抖音《创建视频》：https://partner.open-douyin.com/docs/resource/zh-CN/dop/develop/openapi/video-management/douyin/create-video/video-create
- 抖音《上传视频》：https://partner.open-douyin.com/docs/resource/zh-CN/dop/develop/openapi/video-management/douyin/create-video/upload-video
- 抖音《抖音发布能力使用规范》：https://partner.open-douyin.com/docs/resource/zh-CN/dop/operation-standard/platform-capabilities/useclue
- 抖音《入驻开发者平台》：https://partner.open-douyin.com/docs/resource/zh-CN/developer/join/join-into-developer-platform/
- 抖音《移动/网站应用能力申请及使用规范》：https://partner.open-douyin.com/docs/resource/zh-CN/dop/operation-standard/platform-capabilities/usage-spec
- 抖音《抖音发布能力使用规范》：https://partner.open-douyin.com/docs/resource/zh-CN/dop/operation-standard/platform-capabilities/useclue
- 抖音《入驻开发者平台》：https://partner.open-douyin.com/docs/resource/zh-CN/developer/join/join-into-developer-platform/
- 抖音《开放平台用户类型》：https://partner.open-douyin.com/docs/resource/zh-CN/developer/introduction/type-and-permission
- 微信《视频号助手 API 接口列表》：https://developers.weixin.qq.com/doc/channels/api/channels/
- 微信《第三方平台代公众号调用接口》：https://developers.weixin.qq.com/doc/oplatform/Third-party_Platforms/2.0/Before_Develop/call_interface
- 小红书《快速接入》：https://openaccount.xiaohongshu.com/docs/quick-start
- 小红书《OAuth 2.0 授权流程》：https://openaccount.xiaohongshu.com/docs/oauth2-flow
- 小红书《设备授权》：https://openaccount.xiaohongshu.com/docs/device-flow
- 小红书《授权范围 Scope》：https://openaccount.xiaohongshu.com/docs/scope

## 代码基线

为避免覆盖飞书/微信公众号的现有未提交改动，此核对单写在独立的 `feature/china-social-connectors` 工作树中（基于 KaiporBot 0.1.217 `fea35ec52103108a7e9092b4a3dfa5ca888e3f3e`）。截至 2026-12-26 的核对阶段，尚未运行测试、生成发布包、提交平台申请、授权账号或发布真实内容。2026-12-27 的实现与检查结果见下方逐项记录。

## 2026-12-27 按序执行记录：抖音（第 1 项）

- 已在 KaiporBot Apps 市场的静态原生卡片区加入“抖音”入口；卡片只打开抖音官方创作页 `https://creator.douyin.com/`。
- 中英文卡片说明已经明确：账号登录、上传、检查与发布由用户在抖音完成；这张入口卡不建立抖音 OAuth 连接，也不声称已获 API 投稿权限。
- 当前实现没有抖音账号连接状态、发布 API、作品状态或数据回填能力；六项连接器验收中，连接/读写回读/错误去重/发布状态/数据回填均不适用，理由是当前是官方页面快捷入口，不是 API 连接器。
- 尚未在安装版或正式签名版中验证该卡片，也未向抖音提交应用或能力申请。若要增加官方 API 投稿，需先由抖音开放平台确认 KaiporBot 可申报的应用类型、授权范围和账号资格；目前这些条件未确认。
- 这是本轮第 1 项记录；视频号和小红书的后续执行状态分别记录在下面。

### 视频号（第 2 项）

- 已将“微信视频号”官方工作台快捷入口加入 KaiporBot Apps 市场静态卡片区，目标为 `https://channels.weixin.qq.com/`。
- 文案明确由用户在官方工作台检查、上传和发布；入口本身不建立视频号账号授权，也不承诺普通短视频 API 能力。
- 这是工作台快捷入口，不是连接器；账号连接、真实上传/发布、状态和数据回填不适用。当前无平台授权或 API 申请。

### 小红书（第 3 项）

- 已将“小红书”官方创作页快捷入口加入 KaiporBot Apps 市场静态卡片区，目标为 `https://creator.xiaohongshu.com/`。
- 文案明确由用户在小红书检查、上传和发布；入口本身不建立账号 OAuth 连接，也不承诺笔记发布 API 权限。
- 这是创作页快捷入口，不是连接器；账号连接、真实笔记写入/回读、重复提交处理、发布状态和数据回填均未实现或验证。

## 2026-12-27 最终核验

- 三个静态 Apps 卡片均可按名称/描述搜索，并只出现在市场列表；它们不是“已连接”账号，也没有 Bot 权限或 OAuth 状态。
- `pnpm typecheck`、目标文件 `pnpm exec oxlint src/components/PluginsPanel.tsx`、`pnpm i18n:check` 和 `pnpm build` 均成功。
- 生产构建仍显示仓库既有的 CSS `::highlight`、Rollup 注释/circular chunk、动态与静态导入以及大 chunk 警告；本轮没有修这些无关问题。
- 当前只验证了源码与构建；未运行 UI 测试、未签名打包、未在已安装桌面版确认目录可见，也未做三平台真实登录或发布。
