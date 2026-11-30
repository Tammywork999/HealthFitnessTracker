import { createId, getAllRecords, getRecordsByIndex, getRecord, saveRecord, deleteRecord } from './database.js';

const $ = selector => document.querySelector(selector);
const nowDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const TYPES = { walk:'Walk', run:'Run', cycling:'Cycling', swimming:'Swimming', strength:'Strength', yoga:'Yoga / mobility', sport:'Sport', other:'Other' };
let editingId = null, initialized = false;

function installStyles() {
  if ($('#stageEStyles')) return;
  const link = document.createElement('link'); link.id='stageEStyles'; link.rel='stylesheet'; link.href='./css/stage-e.css'; document.head.append(link);
}
function installUI() {
  installStyles();
  const exercise = $('#page-exercise');
  if (exercise && !$('#activityHistory')) {
    const placeholder = exercise.querySelector('.content-card');
    if (placeholder) placeholder.outerHTML = `<section class="surface content-card"><div class="section-heading"><div><h2>Log activity</h2><p class="muted small">Record movement in a way that works for you.</p></div><button class="button primary" id="addActivity" type="button">＋ Log activity</button></div><div class="activity-summary" id="exerciseSummary"></div><h3>Activity history</h3><div id="activityHistory" class="record-list" aria-label="Activity history"></div></section>`;
  }
  const todayPage = $('#page-today');
  if (todayPage && !$('#todayActivitySummary')) {
    const placeholder = [...todayPage.querySelectorAll('.content-card')].find(card => card.querySelector('h2')?.textContent.trim() === 'Movement & exercise');
    if (placeholder) placeholder.outerHTML = `<section class="surface content-card"><div class="section-heading"><div><p class="eyebrow">MOVE IN YOUR WAY</p><h2>Activity today</h2></div><button class="text-button" id="todayAddActivity" type="button">＋ Log</button></div><div id="todayActivitySummary" class="activity-summary" role="status" aria-live="polite"></div><div id="todayActivityList" class="record-list"></div></section>`;
  }
  const progress = $('#page-progress');
  if (progress && !$('#activityProgressHistory')) progress.insertAdjacentHTML('beforeend', `<section class="surface content-card"><div class="section-heading"><div><h2>Activity progress</h2><p class="muted small">Weekly minutes and recent sessions.</p></div><button class="button secondary" id="progressAddActivity" type="button">＋ Log activity</button></div><div id="activityWeeklySummary" class="weekly-grid"></div><div id="activityProgressHistory" class="record-list"></div></section>`);
  if (!$('#activityDialog')) document.body.insertAdjacentHTML('beforeend', `<dialog id="activityDialog" class="modal"><form id="activityForm"><div class="modal-heading"><div><p class="eyebrow">MOVEMENT &amp; EXERCISE</p><h2 id="activityDialogTitle">Log activity</h2></div><button class="icon-button" type="button" data-close-activity aria-label="Close activity form">×</button></div><label for="activityType">Activity</label><select id="activityType" required>${Object.entries(TYPES).map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select><label for="activityDate">Date</label><input id="activityDate" type="date" required><label for="activityDuration">Duration (minutes)</label><input id="activityDuration" type="number" min="1" max="1440" step="1" inputmode="numeric" required><label for="activityDistance">Distance in kilometres (optional)</label><input id="activityDistance" type="number" min="0" max="1000" step="0.1" inputmode="decimal"><label for="activityEffort">Effort (optional)</label><select id="activityEffort"><option value="">Not recorded</option><option value="easy">Easy</option><option value="moderate">Moderate</option><option value="vigorous">Vigorous</option></select><label for="activityNotes">Notes (optional)</label><textarea id="activityNotes" rows="3" maxlength="500"></textarea><p id="activityError" class="form-error" role="alert"></p><div class="modal-actions"><button class="button secondary" type="button" data-close-activity>Cancel</button><button class="button primary" type="submit">Save activity</button></div></form></dialog>`);
  $('#addActivity')?.addEventListener('click', () => openActivity());
  $('#todayAddActivity')?.addEventListener('click', () => openActivity());
  $('#progressAddActivity')?.addEventListener('click', () => openActivity());
  document.querySelectorAll('[data-close-activity]').forEach(button => button.addEventListener('click', () => $('#activityDialog').close()));
  $('#activityForm')?.addEventListener('submit', saveActivity);
}
export async function initialiseStageE() {
  if (initialized) return;
  initialized = true; installUI(); await refreshStageE();
}
export async function refreshStageE() {
  if (!initialized) return;
  try {
    const [all, todayRecords] = await Promise.all([getAllRecords('activity_records'), getRecordsByIndex('activity_records','date',nowDate())]);
    all.sort((a,b) => b.date.localeCompare(a.date) || String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
    renderToday(todayRecords); renderHistory(all); renderWeekly(all);
  } catch (error) { console.error('Could not refresh activity data:',error); }
}
function openActivity(record=null) {
  editingId=record?.id||null; $('#activityDialogTitle').textContent=record?'Edit activity':'Log activity';
  $('#activityType').value=record?.activityType||'walk'; $('#activityDate').value=record?.date||nowDate();
  $('#activityDuration').value=record?.durationMinutes??''; $('#activityDistance').value=record?.distanceKm??'';
  $('#activityEffort').value=record?.effort||''; $('#activityNotes').value=record?.notes||''; $('#activityError').textContent='';
  $('#activityDialog').showModal();
}
async function saveActivity(event) {
  event.preventDefault(); const button=$('#activityForm [type=submit]'); button.disabled=true; $('#activityError').textContent='';
  try {
    const date=$('#activityDate').value, duration=Number($('#activityDuration').value), distanceText=$('#activityDistance').value.trim(), distance=distanceText===''?null:Number(distanceText);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00`))) throw new Error('Choose a valid activity date.');
    if (!Number.isInteger(duration) || duration<1 || duration>1440) throw new Error('Duration must be between 1 and 1,440 minutes.');
    if (distance!==null && (!Number.isFinite(distance)||distance<0||distance>1000)) throw new Error('Distance must be between 0 and 1,000 km.');
    await saveRecord('activity_records',{id:editingId||createId(),date,activityType:$('#activityType').value,durationMinutes:duration,distanceKm:distance,effort:$('#activityEffort').value||null,notes:$('#activityNotes').value.trim(),source:'manual'});
    $('#activityDialog').close(); await refreshStageE();
  } catch(error) { $('#activityError').textContent=error.message||'Could not save this activity.'; }
  finally { button.disabled=false; }
}
function renderToday(records) {
  const total=records.reduce((sum,row)=>sum+Number(row.durationMinutes||0),0), container=$('#todayActivitySummary');
  if (container) container.textContent=records.length?`${total} minutes recorded across ${records.length} ${records.length===1?'activity':'activities'} today.`:'No activity recorded today. Log anything that feels right for you.';
  const list=$('#todayActivityList'); if(list) renderRows(list,records);
}
function renderHistory(records) { const primary=$('#activityHistory'); if(primary) renderRows(primary,records.slice(0,30)); const progress=$('#activityProgressHistory'); if(progress) renderRows(progress,records.slice(0,15)); const summary=$('#exerciseSummary'); if(summary) summary.textContent=`${records.length} ${records.length===1?'session':'sessions'} recorded · ${records.reduce((sum,row)=>sum+Number(row.durationMinutes||0),0)} minutes total`;
}
function renderRows(container,records) {
  container.innerHTML=records.length?records.map(row=>`<article class="activity-row"><div class="activity-main"><strong>${escapeHTML(TYPES[row.activityType]||row.activityType)} · ${Number(row.durationMinutes)} min${Number.isFinite(Number(row.distanceKm))&&row.distanceKm!==null?` · ${Number(row.distanceKm).toFixed(1)} km`:''}</strong><small>${new Intl.DateTimeFormat('en-AU',{weekday:'short',day:'numeric',month:'short',year:'numeric'}).format(new Date(`${row.date}T12:00:00`))}${row.effort?` · ${escapeHTML(row.effort)} effort`:''}${row.notes?` · ${escapeHTML(row.notes)}`:''}</small></div><div class="record-actions"><button type="button" class="text-button" data-edit-activity="${escapeHTML(row.id)}">Edit</button><button type="button" class="text-button delete-action" data-delete-activity="${escapeHTML(row.id)}" aria-label="Delete ${escapeHTML(TYPES[row.activityType]||row.activityType)} activity">Delete</button></div></article>`).join(''):'<p class="muted small">No activity recorded yet.</p>';
  container.querySelectorAll('[data-edit-activity]').forEach(button=>button.addEventListener('click',async()=>{const record=await getRecord('activity_records',button.dataset.editActivity);if(record)openActivity(record);}));
  container.querySelectorAll('[data-delete-activity]').forEach(button=>button.addEventListener('click',async()=>{const record=await getRecord('activity_records',button.dataset.deleteActivity);if(record&&confirm(`Delete this ${TYPES[record.activityType]||record.activityType} activity?`)){await deleteRecord('activity_records',record.id);await refreshStageE();}}));
}
function weekStart(date) { const d=new Date(date.getFullYear(),date.getMonth(),date.getDate()); d.setDate(d.getDate()-d.getDay()); return d; }
function renderWeekly(records) {
  const container=$('#activityWeeklySummary'); if(!container)return;
  const thisWeek=weekStart(new Date()), cards=[];
  for(let offset=3;offset>=0;offset--){const start=new Date(thisWeek);start.setDate(start.getDate()-offset*7);const key=`${start.getFullYear()}-${String(start.getMonth()+1).padStart(2,'0')}-${String(start.getDate()).padStart(2,'0')}`;const end=new Date(start);end.setDate(end.getDate()+6);const endKey=`${end.getFullYear()}-${String(end.getMonth()+1).padStart(2,'0')}-${String(end.getDate()).padStart(2,'0')}`;const rows=records.filter(row=>row.date>=key&&row.date<=endKey),mins=rows.reduce((sum,row)=>sum+Number(row.durationMinutes||0),0);cards.push(`<article class="week-card"><strong>${new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short'}).format(start)}–${new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short'}).format(end)}</strong><div class="week-average">${mins} min</div><small>${rows.length} ${rows.length===1?'session':'sessions'}${offset===0?' · Current week':''}</small></article>`);}
  container.innerHTML=cards.join('');
}
