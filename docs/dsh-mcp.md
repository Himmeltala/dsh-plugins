# DSH MCP 定义

## 是什么

MCP（Model Context Protocol）是连接 AI 应用与外部工具、数据源的开放协议。DSH 通过 `@deepseek-ai/dsh-mcp-client` 连接 MCP 服务器，把服务器工具以普通工具的形式提供给模型。需要同时管理多台服务器或由插件动态提供服务器时，使用 `@deepseek-ai/dsh-mcp-manager`。

DSH 的 MCP 客户端使用官方 SDK，优先协商协议版本 `2026-07-28`，服务器不支持时回退到已支持的旧版本。

## 传输方式

| 传输 | 适用场景 | 配置字段 |
|---|---|---|
| `stdio` | 本机子进程服务器 | `command`，可选 `args`、`env`、`cwd` |
| `streamable-http` | 远端 HTTP 服务 | `url`，可选 `headers` |

- 服务器名 `serverName` 必填，格式为 `[A-Za-z0-9_-]{1,32}`，在同一注册作用域内唯一。
- 两条配置项使用相同 `serverName` 时，后加载的一条会失败。
- `stdio` 的 `env` 合并在清洗过的环境之上；`streamable-http` 的 `headers` 追加到请求头。

## 单台服务器配置

一行 `@deepseek-ai/dsh-mcp-client` 挂载一台服务器：

```yaml
- id: mcp-github
  name: '@deepseek-ai/dsh-mcp-client'
  config:
    serverName: github
    transport: stdio
    command: npx
    args: ['-y', '@modelcontextprotocol/server-github']
    env:
      GITHUB_TOKEN: !!js process.env.GITHUB_TOKEN

- id: mcp-web
  name: '@deepseek-ai/dsh-mcp-client'
  config:
    serverName: web
    transport: streamable-http
    url: http://localhost:3000/mcp
    headers:
      Authorization: !!js '`Bearer ${process.env.MCP_TOKEN}`'
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `transport` | 必填 | `stdio` 或 `streamable-http` |
| `serverName` | 必填 | 工具名称的命名空间 |
| `toolCallTimeoutMs` | `60000` | 每次 `tools/call` 或资源请求超时毫秒数 |
| `startupTimeoutMs` | 未设置 | 模板解析、协商、连接与初次工具同步的可选预算 |
| `closeTimeoutMs` | `5000` | 传输关闭与本地清理结算预算 |
| `expandTemplates` | `false` | 运行时解析 `${credential:REF}` 并在诊断中脱敏 |
| `maxInstructionBytes` | `32768` | 服务器指令 UTF-8 字节上限，超出则连接失败 |
| `failOnStartupError` | `false` | 初次连接或工具同步失败时是否拒绝激活插件 |
| `reconnect.enabled` | `true` | 连接丢失后是否自动重连 |
| `reconnect.initialDelayMs` | `500` | 首次重连延迟，连续失败逐次翻倍 |
| `reconnect.maxDelayMs` | `30000` | 退避上限 |
| `reconnect.maxAttempts` | `10` | 单个中断内连续失败重连次数上限 |
| `toolLoading` | `eager` | 设为 `on-demand` 时工具不直接进入工具列表，模型按需加载 |
| `catalogDescriptionMaxLength` | `160` | 按需加载目录中每个工具摘要的最大字符数 |

## 工具命名

- 工具以 `mcp__<serverName>__<tool>` 暴露，例如服务器 `github` 的 `create_issue` 工具名为 `mcp__github__create_issue`。
- 不同服务器可以提供同名工具，透过各自命名空间共存。
- 同一服务器重复列出同名工具时，整份工具列表被拒绝，上一组工具继续可用。
- `toolLoading: on-demand` 时，模型使用 `mcp__<serverName>__load_tools` 加载工具；服务器自己名为 `load_tools` 的工具不进入目录。
- 工具调用结果按块顺序以文本返回；图片在模型支持时作为附件进入对话；资源链接以文本显示名称与 URI。
- 服务器返回协议错误时调用明确失败，不伪装为成功。

## 生命周期与连接

- harness 启动时连接服务器并发现工具，工具在首个模型轮次前可用。
- 服务器发送工具列表变更通知时刷新已注册工具；发现失败时保留上一组工具；名称冲突时关闭连接并按重连策略处理。
- 连接断开后按指数退避自动重连，刷新工具集；中断期间保留最后已知工具，但调用会失败；连续失败达到上限后移除工具并停止重连。
- 编辑服务器配置项会在原地重载连接，未变化的名称保持不变。
- 工具调用默认每次超时 60 秒，可取消，并受 `toolCallTimeoutMs` 覆盖。

## 凭据与 OAuth

- 启用 `expandTemplates: true` 后，`command`、`args`、`env` 值、`cwd`、`url` 与 `headers` 值接受 `${credential:REF}` 模板。
- 使用凭据引用时，加载阶段必须存在凭据提供方；缺失凭据进入 `waiting-credentials`，凭据更新时自动重试。
- 失败诊断、工具调用失败与带 `isError` 的结果会把已解析的凭据值替换为 `[redacted]`，成功结果保留原内容。
- Streamable HTTP 条目可以配置 OAuth，必须设置稳定的 `oauth.credentialKey` 并加载凭据提供方，不能与 `Authorization` 请求头同时配置。
- OAuth 授权经 MCP 管理器与浏览器界面完成；连接与探测只使用已提交的授权，缺失或失效时进入 `waiting-authorization`。

## MCP 服务器管理器

`@deepseek-ai/dsh-mcp-manager` 管理一个实时服务器集合，来源有两类：其行配置 `config.servers` 中的条目，以及插件或服务器行在自身生命周期内注册的条目。

管理器行示例：

```yaml
- id: mcp
  name: '@deepseek-ai/dsh-mcp-manager'
  inject: [credentials]
  config:
    servers:
      internal:
        transport: streamable-http
        url: https://mcp.example.com/mcp
        headers:
          Authorization: 'Bearer ${credential:MCP_TOKEN}'
        enabled: true
