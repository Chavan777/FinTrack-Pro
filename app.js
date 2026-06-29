/* ============================================================
     CONSTANTS & STATE
  ============================================================ */
const USERS_KEY = "fintrack_users";
const TXNS_KEY = "fintrack_transactions";
const SESSION_KEY = "fintrack_session";
const THEME_KEY = "fintrack_theme";
const CURRENCY_KEY = "fintrack_currency";
const SETTINGS_KEY = "fintrack_settings";

let currentUser = null; // logged-in user object
let transactions = []; // all transactions for current user
let filteredTxns = []; // after search/filter
let currentPage = 1;
const PAGE_SIZE = 8;
let editingId = null; // ID of txn being edited (null = new)
let selectedType = "income"; // modal type toggle
let currency = "$"; // display currency symbol

let barChartInstance = null;
let pieChartInstance = null;

/* ============================================================
     LOCAL STORAGE HELPERS
  ============================================================ */
function ls(key, val) {
  if (val === undefined) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }
  localStorage.setItem(key, JSON.stringify(val));
}

/* ============================================================
     USER HELPERS
  ============================================================ */
function loadUsers() {
  return ls(USERS_KEY) || [];
}
function saveUsers(users) {
  ls(USERS_KEY, users);
}
function findUser(email) {
  return loadUsers().find((u) => u.email.toLowerCase() === email.toLowerCase());
}
function saveSession(user, remember) {
  if (remember) {
    ls(SESSION_KEY, { email: user.email });
  } else {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email: user.email }));
  }
}
function loadSession() {
  return (
    ls(SESSION_KEY) || JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null")
  );
}
function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

/* ============================================================
     TRANSACTIONS HELPERS
  ============================================================ */
function loadTransactions() {
  const all = ls(TXNS_KEY) || {};
  return all[currentUser.email] || [];
}
function saveTransactions() {
  const all = ls(TXNS_KEY) || {};
  all[currentUser.email] = transactions;
  ls(TXNS_KEY, all);
}

/* ============================================================
     AUTH — REGISTER
  ============================================================ */
