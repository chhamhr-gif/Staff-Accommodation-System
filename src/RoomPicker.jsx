import { useState, useEffect } from 'react'
import { BedDouble, Users, Info, RefreshCw, CircleCheck, LockKeyhole } from 'lucide-react'
import { roomChoice } from '../server/allocation.mjs'
import './room-picker.css'

export default function RoomPicker({ c, initial, currentRoom, family, solo, approve }) {
  const { t, l, d, hr, api, Submit, busy } = c
  const [village, setVillage] = useState(c.rooms[initial]?.village || '')
  const [target, setTarget] = useState(initial || '')
  const [lookup, setLookup] = useState(null)
  const [revision, setRevision] = useState(0)
  const live = hr && !!village
  const group = 1 + Number(family)
  const needsVillage = approve && !village
  const refresh = () => {
    setLookup(null)
    setRevision((x) => x + 1)
  }
  useEffect(() => {
    if (!live) return
    let active = true
    api('villageRooms', { village })
      .then(({ rooms }) => {
        if (active) setLookup({ village, rooms })
      })
      .catch(() => {
        if (active) setLookup({ village, failed: true })
      })
    return () => {
      active = false
    }
  }, [api, live, village, revision])
  useEffect(() => {
    if (['FULL', 'STALE', 'PRIVATE_BUSY', 'VILLAGE'].includes(c.msg)) {
      setTarget('')
      refresh()
    }
  }, [c.msg])
  const pending = live && lookup?.village !== village
  const failed = live && !pending && lookup?.failed
  const source = needsVillage || pending || failed ? [] : live ? lookup.rooms : d.rooms
  const open = source.filter(
    (r) =>
      r.available &&
      !r.private_use &&
      r.free > 0 &&
      r.id !== currentRoom &&
      (!village || r.village === village),
  )
  const rooms = open
    .map((r) => roomChoice(r, { village, currentRoom, family, privateUse: solo }))
    .filter(Boolean)
  const selected = rooms.find((r) => r.id === target)
  const chooseVillage = (e) => {
    setTarget('')
    setLookup(null)
    setVillage(e.target.value)
  }
  const short = rooms.length === 0 && open.length > 0
  const widest = short ? Math.max(...open.map((r) => r.free)) : 0
  const bestRooms = short ? open.filter((r) => r.free === widest).map((r) => r.number) : []
  const unavailable = !pending && !failed && !needsVillage && !rooms.length
  const numberHint = needsVillage
    ? t('សូមជ្រើសរើសភូមិជាមុន', 'Choose a village first')
    : pending
      ? t('កំពុងរកបន្ទប់…', 'Checking rooms…')
      : failed
        ? t('មិនអាចទាញយកបន្ទប់បាន', 'Could not load rooms')
        : unavailable
          ? t('គ្មានបន្ទប់សមស្រប', 'No suitable rooms')
          : approve
            ? t('ជ្រើសរើសលេខបន្ទប់', 'Choose a room')
            : t('អនុញ្ញាតឱ្យ HR ជ្រើសរើស', 'Let HR assign a room')
  return (
    <section className="room-picker">
      <div className="rp-total">
        <Users aria-hidden />
        <span>
          {t('បុគ្គលិក ១ នាក់', '1 employee')}
          {group > 1
            ? ' + ' +
              (group - 1) +
              t(' នាក់ក្នុងគ្រួសារ', group === 2 ? ' family member' : ' family members')
            : ''}
        </span>
        <b>{t('សរុប ' + group + ' នាក់', group + ' total')}</b>
      </div>
      <label className="field">
        <span>{l('village')}</span>
        <select name="villageFilter" required={approve} value={village} onChange={chooseVillage}>
          <option value="">{approve ? t('ជ្រើសរើសភូមិ', 'Choose a village') : l('allVillages')}</option>
          {d.villages
            .filter((v) => v.active)
            .map((v) => (
              <option key={v.id} value={v.id}>
                {c.vLabel(v)}
              </option>
            ))}
        </select>
      </label>
      <div className="rp-label">
        <label htmlFor="allocation-room">{l('number')}</label>
        {live && (
          <button
            title={t('ទាញយកបន្ទប់ឡើងវិញ', 'Refresh rooms')}
            type="button"
            onClick={refresh}
            disabled={pending || busy}
          >
            <RefreshCw className={pending ? 'spin' : ''} aria-hidden />
            {pending
              ? t('កំពុងរក…', 'Checking…')
              : failed
                ? t('ព្យាយាមម្ដងទៀត', 'Retry')
                : rooms.length +
                  ' ' +
                  t('បន្ទប់អាចជ្រើសបាន', rooms.length === 1 ? 'room available' : 'rooms available')}
          </button>
        )}
      </div>
      <div className="field rp-select">
        <select
          name="target"
          id="allocation-room"
          aria-describedby="room-result"
          value={selected?.id || ''}
          required={approve}
          disabled={!rooms.length}
          onChange={(e) => setTarget(e.target.value)}
        >
          <option value="">{numberHint}</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {village ? r.number : c.roomLabel(r.id)} ·{' '}
              {t('ទំនេរ ' + r.free + ' កន្លែង', r.free + (r.free === 1 ? ' space free' : ' spaces free'))}
            </option>
          ))}
        </select>
      </div>
      <div role="status" aria-live="polite" aria-atomic="true" id="room-result">
        {failed ? (
          <div className="rp-warning">
            <Info />
            {t('សូមផ្ទុកបញ្ជីបន្ទប់ឡើងវិញ។', 'Refresh to load the room list.')}
          </div>
        ) : unavailable ? (
          <div className="rp-warning">
            <Info aria-hidden />
            <div>
              {short && !solo ? (
                <>
                  <b>
                    {t(
                      'ត្រូវការ ' + group + ' កន្លែងក្នុងបន្ទប់តែមួយ។',
                      'This request needs ' + group + ' spaces in one room.',
                    )}
                  </b>
                  <div>
                    {t(
                      'បន្ទប់ដែលទំនេរច្រើនបំផុតមានតែ ' + widest + ' កន្លែងប៉ុណ្ណោះ។',
                      'The most space available in any room is ' + widest + '.',
                    )}
                  </div>
                  <div className="rp-rooms">
                    {bestRooms.slice(0, 6).join(' · ')}
                    {bestRooms.length > 6 ? ' …' : ''}
                  </div>
                </>
              ) : (
                <b>
                  {solo
                    ? t(
                        'គ្មានបន្ទប់ទំនេរទាំងស្រុងសម្រាប់ស្នាក់នៅម្នាក់ឯង។',
                        'Private occupancy needs an empty room.',
                      )
                    : t(
                        'មិនមានបន្ទប់អាចទទួលអ្នកស្នាក់នៅថ្មីបានទេ។',
                        'No available rooms can take new residents.',
                      )}
                </b>
              )}
              {hr && (
                <div>
                  {t(
                    'សូមពិនិត្យចំនួនអ្នកស្នាក់នៅ ឬជ្រើសភូមិផ្សេង។',
                    'Check the group size or choose another village.',
                  )}
                </div>
              )}
            </div>
          </div>
        ) : selected ? (
          <Occupancy t={t} selected={selected} solo={solo} approve={approve} />
        ) : null}
      </div>
      {__PREVIEW__ && approve && short && group > 1 && !solo && (
        <SinglePreview key={village} rooms={open} t={t} group={group} />
      )}
      {approve && (
        <Submit busy={busy} disabled={busy || !selected}>
          {t('បញ្ជាក់', 'Confirm')} · {l('approve')}
        </Submit>
      )}
    </section>
  )
}

