/* =============================================================
   auth.js — replaces includes/auth.php
   Session lives in sessionStorage so each browser tab/login is independent.
   ============================================================= */
function verifyLogin(username, password) {
  const emp = findEmployeeByUsername(username);
  if (!emp) return null;
  if (emp.is_active != 1) return null;
  if (emp.password !== password) return null;
  return { role: emp.role, username: emp.username, display: emp.full_name };
}

function setSession(session) {
  sessionStorage.setItem(DB.KEY_SESSION, JSON.stringify(session));
}
function getSession() {
  try { return JSON.parse(sessionStorage.getItem(DB.KEY_SESSION)); }
  catch (e) { return null; }
}
function isLoggedIn() { return !!getSession(); }
function isAdmin() { const s = getSession(); return !!s && s.role === 'admin'; }

/* basePathToRoot: pass '../' from employee/ or admin/ pages, '' from root index.html */
function requireLogin(basePathToRoot) {
  const s = getSession();
  if (!s) { window.location.href = (basePathToRoot || '') + 'index.html'; }
  return s;
}
function requireAdmin(basePathToRoot) {
  const s = requireLogin(basePathToRoot);
  if (s && s.role !== 'admin') { window.location.href = (basePathToRoot || '') + 'employee/form.html'; }
  return s;
}
function logout(basePathToRoot) {
  sessionStorage.removeItem(DB.KEY_SESSION);
  window.location.href = (basePathToRoot || '') + 'index.html';
}
