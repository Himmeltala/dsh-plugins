# remote-access

Linux 与 Windows 远程连接插件：SSH 命令、后台长任务、服务与计划任务、SCP 与 SMB 文件传输、端口探测与 RDP 提示；密码不回显。MCP 服务随包携带，由 `lib/index.js` 注册给 DSH 的 mcp-manager，服务名 `remote`，工具全名 `mcp__remote__<工具名>`。

## 组件

| 组件 | 类型 | 作用 |
|---|---|---|
| `remote-operations` | 技能 | 主机配置、命令执行、文件传输与端口探测的选用规则 |
| `remote` | MCP | SSH、SCP、SMB、端口探测、后台任务与隧道 |
| `cli/command_shot.py` | 命令 | 把真实执行结果生成终端面板 HTML，供浏览器截图 |
| `cli/command_shot_template.html` | 模板 | 截图页样式，可直接改 |

## 安装

依赖 Python 3.9 及以上、`ssh`、`scp`、`sshpass`；Windows 无 SSH 时传文件另需 `smbclient`。不依赖第三方 Python 包，协议层用标准库手写。

```bash
command -v ssh scp sshpass smbclient
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/remote-access
```

改源码时用本地路径，改动立即生效：

```bash
dsh plugin --profile web add ./plugins/remote-access
```

仓库结构、更新方式与校验脚本见仓库根目录的 `README.md`。

## 使用

先在 `~/.config/dsh-remote/hosts.json` 里登记主机（权限 600），再按任务调用工具：

```json
{"alias": "linux01", "command": "df -h"}
{"alias": "win01", "command": "Get-Service", "shell": "powershell"}
{"alias": "win01", "local": "/tmp/a.txt", "remote": "C:\\Users\\Administrator\\a.txt"}
```

`shell: "powershell"` 会自动加 `$ProgressPreference='SilentlyContinue'`，避免非交互 SSH 下 `Write-Progress` 报控制台错误。

主机配置字段、命令与长任务用法、传文件边界、排障顺序与安全规则，见 `skills/remote-operations/SKILL.md` 与 `skills/remote-operations/references/`。日志默认写 `~/.local/state/dsh-remote/remote-access.log`，默认只有元数据，设 `REMOTE_ACCESS_LOG_LEVEL=debug` 才记截断后的命令与输出。

## 实现

```
mcp/
  server.py          JSON-RPC over stdio 入口：initialize、tools/list、tools/call
  remote_tools.py    工具注册表与参数解析
  ssh_transport.py   SSH 命令执行与 SCP 传输
  smb_transport.py   SMB 文件传输回退
  tunnels.py         本地端口转发隧道
  policies.py        主机解析、shell 选择与超时策略
  common.py          配置读取、参数校验与常量
  log.py             元数据日志
```

验收测试在 `tests/`，用 `python3 -m pytest tests/` 跑。