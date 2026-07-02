/* =============================================================
   db.js  —  localStorage "database" (replaces MySQL + PHP backend)
   Mirrors database_setup.sql: abhishek_records, employees, dropdown_lists
   ============================================================= */
const DB = {
  KEY_RECORDS: 'abhishek_db_records',
  KEY_EMPLOYEES: 'abhishek_db_employees',
  KEY_DROPDOWNS: 'abhishek_db_dropdowns',
  KEY_SEEDED: 'abhishek_db_seeded_v1',
  KEY_SESSION: 'abhishek_db_session',
};

function nowISO() { return new Date().toISOString(); }

function dbSeed() {
  if (localStorage.getItem(DB.KEY_SEEDED)) return;

  localStorage.setItem(DB.KEY_RECORDS, JSON.stringify([]));

  localStorage.setItem(DB.KEY_EMPLOYEES, JSON.stringify([
    { id: 1, username: 'admin',    password: 'admin@123', full_name: 'Administrator',    role: 'admin',    is_active: 1, created_at: nowISO() },
    { id: 2, username: 'employee', password: 'emp@123',   full_name: 'Default Employee', role: 'employee', is_active: 1, created_at: nowISO() },
  ]));

  const mk = (arr) => arr.map((v, i) => ({ id: i + 1, list_value: v, sort_order: i + 1 }));
  localStorage.setItem(DB.KEY_DROPDOWNS, JSON.stringify({
    gotra: mk(['Bharadwaja','Kaundinya','Kashyapa','Kaushika (Vishvamitra)','Atri','Vatsa (Jamadagni)','Vashistha','Gautama','Jamadagni','Vishwamitra']),
    kuldev: mk(['Shri Mangesh','Shri Mahalasa Narayani','Shri Ramanath','Shri Nagesh Maharudra','Shri Damodar','Shri Devaki Krishna','Shri Baneshwar','Shri Saptakoteshwar','Shri Shantadurga','Shri Navadurga','Shri Mahalaxmi','Shri Kamakshi','Shri Aryadurga','Shri Katyayani','Shri Vijayadurga']),
    muth: mk(['Shri Gaudapadacharya Kavale Math','Shri Chitrapur Math','Shri Gokarna Partagali Jeevottam Math','Shri Kashi Math Samsthan']),
  }));

  localStorage.setItem(DB.KEY_SEEDED, '1');
}

function dbNextId(arr) {
  return arr.length ? Math.max(...arr.map(r => r.id)) + 1 : 1;
}

/* ---------------- RECORDS ---------------- */
function getRecords() {
  return JSON.parse(localStorage.getItem(DB.KEY_RECORDS) || '[]');
}
function saveRecordsArr(arr) {
  localStorage.setItem(DB.KEY_RECORDS, JSON.stringify(arr));
}
function searchRecords(q) {
  q = (q || '').trim().toLowerCase();
  if (!q) return [];
  return getRecords().filter(r => r.full_name.toLowerCase().includes(q));
}
function getRecordById(id) {
  id = Number(id);
  return getRecords().find(r => r.id === id) || null;
}
function upsertRecord(data, actingUsername) {
  const arr = getRecords();
  if (data.id && Number(data.id) > 0) {
    const idx = arr.findIndex(r => r.id === Number(data.id));
    if (idx === -1) return { success: false, message: 'Record not found' };
    arr[idx] = { ...arr[idx], ...data, id: arr[idx].id, updated_by: actingUsername, updated_at: nowISO() };
    saveRecordsArr(arr);
    return { success: true, message: 'Record updated', id: arr[idx].id };
  } else {
    const newId = dbNextId(arr);
    const rec = { ...data, id: newId, created_by: actingUsername, updated_by: actingUsername, created_at: nowISO(), updated_at: nowISO() };
    delete rec.id_placeholder;
    arr.push(rec);
    saveRecordsArr(arr);
    return { success: true, message: 'Record saved', id: newId };
  }
}
function deleteRecordById(id) {
  id = Number(id);
  let arr = getRecords();
  const before = arr.length;
  arr = arr.filter(r => r.id !== id);
  saveRecordsArr(arr);
  return { success: arr.length < before, message: arr.length < before ? 'Deleted' : 'Not found' };
}

