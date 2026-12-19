# DSH 技能定义

## 是什么

技能（skill）是可复用的任务专项指令，由 DSH 的 skill 能力族提供、发现、合并与加载。技能是可选的指令补充，不是会话事件。能力族分为三部分：

- 注册表服务 `ctx.skills`：由 `@deepseek-ai/dsh-skill` 提供，合并多个提供方的技能目录，按优先级裁决重名，按需加载正文。
- 本地提供方：由 `@deepseek-ai/dsh-skill-filesystem` 提供，从项目、自定义与用户目录发现技能并监视变更。
- 消费方：由 `@deepseek-ai/dsh-tool-skill` 提供，向模型渲染会话目录、提供 `skill` 加载工具，并处理用户显式 `/名称` 调用。

## 技能格式

技能可以是目录包 `<名称>/SKILL.md`，也可以是平铺文件 `<名称>.md`，但不支持递归发现嵌套的 `**/SKILL.md`。

```markdown
---
name: skill-name
description: 说明技能做什么，以及什么场景下使用。
whenToUse: 用户要求执行某类任务时使用。
disable-model-invocation: false
user-invocable: true
metadata:
  owner: team
---

# 技能标题

按步骤写清操作流程、约束与输出要求。
```

### Frontmatter 字段

| 字段 | 必填 | 说明 |
|---|---|---|
| `name` | 是 | 技能标识，必须符合 kebab-case：`^[a-z0-9]+(?:-[a-z0-9]+)*$` |
| `description` | 是 | 技能用途与触发场景，用于技能目录与模型选择 |
| `whenToUse` | 否 | 额外触发指引，出现在技能摘要中 |
| `metadata` | 否 | 自由元数据对象 |
| `disable-model-invocation` | 否 | 为 `true` 时从模型目录与 `skill` 工具中排除，只允许用户显式调用 |
| `user-invocable` | 否 | 为 `false` 时从用户命令目录与 `/名称` 调用中排除，只允许模型调用 |

- 布尔字段接受 YAML 布尔值与不区分大小写的 `true`、`false`、`yes`、`no`、`on`、`off`、`1`、`0`。
- 旧字段名 `disableModelInvocation`、`modelInvocable`、`userInvocable` 会被拒绝；必须使用连字符字段名。
- 缺少有效 frontmatter、名称无效或调用值无效的文件会被跳过并记录警告，不阻塞其他技能。
- frontmatter 在发现阶段解析为目录条目，正文在每次加载时重新读取；编辑正文不需要版本化或缓存失效。

## 本地发现位置

默认按 rank 顺序扫描以下根目录：

| Rank | 来源 | 路径 |
|---|---|---|
| 100 | `project-dsh` | `<项目根>/.dsh/skills` |
| 200 | `project-agents` | `<项目根>/.agents/skills` |
| 300 | `custom` | `Config.customSkillDirs` 配置的目录 |
| 400 | `user-dsh` | `<dshHome>/skills`，跳过 `.system` 子目录 |
| 500 | `user-agents` | `<agentsHome>/skills` |
| 600 | `bundled` | 配置 `Config.bundledSkillDir` 时的随包技能目录 |

- 项目根是包含 `.git` 的最近祖先目录；没有时使用当前工作目录。
- `dshHome` 默认取 `$DSH_HOME` 或 `~/.dsh`；`agentsHome` 默认取 `$DSH_AGENTS_HOME` 或 `~/.agents`。
- 默认根目录可以通过 `includeDefaultRoots: false` 关闭，只保留 `customSkillDirs` 等配置目录。
- 本地根目录默认被监视，模型写入或编辑相关文件时也会同步触发目录失效；新增、改名、删除技能无需重启即可进入下一次目录。

## 优先级与合并

- 注册按作用域分层：宿主行与仓库级插件贡献到全局层，agent preset 常驻组合中的插件贡献到该 preset 层。
- 读取时合并全局层与当前作用域链；层越近优先级越高，直接遮蔽较远层的同名技能。
- 同一层内重名时依次比较：`rank` 数值越小越优先；再比较提供方注册顺序；再比较提供方本地顺序。
- 技能按名称排序输出；模型目录只渲染模型可调用技能的 `name` 与 `description`，不暴露正文与绝对文件路径。

## 调用策略

每个技能有两个独立的调用开关，注册表保留全部四种组合：

| 模型可调用 | 用户可调用 | 含义 |
|---|---|---|
| `true` | `true` | 默认，双方都可以调用 |
| `true` | `false` | 只供模型调用的后台知识，不出现在 `/` 命令中 |
| `false` | `true` | 只允许用户显式 `/名称` 调用，模型看不到也不能加载 |
| `false` | `false` | 只能由受信的 `ctx.skills.get()` 调用方读取 |

