import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const $ = (selector) => document.querySelector(selector);
const loginScreen = $("#loginScreen");
const appScreen = $("#appScreen");
const content = $("#content");
const toast = $("#toast");

let supabase;
let sessionUser = null;
let profile = null;
let membershipRows = [];
let schools = [];
let currentSchool = null;
let currentRole = null;
let activePage = "dashboard";
let visibleRows = [];

const MODULES = {
  academic_years: { label: "Sannad Dugsiyeed", icon: "📅", roles: ["school_owner", "school_admin", "accountant"] },
  classes: { label: "Fasallada", icon: "🏫", roles: ["school_owner", "school_admin", "teacher", "accountant"] },
  subjects: { label: "Maaddooyinka", icon: "📚", roles: ["school_owner", "school_admin", "teacher", "accountant"] },
  students: { label: "Ardayda", icon: "🎓", roles: ["school_owner", "school_admin", "teacher", "accountant"] },
  staff: { label: "Shaqaalaha", icon: "👥", roles: ["school_owner", "school_admin", "teacher"] },
  student_attendance: { label: "Xaadirinta Ardayda", icon: "📝", roles: ["school_owner", "school_admin", "teacher"] },
  staff_attendance: { label: "Xaadirinta Shaqaalaha", icon: "🕘", roles: ["school_owner", "school_admin", "teacher"] },
  exams: { label: "Imtixaannada", icon: "🧪", roles: ["school_owner", "school_admin", "teacher"] },
  exam_results: { label: "Natiijooyinka", icon: "📊", roles: ["school_owner", "school_admin", "teacher"] },
  fee_types: { label: "Noocyada Lacagaha", icon: "🏷️", roles: ["school_owner", "school_admin", "accountant"] },
  invoices: { label: "Biilasha", icon: "🧾", roles: ["school_owner", "school_admin", "accountant"] },
  payments: { label: "Lacag-bixinta", icon: "💳", roles: ["school_owner", "school_admin", "accountant"] },
  payroll: { label: "Mushaharka", icon: "💼", roles: ["school_owner", "school_admin", "accountant"] },
  timetable: { label: "Jadwalka", icon: "🗓️", roles: ["school_owner", "school_admin", "teacher"] },
  library_books: { label: "Buugaagta Maktabadda", icon: "📖", roles: ["school_owner", "school_admin", "librarian", "teacher"] },
  library_loans: { label: "Amaahda Buugaagta", icon: "📚", roles: ["school_owner", "school_admin", "librarian", "teacher"] },
  school_settings: { label: "Dejinta Dugsiga", icon: "⚙️", roles: ["school_owner", "school_admin"] },
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function friendlyRole(role) {
  return ({
    super_admin: "Super Admin",
    school_owner: "School Owner",
    school_admin: "School Admin",
    teacher: "Macallin",
    accountant: "Xisaabiye",
    librarian: "Maktabadle",
  })[role] || role || "User";
}

function schoolName(row) {
  return row?.name || row?.school_name || row?.full_name || row?.title || row?.code || "Dugsi";
}

function schoolStatusOk(row) {
  return row && row.is_active !== false && !row.archived_at;
}

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 3600);
}

function setMessage(element, message, success = false) {
  element.textContent = message;
  element.classList.toggle("success", success);
}

function setBusy(button, busy, label = "Fadlan sug...") {
  if (!button) return;
  if (busy) {
    button.dataset.originalText = button.textContent;
    button.textContent = label;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
  }
}

function moduleAllowed(key) {
  const item = MODULES[key];
  if (!item) return false;
  if (currentRole === "super_admin" || currentRole === "school_owner" || currentRole === "school_admin") return true;
  return item.roles.includes(currentRole);
}

