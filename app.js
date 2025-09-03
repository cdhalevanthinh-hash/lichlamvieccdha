// ===== Data Model in LocalStorage =====
const STORAGE_KEY = "cdha_scheduler_v1";

const defaultState = () => ({
  employees: {},          // id -> {id, name, color, balanceTimeline:[{date, comp, leave}]}
  positions: [],          // [{id, name, color, fixed}]  (fixed = true for 'Nghỉ bù', 'Nghỉ phép')
  weeks: {},              // weekKey 'YYYY-MM-DD' -> {locked, changes:[], days:[{date, cells:{posId:{AM:[], PM:[]}}}]}
  meta: { currentWeekStart: isoDate(new Date()) }
});

let state = loadState();

// Ensure fixed positions exist
ensureFixedPositions();

// ===== Utilities =====
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); renderAll(); }
function loadState() {
  const s = localStorage.getItem(STORAGE_KEY);
  if (s) { try { return JSON.parse(s); } catch(e) {} }
  return defaultState();
}

function isoDate(d){ const x = new Date(d); x.setHours(0,0,0,0); return x.toISOString().slice(0,10); }
function addDays(d, n){ const x = new Date(d); x.setDate(x.getDate()+n); return x; }
function fmtVN(d){
  const dt = new Date(d);
  return dt.toLocaleDateString('vi-VN', { day:'2-digit', month:'2-digit', year:'numeric' });
}
function weekdayVN(d){
  const map = ['Chủ nhật','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'];
  return map[new Date(d).getDay()];
}
function uid(){ return 'id_'+Math.random().toString(36).slice(2,9); }

function ensureFixedPositions(){
  if (!state.positions.some(p=>p.fixed && p.name==='Nghỉ bù')){
    state.positions.unshift({id: uid(), name:'Nghỉ bù', color:'#FFF3CD', fixed:true});
  }
  if (!state.positions.some(p=>p.fixed && p.name==='Nghỉ phép')){
    state.positions.unshift({id: uid(), name:'Nghỉ phép', color:'#F8D7DA', fixed:true});
  }
}

// ===== Employees =====
function addEmployee(name, color){
  if (!name) return;
  if (Object.keys(state.employees).length >= 100) { alert('Tối đa 100 nhân viên.'); return; }
  const id = uid();
  state.employees[id] = { id, name, color, balanceTimeline: [{ date: '0001-01-01', comp: 0, leave: 0 }] };
  saveState();
}
function removeEmployee(id){
  if (!confirm('Xóa nhân viên khỏi hệ thống?')) return;
  delete state.employees[id];
  // also remove from all weeks
  for (const w of Object.values(state.weeks)){
    for (const day of w.days){
      for (const posId of Object.keys(day.cells)){
        ['AM','PM'].forEach(slot=>{
          day.cells[posId][slot] = day.cells[posId][slot].filter(eid=>eid!==id);
        });
      }
    }
  }
  saveState();
}

function updateBalance(id, comp, leave, effDate){
  const emp = state.employees[id];
  if (!emp) return;
  const ed = isoDate(effDate || new Date());
  emp.balanceTimeline.push({ date: ed, comp: Number(comp||0), leave: Number(leave||0) });
  // sort by date
  emp.balanceTimeline.sort((a,b)=> a.date.localeCompare(b.date));
  saveState();
}

function getBalanceForDate(id, date){
  const emp = state.employees[id];
  if (!emp) return { comp:0, leave:0 };
  let b = {comp:0, leave:0};
  for (const entry of emp.balanceTimeline){
    if (entry.date <= date){ b = {comp:entry.comp, leave:entry.leave}; } else break;
  }
  // subtract usages up to date
  const usage = aggregateUsageUntil(id, date);
  return { comp: b.comp - usage.comp, leave: b.leave - usage.leave };
}