function register() {
  const name = document.getElementById("reg-name").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const pw = document.getElementById("reg-password").value;
  const confirm = document.getElementById("reg-confirm").value;

  let valid = true;
  const clearErr = (id) => {
    document.getElementById(id).classList.remove("show");
  };
  const showErr = (id) => {
    document.getElementById(id).classList.add("show");
    valid = false;
  };

  clearErr("reg-name-err");
  clearErr("reg-email-err");
  clearErr("reg-pw-err");
  clearErr("reg-cf-err");

  if (!name) showErr("reg-name-err");
  if (!email || !isValidEmail(email)) showErr("reg-email-err");
  if (!pw || pw.length < 6) showErr("reg-pw-err");
  if (pw !== confirm) showErr("reg-cf-err");
  if (!valid) return;

  if (findUser(email)) {
    showToast("An account with this email already exists.", "error");
    return;
  }

  const btn = document.getElementById("btn-register");
  setLoading(btn, true);
  setTimeout(() => {
    const users = loadUsers();
    const user = {
      name,
      email,
      password: pw,
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    saveUsers(users);
    currentUser = user;
    saveSession(user, true);
    setLoading(btn, false);
    showToast(`Welcome, ${name}! 🎉`, "success");
    initApp();
  }, 800);
}

/* ============================================================
     AUTH — LOGIN
  ============================================================ */
function login() {
  const email = document.getElementById("login-email").value.trim();
  const pw = document.getElementById("login-password").value;
  const remember = document.getElementById("remember-me").checked;

  let valid = true;
  const clearErr = (id) => document.getElementById(id).classList.remove("show");
  const showErr = (id) => {
    document.getElementById(id).classList.add("show");
    valid = false;
  };

  clearErr("login-email-err");
  clearErr("login-pw-err");

  if (!email || !isValidEmail(email)) showErr("login-email-err");
  if (!pw) showErr("login-pw-err");
  if (!valid) return;

  const btn = document.getElementById("btn-login");
  setLoading(btn, true);
  setTimeout(() => {
    const user = findUser(email);
    if (!user || user.password !== pw) {
      setLoading(btn, false);
      showToast("Invalid email or password.", "error");
      document.getElementById("login-email").classList.add("error");
      document.getElementById("login-password").classList.add("error");
      return;
    }
    currentUser = user;
    saveSession(user, remember);
    setLoading(btn, false);
    showToast(`Welcome back, ${user.name}! 👋`, "success");
    initApp();
  }, 800);
}

/* ============================================================
     AUTH — LOGOUT
  ============================================================ */
function logout() {
  clearSession();
  currentUser = null;
  transactions = [];
  filteredTxns = [];
  destroyCharts();
  document.getElementById("app-wrapper").classList.add("hidden");
  document.getElementById("auth-wrapper").classList.remove("hidden");
  switchAuthTab("login");
  showToast("You have been logged out.", "info");
}

/* ============================================================
     AUTH — FORGOT PASSWORD
  ============================================================ */
function showForgot() {
  document.getElementById("forgot-modal").classList.add("show");
}
function closeForgot() {
  document.getElementById("forgot-modal").classList.remove("show");
  document.getElementById("forgot-msg").style.display = "none";
}
function processForgot() {
  const email = document.getElementById("forgot-email").value.trim();
  const msg = document.getElementById("forgot-msg");
  if (!email || !isValidEmail(email)) {
    msg.style.display = "block";
    msg.style.color = "#FCA5A5";
    msg.textContent = "Please enter a valid email address.";
    return;
  }
  const user = findUser(email);
  if (user) {
    msg.style.display = "block";
    msg.style.color = "#4ADE80";
    msg.textContent = `✅ Account found for ${user.name}. (Demo: reset not implemented)`;
  } else {
    msg.style.display = "block";
    msg.style.color = "#FCA5A5";
    msg.textContent = "No account found with this email.";
  }
}

/* ============================================================
     AUTH TAB SWITCH
  ============================================================ */
function switchAuthTab(tab) {
  document
    .getElementById("tab-login")
    .classList.toggle("active", tab === "login");
  document
    .getElementById("tab-register")
    .classList.toggle("active", tab === "register");
  document
    .getElementById("form-login")
    .classList.toggle("active", tab === "login");
  document
    .getElementById("form-register")
    .classList.toggle("active", tab === "register");
}

/* ============================================================
     TOGGLE PASSWORD VISIBILITY
  ============================================================ */
function togglePassword(inputId, iconId) {
  const input = document.getElementById(inputId);
  const icon = document.getElementById(iconId);
  if (input.type === "password") {
    input.type = "text";
    icon.classList.replace("fa-eye", "fa-eye-slash");
  } else {
    input.type = "password";
    icon.classList.replace("fa-eye-slash", "fa-eye");
  }
}

/* ============================================================
     PASSWORD STRENGTH
  ============================================================ */
function checkPasswordStrength(pw) {
  const fill = document.getElementById("pw-fill");
  const label = document.getElementById("pw-label");
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  const levels = [
    { label: "Very Weak", color: "#EF4444", w: "20%" },
    { label: "Weak", color: "#F97316", w: "40%" },
    { label: "Fair", color: "#F59E0B", w: "60%" },
    { label: "Strong", color: "#22C55E", w: "80%" },
    { label: "Very Strong", color: "#16A34A", w: "100%" },
  ];
  const idx = Math.min(score, 4);
  fill.style.width = levels[idx].w;
  fill.style.background = levels[idx].color;
  label.textContent = pw ? levels[idx].label : "Enter a password";
}

/* ============================================================
     INIT APP (after login/register)
  ============================================================ */
function initApp() {
  loadSettings();
  transactions = loadTransactions();
  filteredTxns = [...transactions];

  // UI updates
  document.getElementById("auth-wrapper").classList.add("hidden");
  document.getElementById("app-wrapper").classList.remove("hidden");
  document.getElementById("topbar-username").textContent = currentUser.name;
  document.getElementById("sidebar-username").textContent = currentUser.name;
  document.getElementById("sidebar-avatar").textContent = currentUser.name
    .charAt(0)
    .toUpperCase();

  // Settings page pre-fill
  document.getElementById("settings-name").value = currentUser.name;
  document.getElementById("settings-email").value = currentUser.email;

  // Currency from storage
  currency = ls(CURRENCY_KEY) || "$";
  const currSel = document.getElementById("settings-currency");
  if (currSel) currSel.value = currency;

  updateDate();
  masterRefresh();
  navigate("dashboard");
}

/* ============================================================
     NAVIGATION
  ============================================================ */
function navigate(page) {
  // Update section visibility
  document
    .querySelectorAll(".page-section")
    .forEach((s) => s.classList.remove("active"));
  document.getElementById(`section-${page}`).classList.add("active");

  // Update sidebar active
  document
    .querySelectorAll(".nav-item")
    .forEach((n) => n.classList.remove("active"));
  const nav = document.getElementById(`nav-${page}`);
  if (nav) nav.classList.add("active");

  if (page === "dashboard") masterRefresh();
  if (page === "transactions") renderTable();
  if (page === "settings") syncSettingsUI();

  closeSidebar(); // close on mobile
}

/* ============================================================
     SIDEBAR TOGGLE
  ============================================================ */
function toggleSidebar() {
  const sb = document.getElementById("sidebar");
  const ov = document.getElementById("sidebar-overlay");
  const mc = document.getElementById("main-content");
  if (window.innerWidth > 768) {
    sb.classList.toggle("collapsed");
    mc.classList.toggle("expanded");
  } else {
    sb.classList.toggle("open");
    ov.classList.toggle("show");
  }
}
function closeSidebar() {
  if (window.innerWidth <= 768) {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebar-overlay").classList.remove("show");
  }
}

/* ============================================================
     DATE
  ============================================================ */
function updateDate() {
  const d = new Date();
  const opts = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  };
  document.getElementById("topbar-date").textContent = d.toLocaleDateString(
    "en-US",
    opts,
  );
  document.getElementById("dash-subtitle").textContent =
    `${d.toLocaleDateString("en-US", { month: "long", year: "numeric" })} — your financial overview.`;
}