function renderNav() {
  const nav = $("#mainNav");
  const items = [
    `<button class="nav-button ${activePage === "dashboard" ? "active" : ""}" data-page="dashboard"><span class="nav-icon">▦</span> Dashboard</button>`,
  ];
  if (["school_owner", "school_admin"].includes(currentRole)) {
    items.push(`<button class="nav-button ${activePage === "invite" ? "active" : ""}" data-page="invite"><span class="nav-icon">✉️</span> Casuum Shaqaale</button>`);
  }
  for (const [key, item] of Object.entries(MODULES)) {
    if (!moduleAllowed(key)) continue;
    items.push(`<button class="nav-button ${activePage === key ? "active" : ""}" data-page="${key}"><span class="nav-icon">${item.icon}</span> ${escapeHtml(item.label)}</button>`);
  }
  nav.innerHTML = items.join("");
  nav.querySelectorAll("[data-page]").forEach((button) => {
    button.addEventListener("click", () => navigate(button.dataset.page));
  });
}

function updateSchoolHeader() {
  const select = $("#schoolSelect");
  select.innerHTML = schools.map((school) =>
    `<option value="${escapeHtml(school.id)}" ${currentSchool?.id === school.id ? "selected" : ""}>${escapeHtml(schoolName(school))}</option>`
  ).join("");
  $("#topSchoolName").textContent = currentSchool ? schoolName(currentSchool) : "";
  $("#userBadge").innerHTML = `<strong>${escapeHtml(profile?.full_name || sessionUser?.email || "User")}</strong><span>${escapeHtml(friendlyRole(currentRole))}</span>`;
}

async function bootSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.includes("PASTE_YOUR_")) {
    throw new Error("Fadlan geli Supabase Publishable/Anon Key-ga gudaha config.js.");
  }
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  supabase.auth.onAuthStateChange((event) => {
  if (event !== "PASSWORD_RECOVERY") return;

  setTimeout(async () => {
    const newPassword = prompt("Geli password cusub:");

    if (!newPassword) return;

    if (newPassword.length < 8) {
      alert("Password-ku waa inuu ka koobnaadaa ugu yaraan 8 xaraf.");
      return;
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      alert("Password-ka lama beddelin: " + error.message);
      return;
    }

    alert("Password-ka si guul leh ayaa loo beddelay. Hadda ku gal password-ka cusub.");

    await supabase.auth.signOut();
    window.location.replace(window.location.pathname);
  }, 0);
});
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (data.session?.user) await openApplication(data.session.user);
}

async function loadAccount(user) {
  sessionUser = user;
  const { data: profileData, error: profileError } = await supabase
    .from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (profileError) throw profileError;
  profile = profileData || { id: user.id, full_name: user.email };

  const { data: memberships, error: membershipsError } = await supabase
    .from("school_memberships").select("school_id, role").eq("user_id", user.id);
  if (membershipsError) throw membershipsError;
  membershipRows = memberships || [];
  currentRole = profile.platform_role === "super_admin" ? "super_admin" : null;

  if (currentRole === "super_admin") {
    const { data: schoolRows, error: schoolsError } = await supabase.from("schools").select("*");
    if (schoolsError) throw schoolsError;
    schools = (schoolRows || []).filter(schoolStatusOk);
  } else {
    const schoolIds = [...new Set(membershipRows.map((row) => row.school_id).filter(Boolean))];
    if (!schoolIds.length) {
      throw new Error("Akoontigaagu weli dugsi kuma xirna. Maamulaha nidaamka ha kuu sameeyo School Membership.");
    }
    const { data: schoolRows, error: schoolsError } = await supabase
      .from("schools").select("*").in("id", schoolIds);
    if (schoolsError) throw schoolsError;
    schools = (schoolRows || []).filter(schoolStatusOk);
  }

  if (!schools.length) throw new Error("Akoontigan looma helin dugsi firfircoon.");
  currentSchool = schools[0];
  if (currentRole !== "super_admin") {
    currentRole = membershipRows.find((m) => m.school_id === currentSchool.id)?.role || "user";
  }
  updateSchoolHeader();
}