function aggregateUsageUntil(id, date){
  let comp=0, leave=0;
  for (const [wkey, week] of Object.entries(state.weeks)){
    for (const day of week.days){
      if (day.date > date) continue;
      for (const [posId, obj] of Object.entries(day.cells)){
        const pos = state.positions.find(p=>p.id===posId);
        if (!pos) continue;
        const addIf = (slot)=>{
          if (obj[slot].includes(id)){
            if (pos.name==='Nghỉ bù') comp += 0.5;
            if (pos.name==='Nghỉ phép') leave += 0.5;
          }
        };
        addIf('AM'); addIf('PM');
      }
    }
  }
  return {comp, leave};
}

// ===== Positions =====
function addPosition(name, color){
  if (!name) return;
  const id = uid();
  state.positions.push({id, name, color, fixed:false});
  saveState();
}
function removePosition(id){
  const pos = state.positions.find(p=>p.id===id);
  if (pos?.fixed){ alert('Không thể xóa vị trí cố định.'); return; }
  if (!confirm('Xóa vị trí này khỏi toàn bộ tuần?')) return;
  state.positions = state.positions.filter(p=>p.id!==id);
  for (const week of Object.values(state.weeks)){
    for (const day of week.days){
      delete day.cells[id];
    }
  }
  saveState();
}
function movePosition(id, dir){
  const i = state.positions.findIndex(p=>p.id===id);
  if (i===-1) return;
  const j = i + (dir==='up'?-1:1);
  if (j<0 || j>=state.positions.length) return;
  const tmp = state.positions[i]; state.positions[i]=state.positions[j]; state.positions[j]=tmp;
  saveState();
}

// ===== Weeks & Schedule =====
function weekKeyFromStart(start){ return isoDate(start); }
function getOrCreateWeek(start){
  const key = weekKeyFromStart(start);
  if (!state.weeks[key]){
    const days = [];
    for (let i=0;i<7;i++){
      const d = isoDate(addDays(new Date(start), i));
      const cells = {};
      for (const p of state.positions){
        cells[p.id] = { AM: [], PM: [] };
      }
      days.push({date:d, cells});
    }
    state.weeks[key] = { locked: false, changes: [], days };
  } else {
    // ensure new positions have cells
    const w = state.weeks[key];
    for (const day of w.days){
      for (const p of state.positions){
        if (!day.cells[p.id]) day.cells[p.id] = { AM: [], PM: [] };
      }
    }
  }
  return state.weeks[key];
}

function lockWeek(start, locked=true){
  const wk = getOrCreateWeek(start);
  wk.locked = locked;
  saveState();
}

function recordChange(wk, info){
  wk.changes.push({ ts: new Date().toISOString(), ...info });
}

// ===== Rendering =====
function renderAll(){
  renderLists();
  renderSchedule();
  renderBalancesTable();
}

function renderLists(){
  // positions
  const posList = document.getElementById('posList');
  posList.innerHTML = '';
  state.positions.forEach(p=>{
    const div = document.createElement('div');
    div.className = 'item';
    div.innerHTML = `
      <div class="left"><span class="color" style="background:${p.color}"></span> <b>${p.name}</b></div>
      <div class="actions">
        <button onclick="movePosition('${p.id}','up')">↑</button>
        <button onclick="movePosition('${p.id}','down')">↓</button>
        ${p.fixed ? '' : `<button onclick="removePosition('${p.id}')">Xóa</button>`}
      </div>
    `;
    posList.appendChild(div);
  });

  // employees
  const empList = document.getElementById('empList');
  empList.innerHTML = '';
  const select = document.getElementById('balanceEmp');
  select.innerHTML = '';
  Object.values(state.employees).forEach(e=>{
    const item = document.createElement('div');
    item.className = 'item';
    item.draggable = true;
    item.addEventListener('dragstart', ev=>{
      ev.dataTransfer.setData('text/plain', JSON.stringify({type:'emp', id:e.id}));
    });
    item.innerHTML = `
      <div class="left">
        <span class="color" style="background:${e.color}"></span>
        <span class="badge" style="background:${e.color}20;border-color:${e.color}">${e.name}</span>
      </div>
      <button onclick="removeEmployee('${e.id}')">Xóa</button>
    `;
    empList.appendChild(item);

    const opt = document.createElement('option'); opt.value = e.id; opt.textContent = e.name; select.appendChild(opt);
  });
}