/* ============================================================
     MASTER REFRESH — updates all UI
  ============================================================ */
function masterRefresh() {
  renderCards();
  renderCharts();
  renderStats();
  updateTxnBadge();
  renderTable();
}

/* ============================================================
     RENDER SUMMARY CARDS
  ============================================================ */
function renderCards() {
  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((a, t) => a + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((a, t) => a + t.amount, 0);
  const balance = totalIncome - totalExpense;
  const savings =
    totalIncome > 0
      ? (((totalIncome - totalExpense) / totalIncome) * 100).toFixed(1)
      : 0;

  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();
  const monthlyIncome = transactions
    .filter((t) => {
      const d = new Date(t.date);
      return (
        t.type === "income" &&
        d.getMonth() === month &&
        d.getFullYear() === year
      );
    })
    .reduce((a, t) => a + t.amount, 0);
  const monthlyExpense = transactions
    .filter((t) => {
      const d = new Date(t.date);
      return (
        t.type === "expense" &&
        d.getMonth() === month &&
        d.getFullYear() === year
      );
    })
    .reduce((a, t) => a + t.amount, 0);

  animateValue("card-balance", balance, true);
  animateValue("card-income", totalIncome, true);
  animateValue("card-expense", totalExpense, true);

  const savingsEl = document.getElementById("card-savings");
  savingsEl.textContent = fmt(balance);

  const balChange = document.getElementById("card-balance-change");
  balChange.innerHTML =
    balance >= 0
      ? `<i class="fas fa-arrow-up"></i> Net positive`
      : `<i class="fas fa-arrow-down"></i> Net negative`;
  balChange.className = "card-change " + (balance >= 0 ? "up" : "down");

  const savChange = document.getElementById("card-savings-change");
  savChange.innerHTML = `<i class="fas fa-percent"></i> ${savings}% savings rate`;
  savChange.className =
    "card-change " + (parseFloat(savings) >= 20 ? "up" : "down");

  document.getElementById("monthly-income").textContent = fmt(monthlyIncome);
  document.getElementById("monthly-expense").textContent = fmt(monthlyExpense);
}

/* Animated counter */
function animateValue(id, endVal, isMoney) {
  const el = document.getElementById(id);
  const startVal = 0;
  const duration = 700;
  const start = performance.now();
  const isNeg = endVal < 0;
  const absEnd = Math.abs(endVal);

  function update(ts) {
    const elapsed = ts - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = absEnd * eased;
    el.textContent =
      (isNeg ? "-" : "") + (isMoney ? fmt(current) : Math.round(current));
    if (progress < 1) requestAnimationFrame(update);
    else
      el.textContent =
        (isNeg ? "-" : "") + (isMoney ? fmt(absEnd) : Math.round(absEnd));
  }
  requestAnimationFrame(update);
}

/* ============================================================
     FORMAT CURRENCY
  ============================================================ */
function fmt(val) {
  return (
    currency +
    Number(val).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

/* ============================================================
     RENDER CHARTS
  ============================================================ */
function destroyCharts() {
  if (barChartInstance) {
    barChartInstance.destroy();
    barChartInstance = null;
  }
  if (pieChartInstance) {
    pieChartInstance.destroy();
    pieChartInstance = null;
  }
}

function renderCharts() {
  destroyCharts();
  renderBarChart();
  renderPieChart();
}

function renderBarChart() {
  const ctx = document.getElementById("barChart");
  if (!ctx) return;

  // Last 6 months labels
  const labels = [];
  const incomes = [];
  const expenses = [];
  const now = new Date();

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const m = d.getMonth();
    const y = d.getFullYear();
    labels.push(
      d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
    );
    incomes.push(
      transactions
        .filter((t) => {
          const dt = new Date(t.date);
          return (
            t.type === "income" && dt.getMonth() === m && dt.getFullYear() === y
          );
        })
        .reduce((a, t) => a + t.amount, 0),
    );
    expenses.push(
      transactions
        .filter((t) => {
          const dt = new Date(t.date);
          return (
            t.type === "expense" &&
            dt.getMonth() === m &&
            dt.getFullYear() === y
          );
        })
        .reduce((a, t) => a + t.amount, 0),
    );
  }

  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const gridColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
  const textColor = isDark ? "#94A3B8" : "#64748B";

  barChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Income",
          data: incomes,
          backgroundColor: "rgba(34,197,94,0.8)",
          borderRadius: 6,
        },
        {
          label: "Expense",
          data: expenses,
          backgroundColor: "rgba(239,68,68,0.8)",
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textColor, font: { size: 12 } } } },
      scales: {
        x: { grid: { color: gridColor }, ticks: { color: textColor } },
        y: {
          grid: { color: gridColor },
          ticks: { color: textColor, callback: (v) => currency + v },
        },
      },
      animation: { duration: 800, easing: "easeOutQuart" },
    },
  });
}

