# dsh-plugins

DSH 插件仓库。六个插件，覆盖规范约束、版本控制、数据工具、浏览器与远程操作。与 `Himmeltala/claude-plugins` 分工：同一套技能内容两边各存一份，harness 相关的接线各自适配，本仓库只适配 DSH。

## 插件索引

| 插件 | 管什么 |
| --- | --- |
| [`comments`](plugins/comments/README.md) | 注释规范：按语言自身的注释规则处理，默认不写；`comment-trim` 管代码内部注释的删留、篇幅与格式；`header-comment` 管文件头与声明级文档注释，附带多语言补头 CLI |
| [`commit-guard`](plugins/commit-guard/README.md) | 版本控制约束：提交信息单行并带 `feat`、`fix`、`docs` 等类型前缀；提交或推送前先拉取最新、解决冲突 |
| [`code-standards`](plugins/code-standards/README.md) | 写代码工程标准：分层与依赖、抽象与实现、设计模式、扩展性、可维护性、性能、并发与重构 |
| [`database`](plugins/database/README.md) | MySQL 与虚谷数据库命令行工具：查询、建表、改表、表字段与 schema 查看；连接走参数、配置文件或环境变量；查询结果默认按列脱敏 |
| [`browser`](plugins/browser/README.md) | 浏览器 MCP（无头或有头）：Chromium 导航、点击、输入、下拉、翻页、等待、截图、滚动、上传与登录态注入 |
| [`remote-access`](plugins/remote-access/README.md) | Linux 与 Windows 远程连接 MCP：SSH 命令、后台长任务、服务与计划任务、SCP/SMB 文件传输、端口探测与 RDP 提示；密码不回显 |

每个插件目录下的 `README.md` 统一按「组件、安装、使用」组织，工具细节与边界写在后半段。

## 文档

- [DSH MCP 定义](docs/dsh-mcp.md)：传输方式、服务器配置、工具命名、管理器与组合包接入
- [DSH 插件定义](docs/dsh-plugins.md)：Cordis 插件形态、组合包清单、配置补丁、profile 分层与安装
- [DSH 技能定义](docs/dsh-skills.md)：技能格式、本地发现、优先级、调用策略与提供方接入

不另立插件的部分：会话标题使用 DSH 官方自带的「Conversation-following titles」（`dsh-experimental-session-titles-bundle`）；办公文档的日常创建、编辑、渲染、转换与公式重算使用 DSH 官方 office 技能与文档工具，PDF 按页转 Markdown 等能力不在本仓库。

## 安装

仓库已公开，按插件从 GitHub 子目录安装：

```bash
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/comments
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/commit-guard
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/code-standards
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/database
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/browser
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/remote-access
```

改源码时用本地路径，改动立即生效：

```bash
dsh plugin --profile web add ./plugins/<插件名>
```

技能由包内 `lib/index.js` 注册，装完即用，不需要往 `~/.dsh/skills` 拷贝。以前用软链挂技能的，切到包安装后先删掉对应软链，否则同名技能按 rank 仍然命中软链那份。

dshmarket 的列表只读 awesome-dsh-plugin 的目录，收录要向上游提 PR；本仓库不走那条路，市场里搜不到，不影响安装。

## 使用

技能多数会自动触发，不必记命令。各插件的组件、显式调用路径与适用范围，写在各插件目录下的 `README.md` 里。

harness 相关的接线由插件自行完成：

- `commit-guard` 的提交闸门由 `lib/guard.js` 在 shell 调用前复跑 `scripts/` 里那两份脚本。它按工具名分平台接：POSIX 上是 `bash`，Windows 上是 `pwsh`；Windows 找不到 bash 时静默放行（Git for Windows 自带的即可，也可用 `DSH_GUARD_BASH` 指定）。
- `browser` 与 `remote-access` 随包携带 MCP 服务：`lib/index.js` 在插件加载时注册给 mcp-manager，服务名分别是 `chromium` 与 `remote`，工具全名为 `mcp__chromium__<工具名>` 与 `mcp__remote__<工具名>`；停用或卸载插件时服务与工具一并收回。浏览器插件要求 Node.js 22 及以上与 Chromium，远程插件要求 `ssh`、`scp`、`sshpass`，各插件 README 写明依赖。

## 更新与校验

技能内容改动与 `claude-plugins` 仓库对应插件同步改，两边的技能正文保持一致；harness 接线（`lib/`、`cordis.patch.yml`、闸门触发方式）只在本仓库改。

改动后跑 `node scripts/check-plugins.mjs`，它校验包名、dsh.bundle、技能数量、提交闸门，以及随包 MCP 服务的注册。
