import { asset } from './request-art.js'
import { useState, useEffect } from 'react'
import {
  CalendarPlus,
  Cloud,
  FileSpreadsheet,
  Download,
  ImagePlus,
  Camera,
  PenLine,
  Check,
  ArrowUpRight,
  KeyRound,
  X,
} from 'lucide-react'
import { cleanRows, cleanColumns, cleanStatus, difference } from '../server/operations.mjs'
import { cleanWorkbook } from './clean-workbook.js'
import { Pop } from './Phum.jsx'

const name = 'Cleaning Activities'
function Status({ c, a }) {
  const status = cleanStatus(a, c.d.today)
  const n = a.actual ? Math.abs(difference(a.actual, a.planned)) : 0
  const days = c.t(n + ' ថ្ងៃ', n + (n === 1 ? ' day' : ' days'))
  return (
    <span
      className={
        'ph-tag ' +
        ({ overdue: 'full', today: 'some', late: 'some', planned: 'solo' }[status] || '')
      }
    >
      {
        {
          planned: c.t('បានគ្រោងទុក', 'Scheduled'),
          today: c.t('ត្រូវធ្វើថ្ងៃនេះ', 'Due today'),
          overdue: c.t('ហួសកាលកំណត់', 'Overdue'),
          done: c.t('រួចរាល់តាមថ្ងៃ', 'Done on time'),
          late: c.t('យឺត ' + days, days + ' late'),
          early: c.t('មុនកំណត់ ' + days, days + ' early'),
        }[status]
      }
    </span>
  )
}
const localDate = (v) => v.split('-').reverse().join('/')
function Photos({ pics, c }) {
  return (
    !!pics.length && (
      <div className="clean-photos">
        {pics.map((p, i) => (
          <div key={p.id}>
            <a href={asset('/api/cleanPhoto/' + p.id)} target="_blank" rel="noreferrer">
              <img
                loading="lazy"
                src={asset('/api/cleanPhoto/' + p.id)}
                alt={c.t('រូបភាពភស្តុតាង ', 'Evidence ') + (i + 1)}
              />
            </a>
            {p.drive_url && (
              <a className="go" href={p.drive_url} rel="noreferrer" target="_blank">
                Drive <ArrowUpRight />
              </a>
            )}
          </div>
        ))}
      </div>
    )
  )
}
export function Cleaning({ c }) {
  const { t, d, l, registry, users, village, openModal, Card, VillagePicker } = c
  const [month, setMonth] = useState('')
  const all = d.cleaning.filter(
    (a) => (!village || a.village === village) && a.planned.startsWith(month),
  )
  const actual = all.filter((a) => a.actual)
  const stats = [
    [t('សកម្មភាពគ្រោងទុក', 'Planned activities'), all.length],
    [t('បានអនុវត្ត', 'Completed'), actual.length],
    [t('ហួសកាលកំណត់', 'Overdue'), all.filter((a) => cleanStatus(a, d.today) === 'overdue').length],
    [
      t('អ្នកចូលរួមជាក់ស្តែង / ផែនការ', 'Attendance / planned'),
      actual.reduce((x, a) => x + a.participants, 0) +
        ' / ' +
        all.reduce((x, a) => x + a.expected, 0),
    ],
  ]
  function download(xlsx) {
    const rows = cleanRows(all, d.cleanPhotos, registry, users, d.today, location.origin)
    if (!xlsx)
      return c.exportCsv({ tabs: { [name]: rows }, headers: { [name]: cleanColumns } }, name)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([cleanWorkbook(rows)], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    a.download = 'Cleaning_Activities_' + (month || d.today) + '.xlsx'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  const planned = t('តាមផែនការ', 'Planned'),
    done = t('ជាក់ស្តែង', 'Actual')
  return (
    <Card
      cls="clean-card"
      title={l('cleaning')}
      right={
        <button className="primary" onClick={() => openModal('cleanPlan')}>
          <CalendarPlus />
          {t('បន្ថែមផែនការ', 'Add plan')}
        </button>
      }
    >
      <div className="ph-stats clean-stats">
        {stats.map(([k, n]) => (
          <div key={k}>
            <div>
              <small>{k}</small>
              <strong>{n}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="filters">
        <VillagePicker ctx={c} />
        <select
          value={month}
          aria-label={t('ខែផែនការ', 'Schedule month')}
          onChange={(e) => setMonth(e.target.value)}
        >
          <option value="">{t('គ្រប់ខែ', 'All months')}</option>
          {[...new Set(d.cleaning.map((a) => a.planned.slice(0, 7)))].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <button className="secondary" onClick={() => download(true)}>
          <FileSpreadsheet />
          Excel .xlsx
        </button>
        <button className="secondary" onClick={() => download(false)}>
          <Download />
          CSV
        </button>
        {c.admin && (
          <button className="go" onClick={() => c.go('sync')}>
            <Cloud />
            Google Sheets & Drive
          </button>
        )}
      </div>
      {!all.length ? (
        <div className="empty">
          <CalendarPlus />
          {t(
            'មិនទាន់មានកាលវិភាគសម្អាត។ ចុច «បន្ថែមផែនការ» ដើម្បីចាប់ផ្តើម។',
            'No activities here yet. Choose Add plan to schedule the first cleanup.',
          )}
        </div>
      ) : (
        <table className="clean-table">
          <thead>
            <tr>
              <th>{l('village')}</th>
              <th>{planned}</th>
              <th>{done}</th>
              <th>{t('ស្ថានភាព និងភស្តុតាង', 'Status & evidence')}</th>
            </tr>
          </thead>
          <tbody>
            {all.map((a) => {
              const pics = d.cleanPhotos.filter((p) => p.activity === a.id),
                delta = a.participants - a.expected
              return (
                <tr key={a.id}>
                  <td>
                    <b>{c.vLabel(registry[a.village])}</b>
                    <small>{a.id.slice(0, 10)}</small>
                  </td>
                  <td data-col={planned}>
                    <strong>{localDate(a.planned)}</strong>
                    <div>{a.task}</div>
                    <small>
                      {a.expected} {t('នាក់', 'people')}
                    </small>
                  </td>
                  <td data-col={done}>
                    {a.actual ? (
                      <>
                        <strong>{localDate(a.actual)}</strong>
                        <div>{a.completed}</div>
                        <small>
                          {a.participants} {t('នាក់', 'people')} ({delta > 0 ? '+' : ''}
                          {delta})
                        </small>
                      </>
                    ) : (
                      <small>{t('មិនទាន់កត់ត្រា', 'No entry yet')}</small>
                    )}
                  </td>
                  <td>
                    <Status c={c} a={a} />
                    {!!pics.length && (
                      <small>
                        <Camera /> {pics.length} {t('រូប', 'photos')}
                      </small>
                    )}
                    <button className="go" onClick={() => openModal('cleanActual', a)}>
                      <PenLine />
                      {a.actual ? t('មើលលទ្ធផល', 'View results') : t('កត់ត្រាលទ្ធផល', 'Record results')}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Card>
  )
}

export function CleanForm({ c }) {
  const { modal, t, l, Input, Submit, api, run, d, busy } = c
  const a = modal.x,
    isPlan = modal.mode === 'cleanPlan'
  const [files, setFiles] = useState([])
  const [thumbs, setThumbs] = useState([])
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f))
    setThumbs(urls)
    return () => urls.forEach(URL.revokeObjectURL)
  }, [files])
  const submit = (form) => {
    const b = Object.fromEntries(new FormData(form))
    run(async () => {
      if (isPlan) return api('cleanPlan', b)
      const photos = []
      for (const f of files) photos.push(await c.compress(f))
      return api('cleanActual', { ...b, id: a.id, version: a.version, photos })
    })
  }
  const revisions = d.revisions.filter((r) => r.activity === a.id)
  return (
    <Pop
      c={c}
      title={
        isPlan ? t('បន្ថែមផែនការសម្អាត', 'New cleaning plan') : t('លទ្ធផលសម្អាតភូមិ', 'Cleaning results')
      }
      submit={submit}
      wide={!isPlan}
    >
      {isPlan ? (
        <>
          <div className="ph-controls">
            <Input
              name="village"
              empty
              value={c.village}
              opts={d.villages
                .filter((v) => v.active)
                .map((v) => ({ id: v.id, label: c.vLabel(v) }))}
            />
            <Input
              name="planned"
              type="date"
              label={t('កាលបរិច្ឆេទគ្រោងធ្វើ', 'Planned date')}
              value={d.today}
            />
          </div>
          <Input
            name="task"
            maxLength={200}
            label={t('ឈ្មោះសកម្មភាព', 'Activity')}
            placeholder={t('ឧ. សម្អាតផ្លូវចូលភូមិ', 'e.g. Sweep the village entrance')}
          />
          <Input
            name="expected"
            label={t('ចំនួនអ្នកគ្រោងចូលរួម', 'Planned participants')}
            type="number"
            min="1"
            max="1000000"
          />
        </>
      ) : (
        <>
          <div className="ph-summary">
            <b>
              {c.vLabel(c.registry[a.village])} · {localDate(a.planned)}
            </b>
            <span>
              {t('ផែនការ', 'Plan')} · {a.task} · {a.expected} {t('នាក់', 'people')}
            </span>
            <Status a={a} c={c} />
          </div>
          <div className="ph-controls">
            <Input
              name="actual"
              type="date"
              label={t('កាលបរិច្ឆេទបានធ្វើ', 'Actual date')}
              value={a.actual || d.today}
              max={d.today}
            />
            <Input
              name="participants"
              label={t('ចំនួនអ្នកបានចូលរួម', 'Actual participants')}
              type="number"
              min="1"
              max="1000000"
              value={a.participants ?? a.expected}
            />
          </div>
          <Input
            name="completed"
            maxLength={200}
            label={t('សកម្មភាពបានធ្វើជាក់ស្តែង', 'Activity completed')}
            value={a.completed || a.task}
          />
          <Input name="notes" label={t('កំណត់ចំណាំ', 'Notes')} area optional value={a.notes} />
          <Photos pics={d.cleanPhotos.filter((p) => p.activity === a.id)} c={c} />
          <label className="upload">
            <ImagePlus />
            {t('រូបភាពភស្តុតាង · ម្ដងបាន ៦ រូប', 'Photo evidence · up to 6 at a time')}
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                const picked = Array.from(e.target.files)
                setFiles((old) => [...old, ...picked])
                e.target.value = ''
              }}
            />
          </label>
          <div className="clean-photos">
            {thumbs.map((url, i) => (
              <button
                key={url}
                type="button"
                aria-label={t('ដករូបចេញ', 'Remove photo')}
                onClick={() => setFiles((a) => a.filter((_, j) => j !== i))}
              >
                <img src={url} alt="" />
                <X />
              </button>
            ))}
          </div>
          {files.length > 6 && (
            <p role="alert" className="ph-error">
              {t('សូមជ្រើសរើសយ៉ាងច្រើន ៦ រូបក្នុងមួយលើក។', 'Select up to 6 photos per save.')}
            </p>
          )}
          {!!revisions.length && (
            <details className="ph-revisions">
              <summary>
                {t('ប្រវត្តិកំណត់ត្រា', 'Record history')} · {revisions.length}
              </summary>
              {revisions.map((r) => (
                <div key={r.version} className="ph-row">
                  <small>
                    {c.date(r.created)} · {c.users[r.actor]?.name}
                  </small>
                  {localDate(r.actual)} · {r.completed} · {r.participants} {t('នាក់', 'people')}
                  <small>{r.notes}</small>
                </div>
              ))}
            </details>
          )}
        </>
      )}
      <Submit busy={busy} disabled={busy || files.length > 6}>
        {isPlan ? t('រក្សាទុកផែនការ', 'Save plan') : t('រក្សាទុកលទ្ធផល', 'Save results')}
      </Submit>
    </Pop>
  )
}

export function CleaningSync({ c }) {
  const { t, d, Card, openModal, Button } = c
  const s = d.sync.clean
  return (
    <Card title={c.l('cleaning') + ' · Google Sheets & Drive'} right={<Cloud />}>
      <p>
        {t(
          'រូបភាព និងកំណត់ត្រារក្សាក្នុង Cloudflare។ បន្ទាប់ពីម្ចាស់គណនី Google ដំណើរការ install កម្មវិធីនឹងចម្លងកំណត់ត្រា និងរូបថតរៀងរាល់ ១៥ នាទី ទៅថត 03 - Cleaning Activities។',
          'Records and photos are saved in Cloudflare. Once the owner runs install, the cleaning spreadsheet and photos sync to 03 - Cleaning Activities every 15 minutes.',
        )}
      </p>
      <div className="hint">
        {s.time
          ? t('ចម្លងចុងក្រោយ', 'Last sync') + ' · ' + c.date(+s.time)
          : s.enabled
            ? t('រង់ចាំការដំឡើងក្នុង Google', 'Awaiting Google setup')
            : t('មិនទាន់ភ្ជាប់ Google', 'Google not connected')}
      </div>
      {s.sheet && (
        <div className="actions">
          <a
            href={'https://docs.google.com/spreadsheets/d/' + s.sheet + '/edit'}
            target="_blank"
            rel="noreferrer"
          >
            Google Sheets <ArrowUpRight />
          </a>
          <a
            href={'https://drive.google.com/drive/folders/' + s.folder}
            target="_blank"
            rel="noreferrer"
          >
            Google Drive <ArrowUpRight />
          </a>
        </div>
      )}
      <ol>
        <li>
          {t(
            'បង្កើត និងចម្លងកូដសម្ងាត់។ កុំចែករំលែកកូដនេះ។',
            'Generate and copy the private script. Keep it confidential.',
          )}
        </li>
        <li>
          {t('បើក', 'Open')}{' '}
          <a
            className="go"
            href="https://script.google.com/home/projects/create"
            target="_blank"
            rel="noreferrer"
          >
            Google Apps Script ↗
          </a>{' '}
          {t('រួចដាក់កូដជំនួសកូដដើម និងរក្សាទុក។', 'and replace the starter code. Save the project.')}
        </li>
        <li>
          {t(
            'ជ្រើស install ចុច Run និងអនុញ្ញាត Google រួចផ្ទុកទំព័រនេះឡើងវិញ។',
            'Select install, click Run, authorize Google, then refresh this page.',
          )}
        </li>
      </ol>
      <div className="actions">
        <Button icon={KeyRound} onClick={() => openModal('connect', { clean: true })}>
          {t('បង្កើតកូដសម្ងាត់', 'Generate private script')}
        </Button>
        {s.enabled && (
          <Button icon={X} onClick={() => openModal('disconnect', { clean: true })}>
            {t('ផ្តាច់ការភ្ជាប់', 'Disconnect')}
          </Button>
        )}
      </div>
    </Card>
  )
}