async function handleLogin(event) {
  event.preventDefault();

  const button = event.currentTarget.querySelector(
    'button[type="submit"]'
  );

  const message = $("#loginMessage");

  setMessage(message, "");
  setBusy(button, true, "Waa la gelayaa...");

  try {
    const email = $("#loginEmail").value.trim();
    const password = $("#loginPassword").value;

    console.log("LOGIN STARTED");
    console.log("SUPABASE CLIENT:", supabase);
console.log("LOGIN EMAIL:", email);
console.log("LOGIN BUTTON CLICKED");
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    console.log("LOGIN AUTH SUCCESS:", data.user.id);

    try {
      await openApplication(data.user);

      console.log("APPLICATION OPENED");

    } catch (appError) {
      console.error("APPLICATION ERROR:", appError);

      setMessage(
        message,
        appError.message || "Dashboard-ku ma furmin."
      );
    }

  } catch (error) {
    console.error("LOGIN ERROR:", error);

    setMessage(
      message,
      error.message || "Login-ku ma suurtagelin."
    );

  } finally {
    setBusy(button, false);
  }
}

function navigate(page) {
  activePage = page;
  renderNav();
  $("#sidebar").classList.remove("open");
  if (page === "dashboard") return renderDashboard();
  if (page === "invite") return renderInvitePage();
  if (MODULES[page]) return renderModule(page);
}

async function countRows(table) {
  const { count, error } = await supabase.from(table)
    .select("*", { count: "exact", head: true })
    .eq("school_id", currentSchool.id);
  if (error) return "—";
  return count ?? 0;
}

