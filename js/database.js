const DB_NAME = 'my-health-fitness-planner';
const DB_VERSION = 4;

export const STORE_NAMES = Object.freeze([
  'settings', 'weight_entries', 'measurements', 'weekly_plans', 'daily_plans',
  'meal_records', 'recipes', 'exercise_library', 'workouts', 'activity_records',
  'habit_records', 'habits', 'daily_notes', 'shopping_items', 'freezer_items',
  'backup_history', 'fasting_sessions'
]);
const STORE_INDEXES = Object.freeze({
  settings: [['updatedAt','updatedAt']], weight_entries: [['date','date']],
  measurements: [['date','date'],['measurementType','measurementType']],
  weekly_plans: [['weekStartDate','weekStartDate'],['status','status']],
  daily_plans: [['weeklyPlanId','weeklyPlanId'],['date','date'],['status','status']],
  meal_records: [['date','date'],['recipeId','recipeId'],['mealType','mealType']],
  recipes: [['name','name'],['category','category']], exercise_library: [['name','name'],['category','category']],
  workouts: [['date','date']], activity_records: [['date','date'],['activityType','activityType'],['source','source']],
  habit_records: [['date','date'],['habitId','habitId']], habits: [['name','name'],['active','active']],
  daily_notes: [['date','date'],['category','category']],
  shopping_items: [['weeklyPlanId','weeklyPlanId'],['category','category'],['checked','checked']],
  freezer_items: [['name','name'],['useByDate','useByDate']], backup_history: [['backupDate','backupDate']],
  fasting_sessions: [['status','status'],['startedAt','startedAt'],['endedAt','endedAt']]
});
const DEFAULT_SETTINGS = Object.freeze({id:'app',schemaVersion:DB_VERSION,fastingGoalMinutes:840,weightUnit:'kg',measurementUnit:'cm',proteinGoalGrams:120,fibreGoalGrams:25,dailyMovementGoalMinutes:30,weekStartsOn:0});

