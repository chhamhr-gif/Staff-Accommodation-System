import { useEffect, useState, useRef, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LayoutDashboard,
  LayoutGrid,
  BedDouble,
  Users,
  ClipboardCheck,
  ArrowRightLeft,
  Wrench,
  KeyRound,
  Package,
  ChartNoAxesCombined,
  LogOut,
  House,
  ArrowRight,
  ChevronRight,
  X,
  Plus,
  Search,
  Eye,
  EyeOff,
  LockKeyhole,
  UserRound,
  UserPlus,
  RefreshCw,
  CircleHelp,
  ArrowDownToLine,
  Camera,
  Copy,
  Check,
  CalendarDays,
  Cloud,
  FileSpreadsheet,
  ArrowUpRight,
  Image,
  History,
  UserCheck,
  DoorOpen,
  PenLine,
  ShieldCheck,
  PanelLeft,
} from 'lucide-react'
import { credential } from '../server/password.mjs'
import './style.css'
let km = localStorage.lang !== 'en'
const t = (k, e) => (km ? k : e)
const labels = {
  user: ['បានបង្កើតគណនី', 'Account created'],
  request: ['សំណើថ្មី', 'Request submitted'],
  connect: ['ភ្ជាប់ទិន្នន័យ', 'Connect data'],
  disconnect: ['ផ្ដាច់ទិន្នន័យ', 'Disconnect data'],
  access: ['សិទ្ធិប្រើប្រាស់', 'Account access'],
  key: ['សោបន្ទប់', 'Room key'],
  INACTIVE: ['គណនីត្រូវបានផ្អាក។', 'This account is disabled.'],
  home: ['ផ្ទាំងសង្ខេប', 'Dashboard'],
  rooms: ['គ្រប់គ្រងបន្ទប់', 'Rooms'],
  residents: ['អ្នកស្នាក់នៅ', 'Residents'],
  users: ['គណនីបុគ្គលិក', 'Staff accounts'],
  requests: ['សំណើ', 'Requests'],
  keys: ['គ្រប់គ្រងសោ', 'Room keys'],
  inventory: ['សម្ភារៈក្នុងបន្ទប់', 'Inventory'],
  reports: ['របាយការណ៍', 'Reports'],
  sync: ['ទិន្នន័យ និងរូបភាព', 'Data & photos'],
  account: ['គណនីរបស់ខ្ញុំ', 'My account'],
  menu: ['ម៉ឺនុយមេ', 'Main menu'],
  staff: ['បុគ្គលិក', 'Staff'],
  tech: ['ជាងជួសជុល', 'Technician'],
  officer: ['មន្ត្រី HR', 'HR Officer'],
  admin: ['ប្រធាន HR', 'HR Manager'],
  shared: ['បន្ទប់រួម', 'Shared'],
  family: ['គ្រួសារ', 'Family'],
  men: ['បុរស', 'Men'],
  women: ['ស្ត្រី', 'Women'],
  single: ['បន្ទប់ឯកជន', 'Single'],
  checkin: ['ចូលស្នាក់នៅ', 'Check-in'],
  checkout: ['ចាកចេញ', 'Check-out'],
  transfer: ['ផ្លាស់បន្ទប់', 'Transfer'],
  repair: ['ជួសជុល', 'Repair'],
  replace: ['ប្តូរសម្ភារៈ', 'Replace item'],
  good: ['ល្អ', 'Good'],
  damaged: ['ខូច', 'Damaged'],
  replaced: ['បានប្តូរ', 'Replaced'],
  issued: ['បានប្រគល់', 'Issued'],
  returned: ['បានសង', 'Returned'],
  lost: ['បាត់', 'Lost'],
  pending: ['រង់ចាំពិនិត្យ', 'Pending'],
  reviewed: ['រង់ចាំអនុម័ត', 'Reviewed'],
  rejected: ['បានបដិសេធ', 'Rejected'],
  assigned: ['បានចាត់តាំង', 'Assigned'],
  working: ['កំពុងជួសជុល', 'In progress'],
  done: ['រង់ចាំបញ្ជាក់', 'Awaiting confirmation'],
  closed: ['បានបិទ', 'Closed'],
  cancelled: ['បានលុបចោល', 'Cancelled'],
  review: ['ពិនិត្យ និងទទួល', 'Mark as reviewed'],
  approve: ['អនុម័ត', 'Approve'],
  reject: ['បដិសេធ', 'Reject'],
  accept: ['ទទួលការងារ', 'Accept job'],
  complete: ['ជួសជុលរួច', 'Complete repair'],
  close: ['បញ្ជាក់ និងបិទ', 'Confirm & close'],
  reopen: ['បើកសំណើឡើងវិញ', 'Reopen'],
  cancel: ['លុបចោលសំណើ', 'Cancel request'],
  username: ['ឈ្មោះអ្នកប្រើ', 'Username'],
  password: ['ពាក្យសម្ងាត់', 'Password'],
  newpw: ['ពាក្យសម្ងាត់ថ្មី', 'New password'],
  name: ['ឈ្មោះពេញ', 'Full name'],
  emp: ['អត្តលេខបុគ្គលិក', 'Employee ID'],
  dept: ['នាយកដ្ឋាន', 'Department'],
  unit: ['អង្គភាព', 'Business unit'],
  role: ['តួនាទី', 'Role'],
  village: ['ភូមិ', 'Village'],
  building: ['អគារ', 'Building'],
  number: ['លេខបន្ទប់', 'Room number'],
  room: ['បន្ទប់', 'Room'],
  category: ['ប្រភេទបន្ទប់', 'Room type'],
  capacity: ['ចំណុះ', 'Capacity'],
  free: ['កន្លែងទំនេរ', 'Free spaces'],
  occupied: ['អ្នកស្នាក់នៅ', 'Residents'],
  offline: ['ផ្អាកប្រើ', 'Offline'],
  active: ['កំពុងប្រើ', 'Active'],
  inactive: ['បានផ្អាក', 'Disabled'],
  status: ['ស្ថានភាព', 'Status'],
  item: ['ឈ្មោះសម្ភារៈ', 'Item'],
  qty: ['បរិមាណ', 'Quantity'],
  cond: ['លក្ខខណ្ឌ', 'Condition'],
  before: ['មុនជួសជុល', 'Before repair'],
  after: ['ក្រោយជួសជុល', 'After repair'],
  tag: ['លេខសោ', 'Key number'],
  familyCount: ['សមាជិកគ្រួសារបន្ថែម', 'Additional family members'],
  detail: ['សេចក្តីលម្អិត', 'Description'],
  notes: ['កំណត់សម្គាល់', 'Notes'],
  submit: ['ផ្ញើសំណើ', 'Submit request'],
  newRequest: ['សំណើថ្មី', 'New request'],
  addRoom: ['បន្ថែមបន្ទប់', 'Add room'],
  addUser: ['បង្កើតគណនី', 'Create account'],
  reset: ['កំណត់ពាក្យសម្ងាត់ឡើងវិញ', 'Reset password'],
  addKey: ['ប្រគល់សោ', 'Issue key'],
  addItem: ['បន្ថែមសម្ភារៈ', 'Add item'],
  save: ['រក្សាទុក', 'Save'],
  signout: ['ចាកចេញពីគណនី', 'Sign out'],
  passwordChange: ['ប្តូរពាក្យសម្ងាត់', 'Change password'],
  LOGIN: ['ឈ្មោះអ្នកប្រើ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។', 'Incorrect username or password.'],
  AUTH: ['សូមចូលគណនីម្តងទៀត។', 'Please sign in again.'],
  EXPIRED: ['ពាក្យសម្ងាត់បណ្ដោះអាសន្នផុតកំណត់។ សូមទាក់ទង HR។', 'Temporary password expired. Contact HR.'],
  DENIED: ['អ្នកគ្មានសិទ្ធិធ្វើប្រតិបត្តិការនេះទេ។', 'You do not have permission for this action.'],
  INVALID: ['សូមពិនិត្យព័ត៌មានដែលបានបញ្ចូល។', 'Check the fields and try again.'],
  STALE: ['ទិន្នន័យបានផ្លាស់ប្តូរ។ សូមផ្ទុកឡើងវិញ។', 'Record changed. Refresh and try again.'],
  FULL: ['បន្ទប់នេះមិនមានកន្លែងគ្រប់គ្រាន់ទេ។ សូមជ្រើសរើសបន្ទប់ផ្សេង។', 'Insufficient space. Choose another room.'],
  KEY_PENDING: ['សូមកត់ត្រាការសងសោ ឬបាត់សោជាមុន។', 'Record the key as returned or lost first.'],
  DUPLICATE: ['ទិន្នន័យស្ទួន ឬមានសំណើកំពុងរង់ចាំ។', 'Record already exists or a move is pending.'],
  SLOW: ['សូមព្យាយាមម្តងទៀតក្នុង ១០ នាទី។', 'Too many attempts. Try again in 10 minutes.'],
  STAY: ['សូមពិនិត្យបន្ទប់បច្ចុប្បន្ន និងបន្ទប់ថ្មី។', 'Check current housing and destination room.'],
  PHOTO: ['សូមជ្រើសរើសរូបភាពត្រឹមត្រូវ។', 'Choose a valid photo.'],
  ERROR: ['មិនអាចរក្សាទុក ឬទាញទិន្នន័យបាន។ សូមសាកល្បងម្តងទៀត។', 'Unable to load or save. Please try again.'],
  SAME: ['សូមជ្រើសពាក្យសម្ងាត់ថ្មីខុសពីមុន។', 'Choose a different password.'],
  MATCH: ['ពាក្យសម្ងាត់មិនដូចគ្នា។', 'Passwords do not match.'],
  SAVED: ['បានរក្សាទុក។', 'Saved.'],
  CHANGED: ['បានប្តូរពាក្យសម្ងាត់។ សូមចូលម្តងទៀត។', 'Password changed. Sign in again.'],
}
const l = (k) => labels[k]?.[km ? 0 : 1] || k
const ico = {
  home: LayoutDashboard,
  menu: LayoutGrid,
  rooms: BedDouble,
  residents: Users,
  users: UserCheck,
  requests: ClipboardCheck,
  keys: KeyRound,
  inventory: Package,
  reports: ChartNoAxesCombined,
  sync: Cloud,
  account: UserRound,
  checkin: House,
  checkout: DoorOpen,
  transfer: ArrowRightLeft,
  repair: Wrench,
  replace: Package,
}
const open = (r) => !['closed', 'rejected', 'cancelled'].includes(r.state)
function date(v, short = false) {
  if (!v) return '—'
  const d = v instanceof Date ? v : new Date(typeof v === 'number' ? v : v.replace(' ', 'T') + 'Z')
  return d.toLocaleString(km ? 'km-KH' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(short ? {} : { hour: '2-digit', minute: '2-digit' }),
    timeZone: 'Asia/Phnom_Penh',
  })
}
async function api(op, data) {
  const res = await fetch(
    '/api/' + op,
    data
      ? {
          method: 'POST',
          headers: { 'X-Staff-App': '1', 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      : { cache: 'no-store' },
  )
  const r = await res.json()
  if (!res.ok) throw Error(r.error || 'ERROR')
  return r
}
function Lang({ toggle }) {
  return (
    <div className="lang">
      <button type="button" lang="km" aria-pressed={km} onClick={() => toggle(true)}>
        ខ្មែរ
      </button>
      <button lang="en" type="button" aria-pressed={!km} onClick={() => toggle(false)}>
        English
      </button>
    </div>
  )
}
function Logo() {
  return <img className="logo" src="/logo.png" alt="Kirirom Paradise" />
}
function Title() {
  return (
    <div className="brandtext">
      {t('កម្មវិធីគ្រប់គ្រងបន្ទប់ស្នាក់នៅបុគ្គលិក', 'Staff Accommodation')}{' '}
      <strong>{t('ឋានសួគ៌គីរីរម្យ', 'System')}</strong>
    </div>
  )
}
function Input({
  name,
  label,
  opts,
  optional = false,
  value,
  first,
  empty = false,
  area,
  type = 'text',
  ...attr
}) {
  const [show, set] = useState(false)
  const props = { name, required: !optional, defaultValue: value ?? '', ...attr }
  return (
    <label className="field">
      <span>{label || l(name)}</span>
      {opts ? (
        <select {...props}>
          {(first || empty) && <option value="">{first || t('ជ្រើសរើស', 'Choose')}</option>}
          {opts.map((v) => (
            <option key={v.id ?? v} value={v.id ?? v}>
              {v.label ?? l(v)}
            </option>
          ))}
        </select>
      ) : area ? (
        <textarea maxLength="500" rows="3" {...props} />
      ) : (
        <div className="control">
          {type === 'password' ? <LockKeyhole /> : name === 'username' ? <UserRound /> : null}
          <input maxLength={type === 'password' ? 160 : 96} {...props} type={show ? 'text' : type} />
          {type === 'password' && (
            <button
              type="button"
              className="icon"
              aria-label={t('បង្ហាញពាក្យសម្ងាត់', 'Show password')}
              aria-pressed={show}
              onClick={() => set(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          )}
        </div>
      )}
    </label>
  )
}
function Submit({ children, busy = false, icon = Check, ...props }) {
  const I = busy ? RefreshCw : icon
  return (
    <button disabled={busy} className="primary" {...props}>
      {children || l('save')}
      <I className={busy ? 'spin' : ''} />
    </button>
  )
}
function PasswordFields({ initial = false }) {
  return (
    <>
      <Input
        type="password"
        autoComplete="current-password"
        name="current"
        label={
          initial
            ? t('ពាក្យសម្ងាត់បណ្ដោះអាសន្ន', 'Temporary password')
            : t('ពាក្យសម្ងាត់បច្ចុប្បន្ន', 'Current password')
        }
      />
      <Input
        type="password"
        name="newpw"
        autoComplete="new-password"
        minLength={12}
        placeholder={t('យ៉ាងតិច ១២ តួអក្សរ', 'At least 12 characters')}
      />
      <Input
        name="again"
        type="password"
        label={t('បញ្ជាក់ពាក្យសម្ងាត់ថ្មី', 'Confirm new password')}
        autoComplete="new-password"
        minLength={12}
      />
    </>
  )
}
async function changePw(b, username) {
  if (b.newpw !== b.again) throw Error('MATCH')
  return api('password', {
    old: await credential(username, b.current),
    proof: await credential(username, b.newpw),
  })
}
function Notice({ msg }) {
  return msg ? (
    <div role="alert" className={'notice ' + (['SAVED', 'CHANGED'].includes(msg) ? 'ok' : '')}>
      {l(labels[msg] ? msg : 'ERROR')}
    </div>
  ) : null
}
function Login({ data, toggle, doIt, busy, msg, clear }) {
  const reset = data?.reset
  const [help, setHelp] = useState(false)
  function sign(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    doIt(
      async () => {
        if (reset) return changePw(f, data.me.username)
        return api('login', { username: f.username, proof: await credential(f.username, f.password) })
      },
      reset ? 'changed' : 'login',
    )
  }
  return (
    <main className="signin">
      <div className="mast">
        <Logo />
        <Lang toggle={toggle} />
      </div>
      <h1>
        <Title />
      </h1>
      <form className="login" onSubmit={sign}>
        <h2>
          <span className="blockicon">
            <KeyRound />
          </span>
          {reset ? l('passwordChange') : t('ចូលប្រើគណនី', 'Sign in')}
        </h2>
        <p>
          {reset
            ? t('សូមបង្កើតពាក្យសម្ងាត់ផ្ទាល់ខ្លួន មុនចូលប្រើកម្មវិធី។', 'Create your own password before using the app.')
            : t(
                'ប្រើឈ្មោះអ្នកប្រើ និងពាក្យសម្ងាត់ដែល HR ផ្តល់ជូន។',
                'Use the username and password provided by HR.',
              )}
        </p>
        {reset ? (
          <PasswordFields initial />
        ) : (
          <>
            <Input
              name="username"
              autoComplete="username"
              spellCheck="false"
              autoCapitalize="none"
              placeholder={t('បញ្ចូលឈ្មោះអ្នកប្រើ', 'Enter your username')}
            />
            <Input
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder={t('បញ្ចូលពាក្យសម្ងាត់', 'Enter your password')}
            />
          </>
        )}
        <Notice msg={msg} />
        <Submit busy={busy} icon={ArrowRight}>
          {reset ? l('passwordChange') : t('ចូលប្រើ', 'Sign in')}
        </Submit>
        {reset ? (
          <button type="button" onClick={clear} className="help">
            {l('signout')}
          </button>
        ) : (
          <button type="button" className="help" onClick={() => setHelp(!help)}>
            <CircleHelp />
            {t('ភ្លេចពាក្យសម្ងាត់? សូមទាក់ទង HR។', 'Forgot your password? Contact HR.')}
          </button>
        )}
        {help && (
          <small>
            {t(
              'សូមផ្តល់អត្តលេខបុគ្គលិកដល់ផ្នែក HR ដើម្បីស្នើសុំពាក្យសម្ងាត់បណ្ដោះអាសន្នថ្មី។',
              'Give your employee ID to HR to request a new temporary password.',
            )}
          </small>
        )}
      </form>
    </main>
  )
}
const hrRoles = ['admin', 'officer']
function Avatar({ me }) {
  return (
    <span className="avatar">
      {me.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()}
    </span>
  )
}
function Go({ onClick, children }) {
  return (
    <button className="go" onClick={onClick}>
      {children || t('មើលទាំងអស់', 'View all')} <ChevronRight />
    </button>
  )
}
function Badge({ v }) {
  return <span className={'badge ' + v}>{l(v)}</span>
}
function Empty({ children }) {
  return (
    <div className="empty">
      <House />
      {children || t('មិនទាន់មានទិន្នន័យ', 'No records yet')}
    </div>
  )
}
function Card({ title, right, children, cls = '' }) {
  return (
    <section className={'card ' + cls}>
      {title && (
        <div className="row title">
          <h3>{title}</h3>
          {right}
        </div>
      )}
      {children}
    </section>
  )
}
function Button({ icon: Icon = Plus, children, ...other }) {
  return (
    <button className="secondary" {...other}>
      <Icon />
      {children}
    </button>
  )
}
const rows = (a) => Object.fromEntries(a.map((v) => [v.id, v]))
function Dashboard({ ctx: c }) {
  const {
    d,
    hr,
    admin,
    go,
    setFilter,
    openModal,
    roomLabel,
    me,
    stay,
    pending,
    active,
    allCap,
    used,
    free,
  } = c
  const villages = Array.from(new Set(active.map((r) => r.village))).map((v) => {
    const subset = active.filter((r) => r.village === v)
    return {
      v,
      n: subset.length,
      cap: subset.reduce((a, r) => a + r.capacity, 0),
      used: subset.reduce((a, r) => a + r.used, 0),
    }
  })
  const percent = allCap ? Math.round((100 * used) / allCap) : 0
  const metrics = [
    [
      'rooms',
      d.rooms.length,
      BedDouble,
      villages.length + ' ' + t('ភូមិ', villages.length === 1 ? 'village' : 'villages'),
    ],
    [
      'occupied',
      used,
      Users,
      allCap + ' ' + t('កន្លែងសរុប', allCap === 1 ? 'total space' : 'total spaces'),
    ],
    ['free', free, House, t('អាចចូលស្នាក់នៅ', 'Available now')],
    ['requests', pending.length, ClipboardCheck, t('កំពុងដំណើរការ', 'Open')],
  ]
  return (
    <>
      <div className="banner">
        <span>KIRIROM PARADISE RESORT</span>
        <h2>
          {t('សួស្តី ', 'Hello, ')}
          {me.name}
        </h2>
        <p>{hr ? t('ស្ថានភាពបន្ទប់ស្នាក់នៅថ្ងៃនេះ', "Today's accommodation overview") : l(me.role)}</p>
      </div>
      {hr ? (
        <>
          <div className="metrics">
            {metrics.map(([label, value, I, s], i) => (
              <button
                key={label}
                onClick={() => {
                  go(['rooms', 'residents', 'rooms', 'requests'][i])
                  if (i === 2) setFilter('free')
                  if (i === 3) setFilter('open')
                }}
              >
                <span className={'blockicon c' + i}>
                  <I />
                </span>
                <span>{l(label)}</span>
                <strong>{value}</strong>
                <small>{s}</small>
              </button>
            ))}
          </div>
          {!d.rooms.length && (
            <Card title={t('ចាប់ផ្តើមគ្រប់គ្រងបន្ទប់', 'Set up your accommodation')} cls="start">
              <p>
                {t(
                  'បន្ថែមបន្ទប់ បង្កើតគណនីបុគ្គលិក រួចដាក់សំណើចូលស្នាក់នៅ។',
                  'Add a room and a staff account, then submit a check-in request.',
                )}
              </p>
              <div className="actions">
                <Button onClick={() => openModal('addRoom')}>{l('addRoom')}</Button>
                {admin && (
                  <Button icon={UserPlus} onClick={() => openModal('addUser')}>
                    {l('addUser')}
                  </Button>
                )}
              </div>
            </Card>
          )}
          <div className="stats">
            <Card title={t('អត្រាស្នាក់នៅ', 'Occupancy')} right={<ChartNoAxesCombined />}>
              <div className="donut" style={{ '--p': percent + '%' }}>
                <strong>{percent}%</strong>
                <small>{t('នៃចំណុះសរុប', 'of capacity')}</small>
              </div>
              <div className="legend">
                <span>
                  {t('កំពុងនៅ', 'Occupied')} {used}
                </span>
                <span>
                  {t('ទំនេរ', 'Free')} {free}
                </span>
              </div>
            </Card>
            <Card
              title={t('ស្ថានភាពតាមភូមិ', 'Occupancy by village')}
              right={<Go onClick={() => go('rooms')} />}
            >
              {!villages.length ? (
                <Empty>{t('ភូមិនឹងបង្ហាញនៅទីនេះ ពេលបន្ថែមបន្ទប់។', 'Villages appear when you add rooms.')}</Empty>
              ) : (
                <>
                  <div className="village head">
                    <span>{l('village')}</span>
                    <span>{l('room')}</span>
                    <span>{t('អ្នកនៅ / ចំណុះ', 'In use / Total')}</span>
                    <span>{t('ទំនេរ', 'Free')}</span>
                  </div>
                  {villages.map(({ v, n, used, cap }, i) => (
                    <button
                      key={v}
                      className="village"
                      onClick={() => {
                        go('rooms')
                        c.setVillage(v)
                      }}
                    >
                      <b>
                        <span className={'blockicon c' + (i % 4)}>
                          <House />
                        </span>
                        {v}
                      </b>
                      <span>{n}</span>
                      <span className="gauge">
                        <i>
                          <i
                            style={{
                              width: (100 * used) / cap + '%',
                              background: used >= cap ? '#dd867d' : '',
                            }}
                          />
                        </i>
                        {used} / {cap}
                      </span>
                      <span className="count">{cap - used}</span>
                      <ChevronRight />
                    </button>
                  ))}
                </>
              )}
            </Card>
          </div>
        </>
      ) : (
        <Card title={t('បន្ទប់របស់ខ្ញុំ', 'My room')} cls="myroom">
          {stay ? (
            <>
              <h2>{roomLabel(stay.room_id)}</h2>
              <p>
                {l('checkin')} · {date(stay.arrival, true)}
              </p>
            </>
          ) : (
            <p>{t('មិនទាន់បានកំណត់បន្ទប់', 'No room assigned yet')}</p>
          )}
          <div className="actions">
            {(stay ? ['repair', 'replace', 'transfer', 'checkout'] : ['checkin']).map((type) => (
              <Button key={type} icon={ico[type]} onClick={() => openModal('newRequest', { type })}>
                {l(type)}
              </Button>
            ))}
          </div>
        </Card>
      )}
      <Card
        title={t('សំណើកំពុងដំណើរការ', 'Open requests') + '  ·  ' + pending.length}
        right={<Go onClick={() => go('requests')} />}
      >
        <RequestList list={pending.slice(0, 5)} ctx={c} />
      </Card>
    </>
  )
}
function RequestList({ list, ctx: c }) {
  if (!list.length) return <Empty>{t('មិនទាន់មានសំណើ', 'No requests to show')}</Empty>
  return list.map((r) => {
    const I = ico[r.type]
    return (
      <button className="record req" key={r.id} onClick={() => c.openModal('decision', r)}>
        <span className="blockicon">
          <I />
        </span>
        <span>
          <b>
            {l(r.type)}
            {r.item && ' · ' + r.item}
          </b>
          <small>{c.users[r.user_id]?.name || r.id.slice(0, 10)}</small>
        </span>
        <span className="location">
          {c.roomLabel(r.target || r.room_id, r.destination || r.location)}
        </span>
        <small>{date(r.created, true)}</small>
        <Badge v={r.state} />
        <ChevronRight />
      </button>
    )
  })
}
function exportCsv(data, name) {
  let csv = [data.headers[name], ...data.tabs[name]]
    .map((row) =>
      row
        .map((v) => {
          let s = String(v ?? '')
          return '"' + (/^\s*[=+\-@]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function Lists({ ctx: c }) {
  const {
    d,
    page,
    me,
    go,
    hr,
    admin,
    openModal,
    roomLabel,
    users,
    search,
    setSearch,
    filter,
    setFilter,
    village,
    setVillage,
    run,
    busy,
  } = c
  const list = (arr, fn) => {
    const m = arr.filter((x) =>
      Object.values(x)
        .filter((v) => typeof v === 'string')
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    )
    return m.length ? m.map(fn) : <Empty />
  }
  const fields = {
    rooms: 'addRoom',
    requests: 'newRequest',
    users: 'addUser',
    keys: 'addKey',
    inventory: 'addItem',
  }
  const add = fields[page]
  const villages = [...new Set(d.rooms.map((x) => x.village))]
  const filters =
    page === 'rooms'
      ? [
          ['all', t('ទាំងអស់', 'All')],
          ['free', l('free')],
          ['full', t('ពេញ', 'Full')],
          ['offline', l('offline')],
        ]
      : page === 'requests'
        ? [
            ['all', t('ទាំងអស់', 'All')],
            ['open', t('កំពុងដំណើរការ', 'Open')],
            ['closed', t('បញ្ចប់', 'Finished')],
          ]
        : page === 'residents'
          ? [
              ['all', t('បច្ចុប្បន្ន', 'Current')],
              ['past', t('ប្រវត្តិ', 'History')],
            ]
          : []
  if (page === 'reports')
    return (
      <Card title={t('ទាញយករបាយការណ៍', 'Download reports')}>
        <p>
          {t('ឯកសារ CSV អាចបើកក្នុង Excel ឬ Google Sheets។', 'CSV files open in Excel or Google Sheets.')}
        </p>
        <div className="reports">
          {['Rooms', 'Residents', 'Stays', 'Requests', 'Keys', 'Inventory'].map((n, i) => (
            <button
              className="record"
              key={n}
              onClick={() => run(async () => exportCsv(await api('report', {}), n), 'quiet')}
            >
              <FileSpreadsheet />
              {
                [
                  l('rooms'),
                  l('residents'),
                  t('ប្រវត្តិស្នាក់នៅ', 'Stay history'),
                  l('requests'),
                  l('keys'),
                  l('inventory'),
                ][i]
              }
              <ArrowDownToLine />
            </button>
          ))}
        </div>
        {admin && <Go onClick={() => go('sync')}>Google Sheets & Drive</Go>}
      </Card>
    )
  if (page === 'sync') return <Sync ctx={c} />
  if (page === 'account')
    return (
      <>
        <Card title={l('account')}>
          <div className="profile">
            <Avatar me={me} />
            <div>
              <h3>{me.name}</h3>
              <small>
                {l(me.role)} · {me.emp}
              </small>
            </div>
          </div>
          <p>
            {l('username')} · {me.username}
          </p>
          <div className="actions">
            <Button icon={LockKeyhole} onClick={() => openModal('passwordChange')}>
              {l('passwordChange')}
            </Button>
            <Button icon={LogOut} onClick={c.logout}>
              {l('signout')}
            </Button>
          </div>
        </Card>
        {admin && (
          <Card title={t('សកម្មភាពថ្មីៗ', 'Recent activity')}>
            {d.history.slice(0, 15).map((x, i) => (
              <div className="record" key={i}>
                <History />
                <span>
                  {x.name}
                  <small>{l(x.action)}</small>
                </span>
                <small>{date(x.created)}</small>
              </div>
            ))}
          </Card>
        )}
      </>
    )
  if (page === 'menu')
    return (
      <Card title={l('menu')}>
        <div className="tiles">
          {c.nav
            .filter((x) => x !== 'menu')
            .map((k) => {
              const I = ico[k]
              return (
                <button key={k} onClick={() => go(k)}>
                  <span className="blockicon">
                    <I />
                  </span>
                  {l(k)}
                </button>
              )
            })}
        </div>
      </Card>
    )
  const hasSearch = ['rooms', 'users', 'residents', 'inventory', 'requests', 'keys'].includes(page)
  const roomPage = d.rooms.filter(
    (r) =>
      (!village || r.village === village) &&
      (filter === 'all' ||
        (filter === 'offline' && !r.available) ||
        (r.available && (filter === 'free' ? r.used < r.capacity : r.used === r.capacity))),
  )
  return (
    <Card
      title={page === 'rooms' && !hr ? t('បន្ទប់ក្នុងភូមិរបស់ខ្ញុំ', 'Rooms in my village') : l(page)}
      right={
        add && (hr || page === 'requests') ? (
          <Button onClick={() => openModal(add)}>{l(add)}</Button>
        ) : null
      }
    >
      <div className="filters">
        {hasSearch && (
          <div className="control">
            <Search />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('ស្វែងរក', 'Search')}
              aria-label={t('ស្វែងរក', 'Search')}
            />
          </div>
        )}
        {page === 'rooms' && (
          <select aria-label={l('village')} value={village} onChange={(e) => setVillage(e.target.value)}>
            <option value="">{t('គ្រប់ភូមិ', 'All villages')}</option>
            {villages.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
        {filters.length > 0 && (
          <div className="tabs">
            {filters.map(([id, label]) => (
              <button key={id} onClick={() => setFilter(id)} aria-pressed={filter === id}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {page === 'rooms' && (
        <div className="roomgrid">
          {list(roomPage, (r) => (
            <button
              className={'roomcard ' + (!r.available ? 'dim' : '')}
              key={r.id}
              onClick={() => openModal('room', r)}
            >
              <div className="row">
                <span className="blockicon">
                  <BedDouble />
                </span>
                <Badge
                  v={
                    !r.available
                      ? 'offline'
                      : r.used === r.capacity
                        ? t('ពេញ', 'Full')
                        : l('free') + ' ' + (r.capacity - r.used)
                  }
                />
              </div>
              <h3>{r.number}</h3>
              <small>
                {r.village} · {l('building')} {r.building}
              </small>
              <progress max={r.capacity} value={r.used} />
              <div className="row">
                <span>{l(r.category)}</span>
                <b>
                  {r.used} / {r.capacity}
                </b>
              </div>
            </button>
          ))}
        </div>
      )}
      {page === 'users' &&
        list(d.users, (x) => (
          <button className="record" key={x.id} onClick={() => openModal('manage', x)}>
            <Avatar me={x} />
            <span>
              <b>{x.name}</b>
              <small>
                {x.emp} · {x.username}
              </small>
            </span>
            <span>{l(x.role)}</span>
            <Badge v={x.active ? 'active' : 'inactive'} />
            <ChevronRight />
          </button>
        ))}
      {page === 'residents' &&
        list(
          d.stays
            .filter((s) => (filter === 'past' ? !!s.departure : !s.departure))
            .map((x) => ({
              ...x,
              person: users[x.user_id]?.name,
              employee: users[x.user_id]?.emp,
              location: roomLabel(x.room_id),
            })),
          (x) => (
            <div className="record wrap" key={x.id}>
              <span>
                <b>{x.person}</b>
                <small>
                  {x.employee} · {l('family')} +{x.family}
                </small>
              </span>
              <span>
                {x.location}
                <small>
                  {date(x.arrival, true)}
                  {x.departure && ' → ' + date(x.departure, true)}
                </small>
              </span>
              {hr && !x.departure && (
                <Go onClick={() => openModal('newRequest', { user_id: x.user_id, type: 'transfer' })}>
                  {l('newRequest')}
                </Go>
              )}
            </div>
          ),
        )}
      {page === 'requests' && (
        <RequestList
          ctx={c}
          list={d.requests.filter(
            (x) =>
              (filter === 'all' || (filter === 'open' ? open(x) : !open(x))) &&
              [
                l(x.type),
                x.item,
                users[x.user_id]?.name,
                users[x.user_id]?.emp,
                x.id,
                x.detail,
                x.location,
                x.destination,
              ]
                .join(' ')
                .toLowerCase()
                .includes(search.toLowerCase()),
          )}
        />
      )}
      {page === 'keys' &&
        list(
          d.keys.map((k) => ({ ...k, person: users[k.user_id]?.name, location: roomLabel(k.room_id) })),
          (x) => (
            <div className="record wrap" key={x.id}>
              <KeyRound />
              <span>
                <b>
                  {x.tag} · {x.person}
                </b>
                <small>
                  {x.location} · {date(x.issued, true)}
                </small>
              </span>
              <Badge v={x.state} />
              {hr && x.state === 'issued' && (
                <Go onClick={() => openModal('returnKey', x)}>{t('កត់ត្រា', 'Update')}</Go>
              )}
            </div>
          ),
        )}
      {page === 'inventory' &&
        list(
          d.inventory.map((x) => ({ ...x, location: roomLabel(x.room_id) })),
          (x) => (
            <div className="record wrap" key={x.id}>
              <Package />
              <span>
                <b>
                  {x.item} × {x.qty}
                </b>
                <small>{x.location}</small>
              </span>
              <Badge v={x.cond} />
              {hr && (
                <button className="icon" onClick={() => openModal('addItem', x)} aria-label={l('save')}>
                  <PenLine />
                </button>
              )}
            </div>
          ),
        )}
    </Card>
  )
}
function Sync({ ctx: c }) {
  const { d, openModal, run } = c,
    s = d.sync
  return (
    <>
      <Card title="Google Sheets & Drive" right={<Cloud />}>
        <p>
          {t(
            'Cloudflare D1 ជាមូលដ្ឋានទិន្នន័យមេ។ បន្ទាប់ពីភ្ជាប់ កម្មវិធីនឹងចម្លងទិន្នន័យទៅ Google Sheets និងរូបភាពទៅ Drive រៀងរាល់ ១៥ នាទី។',
            'Cloudflare D1 holds the live records. Once connected, the script copies records to Sheets and photos to Drive every 15 minutes.',
          )}
        </p>
        {s.sheet ? (
          <>
            <div className="actions">
              <a
                href={'https://docs.google.com/spreadsheets/d/' + s.sheet + '/edit'}
                target="_blank"
                rel="noreferrer"
              >
                <FileSpreadsheet />
                Google Sheets
                <ArrowUpRight />
              </a>
              <a
                href={'https://drive.google.com/drive/folders/' + s.folder}
                target="_blank"
                rel="noreferrer"
              >
                <Image />
                Google Drive
                <ArrowUpRight />
              </a>
            </div>
            <div className="hint">
              {s.time
                ? t('ចម្លងចុងក្រោយ', 'Last sync') + ' · ' + date(+s.time)
                : t('មិនទាន់បានធ្វើសមកាលកម្ម', 'No successful sync yet')}
            </div>
            <ol>
              <li>
                {t(
                  'បង្កើតកូដខាងក្រោម ហើយចម្លងវា។ សូមរក្សាកូដនេះជាសម្ងាត់។',
                  'Generate and copy the private script below. Keep it confidential.',
                )}
              </li>
              <li>
                {t('បើក', 'Open')}{' '}
                <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer">
                  Apps Script ↗
                </a>{' '}
                {t(
                  'ដោយប្រើគណនីម្ចាស់ឯកសារ។ ជំនួសកូដដើម រួចរក្សាទុក។',
                  'as the file owner. Replace the starter code and save.',
                )}
              </li>
              <li>
                {t(
                  'ជ្រើសរើស install រួចចុច Run ហើយអនុញ្ញាតការចូលប្រើ Google។',
                  'Select install, choose Run and authorize Google access.',
                )}
              </li>
            </ol>
            <p>
              {t(
                'កែទិន្នន័យក្នុងកម្មវិធីតែប៉ុណ្ណោះ។ កូដថ្មីនឹងបិទកូដចាស់។',
                'Edit records in the app. Generating a new script revokes the old one.',
              )}
            </p>
            <div className="actions">
              <Button icon={KeyRound} onClick={() => openModal('connect')}>
                {t('បង្កើតកូដសម្ងាត់', 'Generate private script')}
              </Button>
              {s.enabled && (
                <Button icon={X} onClick={() => openModal('disconnect')}>
                  {t('ផ្ដាច់', 'Disconnect')}
                </Button>
              )}
            </div>
          </>
        ) : (
          <p>{t('មិនទាន់បានកំណត់ Google Drive។', 'Drive is not configured.')}</p>
        )}
      </Card>
    </>
  )
}
async function compress(file) {
  if (!file?.size || file.size > 18000000 || !file.type.startsWith('image/')) throw Error('PHOTO')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error('PHOTO')
  })
  let scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  for (let i = 0; i < 5; i++) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const r = canvas.toDataURL('image/jpeg', 0.82)
    if (r.length < 710000) {
      bitmap.close()
      return r
    }
    scale *= 0.77
  }
  bitmap.close()
  throw Error('PHOTO')
}
function Photos({ list }) {
  return (
    <div className="photos">
      {list.map((p) => (
        <a key={p.id} href={'/api/photo/' + p.id} target="_blank" rel="noreferrer">
          <img loading="lazy" src={'/api/photo/' + p.id} alt={l(p.stage)} />
          {l(p.stage)}
        </a>
      ))}
    </div>
  )
}
function PhotoInput() {
  return (
    <label className="upload">
      <Camera />
      {t('ថត ឬបន្ថែមរូបភាព', 'Take or add a photo')}
      <input required name="file" type="file" accept="image/*" />
    </label>
  )
}
function Modal({ ctx: c }) {
  const { mode, x } = c.modal,
    { d, me, hr, admin, users, roomLabel, run, busy, msg, openModal, close } = c
  const [uid, setUid] = useState(x.user_id || (!hr ? me.id : '')),
    [kind, setKind] = useState(x.type || 'checkin'),
    [action, setAction] = useState(''),
    [script, setScript] = useState(''),
    [copied, setCopied] = useState(false)
  const active = d.stays.filter((s) => !s.departure)
  const current = active.find((s) => s.user_id === uid)
  const roomOpts = d.rooms
    .filter((r) => r.available)
    .map((r) => ({
      id: r.id,
      label: roomLabel(r.id) + ' · ' + (r.capacity - r.used) + ' ' + t('ទំនេរ', 'free'),
    }))
  const options = (arr) => arr.map((u) => ({ id: u.id, label: u.name + ' · ' + u.emp }))
  const userOpts = options(d.users.filter((u) => u.active))
  const techOpts = options(d.users.filter((u) => u.active && u.role === 'tech'))
  const changeUser = (e) => {
    const v = e.target.value
    setUid(v)
    setKind(active.some((s) => s.user_id === v) ? 'transfer' : 'checkin')
  }
  const move = ['checkin', 'transfer'].includes(kind)
  const fix = ['repair', 'replace'].includes(kind)
  const decisions = []
  if (x.state === 'pending' && hr) decisions.push('review')
  if (x.state === 'reviewed' && admin) decisions.push('approve')
  if (['pending', 'reviewed'].includes(x.state) && hr) decisions.push('reject')
  if (x.state === 'pending' && x.user_id === me.id) decisions.push('cancel')
  if (x.tech === me.id && x.state === 'assigned') decisions.push('accept')
  if (x.tech === me.id && x.state === 'working') decisions.push('complete')
  if (x.state === 'done' && (x.user_id === me.id || admin)) decisions.push('close', 'reopen')
  const titles = {
    manage: x.name,
    decision: l(x.type),
    room: x.number,
    addRoom: x.id ? t('កែព័ត៌មានបន្ទប់', 'Edit room') : l('addRoom'),
    returnKey: l('keys'),
    addItem: x.id ? l('inventory') : l('addItem'),
    connect: 'Google Apps Script',
    disconnect: t('ផ្ដាច់ការភ្ជាប់', 'Disconnect export'),
  }
  const dialog = useRef()
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  const submit = (e) => {
    e.preventDefault()
    const b = Object.fromEntries(new FormData(e.currentTarget))
    run(
      async () => {
        if (mode === 'connect') {
          const res = await api('connect', {})
          setScript(res.script)
          return
        }
        if (mode === 'disconnect') return api('disconnect', {})
        if (mode === 'passwordChange') return changePw(b, me.username)
        if (mode === 'addUser' || mode === 'reset') {
          const v = await credential(b.username || x.username, b.password)
          delete b.password
          return api(mode === 'addUser' ? 'user' : 'reset', { ...b, id: x.id, proof: v })
        }
        if (mode === 'addRoom') return api('room', { ...b, id: x.id })
        if (mode === 'addKey' || mode === 'returnKey') return api('key', { ...b, id: x.id })
        if (mode === 'addItem')
          return api('inventory', x.id ? { ...b, room_id: x.room_id, item: x.item } : b)
        if (mode === 'newRequest' || mode === 'decision') {
          if (b.file) {
            b.photo = await compress(b.file)
            delete b.file
          }
          if (mode === 'newRequest') return api('request', { ...b, user_id: uid, type: kind })
          return api('decision', { ...b, action, id: x.id, version: x.version })
        }
      },
      mode === 'passwordChange' ? 'changed' : mode === 'connect' ? 'stay' : 'save',
    )
  }
  const showSubmit = !['manage', 'room', 'decision'].includes(mode) && !script
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-labelledby="mt"
    >
      <div className="row modaltitle">
        <h2 id="mt">{titles[mode] || l(mode)}</h2>
        <button className="icon" aria-label={t('បិទ', 'Close')} onClick={close} disabled={busy}>
          <X />
        </button>
      </div>
      <form onSubmit={submit}>
        {mode === 'room' && (
          <>
            <p>
              {roomLabel(x.id)} · {l(x.category)}
            </p>
            <h3>
              {l('occupied')} {x.used} / {x.capacity}
            </h3>
            <progress value={x.used} max={x.capacity} />
            {hr &&
              active
                .filter((s) => s.room_id === x.id)
                .map((s) => (
                  <div className="record" key={s.id}>
                    <UserRound />
                    {users[s.user_id]?.name} · {users[s.user_id]?.emp}{' '}
                    {s.family > 0 ? ' +' + s.family : ''}
                  </div>
                ))}
            {hr && (
              <div className="actions">
                <Button type="button" icon={PenLine} onClick={() => openModal('addRoom', x)}>
                  {t('កែព័ត៌មាន', 'Edit room')}
                </Button>
                {x.available === 1 && x.capacity > x.used && (
                  <Button type="button" onClick={() => openModal('newRequest', { target: x.id })}>
                    {l('newRequest')}
                  </Button>
                )}
              </div>
            )}
          </>
        )}
        {mode === 'addRoom' && (
          <>
            {x.id ? (
              <p>{roomLabel(x.id)}</p>
            ) : (
              <>
                <Input name="village" maxLength={64} />
                <div className="pair">
                  <Input name="building" maxLength={40} />
                  <Input name="number" maxLength={40} />
                </div>
              </>
            )}
            <Input
              name="category"
              value={x.category}
              opts={['shared', 'family', 'men', 'women', 'single']}
            />
            <div className="pair">
              <Input name="capacity" type="number" min="1" max="200" value={x.capacity || 3} />
              <Input
                name="available"
                label={l('status')}
                opts={[
                  { id: 1, label: l('active') },
                  { id: 0, label: l('offline') },
                ]}
                value={x.available ?? 1}
              />
            </div>
          </>
        )}
        {mode === 'manage' && (
          <>
            <p>
              {x.emp} · {x.username} · {l(x.role)}
            </p>
            <p>{[x.unit, x.dept].filter(Boolean).join(' / ')}</p>
            {me.id !== x.id ? (
              <div className="actions">
                <Button type="button" icon={KeyRound} onClick={() => openModal('reset', x)}>
                  {l('reset')}
                </Button>
                <Button
                  type="button"
                  icon={ShieldCheck}
                  disabled={busy}
                  onClick={() => run(() => api('access', { id: x.id, active: x.active ? 0 : 1 }))}
                >
                  {x.active ? t('ផ្អាកគណនី', 'Disable account') : t('បើកគណនី', 'Enable account')}
                </Button>
              </div>
            ) : (
              <Button type="button" icon={LockKeyhole} onClick={() => openModal('passwordChange')}>
                {l('passwordChange')}
              </Button>
            )}
          </>
        )}
        {mode === 'addUser' && (
          <>
            <Input name="name" />
            <div className="pair">
              <Input name="emp" maxLength={40} />
              <Input name="role" opts={['staff', 'tech', 'officer', 'admin']} />
            </div>
            <div className="pair">
              <Input name="unit" optional />
              <Input name="dept" optional />
            </div>
            <Input
              name="username"
              autoComplete="off"
              pattern="[a-zA-Z0-9][a-zA-Z0-9._@\-]{2,63}"
              placeholder="e.g. staff.001"
            />
          </>
        )}
        {['addUser', 'reset'].includes(mode) && (
          <>
            <Input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              label={t('ពាក្យសម្ងាត់បណ្ដោះអាសន្ន', 'Temporary password')}
              placeholder={t('យ៉ាងតិច ១២ តួអក្សរ', 'At least 12 characters')}
            />
            <small>
              {t(
                'ផុតកំណត់ក្នុង ៧ ថ្ងៃ។ ត្រូវប្តូរនៅពេលចូលដំបូង។',
                'Expires in 7 days. Must be changed on first sign-in.',
              )}
            </small>
          </>
        )}
        {mode === 'passwordChange' && <PasswordFields />}
        {mode === 'newRequest' && (
          <>
            {hr && (
              <Input
                name="user_id"
                label={l('staff')}
                opts={userOpts}
                empty
                value={uid}
                onChange={changeUser}
              />
            )}
            {uid && (
              <>
                {current && <p className="hint">{roomLabel(current.room_id)}</p>}
                <Input
                  key={uid}
                  name="type"
                  label={t('ប្រភេទសំណើ', 'Request type')}
                  value={kind}
                  opts={current ? ['transfer', 'checkout', 'repair', 'replace'] : ['checkin']}
                  onChange={(e) => setKind(e.target.value)}
                />
                {move && (
                  <>
                    <Input
                      name="family"
                      label={l('familyCount')}
                      type="number"
                      min="0"
                      max="30"
                      value={current?.family || 0}
                    />
                    {roomOpts.length > 0 && (
                      <Input
                        name="target"
                        optional
                        label={t('បន្ទប់ថ្មី', 'Destination room')}
                        first={t('អនុញ្ញាតឱ្យ HR ជ្រើសរើស', 'Let HR assign a room')}
                        opts={roomOpts.filter((r) => r.id !== current?.room_id)}
                        value={x.target}
                      />
                    )}
                  </>
                )}
                {fix && <Input name="item" maxLength={90} />}
                <Input name="detail" optional={!fix} area />
                {fix && <PhotoInput />}
              </>
            )}
          </>
        )}
        {mode === 'decision' && (
          <>
            <div className="row">
              <small>{x.id}</small>
              <Badge v={x.state} />
            </div>
            <h3>{users[x.user_id]?.name || x.item}</h3>
            <p>
              {[
                x.room_id && roomLabel(x.room_id, x.location),
                x.target && roomLabel(x.target, x.destination),
              ]
                .filter(Boolean)
                .join(' → ')}
            </p>
            <p>{x.item || l('familyCount') + ' · ' + x.family}</p>
            <p>{x.detail}</p>
            {x.notes && (
              <div className="hint">
                {l('notes')} · {x.notes}
              </div>
            )}
            <small>{date(x.updated)}</small>
            <Photos list={d.photos.filter((p) => p.req === x.id)} />
            <div className="actions">
              {decisions.map((a) => (
                <button
                  type="button"
                  className={a === action ? 'primary' : 'secondary'}
                  key={a}
                  onClick={() => setAction(a)}
                >
                  {l(a)}
                </button>
              ))}
            </div>
            {action && (
              <div key={action}>
                {action === 'approve' &&
                  (fix ? (
                    <Input name="tech" label={l('tech')} opts={techOpts} empty />
                  ) : (
                    move && (
                      <Input
                        name="target"
                        label={l('room')}
                        opts={roomOpts.filter((o) => o.id !== x.room_id)}
                        value={x.target}
                        empty
                      />
                    )
                  ))}
                {action === 'approve' && fix && !techOpts.length && (
                  <p>{t('សូមបង្កើតគណនីជាងជាមុន។', 'Create a technician account first.')}</p>
                )}
                {['reject', 'reopen', 'complete'].includes(action) && <Input name="notes" area />}
                {action === 'complete' && <PhotoInput />}
                <Submit busy={busy}>
                  {t('បញ្ជាក់', 'Confirm')} · {l(action)}
                </Submit>
              </div>
            )}
          </>
        )}
        {mode === 'addKey' && (
          <>
            <Input
              name="user_id"
              label={l('residents')}
              opts={options(active.map((s) => users[s.user_id]))}
              empty
            />
            <Input name="tag" maxLength={48} />
          </>
        )}
        {mode === 'returnKey' && (
          <>
            <p>
              {x.tag} · {x.person}
            </p>
            <Input name="state" label={l('status')} opts={['returned', 'lost']} />
          </>
        )}
        {mode === 'addItem' && (
          <>
            {x.id ? (
              <p>
                {roomLabel(x.room_id)} · {x.item}
              </p>
            ) : (
              <>
                <Input name="room_id" label={l('room')} opts={roomOpts} empty />
                <Input name="item" maxLength={90} />
              </>
            )}
            <div className="pair">
              <Input name="qty" value={x.qty || 1} type="number" min="1" max="5000" />
              <Input name="cond" opts={['good', 'damaged', 'replaced']} value={x.cond} />
            </div>
          </>
        )}
        {mode === 'connect' &&
          (!script ? (
            <p>
              {t(
                'កូដនេះមានសិទ្ធិអានរបាយការណ៍ និងរូបភាពទាំងអស់។ កូដចាស់នឹងត្រូវបានបិទ។',
                'This script can read all reports and photos. Generating it revokes any earlier script.',
              )}
            </p>
          ) : (
            <>
              <p>{t('កុំចែករំលែកកូដនេះ។', 'Keep this script private.')}</p>
              <textarea rows={9} readOnly onFocus={(e) => e.target.select()} value={script} />
              <Button
                type="button"
                icon={Copy}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(script)
                    setCopied(true)
                  } catch {
                    dialog.current.querySelector('textarea').select()
                  }
                }}
              >
                {copied ? t('បានចម្លង', 'Copied') : t('ចម្លងកូដ', 'Copy script')}
              </Button>
            </>
          ))}
        {mode === 'disconnect' && (
          <p>{t('បិទការចម្លងទិន្នន័យទៅ Google Drive?', 'Revoke access to the Google export now?')}</p>
        )}
        <Notice msg={msg} />
        {showSubmit && (
          <Submit busy={busy}>
            {mode === 'newRequest'
              ? l('submit')
              : ['connect', 'disconnect'].includes(mode)
                ? t('បញ្ជាក់', 'Confirm')
                : l('save')}
          </Submit>
        )}
      </form>
    </dialog>
  )
}
function App() {
  const [language, setLang] = useState(km),
    [page, setPage] = useState('home'),
    [d, setD] = useState(),
    [msg, setMsg] = useState(''),
    [busy, setBusy] = useState(false),
    [modal, setModal] = useState(),
    [search, setSearch] = useState(''),
    [village, setVillage] = useState(''),
    [filter, setFilter] = useState('all'),
    [rail, setRail] = useState(false)
  km = language
  const toggle = (v) => {
    km = v
    setLang(v)
    localStorage.lang = v ? 'km' : 'en'
  }
  useEffect(() => {
    document.documentElement.lang = km ? 'km' : 'en'
    document.title = t('កម្មវិធីគ្រប់គ្រងបន្ទប់ស្នាក់នៅបុគ្គលិកឋានសួគ៌គីរីរម្យ', 'Staff Accommodation System')
  }, [language])
  const go = (k) => {
    setPage(k)
    setSearch('')
    setFilter('all')
    setVillage('')
    setMsg('')
    setModal(null)
    window.scrollTo({ top: 0 })
  }
  const logout = async () => {
    try {
      await api('logout', {})
      go('home')
      setD(null)
    } catch {
      setMsg('ERROR')
    }
  }
  const ticket = useRef(0)
  const refresh = useCallback(async (initial = false) => {
    const v = ++ticket.current
    try {
      const data = await api('state')
      if (v === ticket.current) setD(data)
    } catch (err) {
      if (v !== ticket.current) return
      if (err.message === 'AUTH' || initial) {
        setD(null)
        setModal(null)
        setPage('home')
      }
      if (err.message !== 'AUTH' || !initial) setMsg(err.message)
    }
  }, [])
  useEffect(() => {
    refresh(true)
  }, [])
  useEffect(() => {
    if (!d?.me || modal || busy) return
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 60000)
    return () => clearInterval(id)
  }, [d?.me?.id, modal, busy])
  useEffect(() => {
    if (msg === 'SAVED') {
      const id = setTimeout(() => setMsg(''), 2800)
      return () => clearTimeout(id)
    }
  }, [msg])
  function openModal(mode, x = {}) {
    setMsg('')
    setModal({ mode, x })
  }
  const close = () => {
    if (!busy) {
      setMsg('')
      setModal(null)
    }
  }
  async function run(fn, what = 'save') {
    if (busy) return
    setBusy(true)
    setMsg('')
    ticket.current++
    try {
      await fn()
      if (what === 'changed') {
        go('home')
        setD(null)
        setMsg('CHANGED')
        return
      }
      if (what !== 'stay') setModal(null)
      if (what === 'login') go('home')
      if (what === 'save') setMsg('SAVED')
      if (what !== 'quiet') await refresh()
    } catch (e) {
      if (e.message === 'AUTH') {
        go('home')
        setD(null)
      }
      setMsg(e.message)
    } finally {
      setBusy(false)
    }
  }
  if (d === undefined)
    return (
      <div className="splash">
        <Logo />
        <RefreshCw className="spin" />
      </div>
    )
  if (!d || d.reset) return <Login {...{ data: d, toggle, doIt: run, busy, msg, clear: logout }} />
  const me = d.me,
    admin = me.role === 'admin',
    hr = hrRoles.includes(me.role)
  const rooms = rows(d.rooms),
    users = rows(d.users)
  const roomLabel = (id, alt) => {
    let r = rooms[id]
    return r ? [r.village, r.building, r.number].join(' / ') : alt || '—'
  }
  const active = d.rooms.filter((r) => r.available),
    allCap = active.reduce((a, r) => a + r.capacity, 0),
    used = active.reduce((a, r) => a + r.used, 0),
    free = allCap - used
  const pending = d.requests.filter(open),
    stay = d.stays.find((x) => !x.departure && x.user_id === me.id)
  const nav = [
    'home',
    'menu',
    'rooms',
    ...(hr ? ['residents'] : []),
    'requests',
    'keys',
    'inventory',
    ...(hr ? ['reports'] : []),
    ...(admin ? ['users', 'sync'] : []),
    'account',
  ]
  const ctx = {
    page,
    go,
    d,
    hr,
    admin,
    me,
    rooms,
    users,
    roomLabel,
    pending,
    stay,
    active,
    used,
    allCap,
    free,
    search,
    setSearch,
    filter,
    setFilter,
    village,
    setVillage,
    openModal,
    close,
    modal,
    busy,
    run,
    msg,
    logout,
    nav,
  }
  const link = (k) => {
    const I = ico[k]
    return (
      <button
        key={k}
        className={k === page ? 'selected' : ''}
        onClick={() => go(k)}
        aria-current={page === k ? 'page' : undefined}
      >
        <I />
        {l(k)}
        {k === 'requests' && pending.length > 0 && <span className="count">{pending.length}</span>}
      </button>
    )
  }
  return (
    <div className={'shell ' + (rail ? 'hidebar' : '')}>
      <aside>
        <button className="brand" onClick={() => go('home')}>
          <Logo />
          <Title />
        </button>
        <nav>
          {nav.map((k) => (
            <div key={k}>
              {k === 'requests' && <small>{t('ការងារប្រចាំថ្ងៃ', 'Daily tasks')}</small>}
              {k === 'reports' && <small>{t('គ្រប់គ្រងទិន្នន័យ', 'Data')}</small>}
              {link(k)}
            </div>
          ))}
        </nav>
        <button className="profile" onClick={() => go('account')}>
          <Avatar me={me} />
          <span>
            {me.name}
            <small>{l(me.role)}</small>
          </span>
          <ChevronRight />
        </button>
      </aside>
      <main className="work">
        <header>
          <button className="icon railbtn" onClick={() => setRail(!rail)} aria-label={l('menu')}>
            <PanelLeft />
          </button>
          <button className="moblogo" onClick={() => go('home')}>
            <Logo />
          </button>
          <h2>{l(page)}</h2>
          <span className="today">
            <CalendarDays />
            {date(new Date(), true)}
          </span>
          <Lang toggle={toggle} />
          <button
            className="icon"
            aria-label={t('ផ្ទុកឡើងវិញ', 'Refresh')}
            onClick={() => run(() => Promise.resolve(), 'refresh')}
          >
            <RefreshCw className={busy ? 'spin' : ''} />
          </button>
          <button className="userbtn" onClick={() => go('account')} aria-label={l('account')}>
            <Avatar me={me} />
          </button>
        </header>
        <div className={'content ' + (page === 'home' ? 'overview' : '')}>
          {!modal && <Notice msg={msg} />}
          {page === 'home' ? <Dashboard ctx={ctx} /> : <Lists ctx={ctx} />}
        </div>
      </main>
      <nav className="bottom">{['home', 'menu', 'rooms', 'requests', 'account'].map(link)}</nav>
      {modal && <Modal key={modal.mode} ctx={ctx} />}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
