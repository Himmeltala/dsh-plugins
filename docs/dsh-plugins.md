# DSH 插件定义

## 是什么

DSH 基于 Cordis 插件框架构建，产品的每一部分都是插件，包括模型适配器、工具注册表、会话日志与智能体循环。插件向共享上下文贡献服务、类型化事件与可逆的副作用；通过插件组合与配置替换能力，不需要修改特权内核。

面向用户分发时，插件以**组合包**（bundle）交付：组合包是携带一个配置层的 npm 包，通过 `package.json` 的 `dsh.bundle` 声明自己的 `cordis.patch.yml` 补丁，向 profile 插入或覆盖插件行。profile 是 `$DSH_HOME/profiles/<name>` 下的可启动组合，列出它叠放的组合包与用户补丁。组合包是作者编写分发的东西，profile 是用户启动的东西，没有包同时是两者。

## Cordis 插件形态

插件模块导出以下一种形态，不要混用：

- 导出 `apply(ctx, config)` 函数，可选导出 `inject` 服务依赖数组与 `Config` 配置 schema。
- 默认导出 Service 类，由 Cordis 挂载到当前上下文。

```js
export const name = 'example-plugin'
export const inject = ['tools']

export function apply(ctx, config) {
  ctx.tools.register({ /* 工具定义 */ })
}
```

- `inject` 声明的服务就绪后插件才激活；依赖服务消失时插件自动卸载，恢复后重新加载。
- 插件生命周期由 Fiber 管理：`PENDING`、`LOADING`、`ACTIVE`、`FAILED`、`UNLOADING`、`DISPOSED`。
- 在 `apply` 中通过 `ctx.effect()` 返回清理函数，或使用 `ctx.on()`、`ctx.tools.register()` 等自动追踪的注册；插件卸载时这些副作用自动撤销。
- 需要串行清理的多个步骤放进同一个 `ctx.effect()` 返回的 disposer，不要分散到多个异步 disposer。
- `ctx.plugin()` 可挂载子插件，子插件拥有独立 Fiber，随父插件卸载。
- 一个插件只负责一种能力或一组内聚行为；服务依赖通过 `ctx.<service>` 获取，不直接导入具体实现。

## 组合包 manifest

组合包在 `package.json` 的 `dsh` 字段声明自己：

```json
{
  "name": "@local/my-plugin",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./index.js",
    "./locale/*.json": "./locale/*.json",
    "./icon": "./icon.svg"
  },
  "files": ["index.js", "cordis.patch.yml", "locale/*.json", "docs", "icon.svg"],
  "dsh": {
    "bundle": {
      "patch": "./cordis.patch.yml"
    }
  },
  "engines": {
    "dsh": ">=0.2.0"
  }
}
```

| 字段 | 说明 |
|---|---|
| `name` | 包名，插件行通过包名引用插件模块 |
| `version` | 包版本 |
| `type` | 使用 ESM 时设为 `module` |
| `main` 或 `exports` | 插件模块入口；子路径入口可用于同一包装多个插件 |
| `files` | 发布时包含的文件，必须覆盖 patch、运行时模块与展示资源 |
| `dsh.bundle.patch` | 必需；指向一个 patch 文件，或按顺序应用的文件数组 |
| `dsh.bundle.platforms` | 可选；允许的 Node Host 平台名列表，可含 `wsl`；省略表示所有平台 |
| `dsh.bundle.listedByDefault` | 可选；设为 `false` 时组合包在启用或对应行运行前不在插件列表展示 |
| `engines.dsh` | 支持的 DSH 版本 SemVer 范围；省略时按 `@deepseek-ai/dsh*` peer 依赖范围检查 |
| `dsh.client` | 需要浏览器端入口时声明 Client 平台、注入与加载策略 |

- 没有 `dsh.bundle` 声明的包仍可安装，但只作为普通依赖，不会激活配置层。
- 与宿主共享实例的 DSH 包同时声明在 `peerDependencies` 与 `devDependencies`；第三方依赖放 `dependencies`。
- 链接安装的本地 checkout 保留自己的 `node_modules`；发布包或 tarball 不需要安装期构建。
- 从 Git 安装的是源码，包需要自包含的 `prepare` 脚本，用户还需在 profile 的 `pnpm-workspace.yaml` 授权构建。

## 配置补丁

`cordis.patch.yml` 是 patch 条目数组，每条可以是 `insert` 或对已有行按 `id` 覆盖：

```yaml
- insert:
    - id: my-plugin
      name: '@local/my-plugin'
      config: {}
```

- 行字段：`id`、`name`（插件包说明符，或相对 patch 文件的路径）、可选 `config`、`disabled`、`inject`、`intercept`、`isolate`。
- `insert` 追加行；向 `group: true` 且 `name: cordis:group` 的已有行插入时，行追加到该组的 `config` 列表。
- 不带 `insert` 的 patch 按 `id` 定位已有行；提供的字段替换行字段，`config` 整体替换而不是深度合并，需要重述该行所有配置键。
- `group: true` 让 `config` 成为嵌套条目列表；`cordis:include` 加载字面量 YAML 或 JSON 条目列表。
- `!!js` 标量是 Loader 表达式，在 `config` 中按行声明的注入激活后求值；其他行元数据保持字面值。
- 不存在的目标行会被警告并跳过；`disabled` 支持布尔值、`null` 或 `!!js` 表达式。

