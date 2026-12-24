// Only internally generated text, embedded JPEGs and the local logo can enter an alert.
const escape = (s) =>
  String(s ?? '')
    .replaceAll('·', '/')
    .replace(/[\u0000-\u001f]/g, ' ')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
function lines(str, width, size, n) {
  const out = []
  let cur = '',
    w = 0
  const clusters =
    typeof Intl.Segmenter === 'function'
      ? Array.from(
          new Intl.Segmenter('km', { granularity: 'grapheme' }).segment(str || ''),
          (x) => x.segment,
        )
      : Array.from(str || '')
  for (const s of clusters) {
    const next =
      (/[ក-អ]/.test(s) ? 0.91 : s === ' ' ? 0.31 : 0.68) * size +
      Math.max(0, s.length - 1) * size * 0.14
    if (w + next > width && cur) {
      if (out.length === n - 1) {
        cur += '…'
        break
      }
      out.push(cur.trim())
      cur = ''
      w = 0
    }
    cur += s
    w += next
  }
  return [...out, cur.trim()]
}
export function cardSVG(d, logo, before, after) {
  const ink = '#0c3e39',
    muted = '#416860',
    green = '#006a53',
    pale = '#e2f4ec',
    white = '#fff'
  const rect = (x, y, w, h, fill, r = 0) =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" fill="' +
    fill +
    '" rx="' +
    r +
    '"/>'
  const text = (x, y, s, size = 34, color = ink, bold = false) =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" font-family="Noto Sans Khmer,Noto Sans" font-size="' +
    size +
    '" font-weight="' +
    (bold ? 700 : 400) +
    '" fill="' +
    color +
    '">' +
    escape(s) +
    '</text>'
  const block = (x, y, s, w, n, size, color = ink, bold = false) =>
    lines(s, w, size, n)
      .map((row, i) => text(x, y + i * size * 1.6, row, size, color, bold))
      .join('')
  const image = (url, x, y, w, h) =>
    url
      ? '<image xlink:href="' +
        url +
        '" x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        w +
        '" height="' +
        h +
        '" preserveAspectRatio="xMidYMid meet"/>'
      : ''
  const p = (label, img, x, w) =>
    rect(x, 739, w, 359, '#edf4f2', 20) +
    image(img, x + 8, 747, w - 16, 283) +
    text(x + 23, 1077, label, 31, green, true)
  const stamp = (y, title, value) =>
    text(68, y, title, 29, muted) + block(323, y, value || '—', 810, 1, 29, ink, true)
  let content =
    rect(0, 0, 1200, 1500, '#e3f3ec') +
    rect(24, 24, 1152, 1452, white, 34) +
    rect(24, 24, 1152, 202, ink, 34) +
    rect(24, 163, 1152, 70, ink)
  content +=
    rect(68, 61, 155, 131, white, 17) +
    image(logo, 75, 65, 140, 125) +
    text(258, 100, 'ឋានសួគ៌ គីរីរម្យ  ·  បន្ទប់ស្នាក់នៅបុគ្គលិក', 32, '#b4ebce', true) +
    text(258, 177, d.heading, 51, white, true)
  content +=
    text(68, 306, d.id, 31, green, true) +
    rect(715, 253, 415, 70, pale, 28) +
    text(747, 302, d.status, 31, green, true)
  content +=
    text(68, 394, 'អ្នកស្នើសុំ', 32, muted) +
    block(315, 394, d.name, 790, 1, 38, ink, true) +
    text(68, 466, 'មុខតំណែង', 32, muted) +
    block(315, 466, d.title, 799, 1, 32)
  if (d.fix) {
    content +=
      rect(66, 503, 1068, 105, pale, 18) + block(94, 570, d.location, 1000, 1, 39, green, true)
    content +=
      text(68, 658, 'ការខូចខាត', 31, muted) +
      block(303, 658, d.category + ' · ' + d.info, 793, 2, 32, ink, true)
    content += d.complete
      ? p('មុនជួសជុល', before, 68, 520) + p('ក្រោយជួសជុល', after, 610, 520)
      : p('រូបភាពការខូចខាត', before, 68, 1062)
    content += d.complete
      ? text(68, 1160, 'លទ្ធផល', 31, muted) + block(300, 1160, d.result, 799, 1, 32, green, true)
      : stamp(1160, 'ស្ថានភាព', d.status)
    content +=
      stamp(1229, 'បានត្រួតពិនិត្យ', d.checked) +
      stamp(1289, 'អនុម័តដោយ', d.approved) +
      stamp(1349, d.complete ? 'ជួសជុលដោយ' : 'ថ្ងៃស្នើសុំ', d.complete ? d.finished : d.when)
  } else {
    content +=
      rect(68, 526, 1064, 187, pale, 22) +
      text(102, 588, d.showBoth ? 'បន្ទប់បច្ចុប្បន្ន' : 'ទីតាំងស្នាក់នៅ', 33, muted) +
      block(102, 665, d.showBoth ? d.from : d.location, 990, 1, 40, green, true)
    if (d.showBoth)
      content +=
        rect(68, 741, 1064, 179, '#fff3df', 22) +
        text(102, 801, 'ទីតាំងស្នើទៅថ្មី', 32, '#8d561f') +
        block(102, 875, d.to, 990, 1, 40, ink, true)
    const top = d.showBoth ? 991 : 826
    content +=
      text(68, top, 'មូលហេតុ', 33, muted, true) +
      block(68, top + 66, d.info, 1040, d.showBoth ? 3 : 5, 36)
    content +=
      stamp(1265, 'ថ្ងៃស្នើសុំ', d.when) +
      stamp(1345, d.approved ? 'អនុម័តដោយ' : 'បានត្រួតពិនិត្យ', d.approved || d.checked)
  }
  return (
    '<svg width="1200" height="1500" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
    content +
    rect(68, 1384, 1060, 2, '#c3e1d4') +
    text(68, 1441, 'សម្រាប់ក្រុមឯកជន  ·  បើកសំណើក្នុងកម្មវិធីដើម្បីមើលព័ត៌មានពេញលេញ', 27, muted) +
    '</svg>'
  )
}
