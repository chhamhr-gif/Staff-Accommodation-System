import { positions } from './housing.mjs'
export const damage = {
  electrical: ['ប្រព័ន្ធភ្លើង', 'Electrical system'],
  water: ['ប្រព័ន្ធទឹក', 'Plumbing / water supply'],
  bathroom: ['បន្ទប់ទឹកខូច', 'Bathroom damage'],
  lock: ['សោទ្វារខូច ឬខូចទ្វារ', 'Broken door or lock'],
  window: ['ខូចបង្អួច', 'Damaged window'],
  roof: ['បន្ទប់លិចទឹកពីដំបូល', 'Roof leak / water ingress'],
  wall: ['ជញ្ជាំងបែកបាក់ ឬប្រេះ', 'Damaged or cracked wall'],
  bed: ['គ្រែដេកខូច', 'Broken bed'],
  fan: ['កង្ហារខូច', 'Broken fan'],
  other: ['ការខូចខាតផ្សេងៗ', 'Other damage'],
}
export const damageCode = (value) =>
  Object.keys(damage).find((k) => k === value || damage[k].includes(value))
export const typesKM = {
  repair: 'ស្នើសុំជាងជួសជុល',
  checkin: 'ស្នើសុំចូលស្នាក់នៅ',
  checkout: 'ស្នើសុំចាកចេញ',
  transfer: 'ស្នើសុំផ្លាស់ប្ដូរបន្ទប់',
  replace: 'ស្នើសុំប្ដូរសម្ភារៈ',
}
export const statusKM = {
  pending: 'រង់ចាំពិនិត្យ',
  reviewed: 'រង់ចាំអនុម័ត',
  approved: 'រង់ចាំចាត់ជាង',
  assigned: 'បានចាត់តាំងជាង',
  working: 'កំពុងជួសជុល',
  done: 'បានជួសជុលរួចរាល់',
  closed: 'បានបិទសំណើ',
  cancelled: 'បានលុបចោល',
  rejected: 'បានបដិសេធ',
  correction: 'រង់ចាំកែតម្រូវ',
}
export const actionsFor = (r, me) => {
  const owner = r.user_id === me.id,
    hr = ['admin', 'officer'].includes(me.role),
    admin = me.role === 'admin'
  const check = !owner && (r.type === 'repair' ? me.role === 'officer' : hr)
  const canApprove = !owner && admin
  switch (r.state) {
    case 'pending':
      return owner ? ['cancel'] : check ? ['review', 'return', 'reject'] : []
    case 'reviewed':
      return canApprove ? ['approve', 'return', 'reject'] : []
    case 'correction':
      return owner ? ['resubmit', 'cancel'] : hr ? ['resubmit'] : []
    case 'approved':
      return me.role === 'lead' && r.type === 'repair' && !owner ? ['assign'] : []
    case 'assigned':
    case 'working':
      if (me.role === 'lead' && r.type === 'repair' && !owner) return ['reassign']
      return r.tech === me.id && me.role === 'tech'
        ? [r.state === 'assigned' ? 'accept' : 'complete']
        : []
    case 'done':
      return owner || admin ? ['close', 'reopen'] : []
    default:
      return []
  }
}
export const digits = (s) => String(s).replace(/\d/g, (n) => '០១២៣៤៥៦៧៨៩'[n])
export function khDate(time) {
  if (!time) return ''
  const dt = new Date(time.replace(' ', 'T') + 'Z')
  dt.setUTCHours(dt.getUTCHours() + 7)
  return digits(
    [
      dt.getUTCDate(),
      ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'][
        dt.getUTCMonth()
      ],
      dt.getUTCFullYear(),
      'ម៉ោង',
      dt.toISOString().slice(11, 16),
    ].join(' '),
  )
}
export const timeNow = () => new Date().toISOString().slice(0, 19).replace('T', ' ')
export function khText(text, fallback = 'សូមមើលព័ត៌មានក្នុងកម្មវិធី') {
  let value = String(text || '')
    .normalize('NFC')
    .replace(/[\s\u200b]+/g, ' ')
    .trim()
  if (!/[ក-អ]/.test(value) || /[a-z@]/i.test(value) || /(?:[\d០-៩][. ()+\-]*){7,}/.test(value))
    return fallback
  return value
}
export function makeCard(r, person, room, target, events, action, photos = {}) {
  const recent = (k) => events.filter((e) => e.action === k).at(-1)
  const stamp = (e) => (e ? khText(e.actor_name, 'អ្នកទទួលបន្ទុក') + ' · ' + khDate(e.created) : '')
  const type = typesKM[r.type],
    fix = ['repair', 'replace'].includes(r.type)
  const loc = (o) => (o?.number ? o.number + ' · ' + o.km : 'រង់ចាំការចាត់ចែង')
  const category = damage[damageCode(r.item)]?.[0] || khText(r.item, 'ការខូចខាតផ្សេងៗ')
  const name = khText(person?.name_km || person?.name, 'បុគ្គលិកអ្នកស្នើសុំ')
  const label =
    r.type === 'replace'
      ? type + ' · ' + khText(r.item, 'សម្ភារៈក្នុងបន្ទប់')
      : r.type === 'repair'
        ? type + ' · ' + category
        : type
  const when = khDate(r.created),
    title = positions[person?.position]?.[0]?.replace('HR', 'ធនធានមនុស្ស') || 'បុគ្គលិក'
  const info = khText(r.detail),
    to = loc(target),
    from = loc(room)
  const showBoth = r.type === 'transfer'
  const which = r.type === 'checkin' ? target : room
  const location = showBoth ? from + ' ទៅ ' + to : loc(which)
  const complete = fix && ['done', 'closed'].includes(r.state) && !!photos.after
  const result = khText(recent('complete')?.note, 'បានបញ្ចប់ការងារ')
  const checked = stamp(recent('review')),
    approved = stamp(recent('approve')),
    finished = stamp(recent('complete'))
  let caption = [
    'គោរពជូន៖ ប្រធាននាយកដ្ឋានគ្រប់គ្រងបុគ្គលិក និងរដ្ឋបាល',
    'ចម្លងជូន៖ ថ្នាក់ដឹកនាំ និងប្រធានផ្នែកជាងជួសជុល',
    '',
    'ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ៖ ' + name + ' តួនាទី៖ ' + title + ' សូមគោរពស្នើសុំដូចមានបញ្ជាក់ជូនខាងក្រោម៖',
    '',
    '• ប្រភេទការស្នើសុំ៖ ' + label,
    '• លេខបន្ទប់៖ ' + (which?.number || 'រង់ចាំការចាត់ចែង'),
    '• ឈ្មោះភូមិ៖ ' + (which?.km || 'រង់ចាំការចាត់ចែង'),
    ...(showBoth ? ['• ស្នើផ្លាស់ទៅ៖ ' + to] : []),
    '• មូលហេតុ៖ ' + info,
    '• កាលបរិច្ឆេទស្នើសុំ៖ ' + when,
    '',
    'សូមលោក លោកស្រីមេត្តាទទួលនូវការគោរពរាប់អានដ៏ខ្ពង់ខ្ពស់អំពីខ្ញុំបាទ/នាងខ្ញុំ។',
  ].join('\n')
  if (action === 'review')
    caption =
      'គោរពជូនប្រធាននាយកដ្ឋានគ្រប់គ្រងបុគ្គលិក និងរដ្ឋបាល។\nបានត្រួតពិនិត្យដោយ ' + checked + '។ សូមមេត្តាពិនិត្យ និងអនុម័ត។'
  if (action === 'approve')
    caption =
      (r.type === 'repair'
        ? 'គោរពជូនប្រធានផ្នែកជាងជួសជុល។ សូមមេត្តាចាត់តាំងជាង។'
        : 'សូមគោរពជម្រាបថា សំណើនេះបានទទួលការអនុម័ត។') +
      '\nអនុម័តដោយ ' +
      approved +
      '។'
  if (complete)
    caption =
      'សូមគោរពជម្រាបថា ការងារបានបញ្ចប់រួចរាល់។\nជាងទទួលបន្ទុក៖ ' +
      finished +
      '\nលទ្ធផល៖ ' +
      result +
      '\nសូមពិនិត្យរូបភាពមុននិងក្រោយដែលភ្ជាប់ជូន។'
  if (action === 'manual')
    caption = 'សូមគោរពរំលឹកអំពីសំណើរបស់ ' + name + '។\nស្ថានភាព៖ ' + statusKM[r.state]
  if (action === 'reopen') caption = 'សំណើត្រូវបានបើកឡើងវិញ។ សូមមន្ត្រីចុះពិនិត្យម្ដងទៀត។'
  if (!['request', 'resubmit'].includes(action)) caption += '\n' + label + '\n' + location
  caption += '\nលេខសំណើ៖ ' + r.id
  return {
    id: r.id,
    heading: complete ? 'លទ្ធផលជួសជុល' : type,
    label,
    category,
    fix,
    name,
    title,
    when,
    from,
    to,
    showBoth,
    location,
    state: r.state,
    status: !fix && r.state === 'closed' && approved ? 'បានអនុម័ត' : statusKM[r.state],
    info,
    checked,
    approved,
    finished,
    result,
    complete,
    caption,
    before: photos.before,
    after: complete ? photos.after : null,
  }
}