## Profile 与分层优先级

profile 目录 `$DSH_HOME/profiles/<name>` 包含：

- `package.json`：树外插件依赖，以及 `dsh.profile.bundles` 有序组合包列表。
- `cordis.patch.yml`：用户自己的 patch 层。

生效配置从空根开始按以下顺序叠加：

1. `dsh.profile.bundles` 中列出的组合包 patch，按列表顺序。
2. profile 自己的 `cordis.patch.yml`。
3. home 级 `$DSH_HOME/cordis.patch.yml`。
4. 每个 `--patch <path>` overlay，按命令行顺序。

后应用的层按行胜出；更高层 patch 替换目标行完整 `config`。组合包 patch 可以覆盖前面层的行，用户 profile patch 也可以覆盖组合包的行。

## 安装与管理

```bash
dsh plugin --profile <name> add <包名或本地路径>
dsh plugin --profile <name> add github:<user>/<repo>
dsh plugin --profile <name> remove <包名>
dsh plugin --profile <name> list
dsh --profile <name> --dump-config
```

- `dsh plugin --profile <name>` 把后续参数转发给 profile 目录中的 pnpm；首次使用会初始化以 `@deepseek-ai/dsh-base` 为基础的 profile。
- 安装声明了 `dsh.bundle` 的包时，`dsh` 把它加入 `dsh.profile.bundles`；移除包时同时移除依赖与对应层。
- 本地开发可直接 `add ./path/to/plugin`，pnpm 以链接方式安装，源码修改在下次启动或重载后生效。
- 安装与启动会检查 `engines.dsh` 或 DSH peer 依赖范围；不兼容版本需要用户显式豁免。
- `dsh --profile <name> --dump-config` 预览组合后的配置树与各层来源。
- 插件管理界面与 `plugin_manager` 工具提供安装、启用、禁用、移除组合包与切换行开关的操作；行开关只更新 profile patch 中匹配覆盖项的 `disabled`。

## 展示元信息

插件组合包可以在不激活插件的情况下向插件管理器提供展示信息：

- `exports` 导出 `./locale/*.json`：每个语言文件包含 `meta.title` 与 `meta.description`，详情文档由 `meta.detail` 指向相对路径文件；未提供时回退到包名、`description` 与 README。
- `exports` 导出 `./icon` 或 `package.json` 顶层 `icon`：SVG、PNG、JPEG 或 WebP，最大 256 KiB，必须位于包内；图标路径相对于 manifest 目录。
- `files` 必须包含 locale、详情文档目录、图标以及全部运行时文件；链接安装的本地目录不受 `files` 过滤，但仍应保持清单一致。
- 纯 Host 组合包与纯配置组合包同样在插件清单中有条目，仍应提供可识别标题、描述与图标。

## 随包组件约定

| 能力 | DSH 做法 |
|---|---|
| 服务 | 在插件模块中通过 `ctx.provide` 或 Service 类向上下文提供 `ctx.<key>` 服务 |
| 工具 | 通过 `ctx.tools.register(...)` 注册，依赖 `tools` 服务 |
| 技能 | 通过 `ctx.skills.registerProvider(...)` 注册提供方，或在 `apply` 中调用 `ctx.skills.register(...)` 注册嵌入式技能 |
| MCP | 配置组合包插入 `@deepseek-ai/dsh-mcp-client` 行；动态服务器由插件注入 `mcpManager` 并调用 `ctx.mcpManager.register(...)` |
| 事件 | 通过 `ctx.on(...)` 监听，按事件声明的分发模式处理 |
| 前端界面 | 声明 `dsh.client`，导出 `./client` 入口，通过 Client 服务与槽位注册界面 |

- 所有注册都应有对应清理路径；优先使用 Cordis 的自动清理，需要自定义清理时放在 `ctx.effect()` 中。
- 组合包不直接修改 profile 文件；安装与开关交给 `dsh plugin`、插件管理器或 `plugin_manager`。
- 本仓库各插件的 `lib/index.js` 在 `apply` 中注册技能提供方与随包 MCP 服务，`cordis.patch.yml` 负责将该插件行插入 profile。

## 参考

- DSH 架构与 Cordis 入门：安装包 `docs/architecture.zh.md`、`docs/cordis-primer.zh.md`
- 插件与生命周期：安装包 `docs/user/develop/framework/index.zh.md`
- 打包与安装插件：安装包 `docs/user/develop/basic/publish.zh.md`
- profile 与预算启动：`@deepseek-ai/dsh-app-boot` 包 README
- 插件管理：`@deepseek-ai/dsh-plugin-manager` 包 README
