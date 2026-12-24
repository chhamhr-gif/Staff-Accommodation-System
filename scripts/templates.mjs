import { readFileSync, writeFileSync } from 'node:fs'
import { makeDB } from './db.mjs'
import { createWorkbook } from '../src/import-workbook.js'
import { blankFile, sampleFile } from '../server/import-format.mjs'
const villages = makeDB().sql.prepare('SELECT * FROM villages ORDER BY id').all()
for (const filename of [blankFile, sampleFile]) {
  const path = 'public/' + filename
  const bytes = createWorkbook(readFileSync(path), villages, true, filename === sampleFile)
  writeFileSync(path, bytes)
}
