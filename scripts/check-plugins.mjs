/*
 * @Author: Himmeltala
 * @Date: 2026-11-06 16:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-18 14:55:37
 * @FilePath: \scripts\check-plugins.mjs
 * @Description: 校验各插件的 DSH 打包：包名、dsh.bundle、技能可列出、闸门可拦可放、随包 MCP 服务注册。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
let failures = 0

function check(condition, message) {
  if (condition) {
    console.log(`ok   ${message}`)
  } else {
    failures += 1
    console.log(`FAIL ${message}`)
  }
}

// 随包 MCP 服务的插件在此登记预期：服务名、启动命令与脚本相对路径。
const MCP_EXPECTATIONS = {
  browser: { name: 'chromium', command: 'node', script: 'mcp/browser-server.mjs' },
  'remote-access': { name: 'remote', command: 'python3', script: 'mcp/server.py' },
}

function fakeContext(provider, listener, mcpServers) {
  return {
    skills: { registerProvider: (factory) => { provider.value = factory() } },
    on: (event, handler) => { if (event === 'tools/pre-execute') listener.value = handler },
    get: (name) => name === 'workingDirectory' ? { get: () => ROOT } : undefined,
    mcpManager: { register: (serverName, entry) => { mcpServers[serverName] = entry; return () => {} } },
  }
}

async function runPlugin(plugin) {
  const dir = join(ROOT, 'plugins', plugin)
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))

  check(pkg.name === `@Himmeltala/dsh-${plugin}`, `${plugin} 包名 ${pkg.name}`)
  check(pkg.dsh?.bundle?.patch === './cordis.patch.yml', `${plugin} 声明 dsh.bundle`)
  check(pkg.files?.includes('cordis.patch.yml') === true, `${plugin} 打包带 cordis.patch.yml`)
  check(pkg.repository?.url?.includes('dsh-plugins') === true, `${plugin} 仓库指向 dsh-plugins`)

  const provider = {}
  const listener = {}
  const mcpServers = {}
  const module = await import(pathToFileURL(join(dir, 'lib', 'index.js')).href)
  module.apply(fakeContext(provider, listener, mcpServers))

  const expected = readdirSync(join(dir, 'skills'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  const listed = (await provider.value.list()).map((skill) => skill.name).sort()
  check(JSON.stringify(listed) === JSON.stringify(expected), `${plugin} 技能齐全 ${listed.join(',')}`)

  const definition = await provider.value.get({ name: listed[0] })
  check(definition?.content?.length > 0, `${plugin} 正文可读 ${definition?.name}`)

  // 随包 MCP 服务的插件：注册的服务名、启动命令与脚本路径都要对得上真实文件。
  const expectedMcp = MCP_EXPECTATIONS[plugin]
  if (expectedMcp !== undefined) {
    const entry = mcpServers[expectedMcp.name]
    check(entry !== undefined, `${plugin} 注册了 MCP 服务 ${expectedMcp.name}`)
    if (entry !== undefined) {
      check(entry.transport === 'stdio', `${plugin} MCP 服务走 stdio`)
      check(entry.command === expectedMcp.command, `${plugin} MCP 启动命令 ${entry.command}`)
      const script = entry.args?.[0] ?? ''
      check(script.endsWith(expectedMcp.script), `${plugin} MCP 脚本指向 ${expectedMcp.script}`)
      check(existsSync(script), `${plugin} MCP 脚本真实存在`)
    }
  }

  if (plugin === 'commit-guarding') {
    const exec = (command, name = 'bash') => ({ name, arguments: { command, description: 'check' }, agent: { session: { header: { id: 'check' } } } })
    const next = async () => ({ kind: 'allow' })
    const denied = await listener.value(exec('git commit -m "feat(login): 加个功能"'), next)
    const allowed = await listener.value(exec('ls -la'), next)
    check(denied.kind === 'deny', 'commit-guarding 闸门拦下带范围括号的提交')
    check(allowed.kind === 'allow', 'commit-guarding 闸门放行普通命令')

    // DSH 在 Windows 上把 shell 工具叫 pwsh，闸门同样要接住。
    const pwshDenied = await listener.value(exec('git commit -m "feat(login): 加个功能"', 'pwsh'), next)
    check(pwshDenied.kind === 'deny', 'commit-guarding 闸门接住 pwsh 工具')
  }

}

const plugins = readdirSync(join(ROOT, 'plugins'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()

for (const plugin of plugins) await runPlugin(plugin)
console.log(failures === 0 ? `\n${plugins.length} 个插件全部通过` : `\n${failures} 项失败`)
process.exit(failures === 0 ? 0 : 1)