/* ---------------- DROPDOWNS ---------------- */
function getDropdowns() {
  return JSON.parse(localStorage.getItem(DB.KEY_DROPDOWNS) || '{"gotra":[],"kuldev":[],"muth":[]}');
}
function saveDropdowns(obj) {
  localStorage.setItem(DB.KEY_DROPDOWNS, JSON.stringify(obj));
}
function getDropdownList(type) {
  const d = getDropdowns();
  return (d[type] || []).slice().sort((a, b) => a.sort_order - b.sort_order);
}
function addDropdownItem(type, value) {
  const d = getDropdowns();
  if (!d[type]) d[type] = [];
  value = value.trim();
  if (!value) return { success: false, message: 'Value required' };
  if (d[type].some(i => i.list_value.toLowerCase() === value.toLowerCase())) {
    return { success: false, message: 'Already exists' };
  }
  const newId = d[type].length ? Math.max(...d[type].map(i => i.id)) + 1 : 1;
  const sort = d[type].length ? Math.max(...d[type].map(i => i.sort_order)) + 1 : 1;
  d[type].push({ id: newId, list_value: value, sort_order: sort });
  saveDropdowns(d);
  return { success: true };
}
function deleteDropdownItem(type, id) {
  const d = getDropdowns();
  if (!d[type]) return { success: false };
  d[type] = d[type].filter(i => i.id !== Number(id));
  saveDropdowns(d);
  return { success: true };
}

/* ---------------- EMPLOYEES (accounts) ---------------- */
function getEmployees() {
  return JSON.parse(localStorage.getItem(DB.KEY_EMPLOYEES) || '[]');
}
function saveEmployeesArr(arr) {
  localStorage.setItem(DB.KEY_EMPLOYEES, JSON.stringify(arr));
}
function findEmployeeByUsername(username) {
  return getEmployees().find(e => e.username.toLowerCase() === (username || '').toLowerCase());
}
function saveEmployee(data) {
  const arr = getEmployees();
  const uname = (data.username || '').trim();
  const fname = (data.full_name || '').trim();
  if (!uname || !fname) return { success: false, message: 'Full name and username required' };

  if (data.id && Number(data.id) > 0) {
    const idx = arr.findIndex(e => e.id === Number(data.id));
    if (idx === -1) return { success: false, message: 'Account not found' };
    const dup = arr.find(e => e.username.toLowerCase() === uname.toLowerCase() && e.id !== arr[idx].id);
    if (dup) return { success: false, message: 'Username already taken' };
    arr[idx].username = uname;
    arr[idx].full_name = fname;
    if (data.password) arr[idx].password = data.password;
    saveEmployeesArr(arr);
    return { success: true, message: 'Account updated' };
  } else {
    if (!data.password) return { success: false, message: 'Password required' };
    if (arr.some(e => e.username.toLowerCase() === uname.toLowerCase())) {
      return { success: false, message: 'Username already taken' };
    }
    const newId = dbNextId(arr);
    arr.push({ id: newId, username: uname, password: data.password, full_name: fname, role: 'employee', is_active: 1, created_at: nowISO() });
    saveEmployeesArr(arr);
    return { success: true, message: 'Account created' };
  }
}
function toggleEmployeeActive(id) {
  const arr = getEmployees();
  const idx = arr.findIndex(e => e.id === Number(id));
  if (idx === -1) return { success: false };
  arr[idx].is_active = arr[idx].is_active == 1 ? 0 : 1;
  saveEmployeesArr(arr);
  return { success: true };
}
function deleteEmployeeById(id) {
  id = Number(id);
  const arr = getEmployees();
  const target = arr.find(e => e.id === id);
  if (target && target.username === 'admin') return { success: false, message: 'Cannot delete the primary admin account' };
  const filtered = arr.filter(e => e.id !== id);
  saveEmployeesArr(filtered);
  return { success: true };
}

/* Run seeding immediately on load */
dbSeed();