function renderPieChart() {
  const ctx = document.getElementById("pieChart");
  if (!ctx) return;

  const catMap = {};
  transactions
    .filter((t) => t.type === "expense")
    .forEach((t) => {
      catMap[t.category] = (catMap[t.category] || 0) + t.amount;
    });

  const labels = Object.keys(catMap);
  const data = Object.values(catMap);

  const palette = [
    "#4F46E5",
    "#22C55E",
    "#EF4444",
    "#F59E0B",
    "#3B82F6",
    "#8B5CF6",
    "#EC4899",
    "#14B8A6",
    "#F97316",
    "#64748B",
  ];

  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const textColor = isDark ? "#94A3B8" : "#64748B";

  pieChartInstance = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: labels.length ? labels : ["No Expenses"],
      datasets: [
        {
          data: data.length ? data : [1],
          backgroundColor: labels.length
            ? palette.slice(0, labels.length)
            : ["#E2E8F0"],
          borderWidth: 2,
          borderColor: isDark ? "#1E1B2E" : "#FFFFFF",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
          labels: { color: textColor, font: { size: 11 }, padding: 10 },
        },
      },
      animation: { duration: 800, easing: "easeOutQuart" },
    },
  });
}

/* ============================================================
     STATS ROW
  ============================================================ */
