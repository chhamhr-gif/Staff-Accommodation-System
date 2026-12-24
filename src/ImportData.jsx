import { asset } from './request-art.js'
import { BulkPhotos } from './Profiles.jsx'
import { importFile } from './import-workbook.js'
import { useRef, useState, useMemo } from 'react'
import {
  FileSpreadsheet,
  Download,
  FileUp,
  UploadCloud,
  ArrowRight,
  CircleCheck,
  CircleAlert,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  X,
  Play,
  ShieldCheck,
  FileText,
  Check,
  Table2,
} from 'lucide-react'
import { sheets, sheetNames, blankFile, sampleFile, permitted } from '../server/import-format.mjs'
import { readUpload, csvTemplate } from './import-reader.js'

const messages = {
  EXT: ['ជ្រើសរើសឯកសារ .xlsx ឬ .csv។', 'Choose an .xlsx or .csv file.'],
  MANY: ['ជ្រើសរើសឯកសារម្តងមួយ។', 'Choose one file at a time.'],
  FILE: [
    'មិនអាចអានឯកសារនេះបានទេ។ សូមរក្សាទុកជា .xlsx ដោយមិនដាក់ពាក្យសម្ងាត់។',
    'Unable to read this workbook. Save it as an unprotected .xlsx file.',
  ],
  PHONE: ['បញ្ចូលលេខពី ៧ ដល់ ១៥ ខ្ទង់។ អាចប្រើ +855 បាន។', 'Use 7–15 digits, optionally starting with +.'],
  CSV: ['សូមពិនិត្យសញ្ញាសម្រង់ និងសញ្ញាក្បៀសក្នុង CSV។', 'Check the quotes and separators in your CSV file.'],
  UTF8: ['សូមរក្សាទុកឯកសារជា CSV UTF-8។', 'Save your file as CSV UTF-8.'],
  TOO_LARGE: [
    'សូមបំបែកឯកសារជាផ្នែកតូចៗ។ អតិបរមា ២,០០០ ជួរ និង ៥ MB ក្នុងមួយឯកសារ។',
    'Split this file into smaller parts. Limit each upload to 2,000 records and 5 MB.',
  ],
  EMPTY: [
    'មិនទាន់មានទិន្នន័យទេ។ សូមបំពេញគំរូ Excel ចាប់ពីជួរទី ៦។',
    'No data yet. Fill in the Excel template starting in row 6.',
  ],
  SHEET: [
    'ឈ្មោះសន្លឹកមិនស្គាល់ ឬស្ទួន។ សូមរក្សាឈ្មោះដូចក្នុងគំរូ។',
    'Unknown or repeated sheet. Keep the original sheet names from the template.',
  ],
  HEADERS: [
    'ក្បាលតារាងមិនត្រូវគ្នា។ សូមប្រើចំណងជើងជួរឈរតាមគំរូ។',
    'Column headings do not match. Use the headings from the template.',
  ],
  FORMULA: ['សូមប្ដូររូបមន្តទៅជាតម្លៃមុននាំចូល។', 'Paste formulas as values before importing.'],
  CELL: ['សូមកែតម្លៃខុសក្នុង Excel។', 'Correct the Excel cell error.'],
  EXTRA: ['សូមលុបទិន្នន័យក្រៅជួរឈរនៃគំរូ។', 'Remove data outside the template columns.'],
  DENIED: ['គណនីនេះមិនមានសិទ្ធិនាំចូលសន្លឹកនេះទេ។', 'This account cannot import this sheet.'],
  REQUIRED: ['ត្រូវតែបំពេញ', 'Required'],
  LENGTH: ['ចំនួនតួអក្សរអតិបរមា', 'Maximum characters'],
  PLAIN: ['ប្រើតម្លៃធម្មតា ដោយគ្មានរូបមន្ត ឬបន្ទាត់ថ្មី', 'Use plain values without formulas or line breaks'],
  DATE: ['បញ្ចូលកាលបរិច្ឆេទតាមលំនាំ YYYY-MM-DD', 'Use a valid YYYY-MM-DD date'],
  ORDER: ['ថ្ងៃបញ្ចប់ត្រូវនៅក្រោយ ឬស្មើថ្ងៃចាប់ផ្ដើម', 'End date must be on or after the start date'],
  CHOICE: ['សូមជ្រើស', 'Choose'],
  RANGE: ['ត្រូវជាចំនួនគត់', 'Enter a whole number'],
  USERNAME: [
    'ប្រើអក្សរឡាតាំង ឬលេខផ្ដើម និង ៣–៦៤ តួអក្សរ',
    'Use 3–64 characters starting with a letter or digit (A–Z, 0–9, . _ @ -)',
  ],
  DUPLICATE: ['ស្ទួនក្នុងឯកសារ ឬមានក្នុងប្រព័ន្ធរួចហើយ', 'Duplicate in the file or already in the system'],
  ROOM_EXISTS: [
    'លេខបន្ទប់នេះមានរួចហើយ។ សូមប្រើលេខមិនស្ទួនគ្រប់ភូមិ។',
    'Room number already in use. All villages share one numbering system.',
  ],
  VILLAGE: ['ជ្រើសឈ្មោះភូមិពីបញ្ជីក្នុងគំរូ។', 'Choose an active village from the template.'],
  PRIVATE_ROLE: [
    'សូមពិនិត្យមុខតំណែង និងកំណត់ចំនួនសមាជិកបន្ថែមជា ០ សម្រាប់ការស្នាក់នៅម្នាក់ឯង។',
    'Private use requires an eligible position and zero additional family members.',
  ],
  PRIVATE_BUSY: [
    'បន្ទប់ត្រូវបានប្រើ ឬរក្សាទុកសម្រាប់អ្នកស្នាក់នៅម្នាក់ឯង។',
    'This stay conflicts with another occupant or a private stay.',
  ],
  EMPLOYEE: ['រកមិនឃើញគណនីបុគ្គលិកដែលអាចប្រើបាន', 'Check the Employee ID and account status'],
  ROOM: ['រកមិនឃើញលេខបន្ទប់', 'Room number not found'],
  CAPACITY: ['បន្ទប់បិទ ឬមិនមានកន្លែងគ្រប់គ្រាន់', 'Room is offline or has too few spaces'],
  OVERLAP: ['ជាន់ពេលស្នាក់នៅរបស់បុគ្គលិកនេះ', 'Overlaps another stay for this employee'],
  NO_EXIT: ['លុបមូលហេតុចេញ ឬបំពេញថ្ងៃចេញ', 'Remove the reason or enter a check-out date'],
  STAY: ['ពិនិត្យលេខស្នាក់នៅ និងថ្ងៃចេញ', 'Check the Stay ID and check-out date'],
  KEY_EXISTS: ['សោនេះបានប្រគល់រួចហើយ', 'This key is already issued'],
  KEY_PERIOD: ['ថ្ងៃប្រគល់សោត្រូវនៅក្នុងរយៈពេលស្នាក់នៅ', 'Issue date must fall within the stay'],
  KEY_END: [
    'បំពេញថ្ងៃបញ្ចប់សម្រាប់តែសោដែលបានសង ឬបាត់',
    'Enter an end date only for returned or lost keys',
  ],
  ITEM_EXISTS: ['សម្ភារៈនេះមានក្នុងបន្ទប់រួចហើយ', 'Item already recorded in this room'],
  STALE: ['ទិន្នន័យបានផ្លាស់ប្តូរ។ សូមជ្រើសឯកសារម្តងទៀត។', 'Data has changed. Select your file again.'],
  ERROR: [
    'មិនអាចបញ្ចប់បានទេ។ សូមពិនិត្យការតភ្ជាប់ រួចផ្ទុកទិន្នន័យឡើងវិញ។',
    'Unable to complete this step. Check your connection and refresh the data.',
  ],
}

