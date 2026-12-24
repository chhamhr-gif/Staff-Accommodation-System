import { useState, useEffect, useRef } from 'react'
import {
  Check,
  ArrowRight,
  AlertTriangle,
  CalendarDays,
  MapPin,
  ClipboardCheck,
  Filter,
  UserRoundCheck,
  Wrench,
  Search,
  Camera,
  ImagePlus,
  Download,
  Send,
  Clock3,
  Plus,
  FileSpreadsheet,
  Copy,
  ShieldCheck,
  ChevronRight,
  CheckCheck,
  RefreshCw,
  LockKeyhole,
  ListChecks,
  History,
  ChevronDown,
  House,
  Image as Picture,
} from 'lucide-react'
import { Pop } from './Phum.jsx'
import { actionsFor, damage, damageCode, makeCard, timeNow, khText } from '../server/workflow.mjs'
import { withName } from '../server/operations.mjs'
import { renderBrowser, asset } from './request-art.js'
import './requests.css'

export const moreLabels = {
  RECHECK: [
    'សំណើចាស់នេះខ្វះការបញ្ជាក់ពីមន្ត្រី HR។ សូមចុច «ស្នើឱ្យកែតម្រូវ» រួចឱ្យមន្ត្រី HR ត្រួតពិនិត្យបន្ទាប់ពីទទួលសំណើម្ដងទៀត។',
    'This older request needs an HR Officer inspection. Request changes so the officer can inspect it after resubmission.',
  ],
  approver: ['អ្នកអនុម័ត', 'Approver'],
  repairMenu: ['ស្នើសុំជាងជួសជុល', 'Request to Repair'],
  alerts: ['ជូនដំណឹងតេឡេក្រាម', 'Telegram Alert'],
  lead: ['ប្រធានផ្នែកជាង', 'Maintenance Manager'],
  approved: ['រង់ចាំចាត់ជាង', 'Awaiting assignment'],
  correction: ['រង់ចាំកែតម្រូវ', 'Needs changes'],
  assign: ['ចាត់តាំងជាង', 'Assign technician'],
  reassign: ['ប្ដូរជាង', 'Reassign'],
  return: ['ស្នើឱ្យកែតម្រូវ', 'Request changes'],
  resubmit: ['កែ និងបញ្ជូនឡើងវិញ', 'Edit and resubmit'],
  remind: ['ផ្ញើសាររំលឹក', 'Send reminder'],
  review: ['បានត្រួតពិនិត្យ', 'Checked by'],
  reviewed: ['រង់ចាំអនុម័ត', 'Awaiting approval'],
  done: ['បានជួសជុលរួចរាល់', 'Repair complete'],
  complete: ['បានជួសជុលរួចរាល់', 'Complete repair'],
  CATEGORY: ['សូមជ្រើសប្រភេទជួសជុល។', 'Select a repair category.'],
  TECH: ['ជ្រើសជាងដែលអាចទទួលការងារ។', 'Choose an available technician.'],
  TECH_BUSY: ['សូមផ្ទេរការងារមុនប្ដូរសិទ្ធិ។', 'Reassign open jobs before changing permissions.'],
  REASON: ['សូមបំពេញមូលហេតុ ឬលទ្ធផល។', 'Add a reason or outcome.'],
  DEADLINE: ['សូមជ្រើសថ្ងៃនេះ ឬថ្ងៃក្រោយ។', 'Select today or a later date.'],
  DISCONNECTED: ['មិនទាន់ភ្ជាប់ទៅក្រុម។', 'No group is connected.'],
  off: ['មិនទាន់ភ្ជាប់', 'Not connected'],
  preview: ['សាកល្បង · មិនបានផ្ញើ', 'Simulated · not sent'],
  queued: ['រង់ចាំផ្ញើ', 'Queued'],
  sent: ['បានផ្ញើ', 'Sent'],
  sending: ['កំពុងផ្ញើ', 'Sending'],
  verify: ['ត្រូវផ្ទៀងផ្ទាត់ក្នុងក្រុម', 'Verify in group'],
  failed: ['ផ្ញើបរាជ័យ', 'Failed'],
  auto: ['ស្វ័យប្រវត្តិ', 'Automatic'],
  manual: ['ដោយដៃ', 'Manual'],
  'Repair Requests': ['បញ្ជីសំណើជួសជុល', 'Repair Requests'],
  'Repair History': ['ប្រវត្តិជួសជុល', 'Repair History'],
  'Telegram Log': ['ប្រវត្តិផ្ញើសារ', 'Telegram Log'],
  KH_REQUIRED: [
    'សូមសរសេរមូលហេតុជាភាសាខ្មែរ។ កុំបញ្ចូលលេខទូរស័ព្ទ។',
    'Enter the reason in Khmer without phone numbers.',
  ],
}
export const newMenuIcons = { approver: UserRoundCheck, repairMenu: Wrench, alerts: Send }
const ownerName = (r, c) =>
  c.users[r.user_id]?.name || r[c.km ? 'requester_km' : 'requester_en'] || r.requester_name