function renderStats() {
  document.getElementById("stat-txn-count").textContent = transactions.length;

  const incomeAmts = transactions
    .filter((t) => t.type === "income")
    .map((t) => t.amount);
  const expenseAmts = transactions
    .filter((t) => t.type === "expense")
    .map((t) => t.amount);

  document.getElementById("stat-max-income").textContent = incomeAmts.length
    ? fmt(Math.max(...incomeAmts))
    : fmt(0);
  document.getElementById("stat-max-expense").textContent = expenseAmts.length
    ? fmt(Math.max(...expenseAmts))
    : fmt(0);
}

/* ============================================================
     TRANSACTION BADGE (sidebar)
  ============================================================ */
function updateTxnBadge() {
  document.getElementById("txn-badge").textContent = transactions.length;
}

/* ============================================================
     SEARCH / FILTER / SORT TRANSACTIONS
  ============================================================ */
function applyFilters() {
  const query = (
    document.getElementById("search-input")?.value || ""
  ).toLowerCase();
  const typeVal = document.getElementById("filter-type")?.value || "all";
  const catVal = document.getElementById("filter-category")?.value || "all";
  const sortVal = document.getElementById("sort-select")?.value || "date-desc";

  filteredTxns = transactions.filter((t) => {
    const matchQuery =
      !query ||
      t.description.toLowerCase().includes(query) ||
      t.category.toLowerCase().includes(query) ||
      t.amount.toString().includes(query);
    const matchType = typeVal === "all" || t.type === typeVal;
    const matchCat = catVal === "all" || t.category === catVal;
    return matchQuery && matchType && matchCat;
  });

  // Sort
  filteredTxns.sort((a, b) => {
    if (sortVal === "date-desc") return new Date(b.date) - new Date(a.date);
    if (sortVal === "date-asc") return new Date(a.date) - new Date(b.date);
    if (sortVal === "amount-desc") return b.amount - a.amount;
    if (sortVal === "amount-asc") return a.amount - b.amount;
    return 0;
  });

  currentPage = 1;
  renderTable();
}

function searchTransactions() {
  applyFilters();
}
function filterTransactions() {
  applyFilters();
}
function sortTransactions() {
  applyFilters();
}

let sortField = "date",
  sortDir = -1;
function sortBy(field) {
  if (sortField === field) sortDir *= -1;
  else {
    sortField = field;
    sortDir = -1;
  }
  filteredTxns.sort((a, b) => {
    if (field === "date")
      return sortDir * (new Date(b.date) - new Date(a.date));
    if (field === "amount") return sortDir * (b.amount - a.amount);
    if (field === "description")
      return sortDir * a.description.localeCompare(b.description);
    return 0;
  });
  currentPage = 1;
  renderTable();
}

/* Populate category filter dropdown */
function updateCategoryFilter() {
  const sel = document.getElementById("filter-category");
  if (!sel) return;
  const cats = [...new Set(transactions.map((t) => t.category))].sort();
  sel.innerHTML = '<option value="all">All Categories</option>';
  cats.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    sel.appendChild(opt);
  });
}

/* ============================================================
     RENDER TABLE
  ============================================================ */
function renderTable() {
  updateCategoryFilter();
  applyFilters();

  const tbody = document.getElementById("txn-tbody");
  const empty = document.getElementById("txn-empty");
  const pagDiv = document.getElementById("pagination");

  const totalItems = filteredTxns.length;
  const totalPages = Math.ceil(totalItems / PAGE_SIZE) || 1;
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PAGE_SIZE;
  const slice = filteredTxns.slice(start, start + PAGE_SIZE);

  tbody.innerHTML = "";

  if (slice.length === 0) {
    empty.classList.remove("hidden");
    pagDiv.classList.add("hidden");
  } else {
    empty.classList.add("hidden");
    pagDiv.classList.remove("hidden");

    slice.forEach((t) => {
      const tr = document.createElement("tr");
      const sign = t.type === "income" ? "+" : "-";
      const amtClass = t.type === "income" ? "amount-income" : "amount-expense";
      const badgeClass = t.type === "income" ? "badge-income" : "badge-expense";
      const badgeIcon = t.type === "income" ? "fa-arrow-up" : "fa-arrow-down";
      tr.innerHTML = `
          <td>${formatDate(t.date)}</td>
          <td><strong>${escHtml(t.description)}</strong></td>
          <td><span class="cat-chip"><i class="fas fa-tag"></i> ${escHtml(t.category)}</span></td>
          <td><span class="badge ${badgeClass}"><i class="fas ${badgeIcon}"></i> ${capitalize(t.type)}</span></td>
          <td><span class="${amtClass}">${sign}${fmt(t.amount)}</span></td>
          <td>
            <div class="action-btns">
              <button class="btn-icon edit" onclick="editTransaction('${t.id}')" title="Edit"><i class="fas fa-pen"></i></button>
              <button class="btn-icon delete" onclick="deleteTransaction('${t.id}')" title="Delete"><i class="fas fa-trash"></i></button>
            </div>
          </td>
        `;
      tbody.appendChild(tr);
    });

    renderPagination(totalItems, totalPages);
  }
}