function renderSchedule(){
  const start = new Date(state.meta.currentWeekStart);
  const wk = getOrCreateWeek(start);
  const table = document.getElementById('scheduleTable');
  // Header row: empty + each day with two subcolumns
  let html = '<tr><th class="pos-col">Vị trí</th>';
  for (let i=0;i<7;i++){
    const d = isoDate(addDays(start,i));
    html += `<th colspan="2">${weekdayVN(d)}<br>${fmtVN(d)}</th>`;
  }
  html += '</tr>';

  // subheader
  html += '<tr><th class="pos-col subcol">—</th>';
  for (let i=0;i<7;i++){ html += '<th class="subcol">Sáng</th><th class="subcol">Chiều</th>'; }
  html += '</tr>';

  // rows per position
  for (const p of state.positions){
    html += `<tr data-pos="${p.id}"><td class="pos-col" style="background:${p.color}33"><b>${p.name}</b></td>`;
    for (let i=0;i<7;i++){
      const d = isoDate(addDays(start,i));
      const day = wk.days.find(x=>x.date===d);
      ['AM','PM'].forEach(slot=>{
        const cellId = `${p.id}_${d}_${slot}`;
        html += `<td data-cell="${cellId}"><div class="cell" ondragover="event.preventDefault()" ondrop="onDrop(event,'${p.id}','${d}','${slot}')">`;
        const list = day.cells[p.id][slot];
        list.forEach(eid=>{
          const e = state.employees[eid];
          if (!e) return;
          const isChanged = wk.locked && wk.changes.some(ch=> ch.date===d && ch.posId===p.id && ch.slot===slot && ch.eid===eid);
          html += `<span class="tag ${isChanged?'locked-change':''}" style="background:${e.color}33;border-color:${e.color}">
            ${e.name} <span class="x" onclick="removeFromCell('${p.id}','${d}','${slot}','${eid}')">&times;</span>
          </span>`;
        });
        html += `</div></td>`;
      });
    }
    html += '</tr>';
  }

  table.innerHTML = html;
}

function renderBalancesTable(){
  const div = document.getElementById('balancesTable');
  let html = '<table><tr><th>Nhân viên</th><th>Ngày bù</th><th>Ngày phép</th></tr>';
  const today = isoDate(new Date());
  Object.values(state.employees).forEach(e=>{
    const b = getBalanceForDate(e.id, today);
    html += `<tr><td>${e.name}</td><td>${b.comp}</td><td>${b.leave}</td></tr>`;
  });
  html += '</table>';
  div.innerHTML = html;
}

// ===== Interactions =====
window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('weekStart').value = state.meta.currentWeekStart;

  document.getElementById('btnCreateWeek').onclick = () => {
    const val = document.getElementById('weekStart').value;
    state.meta.currentWeekStart = isoDate(val || new Date());
    getOrCreateWeek(state.meta.currentWeekStart);
    saveState();
  };
  document.getElementById('btnPrevWeek').onclick = () => {
    const d = addDays(new Date(state.meta.currentWeekStart), -7);
    state.meta.currentWeekStart = isoDate(d);
    saveState();
  };
  document.getElementById('btnNextWeek').onclick = () => {
    const d = addDays(new Date(state.meta.currentWeekStart), 7);
    state.meta.currentWeekStart = isoDate(d);
    saveState();
  };

  document.getElementById('btnAddPos').onclick = () => {
    addPosition(document.getElementById('posName').value.trim(), document.getElementById('posColor').value);
    document.getElementById('posName').value='';
  };
  document.getElementById('btnAddEmp').onclick = () => {
    addEmployee(document.getElementById('empName').value.trim(), document.getElementById('empColor').value);
    document.getElementById('empName').value='';
  };
  document.getElementById('btnUpdateBalance').onclick = () => {
    const id = document.getElementById('balanceEmp').value;
    const comp = document.getElementById('compDays').value;
    const leave = document.getElementById('leaveDays').value;
    const eff = document.getElementById('effectiveDate').value || isoDate(new Date());
    updateBalance(id, comp, leave, eff);
  };

  document.getElementById('btnLockWeek').onclick = () => { lockWeek(state.meta.currentWeekStart, true); };
  document.getElementById('btnUnlockWeek').onclick = () => { if (confirm('Mở khóa tuần này?')) lockWeek(state.meta.currentWeekStart, false); };

  document.getElementById('btnExportPDF').onclick = () => exportPDF();
  document.getElementById('btnExportJPG').onclick = () => exportJPG();

  document.getElementById('btnDeleteDay').onclick = () => deleteOneDay();
  document.getElementById('btnDeletePosition').onclick = () => deleteOnePositionInWeek();
  document.getElementById('btnDeleteWeek').onclick = () => deleteWholeWeek();

  renderAll();
});