export const itemName = (v, c) => damage[damageCode(v)]?.[c.km ? 0 : 1] || v
const place = (r, c, first = true) => {
  const name = r[(first ? 'origin_' : 'dest_') + (c.km ? 'km' : 'en')]
  const room = first ? r.location : r.destination
  return room ? [room, name].filter(Boolean).join(' · ') : ''
}
const routeName = (r, c) =>
  [place(r, c), place(r, c, false)].filter(Boolean).join(' → ') ||
  c.t('រង់ចាំការចាត់ចែង', 'Room to be assigned')
const choices = (c) => Object.entries(damage).map(([id, v]) => ({ id, label: v[c.km ? 0 : 1] }))
const newKey = () => crypto.randomUUID()
const canWork = (r, c) =>
  actionsFor(r, c.me).some((a) => !['close', 'cancel', 'reopen'].includes(a))
export const todo = (c) => c.d.requests.filter((r) => canWork(r, c))
const active = (r) => !['rejected', 'closed', 'cancelled', 'done'].includes(r.state)
const stateList = [
  'pending',
  'reviewed',
  'approved',
  'assigned',
  'working',
  'done',
  'correction',
  'rejected',
  'closed',
  'cancelled',
]
const types = ['repair', 'checkin', 'transfer', 'checkout', 'replace']
const locationObject = (id, c) =>
  id && c.rooms[id] ? { number: c.rooms[id].number, km: c.registry[c.rooms[id].village]?.km } : null

