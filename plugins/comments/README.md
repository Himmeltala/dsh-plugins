# comments

团队注释规范插件：注释怎么留、怎么清。按语言自身的注释规则处理，默认不写。

## 组件

| 组件 | 类型 | 作用 |
|---|---|---|
| `comment-trim` | 技能 | 代码内部注释的通用写法与裁剪；语言专属注释规则放在 `skills/comment-trim/references/` |
| `header-comment` | 技能 | 文件头的通用六字段规则与批量 CLI；语言专属写法放在 `skills/header-comment/references/`，具体语言由 `cli/header_comment_tool/languages/` 处理器执行 |
| `cli/header_comment.py` | 命令 | 补齐或更新六字段文件头与 Java 类说明 Javadoc，支持目录批量与 dry-run |

## 安装

```bash
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/comments
```

改源码时用本地路径，改动立即生效：

```bash
dsh plugin --profile web add ./plugins/comments
```

仓库结构、更新方式与校验脚本见仓库根目录的 `README.md`。

## 使用

技能多数会自动触发，也可以显式点名：

- 说"注释太乱帮我清一下"：走 `comment-trim` 的裁剪规则
- 说"把 xxx 模块的注释批量清掉"：走 `comment-trim` 的存量清理流程
- 说"文件头怎么写"、"类头 Javadoc 怎么写"、"@Author 写谁"：触发 `header-comment`

补头脚本是插件根目录下的 `cli/header_comment.py`，技能目录上两级是插件根：

```bash
python3 <插件根>/cli/header_comment.py apply --json '{"paths":["src"],"dryRun":true}'
python3 <插件根>/cli/header_comment.py list
python3 <插件根>/cli/header_comment.py schema apply
```

注释的篇幅、符号约束与格式以本插件规则为准。
