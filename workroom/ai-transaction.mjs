import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID, createHash } from 'node:crypto'
import ts from 'typescript'
import { runtime, project, safeFile, ensureNoSymlink, filesList, readText, writeText, readCopy, buildProject, checkpoint } from './project.mjs'

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const canonical = value => JSON.stringify(value, (_, item) => item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item)
function literal(node) {
  if (!node) return undefined
  if (ts.isStringLiteralLike(node)) return node.text
  if (ts.isNumericLiteral(node)) return Number(node.text)
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) return -literal(node.operand)
  if (ts.isObjectLiteralExpression(node)) return Object.fromEntries(node.properties.filter(ts.isPropertyAssignment).map(item => [item.name.getText().replace(/^['"]|['"]$/g, ''), literal(item.initializer)]))
}
export function defaultsShape(text) {
  const source = ts.createSourceFile('draftModel.ts', text, ts.ScriptTarget.Latest, true)
  let result
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'defaults') result = literal(node.initializer)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return result
}
function hasDefault(text, name) {
  const source = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true)
  return source.statements.some(node => ts.isExportAssignment(node) || node.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.DefaultKeyword) || ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause) && node.exportClause.elements.some(item => item.name.text === 'default'))
}
export function guardWrite(name, before, after) {
  if (typeof after !== 'string' || Buffer.byteLength(after) > 500000) throw new Error('파일은 500KB 이하여야 합니다.')
  if (before?.trim() && !after.trim()) throw new Error(name + ': 기존 파일 전체를 비울 수 없습니다. 필요한 부분만 수정하세요.')
  if (before?.length > 4000 && after.length < before.length * 0.25) throw new Error(name + ': 파일 대부분이 삭제되었습니다. 전체 재작성 대신 부분 수정 도구를 사용하세요.')
  if (/\.[cm]?[jt]sx?$/.test(name) && before && hasDefault(before, name) && !hasDefault(after, name)) throw new Error(name + ': 기존 default export를 유지해야 합니다.')
  if (/(?:sk-(?:proj-)?[\w-]{35,}|gh[pousr]_[\w]{30,})/.test(after)) throw new Error('인증 키를 청첩장 파일에 저장할 수 없습니다.')
}
async function snapshot(workspace) {
  const entries = await filesList(workspace)
  const values = []
  for (const entry of entries) {
    const file = safeFile(entry.path, false, workspace)
    await ensureNoSymlink(file, workspace)
    values.push([entry.path, digest(await fs.readFile(file))])
  }
  return canonical(values)
}
async function removePrivateDirectory(dir) {
  const target = path.resolve(dir)
  if (!target.startsWith(path.resolve(runtime) + path.sep) || target === project) throw new Error('임시 작업 경로가 아닙니다.')
  await fs.rm(target, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
}

export async function createAiTransaction(options = {}) {
  const workspace = options.workspace || project
  const id = randomUUID()
  const candidate = path.join(runtime, 'ai-candidates', id)
  const output = path.join(runtime, 'ai-builds', id)
  const previewPath = (options.previewBase || '/preview/ai-check/') + 'revisions/' + id + '/'
  const log = options.log || (() => {})
  const changed = new Set(), inspected = new Set()
  const original = new Map()
  const fingerprint = await snapshot(workspace)
  const beforeModel = defaultsShape(await readText('src/draftModel.ts', workspace))
  const beforeCopy = await readCopy(workspace)
  const protectedFiles = new Map()
  if (options.preserveIntro !== false) for (const name of ['src/DraftLettering.tsx', 'src/coverMotion.ts']) {
    try { protectedFiles.set(name, await readText(name, workspace)) } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  await fs.mkdir(path.dirname(candidate), { recursive: true })
  await fs.cp(workspace, candidate, { recursive: true, filter: async source => {
    const relative = path.relative(workspace, source)
    if (!relative) return true
    const parts = relative.split(path.sep)
    if (parts.some(part => ['.git', 'node_modules', 'dist', '.workroom'].includes(part) || /^\.env(?:\.|$)/.test(part))) return false
    return !(await fs.lstat(source)).isSymbolicLink()
  } })
  let promoted = false, validated = false
  const audit = { id, startedAt: new Date().toISOString(), status: 'editing', checks: [] }
  const auditFile = path.join(runtime, 'ai-audit', id + '.json')
  async function saveAudit() { await fs.mkdir(path.dirname(auditFile), { recursive: true }); await fs.writeFile(auditFile, JSON.stringify(audit, null, 2)) }
  await saveAudit()
  const transaction = {
    id, candidate, output, previewPath,
    get files() { return [...changed] },
    async list() { return filesList(candidate) },
    async read(name) { const value = await readText(name, candidate); inspected.add(name); return value },
    async write(name, value) {
      safeFile(name, true, candidate)
      let before
      try { before = await readText(name, candidate) } catch (error) { if (error.code !== 'ENOENT') throw error }
      if (before !== undefined && !inspected.has(name)) throw new Error('수정 전에 read_file로 ' + name + ' 파일을 먼저 읽어주세요.')
      if (changed.size >= 20 && !changed.has(name)) throw new Error('한 번에 최대 20개 파일을 수정할 수 있습니다.')
      guardWrite(name, before, value)
      if (protectedFiles.has(name) && protectedFiles.get(name) !== value) throw new Error('첫 화면 레터링의 폰트·애니메이션 파일은 유지해야 합니다.')
      if (!original.has(name)) {
        try { original.set(name, await fs.readFile(safeFile(name, true, workspace))) } catch (error) { if (error.code !== 'ENOENT') throw error; original.set(name, null) }
      }
      await writeText(name, value, candidate)
      changed.add(name); validated = false
      log('별도 공간에서 수정: ' + name + '\n')
      return 'Updated candidate: ' + name
    },
    async replace(name, oldText, newText) {
      if (!inspected.has(name)) throw new Error('부분 수정 전 read_file로 파일을 먼저 읽어주세요.')
      if (typeof oldText !== 'string' || !oldText || typeof newText !== 'string') throw new Error('교체할 원문과 새 문자열을 입력해주세요.')
      const text = await readText(name, candidate)
      if (text.split(oldText).length !== 2) throw new Error('교체할 원문이 정확히 한 곳에 있어야 합니다. 파일을 다시 읽어주세요.')
      return transaction.write(name, text.replace(oldText, () => newText))
    },
    async check() {
      options.signal?.throwIfAborted()
      if (validated) return { ok: true }
      try {
        for (const name of changed) guardWrite(name, original.get(name)?.toString('utf8'), await readText(name, candidate))
        const model = defaultsShape(await readText('src/draftModel.ts', candidate))
        if (model?.version !== 1) throw new Error('src/draftModel.ts: defaults 객체에 필수 항목 version: 1을 유지해야 합니다.')
        if (options.preserveIntro !== false && canonical(model.intro) !== canonical(beforeModel?.intro)) throw new Error('첫 화면 레터링의 문구·색상·크기·위치·회전 설정은 변경하면 안 됩니다. 원래 intro 설정을 복원하세요.')
        if (options.preserveCopy && canonical(await readCopy(candidate)) !== canonical(beforeCopy)) throw new Error('기존 콘텐츠 유지 요청입니다. 이름·계좌·일시·본문 문구를 원래대로 보존하세요.')
        log('수정본 코드와 미리보기를 검사합니다.\n')
        await (options.build || buildProject)(output, previewPath, log, candidate, { signal: options.signal })
        options.signal?.throwIfAborted()
        validated = true
        audit.checks.push({ ok: true, at: new Date().toISOString() }); await saveAudit()
        return { ok: true }
      } catch (error) {
        validated = false
        if (options.signal?.aborted) throw error
        const diagnostics = String(error.message).slice(-9000)
        audit.checks.push({ ok: false, at: new Date().toISOString(), diagnostics }); await saveAudit()
        log('검사에서 보완할 항목을 발견했습니다. AI가 자동으로 수정합니다.\n' + diagnostics + '\n')
        return { ok: false, diagnostics }
      }
    },
    async promote(message) {
      if (!validated) throw new Error('검사를 통과하지 않은 수정본은 적용할 수 없습니다.')
      options.signal?.throwIfAborted()
      if (await snapshot(workspace) !== fingerprint) throw new Error('작업 중 다른 곳에서 파일이 변경되어 덮어쓰지 않았습니다. 최신 내용에서 다시 요청해주세요.')
      const applied = []
      const indexFile = path.join(workspace, '.git', 'index')
      const indexBefore = await fs.readFile(indexFile).catch(error => { if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error; return null })
      try {
        for (const name of changed) {
          options.signal?.throwIfAborted()
          applied.push(name)
          await writeText(name, await readText(name, candidate), workspace)
        }
        options.signal?.throwIfAborted()
        if (changed.size) await (options.commit || checkpoint)(message)
      } catch (error) {
        for (const name of applied.reverse()) {
          const file = safeFile(name, true, workspace), bytes = original.get(name)
          if (bytes === null) await fs.rm(file, { force: true })
          else await fs.writeFile(file, bytes)
        }
        if (indexBefore) await fs.writeFile(indexFile, indexBefore)
        throw error
      }
      promoted = true
      audit.status = 'applied'; audit.files = [...changed]; audit.finishedAt = new Date().toISOString()
      await saveAudit().catch(() => {})
      log('검사를 통과한 수정본만 작업실에 반영했습니다.\n')
      return { previewDir: output, previewPath, files: [...changed], transactionId: id }
    },
    async dispose() {
      if (!promoted) { audit.status = 'not-applied'; audit.finishedAt = new Date().toISOString(); await saveAudit().catch(() => {}) }
      await removePrivateDirectory(candidate).catch(() => log('임시 작업 공간은 서버에서 별도로 정리합니다.\n'))
      if (!promoted) {
        await removePrivateDirectory(output).catch(() => {})
        await removePrivateDirectory(output + '.building').catch(() => {})
      }
    }
  }
  return transaction
}