function Status({ c, v }) {
  return <span className={'wf-status wf-' + v}>{c.l(v)}</span>
}
export function Shortcuts({ c }) {
  const { t, l, go, hr, me, d } = c
  if (!hr && !['lead', 'tech'].includes(me.role)) return null
  return (
    <div className="wf-shortcuts">
      {[...(me.role !== 'tech' ? ['approver'] : []), 'repairMenu', ...(hr ? ['alerts'] : [])].map(
        (k) => {
          const Icon = newMenuIcons[k]
          return (
            <button key={k} onClick={() => go(k)}>
              <span className="blockicon">
                <Icon />
              </span>
              <span>
                <b>{l(k)}</b>
                <small>
                  {k === 'approver'
                    ? todo(c).length + t(' សំណើត្រូវចាត់ការ', ' awaiting your action')
                    : k === 'alerts'
                      ? d.telegram.label
                      : t('តាមដានការជួសជុល', 'Track repairs')}
                </small>
              </span>
              <ChevronRight />
            </button>
          )
        },
      )}
    </div>
  )
}
export function Queue({ c }) {
  const { page, me, hr, d, t, l, openModal, Card, Button } = c
  const repairs = page === 'repairMenu',
    worker = ['lead', 'tech'].includes(me.role)
  const [tab, setTab] = useState(!repairs ? 'mine' : 'all')
  const [query, search] = useState(''),
    [type, setType] = useState(''),
    [village, choose] = useState(''),
    [date, setDate] = useState(''),
    [state, setState] = useState('')
  const base = d.requests.filter((r) => !repairs || r.type === 'repair')
  const villages = new Map(
    base
      .flatMap((r) => [
        [r.origin_id, r['origin_' + (c.km ? 'km' : 'en')]],
        [r.dest_id, r['dest_' + (c.km ? 'km' : 'en')]],
      ])
      .filter(([id]) => id),
  )
  const scopes = {
    mine: (r) => canWork(r, c),
    open: active,
    done: (r) => !active(r),
    all: () => true,
  }
  const filtered = base.filter(
    (r) =>
      scopes[tab](r) &&
      (!type || r.type === type) &&
      (!state || r.state === state) &&
      (!village || [r.origin_id, r.dest_id].includes(village)) &&
      (!date ||
        new Date(Date.parse(r.created.replace(' ', 'T') + 'Z') + 25200000)
          .toISOString()
          .startsWith(date)) &&
      [
        r.id,
        r.requester_name,
        r.requester_en,
        r.requester_km,
        c.users[r.user_id]?.emp,
        routeName(r, c),
        r.item,
        r.detail,
        itemName(r.item, c),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const options = [
    ['mine', t('ត្រូវការខ្ញុំចាត់ការ', 'My actions')],
    ['open', t('កំពុងដំណើរការ', 'In progress')],
    ['done', t('បញ្ចប់', 'Finished')],
    ['all', t('ទាំងអស់', 'All')],
  ]
  const clear = () => {
    search('')
    setType('')
    choose('')
    setState('')
    setDate('')
    setTab('all')
  }
  const canAsk = hr || c.stay
  return (
    <Card cls="wf-panel">
      <div className="wf-heading">
        <div>
          <span className="wf-kicker">
            <ListChecks />
            {l(page)}
          </span>
          <h2>
            {repairs
              ? worker
                ? t('ការងារជួសជុល', 'Maintenance jobs')
                : t('សំណើជួសជុលបន្ទប់', 'Room repairs')
              : t('ពិនិត្យ និងអនុម័តសំណើ', 'Review requests')}
          </h2>
        </div>
        {repairs && canAsk && (
          <Button onClick={() => openModal('newRequest', { type: 'repair', locked: true })}>
            {l('newRequest')}
          </Button>
        )}
        {!repairs && (
          <Button icon={RefreshCw} onClick={() => c.refresh()}>
            {t('ផ្ទុកឡើងវិញ', 'Refresh')}
          </Button>
        )}
      </div>
      {repairs && !canAsk && !worker && (
        <div className="wf-tip">
          {t(
            'សូមទាក់ទងផ្នែកធនធានមនុស្សដើម្បីផ្ទៀងផ្ទាត់បន្ទប់ស្នាក់នៅ។',
            'Ask HR to confirm your room before submitting a repair.',
          )}
          <button onClick={() => c.openModal('newRequest', { type: 'checkin' })}>
            {l('checkin')} →
          </button>
        </div>
      )}
      <div className="wf-tabs">
        {options
          .filter(([k]) => k !== 'mine' || hr || worker)
          .map(([k, s]) => (
            <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>
              <span>{s}</span>
              <b>{base.filter(scopes[k]).length}</b>
            </button>
          ))}
      </div>
      <div className="wf-filters">
        <label className="wf-find">
          <Search />
          <input
            placeholder={t('ឈ្មោះ លេខបន្ទប់ ឬលេខសំណើ', 'Name, room or request ID')}
            aria-label={t('ស្វែងរក', 'Search')}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {!repairs && (
          <select aria-label={l('request')} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">{t('គ្រប់ប្រភេទ', 'All types')}</option>
            {types.map((k) => (
              <option key={k} value={k}>
                {l(k)}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label={l('status')}
          value={state}
          onChange={(e) => {
            setState(e.target.value)
            setTab('all')
          }}
        >
          <option value="">{t('គ្រប់ស្ថានភាព', 'All statuses')}</option>
          {stateList.map((k) => (
            <option key={k} value={k}>
              {l(k)}
            </option>
          ))}
        </select>
        <select aria-label={l('village')} value={village} onChange={(e) => choose(e.target.value)}>
          <option value="">{l('allVillages')}</option>
          {[...villages].map(([id, n]) => (
            <option key={id} value={id}>
              {n}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label={t('ថ្ងៃដាក់សំណើ', 'Request date')}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
      {!filtered.length && (
        <div className="wf-empty">
          <ClipboardCheck />
          <h3>{t('គ្មានសំណើក្នុងបញ្ជីនេះ', 'No requests in this view')}</h3>
          <button className="go" onClick={clear}>
            {t('មើលសំណើទាំងអស់', 'View all requests')} <ArrowRight />
          </button>
        </div>
      )}
      {filtered.length > 0 && (
        <div className="wf-table">
          <div className="wf-line wf-label">
            <span>{l('request')}</span>
            <span>{l('staff')}</span>
            <span>
              {l('number')} · {l('village')}
            </span>
            <span>{l('status')}</span>
            <span />
          </div>
          {filtered.map((r) => {
            const I = r.type === 'repair' ? Wrench : House
            return (
              <button
                key={r.id}
                className="wf-line"
                data-id={r.id}
                onClick={() => openModal('decision', r)}
              >
                <span className="wf-subject">
                  <span className="blockicon">
                    <I />
                  </span>
                  <span>
                    <b>{itemName(r.item, c) || l(r.type)}</b>
                    <small>{r.id}</small>
                  </span>
                </span>
                <span>
                  <b>{ownerName(r, c)}</b>
                  <small>{c.date(r.created)}</small>
                </span>
                <span className="wf-location">{routeName(r, c)}</span>
                <Status c={c} v={r.state} />
                <ChevronRight />
              </button>
            )
          })}
        </div>
      )}
    </Card>
  )
}
function Evidence({ c, after = false, onChange, optional = false }) {
  const { t } = c
  const [value, set] = useState(''),
    [err, error] = useState(''),
    [working, setBusy] = useState(false)
  const choose = async (file) => {
    if (!file) return
    setBusy(true)
    error('')
    set('')
    onChange('')
    try {
      const image = typeof file === 'string' ? file : await c.compress(file)
      set(image)
      onChange(image)
    } catch {
      error(c.l('PHOTO'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="wf-attachment">
      <strong>
        {after ? c.l('after') : t('រូបថតការខូចខាត', 'Damage photo')} {optional ? '' : '*'}
      </strong>
      {value && <img src={value} alt={after ? c.l('after') : c.l('before')} />}
      <div className="wf-pick">
        {[
          [Camera, t('ថតរូប', 'Camera'), 'environment'],
          [ImagePlus, t('ជ្រើសរូបភាព', 'Choose image'), undefined],
        ].map(([I, s, capture]) => (
          <label key={s}>
            <I />
            {s}
            <input
              disabled={working}
              type="file"
              capture={capture}
              accept="image/*,.heic,.heif"
              onChange={(e) => {
                choose(e.target.files[0])
                e.target.value = ''
              }}
            />
          </label>
        ))}
      </div>
      {__PREVIEW__ && globalThis.staffDemo && (
        <button
          type="button"
          disabled={working}
          className="wf-sample"
          onClick={() => choose(globalThis.staffDemo.sample(after))}
        >
          <Picture />
          {t('ប្រើរូបសាកល្បង', 'Use sample image')}
        </button>
      )}
      {err && <p role="alert">{err}</p>}
      {working && <small>{t('កំពុងរៀបចំរូបភាព…', 'Preparing image…')}</small>}
      <small>
        {t(
          'សូមថតតែកន្លែងខូចខាត។ ជៀសវាងមុខមនុស្ស និងឯកសារផ្ទាល់ខ្លួន។',
          'Show just the damaged area. Avoid faces and private documents.',
        )}
      </small>
    </div>
  )
}
function Recipient({ c }) {
  const { mode, label } = c.d.telegram
  return (
    <div className="wf-recipient">
      <LockKeyhole />
      <div>
        <b>{label}</b>
        <small>{mode === 'live' ? c.t('ក្រុមឯកជនតែមួយ', 'One private group') : c.l(mode)}</small>
      </div>
    </div>
  )
}
function CardView({ c, card, first, last, job, manual }) {
  const [img, set] = useState(''),
    [failed, fail] = useState(false)
  useEffect(() => {
    let valid = true,
      url
    async function draw() {
      if (c.d.telegram.mode === 'live' && (job || manual)) {
        const res = await fetch('/api/alertPreview', {
          method: 'POST',
          headers: { 'X-Staff-App': '1', 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: card.id, job, png: true }),
        })
        if (!res.ok) throw Error('PHOTO')
        return (url = URL.createObjectURL(await res.blob()))
      }
      return renderBrowser(
        card,
        first || (card.before && '/api/photo/' + card.before),
        last || (card.after && '/api/photo/' + card.after),
      )
    }
    draw()
      .then((s) => {
        if (valid) set(s)
      })
      .catch(() => {
        if (valid) fail(true)
      })
    return () => {
      valid = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [card])
  return (
    <div className="wf-cardview">
      <Recipient c={c} />
      {img ? (
        <>
          <a href={img} download={card.id + '.png'}>
            <img src={img} alt={card.heading} />
          </a>
          <a className="wf-download" href={img} download={card.id + '.png'}>
            <Download /> PNG · 1200 × 1500
          </a>
        </>
      ) : (
        <p>{failed ? c.l('PHOTO') : c.t('កំពុងរៀបចំរូបភាព…', 'Preparing image…')}</p>
      )}
      <div className="wf-caption">{card.caption}</div>
    </div>
  )
}

function NewRequest({ c, AllocationFields }) {
  const { d, Input, Submit, t, l, me, hr, users, roomLabel, busy, run } = c
  const x = c.modal.x
  const [uid, user] = useState(x.user_id || (!hr ? me.id : '')),
    [kind, setKind] = useState(x.type || 'checkin'),
    [photo, setPhoto] = useState(''),
    [category, select] = useState(''),
    [preview, show] = useState(null)
  const [key] = useState(newKey)
  const activeStays = d.stays.filter((s) => !s.departure)
  const stay = activeStays.find((s) => s.user_id === uid)
  const move = ['checkin', 'transfer'].includes(kind),
    fix = ['repair', 'replace'].includes(kind)
  const opts = d.users
    .filter((u) => u.active && (!x.locked || activeStays.some((s) => s.user_id === u.id)))
    .map((u) => ({ id: u.id, label: u.name + ' · ' + u.emp }))
  const duplicate =
    kind === 'repair' &&
    category &&
    d.requests.find(
      (r) =>
        r.room_id === stay?.room_id &&
        r.type === 'repair' &&
        damageCode(r.item) === category &&
        active(r),
    )
  const selectKind = (v) => {
    setKind(v)
    setPhoto('')
    select('')
  }
  const submit = (form) => {
    if (preview)
      return run(async () => {
        await c.api('request', preview.payload)
        c.go(preview.payload.type === 'repair' ? 'repairMenu' : 'requests')
      })
    const payload = { ...Object.fromEntries(new FormData(form)), type: kind, user_id: uid, key }
    if (fix) payload.photo = photo
    if (!uid || (fix && !photo)) return
    const card = makeCard(
      { ...payload, id: t('សំណើថ្មី', 'DRAFT'), created: timeNow(), state: 'pending' },
      users[uid],
      locationObject(stay?.room_id, c),
      locationObject(payload.target, c),
      [],
      'request',
    )
    show({ card, payload })
    form.closest('dialog').scrollTop = 0
  }
  return (
    <Pop
      c={c}
      title={
        preview
          ? t('ពិនិត្យមុនផ្ញើ', 'Review before submitting')
          : kind === 'repair'
            ? l('repairMenu')
            : l('newRequest')
      }
      submit={submit}
    >
      <div hidden={!!preview}>
        {hr && (
          <Input
            name="user_id"
            label={l('staff')}
            opts={opts}
            empty
            value={uid}
            onChange={(e) => {
              const v = e.target.value
              user(v)
              selectKind(
                x.locked
                  ? 'repair'
                  : activeStays.some((s) => s.user_id === v)
                    ? 'transfer'
                    : 'checkin',
              )
            }}
          />
        )}
        {uid && (
          <div key={uid}>
            <div className="wf-summary">
              <b>{users[uid]?.name}</b> · {users[uid]?.emp}
              <small>
                {stay ? roomLabel(stay.room_id) : t('រង់ចាំការចាត់បន្ទប់', 'Awaiting room allocation')}
              </small>
            </div>
            {!x.locked && (
              <Input
                name="type"
                label={t('ប្រភេទសំណើ', 'Request type')}
                value={kind}
                opts={stay ? ['transfer', 'checkout', 'repair', 'replace'] : ['checkin']}
                onChange={(e) => selectKind(e.target.value)}
              />
            )}
            <div key={kind}>
              {move && <AllocationFields ctx={c} user={uid} current={stay} record={x} />}
              {kind === 'repair' && (
                <Input
                  name="item"
                  label={t('ប្រភេទជួសជុល', 'Repair category')}
                  empty
                  opts={choices(c)}
                  onChange={(e) => select(e.target.value)}
                />
              )}
              {duplicate && (
                <div className="wf-warning">
                  <AlertTriangle />
                  {t('បន្ទប់នេះមានសំណើប្រភេទដូចគ្នា', 'Similar open repair for this room')} ·{' '}
                  {duplicate.id}
                </div>
              )}
              {kind === 'replace' && <Input name="item" maxLength={90} />}
              <Input
                name="detail"
                label={t('មូលហេតុជាភាសាខ្មែរ', 'Reason in Khmer')}
                placeholder={kind === 'repair' ? t('ឧ. ក្បាលរ៉ូប៊ីណេលេចទឹក', 'ឧ. ក្បាលរ៉ូប៊ីណេលេចទឹក') : ''}
                area
              />
              {fix && <Evidence c={c} onChange={setPhoto} />}
            </div>
          </div>
        )}
        <Submit busy={busy} disabled={busy || !uid || (fix && !photo)} icon={ArrowRight}>
          {t('ពិនិត្យមុនផ្ញើ', 'Review before submitting')}
        </Submit>
      </div>
      {preview && (
        <>
          <CardView c={c} card={preview.card} first={photo} />
          {!khText(preview.payload.detail, '') && <p className="wf-warning">{l('KH_REQUIRED')}</p>}
          {!khText(users[uid]?.name_km || users[uid]?.name, '') && (
            <p className="wf-warning">
              {t(
                'គ្មានឈ្មោះខ្មែរ។ សូមឱ្យ HR បន្ថែមឈ្មោះមុនផ្ញើ។',
                'Ask HR to add the Khmer name before submitting.',
              )}
            </p>
          )}
          <div className="wf-confirm">
            <button type="button" className="secondary" onClick={() => show(null)}>
              {t('កែតម្រូវ', 'Edit')}
            </button>
            <Submit
              busy={busy}
              disabled={
                busy ||
                !khText(preview.payload.detail, '') ||
                !khText(users[uid]?.name_km || users[uid]?.name, '')
              }
              icon={Send}
            >
              {l('submit')}
            </Submit>
          </div>
        </>
      )}
    </Pop>
  )
}
function Timeline({ c, events }) {
  return (
    <details className="wf-timeline" open>
      <summary>
        <History />
        {c.t('ប្រវត្តិសំណើ', 'Request history')} · {events.length}
      </summary>
      {events.map((e) => (
        <div key={e.id} className="wf-event">
          <b>
            {c.l(e.action)} · {e.actor_name}
          </b>
          <small>
            {c.date(e.created)}
            {e.cycle > 1 ? ' · ' + c.t('ជុំទី ', 'Round ') + e.cycle : ''}
            {e.tech && c.users[e.tech] ? ' · ' + c.users[e.tech].name : ''}
            {e.deadline ? ' · ' + c.t('កំណត់ ', 'Due ') + e.deadline : ''}
          </small>
          {e.note && <div>{e.note}</div>}
        </div>
      ))}
    </details>
  )
}
function Decision({ c, AllocationFields }) {
  const { Input, Submit, me, d, t, l, busy, run } = c,
    r = c.modal.x
  const options = actionsFor(r, me),
    events = d.events.filter((e) => e.req === r.id),
    pics = d.photos.filter((p) => p.req === r.id)
  const [action, choose] = useState(options[0] || ''),
    [photo, setPhoto] = useState('')
  const move = ['checkin', 'transfer'].includes(r.type),
    fix = ['repair', 'replace'].includes(r.type)
  const assign = action === 'assign' || action === 'reassign',
    alloc = move && action === 'approve'
  const techs = (c.hr ? d.users.filter((u) => u.active && u.role === 'tech') : d.technicians)
    .filter((u) => u.id !== r.tech)
    .map((u) => ({ id: u.id, label: withName(u, c.km) + ' · ' + u.emp }))
  const tech = [...d.technicians, ...d.users].find((u) => u.id === r.tech)
  const submit = (form) =>
    run(async () => {
      const b = Object.fromEntries(new FormData(form))
      if (!action) return
      if (alloc && (!b.target || !b.villageFilter)) throw Error('FULL')
      if (action === 'resubmit' && !khText(b.detail, '')) throw Error('KH_REQUIRED')
      await c.api('decision', { ...b, id: r.id, version: r.version, action, photo })
    })
  const label = (a) =>
    a === 'approve' && r.type === 'repair'
      ? t('អនុម័ត និងបញ្ជូនទៅប្រធានជាង', 'Approve and forward to maintenance')
      : l(a)
  const current = d.stays.find((s) => s.user_id === r.user_id && !s.departure)
  const step = ['pending', 'reviewed', 'approved', 'assigned', 'working', 'done', 'closed'].indexOf(
    r.state,
  )
  return (
    <Pop c={c} title={l(r.type)} submit={submit}>
      <div className="wf-id">
        <b>{r.id}</b>
        <Status c={c} v={r.state} />
      </div>
      <h3>{routeName(r, c)}</h3>
      <p>
        {ownerName(r, c)} ·{' '}
        {fix ? itemName(r.item, c) : Number(r.family) + 1 + t(' នាក់', ' residents')}
      </p>
      {r.type === 'repair' && step >= 0 && (
        <div className="wf-flow">
          {[
            t('ពិនិត្យ', 'Inspect'),
            t('អនុម័ត', 'Approve'),
            t('ចាត់ជាង', 'Assign'),
            t('ជួសជុល', 'Repair'),
            t('រួចរាល់', 'Done'),
          ].map((v, i) => (
            <div
              key={i}
              className={
                step > [0, 1, 2, 4, 4][i] ? 'past' : step >= [0, 1, 2, 3, 5][i] ? 'now' : ''
              }
            >
              <i />
              {v}
            </div>
          ))}
        </div>
      )}
      {r.detail && <p className="wf-detail">{r.detail}</p>}
      {tech && (
        <p>
          {l('tech')} · {withName(tech, c.km)}
        </p>
      )}
      {pics.length > 0 && (
        <div className="wf-proofs">
          {pics.map((p) => (
            <a key={p.id} href={asset('/api/photo/' + p.id)} download={p.id + '.jpg'}>
              <img src={asset('/api/photo/' + p.id)} alt={l(p.stage)} />
              <small>
                {l(p.stage)} <Download />
              </small>
            </a>
          ))}
        </div>
      )}
      {events.length ? (
        <Timeline c={c} events={events} />
      ) : (
        <p>
          {c.date(r.updated)} · {r.notes}
        </p>
      )}
      {options.length > 0 && (
        <>
          {options.length > 1 && (
            <div className="wf-options">
              {options.map((a) => (
                <button
                  type="button"
                  data-action={a}
                  aria-pressed={a === action}
                  key={a}
                  onClick={() => {
                    choose(a)
                    setPhoto('')
                  }}
                >
                  {l(a)}
                </button>
              ))}
            </div>
          )}
          <div key={action}>
            {alloc && (
              <AllocationFields ctx={c} user={r.user_id} current={current} record={r} approve />
            )}
            {(assign || (action === 'approve' && r.type === 'replace')) && (
              <>
                {techs.length ? (
                  <Input name="tech" label={l('tech')} opts={techs} empty />
                ) : (
                  <p className="wf-warning">
                    {t('សូមឱ្យប្រធាន HR បង្កើតគណនីជាងមុន។', 'HR must add an available technician first.')}
                  </p>
                )}
                {assign && (
                  <Input
                    name="deadline"
                    type="date"
                    min={d.today}
                    value={d.today}
                    label={t('ថ្ងៃគ្រោងបញ្ចប់', 'Due date')}
                  />
                )}
              </>
            )}
            {action === 'resubmit' && (
              <>
                {r.type === 'repair' && (
                  <Input
                    name="item"
                    label={t('ប្រភេទជួសជុល', 'Repair category')}
                    value={damageCode(r.item)}
                    opts={choices(c)}
                    empty
                  />
                )}
                <Input name="detail" area value={r.detail} />
              </>
            )}
            {['review', 'reject', 'return', 'reopen', 'complete', 'assign', 'reassign'].includes(
              action,
            ) && (
              <Input
                name="notes"
                area
                optional={['review', 'assign'].includes(action)}
                label={
                  action === 'complete'
                    ? t('លទ្ធផលជួសជុល', 'Work completed')
                    : ['return', 'reject', 'reopen', 'reassign'].includes(action)
                      ? t('មូលហេតុ', 'Reason')
                      : l('notes')
                }
              />
            )}
            {(action === 'complete' || (fix && ['reopen', 'resubmit'].includes(action))) && (
              <Evidence
                c={c}
                after={action === 'complete'}
                optional={action !== 'complete'}
                onChange={setPhoto}
              />
            )}
            {action === 'review' && r.type === 'repair' && (
              <p className="wf-tip">
                {t(
                  'បញ្ជូនទៅប្រធាន HR ដើម្បីអនុម័ត មុនចាត់ជាង។',
                  'HR Manager approval is required before assignment.',
                )}
              </p>
            )}
            {action === 'complete' && (
              <>
                <p>
                  {c.d.telegram.mode === 'live'
                    ? t(
                        'លទ្ធផល និងរូបមុននិងក្រោយនឹងផ្ញើទៅក្រុមឯកជនភ្លាម។',
                        'The result and both photos will go to the group immediately.',
                      )
                    : t('រូបមុន និងក្រោយនឹងបង្ហាញក្នុងប្រវត្តិជូនដំណឹង។', 'The alert will include both photos.')}
                </p>
                <Recipient c={c} />
              </>
            )}
            {!alloc && (
              <Submit
                busy={busy}
                disabled={
                  busy ||
                  (action === 'complete' && !photo) ||
                  ((assign || (action === 'approve' && r.type === 'replace')) && !techs.length)
                }
              >
                {label(action)}
              </Submit>
            )}
          </div>
        </>
      )}
      {c.hr && (
        <button
          type="button"
          className="go wf-more"
          onClick={() => c.openModal('message', { id: r.id })}
        >
          <Send />
          {l('alerts')}
        </button>
      )}
    </Pop>
  )
}

export function Alerts({ c }) {
  const { d, Card, Input, t, l, openModal } = c
  const [selected, select] = useState(''),
    [filter, setFilter] = useState(''),
    [query, search] = useState('')
  const jobs = d.jobs.filter(
    (j) =>
      (!filter || j.status === filter) &&
      [j.req, c.users[j.actor]?.name, j.message, j.reason]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const reqs = new Map(d.requests.map((r) => [r.id, r]))
  return (
    <>
      <Card cls="wf-panel">
        <div className="wf-heading">
          <div>
            <span className="wf-kicker">
              <Send />
              {l('alerts')}
            </span>
            <h2>{t('ជូនដំណឹងទៅក្រុមឯកជន', 'Private group alerts')}</h2>
          </div>
          <Recipient c={c} />
        </div>
        <p>
          {t(
            'សមាជិកក្រុមទាំងអស់អាចមើលសារ។ ពិនិត្យខ្លឹមសារ និងរូបថតមុនផ្ញើ។',
            'All members of this group see the message. Check the contents and images before sending.',
          )}
        </p>
        <div className="wf-compose">
          <Input
            label={l('request')}
            name="request"
            opts={d.requests.map((r) => ({
              id: r.id,
              label: [r.id, ownerName(r, c), r.location || r.destination, l(r.type)]
                .filter(Boolean)
                .join(' · '),
            }))}
            empty
            onChange={(e) => select(e.target.value)}
          />
          <button
            type="button"
            disabled={!selected}
            className="primary"
            onClick={() => openModal('message', { id: selected })}
          >
            <Send />
            {t('ពិនិត្យសាររំលឹក', 'Preview reminder')}
          </button>
        </div>
      </Card>
      <Card
        title={l('Telegram Log')}
        cls="wf-panel"
        right={
          <button type="button" className="go" onClick={() => c.refresh()}>
            <RefreshCw />
            {t('ផ្ទុកឡើងវិញ', 'Refresh')}
          </button>
        }
      >
        <div className="wf-filters">
          <label className="wf-find">
            <Search />
            <input
              aria-label={t('ស្វែងរក', 'Search')}
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder={t('លេខសំណើ ឬឈ្មោះអ្នកផ្ញើ', 'Request ID or sender')}
            />
          </label>
          <select
            aria-label={l('status')}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">{t('គ្រប់ស្ថានភាព', 'All statuses')}</option>
            {[...new Set(d.jobs.map((j) => j.status))].map((v) => (
              <option value={v} key={v}>
                {l(v)}
              </option>
            ))}
          </select>
        </div>
        {jobs.map((j) => {
          const event = d.events.find((e) => e.req === j.req && e.version === j.version)
          return (
            <button
              type="button"
              className="wf-log"
              key={j.id}
              onClick={() => openModal('message', { id: j.req, job: j })}
            >
              <span className="blockicon">
                <Send />
              </span>
              <span>
                <b>
                  {j.kind === 'manual' ? l('remind') : l(event?.action || reqs.get(j.req)?.type)} ·{' '}
                  {l(reqs.get(j.req)?.type)}
                </b>
                <small>
                  {j.req} · {l(j.kind)}
                </small>
              </span>
              <span>
                {c.users[j.actor]?.name}
                <small>{c.date(j.created)}</small>
              </span>
              <Status c={c} v={j.status} />
              <ChevronRight />
            </button>
          )
        })}
        {!jobs.length && (
          <div className="wf-empty">
            <Send />
            {t('មិនទាន់មានសារក្នុងបញ្ជីនេះ', 'No matching alerts')}
          </div>
        )}
      </Card>
    </>
  )
}
function Message({ c }) {
  const { Input, Submit, t, l, d, busy, run } = c
  const { id, job } = c.modal.x
  const r = d.requests.find((r) => r.id === id)
  const [key] = useState(newKey),
    [card, set] = useState(null),
    [failed, fail] = useState(false)
  useEffect(() => {
    c.api('alertPreview', { id, job: job?.id })
      .then((x) => set(x.card))
      .catch(() => fail(true))
  }, [id, job])
  const submit = (form) => {
    if (!card || (job && job.status !== 'failed')) return
    run(async () => {
      if (job) return c.api('alertRetry', { job: job.id })
      await c.api('remind', {
        id,
        key,
        version: r.version,
        reason: new FormData(form).get('reason'),
      })
      c.go('alerts')
    })
  }
  return (
    <Pop c={c} title={job ? l('Telegram Log') : l('remind')} submit={submit}>
      {job && (
        <>
          <Status c={c} v={job.status} />
          <p>
            {c.date(job.updated)} · {l(job.kind)} {job.message && ' · #' + job.message}
          </p>
          {job.reason && <p>{job.reason}</p>}
        </>
      )}
      {card ? (
        <CardView c={c} card={card} job={job?.id} manual={!job} />
      ) : (
        <p>{failed ? l('ERROR') : t('កំពុងរៀបចំ…', 'Preparing…')}</p>
      )}
      {card && !job && (
        <>
          <Input
            name="reason"
            label={t('មូលហេតុរំលឹក (សម្រាប់កំណត់ត្រាផ្ទៃក្នុង)', 'Reason for reminder (internal log only)')}
            maxLength={160}
          />
          <Submit busy={busy} disabled={busy || d.telegram.mode === 'off'} icon={Send}>
            {d.telegram.mode === 'preview'
              ? t('សាកល្បងផ្ញើ', 'Simulate send')
              : t('ផ្ញើឥឡូវនេះ', 'Send now')}
          </Submit>
        </>
      )}
      {job?.status === 'failed' && (
        <Submit busy={busy} disabled={busy || Date.now() < job.retry_at}>
          {t('ផ្ញើម្ដងទៀត', 'Retry')}
        </Submit>
      )}
      {job && (
        <button className="go wf-more" type="button" onClick={() => c.openModal('decision', r)}>
          {t('បើកសំណើ', 'Open request')}
          <ChevronRight />
        </button>
      )}
    </Pop>
  )
}
export function RepairSync({ c }) {
  const { Card, Button, t, d } = c
  return (
    <Card title={t('ប្រវត្តិជួសជុល និងតេឡេក្រាម', 'Repairs & Telegram history')}>
      <p>
        {t(
          'រក្សាសន្លឹកចាស់ទាំងអស់។ បន្ថែមសន្លឹកចំនួន ៣ សម្រាប់សំណើ ប្រវត្តិជួសជុល និងប្រវត្តិផ្ញើសារ។',
          'Keep the existing sheets and add three tabs for repair requests, history and Telegram delivery.',
        )}
      </p>
      {__PREVIEW__ ? (
        <p className="wf-tip">
          {t(
            'ប្រើតែទិន្នន័យសាកល្បង។ អាចទាញយករបាយការណ៍ CSV ដើម្បីពិនិត្យ។',
            'Preview data only. Use Reports to download the three CSV files.',
          )}
        </p>
      ) : (
        <>
          <p>
            {t(
              'បន្ថែមកូដក្នុងគម្រោងស្គ្រីបស្នាក់នៅដើម ដោយរក្សាកូដចាស់ ហើយដំណើរការ installRepairSync ម្ដង។',
              'Append the add-on to the existing housing script. Keep the original code and run installRepairSync once.',
            )}
          </p>
          {d.sync.repairsTime && <p>{c.date(Number(d.sync.repairsTime))}</p>}
          <Button icon={FileSpreadsheet} onClick={() => c.openModal('repairAddon')}>
            {t('មើលកូដបន្ថែម', 'View add-on')}
          </Button>
        </>
      )}
    </Card>
  )
}
export function WorkflowModal({ c, AllocationFields }) {
  const mode = c.modal.mode
  if (mode === 'message') return <Message c={c} />
  if (mode === 'decision') return <Decision c={c} AllocationFields={AllocationFields} />
  return <NewRequest c={c} AllocationFields={AllocationFields} />
}
