import { positions, residentTypes, modes, villageStats } from './housing.mjs'
import cols from './sheets.json' with { type: 'json' }
export async function snapshot(db, village = '', language = 'en') {
  const query = [
    'SELECT o.*,l.kind FROM occupancy o LEFT JOIN room_labels l ON o.id=l.room_id ORDER BY village,number',
    'SELECT id,emp,name,name_km,name_en,unit,dept,resident_type,position FROM users',
    'SELECT * FROM stays ORDER BY arrival DESC',
    'SELECT * FROM requests ORDER BY created DESC',
    'SELECT * FROM roomkeys ORDER BY issued DESC',
    'SELECT * FROM inventory ORDER BY item',
    'SELECT id,req,stage,created FROM photos ORDER BY created',
    'SELECT * FROM villages ORDER BY id',
  ]
  let [rooms, users, stays, requests, keys, items, photos, villages] = (
    await db.batch(query.map((s) => db.prepare(s)))
  ).map((s) => s.results)
  const byId = (a) => Object.fromEntries(a.map((x) => [x.id, x]))
  const u = byId(users),
    r = byId(rooms),
    registry = byId(villages),
    loc = (i) => (i ? [registry[r[i]?.village]?.[language], r[i]?.number].join(' / ') : '')
  const localized = (list, key) => list[key]?.[language === 'km' ? 0 : 1] || key
  if (village) {
    const matches = (id) => r[id]?.village === village
    villages = villages.filter((v) => v.id === village)
    rooms = rooms.filter((x) => matches(x.id))
    stays = stays.filter((x) => matches(x.room_id))
    requests = requests.filter((x) => matches(x.room_id) || matches(x.target))
    keys = keys.filter((x) => matches(x.room_id))
    items = items.filter((x) => matches(x.room_id))
    const ids = new Set(requests.map((x) => x.id))
    photos = photos.filter((x) => ids.has(x.req))
  }
  const mode = (x) =>
    x.kind === 'couple' || (!x.departure && r[x.room_id]?.kind === 'couple')
      ? language === 'km'
        ? 'ប្ដីប្រពន្ធ'
        : 'Married couple'
      : localized(modes, x.private_use ? 'private' : 'shared')
  const when = (t) =>
    t
      ? new Date(Date.parse(t.replace(' ', 'T') + 'Z') + 7 * 3600000)
          .toISOString()
          .slice(0, 19)
          .replace('T', ' ')
      : ''
  const person = (i) => [u[i]?.emp, u[i]?.['name_' + language] || u[i]?.name]
  const current = stays.filter((s) => !s.departure)
  const spaces = (x) => x.free
  const tabs = {
    Villages: villageStats(villages, rooms).map((v) => [
      v.id,
      v.km,
      v.en,
      v.n,
      v.cap,
      v.used,
      v.free,
      v.held,
      v.rate + '%',
      v.active ? 'Active' : 'Offline',
    ]),
    Rooms: rooms.map((x) => [
      x.id,
      registry[x.village]?.[language],
      x.number,
      mode(x),
      x.capacity,
      x.used,
      spaces(x),
      x.available ? 'active' : 'offline',
    ]),
    Residents: current.map((x) => [
      ...person(x.user_id),
      u[x.user_id].unit,
      u[x.user_id].dept,
      x.room_id,
      registry[r[x.room_id].village]?.[language],
      r[x.room_id].number,
      x.family,
      when(x.arrival),
      localized(residentTypes, u[x.user_id].resident_type),
      localized(positions, u[x.user_id].position),
      mode(x),
    ]),
    Stays: stays.map((x) => [
      x.id,
      ...person(x.user_id),
      x.room_id,
      loc(x.room_id),
      when(x.arrival),
      when(x.departure),
      x.family,
      x.reason,
      mode(x),
    ]),
    Requests: requests.map((x) => [
      x.id,
      x.type,
      ...person(x.user_id),
      loc(x.room_id),
      loc(x.target),
      x.family,
      x.item,
      x.detail,
      x.state,
      u[x.tech]?.name,
      x.notes,
      when(x.created),
      when(x.updated),
      ...['before', 'after'].map((k) =>
        photos
          .filter((p) => p.req === x.id && p.stage === k)
          .map((p) => p.id)
          .join(', '),
      ),
    ]),
    Keys: keys.map((x) => [
      x.id,
      ...person(x.user_id),
      loc(x.room_id),
      x.tag,
      when(x.issued),
      when(x.finished),
      x.state,
    ]),
    Inventory: items.map((x) => [x.id, loc(x.room_id), x.item, x.qty, x.cond, when(x.updated)]),
    Photos: photos.map((x) => [x.id, x.req, x.stage, when(x.created), '']),
  }
  const summary = [
    rooms.length,
    current.reduce((v, x) => v + x.family + 1, 0),
    rooms.reduce((v, x) => v + spaces(x), 0),
    requests.filter((x) => !['closed', 'rejected', 'cancelled', 'done'].includes(x.state)).length,
  ]
  return { tabs, headers: cols, summary }
}
// Existing Apps Script installs match a fixed header row. Retain those columns
// until the owner explicitly upgrades the linked Google workbook.
export async function googleSnapshot(db) {
  const data = await snapshot(db)
  const { Villages, ...headers } = data.headers
  delete data.tabs.Villages
  headers.Rooms = [
    'Room ID',
    'Village',
    'Building',
    'Room',
    'Category',
    'Capacity',
    'Occupied',
    'Available',
    'Status',
  ]
  headers.Residents = [
    'Employee ID',
    'Name',
    'Business unit',
    'Department',
    'Room ID',
    'Village',
    'Building',
    'Room',
    'Family members',
    'Check-in',
  ]
  headers.Stays = headers.Stays.slice(0, -1)
  data.tabs.Rooms = data.tabs.Rooms.map(([id, village, ...rest]) => [id, village, '', ...rest])
  data.tabs.Residents = data.tabs.Residents.map((r) => [...r.slice(0, 6), '', ...r.slice(6, 9)])
  data.tabs.Stays = data.tabs.Stays.map((r) => r.slice(0, -1))
  return { ...data, headers }
}
// Copy into the owner's private, stand-alone Apps Script project.
export function bridge(env, token) {
  return `const BASE = '${env.PUBLIC_BASE}/api/sync';
const BOOK = '${env.SHEET_ID}';
const FOLDER = '${env.FOLDER_ID}';
// Keep the script private. Disconnect in the app to revoke this export key.
const KEY = '${token}';
function install(){
  syncHousing();
  ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='syncHousing').forEach(t=>ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncHousing').timeBased().everyMinutes(15).create();
}
function pull(path,method){
  return UrlFetchApp.fetch(BASE+path,{method:method||'get',headers:{Authorization:'Bearer '+KEY},followRedirects:false});
}
function syncHousing(){
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(5000))return;
 try{
  const msg=JSON.parse(pull('').getContentText());
  const book=SpreadsheetApp.openById(BOOK),folder=DriveApp.getFolderById(FOLDER);
  for(const name of Object.keys(msg.headers)){
   const sheet=book.getSheetByName(name),heads=msg.headers[name];
   if(!sheet||sheet.getRange(1,1,1,heads.length).getValues()[0].join('|')!==heads.join('|'))throw new Error('Check column names on '+name);
  }
  const photoSheet=book.getSheetByName('Photos');
  const saved=new Map(photoSheet.getDataRange().getValues().slice(1).map(r=>[r[0],r[4]]));
  let count=0;
  for(const row of msg.tabs.Photos){
   const id=row[0],fileName=id+'.jpg';
   if(saved.get(id)){row[4]=saved.get(id);continue}
   if(count>=30)continue;
   const files=folder.getFilesByName(fileName);
   const file=files.hasNext()?files.next():folder.createFile(pull('/photo/'+id).getBlob().setName(fileName));
   row[4]=file.getUrl();count++;
  }
  const clean=v=>typeof v==='string'&&/^[=+@\\-\\t\\r]/.test(v)?"'"+v:v==null?'':v;
  for(const [name,rows] of Object.entries(msg.tabs)){
   const sheet=book.getSheetByName(name),n=msg.headers[name].length;
   const prev=sheet.getLastRow()-1;
   if(rows.length+1>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),rows.length+1-sheet.getMaxRows());
   if(rows.length)sheet.getRange(2,1,rows.length,n).setValues(rows.map(r=>r.map(clean)));
   if(prev>rows.length)sheet.getRange(rows.length+2,1,prev-rows.length,n).clearContent();
  }
  book.getSheetByName('Overview').getRange('B4:B8').setValues([Utilities.formatDate(new Date(),'Asia/Phnom_Penh','yyyy-MM-dd HH:mm:ss'),...msg.summary].map(v=>[v]));
  SpreadsheetApp.flush();
  pull('/ok','post');
 }finally{lock.releaseLock()}
}`
}
