// Keep phones as text including the international prefix or leading zero.
export function telephone(input) {
  if (typeof input !== 'string' || input.length > 40) return null
  const n = input
    .trim()
    .replace(/[០-៩]/g, (d) => String(d.charCodeAt(0) - 0x17e0))
    .replace(/[ .()-]/g, '')
  return /^\+?[0-9]{7,15}$/.test(n) ? n : null
}
export const relations = {
  husband: ['ប្ដី', 'Husband'],
  wife: ['ប្រពន្ធ', 'Wife'],
  child: ['កូន', 'Child'],
  parent: ['ឪពុកម្ដាយ', 'Parent'],
  sibling: ['បងប្អូន', 'Sibling'],
  other: ['ផ្សេងៗ', 'Other'],
}
