// Account permissions are independent of resident type and company position.
export const residentTypes = {
  male: ['បុគ្គលិកប្រុស', 'Male staff'],
  female: ['បុគ្គលិកស្រី', 'Female staff'],
  with_family: ['បុគ្គលិកមានគ្រួសារ', 'Staff with family'],
  management: ['ថ្នាក់គ្រប់គ្រង', 'Management'],
  construction: ['កម្មករសំណង់', 'Construction worker'],
  other: ['ផ្សេងៗ', 'Other'],
}
export const positions = {
  general: ['បុគ្គលិកទូទៅ', 'General Staff'],
  hr_staff: ['បុគ្គលិក HR', 'HR Staff'],
  hr_deputy: ['អនុប្រធានផ្នែក HR', 'Deputy HR Section Head'],
  deputy_head: ['អនុប្រធានផ្នែកផ្សេងៗ', 'Deputy Section Head (Other Departments)'],
  department_head: ['ប្រធានគ្រប់គ្រងផ្នែក ឬប្រធាននាយកដ្ឋាន', 'Section or Department Head'],
  hr_admin_head: ['ប្រធាននាយកដ្ឋានគ្រប់គ្រងបុគ្គលិក និងរដ្ឋបាល', 'Head of Human Resources and Administration'],
  resort_ops: ['ប្រធានប្រតិបត្តិការរីស៊ត', 'Resort Operations Manager'],
  resort_gm: ['អ្នកគ្រប់គ្រងទូទៅរីស៊ត', 'Resort General Manager'],
}
// Existing workbooks and previously opened forms may still send a legacy title.
export function positionCode(input) {
  const value = String(input ?? '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
  if (['other', 'ផ្សេងៗ'].includes(value)) return 'general'
  if (['section_head', 'section head', 'department head', 'ប្រធានផ្នែក', 'ប្រធាននាយកដ្ឋាន'].includes(value))
    return 'department_head'
  return input
}
export const modes = { shared: ['ស្នាក់នៅរួម', 'Shared'], private: ['ស្នាក់នៅម្នាក់ឯង', 'Private'] }
export const canLiveAlone = (position) =>
  ['department_head', 'hr_admin_head', 'resort_gm'].includes(positionCode(position))
export const roomNumber = (value) =>
  value
    .normalize('NFKC')
    .trim()
    .replace(/[០-៩]/g, (n) => String(n.charCodeAt(0) - 0x17e0))
export const numberKey = (value) => roomNumber(value).toLowerCase()
export const normalize = (value) => value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
export function codeFor(options, name) {
  const value = normalize(options === positions ? positionCode(name) : name)
  return Object.keys(options).find((code) =>
    [code, ...options[code]].some((v) => normalize(v) === value),
  )
}
export function villageIndex(villages) {
  const map = new Map()
  for (const entry of villages)
    for (const label of [entry.id, entry.km, entry.en]) map.set(normalize(label), entry)
  return map
}
export function villageStats(villages, rooms) {
  return villages.map((v) => {
    const all = rooms.filter((r) => r.village === v.id)
    const live = all.filter((r) => r.available)
    const sum = (key) => live.reduce((total, r) => total + r[key], 0)
    const cap = sum('capacity'),
      used = sum('used'),
      free = sum('free')
    return {
      ...v,
      n: all.length,
      cap,
      used,
      free,
      held: cap - used - free,
      rate: cap ? Math.round((100 * used) / cap) : 0,
    }
  })
}