// Data changes fan out to subscribed screens; UI refreshes never write data, so this cannot loop.
import('./data-events.js').catch(error=>console.error('Data refresh events unavailable:',error));
function notify(name, operation) { import('./data-events.js').then(module=>module.notifyDataChanged(name,operation)).catch(error=>console.error('Could not notify app data listeners:',error)); }
export function createId(){if(globalThis.crypto?.randomUUID)return crypto.randomUUID();const bytes=new Uint8Array(16);if(!globalThis.crypto?.getRandomValues)throw new Error('Secure ID generation is unavailable in this browser.');crypto.getRandomValues(bytes);bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const hex=[...bytes].map(value=>value.toString(16).padStart(2,'0')).join('');return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;}
export function openDatabase(){return new Promise((resolve,reject)=>{if(!globalThis.indexedDB)return reject(new Error('IndexedDB is not available in this browser.'));const request=indexedDB.open(DB_NAME,DB_VERSION);request.onupgradeneeded=event=>{const db=event.target.result,tx=event.target.transaction;try{for(const name of STORE_NAMES){const store=db.objectStoreNames.contains(name)?tx.objectStore(name):db.createObjectStore(name,{keyPath:'id'});for(const[indexName,keyPath]of STORE_INDEXES[name]||[])if(!store.indexNames.contains(indexName))store.createIndex(indexName,keyPath,{unique:false});}}catch(error){try{tx.abort();}catch{}throw error;}};request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();resolve(db);};request.onerror=()=>reject(request.error||new Error('Could not open the local database.'));request.onblocked=()=>reject(new Error('Database upgrade is blocked by another open app tab. Close other app tabs and try again.'));});}
function requestResult(request){return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('The database request failed.'));});}
function transactionComplete(tx){return new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('The database transaction was cancelled.'));tx.onerror=()=>reject(tx.error||new Error('The database transaction failed.'));});}
function assertStore(name){if(!STORE_NAMES.includes(name))throw new Error(`Unknown data store: ${name}`);}
function assertRecord(record){if(!record||typeof record!=='object'||Array.isArray(record)||typeof record.id!=='string'||!record.id.trim())throw new TypeError('Every record must be an object with a non-empty string ID.');try{JSON.stringify(record);}catch{throw new TypeError('Records must contain JSON-serializable data.');}}
function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(`${value}T00:00:00Z`);return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;}
function dateField(record,key,required=false){if(record[key]==null&&!required)return;if(!validDate(record[key]))throw new TypeError(`${key} must be a valid YYYY-MM-DD date.`);}
function numeric(record,key,{min=0,max=Number.MAX_SAFE_INTEGER,integer=false,required=false}={}){if(record[key]==null&&!required)return;const value=Number(record[key]);if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw new RangeError(`${key} must be ${integer?'a whole number ':''}between ${min} and ${max}.`);}
export function validateRecord(name,record){assertStore(name);assertRecord(record);
  for(const key of ['date','weekStartDate','useByDate','backupDate'])if(record[key]!=null||(['weight_entries','measurements','meal_records','workouts','activity_records','habit_records','daily_notes'].includes(name)&&key==='date'))dateField(record,key,['weight_entries','measurements','meal_records','workouts','activity_records','habit_records','daily_notes'].includes(name)&&key==='date');
  if(name==='settings'){if(record.id!=='app')throw new TypeError('Settings record ID must be app.');validateSettings(record);}
  if(name==='weight_entries'){numeric(record,'weight',{min:1,max:500,required:true});}
  if(name==='measurements'){if(typeof record.measurementType!=='string'||!record.measurementType.trim())throw new TypeError('Measurement type is required.');numeric(record,'value',{min:0,max:1000,required:true});}
  if(name==='weekly_plans'&&record.weekStartDate){const d=new Date(`${record.weekStartDate}T00:00:00Z`);if(d.getUTCDay()!==0)throw new TypeError('Weekly plans must start on Sunday.');}
  if(name==='daily_plans'){if(!record.weeklyPlanId||!['breakfast','lunch','dinner','snack'].includes(record.mealType))throw new TypeError('Planned meals need a week and a valid meal type.');if(record.mealName!=null&&typeof record.mealName!=='string')throw new TypeError('Meal name must be text.');for(const key of ['proteinGrams','fibreGrams','servings'])numeric(record,key,{min:0,max:50000});}
  if(name==='meal_records'){if(!['breakfast','lunch','dinner','snack'].includes(record.mealType))throw new TypeError('Meal type must be breakfast, lunch, dinner or snack.');for(const key of ['proteinGrams','fibreGrams'])numeric(record,key,{min:0,max:50000});numeric(record,'servings',{min:0.01,max:10000});}
  if(name==='recipes'){if(typeof record.name!=='string'||!record.name.trim())throw new TypeError('Recipe name is required.');numeric(record,'proteinPerServing',{min:0,max:50000});numeric(record,'fibrePerServing',{min:0,max:50000});numeric(record,'servings',{min:0.01,max:10000});}
  if(name==='exercise_library'&&record.name!=null&&(!String(record.name).trim()))throw new TypeError('Exercise name cannot be empty.');
  if(name==='workouts'){numeric(record,'durationMinutes',{min:0,max:10080});numeric(record,'sets',{min:0,max:10000,integer:true});numeric(record,'reps',{min:0,max:100000,integer:true});}
  if(name==='activity_records'){numeric(record,'durationMinutes',{min:1,max:1440,integer:true});numeric(record,'distanceKm',{min:0,max:1000});}
  if(name==='habit_records'&&(!record.habitId||typeof record.habitId!=='string'))throw new TypeError('Habit records need a habit ID.');
  if(name==='habits'&&record.name!=null&&(!String(record.name).trim()))throw new TypeError('Habit name cannot be empty.');
  if(name==='daily_notes'&&record.note!=null&&typeof record.note!=='string')throw new TypeError('Daily notes must be text.');
  if(name==='shopping_items'&&record.name!=null&&(!String(record.name).trim()))throw new TypeError('Shopping item name cannot be empty.');
  if(name==='freezer_items'){if(record.name!=null&&(!String(record.name).trim()))throw new TypeError('Freezer item name cannot be empty.');numeric(record,'quantityValue',{min:0,max:100000});}
  if(name==='backup_history'&&record.backupDate==null)throw new TypeError('Backup history needs a backup date.');
  if(name==='fasting_sessions')validateFastingSession(record);
  return record;
}
function validateFastingSession(record){if(!['active','completed'].includes(record.status))throw new TypeError('A fasting session must be active or completed.');const started=Date.parse(record.startedAt),goal=record.goalMinutesAtStart??record.goalMinutesSnapshot??record.goalMinutes;if(!Number.isFinite(started))throw new TypeError('A fasting session needs a valid start date and time.');if(!Number.isInteger(Number(goal))||Number(goal)<60||Number(goal)>2880)throw new RangeError('The fasting goal must be between 1 and 48 hours.');if(record.status==='active'&&record.endedAt!=null)throw new TypeError('An active fast cannot have an end time.');if(record.status==='completed'&&(!Number.isFinite(Date.parse(record.endedAt))||Date.parse(record.endedAt)<started))throw new TypeError('A completed fast needs a valid end time at or after its start.');}
export async function getRecord(name,id){assertStore(name);const db=await openDatabase();try{const tx=db.transaction(name,'readonly'),done=transactionComplete(tx),result=await requestResult(tx.objectStore(name).get(id));await done;return result;}finally{db.close();}}
export async function getAllRecords(name){assertStore(name);const db=await openDatabase();try{const tx=db.transaction(name,'readonly'),done=transactionComplete(tx),result=await requestResult(tx.objectStore(name).getAll());await done;return result;}finally{db.close();}}
export async function getRecordsByIndex(name,indexName,query){assertStore(name);const db=await openDatabase();try{const tx=db.transaction(name,'readonly'),done=transactionComplete(tx),store=tx.objectStore(name);if(!store.indexNames.contains(indexName))throw new Error(`Unknown index ${indexName} on ${name}.`);const result=await requestResult(store.index(indexName).getAll(query));await done;return result;}finally{db.close();}}
export async function saveRecord(name,record){validateRecord(name,record);const db=await openDatabase();try{const tx=db.transaction(name,'readwrite'),done=transactionComplete(tx),store=tx.objectStore(name),existing=await requestResult(store.get(record.id)),saved={...(existing||{}),...record,id:record.id,createdAt:record.createdAt||existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};if(name==='weight_entries'){const sameDate=await requestResult(store.index('date').getAll(record.date));if(sameDate.some(item=>item.id!==saved.id)){tx.abort();await done.catch(()=>{});throw new Error('A weight entry already exists for that date. Edit the existing entry instead.');}}if(name==='fasting_sessions'){const all=await requestResult(store.getAll());if(saved.status==='active'&&all.some(item=>item.id!==saved.id&&item.status==='active')){tx.abort();await done.catch(()=>{});throw new Error('Only one active fasting session is allowed.');}if(saved.status==='completed'){saved.durationMinutes=Math.max(0,Math.round((Date.parse(saved.endedAt)-Date.parse(saved.startedAt))/60000));saved.goalMinutesAtStart=saved.goalMinutesAtStart??saved.goalMinutesSnapshot??saved.goalMinutes;}else{saved.durationMinutes=null;saved.goalReached=null;}}const result=await requestResult(store.put(saved));await done;notify(name,'save');return result;}finally{db.close();}}
export async function deleteRecord(name,id){assertStore(name);const db=await openDatabase();try{const tx=db.transaction(name,'readwrite'),done=transactionComplete(tx);await requestResult(tx.objectStore(name).delete(id));await done;notify(name,'delete');}finally{db.close();}}
export async function getSettings(){const existing=await getRecord('settings','app');if(existing)return{...DEFAULT_SETTINGS,...existing};await saveRecord('settings',{...DEFAULT_SETTINGS});return{...DEFAULT_SETTINGS};}
export async function saveSettings(values){if(!values||typeof values!=='object'||Array.isArray(values))throw new TypeError('Settings must be an object.');const current=await getSettings(),clean=validateSettings(values);return saveRecord('settings',{...current,...clean,id:'app',schemaVersion:DB_VERSION});}
export function validateSettings(values){const clean={};if('fastingGoalMinutes'in values)clean.fastingGoalMinutes=bounded(values.fastingGoalMinutes,60,2880,'Fasting goal',true);if('proteinGoalGrams'in values)clean.proteinGoalGrams=bounded(values.proteinGoalGrams,0,500,'Protein goal');if('fibreGoalGrams'in values)clean.fibreGoalGrams=bounded(values.fibreGoalGrams,0,150,'Fibre goal');if('dailyMovementGoalMinutes'in values)clean.dailyMovementGoalMinutes=bounded(values.dailyMovementGoalMinutes,0,1440,'Movement goal');if('weightUnit'in values&&values.weightUnit!=='kg')throw new TypeError('Weight is stored in kilograms.');if('measurementUnit'in values&&values.measurementUnit!=='cm')throw new TypeError('Measurements are stored in centimetres.');if('weekStartsOn'in values&&values.weekStartsOn!==0)throw new RangeError('Reporting weeks start on Sunday.');return clean;}
function bounded(value,min,max,label,integer=false){const n=Number(value);if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))throw new RangeError(`${label} must be ${integer?'a whole number ':''}between ${min} and ${max}.`);return n;}
export async function getActiveFastingSession(){const rows=await getRecordsByIndex('fasting_sessions','status','active');if(rows.length>1)throw new Error('More than one active fasting session exists.');return rows[0]||null;}
export async function requestPersistentStorage(){if(!globalThis.navigator?.storage?.persist)return false;return navigator.storage.persist();}
export async function getStorageEstimate(){if(!globalThis.navigator?.storage?.estimate)return null;return navigator.storage.estimate();}
export {DB_NAME,DB_VERSION,DEFAULT_SETTINGS};
