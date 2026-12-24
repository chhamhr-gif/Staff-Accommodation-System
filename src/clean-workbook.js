import { zipSync, strToU8 } from 'fflate'
import { cleanColumns } from '../server/operations.mjs'
const esc = (v) =>
  String(v ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
export function cleanWorkbook(rows) {
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const relationships = (items) =>
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(([kind, target], i) => `<Relationship Id="rId${i + 1}" Type="${rel}/${kind}" Target="${target}"/>`).join('')}</Relationships>`
  const body = [cleanColumns, ...rows]
    .map(
      (row, i) =>
        `<row r="${i + 1}" ht="${i ? 52 : 42}" customHeight="1">${row
          .map((x, j) => {
            const at = `r="${String.fromCharCode(65 + j)}${i + 1}" s="${i === 0 ? 1 : i % 2 ? 0 : 2}"`
            return typeof x === 'number'
              ? `<c ${at}><v>${x}</v></c>`
              : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${esc(x)}</t></is></c>`
          })
          .join('')}</row>`,
    )
    .join('')
  const parts = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${mime}styles+xml"/></Types>`,
    '_rels/.rels': relationships([['officeDocument', 'xl/workbook.xml']]),
    'xl/workbook.xml': `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Cleaning Activities" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': relationships([
      ['worksheet', 'worksheets/sheet1.xml'],
      ['styles', 'styles.xml'],
    ]),
    'xl/styles.xml': `<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Khmer OS Battambang"/><color rgb="FF083F36"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF007860"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE5F7F1"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3">${[0, 2, 3].map((i) => `<xf numFmtId="0" fontId="${i === 2 ? 1 : 0}" fillId="${i}" borderId="0" xfId="0" applyAlignment="1" applyFill="1" applyFont="1"><alignment vertical="center" wrapText="1"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="2" ySplit="1" topLeftCell="C2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols>${[29, 12, 32, 32, 16, 38, 17, 16, 38, 17, 14, 16, 15, 36, 12, 48, 18, 18, 24].map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData><autoFilter ref="A1:S${rows.length + 1}"/></worksheet>`,
  }
  return zipSync(
    Object.fromEntries(
      Object.entries(parts).map(([k, v]) => [
        k,
        strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + v),
      ]),
    ),
  )
}
