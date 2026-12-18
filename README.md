# dsh-plugins

DSH 插件仓库。存放本单位自用约定的 DSH 版本，与 `Himmeltala/claude-plugins`（Claude Code 市场）分工：同一套技能内容两边各存一份，harness 相关的接线各自适配，本仓库只适配 DSH。

| 插件 | 管什么 | 什么时候装 |
| --- | --- | --- |
| `commit-guarding` | 版本控制工作流：SVN 与 git 两套提交流程的检查与硬闸门、提交信息格式、命令速查、冲突与撤销踩坑 | 用 SVN 或 git 管的项目都装，按工作副本类型分流 |
| `comment-trimming` | 注释规范：稀疏优先、只讲本段代码、不复述实现、禁装饰、编辑文件时整文件顺手清干净、整目录批量清理的子代理；Java 类头 Javadoc 与前端文件头六字段块单独一个技能 | 所有 Java、Vue 或 JavaScript 项目 |
| `chinese-writing` | 中文表达与理解：介词、量词、关联词、语序、术语、篇幅、禁符号代字与翻译腔；文档与注释不复述实现细节 | 所有项目 |
| `output-guarding` | 产出物与临时脚本的落点：交付物限在产出目录、一次性脚本限在脚本目录，越界写入直接拦下；两个根目录可在设置页里改 | 要强制产物与脚本落点的项目 |
| `access-log` | 访问记录：DSH 读过、找过、执行过的文件、目录与命令，按工作区分组，左栏整页与右侧栏都能看，也能从记录里直接把文件在侧边栏打开 | 想回看 DSH 动过哪些东西的场合 |
| `code-standards` | 写代码的工程标准：设计思维、分层与依赖、抽象与实现分离、设计模式选择、扩展性、可维护性、性能、并发、测试与重构 | 写代码的项目 |
| `database` | MySQL 与虚谷数据库命令行工具：查询、建表、改表、表字段与 schema 查看；连接走参数、配置文件或环境变量；查询结果默认按列脱敏 | 要连库查数、改结构的场合 |
| `browser` | 无头浏览器 MCP：Chromium 导航、点击、输入、下拉、翻页、等待、截图、滚动、上传与登录态注入；附淘宝搜索与详情核验 CLI | 要操作网页、截图取证、逛淘宝的场合 |
| `remote-access` | Linux 与 Windows 远程连接 MCP：SSH 命令、后台长任务、服务与计划任务管理、SCP 与 SMB 文件传输、端口探测与 RDP 提示；密码不回显 | 要连远程主机干活的场合 |

会话标题不另立插件：DSH 官方自带「Conversation-following titles」（`dsh-experimental-session-titles-bundle`），按对话内容更新标题、用户手动改名后钉住，在 Plugins 页启用即可，与 claude 侧 session-title 插件功能等价。办公文档同理不另立插件：Word、Excel 与 PDF 的生成和读改由 DSH 官方 office 技能与文档工具覆盖，claude 侧的 office 插件不同步进本仓库。

## 目录结构