/* ============================================================
     PAGINATION RENDER
  ============================================================ */
function renderPagination(total, totalPages) {
  const start = (currentPage - 1) * PAGE_SIZE + 1;
  const end = Math.min(start + PAGE_SIZE - 1, total);

  document.getElementById("page-info").textContent =
    `Showing ${start}–${end} of ${total} transactions`;

  const btnContainer = document.getElementById("page-btns");
  btnContainer.innerHTML = "";

  // Prev
  const prev = document.createElement("button");
  prev.className = "page-btn";
  prev.innerHTML = '<i class="fas fa-chevron-left"></i>';
  prev.disabled = currentPage === 1;
  prev.onclick = () => {
    if (currentPage > 1) {
      currentPage--;
      renderTable();
    }
  };
  btnContainer.appendChild(prev);

  // Page numbers
  for (let p = 1; p <= totalPages; p++) {
    if (
      totalPages > 7 &&
      p > 2 &&
      p < totalPages - 1 &&
      Math.abs(p - currentPage) > 1
    ) {
      if (p === 3 || p === totalPages - 2) {
        const dots = document.createElement("button");
        dots.className = "page-btn";
        dots.textContent = "…";
        dots.disabled = true;
        btnContainer.appendChild(dots);
      }
      continue;
    }
    const btn = document.createElement("button");
    btn.className = "page-btn" + (p === currentPage ? " active" : "");
    btn.textContent = p;
    btn.onclick = () => {
      currentPage = p;
      renderTable();
    };
    btnContainer.appendChild(btn);
  }

  // Next
  const next = document.createElement("button");
  next.className = "page-btn";
  next.innerHTML = '<i class="fas fa-chevron-right"></i>';
  next.disabled = currentPage === totalPages;
  next.onclick = () => {
    if (currentPage < totalPages) {
      currentPage++;
      renderTable();
    }
  };
  btnContainer.appendChild(next);
}

/* ============================================================
     TRANSACTION MODAL
  ============================================================ */
function openModal(id = null) {
  editingId = id;
  const modal = document.getElementById("txn-modal");
  const title = document.getElementById("modal-title-text");

  // Reset form
  document.getElementById("modal-desc").value = "";
  document.getElementById("modal-amount").value = "";
  document.getElementById("modal-date").value = new Date()
    .toISOString()
    .split("T")[0];
  document.getElementById("modal-category").value = "Food";
  selectType("income");
  clearModalErrors();

  if (id) {
    const t = transactions.find((x) => x.id === id);
    if (!t) return;
    title.textContent = "Edit Transaction";
    document.getElementById("modal-desc").value = t.description;
    document.getElementById("modal-amount").value = t.amount;
    document.getElementById("modal-date").value = t.date;
    document.getElementById("modal-category").value = t.category;
    selectType(t.type);
  } else {
    title.textContent = "Add Transaction";
  }

  modal.classList.remove("hidden");
}

function closeModal() {
  document.getElementById("txn-modal").classList.add("hidden");
  editingId = null;
}

function selectType(type) {
  selectedType = type;
  document
    .getElementById("type-income")
    .classList.toggle("selected", type === "income");
  document
    .getElementById("type-expense")
    .classList.toggle("selected", type === "expense");
}

