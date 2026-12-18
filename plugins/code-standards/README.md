# code-standards

写代码的工程标准插件：设计思维、分层与依赖、抽象与实现、设计模式选择、状态与资源生命周期、并发、性能工程、测试与重构。不绑定具体框架、语言或设计模式；优先正确与清晰，再求扩展与维护，最后用测量驱动性能。

## 组件

| 组件 | 类型 | 作用 |
|---|---|---|
| `software-architecture` | 技能 | 写前设计、分层与依赖、模块设计、模式选择、扩展性、可维护性、性能、并发与生命周期、测试、硬规则、评审问题 |
| design-patterns | 参考 | 按问题选模式：选择表、原则、常见误用 |
| extensibility | 参考 | 抽象与实现分离、扩展点、契约、注册与版本兼容 |
| maintainability | 参考 | 内聚耦合、命名、错误边界、依赖、死代码清理 |
| performance | 参考 | 测量、复杂度、IO、缓存、并发、内存、回归 |
| refactoring | 参考 | 盘点、计划、小步迁移、行为保持与验收 |

规范正文只在技能触发时加载。无钩子、无子代理、无 MCP 服务器。

## 安装

```bash
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/code-standards
```

改源码时用本地路径，改动立即生效：

```bash
dsh plugin --profile web add ./plugins/code-standards
```

仓库结构、更新方式与校验脚本见仓库根目录的 `README.md`。

## 使用

技能自动触发，也可以显式点名：

- 写新功能、设计模块、定接口：走 `software-architecture`
- 代码评审、重构、性能优化、扩展性评估：走 `software-architecture`

出现真实需求时在同一插件下增加独立技能，复用通用判据，不提前预留空目录。