async function renderDashboard() {
  activePage = "dashboard";
  $("#pageTitle").textContent = "Dashboard";
  content.innerHTML = `<div class="loading">Dashboard-ka ayaa la soo rarayaa...</div>`;
  const [students, staff, classes, invoices] = await Promise.all([
    countRows("students"), countRows("staff"), countRows("classes"), countRows("invoices"),
  ]);
  content.innerHTML = `
    <div class="welcome-row">
      <div><h3>Ku soo dhowow, ${escapeHtml(profile?.full_name || "Maamule")}</h3><p>Halkan waxaad ka maamuli kartaa xogta ${escapeHtml(schoolName(currentSchool))}.</p></div>
      <span class="btn secondary" aria-label="Doorkaaga">${escapeHtml(friendlyRole(currentRole))}</span>
    </div>
    <div class="stats-grid">
      <article class="stat-card"><div class="stat-label">Ardayda</div><div class="stat-value">${students}</div><div class="stat-note">Diiwaanka dugsigan</div></article>
      <article class="stat-card"><div class="stat-label">Shaqaalaha</div><div class="stat-value">${staff}</div><div class="stat-note">Diiwaanka shaqaalaha</div></article>
      <article class="stat-card"><div class="stat-label">Fasallada</div><div class="stat-value">${classes}</div><div class="stat-note">Fasallada dugsiga</div></article>
      <article class="stat-card"><div class="stat-label">Biilasha</div><div class="stat-value">${invoices}</div><div class="stat-note">Diiwaanka biilasha</div></article>
    </div>
    <div class="dashboard-grid">
      <section class="panel"><h3>Qaybaha maamulka</h3><div class="quick-links">
        ${Object.entries(MODULES).filter(([key]) => moduleAllowed(key)).slice(0, 8).map(([key, item]) => `<button class="quick-link" data-quick="${key}">${item.icon} &nbsp;${escapeHtml(item.label)}</button>`).join("")}
      </div></section>
      <section class="panel"><h3>Ogeysiis</h3><div class="note-box">Xogta ay bogaggani soo bandhigaan waxaa xaddidaya rukhsadaha Supabase RLS. Macallimiintu waxay arki karaan oo keliya xogta loo oggolaaday. Tirooyinka Dashboard-ku waxay ku xiran yihiin rukhsadaha koontada.</div></section>
    </div>`;
  content.querySelectorAll("[data-quick]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.quick)));
}

function renderInvitePage() {
  if (!["school_owner", "school_admin"].includes(currentRole)) {
    content.innerHTML = `<div class="empty-state">Rukhsad uma lihid inaad shaqaale casuunto.</div>`;
    return;
  }
  $("#pageTitle").textContent = "Casuum Shaqaale";
  content.innerHTML = `
    <div class="section-head"><div><h3>Ku dar shaqaale cusub</h3><p>Email ayaa loo diri doonaa si uu akoonkiisa u hawlgeliyo.</p></div></div>
    <section class="panel form-panel">
      <form id="inviteForm">
        <div class="form-grid">
          <label>Magaca oo buuxa<input name="full_name" required minlength="2" maxlength="120" /></label>
          <label>Email<input name="email" type="email" required /></label>
          <label>Doorka<select name="role" required><option value="teacher">Macallin</option><option value="accountant">Xisaabiye</option><option value="librarian">Maktabadle</option></select></label>
          <label>Telefoon (ikhtiyaari)<input name="phone" maxlength="30" /></label>
          <label>Lambarka shaqaalaha (ikhtiyaari)<input name="staff_no" maxlength="50" /></label>
          <label>Shaqada / Jagada (ikhtiyaari)<input name="job_title" maxlength="100" placeholder="Tusaale: Macallinka Xisaabta" /></label>
        </div>
        <div class="form-actions"><button class="btn primary" type="submit">Dir casuumaadda</button></div>
        <p class="hint">Casuumaadda waxaa loo dirayaa email-ka aad gelisay. Hubi in SMTP / email settings-ka Supabase Auth ay diyaar yihiin. Ha gelin xog sir ah halkan.</p>
        <div id="inviteMessage" class="message" role="status"></div>
      </form>
    </section>`;

  $("#inviteForm").addEventListener("submit", submitStaffInvite);
}

async function submitStaffInvite(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const message = $("#inviteMessage");
  setMessage(message, "");
  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());
  payload.school_id = currentSchool.id;
  for (const key of ["phone", "staff_no", "job_title"]) payload[key] = payload[key]?.trim() || null;
  setBusy(button, true);
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) throw new Error("Fadhiga login-ka wuu dhammaaday. Dib u gal.");
    const response = await fetch(`${SUPABASE_URL}/functions/v1/staff-invitation`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Codsigu wuu fashilmay (${response.status}).`);
    setMessage(message, `Casuumaadda waa la diray. Staff ID: ${result.staff_id}`, true);
    form.reset();
    showToast("Casuumaadda shaqaalaha waa la diray.");
  } catch (error) {
    setMessage(message, error.message || "Khalad ayaa dhacay.");
    showToast(error.message || "Casuumaaddu ma suurtagelin.", true);
  } finally {
    setBusy(button, false);
  }
}

async function renderModule(table) {
  const item = MODULES[table];
  if (!moduleAllowed(table)) {
    content.innerHTML = `<div class="empty-state">Rukhsad uma lihid qaybtaan.</div>`;
    return;
  }
  $("#pageTitle").textContent = item.label;
  content.innerHTML = `<div class="loading">${escapeHtml(item.label)} waa la soo rarayaa...</div>`;
  const { data, error } = await supabase.from(table).select("*").eq("school_id", currentSchool.id).limit(200);
  if (error) {
    content.innerHTML = `<div class="empty-state">Xogta lama soo qaadi karin: ${escapeHtml(error.message)}<br><br>Hubi table-ka iyo rukhsadaha Supabase RLS.</div>`;
    return;
  }
  visibleRows = data || [];
  drawTable(table, visibleRows);
}

function displayCell(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function drawTable(table, rows) {
  const item = MODULES[table];
  if (!rows.length) {
    content.innerHTML = `<div class="section-head"><div><h3>${escapeHtml(item.label)}</h3><p>${escapeHtml(schoolName(currentSchool))}</p></div></div><div class="empty-state">Weli wax xog ah laguma diiwaangelin qaybtaan.</div>`;
    return;
  }
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))].filter((key) => !["school_id"].includes(key));
  content.innerHTML = `
    <div class="section-head"><div><h3>${escapeHtml(item.label)}</h3><p>${escapeHtml(schoolName(currentSchool))} · ${rows.length} diiwaan (ugu badnaan 200)</p></div></div>
    <div class="toolbar"><input id="tableSearch" type="search" placeholder="Ka raadi diiwaannada..." aria-label="Raadi diiwaannada" /></div>
    <div class="table-wrap"><table><thead><tr>${keys.map((key) => `<th>${escapeHtml(key.replaceAll("_", " "))}</th>`).join("")}</tr></thead><tbody id="tableBody">${tableRowsHtml(rows, keys)}</tbody></table></div>`;
  $("#tableSearch").addEventListener("input", (event) => {
    const term = event.target.value.toLowerCase().trim();
    const filtered = rows.filter((row) => keys.some((key) => displayCell(row[key]).toLowerCase().includes(term)));
    $("#tableBody").innerHTML = tableRowsHtml(filtered, keys);
  });
}

function tableRowsHtml(rows, keys) {
  return rows.map((row) => `<tr>${keys.map((key) => `<td>${escapeHtml(displayCell(row[key]))}</td>`).join("")}</tr>`).join("");
}
async function handleForgotPassword() {
  alert("Badhanka Forgot Password wuu shaqaynayaa!");
  const email = $("#loginEmail").value.trim();
  const message = $("#loginMessage");

  if (!email) {
    setMessage(message, "Marka hore geli email-kaaga.");
    $("#loginEmail").focus();
    return;
  }

  const button = $("#forgotPasswordButton");
  setBusy(button, true, "Email-ka waa la dirayaa...");

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: "https://abdiweli-ctrl26.github.io/intifaac-school-management/",
    });

    if (error) throw error;

    setMessage(
      message,
      "Haddii email-ku sax yahay, fariinta password-ka waxay kuugu imaan doontaa email-kaaga.",
      true
    );
  } catch (error) {
    setMessage(message, error.message || "Email-ka lama diri karin.");
  } finally {
    setBusy(button, false);
  }
}
async function handleLogin(event) {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button[type=submit]");
  const message = $("#loginMessage");
  setMessage(message, "");
  setBusy(button, true, "Waa la gelayaa...");
  try {
    const email = $("#loginEmail").value.trim();
    const password = $("#loginPassword").value;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    console.log("LOGIN AUTH SUCCESS:", data.user.id);
    await openApplication(data.user);
  } catch (error) {
    setMessage(message, error.message || "Login-ku ma suurtagelin.");
  } finally {
    setBusy(button, false);
  }
}

async function handleSchoolChange() {
  const selected = schools.find((school) => school.id === $("#schoolSelect").value);
  if (!selected) return;
  currentSchool = selected;
  if (currentRole !== "super_admin") {
    currentRole = membershipRows.find((row) => row.school_id === selected.id)?.role || "user";
  }
  updateSchoolHeader();
  renderNav();
  await renderDashboard();
}

async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) showToast(error.message, true);
  sessionUser = null; profile = null; membershipRows = []; schools = []; currentSchool = null; currentRole = null;
  appScreen.classList.add("hidden");
  loginScreen.classList.remove("hidden");
  $("#loginPassword").value = "";
  setMessage($("#loginMessage"), "");
}

$("#loginForm").addEventListener("submit", handleLogin);
$("#forgotPasswordButton").addEventListener("click", handleForgotPassword);
$("#logoutButton").addEventListener("click", logout);
$("#schoolSelect").addEventListener("change", handleSchoolChange);
$("#menuToggle").addEventListener("click", () => $("#sidebar").classList.toggle("open"));

try {
  await bootSupabase();
} catch (error) {
  setMessage($("#loginMessage"), error.message || "Supabase lama xiriirin.");
  console.error("Application startup error:", error);
}