function clearModalErrors() {
  ["modal-desc-err", "modal-amount-err", "modal-date-err"].forEach((id) => {
    document.getElementById(id).classList.remove("show");
  });
  ["modal-desc", "modal-amount", "modal-date"].forEach((id) => {
    document.getElementById(id).classList.remove("error");
  });
}

/* ============================================================
     ADD / EDIT TRANSACTION SAVE
  ============================================================ */
function saveTransaction() {
  const desc = document.getElementById("modal-desc").value.trim();
  const amount = parseFloat(document.getElementById("modal-amount").value);
  const date = document.getElementById("modal-date").value;
  const cat = document.getElementById("modal-category").value;

  clearModalErrors();
  let valid = true;

  if (!desc) {
    document.getElementById("modal-desc-err").classList.add("show");
    document.getElementById("modal-desc").classList.add("error");
    valid = false;
  }
  if (isNaN(amount) || amount <= 0) {
    document.getElementById("modal-amount-err").classList.add("show");
    document.getElementById("modal-amount").classList.add("error");
    valid = false;
  }
  if (!date) {
    document.getElementById("modal-date-err").classList.add("show");
    document.getElementById("modal-date").classList.add("error");
    valid = false;
  }
  if (!valid) return;

  if (editingId) {
    // Edit existing
    const idx = transactions.findIndex((t) => t.id === editingId);
    if (idx !== -1) {
      transactions[idx] = {
        ...transactions[idx],
        description: desc,
        amount,
        date,
        category: cat,
        type: selectedType,
      };
    }
    showToast("Transaction updated.", "success");
  } else {
    // New
    const txn = {
      id: genId(),
      type: selectedType,
      description: desc,
      amount,
      date,
      category: cat,
      createdAt: new Date().toISOString(),
    };
    transactions.unshift(txn);
    showToast("Transaction added.", "success");
  }

  saveTransactions();
  closeModal();
  masterRefresh();
}

/* ============================================================
     EDIT TRANSACTION (open modal with data)
  ============================================================ */
function editTransaction(id) {
  openModal(id);
}

/* ============================================================
     DELETE TRANSACTION
  ============================================================ */
function deleteTransaction(id) {
  if (!confirm("Delete this transaction?")) return;
  transactions = transactions.filter((t) => t.id !== id);
  saveTransactions();
  showToast("Transaction deleted.", "info");
  masterRefresh();
}

/* ============================================================
     THEME
  ============================================================ */
function toggleTheme() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  setTheme(isDark ? "light" : "dark");
}
function toggleThemeFromSettings() {
  const isDark = document.getElementById("settings-darkmode").checked;
  setTheme(isDark ? "dark" : "light");
}
function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  ls(THEME_KEY, theme);
  const icon = document.getElementById("theme-icon");
  if (icon) icon.className = theme === "dark" ? "fas fa-sun" : "fas fa-moon";
  const toggle = document.getElementById("settings-darkmode");
  if (toggle) toggle.checked = theme === "dark";
  // Redraw charts for correct colors
  if (barChartInstance || pieChartInstance) renderCharts();
}

/* ============================================================
     SETTINGS
  ============================================================ */
function loadSettings() {
  const theme = ls(THEME_KEY) || "light";
  setTheme(theme);
  currency = ls(CURRENCY_KEY) || "$";
}

function syncSettingsUI() {
  const theme = ls(THEME_KEY) || "light";
  const toggle = document.getElementById("settings-darkmode");
  if (toggle) toggle.checked = theme === "dark";
  const currSel = document.getElementById("settings-currency");
  if (currSel) currSel.value = ls(CURRENCY_KEY) || "$";
  document.getElementById("settings-name").value = currentUser.name;
  document.getElementById("settings-email").value = currentUser.email;
}

function saveSettings() {
  const name = document.getElementById("settings-name").value.trim();
  if (!name) {
    showToast("Name cannot be empty.", "error");
    return;
  }

  // Update in users array
  const users = loadUsers();
  const idx = users.findIndex((u) => u.email === currentUser.email);
  if (idx !== -1) {
    users[idx].name = name;
    saveUsers(users);
    currentUser.name = name;
  }

  // Update UI
  document.getElementById("topbar-username").textContent = name;
  document.getElementById("sidebar-username").textContent = name;
  document.getElementById("sidebar-avatar").textContent = name
    .charAt(0)
    .toUpperCase();

  showToast("Profile saved successfully.", "success");
}