function onDrop(ev, posId, date, slot){
  ev.preventDefault();
  const wk = getOrCreateWeek(state.meta.currentWeekStart);
  const payload = JSON.parse(ev.dataTransfer.getData('text/plain') || '{}');
  if (payload.type !== 'emp') return;
  const eid = payload.id;
  const arr = wk.days.find(d=>d.date===date).cells[posId][slot];
  if (arr.includes(eid)) return;
  if (arr.length >= 4){ alert('Tối đa 4 người cho 1 ô.'); return; }

  if (wk.locked){
    // snapshot before change
    snapshot('before-change');
    const reason = prompt('Tuần đã chốt. Nhập lý do thay đổi:');
    if (!reason){ alert('Hủy vì chưa nhập lý do.'); return; }
    recordChange(wk, { date, posId, slot, eid, reason });
  }

  arr.push(eid);
  saveState();
}

function removeFromCell(posId, date, slot, eid){
  const wk = getOrCreateWeek(state.meta.currentWeekStart);
  const arr = wk.days.find(d=>d.date===date).cells[posId][slot];
  const idx = arr.indexOf(eid);
  if (idx>-1){
    if (wk.locked){
      snapshot('before-change');
      const reason = prompt('Tuần đã chốt. Nhập lý do thay đổi:');
      if (!reason){ alert('Hủy vì chưa nhập lý do.'); return; }
      recordChange(wk, { date, posId, slot, eid, reason, remove:true });
    }
    arr.splice(idx,1);
    saveState();
  }
}

function deleteOneDay(){
  const day = prompt('Nhập ngày (YYYY-MM-DD) trong tuần hiện tại để xóa mọi xếp lịch (Sáng+Chiều):');
  if (!day) return;
  const wk = getOrCreateWeek(state.meta.currentWeekStart);
  const d = wk.days.find(x=>x.date===day);
  if (!d){ alert('Ngày không thuộc tuần hiện tại.'); return; }
  if (!confirm('Xóa mọi xếp lịch của ngày này?')) return;
  for (const posId of Object.keys(d.cells)){
    d.cells[posId].AM = []; d.cells[posId].PM = [];
  }
  saveState();
}

function deleteOnePositionInWeek(){
  const posName = prompt('Nhập tên vị trí để xóa khỏi tuần hiện tại:');
  if (!posName) return;
  const pos = state.positions.find(p=>p.name===posName);
  if (!pos){ alert('Không tìm thấy vị trí.'); return; }
  if (pos.fixed){ alert('Không thể xóa vị trí cố định.'); return; }
  const wk = getOrCreateWeek(state.meta.currentWeekStart);
  if (!confirm('Xóa toàn bộ xếp lịch của vị trí này trong tuần hiện tại?')) return;
  for (const d of wk.days){ delete d.cells[pos.id]; }
  saveState();
}

function deleteWholeWeek(){
  if (!confirm('Xóa toàn bộ dữ liệu của tuần hiện tại?')) return;
  const key = weekKeyFromStart(state.meta.currentWeekStart);
  delete state.weeks[key];
  saveState();
}

