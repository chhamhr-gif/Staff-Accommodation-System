import { positions, canLiveAlone } from '../server/housing.mjs'
// The packaged Excel workbooks provide the theme, styles and part relationships.
// Refresh their contents at download so admin changes to the village list appear immediately.
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate'
import { sheets, sheetNames, maxRows, blankFile, sampleFile } from '../server/import-format.mjs'

const xml = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const col = (i) => String.fromCharCode(65 + i)
const row = (n, values, styles, ht) =>
  `<row r="${n}" ht="${ht}" customHeight="1">${values
    .map((v, i) => {
      const attrs = `r="${col(i)}${n}" s="${styles[i] ?? styles[0]}"`
      if (v === '' || v == null) return `<c ${attrs}/>`
      if (typeof v === 'number') return `<c ${attrs}><v>${v}</v></c>`
      return `<c ${attrs} t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`
    })
    .join('')}</row>`
function sheet(widths, rows, merged, validation = []) {
  const end = col(widths.length - 1)
  return strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
 <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
 <sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A6" sqref="A6"/></sheetView></sheetViews>
 <sheetFormatPr defaultRowHeight="22"/>
 <cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
 <sheetData>${rows.join('')}</sheetData>
 <mergeCells count="${merged.length}">${merged.map((n) => `<mergeCell ref="A${n}:${end}${n}"/>`).join('')}</mergeCells>
 ${validation.length ? `<dataValidations count="${validation.length}">${validation.join('')}</dataValidations>` : ''}
 <pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>
 <pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>
 </worksheet>`)
}
function guide(sample, villages, example) {
  const lines = []
  const bar = (n, text, style, height) =>
    lines.push(row(n, ['   ' + text, '', '', ''], [style], height))
  bar(1, 'KIRIROM PARADISE RESORT', 4, 24)
  bar(2, 'Staff Accommodation System', 7, 35)
  bar(3, sample ? 'ទិន្នន័យសាកល្បង   |   Sample workbook' : 'គំរូនាំចូលទិន្នន័យ   |   Import template', 11, 32)
  bar(
    4,
    'បំពេញចាប់ពីជួរទី ៦ និងទុកសន្លឹកដែលមិនប្រើឱ្យនៅទទេ។\n   Start in row 6. Fill in columns marked * and leave unused sheets blank.',
    15,
    47,
  )
  lines.push(
    row(
      5,
      ['#', 'សន្លឹក\nSheet', 'របៀបបំពេញ\nHow to fill it in', 'ឧទាហរណ៍\nExample'],
      [30, 19, 19, 19],
      46,
    ),
  )
  const tips = [
    [
      'ជ្រើសរើសភូមិ និងបញ្ចូលលេខបន្ទប់មិនស្ទួន។\nSelect a village and enter a unique room number.',
      example + '  /  A-05',
    ],
    [
      'ជ្រើសប្រភេទអ្នកស្នាក់នៅ និងមុខតំណែង។\nSelect a resident type and position. Omit passwords.',
      'TEST-001  /  Management  /  Section or Department Head',
    ],
    ['ភ្ជាប់អត្តលេខបុគ្គលិកនឹងលេខបន្ទប់។\nLink Employee ID with Room number.', 'ST-0001  /  TEST-001  /  A-05'],
    ['ប្រើលេខស្នាក់នៅ និងលេខសោ។\nUse the Stay ID and the key number.', 'KI-0001  /  ST-0001  /  A-05-K1'],
    [
      'ប្រើលេខបន្ទប់ ឈ្មោះសម្ភារៈ និងចំនួន។\nUse the room number, item and quantity.',
      'A-05  /  កង្ហារជាប់ជញ្ជាំង  /  1',
    ],
  ]
  for (const [i, name] of sheetNames.entries())
    lines.push(
      row(i + 6, ['0' + (i + 1), name, ...tips[i]], i % 2 ? [32, 29, 28, 28] : [31, 24, 23, 23], 48),
    )
  bar(11, 'ការស្នាក់នៅ   |   Occupancy', 35, 30)
  bar(
    12,
    'អ្នកស្នាក់នៅគ្រប់ប្រភេទអាចស្នាក់នៅចម្រុះគ្នាតាមភូមិនីមួយៗ។\n   All resident types can live in any village. Use Shared unless HR reserves the room for one eligible person.',
    39,
    49,
  )
  bar(
    13,
    'ប្រធានផ្នែក ប្រធាននាយកដ្ឋាន និងអ្នកគ្រប់គ្រងទូទៅរីស៊តអាចស្នាក់នៅម្នាក់ឯងក្នុងបន្ទប់ទំនេរ។\n   Private is optional for a Section Head, Department Head or Resort General Manager. Extra family must be 0.',
    42,
    49,
  )
  bar(
    14,
    'ទុកថ្ងៃចេញទទេសម្រាប់ការស្នាក់នៅបច្ចុប្បន្ន។ ប្រើតម្លៃធម្មតា និងកាលបរិច្ឆេទតាមលំនាំ 2026-12-01។\n   Leave Check-out blank for a current stay. Use YYYY-MM-DD dates and plain values without formulas.',
    39,
    49,
  )
  bar(
    15,
    'សូមពិនិត្យទិន្នន័យមុនបញ្ជាក់។ នាំចូលបានតែទិន្នន័យថ្មី។\n   Review new records before confirming. Limit each upload to 2,000 rows and 5 MB.',
    42,
    48,
  )
  bar(16, 'បញ្ជីភូមិ   |   Villages', 35, 31)
  lines.push(
    row(17, ['#', 'លេខកូដ / ID', 'ឈ្មោះភូមិជាភាសាខ្មែរ', 'Village name in English'], [30, 19, 19, 19], 35),
  )
  villages.forEach((v, i) =>
    lines.push(row(i + 18, [i + 1, v.id, v.km, v.en], i % 2 ? [32, 29, 28, 28] : [31, 24, 23, 23], 34)),
  )
  const heading = 18 + villages.length
  bar(heading, 'បញ្ជីមុខតំណែង   |   Positions', 35, 31)
  lines.push(
    row(
      heading + 1,
      ['#', 'ស្នាក់នៅម្នាក់ឯង\nPrivate allowed', 'មុខតំណែងជាភាសាខ្មែរ', 'Position in English'],
      [30, 19, 19, 19],
      42,
    ),
  )
  Object.entries(positions).forEach(([key, [kh, en]], i) => {
    lines.push(
      row(
        heading + 2 + i,
        [i + 1, canLiveAlone(key) ? 'បាទ / Yes' : 'ទេ / No', kh, en],
        i % 2 ? [32, 29, 28, 28] : [31, 24, 23, 23],
        43,
      ),
    )
  })
  return sheet([9, 22, 60, 53], lines, [1, 2, 3, 4, 11, 12, 13, 14, 15, 16, heading])
}

function dataSheet(name, index, sample, example, hasList, km) {
  const { title, hint, cols, example: values } = sheets[name]
  const line = (n, s, style, height) =>
    row(
      n,
      cols.map((_, i) => (i ? '' : '   ' + s)),
      [style],
      height,
    )
  const content = [
    line(1, 'STAFF ACCOMMODATION SYSTEM     /     0' + (index + 1) + '     /     ' + name, 45, 26),
    line(2, title + '   |   ' + name + (sample ? '   (Sample)' : ''), 48, 35),
    line(3, hint.join('\n   '), 42, 53),
    line(4, 'ចាប់ពីជួរទី ៦    /    Start in row 6          *    ត្រូវតែបំពេញ    /    Required', 15, 28),
    row(
      5,
      cols.map(([en, kh, required]) => kh + (required ? ' *' : '') + '\n' + en),
      [30],
      46,
    ),
  ]
  const validators = []
  const styles = cols.map((field, i) => {
    const rule = field[4]
    const range = col(i) + '6:' + col(i) + (5 + maxRows)
    let type = 'list',
      formula
    if (rule === 'village' && hasList) formula = 'VillageList'
    if (Array.isArray(rule) && typeof rule[0] === 'number') {
      type = 'whole'
      formula = 'range'
    } else if (Array.isArray(rule)) formula = '"' + rule.join(',') + '"'
    else if (rule === positions) formula = 'PositionList'
    else if (rule && typeof rule === 'object')
      formula =
        '"' +
        Object.values(rule)
          .map((x) => x[1])
          .join(',') +
        '"'
    if (formula)
      validators.push(
        `<dataValidation type="${type}" allowBlank="1" showErrorMessage="1" sqref="${range}">${type === 'whole' ? '<formula1>' + rule[0] + '</formula1><formula2>' + rule[1] + '</formula2>' : '<formula1>' + xml(formula) + '</formula1>'}</dataValidation>`,
      )
    return rule === 'date' ? [62, 63, 64] : type === 'whole' ? [59, 60, 61] : [56, 57, 58]
  })
  const sampleValues = values.map((value, i) => {
    if (cols[i][4] === positions) return positions.department_head[km ? 0 : 1]
    if (cols[i][4] === 'date' && value) return Date.parse(value) / 86400000 + 25569
    return cols[i][4] === 'village' ? example : value
  })
  const blanks = cols.map(() => '')
  for (let n = 6; n <= maxRows + 5; n++) {
    const style = styles.map((s) => s[n < 36 ? n % 2 : 2])
    content.push(row(n, sample && n === 6 ? sampleValues : blanks, style, 26))
  }
  return sheet(
    cols.map((c) => c[3]),
    content,
    [1, 2, 3, 4],
    validators,
  )
}
export function createWorkbook(bytes, registry, km, sample) {
  const villages = registry.filter((v) => v.active)
  const preferred = villages.find((v) => v.id === 'V03') || villages[0]
  const example = preferred?.[km ? 'km' : 'en'] || ''
  const parts = unzipSync(bytes)
  const key = 'xl/workbook.xml'
  const wb = strFromU8(parts[key]).replace(/<x:definedNames>[\s\S]*?<\/x:definedNames>/, '')
  const label = km ? 'C' : 'D'
  const range = (key, first, count) =>
    `<x:definedName name="${key}">Guide!$${label}$${first}:$${label}$${first + count - 1}</x:definedName>`
  const names =
    '<x:definedNames>' +
    (villages.length ? range('VillageList', 18, villages.length) : '') +
    range('PositionList', 20 + villages.length, Object.keys(positions).length) +
    '</x:definedNames>'
  parts[key] = strToU8(wb.replace('</x:workbook>', names + '</x:workbook>'))
  parts['xl/worksheets/sheet1.xml'] = guide(sample, villages, example)
  sheetNames.forEach((name, i) => {
    parts['xl/worksheets/sheet' + (i + 2) + '.xml'] = dataSheet(
      name,
      i,
      sample,
      example,
      !!villages.length,
      km,
    )
  })
  return zipSync(parts, { level: 3 })
}
export async function importFile(registry, km, sample, resolve = (path) => path) {
  const filename = sample ? sampleFile : blankFile
  const res = await fetch(resolve('/api/workbook/' + filename), { cache: 'no-store' })
  if (!res.ok) throw Error(res.status === 401 ? 'AUTH' : 'FILE')
  const file = createWorkbook(new Uint8Array(await res.arrayBuffer()), registry, km, sample)
  return new File([file], filename, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}