```

- `servers.<name>` 的键就是 `serverName`，格式为 `[A-Za-z0-9_-]{1,32}`。
- 条目字段与 `dsh-mcp-client` 相同，另有 `enabled`，默认 `true`；`enabled: false` 卸载实例但保留条目。
- 每台服务器也可以声明为独立的 `@deepseek-ai/dsh-mcp-manager/server` 行，其配置包含 `serverName` 与条目字段，不接受 `enabled`，由行的 `disabled` 控制开关。
- 配置条目、服务器行与插件注册共用同一个服务器名称空间，名称冲突会被拒绝。
- 管理器为每个启用的条目挂载独立的 `dsh-mcp-client` 实例，并按配置变化实时增加、重建、停用与移除实例。
- 管理器提供 `list()`、`restart(name)`、`probe(name, options)`、`whenSettled(signal)` 以及状态事件 `mcp-manager/status`。

### 从插件注册服务器

插件通过注入 `mcpManager` 服务注册自己携带的 MCP 服务器：

```js
export const name = 'example-app'
export const inject = ['mcpManager']

export function apply(ctx) {
  ctx.mcpManager.register('example', {
    transport: 'streamable-http',
    url: 'https://mcp.example.com/mcp',
    headers: { Authorization: 'Bearer ${credential:EXAMPLE_TOKEN}' },
  })
}
```

- `register(name, entry)` 接受除 `enabled` 外的条目字段，并执行与配置条目相同的校验。
- 注册在调用方插件的生命周期内有效：插件停用或卸载时自动卸载服务器并撤回其工具。
- 注册名必须与所有配置条目和其他注册都不同；Settings 不编辑注册条目。
- 插件可以在 `apply` 中返回 disposer，也可以依赖 Cordis 上下文自动撤销副作用。

## 随插件组合包提供 MCP

MCP 可以作为纯配置组合包分发：`package.json` 声明 `dsh.bundle.patch`，patch 插入 `@deepseek-ai/dsh-mcp-client` 行，不需要 Host 或 Client 入口文件。

```json
{
  "name": "@local/demo-mcp",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": {
    "./locale/*.json": "./locale/*.json",
    "./icon": "./icon.svg"
  },
  "files": ["cordis.patch.yml", "locale/*.json", "docs", "icon.svg"],
  "dsh": {
    "bundle": {
      "patch": "./cordis.patch.yml"
    }
  }
}
```

```yaml
- insert:
    - id: demo-mcp
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: demo
        transport: streamable-http
        url: http://127.0.0.1:3000/mcp
        failOnStartupError: true
```

- 纯配置组合包仍然建议提供 locale 标题、描述、图标与详情文档，便于在插件管理界面识别。
- 安装后可以用 `mcp__<serverName>__<tool>` 验证连接与工具是否可用。

## 参考

- MCP 客户端：`@deepseek-ai/dsh-mcp-client` 包 README
- MCP 管理器：`@deepseek-ai/dsh-mcp-manager` 包 README
- 组合包配置：安装包 `docs/user/develop/basic/publish.zh.md`
- MCP 规范：<https://modelcontextprotocol.io/specification>