- 模型调用：`ctx.skills` 的模型目录与 `skill` 工具只包含 `modelInvocable` 为真的技能。
- 用户调用：用户命令目录与 `/名称` 手势只包含 `userInvocable` 为真的技能。
- 用户显式调用会把同一份规范化的 `<skill_content>` 指令注入当前步骤，不要求模型再调用 `skill` 工具。

## 模型的技能体验

- 首次请求前，消费方为每个注册了 `skill` 工具的作用域中的 Agent 注入一条持久的用户角色消息，列出每个已确认技能的名称与有长度上限的描述。
- 目录要求模型在动手前先加载技能正文，不得仅凭摘要推断指令。
- 模型使用 `skill` 工具按精确名称加载技能，得到完整指令正文与资源指引；结果作为普通工具历史保留。
- 后续技能增删、描述变化或调用策略变化时，消费方追加替换目录消息；删除全部技能时追加空目录，明确停用旧名称。
- 发现不完整时目录附警告，并说明仅列出已确认技能；发现会在下一次请求重试。
- 消费方配置：`catalogDescriptionMaxLength` 默认 `500`，最小 `3`；`excludedSkills` 按精确名称排除技能，对目录、工具加载与 `/名称` 调用同时生效。

## 提供方与插件接入

### 通过技能提供方注册

插件可以在 `apply` 中向 `ctx.skills` 注册提供方，适合把技能放在插件包内、从远程读取或动态生成：

```js
export const name = 'my-skill-plugin'
export const inject = ['skills']

export function apply(ctx) {
  return ctx.skills.registerProvider((control) => ({
    name: 'my-provider',
    async list(options) {
      return [
        {
          name: 'my-skill',
          description: '说明技能用途与触发场景',
          invocation: { modelInvocable: true, userInvocable: true },
          source: 'bundled',
          provider: 'my-provider',
          resourceBase: { kind: 'directory', path: '/path/to/skill-dir' },
          rank: 600,
          locator: { path: '/path/to/skill-dir/SKILL.md' },
        },
      ]
    },
    async get(candidate, options) {
      return {
        ...candidate,
        content: '# 技能正文\n\n按步骤执行。',
      }
    },
  }))
}
```

- `registerProvider` 是同步注册，返回 disposer；dispose 时移除该提供方并中止其 `control.signal`。
- 提供方 `list(options)` 返回候选项数组，或返回 `{ candidates, complete }` 表示不完整观测；`get(candidate, options)` 按候选项加载完整正文。
- `control.invalidate()` 在精确的注册仍有效时清除已完成目录并发出 `skills/change`；注册表没有 TTL，可变提供方应自行调用失效。
- 提供方名称在每层内唯一，`runtime` 是保留名称。

### 技能摘要与定义形状

`SkillSummary` 字段：`name`、`description`、可选 `whenToUse`、`invocation: { modelInvocable, userInvocable }`、`source`、`provider`、可选 `path` 与 `resourceBase`。

`SkillDefinition` 在摘要基础上增加 `content`（技能正文），提供方还可以携带可选 `metadata`。

`resourceBase` 有四种形态：

| 形态 | 字段 | 用途 |
|---|---|---|
| 目录 | `{ kind: "directory", path, host? }` | 本地或其他执行宿主上的技能目录，用于解析相对资源 |
| URL | `{ kind: "url", url }` | 远程技能资源 |
| 不透明 | `{ kind: "opaque", description }` | 提供方自行管理资源，只给出说明 |

- 名称、描述、调用布尔值与提供方归属在缓存或返回前校验；定义不合法时抛出带 `SKILL_INVALID_DEFINITION` 的 `SkillError`。
- 提供方或缓存发现失败会被记录并跳过，其他提供方继续可用。
- 运行时嵌入式技能可以直接用 `ctx.skills.register(...)` 注册；同层同名运行时注册采用先到先得并记录警告。

### 随插件组合包分发技能

插件组合包可以把技能目录随包携带，在插件入口注册提供方并设置目录型 `resourceBase`；也可以把技能目录交给 `@deepseek-ai/dsh-skill-filesystem` 的 `bundledSkillDir` 按 rank 600 扫描。两种方式都让技能只在启用该插件的会话中可见。

## 参考

- DSH 技能子系统：安装包 `docs/subsystems/skills.zh.md`
- 注册表：`@deepseek-ai/dsh-skill` 包 README
- 本地提供方：`@deepseek-ai/dsh-skill-filesystem` 包 README
- 消费方：`@deepseek-ai/dsh-tool-skill` 包 README
