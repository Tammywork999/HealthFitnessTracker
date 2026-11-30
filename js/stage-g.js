import { DB_NAME, DB_VERSION, STORE_NAMES } from './database.js';

const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
const FORMAT = 'health-fitness-planner-backup';
const GROUPS = {
  'Health tracking': ['weight_entries', 'measurements', 'fasting_sessions'],
  Nutrition: ['meal_records', 'recipes'],
  'Activity & exercise': ['exercise_library', 'workouts', 'activity_records'],
  Planning: ['weekly_plans', 'daily_plans', 'shopping_items', 'freezer_items'],
  'Habits & notes': ['habit_records', 'habits', 'daily_notes'],
  'Settings & backup history': ['settings', 'backup_history']
};
const $ = selector => document.querySelector(selector);
let initialized = false, importStores = null, importFilename = '';

function installBackupUI() {
  const settings = $('#page-settings');
  if (!settings || $('#backupRestoreCard')) return;
  const card = document.createElement('section');
  card.className = 'surface content-card'; card.id = 'backupRestoreCard';
  card.innerHTML = `<h2>Backup and restore</h2>
    <p class="muted">Backups stay on this device until you download or choose a file. They are not encrypted and may contain private health information.</p>
    <fieldset class="backup-selection"><legend>Choose export categories</legend>${Object.entries(GROUPS).map(([label, stores]) => `<label><input type="checkbox" data-backup-group="${stores.join(',')}" checked> ${label}</label>`).join('')}</fieldset>
    <div class="backup-actions"><button class="button primary" id="exportBackup" type="button">Download selected data</button><label class="button secondary backup-file-label" for="importBackupFile">Choose backup file</label><input id="importBackupFile" type="file" accept="application/json,.json"></div>
    <div id="backupPreview" class="backup-preview" hidden></div>
    <fieldset id="restoreOptions" class="backup-selection" hidden><legend>Restore options</legend><label for="restoreMode">Mode</label><select id="restoreMode"><option value="replace">Replace selected categories</option><option value="merge">Merge into current data</option></select><p class="muted small">Merge adds or updates matching IDs and preserves current records that conflict by date.</p><button class="button primary" id="applyRestore" type="button">Restore selected data</button><button class="button secondary" id="cancelRestore" type="button">Cancel</button></fieldset>
    <label class="backup-reminder"><input id="backupReminder" type="checkbox"> Remind me if I have not downloaded a backup in 30 days</label>
    <p id="backupStatus" class="helper-text" role="status" aria-live="polite">No backup reminder status yet.</p><p id="storageWarning" class="helper-text" role="status" aria-live="polite"></p>`;
  const privacyCard = [...settings.querySelectorAll('.content-card')].find(item => item.querySelector('#dbStatus'));
  (privacyCard || settings.lastElementChild).after(card);
  $('#exportBackup').addEventListener('click', exportBackup);
  $('#importBackupFile').addEventListener('change', inspectBackup);
  $('#applyRestore').addEventListener('click', applyRestore);
  $('#cancelRestore').addEventListener('click', cancelRestore);
  $('#backupReminder').checked = localStorage.getItem('mhfp-backup-reminder') === 'true';
  $('#backupReminder').addEventListener('change', event => { localStorage.setItem('mhfp-backup-reminder', String(event.target.checked)); updateReminderStatus(); });
  updateReminderStatus(); updateStorageWarning();
}
export async function initialiseStageG() {
  if (initialized) return;
  initialized = true;
  installBackupUI();
}
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onsuccess = () => { const db = request.result; db.onversionchange = () => db.close(); resolve(db); };
    request.onerror = () => reject(request.error || new Error('Could not open the local database.'));
    request.onblocked = () => reject(new Error('Database access is blocked. Close other app tabs and try again.'));
  });
}
function requestValue(request) { return new Promise((resolve,reject) => { request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error||new Error('Could not read the local database.')); }); }
function transactionDone(tx) { return new Promise((resolve,reject) => { tx.oncomplete=resolve; tx.onabort=()=>reject(tx.error||new Error('The database transaction was cancelled.')); tx.onerror=()=>reject(tx.error||new Error('The database transaction failed.')); }); }
async function readDatabase(names = STORE_NAMES) {
  const db = await openDB();
  try { const tx=db.transaction(names,'readonly'), done=transactionDone(tx), records={}; await Promise.all(names.map(async name=>{records[name]=await requestValue(tx.objectStore(name).getAll());})); await done; return records; }
  finally { db.close(); }
}
function selectedStores() {
  const selected = new Set([...document.querySelectorAll('[data-backup-group]:checked')].flatMap(input => input.dataset.backupGroup.split(',')));
  return STORE_NAMES.filter(name => selected.has(name));
}
async function exportBackup() {
  const button=$('#exportBackup'), status=$('#backupStatus'), names=selectedStores();
  if (!names.length) { status.textContent='Select at least one category to export.'; return; }
  button.disabled=true; status.textContent='Preparing selected backup…';
  try {
    const backup={format:FORMAT,formatVersion:2,app:'My Health & Fitness Planner',databaseVersion:DB_VERSION,exportedAt:new Date().toISOString(),includedStores:names,stores:await readDatabase(names)};
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
    if (blob.size>MAX_BACKUP_BYTES) throw new Error('The selected backup exceeds the 20 MB import limit. Export fewer categories.');
    const url=URL.createObjectURL(blob),link=document.createElement('a'); link.href=url; link.download=`health-fitness-planner-backup-${new Date().toISOString().slice(0,10)}.json`;
    document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    localStorage.setItem('mhfp-last-backup-export',new Date().toISOString());
    status.textContent=`Backup downloaded (${formatBytes(blob.size)}). Keep the file somewhere secure; it contains private data.`;
    updateReminderStatus();
  } catch(error) { status.textContent=error.message||'Could not create the backup.'; }
  finally { button.disabled=false; }
}
function isCalendarDate(value) { if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(`${value}T00:00:00Z`);return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value; }
function validateBackup(data) {
  if(!data||typeof data!=='object'||Array.isArray(data)||data.format!==FORMAT||![1,2].includes(data.formatVersion))throw new Error('This is not a supported Health & Fitness Planner backup.');
  if(data.databaseVersion!==DB_VERSION)throw new Error(`This backup uses database version ${data.databaseVersion}; this app requires version ${DB_VERSION}.`);
  if(!data.stores||typeof data.stores!=='object'||Array.isArray(data.stores))throw new Error('The backup is missing its data stores.');
  const names=data.formatVersion===1?STORE_NAMES:data.includedStores;
  if(!Array.isArray(names)||!names.length||new Set(names).size!==names.length||names.some(name=>!STORE_NAMES.includes(name)))throw new Error('The backup has an invalid included-store list.');
  if(Object.keys(data.stores).some(name=>!names.includes(name)))throw new Error('The backup contains records outside its declared categories.');
  for(const name of names){const records=data.stores[name];if(!Array.isArray(records))throw new Error(`The backup is missing the “${name}” store or it is not a list.`);const ids=new Set();for(const record of records){if(!record||typeof record!=='object'||Array.isArray(record)||typeof record.id!=='string'||!record.id.trim())throw new Error(`The “${name}” store contains an invalid record.`);if(ids.has(record.id))throw new Error(`The “${name}” store has duplicate record IDs.`);ids.add(record.id);}}
  const weights=data.stores.weight_entries||[], dates=new Set();for(const item of weights){const weight=Number(item.weight);if(!isCalendarDate(item.date)||!Number.isFinite(weight)||weight<1||weight>500)throw new Error('The backup contains an invalid weight entry.');if(dates.has(item.date))throw new Error('The backup contains multiple weight entries for one date.');dates.add(item.date);}
  const fasts=data.stores.fasting_sessions||[];let active=0;for(const item of fasts){const start=Date.parse(item.startedAt),goal=item.goalMinutesAtStart??item.goalMinutesSnapshot;if(!['active','completed'].includes(item.status)||!Number.isFinite(start)||!Number.isInteger(goal)||goal<60||goal>2880)throw new Error('The backup contains an invalid fasting session.');if(item.status==='active'){active++;if(item.endedAt!=null)throw new Error('The backup contains an active fast with an end time.');}if(item.status==='completed'&&(!Number.isFinite(Date.parse(item.endedAt))||Date.parse(item.endedAt)<start))throw new Error('The backup contains a completed fast with invalid times.');}if(active>1)throw new Error('The backup contains more than one active fast.');
  return {names,stores:data.stores};
}
async function inspectBackup(event) {
  const file=event.target.files?.[0],status=$('#backupStatus'); if(!file)return;
  try {
    if(file.size>MAX_BACKUP_BYTES)throw new Error('Backup file is larger than 20 MB.');
    const data=JSON.parse(await file.text()),validated=validateBackup(data);
    importStores=validated.stores; importFilename=file.name;
    const counts=validated.names.map(name=>`${name.replaceAll('_',' ')}: ${validated.stores[name].length}`).join(' · ');
    const preview=$('#backupPreview'); preview.hidden=false; preview.innerHTML=`<strong>Backup preview</strong><p>${escapeHTML(importFilename)} · exported ${escapeHTML(data.exportedAt||'date unavailable')}</p><p>${counts}</p><p>Selected categories: ${validated.names.length} · total records: ${validated.names.reduce((sum,name)=>sum+validated.stores[name].length,0)}</p>`;
    $('#restoreOptions').hidden=false; $('#applyRestore').disabled=false; status.textContent='Backup validated. Choose restore mode and categories to apply.';
  } catch(error) { importStores=null; $('#backupPreview').hidden=true; $('#restoreOptions').hidden=true; status.textContent=error instanceof SyntaxError?'The selected file is not valid JSON.':error.message||'Could not read this backup.'; }
  finally { event.target.value=''; }
}
async function applyRestore() {
  const button=$('#applyRestore'),status=$('#backupStatus'); if(!importStores)return;
  const names=selectedStores().filter(name=>Object.hasOwn(importStores,name));
  if(!names.length){status.textContent='Select at least one category that exists in this backup.';return;}
  const mode=$('#restoreMode').value;
  button.disabled=true; status.textContent='Preparing restore…';
  try {
    const current=mode==='merge'?await readDatabase(names):{};
    const incoming={}; let skipped=0;
    for(const name of names){
      const rows=importStores[name]||[];
      if(mode==='replace'){incoming[name]=rows;continue;}
      const merged=new Map((current[name]||[]).map(record=>[record.id,record]));
      const existingWeightDates=new Set(name==='weight_entries'?(current[name]||[]).filter(row=>!rows.some(item=>item.id===row.id)).map(row=>row.date):[]);
      let hasActiveFast=name==='fasting_sessions'&&(current[name]||[]).some(row=>row.status==='active'&&!rows.some(item=>item.id===row.id));
      for(const row of rows){
        if(name==='weight_entries'&&existingWeightDates.has(row.date)&&!merged.has(row.id)){skipped++;continue;}
        if(name==='fasting_sessions'&&row.status==='active'&&hasActiveFast&&!merged.has(row.id)){skipped++;continue;}
        merged.set(row.id,row); if(name==='weight_entries')existingWeightDates.add(row.date); if(name==='fasting_sessions'&&row.status==='active')hasActiveFast=true;
      }
      incoming[name]=[...merged.values()];
    }
    const count=names.reduce((sum,name)=>sum+incoming[name].length,0);
    const summary=mode==='replace'?`Replace all records in ${names.length} selected categories with ${count} backup records`:`Merge ${names.length} selected categories (${count} resulting records; ${skipped} conflicting record(s) will be skipped)`;
    if(!confirm(`${summary}? This changes local data and cannot be undone. Download a current backup first if you may need it.`)){status.textContent='Restore cancelled; current data was not changed.';return;}
    const db=await openDB();
    try{const tx=db.transaction(names,'readwrite'),done=transactionDone(tx);for(const name of names){const store=tx.objectStore(name);store.clear();for(const record of incoming[name])store.put(record);}await done;}
    finally{db.close();}
    status.textContent=`Restore complete (${mode}). Reloading…`; importStores=null; $('#restoreOptions').hidden=true; $('#backupPreview').hidden=true; setTimeout(()=>location.reload(),500);
  }catch(error){status.textContent=error.message||'Could not restore this backup.';}
  finally{button.disabled=false;}
}
function cancelRestore(){importStores=null;importFilename='';$('#restoreOptions').hidden=true;$('#backupPreview').hidden=true;$('#backupStatus').textContent='Restore cancelled; current data was not changed.';}
function updateReminderStatus(){const status=$('#backupStatus');if(!status)return;const enabled=localStorage.getItem('mhfp-backup-reminder')==='true',last=localStorage.getItem('mhfp-last-backup-export');if(!enabled){if(!status.textContent||status.textContent==='No backup reminder status yet.')status.textContent='Backup reminder is off.';return;}if(!last){status.textContent='Reminder: no backup export recorded yet. Download a backup when convenient.';return;}const age=Date.now()-Date.parse(last);if(!Number.isFinite(age)||age>30*86400000)status.textContent='Reminder: your last recorded backup download was more than 30 days ago.';else status.textContent=`Last recorded backup download: ${new Date(last).toLocaleDateString()}.`;}
async function updateStorageWarning(){const target=$('#storageWarning');if(!target)return;try{const estimate=await navigator.storage?.estimate?.();if(!estimate||!Number.isFinite(estimate.quota)||!Number.isFinite(estimate.usage)){target.textContent='Storage usage estimate is unavailable in this browser.';return;}const remaining=Math.max(0,estimate.quota-estimate.usage),ratio=estimate.usage/estimate.quota;if(ratio>=0.8||remaining<50*1024*1024)target.textContent=`Storage is getting low (${formatBytes(remaining)} estimated free). Export a backup and review browser storage.`;else target.textContent=`Estimated browser storage available: ${formatBytes(remaining)}.`;}catch{target.textContent='Storage usage estimate is unavailable in this browser.';}}
function formatBytes(bytes){return bytes<1024?`${bytes} B`:bytes<1048576?`${(bytes/1024).toFixed(1)} KB`:`${(bytes/1048576).toFixed(1)} MB`;}
function escapeHTML(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