const destinations = {
  Rooms: 'rooms',
  Employees: 'users',
  Stays: 'residents',
  Keys: 'keys',
  Inventory: 'inventory',
}
const perPage = 25
export default function ImportData({ ctx, km, api }) {
  const t = (kh, en) => (km ? kh : en)
  const title = (name) => (km ? sheets[name].title : name)
  const col = (name, index) => sheets[name].cols[index][km ? 1 : 0]
  const message = (code) => (messages[code] || messages.ERROR)[km ? 0 : 1]
  const allowed = sheetNames.filter((name) => permitted(ctx.me.role, name))
  const [csv, setCsv] = useState('Rooms')
  const [drag, setDrag] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState()
  const [review, setReview] = useState()
  const [saved, setSaved] = useState()
  const [tab, setTab] = useState('')
  const [page, setPage] = useState(0)
  const [onlyIssues, setOnlyIssues] = useState(false)
  const chooser = useRef()
  const pending = !!progress || ctx.busy
  const top = () => window.scrollTo({ top: 0 })
  function reset() {
    setReview(null)
    setSaved(null)
    setError(null)
    setOnlyIssues(false)
    setPage(0)
    setTab('')
    top()
  }
  function inspect(name, rows, result) {
    if (result.saved) {
      setSaved(result)
      setReview(null)
    } else {
      setReview({ name, rows, ...result })
      setTab(result.errors[0]?.sheet || Object.keys(result.counts)[0])
    }
    setOnlyIssues(false)
    setPage(0)
    top()
  }
  async function handleError(e) {
    if (e.message === 'AUTH') await ctx.refresh()
    else setError(e)
  }
  async function download(e, sample) {
    e.preventDefault()
    try {
      setError(null)
      const f = await importFile(ctx.d.villages, km, sample, asset)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(f)
      a.download = f.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    } catch (e) {
      await handleError(e)
    }
  }
  async function select(file, sample = false) {
    if (pending || (!sample && !file)) return
    setError(null)
    setProgress('check')
    try {
      if (sample) {
        file = await importFile(ctx.d.villages, km, true, asset)
      }
      const rows = await readUpload(file)
      const denied = Object.keys(rows).find((n) => !allowed.includes(n))
      if (denied) throw Object.assign(new Error('DENIED'), { sheet: denied })
      const result = await api('importCheck', { rows })
      inspect(file.name, rows, result)
    } catch (e) {
      await handleError(e)
    } finally {
      setProgress('')
    }
  }
  function drop(e) {
    e.preventDefault()
    setDrag(false)
    if (pending) return
    if (e.dataTransfer.files.length !== 1) return setError(Error('MANY'))
    select(e.dataTransfer.files[0])
  }
  async function confirm() {
    if (pending || review.errors.length) return
    setProgress('save')
    setError(null)
    await ctx.run(async () => {
      try {
        const result = await api('importData', { rows: review.rows })
        inspect(review.name, review.rows, result)
      } catch (e) {
        if (e.message === 'AUTH') throw e
        setError(e)
      } finally {
        setProgress('')
      }
    }, 'refresh')
  }
  const byRow = useMemo(() => {
    const grouped = new Map()
    for (const issue of review?.errors || []) {
      const k = issue.sheet + '/' + issue.row
      if (!grouped.has(k)) grouped.set(k, [])
      grouped.get(k).push(issue)
    }
    return grouped
  }, [review])
  const alert = error && (
    <div role="alert" className="import-alert">
      <CircleAlert />
      <div>
        {(error.sheet || error.row) && (
          <b>
            {[error.sheet, error.row && t('ជួរទី ', 'Row ') + error.row]
              .filter(Boolean)
              .join(' · ')}{' '}
          </b>
        )}
        {message(error.message)}
      </div>
    </div>
  )
  if (saved)
    return (
      <section className="imported import-card" role="status">
        <span className="import-round">
          <CircleCheck />
        </span>
        <h2>
          {t(
            `បាននាំចូលទិន្នន័យ ${saved.count} ជួរ`,
            `Imported ${saved.count} ${saved.count === 1 ? 'record' : 'records'}`,
          )}
        </h2>
        <p>{t('ចុចលើក្រុមទិន្នន័យដើម្បីមើលលទ្ធផល។', 'Select a category to see the new records.')}</p>
        <div className="import-links">
          {Object.entries(saved.counts).map(([k, n]) => (
            <button key={k} onClick={() => ctx.go(destinations[k])}>
              {title(k)} <b>{n}</b>
              <ChevronRight />
            </button>
          ))}
        </div>
        {!!saved.counts.Employees && <BulkPhotos c={ctx} />}
        {saved.counts.Employees && (
          <div className="import-info">
            <ShieldCheck />
            <span>
              {t(
                'ដើម្បីឱ្យបុគ្គលិកថ្មីអាចចូលប្រើ សូមចូលទៅ គណនីបុគ្គលិក ហើយកំណត់ពាក្យសម្ងាត់សម្រាប់ម្នាក់ៗ។',
                'To enable sign-in for new staff, open Staff accounts and reset each employee’s password.',
              )}
            </span>
          </div>
        )}
        <button className="primary" onClick={reset}>
          <FileUp />
          {t('នាំចូលឯកសារថ្មី', 'Import another file')}
        </button>
      </section>
    )
  if (review) {
    const bad = byRow.size
    const data = review.rows[tab].filter((r) => !onlyIssues || byRow.has(tab + '/' + r.row))
    const display = data.slice(page * perPage, (page + 1) * perPage)
    const tabErrors = new Set(review.errors.filter((e) => e.sheet === tab).map((e) => e.row)).size
    return (
      <section className="import-card review-data">
        <div className="review-name">
          <span className="import-round">
            <Table2 />
          </span>
          <div>
            <h2>{t('ពិនិត្យទិន្នន័យ', 'Review data')}</h2>
            <small>{review.name}</small>
          </div>
          <button
            className="icon"
            title={t('ដកឯកសារចេញ', 'Remove file')}
            aria-label={t('ដកឯកសារចេញ', 'Remove file')}
            onClick={reset}
            disabled={pending}
          >
            <X />
          </button>
        </div>
        <div role="status" className={bad ? 'import-alert' : 'import-info'}>
          {bad ? <CircleAlert /> : <CircleCheck />}
          <div>
            <b>
              {bad
                ? t(
                    `ត្រូវកែ ${bad} ជួរ ក្នុងចំណោម ${review.count} ជួរ`,
                    `Rows to correct · ${bad} / ${review.count}`,
                  )
                : t(
                    `ទិន្នន័យ ${review.count} ជួរ អាចនាំចូលបាន`,
                    `${review.count} ${review.count === 1 ? 'row' : 'rows'} ready to import`,
                  )}
            </b>
            <div>
              {bad
                ? t(
                    'សូមកែជួរដែលបានសម្គាល់ក្នុងឯកសារដើម រួចជ្រើសឯកសារម្តងទៀត។ មិនទាន់បានរក្សាទុកទិន្នន័យទេ។',
                    'Correct the highlighted rows in your file and select it again. Nothing has been saved.',
                  )
                : t(
                    'សូមពិនិត្យសន្លឹកនីមួយៗ មុនចុចបញ្ជាក់។ ទិន្នន័យចាស់នឹងនៅដដែល។',
                    'Check each sheet before confirming. Existing records will stay unchanged.',
                  )}
            </div>
          </div>
        </div>
        {alert}
        <div className="sheet-buttons">
          {Object.entries(review.counts).map(([k, n]) => (
            <button
              key={k}
              aria-pressed={tab === k}
              onClick={() => {
                setTab(k)
                setPage(0)
                setOnlyIssues(false)
              }}
            >
              {review.errors.some((e) => e.sheet === k) && <CircleAlert />}
              {title(k)} <b>{n}</b>
            </button>
          ))}
        </div>
        {tabErrors > 0 && (
          <button
            className="problem-filter"
            aria-pressed={onlyIssues}
            onClick={() => {
              setOnlyIssues(!onlyIssues)
              setPage(0)
            }}
          >
            {onlyIssues
              ? t('បង្ហាញគ្រប់ជួរ', 'Show all rows')
              : t('បង្ហាញតែជួរត្រូវកែ', 'Show only issues') + ' (' + tabErrors + ')'}
          </button>
        )}
        <div
          className="review-scroll"
          key={tab + page + onlyIssues}
          tabIndex="0"
          role="region"
          aria-label={title(tab)}
        >
          <table>
            <thead>
              <tr>
                <th>{t('ជួរ', 'Row')}</th>
                {sheets[tab].cols.map(([en], i) => (
                  <th key={en}>{col(tab, i)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {display.map(({ row, values }) => {
                const errors = byRow.get(tab + '/' + row)
                return (
                  <tr key={row} className={errors ? 'problem-row' : ''}>
                    <th>{row}</th>
                    {values.map((v, i) => (
                      <td
                        key={i}
                        className={errors?.some((e) => e.field === i) ? 'problem-cell' : ''}
                      >
                        {v || '—'}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {tabErrors > 0 && (
          <div className="problem-list">
            {display.flatMap(({ row }) =>
              (byRow.get(tab + '/' + row) || []).map((e) => (
                <div key={row + '-' + e.field}>
                  <b>
                    {t('ជួរទី ', 'Row ')}
                    {row} · {col(tab, e.field)}
                  </b>{' '}
                  {message(e.code)} {e.info}
                </div>
              )),
            )}
          </div>
        )}
        {data.length > perPage && (
          <div className="sheet-pager">
            <button
              className="icon"
              aria-label={t('មុន', 'Previous')}
              disabled={!page}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </button>
            {1 + perPage * page}–{perPage * page + display.length} / {data.length}
            <button
              className="icon"
              aria-label={t('បន្ទាប់', 'Next')}
              disabled={perPage * (page + 1) >= data.length}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
        <div className="review-actions">
          <button className="secondary" disabled={pending} onClick={reset}>
            {t('ជ្រើសឯកសារផ្សេង', 'Choose another file')}
          </button>
          <button className="primary" disabled={pending || bad > 0} onClick={confirm}>
            {progress === 'save' ? <RefreshCw className="spin" /> : <Check />}
            {progress === 'save' ? t('កំពុងរក្សាទុក…', 'Saving…') : t('បញ្ជាក់ការនាំចូល', 'Confirm import')}
          </button>
        </div>
      </section>
    )
  }
  return (
    <div className="import-start">
      <section className="template-panel import-card">
        <span className="import-step">01</span>
        <h2>{t('ទាញយកគំរូឯកសារ', 'Get the template')}</h2>
        <p>
          {t(
            'បំពេញចាប់ពីជួរទី ៦។ ជួរឈរដែលមានសញ្ញា * ត្រូវតែបំពេញ។ ទុកសន្លឹកដែលមិនប្រើឱ្យនៅទទេ។',
            'Start in row 6. Fill in the columns marked * and leave unused sheets blank.',
          )}
        </p>
        <div className="import-categories">{allowed.map(title).join(' · ')}</div>
        <a
          className="template-download"
          href={asset('/api/workbook/' + blankFile)}
          download={blankFile}
          onClick={(e) => download(e, false)}
        >
          <FileSpreadsheet />
          <span>
            {t('ទាញយកគំរូ Excel', 'Download Excel template')}
            <small>.xlsx · {t('៥ សន្លឹក និងការណែនាំ', '5 sheets and a guide')}</small>
          </span>
          <Download />
        </a>
        <div className="csv-block">
          <label htmlFor="csv-type">
            {t('គំរូ CSV សម្រាប់តារាងនីមួយៗ', 'CSV template for a single sheet')}
          </label>
          <div>
            <select id="csv-type" value={csv} onChange={(e) => setCsv(e.target.value)}>
              {allowed.map((k) => (
                <option key={k} value={k}>
                  {title(k)}
                </option>
              ))}
            </select>
            <button
              onClick={() => csvTemplate(csv)}
              title={t('ទាញយកគំរូ CSV', 'Download CSV template')}
            >
              <Download /> CSV
            </button>
          </div>
        </div>
      </section>
      <section className="upload-panel import-card">
        <span className="import-step">02</span>
        <h2>{t('បញ្ចូលឯកសារ', 'Upload your file')}</h2>
        <p>
          {t(
            'ពិនិត្យទិន្នន័យមុនរក្សាទុក។ ទិន្នន័យដែលមានរួចហើយនឹងនៅដដែល។',
            'Review your rows before saving. Existing records will stay unchanged.',
          )}
        </p>
        {alert}
        <input
          hidden
          type="file"
          accept=".xlsx,.csv"
          ref={chooser}
          onChange={(e) => {
            const f = e.target.files[0]
            e.target.value = ''
            select(f)
          }}
        />
        <button
          className={'drop-file ' + (drag ? 'dragging' : '')}
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={drop}
          disabled={pending}
          onClick={() => chooser.current.click()}
        >
          {progress ? <RefreshCw className="spin" /> : <UploadCloud />}
          <strong>
            {progress
              ? t('កំពុងពិនិត្យឯកសារ…', 'Checking your file…')
              : t('អូសឯកសារមកទីនេះ', 'Drop your file here')}
          </strong>
          <small>.xlsx / .csv · 5 MB · {t('រហូតដល់ ២,០០០ ជួរ', 'Up to 2,000 rows')}</small>
          {!progress && (
            <span className="primary">
              <FileUp />
              {t('ជ្រើសឯកសារ', 'Choose file')}
            </span>
          )}
        </button>
        {!ctx.admin && (
          <small>
            {t(
              'មន្ត្រី HR អាចនាំចូលបន្ទប់ សោ និងសម្ភារៈ។',
              'HR officers can import rooms, keys and inventory.',
            )}
          </small>
        )}
      </section>
      <BulkPhotos c={ctx} />
      {ctx.admin && (
        <section className="practice import-card">
          <span className="import-round">
            <FileText />
          </span>
          <div>
            <h3>{t('សាកល្បងជាមួយឯកសារឧទាហរណ៍', 'Try a sample workbook')}</h3>
            <p>
              {t(
                'មានទិន្នន័យគំរូ ៥ ជួរ។ បើកមើលបានដោយមិនចាំបាច់រក្សាទុក។',
                'Preview five linked sample records. You can review them without saving.',
              )}
            </p>
          </div>
          <div className="practice-buttons">
            <a
              className="go"
              href={asset('/api/workbook/' + sampleFile)}
              download={sampleFile}
              onClick={(e) => download(e, true)}
            >
              <Download />
              {t('ទាញយក', 'Download sample')}
            </a>
            <button className="secondary" disabled={pending} onClick={() => select(null, true)}>
              <Play />
              {t('សាកល្បង', 'Try sample')}
              <ArrowRight />
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
