import { positions } from './housing.mjs'
const headers = {
  'Repair Requests': [
    'Request ID',
    'Employee ID',
    'Requester',
    'Position',
    'Village',
    'Room',
    'Category',
    'Reason',
    'Status',
    'Checked by',
    'Checked at',
    'Approved by',
    'Approved at',
    'Assigned by',
    'Technician',
    'Due date',
    'Requested',
    'Completed',
    'Elapsed minutes',
    'Result',
    'Before',
    'After',
    'Cycle',
  ],
  'Repair History': [
    'Event ID',
    'Request ID',
    'Cycle',
    'Event',
    'Prior status',
    'Status',
    'Actor ID',
    'Actor',
    'Role',
    'Time (Cambodia)',
    'Note',
    'Technician',
    'Due date',
    'Photo',
    'Request details',
  ],
  'Telegram Log': [
    'Log ID',
    'Request ID',
    'Version',
    'Mode',
    'Sender',
    'Status',
    'When (Cambodia)',
    'Message ID',
    'Reason',
    'Attempt',
    'Event',
    'Group',
  ],
}
const local = (v) =>
  v
    ? new Date(Date.parse(v.replace(' ', 'T') + 'Z') + 7 * 3600000)
        .toISOString()
        .slice(0, 19)
        .replace('T', ' ')
    : ''
