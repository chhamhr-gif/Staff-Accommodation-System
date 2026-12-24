import RoomPicker from './RoomPicker.jsx'
import { residentTypes, positions, canLiveAlone, villageStats } from '../server/housing.mjs'
import { useEffect, useState, useRef, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import {
  MapPinned,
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
  ChevronDown,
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
  FileUp,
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
import ImportData from './ImportData.jsx'
import './import.css'
import './villages.css'
import { withName } from '../server/operations.mjs'
import { Phum, Placement, RoomDetail, HistoryList, Pop } from './Phum.jsx'
import { ProfileFields, ResidentEdit, readProfile, ProfileSync } from './Profiles.jsx'
import { Cleaning, CleanForm, CleaningSync } from './Cleaning.jsx'
import './operations.css'
import {
  Queue,
  Alerts,
  Shortcuts,
  WorkflowModal,
  RepairSync,
  moreLabels,
  newMenuIcons,
  itemName,
  todo,
} from './Requests.jsx'
import { asset } from './request-art.js'
import { decode } from './Profiles.jsx'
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
  trail: ['ប្រវត្តិស្នាក់នៅ', 'Residence history'],
  cleaning: ['សកម្មភាពសម្អាតភូមិ', 'Cleaning Activities'],
  cleanPlan: ['ផែនការសម្អាត', 'Cleaning plan'],
  cleanActual: ['លទ្ធផលសម្អាត', 'Cleaning results'],
  roomKind: ['របៀបស្នាក់នៅ', 'Occupancy type'],
  placement: ['កំណត់ត្រាស្នាក់នៅ', 'HR placement'],
  cleanConnect: ['ភ្ជាប់ Google សម្រាប់ការសម្អាត', 'Cleaning export enabled'],
  cleanDisconnect: ['ផ្តាច់ការភ្ជាប់ Google សម្រាប់ការសម្អាត', 'Cleaning export disabled'],
  PAIR: ['ត្រូវមានអ្នកស្នាក់នៅពីរនាក់សម្រាប់បន្ទប់ប្ដីប្រពន្ធ។', 'Couple occupancy requires two residents.'],
  RESIDENT_NAME: ['សូមបញ្ចូលឈ្មោះយ៉ាងហោចណាស់មួយភាសា។', 'Enter a name in at least one language.'],
  BAD_PHONE: [
    'បញ្ចូលលេខទូរស័ព្ទ និងលេខបន្ទាន់ពី ៧ ដល់ ១៥ ខ្ទង់។',
    'Enter phone and emergency numbers with 7–15 digits.',
  ],
  FAMILY_INFO: [
    'សូមបំពេញឈ្មោះ និងទំនាក់ទំនងសមាជិកគ្រួសារម្នាក់ៗ។',
    'Enter a name and relationship for each family member.',
  ],
  residentEdit: ['កែព័ត៌មានអ្នកស្នាក់នៅ', 'Resident details updated'],
  bulkPortrait: ['ដាក់រូបបុគ្គលិក', 'Employee photo imported'],
  profileConnect: ['ភ្ជាប់ព័ត៌មានអ្នកស្នាក់នៅ', 'Resident sync enabled'],
  profileDisconnect: ['ផ្ដាច់ការភ្ជាប់ព័ត៌មានអ្នកស្នាក់នៅ', 'Resident sync disabled'],
  FUTURE: ['ថ្ងៃធ្វើជាក់ស្តែងមិនអាចនៅពេលអនាគតបានទេ។', 'The actual date cannot be in the future.'],
  residents: ['អ្នកស្នាក់នៅ', 'Residents'],
  users: ['គណនីបុគ្គលិក', 'Staff accounts'],
  requests: ['សំណើ', 'Requests'],
  keys: ['គ្រប់គ្រងសោ', 'Room keys'],
  inventory: ['សម្ភារៈក្នុងបន្ទប់', 'Inventory'],
  importData: ['នាំចូលទិន្នន័យ', 'Import Data'],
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
  done: ['បានជួសជុលរួចរាល់', 'Repair complete'],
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
  villages: ['គ្រប់គ្រងភូមិ', 'Villages'],
  villageEdit: ['កែព័ត៌មានភូមិ', 'Edit village'],
  villageAdd: ['បន្ថែមភូមិ', 'Add village'],
  resident_type: ['ប្រភេទអ្នកស្នាក់នៅ', 'Resident type'],
  position: ['មុខតំណែង', 'Position'],
  residentProfile: ['កែព័ត៌មានអ្នកស្នាក់នៅ', 'Edit resident profile'],
  private_use: ['របៀបស្នាក់នៅ', 'Occupancy'],
  private: ['ស្នាក់នៅម្នាក់ឯង', 'Private'],
  held: ['កន្លែងរក្សាទុក', 'Reserved spaces'],
  allVillages: ['គ្រប់ភូមិ', 'All villages'],
  ROOM_EXISTS: [
    'លេខបន្ទប់នេះមានរួចហើយ។ សូមប្រើលេខផ្សេង ទោះបីនៅភូមិផ្សេងក៏ដោយ។',
    'Room numbers must be unique across all villages. This number is already in use.',
  ],
  VILLAGE: ['សូមជ្រើសរើសភូមិដែលកំពុងប្រើ។', 'Select an active village.'],
  VILLAGE_BUSY: [
    'សូមផ្អាកបន្ទប់ទាំងអស់ក្នុងភូមិនេះជាមុនសិន។',
    'This village still has active rooms. Take the rooms offline before disabling it.',
  ],
  PRIVATE_ACTIVE: [
    'សូមបញ្ចប់ការស្នាក់នៅម្នាក់ឯងមុនផ្លាស់ប្ដូរមុខតំណែងនេះ។',
    'End the current private stay before changing eligibility.',
  ],
  PRIVATE_BUSY: [
    'បន្ទប់នេះត្រូវបានប្រើរួចហើយ។ សូមជ្រើសរើសបន្ទប់ទំនេរ។',
    'This room is already occupied or reserved. Select an empty room.',
  ],
  PRIVATE_ROLE: [
    'ការស្នាក់នៅម្នាក់ឯងតម្រូវឱ្យមានមុខតំណែងដែលមានសិទ្ធិ និងគ្មានអ្នកស្នាក់នៅបន្ថែម។',
    'Private use requires an eligible position and no additional residents.',
  ],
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
  signout: ['ចាកចេញពីគណនី', 'Sign Out'],
  passwordChange: ['ប្តូរពាក្យសម្ងាត់', 'Change password'],
  LOGIN: ['ឈ្មោះអ្នកប្រើ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។', 'Incorrect username or password.'],
  AUTH: ['សូមចូលគណនីម្តងទៀត។', 'Please sign in again.'],
  EXPIRED: ['ពាក្យសម្ងាត់បណ្ដោះអាសន្នផុតកំណត់។ សូមទាក់ទង HR។', 'Temporary password expired. Contact HR.'],
  DENIED: ['អ្នកគ្មានសិទ្ធិធ្វើប្រតិបត្តិការនេះទេ។', 'You do not have permission for this action.'],
  INVALID: ['សូមពិនិត្យព័ត៌មានដែលបានបញ្ចូល។', 'Check the fields and try again.'],
  STALE: ['ទិន្នន័យបានផ្លាស់ប្តូរ។ សូមផ្ទុកឡើងវិញ។', 'Record changed. Refresh and try again.'],
  FULL: [
    'បន្ទប់នេះមិនមានកន្លែងគ្រប់គ្រាន់ទេ។ សូមជ្រើសរើសបន្ទប់ផ្សេង។',
    'Insufficient space. Choose another room.',
  ],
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
Object.assign(labels, moreLabels)
const l = (k) => labels[k]?.[km ? 0 : 1] || k
const ico = {
  ...newMenuIcons,
  villages: MapPinned,
  home: LayoutDashboard,
  menu: LayoutGrid,
  rooms: BedDouble,
  trail: History,
  cleaning: CalendarDays,
  residents: Users,
  users: UserCheck,
  requests: ClipboardCheck,
  keys: KeyRound,
  inventory: Package,
  importData: FileUp,
  reports: ChartNoAxesCombined,
  sync: Cloud,
  account: UserRound,
  checkin: House,
  checkout: DoorOpen,
  transfer: ArrowRightLeft,
  repair: Wrench,
  replace: Package,
}
const open = (r) => !['closed', 'rejected', 'cancelled', 'done'].includes(r.state)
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
  const res = await (__PREVIEW__ && globalThis.staffDemo ? globalThis.staffDemo.fetch : fetch)(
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
  return <img className="logo" src={asset('/logo.png')} alt="Kirirom Paradise" />
}
function Title() {
  return (
    <div className="brandtext">
      {t('កម្មវិធីគ្រប់គ្រងបន្ទប់ស្នាក់នៅបុគ្គលិក', 'Staff Accommodation')}{' '}
      <strong>{t('ឋានសួគ៌គីរីរម្យ', 'System')}</strong>
    </div>
  )
}
// Keep the native picker and allow the selected job title to wrap.
function PositionSelect({ opts, placeholder, ...props }) {
  const [selected, setSelected] = useState(props.defaultValue || (!placeholder && opts[0]?.id))
  return (
    <div className="position-select">
      <span aria-hidden="true">{opts.find((x) => x.id === selected)?.label || placeholder}</span>
      <ChevronDown aria-hidden="true" />
      <select
        {...props}
        onChange={(e) => {
          setSelected(e.target.value)
          props.onChange?.(e)
        }}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {opts.map((x) => (
          <option key={x.id} value={x.id}>
            {x.label}
          </option>
        ))}
      </select>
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
      {opts && /^position\d*$/.test(name) ? (
        <PositionSelect
          {...props}
          opts={opts}
          placeholder={first || (empty && t('ជ្រើសរើស', 'Choose'))}
        />
      ) : opts ? (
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
          <input
            maxLength={type === 'password' ? 160 : 96}
            {...props}
            type={show ? 'text' : type}
          />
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
  const demo = __PREVIEW__ && globalThis.staffDemo
  const [help, setHelp] = useState(false)
  function sign(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    doIt(
      async () => {
        if (reset) return changePw(f, data.me.username)
        return api('login', {
          username: f.username,
          proof: await credential(f.username, f.password),
        })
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
      <form className={'login' + (demo ? ' wf-login' : '')} onSubmit={sign}>
        {__PREVIEW__ && (
          <div className="preview-note">
            {t('កំណែសាកល្បង · សូមប្រើតែទិន្នន័យសាកល្បង', 'Preview · Use test data only')}
          </div>
        )}
        <h2>
          <span className="blockicon">
            <KeyRound />
          </span>
          {reset ? l('passwordChange') : t('ចូលប្រើគណនី', 'Sign in')}
        </h2>
        <p>
          {reset
            ? t(
                'សូមបង្កើតពាក្យសម្ងាត់ផ្ទាល់ខ្លួន មុនចូលប្រើកម្មវិធី។',
                'Create your own password before using the app.',
              )
            : t(
                'ប្រើឈ្មោះអ្នកប្រើ និងពាក្យសម្ងាត់ដែល HR ផ្តល់ជូន។',
                'Use the username and password provided by HR.',
              )}
        </p>
        {reset ? (
          <PasswordFields initial />
        ) : (
          <>
            {demo && (
              <div className="wf-demo-login">
                <label>
                  {t('ជ្រើសគណនីសាកល្បង', 'Choose a test account')}
                  <select
                    name="demoAccount"
                    defaultValue="staff"
                    onChange={(e) => {
                      const f = e.currentTarget.form
                      f.elements.username.value = e.target.value
                      f.elements.password.value = demo.password
                    }}
                  >
                    {demo.roles.map((u) => (
                      <option key={u.id} value={u.id}>
                        {l(u.role)} · {u.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <Input
              name="username"
              value={demo ? 'staff' : ''}
              autoComplete="username"
              spellCheck="false"
              autoCapitalize="none"
              placeholder={t('បញ្ចូលឈ្មោះអ្នកប្រើ', 'Enter your username')}
            />
            <Input
              name="password"
              value={demo ? demo.password : ''}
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
const translated = (options, key) => options[key]?.[km ? 0 : 1] || l('staff')
const choices = (options) =>
  Object.entries(options).map(([id, labels]) => ({ id, label: labels[km ? 0 : 1] }))
const vLabel = (v) => v?.[km ? 'km' : 'en'] || '—'
function VillagePicker({ ctx: c }) {
  return (
    <select
      className="village-choice"
      aria-label={l('village')}
      value={c.village}
      onChange={(e) => c.setVillage(e.target.value)}
    >
      <option value="">{l('allVillages')}</option>
      {c.d.villages.map((v) => (
        <option key={v.id} value={v.id}>
          {vLabel(v)}
        </option>
      ))}
    </select>
  )
}
function VillageDirectory({ ctx: c }) {
  return (
    <Card
      title={l('villages')}
      right={<Button onClick={() => c.openModal('villageAdd')}>{l('villageAdd')}</Button>}
    >
      <div className="village-directory">
        {villageStats(c.d.villages, c.d.rooms).map((v) => (
          <article className="village-tile" key={v.id}>
            <div className="row">
              <span className="v-code">
                <MapPinned />
                {v.id}
              </span>
              <Badge v={v.active ? 'active' : 'offline'} />
            </div>
            <h3 lang="km">{v.km}</h3>
            <small lang="en">{v.en}</small>
            <div className="v-numbers">
              <span>
                {l('room')} <b>{v.n}</b>
              </span>
              <span>
                {l('occupied')} <b>{v.used}</b>
              </span>
              <span>
                {l('free')} <b>{v.free}</b>
              </span>
            </div>
            <div className="row">
              <button className="go" onClick={() => c.openModal('villageEdit', v)}>
                <PenLine />
                {t('កែព័ត៌មាន', 'Edit')}
              </button>
              <Go
                onClick={() => {
                  c.go('rooms')
                  c.setVillage(v.id)
                }}
              >
                {l('rooms')}
              </Go>
            </div>
          </article>
        ))}
      </div>
    </Card>
  )
}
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
  const villages = villageStats(
    d.villages.filter((v) => v.active),
    d.rooms,
  )
  const held = allCap - used - free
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
      <Shortcuts c={c} />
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
            <Card
              title={t('អត្រាស្នាក់នៅ', 'Occupancy')}
              cls="occupancy-card"
              right={<ChartNoAxesCombined />}
            >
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
                {held > 0 && (
                  <span>
                    {l('held')} {held}
                  </span>
                )}
              </div>
            </Card>
            <Card
              title={'PHUM Dashboard'}
              right={
                <Go onClick={() => go(admin ? 'villages' : 'rooms')}>
                  {admin ? l('villages') : l('rooms')}
                </Go>
              }
            >
              {!villages.length ? (
                <Empty>{t('មិនមានភូមិកំពុងប្រើទេ។', 'No active villages.')}</Empty>
              ) : (
                <>
                  <div className="village head">
                    <span>{l('village')}</span>
                    <span>{l('room')}</span>
                    <span>{t('អ្នកនៅ / ចំណុះ', 'In use / Total')}</span>
                    <span>{t('ទំនេរ', 'Free')}</span>
                  </div>
                  {villages.map(({ id: v, n, used, cap, free: spaces, rate, held: reserved }) => (
                    <button
                      key={v}
                      className={
                        'village ' +
                        (!cap ? 'neutral' : !spaces ? 'filled' : rate >= 80 ? 'near' : 'available')
                      }
                      onClick={() => {
                        go('rooms')
                        c.setVillage(v)
                      }}
                    >
                      <b>
                        <span className="village-id">{v}</span>
                        <span>{vLabel(c.registry[v])}</span>
                      </b>
                      <span>{n}</span>
                      <span className="v-usage">
                        <span>
                          {used} / {cap} <small>{rate}%</small>
                        </span>
                        <i>
                          <i style={{ width: rate + '%' }} />
                        </i>
                      </span>
                      <span
                        className="v-free"
                        title={reserved ? l('held') + ' ' + reserved : undefined}
                      >
                        {spaces}
                      </span>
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
              {stay.private_use === 1 && <Badge v="private" />}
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
            {r.item && ' · ' + itemName(r.item, c)}
          </b>
          <small>
            {c.users[r.user_id]?.name ||
              r[km ? 'requester_km' : 'requester_en'] ||
              r.requester_name ||
              r.id.slice(0, 10)}
          </small>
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
  if (page === 'repairMenu' || (page === 'approver' && (hr || me.role === 'lead')))
    return <Queue key={page} c={c} />
  if (page === 'alerts' && hr) return <Alerts c={c} />
  if (hr && page === 'rooms') return <Phum c={c} />
  if (hr && page === 'trail')
    return (
      <Card title={l('trail')}>
        <HistoryList c={c} />
      </Card>
    )
  if (hr && page === 'cleaning') return <Cleaning c={c} />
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
  const matchesVillage = (rid) => !village || c.rooms[rid]?.village === village
  if (page === 'villages' && admin) return <VillageDirectory ctx={c} />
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
  if (page === 'importData' && hr) return <ImportData {...{ km, api, ctx: c }} />
  if (page === 'reports')
    return (
      <Card title={t('ទាញយករបាយការណ៍', 'Download reports')}>
        <p>
          {t(
            'ឯកសារ CSV អាចបើកក្នុង Excel ឬ Google Sheets។',
            'CSV files open in Excel or Google Sheets.',
          )}
        </p>
        <VillagePicker ctx={c} />
        <div className="reports">
          {[
            'Rooms',
            'Residents',
            'Stays',
            'Requests',
            'Keys',
            'Inventory',
            'Villages',
            'Repair Requests',
            'Repair History',
            'Telegram Log',
          ].map((n, i) => (
            <button
              className="record"
              key={n}
              onClick={() =>
                run(
                  async () =>
                    exportCsv(
                      await api(i >= 7 ? 'repairReport' : 'report', {
                        village,
                        language: km ? 'km' : 'en',
                      }),
                      n,
                    ),
                  'quiet',
                )
              }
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
                  l('villages'),
                  l('Repair Requests'),
                  l('Repair History'),
                  l('Telegram Log'),
                ][i]
              }
              <ArrowDownToLine />
            </button>
          ))}
        </div>
        {admin && <Go onClick={() => go('sync')}>Google Sheets & Drive</Go>}
      </Card>
    )
  if (page === 'sync' && admin)
    return (
      <>
        <RepairSync c={c} />
        {!__PREVIEW__ && <ProfileSync c={c} />}
        {!__PREVIEW__ && <CleaningSync c={c} />}
        {!__PREVIEW__ && <Sync ctx={c} />}
      </>
    )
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
        (r.available && (filter === 'free' ? r.free > 0 : r.free === 0))),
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
        {['rooms', 'residents', 'keys', 'inventory', 'requests'].includes(page) && hr && (
          <VillagePicker ctx={c} />
        )}
        {page === 'residents' && (
          <select
            aria-label={l('resident_type')}
            value={c.residentFilter}
            onChange={(e) => c.setResidentFilter(e.target.value)}
          >
            <option value="">{t('គ្រប់ប្រភេទ', 'All resident types')}</option>
            {choices(residentTypes).map((v) => (
              <option value={v.id} key={v.id}>
                {v.label}
              </option>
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
          {list(
            roomPage.map((r) => ({ ...r, place: vLabel(c.registry[r.village]) })),
            (r) => (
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
                        : r.private_use
                          ? 'private'
                          : r.free === 0
                            ? t('ពេញ', 'Full')
                            : l('free') + ' ' + r.free
                    }
                  />
                </div>
                <h3>{r.number}</h3>
                <small>{r.place}</small>
                <progress max={r.capacity} value={r.used} />
                <div className="row">
                  <span>{l('occupied')}</span>
                  <b>
                    {r.used} / {r.capacity}
                  </b>
                </div>
              </button>
            ),
          )}
        </div>
      )}
      {page === 'users' &&
        list(d.users, (x) => (
          <button className="record" key={x.id} onClick={() => openModal('manage', x)}>
            <Avatar me={x} />
            <span>
              <b>{x.name}</b>
              <small>
                {x.emp} · {x.username} · {translated(residentTypes, x.resident_type)}
                {' · ' + translated(positions, x.position)}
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
            .filter(
              (s) =>
                matchesVillage(s.room_id) &&
                (!c.residentFilter || users[s.user_id]?.resident_type === c.residentFilter) &&
                (filter === 'past' ? !!s.departure : !s.departure),
            )
            .map((x) => ({
              ...x,
              person: users[x.user_id]?.name,
              employee: users[x.user_id]?.emp,
              kind: translated(residentTypes, users[x.user_id]?.resident_type),
              job: translated(positions, users[x.user_id]?.position),
              location: roomLabel(x.room_id),
            })),
          (x) => (
            <div className="record wrap" key={x.id}>
              <span>
                <b>{x.person}</b>
                <small>
                  {x.employee} · {x.kind}
                  {x.family > 0 && ' · ' + l('family') + ' +' + x.family}
                </small>
                <small>{x.job}</small>
              </span>
              <span>
                {x.location} {x.private_use === 1 && <Badge v="private" />}
                <small>
                  {date(x.arrival, true)}
                  {x.departure && ' → ' + date(x.departure, true)}
                </small>
              </span>
              {hr && (
                <Go onClick={() => openModal('trail', { id: x.user_id })}>
                  <History />
                  {l('trail')}
                </Go>
              )}
              {hr && !x.departure && (
                <Go
                  onClick={() => openModal('newRequest', { user_id: x.user_id, type: 'transfer' })}
                >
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
              (matchesVillage(x.room_id) || matchesVillage(x.target)) &&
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
          d.keys
            .filter((k) => matchesVillage(k.room_id))
            .map((k) => ({ ...k, person: users[k.user_id]?.name, location: roomLabel(k.room_id) })),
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
          d.inventory
            .filter((x) => matchesVillage(x.room_id))
            .map((x) => ({ ...x, location: roomLabel(x.room_id) })),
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
                <button
                  className="icon"
                  onClick={() => openModal('addItem', x)}
                  aria-label={l('save')}
                >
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
  if (__PREVIEW__)
    return (
      <Card title="Google Sheets & Drive" right={<Cloud />}>
        <p>
          {t(
            'ទិន្នន័យសាកល្បងរក្សាទុកដាច់ដោយឡែក។ កំណែនេះមិនផ្ញើទិន្នន័យ ឬរូបភាពទៅ Google Sheets និង Drive ទេ។',
            'This preview stores test records separately. Synchronization with Google Sheets and Drive is off.',
          )}
        </p>
      </Card>
    )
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
                <a
                  href="https://script.google.com/home/projects/create"
                  target="_blank"
                  rel="noreferrer"
                >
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
  const bitmap = await decode(file)
  if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 65000000)
    throw Error('PHOTO')
  let scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  for (let i = 0; i < 5; i++) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const r = canvas.toDataURL('image/jpeg', 0.82)
    if (r.length < 710000) {
      bitmap.close?.()
      return r
    }
    scale *= 0.77
  }
  bitmap.close?.()
  throw Error('PHOTO')
}
function ResidentFields({ person }) {
  return (
    <>
      <Input
        name="resident_type"
        opts={choices(residentTypes)}
        empty
        value={person?.resident_type}
      />
      <Input name="position" opts={choices(positions)} empty value={person?.position} />
      <small>
        {t(
          'ប្រភេទអ្នកស្នាក់នៅអាចចម្រុះគ្នាក្នុងភូមិតែមួយ។ សិទ្ធិស្នាក់នៅម្នាក់ឯងអាស្រ័យលើមុខតំណែង។',
          'Any resident type can live in any village. Position determines eligibility for private use.',
        )}
      </small>
    </>
  )
}
function AllocationFields({ ctx: c, user, current, record, approve = false }) {
  const personal = c.users[user]
  const eligible = c.hr && canLiveAlone(personal?.position)
  const [solo, setSolo] = useState(eligible && !!record.private_use)
  const [family, setFamily] = useState(approve ? record.family : current?.family || 0)
  return (
    <>
      {c.hr && personal && (
        <p className="person-brief">
          <UserRound />
          <span>
            {translated(residentTypes, personal.resident_type)} ·{' '}
            {translated(positions, personal.position)}
          </span>
        </p>
      )}
      {eligible && (!approve || record.family === 0) && (
        <>
          <Input
            name="private_use"
            value={solo ? 1 : 0}
            opts={[
              { id: 0, label: l('shared') },
              { id: 1, label: l('private') },
            ]}
            onChange={(e) => {
              setSolo(e.target.value === '1')
              if (e.target.value === '1') setFamily(0)
            }}
          />
          {solo && (
            <small className="private-note">
              {t(
                'អាចជ្រើសតែបន្ទប់ទំនេរ។ បន្ទប់នេះនឹងរក្សាទុកសម្រាប់អ្នកស្នាក់នៅម្នាក់រហូតដល់ចាកចេញ ឬផ្លាស់បន្ទប់។',
                'Only empty rooms are available. The entire room is reserved until transfer or check-out.',
              )}
            </small>
          )}
        </>
      )}
      {!approve &&
        (!solo ? (
          <Input
            name="family"
            label={l('familyCount')}
            type="number"
            min="0"
            max="30"
            value={family}
            onChange={(e) => setFamily(e.target.value)}
          />
        ) : (
          <input type="hidden" name="family" value="0" />
        ))}
      {!approve && !solo && (
        <small className="rp-note">
          {t(
            'សូមដាក់ 0 បើស្នាក់នៅម្នាក់ឯង។ កុំរាប់បញ្ចូលបុគ្គលិកក្នុងចំនួនសមាជិកគ្រួសារបន្ថែម។',
            'Enter 0 for the employee alone. Count only additional family members.',
          )}
        </small>
      )}
      {c.hr || c.d.rooms.length > 0 ? (
        <RoomPicker
          c={c}
          initial={record.target}
          currentRoom={current?.room_id}
          family={family}
          solo={solo}
          approve={approve}
        />
      ) : (
        <p className="person-brief">
          <Users />{' '}
          {t(
            'ចំនួនអ្នកស្នាក់នៅសរុប ' + (1 + Number(family)) + ' នាក់។ HR នឹងជ្រើសរើសបន្ទប់។',
            'Total residents ' + (1 + Number(family)) + '. HR will assign a room.',
          )}
        </p>
      )}
    </>
  )
}
function Modal({ ctx: c }) {
  const { mode, x } = c.modal,
    { d, me, hr, admin, users, roomLabel, run, busy, msg, openModal, close } = c
  const [script, setScript] = useState(''),
    [copied, setCopied] = useState(false)
  const active = d.stays.filter((s) => !s.departure)
  const roomOpts = d.rooms
    .filter((r) => r.available)
    .map((r) => ({
      id: r.id,
      label: roomLabel(r.id) + ' · ' + r.free + ' ' + t('ទំនេរ', 'free'),
    }))
  const options = (arr) => arr.map((u) => ({ id: u.id, label: u.name + ' · ' + u.emp }))
  const titles = {
    manage: x.name,
    repairAddon: 'Google Sheets · ' + l('Repair History'),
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
    if (mode === 'repairAddon')
      api('repairAddon', {})
        .then((v) => setScript(v.script))
        .catch(() => setScript(l('ERROR')))
  }, [])
  const submit = (e) => {
    e.preventDefault()
    const b = Object.fromEntries(new FormData(e.currentTarget))
    run(
      async () => {
        if (mode === 'connect') {
          const res = await api(
            x.profiles ? 'profileConnect' : x.clean ? 'cleanConnect' : 'connect',
            {},
          )
          setScript(res.script)
          return
        }
        if (mode === 'disconnect')
          return api(
            x.profiles ? 'profileDisconnect' : x.clean ? 'cleanDisconnect' : 'disconnect',
            {},
          )
        if (mode === 'passwordChange') return changePw(b, me.username)
        if (mode === 'residentProfile' || mode === 'addUser') {
          const contact = readProfile(b)
          if (contact.phone || contact.emergency || contact.image) b.contact = contact
          for (const k of Object.keys(b)) if (k.startsWith('profile_')) delete b[k]
        }
        if (mode === 'addUser' || mode === 'reset') {
          const v = await credential(b.username || x.username, b.password)
          delete b.password
          return api(mode === 'addUser' ? 'user' : 'reset', { ...b, id: x.id, proof: v })
        }
        if (mode === 'villageAdd' || mode === 'villageEdit')
          return api('village', { ...b, id: x.id })
        if (mode === 'residentProfile') return api('residentProfile', { ...b, id: x.id })
        if (mode === 'addRoom') return api('room', { ...b, id: x.id })
        if (mode === 'addKey' || mode === 'returnKey') return api('key', { ...b, id: x.id })
        if (mode === 'addItem')
          return api('inventory', x.id ? { ...b, room_id: x.room_id, item: x.item } : b)
      },
      mode === 'passwordChange' ? 'changed' : mode === 'connect' ? 'stay' : 'save',
    )
  }
  const showSubmit = !['manage', 'room', 'repairAddon'].includes(mode) && !script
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
        {['villageAdd', 'villageEdit'].includes(mode) && (
          <>
            <Input
              name="km"
              label={t('ឈ្មោះភូមិជាភាសាខ្មែរ', 'Village name in Khmer')}
              maxLength={90}
              value={x.km}
            />
            <Input
              name="en"
              label={t('ឈ្មោះភូមិជាភាសាអង់គ្លេស', 'Village name in English')}
              maxLength={90}
              value={x.en}
            />
            <Input
              name="active"
              label={l('status')}
              opts={[
                { id: 1, label: l('active') },
                { id: 0, label: l('offline') },
              ]}
              value={x.active ?? 1}
            />
          </>
        )}
        {mode === 'residentProfile' && (
          <>
            <p>
              {x.name} · {x.emp}
            </p>
            <div className="pair">
              <Input
                name="name_km"
                optional
                label={t('ឈ្មោះខ្មែរ', 'Khmer name')}
                value={x.name_km || (!x.name_en && /[\u1780-\u17ff]/.test(x.name) ? x.name : '')}
              />
              <Input
                name="name_en"
                optional
                label={t('ឈ្មោះអង់គ្លេស', 'English name')}
                value={x.name_en || (!x.name_km && !/[\u1780-\u17ff]/.test(x.name) ? x.name : '')}
              />
            </div>
            <ResidentFields person={x} />
            <ProfileFields c={c} uid={x.id} optional />
          </>
        )}
        {mode === 'room' && (
          <>
            <p>
              {roomLabel(x.id)} · {l(x.private_use ? 'private' : 'shared')}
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
                    {s.family > 0 ? ' +' + s.family : ''} ·{' '}
                    {translated(residentTypes, users[s.user_id]?.resident_type)}
                  </div>
                ))}
            {hr && (
              <div className="actions">
                <Button type="button" icon={PenLine} onClick={() => openModal('addRoom', x)}>
                  {t('កែព័ត៌មាន', 'Edit room')}
                </Button>
                {x.available === 1 && x.free > 0 && (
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
                <Input
                  name="village"
                  empty
                  value={c.village}
                  opts={d.villages
                    .filter((v) => v.active)
                    .map((v) => ({ id: v.id, label: vLabel(v) }))}
                />
                <Input name="number" maxLength={40} />
                <small>
                  {t('លេខបន្ទប់ត្រូវតែមិនស្ទួននៅគ្រប់ភូមិ។', 'Use a unique room number across all villages.')}
                </small>
              </>
            )}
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
            <p>
              {translated(residentTypes, x.resident_type)} · {translated(positions, x.position)}
            </p>
            <Button type="button" icon={PenLine} onClick={() => openModal('residentProfile', x)}>
              {l('residentProfile')}
            </Button>
            {admin && ['tech', 'lead'].includes(x.role) && (
              <Button
                type="button"
                disabled={busy}
                icon={ShieldCheck}
                onClick={() => {
                  const role = x.role === 'tech' ? 'lead' : 'tech'
                  if (
                    confirm(
                      t('ប្ដូរសិទ្ធិ និងបិទវគ្គចូលគណនីរបស់ ', 'Change access and end sessions for ') +
                        x.name +
                        ' → ' +
                        l(role) +
                        '?',
                    )
                  )
                    run(() => api('leadAccess', { id: x.id, enabled: role === 'lead' ? 1 : 0 }))
                }}
              >
                {t('ប្ដូរសិទ្ធិទៅជា ', 'Change access to ') + l(x.role === 'tech' ? 'lead' : 'tech')}
              </Button>
            )}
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
            <div className="pair">
              <Input name="name_km" label={t('ឈ្មោះខ្មែរ', 'Khmer name')} />
              <Input name="name_en" label={t('ឈ្មោះអង់គ្លេស', 'English name')} />
            </div>
            <div className="pair">
              <Input name="emp" maxLength={40} />
              <Input name="role" opts={['staff', 'tech', 'lead', 'officer', 'admin']} />
            </div>
            <div className="pair">
              <Input name="unit" optional />
              <Input name="dept" optional />
            </div>
            <ResidentFields />
            <ProfileFields c={c} optional />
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
        {(mode === 'connect' || (mode === 'repairAddon' && script)) &&
          (!script ? (
            <p>
              {x.profiles
                ? t(
                    'កូដនេះអាចអានរូបថត លេខទំនាក់ទំនង និងព័ត៌មានស្នាក់នៅ។ ប្រើតែក្នុងគណនី Google ឯកជនរបស់ HR។ កូដមុនសម្រាប់ព័ត៌មាននេះនឹងឈប់ដំណើរការ។',
                    'This private script can read resident photos, phone numbers and stay details. Use only the HR folder owner’s Google account. This replaces the previous resident script.',
                  )
                : x.clean
                  ? t(
                      'កូដនេះចម្លងតែកំណត់ត្រា និងរូបភាពសម្អាត។ កូដសម្អាតចាស់នឹងឈប់ដំណើរការ។',
                      'This script can read cleaning records and evidence only. It revokes the previous cleaning script.',
                    )
                  : t(
                      'កូដនេះអាចអានរបាយការណ៍ទូទៅ និងរូបភាពថែទាំ។ កូដចាស់នឹងត្រូវបានបិទ។',
                      'This script exports general reports and maintenance photos. It replaces the previous general export.',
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
    [residentFilter, setResidentFilter] = useState(''),
    [filter, setFilter] = useState('all'),
    [receipt, setReceipt] = useState(null),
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
    setReceipt(null)
    setSearch('')
    setFilter('all')
    setVillage('')
    setResidentFilter('')
    setMsg('')
    setModal(null)
    window.scrollTo({ top: 0 })
  }
  const logout = async () => {
    if (busy) return
    setBusy(true)
    ticket.current++
    try {
      await api('logout', {})
      ticket.current++
      go('home')
      setD(null)
      setRail(false)
    } catch {
      setMsg('ERROR')
    } finally {
      setBusy(false)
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
  useEffect(() => {
    if (!d?.requests) return
    const openLink = () => {
      const id = location.hash.match(/^#request=([a-zA-Z0-9-]+)$/)?.[1]
      if (!id) return
      const r = d.requests.find((v) => v.id === id)
      if (r) openModal('decision', r)
      else setMsg('DENIED')
      history.replaceState(null, '', location.pathname + location.search)
    }
    openLink()
    window.addEventListener('hashchange', openLink)
    return () => window.removeEventListener('hashchange', openLink)
  }, [d])
  if (d === undefined)
    return (
      <div className="splash">
        <Logo />
        <RefreshCw className="spin" />
      </div>
    )
  if (!d || d.reset) return <Login {...{ data: d, toggle, doIt: run, busy, msg, clear: logout }} />
  const localized = (u) => ({ ...u, name: withName(u, km) })
  const roster = d.users.map(localized)
  const me = localized(d.me),
    admin = me.role === 'admin',
    hr = hrRoles.includes(me.role)
  const registry = rows(d.villages),
    rooms = rows(d.rooms),
    users = rows(roster)
  const roomLabel = (id, alt) => {
    let r = rooms[id]
    return r ? [vLabel(registry[r.village]), r.number].join(' / ') : alt || '—'
  }
  const active = d.rooms.filter((r) => r.available),
    allCap = active.reduce((a, r) => a + r.capacity, 0),
    used = active.reduce((a, r) => a + r.used, 0),
    free = active.reduce((a, r) => a + r.free, 0)
  const pending = d.requests.filter(open),
    stay = d.stays.find((x) => !x.departure && x.user_id === me.id)
  const nav = [
    'home',
    'menu',
    'rooms',
    ...(hr ? ['residents', 'trail', 'cleaning'] : []),
    ...(hr || me.role === 'lead' ? ['approver'] : []),
    'repairMenu',
    ...(hr ? ['alerts'] : []),
    'requests',
    'keys',
    'inventory',
    ...(hr ? ['importData', 'reports'] : []),
    ...(admin ? ['villages', 'users', 'sync'] : []),
    'account',
  ]
  const ctx = {
    t,
    l,
    km,
    api,
    date,
    compress,
    Input,
    Button,
    Card,
    Submit,
    VillagePicker,
    exportCsv,
    vLabel,
    choices,
    receipt,
    setReceipt,
    registry,
    residentFilter,
    setResidentFilter,
    page,
    go,
    d: { ...d, users: roster, me },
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
    refresh,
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
        {k === 'rooms' && hr ? 'PHUM Dashboard' : l(k)}
        {k === 'approver' && todo(ctx).length > 0 && (
          <span className="count">{todo(ctx).length}</span>
        )}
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
              {k === (hr || me.role === 'lead' ? 'approver' : 'repairMenu') && (
                <small>{t('ការងារប្រចាំថ្ងៃ', 'Daily tasks')}</small>
              )}
              {k === 'importData' && <small>{t('គ្រប់គ្រងទិន្នន័យ', 'Data')}</small>}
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
          <h2>
            {page === 'rooms' && hr ? 'PHUM Dashboard' : l(page)}
            {__PREVIEW__ && <span className="test-flag">{t('សាកល្បង', 'Preview')}</span>}
          </h2>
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
          <button
            className="sign-out"
            title={l('signout')}
            aria-label={l('signout')}
            disabled={busy}
            onClick={logout}
          >
            <LogOut aria-hidden="true" />
            <span>{l('signout')}</span>
          </button>
        </header>
        {__PREVIEW__ && globalThis.staffDemo && (
          <div className="wf-role">
            <b>{t('សាកល្បង', 'Preview')}</b>
            <span>{t('ប្ដូរតួនាទី', 'Switch role')}</span>
            <select
              aria-label="Demo account"
              value={me.username}
              disabled={busy}
              onChange={(e) => {
                const username = e.target.value
                run(async () => {
                  await api('login', {
                    username,
                    proof: await credential(username, globalThis.staffDemo.password),
                  })
                  go(
                    ['staff', 'tech'].includes(username)
                      ? 'repairMenu'
                      : username === 'newstaff'
                        ? 'home'
                        : 'approver',
                  )
                }, 'refresh')
              }}
            >
              {globalThis.staffDemo.roles.map((u) => (
                <option key={u.id} value={u.id}>
                  {l(u.role)} · {u.name}
                </option>
              ))}
            </select>
            <small>{t('រក្សាទុកតែលើឧបករណ៍នេះ', 'On this device only')}</small>
          </div>
        )}
        <div className={'content ' + (page === 'home' ? 'overview' : '')}>
          {!modal && <Notice msg={msg} />}
          {page === 'home' ? <Dashboard ctx={ctx} /> : <Lists ctx={ctx} />}
        </div>
      </main>
      <nav className="bottom">
        {[
          'home',
          'menu',
          hr || me.role === 'lead' ? 'approver' : 'repairMenu',
          'requests',
          'account',
        ].map(link)}
      </nav>
      {modal &&
        (['newRequest', 'decision', 'message'].includes(modal.mode) ? (
          <WorkflowModal
            key={modal.mode + '-' + (modal.x.id || '')}
            c={ctx}
            AllocationFields={AllocationFields}
          />
        ) : hr && modal.mode === 'residentEdit' ? (
          <ResidentEdit c={ctx} Pop={Pop} />
        ) : hr && modal.mode === 'room' ? (
          <RoomDetail c={ctx} />
        ) : hr && modal.mode === 'place' ? (
          <Placement c={ctx} />
        ) : hr && modal.mode === 'trail' ? (
          <Pop c={ctx} title={l('trail')}>
            <HistoryList c={ctx} />
          </Pop>
        ) : hr && ['cleanPlan', 'cleanActual'].includes(modal.mode) ? (
          <CleanForm c={ctx} />
        ) : (
          <Modal key={modal.mode} ctx={ctx} />
        ))}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
