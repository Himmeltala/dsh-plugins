# commit-guard

把版本控制约束在两个点上：提交信息格式、提交前与远端同步。

git 与 svn 都管，按工作副本目录下有没有 `.svn` 或 `.git` 分流；分支、回滚等其余用法不干预。

## 组件

| 组件 | 类型 | 作用 |
|---|---|---|
| `git-commit` | 技能 | git 提交信息格式；提交与推送前拉取、冲突清零 |
| `svn-commit` | 技能 | svn 提交信息格式；提交前 `svn update`、冲突清零 |
| git-commit-guard | 闸门 | shell 调用前拦 `git commit` 与 `git push`：信息不合规、落后或分叉 |
| svn-commit-guard | 闸门 | shell 调用前拦 `svn commit`：信息不合规、落后于服务器或有未解决冲突 |

提交闸门由 `lib/guard.js` 在 shell 调用前复跑 `scripts/` 里那两份脚本，常驻生效。

闸门同时接 `bash` 与 `pwsh` 两个工具名：DSH 在 POSIX 上发 `bash`，在 Windows 上发 `pwsh`，两边都拦。脚本本身是 bash 写的，Windows 上用 Git for Windows 自带的那份 bash 执行——`lib/guard.js` 先按环境变量 `DSH_GUARD_BASH` 找，再按 `git --exec-path` 推出的 Git 安装目录找 `bin/bash.exe`、`usr/bin/bash.exe`，最后才试 PATH；一份都找不到时静默放行，不堵调用。命令行由环境变量直传脚本，Windows 上不需要 `jq` 或 `python3`。

## 安装

```bash
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/commit-guard
```

改源码时用本地路径，改动立即生效：

```bash
dsh plugin --profile web add ./plugins/commit-guard
```

仓库结构、更新方式与校验脚本见仓库根目录的 `README.md`。

## 使用

- 说"提交"、"推送"、"拉最新"、"冲突了"：触发对应技能。
- 说"走一遍 SVN 提交流程" —— 触发 `svn-commit` 技能。
- 说"走一遍 git 提交流程" —— 触发 `git-commit` 技能。
- 提交闸门常驻，无需触发；`git commit`、`git push`、`svn commit` 一执行就检查。

## 拦截规则

- **提交信息**：必须一行，写成 `<type>: <描述>`；type 限 `feat`、`fix`、`docs`、`style`、`refactor`、`chore`、`test`、`ci`、`revert`。
- **git 同步**：本地落后或分叉于上游时，拦下 `git commit` 与 `git push`。
- **svn 同步**：工作副本落后于服务器，或 `svn status` 仍有 `C` 冲突时，拦下 `svn commit`。
- 闸门只拦不改。判定无法完成时放行：git 离线或无上游、缺少 `python3`/`jq` 都会放行；svn 服务器不可达时退化为只查本地冲突。
- 拦截提示会给出拉取、解冲突与重试的顺序。
