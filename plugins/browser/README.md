# browser

通用浏览器插件：Chromium MCP（可选有头或无头）与站点 CLI、技能，不绑定具体系统或前端框架。MCP 服务随包携带，由 `lib/index.js` 注册给 DSH 的 mcp-manager，服务名 `chromium`，工具全名 `mcp__chromium__<工具名>`。

## 组件

| 组件 | 类型 | 作用 |
|---|---|---|
| `headless-browser` | 技能 | 导航、定位、截图、iframe、下载、弹窗、控制台、登录态与页面套路 |
| `taobao-shopping` | 技能 | 淘宝与天猫搜索、规格尺寸与 SKU 价格核对、店铺评分与评价数 |
| `chromium` | MCP | 导航、点击、输入、下拉、翻页、等待、截图、上传、存储、iframe、下载、弹窗、控制台与图片文字识别 |
| `cli/site.mjs` | 命令 | 购物站点专用 CLI，淘宝适配器在其中；只读取页面数据，不调用淘宝接口，不绕过风控 |

## 安装

依赖 Node.js 22 及以上（MCP 与站点 CLI 使用内置 WebSocket、fetch）与 Chromium；OCR 另需 tesseract 与中文语言包。

```bash
command -v node chromium
dsh plugin --profile web add github:Himmeltala/dsh-plugins#path:/plugins/browser
```

改源码时用本地路径，改动立即生效：

```bash
dsh plugin --profile web add ./plugins/browser
```

仓库结构、更新方式与校验脚本见仓库根目录的 `README.md`。

## 使用

浏览器默认 `/usr/bin/chromium`，可用 `CHROMIUM_BIN`、`BROWSER_PROFILE`、`BROWSER_PORT` 覆盖。`BROWSER_PROFILE`（默认 `/tmp/dsh-browser-profile`）是起始 profile 根目录，实际按端口隔离为 `<BROWSER_PROFILE>-<端口>`；`BROWSER_PORT`（默认 9444）是起始端口，被占用时自动顺延，多会话可并行。

`browser_launch` 支持 `headless`：默认 `true`；传 `false` 启动有头 Chromium，需要 `DISPLAY` 或 `WAYLAND_DISPLAY`，未设置时若存在 `/tmp/.X11-unix/X0` 自动使用 `:0`。有头与无头是进程级参数，同一进程内不能混用；切换模式先 `browser_close` 传 `all: true` 再重新 launch。排查启动失败可设 `BROWSER_DEBUG=1`，把 Chromium stderr 打到 MCP 进程。

工具清单、实例与并发规则、定位与操作细节，见 `skills/headless-browser/SKILL.md`；淘宝搜索与详情核验见 `skills/taobao-shopping/SKILL.md`。

## MCP 内部结构

```
mcp/
  browser-server.mjs        入口：装配 manager、工具注册表与协议
  protocol.mjs              JSON-RPC 协议与参数校验
  core/
    config.mjs              环境变量、端口探测、实例号解析
    manager.mjs             进程、CDP 连接、实例/iframe/下载状态
    page-expr.mjs           注入页面的公共表达式片段
  lib/
    marks.mjs               截图标注的纯计算
    ocr.mjs                 tesseract 调用
  tools/
    index.mjs               能力模块装配与按实例分发
    navigation.mjs          导航、等待、按键、滚动
    tabs.mjs                页签切换与新建
    frames.mjs              iframe 列表与切换
    interaction.mjs         点击、输入、下拉、悬停、上传
    read.mjs                文本、JS、元素列表、控制台
    storage.mjs             cookie 与登录态
    media.mjs               截图、PDF、OCR
    runtime.mjs             下载与弹窗
    lifecycle.mjs           启动、关闭、环境信息
    definitions/            各工具的协议 schema
```

依赖方向：`tools → core`，工具只通过 manager 方法与实例状态交互，不直接持有进程或 WebSocket。验收测试在 `tests/`，用 `node --test tests/` 跑。