function Occupancy({ t, selected, solo, approve }) {
  return (
    <div className={'rp-preview ' + (solo ? 'reserved' : selected.remaining ? 'space' : 'full')}>
      <div className="rp-summary">
        <BedDouble />
        <b>{selected.number}</b>
        <span>{approve ? t('ក្រោយអនុម័ត', 'After approval') : t('បើអនុម័ត', 'If approved')}</span>
        <strong>
          {selected.usedAfter} / {selected.capacity}
        </strong>
      </div>
      <progress
        aria-label={t('ចំនួនអ្នកស្នាក់នៅក្រោយអនុម័ត', 'Occupancy after approval')}
        max={selected.capacity}
        value={selected.usedAfter}
      />
      <div className="rp-result">
        {solo ? <LockKeyhole /> : <CircleCheck />}
        {solo
          ? t(
              'បម្រុងឱ្យស្នាក់នៅម្នាក់ឯង។ មិនអាចបន្ថែមអ្នកផ្សេងបានទេ។',
              'Reserved for one resident. No further check-ins.',
            )
          : selected.remaining
            ? t(
                'អាចបន្ថែមបាន ' + selected.remaining + ' នាក់ទៀត',
                'Space for ' + selected.remaining + ' more',
              )
            : t('បន្ទប់ពេញហើយ', 'Room full')}
      </div>
    </div>
  )
}

// A read-only what-if for preview users. No form field name and no approval action.
function SinglePreview({ rooms, t, group }) {
  const [id, setId] = useState('')
  const selected = roomChoice(
    rooms.find((r) => r.id === id),
    { family: 0 },
  )
  return (
    <details className="rp-demo">
      <summary>{t('សាកល្បងជ្រើសបន្ទប់សម្រាប់ ១ នាក់', 'Try room selection for 1 person')}</summary>
      <div>
        {t(
          'សម្រាប់សាកមើលប៉ុណ្ណោះ។ សំណើដើមនៅតែមាន ' + group + ' នាក់។',
          'Preview only. The request is still for ' + group + ' people.',
        )}
      </div>
      <select
        aria-label={t('បន្ទប់សាកល្បងសម្រាប់ ១ នាក់', 'Test room for one person')}
        value={selected?.id || ''}
        onChange={(e) => setId(e.target.value)}
      >
        <option value="">{t('ជ្រើសរើសលេខបន្ទប់', 'Choose a room')}</option>
        {rooms.map((r) => (
          <option key={r.id} value={r.id}>
            {r.number} ·{' '}
            {t('ទំនេរ ' + r.free + ' កន្លែង', r.free + (r.free === 1 ? ' space free' : ' spaces free'))}
          </option>
        ))}
      </select>
      <div role="status">{selected && <Occupancy t={t} selected={selected} />}</div>
    </details>
  )
}
