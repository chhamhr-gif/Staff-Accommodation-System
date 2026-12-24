import { directory } from './residents.mjs'
import { relations } from './contact.mjs'
const headers = [
  'រូបថត\nPhoto',
  'តំណរូបថត\nView photo',
  'អត្តលេខបុគ្គលិក\nEmployee ID',
  'ឈ្មោះខ្មែរ\nKhmer name',
  'ឈ្មោះអង់គ្លេស\nEnglish name',
  'ទំនាក់ទំនងគ្រួសារ\nRelationship',
  'លេខទូរស័ព្ទ\nContact Number',
  'លេខទំនាក់ទំនងបន្ទាន់\nEmergency Contact Number',
  'ភូមិ\nVillage',
  'លេខបន្ទប់\nRoom number',
  'ស្ថានភាព\nStatus',
  'ថ្ងៃចូល\nCheck-in',
  'ថ្ងៃផ្ទេរទៅបណ្ណសារ\nArchived on',
  'លេខស្នាក់នៅ\nStay ID',
]
const khDate = (s) =>
  s ? new Date(Date.parse(s.replace(' ', 'T') + 'Z') + 25200000).toISOString().slice(0, 10) : ''
export async function profileFeed(db) {
  const all = async (query) => (await db.prepare(query).all()).results
  const [people, stays, { contacts, members, pictures }] = await Promise.all([
    all('SELECT id,emp,name,name_en,name_km FROM users ORDER BY emp'),
    all(
      'SELECT s.id,s.family,s.user_id,s.arrival,s.departure,r.number,v.km AS village FROM stays s JOIN rooms r ON r.id=s.room_id JOIN villages v ON v.id=r.village',
    ),
    directory(all),
  ])
  const users = new Map(people.map((p) => [p.id, p]))
  const room = new Map(stays.map((s) => [s.id, s]))
  const activeStay = new Map(stays.filter((s) => !s.departure).map((s) => [s.user_id, s]))
  const staff = new Map(contacts.map((p) => [p.user_id, p]))
  const family = new Map(members.map((m) => [m.stay_id + '/' + m.slot, m]))
  const live = new Map(pictures.filter((p) => !p.archived).map((p) => [p.user_id + '/' + p.slot, p]))
  function entry(u, s, slot, p) {
    const relative = slot ? family.get(s?.id + '/' + slot) : null
    const person = slot ? relative : staff.get(u.id)
    const names = slot ? relative : u
    const label = slot ? relations[relative?.relation]?.join(' / ') || 'Family' : 'Employee'
    const status = p?.archived
      ? p.reason === 'checkout'
        ? 'Checked out'
        : 'Replaced'
      : p
        ? s
          ? 'Resident'
          : 'On file'
        : 'Missing Photo'
    const cells = [
      u.emp,
      names?.name_km || '',
      names?.name_en || (!names?.name_km ? names?.name : '') || '',
      label,
      person?.phone || '',
      person?.emergency || '',
      s?.village || '',
      s?.number || '',
      status,
      khDate(s?.arrival),
      khDate(p?.archived),
      s?.id || '',
    ]
    return {
      cells,
      photo: p?.id || '',
      file: p?.drive_id || '',
      folder: p?.archived ? 'archive' : slot ? 'family' : 'employee',
    }
  }
  const active = []
  for (const u of people) {
    const s = activeStay.get(u.id)
    if (!s && !live.has(u.id + '/0')) continue
    for (let i = 0; i <= (s?.family || 0); i++) active.push(entry(u, s, i, live.get(u.id + '/' + i)))
  }
  return {
    headers,
    active,
    archive: pictures
      .filter((p) => p.archived)
      .map((p) => entry(users.get(p.user_id), room.get(p.stay_id), p.slot, p)),
  }
}
export const profileConfig = (env) => ({
  root: env.DOC_FOLDER,
  employee: env.EMPLOYEE_FOLDER,
  family: env.FAMILY_FOLDER,
  archive: env.ARCHIVE_FOLDER,
  book: env.PROFILE_SHEET,
})
// Only the owner installs this script. No public image URLs or sharing grants are created.
export function profileScript(env, token) {
  return `const BASE = '${env.PUBLIC_BASE}/api/profileSync';
const KEY = '${token}';
const IDS = ${JSON.stringify(profileConfig(env))};
function requestHR(suffix,body){
 const options={headers:{Authorization:'Bearer '+KEY},followRedirects:false};
 if(body) Object.assign(options,{method:'post',contentType:'application/json',payload:JSON.stringify(body)});
 const r=UrlFetchApp.fetch(BASE+suffix,options);
 if(r.getResponseCode()!==200)throw Error('Sync unavailable');
 return r;
}
function install(){
 syncProfiles();
 ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='syncProfiles').forEach(t=>ScriptApp.deleteTrigger(t));
 ScriptApp.newTrigger('syncProfiles').timeBased().everyMinutes(15).create();
}
function ownerOnly(item){
 const owner=item.getOwner();
 if(!owner || !owner.getEmail() || owner.getEmail()!==Session.getEffectiveUser().getEmail() ||
 item.getSharingAccess()!==DriveApp.Access.PRIVATE || item.getEditors().some(u=>u.getEmail()!==owner.getEmail()) || item.getViewers().length){
 throw Error('Use the HR owner account. Remove other sharing permissions before syncing.');
 }
 return item;
}
function parentOf(item){
 const parents=item.getParents();
 return parents.hasNext()?parents.next().getId():'';
}
function syncProfiles(){
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(4000))return;
 try{
 const root=ownerOnly(DriveApp.getFolderById(IDS.root));
 const bookFile=ownerOnly(DriveApp.getFileById(IDS.book));
 if(parentOf(bookFile)!==IDS.root)throw Error('Check the HR spreadsheet location');
 const folders={};
 for(const key of ['employee','family','archive']){
  const folder=ownerOnly(DriveApp.getFolderById(IDS[key]));
  if(parentOf(folder)!==root.getId())throw Error('Check the HR folder location');
  folders[key]=folder;
 }
 const book=SpreadsheetApp.openById(IDS.book);
 const data=JSON.parse(requestHR('').getContentText());
 const links=[],files={},validFolders=Object.values(folders).map(f=>f.getId());
 let inserted=0,processed=0;
 function currentFile(r){
  const name=r.photo+'.jpg';
  if(r.file){
   const f=ownerOnly(DriveApp.getFileById(r.file));
   if(f.getName()!==name||validFolders.indexOf(parentOf(f))<0)throw Error('Check HR file '+name);
   if(parentOf(f)!==IDS[r.folder])f.moveTo(folders[r.folder]);
   return f;
  }
  if(links.length>=25)return null;
  let file;
  for(const folder of Object.values(folders)){
   const found=folder.getFilesByName(name);
   if(found.hasNext()){file=ownerOnly(found.next());break;}
  }
  if(!file)file=folders[r.folder].createFile(requestHR('/photo/'+r.photo).getBlob().setName(name));
  if(parentOf(file)!==IDS[r.folder])file.moveTo(folders[r.folder]);
  links.push([r.photo,file.getId()]);
  return file;
 }
 function render(title,entries){
  const s=book.getSheetByName(title),n=data.headers.length;
  if(!s||s.getRange(1,1,1,n).getValues()[0].join('|')!==data.headers.join('|'))throw Error('Check headings on '+title);
  const old=s.getLastRow()-1;
  if(s.getMaxRows()<entries.length+1)s.insertRowsAfter(s.getMaxRows(),entries.length+1-s.getMaxRows());
  const ready={};
  s.getImages().forEach(p=>{
   const anchor=p.getAnchorCell(),i=anchor.getRow()-2;
   if(anchor.getColumn()!==1)return;
   if(!entries[i]||!entries[i].photo||entries[i].photo!==p.getAltTextTitle()||ready[i])p.remove();
   else ready[i]=true;
  });
  const rows=entries.map((r,i)=>{
   let url=r.file?'https://drive.google.com/file/d/'+r.file+'/view':'';
   if(r.photo && (!r.file||!ready[i]||r.folder==='archive'&&!knownArchived[r.photo]) && processed<25){
    const f=currentFile(r);
    if(f){files[i]=f;url=f.getUrl();processed++;}
   }
   return ['',url].concat(r.cells.map(x=>/^[=+@-]/.test(String(x))&&!/^\\+\\d+$/.test(x)?"'"+x:String(x)));
  });
  if(old>rows.length)s.getRange(rows.length+2,1,old-rows.length,n).clearContent();
  if(rows.length){
   s.setRowHeights(2,rows.length,80);
   s.getRange(2,1,rows.length,n).setNumberFormat('@').setValues(rows).setVerticalAlignment('middle').setWrap(true);
   s.getRange(2,2,rows.length,1).setRichTextValues(rows.map(v=>{
    const rich=SpreadsheetApp.newRichTextValue().setText(v[1]?'View photo':'');
    if(v[1])rich.setLinkUrl(v[1]);
    return [rich.build()];
   }));
   s.getRange(2,11,rows.length,1).setBackgrounds(entries.map(r=>[r.photo?'#e5f6ef':'#ffed9e']));
   entries.forEach((r,i)=>{
    if(files[i]&&!ready[i]){
     s.insertImage(files[i].getBlob(),1,i+2,9,4).setAltTextTitle(r.photo).setWidth(72).setHeight(72);
     inserted++;
    }
   });
  }
  Object.keys(files).forEach(i=>delete files[i]);
 }
 const knownArchived={};
 const past=book.getSheetByName('Archived Photos');
 if(past)past.getImages().forEach(p=>knownArchived[p.getAltTextTitle()]=true);
 render('Archived Photos',data.archive);
 render('Resident Profiles',data.active);
 SpreadsheetApp.flush();
 requestHR('/ok',{sheet:IDS.book,links});
 }finally{lock.releaseLock();}
}`
}
