/* =============================================================
   app.js — replaces includes/form.js
   Shared logic for the Abhishek form: dropdowns, search/autocomplete,
   save / clear / print, toast notifications.
   Expects these globals to exist on the page: DEITY-less (no images needed),
   and a <select id="gotra">, <select id="kuldev">, etc. as in the markup.
   ============================================================= */

const FORM_FIELDS = [
  'full_name','mobile_no','gotra','purohit_name','kuldev',
  'father_full_name','mother_full_name','mother_father_full_name',
  'mother_kuldev','mother_gotra','name_of_muth',
  'visited_foreign_country','taken_prayatchit',
  'place_of_residence','date_of_abhishek','reference','receipt_number'
];

function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

/* ---------------- toast ---------------- */
function showToast(msg, type) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.className = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { t.className = 'toast'; }, 2600);
}

/* ---------------- dropdowns ---------------- */
function populateDropdown(selectId, type) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const items = getDropdownList(type);
  const placeholder = sel.options[0] ? sel.options[0].outerHTML : '';
  sel.innerHTML = placeholder + items.map(i => `<option value="${esc(i.list_value)}">${esc(i.list_value)}</option>`).join('');
}
function populateAllDropdowns() {
  populateDropdown('gotra', 'gotra');
  populateDropdown('kuldev', 'kuldev');
  populateDropdown('mother_kuldev', 'kuldev');
  populateDropdown('mother_gotra', 'gotra');
  populateDropdown('name_of_muth', 'muth');
}

function togglePrayatchit() {
  const val = document.getElementById('visited_foreign_country').value;
  const row = document.getElementById('prayatchit_row');
  if (!row) return;
  if (val === 'Yes') { row.style.opacity = '1'; row.style.pointerEvents = 'auto'; }
  else { row.style.opacity = '.4'; row.style.pointerEvents = 'none'; document.getElementById('taken_prayatchit').value = 'N/A'; }
}

/* ---------------- search / autocomplete ---------------- */
function handleSearch(val) {
  const msg = document.getElementById('notFoundMsg');
  const list = document.getElementById('autocompleteList');
  if (msg) msg.style.display = 'none';
  if (!val || !val.trim()) { if (list) list.style.display = 'none'; return; }

  clearTimeout(window._searchTimer);
  window._searchTimer = setTimeout(() => {
    const results = searchRecords(val);
    if (results.length) {
      renderSuggestions(results);
    } else {
      if (list) list.style.display = 'none';
      if (msg) {
        const nameEl = document.getElementById('searchedName');
        if (nameEl) nameEl.textContent = val;
        msg.style.display = 'block';
      }
      const fn = document.getElementById('full_name');
      if (fn) fn.value = val;
    }
  }, 150);
}

function renderSuggestions(results) {
  const list = document.getElementById('autocompleteList');
  if (!list) return;
  list.innerHTML = results.slice(0, 8).map(r => `
    <div class="autocomplete-item" onclick="selectSuggestion(${r.id})">
      <div class="ac-name">${esc(r.full_name)}</div>
      <div class="ac-meta">${esc(r.mobile_no || '')}${r.mobile_no && r.place_of_residence ? ' · ' : ''}${esc(r.place_of_residence || '')}</div>
    </div>`).join('');
  list.style.display = 'block';
}

function selectSuggestion(id) {
  loadRecordIntoForm(id);
  const list = document.getElementById('autocompleteList');
  if (list) list.style.display = 'none';
  const search = document.getElementById('searchInput');
  if (search) search.value = '';
  const msg = document.getElementById('notFoundMsg');
  if (msg) msg.style.display = 'none';
}

function loadRecordIntoForm(id) {
  const rec = getRecordById(id);
  if (!rec) { showToast('❌ Record not found', 'error'); return; }
  document.getElementById('record_id').value = rec.id;
  FORM_FIELDS.forEach(f => {
    const el = document.getElementById(f);
    if (el) el.value = rec[f] ?? (f === 'visited_foreign_country' ? 'No' : f === 'taken_prayatchit' ? 'N/A' : '');
  });
  togglePrayatchit();
  const badge = document.getElementById('recordBadge');
  if (badge) { badge.textContent = '✔ Existing record — editing #' + rec.id; badge.className = 'record-badge existing'; }
  const delBtn = document.getElementById('deleteBtn');
  if (delBtn && delBtn.tagName === 'BUTTON') delBtn.style.display = '';
  const titleEl = document.getElementById('formTitle');
  if (titleEl) titleEl.textContent = '📋 Editing: ' + rec.full_name;
}