// ===== Stats =====
function statsForWeek(start){
  const wk = getOrCreateWeek(start);
  const perEmp = {};
  for (const d of wk.days){
    for (const [posId, slots] of Object.entries(d.cells)){
      const pos = state.positions.find(p=>p.id===posId);
      for (const part of ['AM','PM']){
        for (const eid of slots[part]){
          perEmp[eid] ??= { positions:{}, comp:0, leave:0 };
          perEmp[eid].positions[pos.name] = (perEmp[eid].positions[pos.name]||0) + 0.5;
          if (pos.name==='Nghỉ bù') perEmp[eid].comp += 0.5;
          if (pos.name==='Nghỉ phép') perEmp[eid].leave += 0.5;
        }
      }
    }
  }
  return perEmp;
}

function statsForMonth(year, month){ // month: 1-12
  const perEmp = {};
  for (const [key, wk] of Object.entries(state.weeks)){
    for (const d of wk.days){
      const dt = new Date(d.date);
      if (dt.getFullYear()===year && (dt.getMonth()+1)===month){
        for (const [posId, slots] of Object.entries(d.cells)){
          const pos = state.positions.find(p=>p.id===posId);
          for (const part of ['AM','PM']){
            for (const eid of slots[part]){
              perEmp[eid] ??= { positions:{}, comp:0, leave:0 };
              perEmp[eid].positions[pos.name] = (perEmp[eid].positions[pos.name]||0) + 0.5;
              if (pos.name==='Nghỉ bù') perEmp[eid].comp += 0.5;
              if (pos.name==='Nghỉ phép') perEmp[eid].leave += 0.5;
            }
          }
        }
      }
    }
  }
  return perEmp;
}

document.getElementById('btnWeeklyStats').onclick = () => {
  const start = new Date(state.meta.currentWeekStart);
  const s = statsForWeek(start);
  const html = statsToHTML(s);
  document.getElementById('stats').innerHTML = '<h4>Thống kê tuần</h4>'+html;
};

document.getElementById('btnMonthlyStats').onclick = () => {
  const date = prompt('Nhập tháng cần thống kê (YYYY-MM):');
  if (!date) return;
  const [y,m] = date.split('-').map(Number);
  const s = statsForMonth(y,m);
  const html = statsToHTML(s);
  document.getElementById('stats').innerHTML = `<h4>Thống kê tháng ${date}</h4>`+html;
};

function statsToHTML(obj){
  let html = '<table class="schedule"><tr><th>Nhân viên</th><th>Vị trí (số ca)</th><th>Ngày nghỉ bù</th><th>Ngày nghỉ phép</th></tr>';
  for (const [eid, data] of Object.entries(obj)){
    const name = state.employees[eid]?.name || '(đã xóa)';
    const posStr = Object.entries(data.positions).map(([k,v])=>`${k}: ${v}`).join(', ');
    html += `<tr><td>${name}</td><td>${posStr}</td><td>${data.comp}</td><td>${data.leave}</td></tr>`;
  }
  html += '</table>';
  return html;
}

// ===== Export =====
async function exportPDF(){
  const node = document.getElementById('scheduleContainer');
  const canvas = await html2canvas(node, { scale: 2 });
  const imgData = canvas.toDataURL('image/png');
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF('l', 'pt', [canvas.width, canvas.height]);
  pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
  pdf.save(`lich-${state.meta.currentWeekStart}.pdf`);
}
async function exportJPG(){
  const node = document.getElementById('scheduleContainer');
  const canvas = await html2canvas(node, { scale: 2 });
  const link = document.createElement('a');
  link.download = `lich-${state.meta.currentWeekStart}.jpg`;
  link.href = canvas.toDataURL('image/jpeg', 0.92);
  link.click();
}

async function snapshot(prefix){
  const node = document.getElementById('scheduleContainer');
  const canvas = await html2canvas(node, { scale: 2 });
  const img = canvas.toDataURL('image/jpeg', 0.92);
  // auto download before-change image
  const a = document.createElement('a');
  a.href = img; a.download = `${prefix}-${state.meta.currentWeekStart}.jpg`; a.click();
}

// ===== Global helpers for inline handlers =====
window.onDrop = onDrop;
window.removeFromCell = removeFromCell;