export async function repairSheets(db, village = '') {
  const [rq, ev, old, pics, jobs, people] = (
    await db.batch(
      [
        "SELECT r.*,x.village,v.km,x.number FROM requests r JOIN rooms x ON x.id=r.room_id JOIN villages v ON v.id=x.village WHERE r.type='repair' ORDER BY r.rowid",
        'SELECT * FROM request_events ORDER BY rowid',
        "SELECT a.* FROM audit a JOIN requests r ON r.id=a.ref WHERE r.type='repair' AND a.action IN ('request','review','approve','reject','cancel','accept','reopen','complete','close') AND NOT EXISTS (SELECT 1 FROM request_events e WHERE e.req=r.id AND (e.version=1 OR (e.action=a.action AND a.created=e.created AND a.actor=e.actor))) ORDER BY a.id",
        'SELECT id,req,stage FROM photos ORDER BY rowid',
        'SELECT j.id,j.req,j.version,j.kind,j.actor,j.status,j.updated,j.message,j.reason,j.destination,e.action AS event_name,a.attempt,a.status AS attempt_status,a.message AS reply,a.created AS stamp,r.room_id,r.target FROM alert_jobs j JOIN requests r ON r.id=j.req LEFT JOIN request_events e ON e.req=j.req AND e.version=j.version LEFT JOIN alert_attempts a ON a.job=j.id ORDER BY j.rowid,a.attempt',
        'SELECT id,name,name_km,emp,position FROM users',
      ].map((q) => db.prepare(q)),
    )
  ).map((t) => t.results)
  const users = new Map(people.map((u) => [u.id, u])),
    name = (id) => users.get(id)?.name_km || users.get(id)?.name || ''
  const rows = [],
    log = [],
    history = [],
    ids = new Set()
  const events = [
    ...old.map((a) => ({ ...a, id: 'legacy-' + a.id, req: a.ref, actor_name: name(a.actor) })),
    ...ev,
  ]
  for (const r of rq) {
    if (village && r.village !== village) continue
    ids.add(r.id)
    const e = events.filter((x) => x.req === r.id)
    const cycle = e.at(-1)?.cycle || 1
    const latest = (k) => e.filter((x) => x.action === k && (x.cycle || 1) === cycle).at(-1)
    const check = latest('review'),
      approve = latest('approve'),
      assigned = latest('reassign') || latest('assign'),
      done = latest('complete')
    const photo = (stage) => pics.filter((p) => p.req === r.id && p.stage === stage).at(-1)?.id
    const u = users.get(r.user_id)
    rows.push([
      r.id,
      u?.emp,
      name(r.user_id),
      positions[u?.position]?.[0],
      r.km,
      r.number,
      r.item,
      r.detail,
      r.state,
      check?.actor_name,
      local(check?.created),
      approve?.actor_name,
      local(approve?.created),
      assigned?.actor_name,
      name(r.tech),
      assigned?.deadline,
      local(r.created),
      local(done?.created),
      done
        ? Math.floor((Date.parse(done.created + 'Z') - Date.parse(r.created + 'Z')) / 60000)
        : '',
      done?.note,
      photo('before'),
      done ? photo('after') : '',
      cycle,
    ])
  }
  for (const x of events)
    if (ids.has(x.req))
      history.push([
        x.id,
        x.req,
        x.cycle,
        x.action,
        x.prior,
        x.state,
        x.actor,
        x.actor_name,
        x.actor_role,
        local(x.created),
        x.note,
        name(x.tech),
        x.deadline,
        x.photo,
        x.detail,
      ])
  const roomIds = village
    ? new Set(
        (await db.prepare('SELECT id FROM rooms WHERE village=?').bind(village).all()).results.map(
          (x) => x.id,
        ),
      )
    : null
  for (const j of jobs) {
    if (roomIds && !roomIds.has(j.room_id) && !roomIds.has(j.target)) continue
    log.push([
      j.id + '-' + (j.attempt || 1),
      j.req,
      j.version,
      j.kind,
      name(j.actor),
      j.attempt_status || j.status,
      local(j.stamp || j.updated),
      j.reply || j.message,
      j.reason,
      j.attempt || 0,
      j.kind === 'manual' ? 'remind' : j.event_name,
      j.destination.startsWith('-') ? 'Private group •••' + j.destination.slice(-4) : j.destination,
    ])
  }
  return {
    headers,
    tabs: { 'Repair Requests': rows, 'Repair History': history, 'Telegram Log': log },
  }
}
// Install next to the existing Google bridge. Keep syncHousing, its key, and its existing tabs intact.
export const repairAddon = `function installRepairSync(){
  syncRepairHistory();
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='syncRepairHistory')){
    ScriptApp.newTrigger('syncRepairHistory').timeBased().everyMinutes(15).create();
  }
}
function syncRepairHistory(){
 const lock=LockService.getScriptLock(); if(!lock.tryLock(30000))return;
 try{
  const book=SpreadsheetApp.openById(BOOK), data=JSON.parse(pull('/repairs').getContentText());
  const photos=book.getSheetByName('Photos').getDataRange().getValues().slice(1);
  const links=new Map(photos.filter(r=>/^https:\\/\\/drive[.]google[.]com\\//.test(r[4])).map(r=>[r[0],r[4]]));
  const clean=v=>typeof v==='string'&&/^\\s*[=+@-]/.test(v)?"'"+v:(v==null?'':v);
  const props=PropertiesService.getScriptProperties();
  for(const [name,head] of Object.entries(data.headers)){
    const sheet=book.getSheetByName(name),key='staffRepair:'+BOOK+':'+name;
    if(sheet && (props.getProperty(key)!==String(sheet.getSheetId()) || sheet.getRange(1,1,1,head.length).getValues()[0].join('|')!==head.join('|')))throw new Error('Existing sheet protected: '+name);
  }
  for(const [name,head] of Object.entries(data.headers)){
    let sheet=book.getSheetByName(name);
    if(!sheet){
      sheet=book.insertSheet(name);
      sheet.getRange(1,1,1,head.length).setValues([head]).setFontWeight('bold').setBackground('#07574b').setFontColor('white');
      sheet.setFrozenRows(1);
      props.setProperty('staffRepair:'+BOOK+':'+name,String(sheet.getSheetId()));
    }
    const prev=sheet.getDataRange().getValues().slice(1);
    const ids=new Map(prev.map((r,i)=>[r[0],i]));
    const add=[];
    for(const raw of data.tabs[name]){
      const idx=ids.get(raw[0]);
      const values=raw.map((v,i)=>clean(['Before','After','Photo'].includes(head[i])?(links.get(v)||v):v));
      if(idx===undefined)add.push(values);
      else if(values.some((v,i)=>String(prev[idx][i])!==String(v)))sheet.getRange(idx+2,1,1,head.length).setValues([values]);
    }
    const last=sheet.getLastRow();
    if(last+add.length>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),last+add.length-sheet.getMaxRows());
    if(add.length)sheet.getRange(last+1,1,add.length,head.length).setValues(add);
  }
  SpreadsheetApp.flush();
  pull('/repairs/ok','post');
 }finally{lock.releaseLock()}
}`
