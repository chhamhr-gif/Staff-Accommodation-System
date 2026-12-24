import { unzipSync } from 'fflate'
import Papa from 'papaparse'
import { sheets, sheetNames, maxSize, maxRows } from '../server/import-format.mjs'

const fail = (message, sheet = '', row = '') => {
  throw Object.assign(new Error(message), { sheet, row })
}
const decoder = new TextDecoder('utf-8', { fatal: true })
const clean = (s) => String(s ?? '').trim()
const normalize = (s) => clean(s).split('\n').pop().replace(/\*/g, '').trim().toLowerCase()
const children = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag))
const first = (node, tag) => node.getElementsByTagNameNS('*', tag)[0]
const richText = (node) =>
  children(node, 't')
    .map((t) => t.textContent)
    .join('')
const doc = (bytes) => {
  if (!bytes) fail('FILE')
  const text = decoder.decode(bytes)
  if (/<!doctype|<!entity/i.test(text)) fail('FILE')
  const xml = new DOMParser().parseFromString(text, 'application/xml')
  if (first(xml, 'parsererror')) fail('FILE')
  return xml
}
function mapping(sheet, headers) {
  const { cols } = sheets[sheet]
  const order = Array(cols.length).fill(-1)
  for (const [i, h] of headers.entries()) {
    if (!clean(h)) continue
    const name = normalize(h)
    const p = cols.findIndex(([en, km]) => en.toLowerCase() === name || km === name)
    if (p === -1 || order[p] !== -1) return
    order[p] = i
  }
  if (cols.some((c, i) => c[2] && order[i] < 0)) return
  return order
}
function dateNumber(s, epoch) {
  const n = Math.floor(Number(s))
  if (n < 1 || n > 110000 || !Number.isFinite(n) || (!epoch && n === 60)) return s
  const start = epoch ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, n < 60 ? 31 : 30)
  return new Date(start + n * 86400000).toISOString().slice(0, 10)
}
function readTable(table, rows, sheet, epoch = false) {
  if (!table.length) return
  const template = sheet && table[0].cells[0]?.includes('STAFF ACCOMMODATION SYSTEM')
  const heading = template ? table.find((t) => t.row === 5) : table[0]
  if (!heading) fail('HEADERS', sheet)
  if (!sheet) sheet = sheetNames.find((name) => mapping(name, heading.cells))
  if (!sheet) fail('HEADERS')
  const order = mapping(sheet, heading.cells)
  if (!order) fail('HEADERS', sheet, heading.row)
  const records = []
  for (const { row, cells, numeric } of table) {
    if (row <= heading.row) continue
    if (cells.some((v, i) => clean(v) && !order.includes(i))) fail('EXTRA', sheet, row)
    const values = order.map((col, i) => {
      const s = clean(cells[col])
      return s && sheets[sheet].cols[i][4] === 'date' && numeric?.has(col) ? dateNumber(s, epoch) : s
    })
    if (values.some(Boolean)) records.push({ row, values })
  }
  if (records.length) rows[sheet] = records
}
function readCsv(bytes, rows) {
  const table = []
  let row = 0
  const text = decoder.decode(bytes)
  if (text.includes('\0')) fail('UTF8')
  Papa.parse(text, {
    delimiter: '',
    delimitersToGuess: [',', ';', '\t'],
    skipEmptyLines: false,
    worker: false,
    step: ({ data, errors }, parser) => {
      row++
      if (errors.length || data.length > 64) {
        parser.abort()
        fail('CSV', '', row)
      }
      if (data.some((s) => clean(s))) table.push({ row, cells: data })
      if (table.length > maxRows + 1) {
        parser.abort()
        fail('TOO_LARGE')
      }
    },
  })
  readTable(table, rows)
}
function readExcel(bytes, rows) {
  let total = 0,
    parts = 0
  const zip = unzipSync(bytes, {
    filter(f) {
      if (/vbaProject\.bin$/i.test(f.name)) fail('FILE')
      if (
        !/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(
          f.name,
        )
      )
        return false
      total += f.originalSize
      if (++parts > 32 || total > 24000000 || f.originalSize > 12000000) fail('TOO_LARGE')
      return true
    },
  })
  const book = doc(zip['xl/workbook.xml'])
  const epoch = ['1', 'true'].includes(first(book, 'workbookPr')?.getAttribute('date1904'))
  const rel = doc(zip['xl/_rels/workbook.xml.rels'])
  const targets = new Map(
    children(rel, 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target')]),
  )
  const shared = zip['xl/sharedStrings.xml']
    ? children(doc(zip['xl/sharedStrings.xml']), 'si').map(richText)
    : []
  const seen = new Set()
  for (const s of children(book, 'sheet')) {
    const raw = s.getAttribute('name') || ''
    if (raw.toLowerCase() === 'guide') continue
    const sheet = sheetNames.find((x) => x.toLowerCase() === raw.toLowerCase())
    if (!sheet || seen.has(sheet)) fail('SHEET', raw)
    seen.add(sheet)
    const id = s.getAttribute('r:id') || Array.from(s.attributes).find((a) => a.localName === 'id')?.value
    const target = targets.get(id) || ''
    const path = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '')
    if (!/^xl\/worksheets\/[^/]+\.xml$/.test(path)) fail('FILE')
    const xml = doc(zip[path])
    const table = []
    let last = 0
    for (const r of children(xml, 'row')) {
      const row = Number(r.getAttribute('r') || last + 1)
      if (!Number.isInteger(row) || row <= last || row > 1048576) fail('FILE', sheet)
      last = row
      const cells = [],
        numeric = new Set()
      for (const c of children(r, 'c')) {
        const t = c.getAttribute('t') || 'n'
        if (first(c, 'f')) fail('FORMULA', sheet, row)
        if (t === 'e') fail('CELL', sheet, row)
        let value = first(c, 'v')?.textContent ?? ''
        if (t === 'inlineStr') value = richText(c)
        else if (t === 's') {
          if (!/^\d+$/.test(value) || shared[+value] === undefined) fail('CELL', sheet, row)
          value = shared[+value]
        }
        if (!clean(value)) continue
        const letters = c.getAttribute('r')?.match(/^[A-Z]+/)?.[0]
        if (!letters) fail('CELL', sheet, row)
        const col = [...letters].reduce((a, char) => 26 * a + char.charCodeAt(0) - 64, 0) - 1
        if (col < 0 || col > 63 || cells[col] != null) fail('EXTRA', sheet, row)
        if (t === 'n') numeric.add(col)
        if (t === 'd' && /^\d{4}-\d\d-\d\dT/.test(value)) value = value.slice(0, 10)
        cells[col] = value
      }
      if (cells.length) table.push({ row, cells, numeric })
      if (table.length > maxRows + 5) fail('TOO_LARGE')
    }
    readTable(table, rows, sheet, epoch)
  }
  if (!seen.size) fail('SHEET')
}
export async function readUpload(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  if (!['xlsx', 'csv'].includes(ext)) fail('EXT')
  if (file.size > maxSize) fail('TOO_LARGE')
  if (!file.size) fail('EMPTY')
  const rows = {}
  const bytes = new Uint8Array(await file.arrayBuffer())
  try {
    if (ext === 'xlsx') readExcel(bytes, rows)
    else readCsv(bytes, rows)
  } catch (e) {
    if ('sheet' in e) throw e
    fail(ext === 'csv' ? 'UTF8' : 'FILE')
  }
  const count = Object.values(rows).reduce((a, b) => a + b.length, 0)
  if (count > maxRows) fail('TOO_LARGE')
  if (!count) fail('EMPTY')
  return rows
}
export function csvTemplate(name) {
  const csv = '\ufeff' + Papa.unparse([sheets[name].cols.map((c) => c[0])]) + '\r\n'
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name + '_Template.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