/* ---------------- clear / save ---------------- */
function clearForm() {
  document.getElementById('record_id').value = '0';
  FORM_FIELDS.forEach(f => {
    const el = document.getElementById(f);
    if (!el) return;
    if (f === 'visited_foreign_country') el.value = 'No';
    else if (f === 'taken_prayatchit') el.value = 'N/A';
    else el.value = '';
  });
  togglePrayatchit();
  const badge = document.getElementById('recordBadge');
  if (badge) { badge.textContent = '🆕 New record'; badge.className = 'record-badge new'; }
  const delBtn = document.getElementById('deleteBtn');
  if (delBtn && delBtn.tagName === 'BUTTON') delBtn.style.display = 'none';
  const titleEl = document.getElementById('formTitle');
  if (titleEl) titleEl.textContent = '📋 Abhishek Form';
  const search = document.getElementById('searchInput');
  if (search) search.value = '';
  const msg = document.getElementById('notFoundMsg');
  if (msg) msg.style.display = 'none';
  const list = document.getElementById('autocompleteList');
  if (list) list.style.display = 'none';
}

function saveRecord() {
  const fullName = document.getElementById('full_name').value.trim();
  if (!fullName) { showToast('⚠️ Full name is required', 'error'); return; }

  const data = { id: Number(document.getElementById('record_id').value) || 0 };
  FORM_FIELDS.forEach(f => { data[f] = document.getElementById(f) ? document.getElementById(f).value : ''; });

  const session = getSession();
  const result = upsertRecord(data, session ? session.username : 'unknown');
  if (result.success) {
    showToast('✅ ' + result.message, 'success');
    document.getElementById('record_id').value = result.id;
    const badge = document.getElementById('recordBadge');
    if (badge) { badge.textContent = '✔ Existing record — editing #' + result.id; badge.className = 'record-badge existing'; }
    const delBtn = document.getElementById('deleteBtn');
    if (delBtn && delBtn.tagName === 'BUTTON') delBtn.style.display = '';
  } else {
    showToast('❌ ' + result.message, 'error');
  }
}

/* ---------------- print ---------------- */
const PRINT_LABELS = {
  full_name: 'Full Name', mobile_no: 'Mobile No.', gotra: 'Gotra',
  purohit_name: 'Purohit Name', kuldev: 'Kuldev',
  father_full_name: "Father's Full Name", mother_full_name: "Mother's Full Name",
  mother_father_full_name: "Mother's Father's Full Name",
  mother_kuldev: "Mother's Kuldev (Prior to Marriage)", mother_gotra: "Mother's Gotra (Prior to Marriage)",
  name_of_muth: 'Name of the Muth', visited_foreign_country: 'Visited Foreign Country?',
  taken_prayatchit: 'Taken Prayatchit?', place_of_residence: 'Place of Residence',
  date_of_abhishek: 'Date of Abhishek', receipt_number: 'Receipt Number', reference: 'Reference'
};

function printRecord() {
  const area = document.getElementById('printArea');
  if (!area) return;
  const rows = FORM_FIELDS.map(f => {
    const el = document.getElementById(f);
    const val = el ? el.value : '';
    return `<tr><td class="plabel">${esc(PRINT_LABELS[f] || f)}</td><td>${esc(val) || '—'}</td></tr>`;
  }).join('');
  area.innerHTML = `
    <h1>Shree Saunsthan Nagesh Maharudra</h1>
    <div class="p-sub">Nageshi-Bandora, Ponda-Goa &nbsp;·&nbsp; Abhishek Booking Form</div>
    <table>${rows}</table>
  `;
  document.getElementById('printModal').classList.add('open');
}
function closePrint() { document.getElementById('printModal').classList.remove('open'); }
function doPrint() { window.print(); }
