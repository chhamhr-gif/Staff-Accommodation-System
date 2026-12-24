import { useState, useRef, useEffect } from 'react'
import {
  Camera,
  ImagePlus,
  X,
  RotateCcw,
  Phone,
  PhoneCall,
  UserRound,
  PenLine,
  FileUp,
  FolderLock,
  Archive,
  TriangleAlert,
  ExternalLink,
} from 'lucide-react'
import { unzipSync } from 'fflate'
import { relations } from '../server/contact.mjs'
import './profiles.css'
import { asset } from './request-art.js'
const photoPath = (id) => asset('/api/portrait/' + encodeURIComponent(id))
const limit = 18 * 1024 * 1024
const photoOf = (c, uid, slot = 0) =>
  c.d.directory?.pictures.find((p) => p.user_id === uid && p.slot === slot && !p.archived)
const memberOf = (c, stay, slot) =>
  c.d.directory?.members.find((m) => m.stay_id === stay && m.slot === slot)
const contactOf = (c, uid) => c.d.directory?.contacts.find((m) => m.user_id === uid)
const localName = (c, p) => p?.[c.km ? 'name_km' : 'name_en'] || p?.name_en || p?.name_km
function crop(source, zoom = 1, x = 50, y = 50) {
  const w = source.videoWidth || source.naturalWidth || source.width,
    h = source.videoHeight || source.naturalHeight || source.height
  if (!w || !h || w * h > 65000000) throw Error('PHOTO')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 600
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 600, 600)
  const side = Math.min(w, h) / zoom
  ctx.drawImage(source, ((w - side) * x) / 100, ((h - side) * y) / 100, side, side, 0, 0, 600, 600)
  for (const quality of [0.89, 0.76, 0.65, 0.49]) {
    const data = canvas.toDataURL('image/jpeg', quality)
    if (data.length < 710000 && data.startsWith('data:image/jpeg;base64,')) return data
  }
  throw Error('PHOTO')
}
export async function decode(file) {
  if (!file?.size || file.size > limit || /svg/i.test(file.type) || /\.svgz?$/i.test(file.name))
    throw Error('PHOTO')
  const load = async (blob) => {
    if (typeof createImageBitmap === 'function') {
      try {
        return await createImageBitmap(blob)
      } catch {}
    }
    const url = URL.createObjectURL(blob)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      return image
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  try {
    return await load(file)
  } catch {
    if (!/heic|heif/i.test(file.type + ' ' + file.name)) throw Error('PHOTO')
    const { heicTo } = await import('/heic.js')
    return load(await heicTo({ blob: file, type: 'image/jpeg', quality: 0.92 }))
  }
}
function Missing({ c }) {
  return (
    <span className="pf-missing">
      <TriangleAlert />
      {c.t('ខ្វះរូបថត', 'Missing Photo')}
    </span>
  )
}
function PhotoField({ c, prefix, existing }) {
  const { t } = c
  const [data, setData] = useState(''),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false),
    [camera, setCamera] = useState(false),
    [framing, setFraming] = useState([1, 50, 50])
  const upload = useRef(),
    capture = useRef(),
    video = useRef(),
    source = useRef(),
    stream = useRef(),
    request = useRef(0)
  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }
  function cancel() {
    request.current++
    stop()
    setCamera(false)
    setLoading(false)
  }
  useEffect(
    () => () => {
      request.current++
      stop()
      source.current?.close?.()
    },
    [],
  )
  useEffect(() => {
    const el = upload.current
    const message = loading
      ? t('កំពុងរៀបចំរូបថត', 'Processing photo')
      : camera
        ? t('ថត ឬបិទកាមេរ៉ា', 'Take a picture or close the camera')
        : error
    el.setCustomValidity(message)
  }, [loading, camera, error, c.km])
  const bad = () => {
    setError(
      t(
        'មិនអាចអានរូបថតបានទេ។ ជ្រើសរូបផ្សេងទំហំក្រោម 18 MB ឬចុចបោះបង់។',
        'Choose a readable image up to 18 MB or cancel.',
      ),
    )
  }
  function apply(src) {
    const result = crop(src)
    source.current?.close?.()
    source.current = src
    setFraming([1, 50, 50])
    setData(result)
    setError('')
  }
  async function select(e) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    cancel()
    setError('')
    setLoading(true)
    const seq = request.current
    try {
      const src = await decode(file)
      if (seq === request.current) apply(src)
      else src.close?.()
    } catch {
      if (seq === request.current) bad()
    } finally {
      if (seq === request.current) setLoading(false)
    }
  }
  async function start() {
    setError('')
    if (
      !navigator.mediaDevices?.getUserMedia ||
      (/Android|iPhone|iPad/i.test(navigator.userAgent) && 'capture' in capture.current)
    ) {
      capture.current.click()
      return
    }
    cancel()
    const seq = request.current
    setLoading(true)
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1600 } },
        audio: false,
      })
      if (seq !== request.current) return media.getTracks().forEach((t) => t.stop())
      stream.current = media
      setCamera(true)
    } catch {
      if (seq === request.current)
        setError(
          t(
            'មិនអាចបើកកាមេរ៉ា។ សូមផ្ដល់សិទ្ធិ ឬជ្រើសរូបពីឧបករណ៍។',
            'Camera unavailable. Allow access or upload a photo.',
          ),
        )
    } finally {
      if (seq === request.current) setLoading(false)
    }
  }
  useEffect(() => {
    if (camera && video.current) video.current.srcObject = stream.current
  }, [camera])
  const snap = () => {
    try {
      const v = video.current,
        frame = document.createElement('canvas')
      frame.width = v.videoWidth
      frame.height = v.videoHeight
      frame.getContext('2d').drawImage(v, 0, 0)
      apply(frame)
    } catch {
      bad()
    } finally {
      cancel()
    }
  }
  const src = data || (existing ? photoPath(existing.id) : '')
  return (
    <div className="pf-photo">
      <div className="pf-choose">
        {src ? (
          <img className="pf-shot" src={src} alt={t('រូបថត', 'Photo')} />
        ) : (
          <span className="pf-shot">
            <UserRound />
          </span>
        )}
        <div>
          {src ? (
            <strong>
              {existing && !data ? t('រូបថតបច្ចុប្បន្ន', 'Current photo') : t('រូបថតថ្មី', 'New photo')}
            </strong>
          ) : (
            <Missing c={c} />
          )}
          <div className="pf-buttons">
            <button type="button" disabled={loading || camera} onClick={start}>
              <Camera />
              {t('ថតរូប', 'Camera')}
            </button>
            <button
              type="button"
              disabled={loading || camera}
              onClick={() => upload.current.click()}
            >
              <ImagePlus />
              {t('ជ្រើសរូបថត', 'Upload photo')}
            </button>
            {data && (
              <button
                type="button"
                onClick={() => {
                  source.current?.close?.()
                  source.current = null
                  setData('')
                  setError('')
                }}
              >
                <RotateCcw />
                {t('ដូចដើម', 'Undo')}
              </button>
            )}
          </div>
          <small>
            {loading
              ? t('កំពុងរៀបចំរូបថត…', 'Processing…')
              : src
                ? 'JPG · 600 × 600'
                : t('អាចដាក់រូបថតនៅពេលក្រោយបាន។', 'You can add a photo later.')}
          </small>
        </div>
      </div>
      <input
        className="pf-file"
        ref={capture}
        aria-label={t('ថតរូបដោយកាមេរ៉ា', 'Capture photo')}
        tabIndex="-1"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={select}
      />
      <input
        className="pf-file"
        ref={upload}
        aria-label={t('ឯកសាររូបថត', 'Photo file')}
        tabIndex="-1"
        type="file"
        accept="image/*,.heic,.heif"
        onChange={select}
      />
      <input type="hidden" name={prefix + 'image'} value={data} />
      {camera && (
        <div className="pf-camera">
          <video autoPlay playsInline muted ref={video} />
          <div className="pf-buttons">
            <button type="button" onClick={snap}>
              <Camera />
              {t('ថតរូបឥឡូវ', 'Take photo')}
            </button>
          </div>
        </div>
      )}
      {(error || loading || camera) && (
        <div className="pf-buttons">
          <span role="alert">{error}</span>
          <button
            type="button"
            onClick={() => {
              cancel()
              setError('')
            }}
          >
            <X />
            {t('បោះបង់', 'Cancel')}
          </button>
        </div>
      )}
      {data && (
        <details className="pf-crop">
          <summary>{t('កែទំហំ និងទីតាំងរូបថត', 'Adjust crop')}</summary>
          {[t('ពង្រីក', 'Zoom'), t('ឆ្វេង / ស្ដាំ', 'Left / right'), t('លើ / ក្រោម', 'Up / down')].map(
            (name, i) => (
              <label key={i}>
                {name}
                <input
                  type="range"
                  min={i ? 0 : 1}
                  max={i ? 100 : 3}
                  step={i ? 1 : 0.05}
                  value={framing[i]}
                  onChange={(e) => {
                    const next = [...framing]
                    next[i] = +e.target.value
                    setFraming(next)
                    setData(crop(source.current, ...next))
                  }}
                />
              </label>
            ),
          )}
        </details>
      )}
    </div>
  )
}
export function ProfileFields({
  c,
  uid,
  prefix = 'profile_',
  slot = 0,
  stay,
  optional = false,
  couple = false,
}) {
  const { t, Input } = c
  const person = (slot ? memberOf(c, stay, slot) : contactOf(c, uid)) || {}
  const existing = uid && photoOf(c, uid, slot)
  return (
    <div className="pf-form">
      <PhotoField c={c} prefix={prefix} existing={existing} />
      {!!slot && (
        <>
          <div className="ph-controls">
            <Input
              label={t('ឈ្មោះខ្មែរ', 'Khmer name')}
              name={prefix + 'name_km'}
              optional
              value={person.name_km}
              maxLength={96}
            />
            <Input
              label={t('ឈ្មោះអង់គ្លេស', 'English name')}
              name={prefix + 'name_en'}
              optional
              value={person.name_en}
              maxLength={96}
            />
          </div>
          <small>{t('សូមបញ្ចូលឈ្មោះយ៉ាងហោចណាស់មួយភាសា។', 'Enter a name in at least one language.')}</small>
          <Input
            label={t('ទំនាក់ទំនងគ្រួសារ', 'Family relationship')}
            name={prefix + 'relation'}
            value={person.relation}
            empty
            opts={c.choices(relations).filter((r) => !couple || ['husband', 'wife'].includes(r.id))}
          />
        </>
      )}
      <div className="ph-controls">
        <Input
          label={t('លេខទូរស័ព្ទ', 'Contact Number') + (optional ? t(' (បើមាន)', ' (optional)') : '')}
          name={prefix + 'phone'}
          type="tel"
          autoComplete="off"
          maxLength={40}
          value={person.phone}
          optional={optional}
        />
        <Input
          label={
            t('លេខទំនាក់ទំនងបន្ទាន់', 'Emergency Contact Number') +
            (slot || optional ? t(' (បើមាន)', ' (optional)') : '')
          }
          name={prefix + 'emergency'}
          type="tel"
          maxLength={40}
          autoComplete="off"
          value={person.emergency}
          optional={!!slot || optional}
        />
      </div>
    </div>
  )
}
export function readProfile(values, prefix = 'profile_') {
  return Object.fromEntries(
    ['phone', 'emergency', 'image', 'name_km', 'name_en', 'relation'].map((k) => [
      k,
      values[prefix + k] || '',
    ]),
  )
}
function Portrait({ p, label, small = false }) {
  const thumb = p ? (
    <img className="pf-avatar" alt={label} src={photoPath(p.id)} loading="lazy" />
  ) : (
    <span className="pf-avatar">
      <UserRound />
    </span>
  )
  return small || !p ? (
    thumb
  ) : (
    <a className="pf-zoom" href={photoPath(p.id)} rel="noreferrer" target="_blank">
      {thumb}
    </a>
  )
}
export function Household({ c, s, compact = false }) {
  if (!c.hr || !c.d.directory) return null
  const u = c.users[s.user_id]
  if (!u) return null
  const { t } = c
  return (
    <span className={'pf-house' + (compact ? ' compact' : '')}>
      {Array.from({ length: 1 + s.family }, (_, slot) => {
        const p = photoOf(c, u.id, slot),
          person = slot ? memberOf(c, s.id, slot) : contactOf(c, u.id)
        const name = slot
          ? localName(c, person) || t('សមាជិកគ្រួសារ ', 'Family member ') + slot
          : u.name
        const role = slot
          ? relations[person?.relation]?.[c.km ? 0 : 1] || t('គ្រួសារ', 'Family')
          : u.emp
        const phone = (n, isEmergency = false) => (
          <a href={'tel:' + n} className="pf-phone">
            <span>
              {isEmergency ? <PhoneCall /> : <Phone />}
              {isEmergency ? t('លេខបន្ទាន់', 'Emergency') : t('ទូរស័ព្ទ', 'Phone')}
            </span>{' '}
            {n}
          </a>
        )
        return (
          <span className="pf-member" key={slot}>
            <Portrait p={p} label={name} small={compact} />
            <span className="pf-bio">
              <span className="pf-name">
                <b>{name}</b> <small>{role}</small>
              </span>
              {!p && <Missing c={c} />}
              {person?.phone ? (
                compact ? (
                  <span className="pf-number">{person.phone}</span>
                ) : (
                  phone(person.phone)
                )
              ) : (
                !compact && <small>{t('មិនទាន់មានលេខទូរស័ព្ទ', 'No phone on file')}</small>
              )}
              {!compact && person?.emergency && phone(person.emergency, true)}
              {!compact && (
                <button
                  type="button"
                  className="go pf-edit"
                  onClick={() => c.openModal('residentEdit', { user_id: u.id, stay: s, slot })}
                >
                  <PenLine />
                  {t('កែព័ត៌មាន និងរូបថត', 'Edit details & photo')}
                </button>
              )}
            </span>
          </span>
        )
      })}
    </span>
  )
}
export function ResidentEdit({ c, Pop }) {
  const { t, busy, Submit, modal, users } = c
  const { user_id, stay, slot } = modal.x
  const employee = users[user_id]
  const room = c.rooms[stay.room_id]
  const submit = (form) => {
    const person = readProfile(Object.fromEntries(new FormData(form)))
    c.run(() => c.api('residentEdit', { ...person, uid: user_id, stay_id: stay.id, slot }))
  }
  return (
    <Pop
      c={c}
      title={t('កែព័ត៌មាន និងរូបថត', 'Edit details & photo') + ' · ' + room.number}
      submit={submit}
    >
      <div className="ph-summary">
        {employee.emp} · {employee.name}{' '}
        {slot ? ' / ' + t('សមាជិកគ្រួសារ ', 'Family member ') + slot : ''}
      </div>
      <ProfileFields
        c={c}
        uid={user_id}
        stay={stay.id}
        slot={slot}
        couple={room.kind === 'couple'}
      />
      <div className="actions">
        <button className="secondary" type="button" onClick={() => c.openModal('room', room)}>
          {t('ត្រឡប់ទៅបន្ទប់', 'Back to room')}
        </button>
        <Submit busy={busy}>{t('រក្សាទុក', 'Save')}</Submit>
      </div>
    </Pop>
  )
}
export function ArchiveList({ c, uid }) {
  if (!c.hr) return null
  const list = c.d.directory?.pictures.filter((p) => p.user_id === uid && p.archived)
  const { t } = c
  if (!list?.length) return null
  return (
    <div className="pf-archive">
      <h3>
        <Archive /> {t('រូបថតក្នុងបណ្ណសារ', 'Archived Photos')} · {list.length}
      </h3>
      <div>
        {list.map((p) => {
          const stay = c.d.stays.find((s) => s.id === p.stay_id)
          const name = p.slot ? localName(c, memberOf(c, p.stay_id, p.slot)) : c.users[uid]?.name
          return (
            <figure key={p.id}>
              <Portrait p={p} label={name} />
              <figcaption>
                <b>{name}</b>
                <small>
                  {c.rooms[stay?.room_id]?.number || '—'} ·{' '}
                  {p.reason === 'checkout'
                    ? t('បានចាកចេញ', 'Checked out')
                    : t('បានប្ដូររូប', 'Replaced')}
                </small>
                <small>{c.date(p.archived, true)}</small>
              </figcaption>
            </figure>
          )
        })}
      </div>
    </div>
  )
}
export function BulkPhotos({ c }) {
  const { d, t } = c
  const [list, update] = useState([]),
    [message, info] = useState(''),
    [reading, read] = useState(false)
  const disabled = reading || c.busy
  const ready = list.filter((x) => x.status === 'ready')
  const messages = {
    ready: t('រួចរាល់', 'Ready'),
    duplicate: t('ឈ្មោះស្ទួន', 'Duplicate match'),
    missing: t('រកមិនឃើញអត្តលេខ', 'No match'),
    exists: t('មានរូបរួចហើយ', 'Photo exists'),
    saved: t('រក្សាទុករួច', 'Saved'),
    error: t('បញ្ចូលមិនបាន', 'Failed'),
  }
  async function choose(e) {
    const files = Array.from(e.target.files)
    e.target.value = ''
    if (!files.length) return
    read(true)
    update([])
    info('')
    try {
      const pics = []
      let total = 0
      const add = (file) => {
        if (file.size > limit || (total += file.size) > 120 * 1024 * 1024 || pics.length >= 200)
          throw Error()
        pics.push(file)
      }
      for (const file of files) {
        if (/\.zip$/i.test(file.name)) {
          if (file.size > 120 * 1024 * 1024) throw Error()
          let uncompressed = total,
            n = pics.length
          const images = unzipSync(new Uint8Array(await file.arrayBuffer()), {
            filter: (f) => {
              if (
                !/\.(jpe?g|png|webp|heic|heif|avif|bmp|gif)$/i.test(f.name) ||
                f.name.startsWith('__MACOSX/')
              )
                return false
              if (
                ++n > 200 ||
                f.originalSize > limit ||
                (uncompressed += f.originalSize) > 120 * 1024 * 1024
              )
                throw Error()
              return true
            },
          })
          for (const [name, data] of Object.entries(images))
            add(new File([data], name.split(/[\\\/]/).pop()))
        } else add(file)
      }
      if (!pics.length) throw Error()
      const prepared = pics.map((file) => {
        const filename = file.name.toLowerCase(),
          code = filename.replace(/\.[^.]+$/, '')
        const found = d.users.filter(
          (u) =>
            u.active &&
            (u.emp.toLowerCase() === code ||
              contactOf(c, u.id)?.expected_file?.toLowerCase() === filename),
        )
        const user = found.length === 1 ? found[0] : null
        const stay = user && d.stays.find((s) => s.user_id === user.id && !s.departure)
        return {
          file,
          user,
          stay,
          status:
            found.length > 1
              ? 'duplicate'
              : !user
                ? 'missing'
                : photoOf(c, user.id)
                  ? 'exists'
                  : 'ready',
        }
      })
      for (const x of prepared)
        if (x.user && prepared.filter((y) => y.user === x.user).length > 1) x.status = 'duplicate'
      update(prepared)
    } catch {
      info(
        t(
          'ពិនិត្យឯកសារ។ អតិបរមា ២០០ រូប 18 MB ក្នុងមួយរូប និង 120 MB សរុប។',
          'Check files. Maximum 200 photos, 18 MB each, 120 MB total.',
        ),
      )
    } finally {
      read(false)
    }
  }
  async function save() {
    await c.run(async () => {
      let n = 0
      for (const x of ready) {
        let bitmap
        try {
          bitmap = await decode(x.file)
          await c.api('bulkPortrait', {
            uid: x.user.id,
            stay_id: x.stay?.id || '',
            image: crop(bitmap),
          })
          x.status = 'saved'
        } catch (e) {
          x.status = 'error'
          if (e.message === 'AUTH') throw e
        } finally {
          bitmap?.close?.()
          update([...list])
          info(++n + ' / ' + ready.length)
        }
      }
    }, 'stay')
  }
  return (
    <section className="import-card pf-bulk">
      <h2>
        <FileUp />
        {t('នាំចូលរូបថតបុគ្គលិក', 'Import employee photos')}
      </h2>
      <p>
        {t(
          'ក្រោយនាំចូលបុគ្គលិក សូមជ្រើសរូបថត ឬ ZIP។ ប្រើអត្តលេខជាឈ្មោះឯកសារ ដូចជា TEST-001.jpg ឬឈ្មោះក្នុងជួរឈរ Photo File។ ប្រព័ន្ធរំលងរូបដែលមានស្រាប់។',
          'After importing employees, select images or a ZIP. Use the Employee ID as the filename, such as TEST-001.jpg, or match the Photo File column. Existing photos are skipped.',
        )}
      </p>
      <input
        type="file"
        disabled={disabled}
        accept="image/*,.heic,.heif,.zip"
        aria-label={t('ជ្រើសរូប ឬ ZIP', 'Choose photos or ZIP')}
        multiple
        onChange={choose}
      />
      {!!list.length && (
        <>
          <div className="pf-batch">
            {list.map(({ file, user, status }, i) => (
              <div key={i}>
                <span>{file.name}</span>
                <b>{user ? user.emp + ' · ' + user.name : '—'}</b>
                <span>{messages[status]}</span>
              </div>
            ))}
          </div>
          <div className="actions">
            <button
              className="primary"
              type="button"
              disabled={!ready.length || disabled}
              onClick={save}
            >
              {t('បញ្ជាក់ការបញ្ចូលរូបថត', 'Confirm photo import')} · {ready.length}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() => {
                update([])
                info('')
              }}
            >
              {t('បិទ', 'Close')}
            </button>
          </div>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  )
}
export function ProfileSync({ c }) {
  const { t, d, Card, openModal } = c
  const sync = d.sync?.profiles
  if (!sync) return null
  return (
    <Card title={t('រូបថត និងលេខទំនាក់ទំនងអ្នកស្នាក់នៅ', 'Resident photos & contacts')} cls="pf-sync">
      <div className="pf-title">
        <FolderLock />
        <b>Staff Accommodation Doc</b>
        <span>
          {sync.time
            ? t('បានភ្ជាប់', 'Connected')
            : sync.enabled
              ? t('រង់ចាំការអនុញ្ញាត', 'Waiting for authorization')
              : t('មិនទាន់ភ្ជាប់', 'Not connected')}
        </span>
      </div>
      <p>
        {t(
          'សម្រាប់តែ HR។ កូដចម្លងព័ត៌មានទៅ Google Sheets និងរូបថតទៅ Google Drive រៀងរាល់ ១៥ នាទី។ សូមរក្សាថត ឯកសារ និងកូដជាឯកជន។',
          'For HR only. Copy profiles to Google Sheets and photos to Drive every 15 minutes. Keep the folder, files and script private.',
        )}
      </p>
      {sync.time && (
        <p>
          {t('ចម្លងចុងក្រោយ', 'Last synced')} ·{' '}
          {new Date(+sync.time).toLocaleString(c.km ? 'km-KH' : 'en-GB', {
            timeZone: 'Asia/Phnom_Penh',
          })}
        </p>
      )}
      <div className="actions">
        {sync.folder && (
          <a
            className="go"
            href={'https://drive.google.com/drive/folders/' + sync.folder}
            rel="noreferrer"
            target="_blank"
          >
            <ExternalLink />
            Google Drive
          </a>
        )}
        {sync.sheet && (
          <a
            className="go"
            href={'https://docs.google.com/spreadsheets/d/' + sync.sheet}
            rel="noreferrer"
            target="_blank"
          >
            <ExternalLink />
            Google Sheets
          </a>
        )}
      </div>
      {sync.folder ? (
        <>
          <ol>
            <li>
              {t('បង្កើត និងចម្លងកូដឯកជនខាងក្រោម។', 'Generate and copy the private script below.')}
            </li>
            <li>
              {t('ប្រើគណនីម្ចាស់ថត បើក', 'As folder owner, open')}{' '}
              <a
                target="_blank"
                rel="noreferrer"
                href="https://script.google.com/home/projects/create"
              >
                Google Apps Script
              </a>
              {t(' រួចបិទភ្ជាប់កូដជំនួសកូដដើម។', ' and replace the starter code.')}
            </li>
            <li>
              {t(
                'ចុច Save ជ្រើស install រួច Run។ ពិនិត្យ និងផ្ដល់សិទ្ធិក្នុង Google បន្ទាប់មកចុចភ្ជាប់ទិន្នន័យឡើងវិញ។',
                'Save, select install, then click Run. Review and authorize in Google, then refresh this page.',
              )}
            </li>
          </ol>
          <div className="actions">
            <button
              type="button"
              className="primary"
              disabled={c.busy}
              onClick={() => openModal('connect', { profiles: true })}
            >
              {sync.enabled
                ? t('បង្កើតកូដថ្មី', 'Replace resident script')
                : t('បង្កើតកូដឯកជនសម្រាប់អ្នកស្នាក់នៅ', 'Generate resident script')}
            </button>
            {sync.enabled && (
              <button
                type="button"
                className="secondary"
                onClick={() => openModal('disconnect', { profiles: true })}
              >
                {t('ផ្ដាច់ការភ្ជាប់', 'Disconnect')}
              </button>
            )}
          </div>
        </>
      ) : (
        <p>{t('មិនទាន់កំណត់ថត Google Drive។', 'Google Drive folder not configured.')}</p>
      )}
    </Card>
  )
}
