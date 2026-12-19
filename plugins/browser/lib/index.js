/*
 * @Author: Himmeltala
 * @Date: 2026-12-18 14:16:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-19 12:00:00
 * @FilePath: \plugins\browser\lib\index.js
 * @Description: 把插件内的技能目录注册为 DSH 技能来源，并把随包的 Chromium MCP 服务注册给 mcp-manager。
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PROVIDER = '@Himmeltala/dsh-browser'
const SKILLS = fileURLToPath(new URL('../skills/', import.meta.url))
const MCP_SERVER = fileURLToPath(new URL('../mcp/browser-server.mjs', import.meta.url))
const RANK = 600
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function splitFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  if (match === null) return { meta: {}, body: text }
  const meta = {}
  for (const line of match[1].split(/\r?\n/)) {
    const colon = line.indexOf(':')
    if (colon <= 0) continue
    const key = line.slice(0, colon).trim()
    if (key === '' || key.startsWith('#')) continue
    meta[key] = line.slice(colon + 1).trim()
  }
  return { meta, body: text.slice(match[0].length) }
}

function discovered() {
  let entries
  try {
    entries = readdirSync(SKILLS, { withFileTypes: true })
  } catch {
    return []
  }
  const skills = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const dir = join(SKILLS, entry.name)
    let text
    try {
      text = readFileSync(join(dir, 'SKILL.md'), 'utf8')
    } catch {
      continue
    }
    const { meta, body } = splitFrontmatter(text)
    const name = meta.name || entry.name
    if (!SKILL_NAME.test(name) || meta.description === undefined) continue
    skills.push({
      name,
      description: meta.description,
      invocation: {
        modelInvocable: meta['disable-model-invocation'] !== 'true',
        userInvocable: meta['user-invocable'] !== 'false',
      },
      dir,
      body,
    })
  }
  return skills.sort((a, b) => a.name.localeCompare(b.name))
}

function summary(skill) {
  return {
    name: skill.name,
    description: skill.description,
    invocation: skill.invocation,
    provider: PROVIDER,
    source: 'bundled',
    resourceBase: { kind: 'directory', path: skill.dir },
  }
}

export const name = PROVIDER
export const inject = ['skills', 'mcpManager']

function stringConfig(config, key) {
  const value = config[key]
  if (value === undefined) return undefined
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`browser 插件配置 ${key} 必须是非空字符串`)
  }
  return value
}

function portConfig(config) {
  const value = config.browserPort
  if (value === undefined) return undefined
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error('browser 插件配置 browserPort 必须是 1 到 65535 的整数')
  }
  return String(value)
}

export function apply(ctx, config = {}) {
  if (config === null || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error('browser 插件配置必须是对象')
  }
  ctx.skills.registerProvider(() => ({
    name: PROVIDER,
    async list() {
      return discovered().map(skill => ({ ...summary(skill), rank: RANK, locator: skill.name }))
    },
    async get(candidate) {
      const skill = discovered().find(item => item.name === candidate.name)
      if (skill === undefined) return undefined
      return { ...summary(skill), content: skill.body }
    },
  }))
  const env = {}
  const chromiumBin = stringConfig(config, 'chromiumBin')
  const browserProfile = stringConfig(config, 'browserProfile')
  const browserPort = portConfig(config)
  const tesseractBin = stringConfig(config, 'tesseractBin')
  if (chromiumBin !== undefined) env.CHROMIUM_BIN = chromiumBin
  if (browserProfile !== undefined) env.BROWSER_PROFILE = browserProfile
  if (browserPort !== undefined) env.BROWSER_PORT = browserPort
  if (tesseractBin !== undefined) env.TESSERACT_BIN = tesseractBin
  // MCP 服务路径按本文件位置解析，本地安装与 GitHub 安装都落在已安装的包目录里。
  // 注册随本插件存续：停用或卸载插件时，mcp-manager 收回服务与它的工具。
  ctx.mcpManager.register('chromium', {
    transport: 'stdio',
    command: 'node',
    args: [MCP_SERVER],
    ...(Object.keys(env).length > 0 ? { env } : {}),
  })
}