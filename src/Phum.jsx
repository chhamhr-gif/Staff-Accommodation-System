import { ProfileFields, readProfile, Household, ArchiveList } from './Profiles.jsx'
import { useState, useRef, useEffect } from 'react'
import {
  MapPinned,
  UserPlus,
  Users,
  BedDouble,
  ArrowRightLeft,
  LogOut,
  History,
  PenLine,
  Search,
  ChevronRight,
  LockKeyhole,
  Check,
  Heart,
  X,
  ArrowRight,
  UserRound,
  DoorOpen,
} from 'lucide-react'
import { residentTypes, positions, canLiveAlone, villageStats } from '../server/housing.mjs'

const current = (c, id) => c.d.stays.filter((s) => s.room_id === id && !s.departure)
const language = (c, obj, key) => obj[key]?.[c.km ? 0 : 1] || ''
const freeText = (t, n) =>
  n ? t('អាចបន្ថែមបាន ' + n + ' នាក់ទៀត', 'Space for ' + n + ' more') : t('បន្ទប់ពេញហើយ', 'Room full')
function Mode({ c, r }) {
  const { t } = c
  return r.private_use ? (
    <>
      <LockKeyhole />
      {c.l('private')}
    </>
  ) : r.kind === 'couple' ? (
    <>
      <Heart />
      {t('ប្ដីប្រពន្ធ', 'Married couple')}
    </>
  ) : r.capacity === 1 ? (
    <>
      <UserRound />
      {t('បន្ទប់មួយកន្លែង', 'Single bed')}
    </>
  ) : !r.kind && r.used === 2 ? (
    <>{t('មិនទាន់បានបញ្ជាក់', 'Unconfirmed arrangement')}</>
  ) : (
    <>
      <Users />
      {t('រស់នៅរួមគ្នា', 'Shared')}
    </>
  )
}
function Space({ c, r }) {
  const { t } = c
  return (
    <span
      className={
        'ph-tag ' +
        (!r.available ? 'shut' : r.private_use ? 'solo' : !r.free ? 'full' : r.used ? 'some' : '')
      }
    >
      {!r.available
        ? c.l('offline')
        : r.private_use
          ? t('បម្រុងម្នាក់ឯង', 'Private · reserved')
          : r.used
            ? freeText(t, r.free)
            : t('ទំនេរ ' + r.free + ' កន្លែង', r.free + (r.free === 1 ? ' space free' : ' spaces free'))}
    </span>
  )
}
function Employee({ s, c }) {
  const u = c.users[s.user_id]
  return (
    <span className="ph-person">
      <b>{u?.emp}</b> {u?.name}
      {s.family > 0 && (
        <small>
          +{s.family} {c.t('សមាជិកគ្រួសារ', 'family')}
        </small>
      )}
    </span>
  )
}
export function Phum({ c }) {
  const { d, t, l, search, setSearch, filter, setFilter, openModal, vLabel } = c
  const stats = villageStats(d.villages, d.rooms)
  const vid = c.village || stats.find((v) => v.n)?.id || stats[0]?.id
  const v = stats.find((v) => v.id === vid)
  const switchTo = (id) => {
    c.setVillage(id)
    setSearch('')
    setFilter('all')
    c.setReceipt(null)
  }
  const rooms = d.rooms.filter((r) => r.village === vid)
  const members = Object.groupBy
    ? Object.groupBy(
        d.stays.filter((s) => !s.departure),
        (s) => s.room_id,
      )
    : null
  const occupants = (r) => (members ? members[r.id] || [] : current(c, r.id))
  const query = search.trim().toLowerCase()
  const show = rooms.filter(
    (r) =>
      (filter === 'all' ||
        (filter === 'full' && r.available && !r.free) ||
        (filter === 'free' && r.available && r.free) ||
        (filter === 'offline' && !r.available)) &&
      (!query ||
        [
          r.number,
          ...occupants(r).flatMap((s) => {
            const u = c.users[s.user_id]
            const names =
              d.directory?.members
                .filter((m) => m.stay_id === s.id)
                .flatMap((m) => [m.name_km, m.name_en]) || []
            return [u?.emp, u?.name, u?.name_km, u?.name_en, ...names]
          }),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query)),
  )
  const recorded = c.rooms[c.receipt]
  if (!v) return null
  return (
    <div className="ph-layout">
      <section className="card ph-rail">
        <div className="row title">
          <h3>
            {l('villages')} · {stats.length}
          </h3>
          <MapPinned />
        </div>
        {stats.map((z) => (
          <button
            key={z.id}
            className="ph-v"
            aria-pressed={z.id === vid}
            onClick={() => switchTo(z.id)}
          >
            <span>
              <strong>{vLabel(z)}</strong>
              <small>
                <b>{z.id}</b> {z.n} {t('បន្ទប់', z.n === 1 ? 'room' : 'rooms')} · {z.used}{' '}
                {t('នាក់', z.used === 1 ? 'resident' : 'residents')}
              </small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </section>
      <section className="card ph-main">
        <select
          className="ph-pick"
          value={vid}
          aria-label={l('village')}
          onChange={(e) => switchTo(e.target.value)}
        >
          {stats.map((z) => (
            <option key={z.id} value={z.id}>
              {z.id} · {vLabel(z)} ({z.n})
            </option>
          ))}
        </select>
        {recorded && recorded.village === vid && (
          <div className="ph-notice" role="status">
            <Check />
            <strong>
              {recorded.number} · {recorded.used}/{recorded.capacity}
            </strong>
            <Space c={c} r={recorded} />
            <button type="button" aria-label={t('បិទ', 'Close')} onClick={() => c.setReceipt(null)}>
              <X />
            </button>
          </div>
        )}
        <div className="row ph-head">
          <div>
            <h2>{vLabel(v)}</h2>
            <small>
              {v.id} · {v[c.km ? 'en' : 'km']}
            </small>
          </div>
          <button
            className="secondary"
            disabled={!v.active}
            onClick={() => {
              c.setVillage(vid)
              openModal('addRoom')
            }}
          >
            <BedDouble />
            {l('addRoom')}
          </button>
        </div>
        <div className="ph-stats">
          {[
            [DoorOpen, t('បន្ទប់សរុប', 'Total rooms'), v.n],
            [Users, l('occupied'), v.used + ' / ' + v.cap],
            [UserPlus, l('free'), v.free],
          ].map(([I, title, value]) => (
            <div key={title}>
              <i>
                <I />
              </i>
              <div>
                <small>{title}</small>
                <strong>{value}</strong>
              </div>
            </div>
          ))}
        </div>
        <div className="ph-meter">
          <span>
            {t('អត្រាស្នាក់នៅ', 'Occupancy')} <b>{v.rate}%</b>
          </span>
          <progress max={v.cap || 1} value={v.used} />
          <span>
            {v.held > 0 && l('held') + ' ' + v.held + ' · '}
            {t('បន្ទប់ពេញ', 'Full rooms')}{' '}
            {rooms.filter((r) => r.available && r.used === r.capacity).length}
          </span>
        </div>
        <div className="filters ph-filters">
          <div className="control">
            <Search />
            <input
              aria-label={t('ស្វែងរក', 'Search')}
              placeholder={t('លេខបន្ទប់ ឈ្មោះ ឬអត្តលេខ', 'Room, name or employee ID')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="tabs">
            {[
              ['all', t('ទាំងអស់', 'All')],
              ['free', l('free')],
              ['full', t('ពេញ', 'Full')],
              ['offline', l('offline')],
            ].map(([id, title]) => (
              <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {title}
              </button>
            ))}
          </div>
        </div>
        <div className="ph-grid">
          {show.map((r) => (
            <article className="ph-room" key={r.id}>
              <button className="ph-open" onClick={() => openModal('room', r)}>
                <span className="row">
                  <strong>
                    <BedDouble /> {r.number}
                  </strong>
                  <b>
                    {r.used} / {r.capacity}
                  </b>
                </span>
                <progress value={r.used} max={r.capacity} />
                <Space c={c} r={r} />
                {!!r.used && (
                  <span className="ph-kind">
                    <Mode c={c} r={r} />
                  </span>
                )}
                {occupants(r).map((s) => (
                  <Household key={s.id} c={c} s={s} compact />
                ))}
              </button>
              <div className="ph-tools">
                {r.free > 0 && (
                  <button
                    className="go"
                    type="button"
                    onClick={() => openModal('place', { type: 'checkin', r })}
                  >
                    <UserPlus />
                    {t('បន្ថែមអ្នកស្នាក់នៅ', 'Add resident')}
                  </button>
                )}
                {(r.used > 0 || !r.free) && (
                  <button className="go" type="button" onClick={() => openModal('room', r)}>
                    {t('គ្រប់គ្រង', 'Manage')}
                    <ChevronRight />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
        {!show.length && (
          <div className="empty">
            <BedDouble />
            {rooms.length ? t('រកមិនឃើញបន្ទប់', 'No rooms match') : t('មិនទាន់មានបន្ទប់', 'No rooms yet')}
          </div>
        )}
      </section>
    </div>
  )
}

export function Pop({ c, title, children, submit, wide = false }) {
  const el = useRef(null)
  useEffect(() => {
    el.current.showModal()
  }, [])
  return (
    <dialog
      className={'ph-pop ' + (wide ? 'wide' : '')}
      ref={el}
      aria-labelledby="ph-modal-title"
      onCancel={(e) => {
        e.preventDefault()
        c.close()
      }}
    >
      <div className="row modaltitle">
        <h2 id="ph-modal-title">{title}</h2>
        <button
          className="icon"
          type="button"
          aria-label={c.t('បិទ', 'Close')}
          onClick={c.close}
          disabled={c.busy}
        >
          <X />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (submit) submit(e.currentTarget)
        }}
      >
        {children}
        {c.msg && (
          <div role="alert" className="ph-error">
            {c.l(c.msg)}
          </div>
        )}
      </form>
    </dialog>
  )
}
export function RoomDetail({ c }) {
  const { t, l, openModal, modal, run, api } = c
  const r = modal.x,
    arr = current(c, r.id)
  const mark = (kind) => run(() => api('roomKind', { room: r.id, kind }))
  return (
    <Pop c={c} title={l('room') + ' ' + r.number}>
      <div className="ph-summary">
        <strong>
          {c.vLabel(c.registry[r.village])} · {r.used} / {r.capacity}
        </strong>
        <progress max={r.capacity} value={r.used} />
        <Space c={c} r={r} />
        {!!r.used && (
          <span className="ph-kind">
            <Mode c={c} r={r} />
          </span>
        )}
      </div>
      {r.used === 2 && !r.private_use && (
        <div className="actions">
          {[
            ['couple', t('ប្ដីប្រពន្ធ', 'Married couple')],
            ['shared', l('shared')],
          ].map(([k, n]) => (
            <button
              type="button"
              className="secondary"
              disabled={c.busy || r.kind === k}
              key={k}
              onClick={() => mark(k)}
            >
              {r.kind === k ? <Check /> : <PenLine />}
              {n}
            </button>
          ))}
        </div>
      )}
      {arr.map((s) => (
        <div className="ph-row" key={s.id}>
          <Household c={c} s={s} />
          <small>
            {language(c, residentTypes, c.users[s.user_id].resident_type)} · {l('checkin')}{' '}
            {c.date(s.arrival, true)}
          </small>
          <div className="actions">
            <button
              type="button"
              className="go"
              onClick={() => openModal('place', { s, r, type: 'transfer' })}
            >
              <ArrowRightLeft />
              {t('ផ្លាស់បន្ទប់', 'Transfer')}
            </button>
            <button
              type="button"
              className="go danger"
              onClick={() => openModal('place', { s, r, type: 'checkout' })}
            >
              <LogOut />
              {t('បញ្ចប់ការស្នាក់នៅ', 'Check out')}
            </button>
            <button type="button" className="go" onClick={() => openModal('trail', { id: s.user_id })}>
              <History />
              {l('trail')}
            </button>
          </div>
        </div>
      ))}
      <div className="actions">
        {r.free > 0 && (
          <button
            className="primary"
            type="button"
            onClick={() => openModal('place', { r, type: 'checkin' })}
          >
            <UserPlus />
            {t('បន្ថែមអ្នកស្នាក់នៅ', 'Add resident')}
          </button>
        )}
        <button type="button" className="secondary" onClick={() => openModal('addRoom', r)}>
          <PenLine />
          {t('កែព័ត៌មានបន្ទប់', 'Edit room')}
        </button>
        {r.free > 0 && (
          <button
            className="go"
            type="button"
            onClick={() => openModal('newRequest', { target: r.id })}
          >
            {l('newRequest')}
          </button>
        )}
      </div>
    </Pop>
  )
}

export function HistoryList({ c }) {
  const { d, users, l, t, date, roomLabel } = c
  const ids = [...new Set(d.stays.map((s) => s.user_id))]
  const [uid, select] = useState(c.modal?.x.id || ids[0])
  const u = users[uid]
  if (!u) return <div className="card empty">{t('មិនទាន់មានប្រវត្តិ', 'No stays yet')}</div>
  const history = d.stays.filter((s) => s.user_id === uid)
  const events = []
  const requests = d.requests.filter(
    (q) =>
      q.user_id === uid && q.state === 'closed' && ['checkin', 'transfer', 'checkout'].includes(q.type),
  )
  for (const s of history) {
    const q = requests.find((q) => q.id === s.id)
    events.push({ type: q?.type || 'checkin', at: s.arrival, from: q?.room_id, to: s.room_id, q, s })
    if (s.departure && !requests.some((q) => q.stay_id === s.id && q.type === 'transfer'))
      events.push({
        type: 'checkout',
        at: s.departure,
        from: s.room_id,
        q: requests.find((q) => q.stay_id === s.id && q.type === 'checkout'),
        s,
      })
  }
  events.sort((a, b) => b.at.localeCompare(a.at))
  return (
    <div className="ph-history">
      <label className="field">
        <span>Employee ID · {l('name')}</span>
        <select value={uid} onChange={(e) => select(e.target.value)}>
          {ids.map((id) => (
            <option key={id} value={id}>
              {users[id]?.emp} · {users[id]?.name}
            </option>
          ))}
        </select>
      </label>
      <div className="ph-summary">
        <b>{u.name}</b> · {u.emp}
        <small>
          {history.some((s) => !s.departure)
            ? roomLabel(history.find((s) => !s.departure).room_id)
            : t('បានចាកចេញ', 'Checked out')}
        </small>
      </div>
      <ArchiveList c={c} uid={uid} />
      {events.map(({ type, at, from, to, q, s }) => (
        <article className="ph-log" key={s.id + type}>
          <i>{type === 'transfer' ? <ArrowRightLeft /> : to ? <DoorOpen /> : <LogOut />}</i>
          <div>
            <div className="row">
              <strong>{l(type)}</strong>
              <small>{date(at)}</small>
            </div>
            <div className="ph-route">
              {from && <span>{roomLabel(from)}</span>}
              {from && to && <ArrowRight />}
              {to && <span>{roomLabel(to)}</span>}
            </div>
            {s.family > 0 && (
              <small>
                {l('family')} +{s.family}
              </small>
            )}
            {(q?.detail || (s.reason && !q)) && <p>{q?.detail || s.reason}</p>}
            {q?.actor && (
              <small>
                {t('កត់ត្រាដោយ', 'Recorded by')} {users[q.actor]?.name} · {users[q.actor]?.emp}
              </small>
            )}
          </div>
        </article>
      ))}
    </div>
  )
}
export function Placement({ c }) {
  const { t, l, modal, d, api, run, busy, Input, Submit } = c
  const { r, s, type } = modal.x
  const entering = type === 'checkin',
    leaving = type === 'checkout'
  const [kind, setKind] = useState('shared'),
    [village, setVillage] = useState(''),
    [destination, setDestination] = useState(''),
    [count, setCount] = useState(1),
    [extra, setExtra] = useState(0),
    [ids, setIds] = useState([])
  const family = entering ? extra : s.family
  const targets = d.rooms.filter((q) => q.id !== r.id && q.available && q.free > family)
  const dest = leaving ? null : entering ? r : c.rooms[destination]
  const prior = s ? c.users[s.user_id] : null
  const available = d.users.filter(
    (u) => u.active && !d.stays.some((a) => !a.departure && a.user_id === u.id),
  )
  const canPair =
    dest && dest.capacity >= 2 && dest.used < 2 && (!entering ? dest.used + family + 1 === 2 : true)
  const canPrivate =
    dest && dest.capacity > 1 && !dest.used && (!prior || (canLiveAlone(prior.position) && !family))
  const newTotal = dest ? dest.used + count + family : 0
  const valid =
    leaving || (!!dest && newTotal <= dest.capacity && (kind !== 'couple' || newTotal === 2))
  const submit = (form) => {
    if (!valid) return
    const values = Object.fromEntries(new FormData(form))
    const people = entering
      ? Array.from({ length: count }, (_, i) =>
          ids[i]
            ? { id: ids[i] }
            : Object.fromEntries(
                ['emp', 'name_km', 'name_en', 'position', 'resident_type'].map((key) => [
                  key,
                  values[key + i],
                ]),
              ),
        )
      : undefined
    people?.forEach((person, i) => {
      person.profile = readProfile(values, 'resident' + i + '_')
    })
    const members = entering
      ? Array.from({ length: family }, (_, i) => readProfile(values, 'member' + i + '_'))
      : undefined
    run(async () => {
      const receipt = await api('placement', {
        type,
        kind,
        stay_id: s?.id,
        target: dest?.id,
        people,
        members,
        family,
        detail: values.detail,
      })
      c.go('rooms')
      c.setVillage(c.rooms[receipt.room].village)
      c.setReceipt(receipt.room)
    })
  }
  const pickKind = (k) => {
    setKind(k)
    setCount(1)
    setExtra(k === 'couple' && !dest.used && entering ? 1 : 0)
    if (k === 'private' && !canLiveAlone(c.users[ids[0]]?.position)) setIds([])
  }
  const label = entering
    ? t('បញ្ចូលអ្នកស្នាក់នៅ', 'Check in')
    : leaving
      ? t('បញ្ចប់ការស្នាក់នៅ', 'Check out')
      : t('ផ្លាស់បន្ទប់', 'Transfer')
  const max = kind === 'private' ? 1 : kind === 'couple' ? 2 - dest?.used : dest?.free
  return (
    <Pop c={c} title={label + ' · ' + r.number} submit={submit} wide={entering}>
      <div className="ph-summary">
        {s && <Employee c={c} s={s} />}
        <span>
          {c.roomLabel(r.id)} · {r.used}/{r.capacity}
        </span>
      </div>
      {type === 'transfer' && (
        <>
          <label className="field">
            <span>{t('ភូមិគោលដៅ', 'Destination village')}</span>
            <select
              required
              value={village}
              onChange={(e) => {
                setVillage(e.target.value)
                setDestination('')
                setKind('shared')
              }}
            >
              <option value="">{t('ជ្រើសរើសភូមិ', 'Choose a village')}</option>
              {d.villages
                .filter((v) => v.active)
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {c.vLabel(v)}
                  </option>
                ))}
            </select>
          </label>
          <label className="field">
            <span>{t('បន្ទប់គោលដៅ', 'Destination room')}</span>
            <select
              required
              value={destination}
              onChange={(e) => {
                setDestination(e.target.value)
                setKind('shared')
              }}
            >
              <option value="">{t('ជ្រើសរើសបន្ទប់', 'Choose a room')}</option>
              {targets
                .filter((q) => q.village === village)
                .map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.number} · {l('free')} {q.free}
                  </option>
                ))}
            </select>
          </label>
          {village && !targets.some((q) => q.village === village) && (
            <div className="ph-error">
              {t(
                'មិនមានបន្ទប់សមស្របទេ។ បន្ថែមបន្ទប់ ឬជ្រើសភូមិផ្សេង។',
                'No suitable rooms. Add a room or select another village.',
              )}
            </div>
          )}
        </>
      )}
      {dest && (
        <>
          <div className="ph-controls">
            <label className="field">
              <span>{t('របៀបស្នាក់នៅ', 'Occupancy')}</span>
              <select value={kind} onChange={(e) => pickKind(e.target.value)} name="kind">
                <option value="shared">
                  {dest.capacity === 1 ? t('បន្ទប់មួយកន្លែង', 'Single bed') : t('រស់នៅរួមគ្នា', 'Shared')}
                </option>
                {canPair && <option value="couple">{t('ប្ដីប្រពន្ធ', 'Married couple')}</option>}
                {canPrivate && <option value="private">{l('private')}</option>}
              </select>
            </label>
            {entering && (
              <label className="field">
                <span>{t('ចំនួនបុគ្គលិក', 'Employees')}</span>
                <select
                  name="headcount"
                  value={count}
                  onChange={(e) => {
                    setCount(+e.target.value)
                    setExtra(kind === 'couple' ? max - Number(e.target.value) : 0)
                    setIds(ids.slice(0, +e.target.value))
                  }}
                >
                  {Array.from({ length: max }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {kind === 'couple' && !dest.used
                        ? i === 0
                          ? t('បុគ្គលិក ១ នាក់ និងប្ដី ឬប្រពន្ធ', '1 employee + non-staff spouse')
                          : t('ទាំង ២ នាក់ជាបុគ្គលិក', '2 employees')
                        : i + 1}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {entering && count === 1 && kind !== 'private' && dest.free > 1 && (
            <label className="field">
              <span>{t('សមាជិកគ្រួសារដែលមិនមែនជាបុគ្គលិក', 'Additional non-staff family members')}</span>
              <input
                type="number"
                min="0"
                max={Math.min(dest.free - 1, 30)}
                value={family}
                readOnly={kind === 'couple'}
                onChange={(e) =>
                  setExtra(Math.min(Math.max(0, Math.floor(+e.target.value)), 30, dest.free - 1))
                }
              />
            </label>
          )}
          {kind === 'private' && (
            <p className="hint">
              {t(
                'សម្រាប់ប្រធានផ្នែក ប្រធាននាយកដ្ឋាន និងអ្នកគ្រប់គ្រងទូទៅរីស៊ត។',
                'For Section Heads, Department Heads and Resort General Managers.',
              )}
            </p>
          )}
          {entering &&
            Array.from({ length: count }, (_, i) => (
              <fieldset key={i} className="ph-entry">
                <legend>
                  {t('បុគ្គលិក', 'Employee')} {i + 1}
                </legend>
                <label className="field">
                  <span>{t('ជ្រើសបុគ្គលិក ឬបញ្ចូលថ្មី', 'Choose an employee or add a new one')}</span>
                  <select
                    name={'person' + i}
                    value={ids[i] || ''}
                    onChange={(e) => {
                      const next = ids.slice()
                      next[i] = e.target.value
                      setIds(next)
                    }}
                  >
                    <option value="">{t('＋ បញ្ចូលបុគ្គលិកថ្មី', '＋ New employee')}</option>
                    {available
                      .filter((u) => kind !== 'private' || canLiveAlone(u.position))
                      .map((u) => (
                        <option
                          key={u.id}
                          value={u.id}
                          disabled={ids.some((v, j) => j < count && i !== j && u.id === v)}
                        >
                          {u.emp} · {u.name}
                        </option>
                      ))}
                  </select>
                </label>
                {!ids[i] ? (
                  <>
                    <div className="ph-controls">
                      <Input name={'emp' + i} label="Employee ID" maxLength={40} />
                      <Input
                        name={'resident_type' + i}
                        label={l('resident_type')}
                        empty
                        opts={c.choices(residentTypes)}
                      />
                    </div>
                    <div className="ph-controls">
                      <Input optional name={'name_km' + i} label={t('ឈ្មោះខ្មែរ', 'Khmer name')} />
                      <Input optional name={'name_en' + i} label={t('ឈ្មោះអង់គ្លេស', 'English name')} />
                    </div>
                    <small>
                      {t('សូមបញ្ចូលឈ្មោះយ៉ាងហោចណាស់មួយភាសា។', 'Enter a name in at least one language.')}
                    </small>
                    <Input
                      name={'position' + i}
                      key={kind}
                      label={l('position')}
                      empty={kind === 'private'}
                      opts={c
                        .choices(positions)
                        .filter((a) => kind !== 'private' || canLiveAlone(a.id))}
                    />
                  </>
                ) : (
                  <small>
                    {language(c, residentTypes, c.users[ids[i]].resident_type)}
                    {' · '}
                    {language(c, positions, c.users[ids[i]].position)}
                  </small>
                )}
                <ProfileFields
                  key={i + '_' + (ids[i] || '')}
                  c={c}
                  prefix={'resident' + i + '_'}
                  uid={ids[i]}
                />
              </fieldset>
            ))}
          {entering &&
            Array.from({ length: Math.min(30, Math.max(0, family)) }, (_, i) => (
              <fieldset key={'m' + i} className="ph-entry">
                <legend>
                  {t('សមាជិកគ្រួសារ', 'Family member')} {i + 1}
                </legend>
                <ProfileFields
                  c={c}
                  slot={i + 1}
                  prefix={'member' + i + '_'}
                  couple={kind === 'couple'}
                />
              </fieldset>
            ))}
        </>
      )}
      <Input
        name="detail"
        label={entering ? t('កំណត់ចំណាំ (បើមាន)', 'Notes (optional)') : t('មូលហេតុ', 'Reason')}
        optional={entering}
        maxLength={500}
      />
      {leaving ? (
        <div className="ph-summary">
          {t(
            'ឈ្មោះអ្នកស្នាក់នៅ និងគ្រួសារនឹងត្រូវដកចេញពីបន្ទប់នេះ។ ប្រវត្តិនឹងត្រូវរក្សាទុក ហើយរូបថតនឹងផ្លាស់ទៅបណ្ណសារ។',
            'Removes this household from the room, keeps its history and moves its photos to Archived Photos.',
          )}{' '}
          {freeText(t, r.capacity - r.used + 1 + family)}
        </div>
      ) : (
        dest && (
          <div className="ph-summary" role="status">
            <b>
              {dest.number} · {newTotal} / {dest.capacity}
            </b>
            {kind === 'private'
              ? t('បម្រុងទុកម្នាក់ឯង', 'Private · no further check-ins')
              : freeText(t, dest.capacity - newTotal)}
          </div>
        )
      )}
      <Submit busy={busy} disabled={busy || !valid}>
        {t('បញ្ជាក់', 'Confirm')} · {label}
      </Submit>
    </Pop>
  )
}