```
dsh-plugins/
├── README.md
├── scripts/
│   └── check-plugins.mjs      # 校验包名、dsh.bundle、技能齐全、客户端产物、提交闸门、MCP 服务注册
└── plugins/
    ├── commit-guarding/
    │   ├── package.json       # 包名、files、dsh.bundle 指向 cordis.patch.yml
    │   ├── cordis.patch.yml   # DSH 挂载行，id 与包名一致
    │   ├── README.md
    │   ├── lib/
    │   │   ├── index.js       # 把 skills/ 注册成 DSH 技能来源
    │   │   └── guard.js       # shell 调用前复跑 scripts/ 里两份闸门脚本（bash / pwsh）
    │   ├── scripts/           # svn 与 git 两份提交闸门脚本
    │   ├── references/        # 提交信息格式细则
    │   ├── skills/            # git-commit、svn-commit 两份技能
    │   └── tests/             # 闸门脚本的验收测试
    ├── comment-trimming/
    │   ├── package.json
    │   ├── cordis.patch.yml
    │   ├── README.md
    │   ├── lib/index.js
    │   ├── agents/comment-trimmer.md   # subagent 工具的任务说明
    │   └── skills/            # comment-trimming、header-comment 两份技能
    ├── chinese-writing/
    │   ├── package.json
    │   ├── cordis.patch.yml
    │   ├── README.md
    │   ├── lib/index.js
    │   └── skills/            # chinese-writing 技能与三份参考
    ├── output-guarding/
    │   ├── package.json
    │   ├── cordis.patch.yml
    │   ├── README.md
    │   ├── lib/               # index.js、guard.js、client.js（设置页）
    │   └── skills/output-placement
    ├── access-log/            # 纯客户端插件，界面全在浏览器侧
    │   ├── package.json       # 另声明 dsh.client（platform: web）
    │   ├── cordis.patch.yml
    │   ├── README.md
    │   ├── lib/
    │   │   ├── index.js       # 宿主侧入口：只声明身份
    │   │   ├── client-entry.js # 浏览器侧源码：读会话事件、左栏入口、主面板、右侧栏页面
    │   │   ├── client-core.js # 纯逻辑：归类、路径解析、归并、按工作区分组
    │   │   ├── client-styles.js
    │   │   └── client.js      # 构建产物：上面三个内联成单文件
    │   ├── scripts/build-client.mjs
    │   └── skills/dsh-client-plugin/   # 浏览器侧插件的写法
    ├── code-standards/
    │   ├── package.json
    │   ├── cordis.patch.yml
    │   ├── README.md
    │   ├── lib/index.js
    │   └── skills/software-architecture   # 技能与五份参考
    ├── database/
    │   ├── package.json
    │   ├── cordis.patch.yml
    │   ├── README.md
    │   ├── lib/index.js
    │   ├── cli/               # db.py、mask.py、查询结果截图生成器
    │   ├── tools/             # DbCli.jar JDBC 桥与源码
    │   ├── skills/database-access
    │   └── tests/
    ├── browser/
    │   ├── package.json
    │   ├── cordis.patch.yml
    │   ├── README.md
    │   ├── lib/index.js       # 技能注册，并把 chromium MCP 服务注册给 mcp-manager
    │   ├── mcp/               # Chromium MCP 服务：browser-server.mjs 与协议、工具模块
    │   ├── cli/               # site.mjs 站点 CLI 与淘宝适配器
    │   ├── skills/            # headless-browser、taobao-shopping
    │   └── tests/
    └── remote-access/
        ├── package.json
        ├── cordis.patch.yml
        ├── README.md
        ├── lib/index.js       # 技能注册，并把 remote MCP 服务注册给 mcp-manager
        ├── mcp/               # 远程连接 MCP 服务：server.py 与 SSH、SMB、隧道模块
        ├── cli/               # command_shot.py 命令截图生成器
        ├── skills/remote-operations
        └── tests/
```

## 安装

仓库已公开，直接从 GitHub 子目录装：

```bash
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/commit-guarding
```

改源码时用本地路径，改动立即生效：

```bash
dsh plugin --profile web add ./plugins/commit-guarding
```

技能由包内 `lib/index.js` 注册，装完即用，不需要往 `~/.dsh/skills` 拷贝。以前用软链挂技能的，切到包安装后先删掉对应软链，否则同名技能按 rank 仍然命中软链那份。

`commit-guarding` 的提交闸门由 `lib/guard.js` 在 shell 调用前复跑 `scripts/` 里那两份脚本，与 Claude 侧 `hooks/` 跑的是同一批判定。它按工具名分平台接：POSIX 上是 `bash`，Windows 上是 `pwsh`；Windows 找不到 bash 时静默放行（Git for Windows 自带的即可，也可用 `DSH_GUARD_BASH` 指定）。

`access-log` 是纯客户端插件：宿主侧只声明身份，记录与界面都在浏览器侧的 `lib/client.js`，数据来自会话事件，不落库。装完重启应用，左栏出现「访问记录」，右侧栏标签栏「＋」里也有一个。

`browser` 与 `remote-access` 随包携带 MCP 服务：`lib/index.js` 在插件加载时注册给 mcp-manager，服务名分别是 `chromium` 与 `remote`，工具全名为 `mcp__chromium__<工具名>` 与 `mcp__remote__<工具名>`；停用或卸载插件时服务与工具一并收回。浏览器插件要求 Node.js 22 及以上与 Chromium，远程插件要求 `ssh`、`scp`、`sshpass`，各插件 README 写明依赖。

dshmarket 的列表只读 awesome-dsh-plugin 的目录，收录要向上游提 PR；本仓库不走那条路，市场里搜不到，不影响安装。

## 更新

技能内容改动与 `claude-plugins` 仓库对应插件同步改，两边的技能正文保持一致；harness 接线（`lib/`、`cordis.patch.yml`、闸门触发方式）只在本仓库改。

改动后跑 `node scripts/check-plugins.mjs`，它校验包名、dsh.bundle、技能数量、客户端产物可加载、提交闸门，以及随包 MCP 服务的注册。