function saveCurrency() {
  currency = document.getElementById("settings-currency").value;
  ls(CURRENCY_KEY, currency);
  masterRefresh();
  showToast("Currency updated.", "info");
}

/* ============================================================
     EXPORT / IMPORT
  ============================================================ */
function exportCSV() {
  if (!transactions.length) {
    showToast("No transactions to export.", "warning");
    return;
  }
  const header = ["Date", "Type", "Category", "Description", "Amount"];
  const rows = transactions.map((t) => [
    t.date,
    t.type,
    t.category,
    `"${t.description}"`,
    t.amount,
  ]);
  const csv = [header, ...rows].map((r) => r.join(",")).join("\n");
  download("fintrack-transactions.csv", csv, "text/csv");
  showToast("CSV exported.", "success");
}

function exportJSON() {
  if (!transactions.length) {
    showToast("No transactions to export.", "warning");
    return;
  }
  download(
    "fintrack-transactions.json",
    JSON.stringify(transactions, null, 2),
    "application/json",
  );
  showToast("JSON exported.", "success");
}

function importJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!Array.isArray(data)) throw new Error("Invalid format");
      // Merge (avoid duplicate IDs)
      const existingIds = new Set(transactions.map((t) => t.id));
      const newOnes = data.filter((t) => !existingIds.has(t.id));
      transactions = [...newOnes, ...transactions];
      saveTransactions();
      masterRefresh();
      showToast(`Imported ${newOnes.length} transaction(s).`, "success");
    } catch {
      showToast("Invalid JSON file.", "error");
    }
  };
  reader.readAsText(file);
  event.target.value = ""; // reset input
}

function resetData() {
  if (!confirm("This will delete ALL your transactions. Are you sure?")) return;
  transactions = [];
  saveTransactions();
  masterRefresh();
  showToast("All data has been reset.", "info");
}

function download(filename, content, mimeType) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: mimeType }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ============================================================
     TOAST NOTIFICATIONS
  ============================================================ */
function showToast(msg, type = "info") {
  const icons = {
    success: "fa-circle-check",
    error: "fa-circle-xmark",
    info: "fa-circle-info",
    warning: "fa-triangle-exclamation",
  };
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fas ${icons[type]} toast-icon"></i> ${escHtml(msg)}`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("removing");
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

/* ============================================================
     LOADING STATE FOR BUTTONS
  ============================================================ */
function setLoading(btn, state) {
  btn.classList.toggle("loading", state);
  btn.disabled = state;
}

/* ============================================================
     UTILITY FUNCTIONS
  ============================================================ */
function isValidEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}
function genId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function escHtml(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}
function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/* ============================================================
     BOOTSTRAP — Check session on load
  ============================================================ */
window.addEventListener("load", () => {
  // Hide loader after a brief moment
  setTimeout(() => {
    const loader = document.getElementById("page-loader");
    loader.style.opacity = "0";
    setTimeout(() => (loader.style.display = "none"), 400);

    const session = loadSession();
    if (session) {
      const user = findUser(session.email);
      if (user) {
        currentUser = user;
        initApp();
        return;
      }
    }
    // Show auth
    document.getElementById("auth-wrapper").classList.remove("hidden");
  }, 1000);
});

/* Close modal on overlay click */
document.getElementById("txn-modal").addEventListener("click", function (e) {
  if (e.target === this) closeModal();
});

/* Close forgot modal on overlay click */
document.getElementById("forgot-modal").addEventListener("click", function (e) {
  if (e.target === this) closeForgot();
});

/* Keyboard shortcut: Escape closes modal */
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeModal();
    closeForgot();
  }
});

/* Login on Enter key */
["login-email", "login-password"].forEach((id) => {
  document.getElementById(id).addEventListener("keydown", (e) => {
    if (e.key === "Enter") login();
  });
});
["reg-name", "reg-email", "reg-password", "reg-confirm"].forEach((id) => {
  document.getElementById(id).addEventListener("keydown", (e) => {
    if (e.key === "Enter") register();
  });
});
