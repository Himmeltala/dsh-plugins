# database

MySQL 与虚谷数据库命令行工具插件：查询、建表、改表、表字段与 schema 查看；连接走参数、配置文件或环境变量；查询结果默认按列脱敏。避免每次临时写连接脚本。

## 组件

| 组件 | 类型 | 作用 |
|---|---|---|
| `database-access` | 技能 | 连接方式、命令选择、只读边界与方言注意事项 |
| `cli/db.py` | 命令 | 列出命令、查看参数 schema、执行连接管理与 SQL |
| `cli/mask.py` | 命令模块 | 查询结果按列脱敏，`--raw` 关闭 |
| `cli/db_query_shot.py` | 命令 | 把查询结果生成干净网格 HTML，供浏览器截图 |
| `cli/db_query_shot_template.html` | 模板 | 截图页样式，可直接改 |
| `tools/DbCli.jar` | JDBC 桥 | 实际建立连接、执行 SQL、归一化结果 |

## 安装

依赖 Python 3、Java 与对应 JDBC 驱动。驱动默认从 `~/.m2/repository` 找 MySQL Connector/J 与虚谷 JDBC，按版本号取最新，也可用 `DB_JDBC_CLASSPATH` 指定。缺 `java` 或 `DbCli.jar` 时启动直接退出；缺驱动只在 stderr 警告。

```bash
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/database
```

改源码时用本地路径，改动立即生效：

```bash
dsh plugin --profile web add ./plugins/database
```

仓库结构、更新方式与校验脚本见仓库根目录的 `README.md`。

## 使用

技能自动触发，也可以显式点名。脚本是插件根目录下的 `cli/db.py`，技能目录上两级是插件根：

```bash
python3 <插件根>/cli/db.py list
python3 <插件根>/cli/db.py schema query
python3 <插件根>/cli/db.py query --json '{"host":"127.0.0.1","port":3306,"database":"app","user":"root","passwordEnv":"DB_PASS","sql":"SELECT 1"}'
python3 <插件根>/cli/db.py list-connections
python3 <插件根>/cli/db.py query --raw --json '{"connection":"dev","sql":"SELECT phone FROM t_user LIMIT 5"}'
```

参数来源优先级：`--args-file` > `--json` > stdin。成功输出 JSON 到 stdout；`--pretty` 格式化输出。退出码 0 成功、2 参数或环境错误、1 执行错误，错误写 stderr。

命令清单、连接方式、只读与写入边界、结果限制、脱敏规则与方言注意事项，见 `skills/database-access/SKILL.md` 与 `skills/database-access/references/`。