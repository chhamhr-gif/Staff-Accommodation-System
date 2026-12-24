import { cleanColumns, cleanRows } from './operations.mjs'
export async function cleaningExport(db) {
  const [events, pics, users, places] = (
    await db.batch(
      [
        'SELECT * FROM cleaning ORDER BY planned DESC,created DESC',
        'SELECT id,activity,drive_url FROM cleaning_photos ORDER BY created',
        'SELECT id,emp FROM users WHERE id IN (SELECT planner FROM cleaning UNION SELECT reporter FROM cleaning)',
        'SELECT * FROM villages',
      ].map((sql) => db.prepare(sql)),
    )
  ).map((r) => r.results)
  const index = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]))
  return {
    headers: cleanColumns,
    rows: cleanRows(events, pics, index(places), index(users)),
    photos: pics.map(({ id, activity, drive_url }) => [id, activity, drive_url]),
  }
}
// This is intentionally scoped to the cleaning log and its photos, even on a test deployment.
export function cleaningScript(origin, token, book = '', folder = '', root = '') {
  return `const BASE = '${origin}/api/cleanSync';
const KEY = '${token}';
function callApi(suffix,data) {
 const options={headers:{Authorization:'Bearer '+KEY},followRedirects:false};
 if(data) Object.assign(options,{method:'post',contentType:'application/json',payload:JSON.stringify(data)});
 return UrlFetchApp.fetch(BASE+suffix,options);
}
function install(){
 syncCleaning();
 ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='syncCleaning').forEach(t=>ScriptApp.deleteTrigger(t));
 ScriptApp.newTrigger('syncCleaning').timeBased().everyMinutes(15).create();
}
function syncCleaning(){
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(5000))return;
 try{
  const data=JSON.parse(callApi('').getContentText()),props=PropertiesService.getScriptProperties();
  let bid=props.getProperty('book')||'${book}',fid=props.getProperty('folder')||'${folder}';
  const rootId='${root}';
  const root=rootId?DriveApp.getFolderById(rootId):null;
  const folder=fid?DriveApp.getFolderById(fid):(root||DriveApp).createFolder('03 - Cleaning Activities');
  if(root){
   const parents=folder.getParents();
   if(!parents.hasNext()||parents.next().getId()!==rootId)throw Error('Check the cleaning folder location');
   for(const item of [root,folder]){
    const owner=item.getOwner();
    if(!owner||owner.getEmail()!==Session.getEffectiveUser().getEmail()||item.getSharingAccess()!==DriveApp.Access.PRIVATE||item.getViewers().length||item.getEditors().some(u=>u.getEmail()!==owner.getEmail()))throw Error('Use the private HR folder as its owner.');
   }
  }
  props.setProperty('folder',folder.getId());
  const book=bid?SpreadsheetApp.openById(bid):SpreadsheetApp.create('Staff Accommodation · Cleaning Activities');
  if (!bid){
   book.getSheets()[0].setName('Cleaning Activities');
   if(root)DriveApp.getFileById(book.getId()).moveTo(folder);
  }
  props.setProperty('book',book.getId());
  const sheet=book.getSheetByName('Cleaning Activities'),n=data.headers.length;
  if(!sheet)throw Error('Missing Cleaning Activities sheet');
  if(sheet.getLastRow()&&sheet.getRange(1,1,1,n).getValues()[0].join('|')!==data.headers.join('|'))throw Error('Check headers');
  if(!sheet.getLastRow()){
   sheet.getRange(1,1,1,n).setValues([data.headers]).setBackground('#006954').setFontColor('#ffffff').setFontWeight('bold').setWrap(true);
   sheet.setFrozenRows(1);sheet.setFrozenColumns(2);sheet.setRowHeight(1,54);
   [220,95,210,250,125,285,125,125,285,125,125,125,110,245,90,300,125,125,170].forEach((w,i)=>sheet.setColumnWidth(i+1,w));
  }
  const refs={},links=[];
  for(const [id,activity,prior] of data.photos){
   let url=prior;
   if(!url&&links.length<25){
    const name=activity+'-'+id+'.jpg',files=folder.getFilesByName(name);
    const file=files.hasNext()?files.next():folder.createFile(callApi('/photo/'+id).getBlob().setName(name));
    url=file.getUrl(); links.push([id,file.getId()]);
   }
   (refs[activity]||(refs[activity]=[])).push(url||id);
  }
  const safe=v=>v==null?'':typeof v==='string'&&/^[\\s]*[=+@-]/.test(v)?"'"+v:v;
  const rows=data.rows.map(r=>{r[15]=(refs[r[0]]||[]).join(' | ');return r.map(safe)});
  const old=sheet.getLastRow()-1;
  if(rows.length+1>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),rows.length+1-sheet.getMaxRows());
  if(rows.length){
   sheet.getRange(2,1,rows.length,n).setValues(rows).setWrap(true).setVerticalAlignment('middle');
   sheet.getRange(2,16,rows.length,1).setRichTextValues(rows.map(r=>{
    const text=r[15],rich=SpreadsheetApp.newRichTextValue().setText(text);
    for(const url of text.split(' | '))if(url.startsWith('https://drive.google.com/'))rich.setLinkUrl(text.indexOf(url),text.indexOf(url)+url.length,url);
    return [rich.build()];
   }));
   sheet.autoResizeRows(2,rows.length);
  }
  if(old>rows.length)sheet.getRange(rows.length+2,1,old-rows.length,n).clearContent();
  SpreadsheetApp.flush();
  callApi('/ok',{sheet:book.getId(),folder:folder.getId(),links});
 }finally{lock.releaseLock()}
}`
}
