let activeTab = "overview";
let showAddForm = false;

// ---- Load the correct provider's data for this session --------------------
// Demo account always uses the polished hardcoded data from dashboard-data.js.
// Anyone who signed up gets their own (initially empty) profile, loaded from
// localStorage and re-saved after every change so it persists across visits.
(function loadActiveProfile() {
  if (typeof isDemoAccount === "function" && isDemoAccount()) return; // keep demo data as-is

  const email = sessionStorage.getItem("bookr_provider_email");
  if (!email || typeof getStoredProfile !== "function") return;

  const profile = getStoredProfile(email);
  if (!profile) return;

  DASH_PROVIDER = profile.provider;
  DASH_SERVICES = profile.services;
  DASH_AVAILABILITY = profile.availability;
  DASH_BOOKINGS = profile.bookings;
  DASH_SUBSCRIPTION = profile.subscription;

  if (DASH_SUBSCRIPTION.active && !DASH_SUBSCRIPTION.paidUntil) {
    const until = new Date();
    until.setDate(until.getDate() + 30);
    DASH_SUBSCRIPTION.paidUntil = until.toISOString();
    localStorage.setItem(profileKey(email), JSON.stringify({ ...profile, subscription: DASH_SUBSCRIPTION }));
  }
})();

// A subscription counts as active only until its paid-up date. Profiles paid
// before expiry dates existed have no paidUntil and stay active until they renew.
function isSubscriptionActive(sub) {
  if (!sub || !sub.active) return false;
  if (!sub.paidUntil) return true;
  return new Date(sub.paidUntil).getTime() > Date.now();
}

const SUBSCRIPTION_DAYS = 30;

// "2027-01-02T…" → "Sat 2 Jan 2027"
function formatLongDate(iso) {
  const d = new Date(iso);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function subscriptionButtonLabel() {
  const fee = `₦${DASH_SUBSCRIPTION.monthlyFee.toLocaleString()}`;
  if (isSubscriptionActive(DASH_SUBSCRIPTION)) return `Add another month — ${fee}`;
  if (DASH_SUBSCRIPTION.paidUntil) return `Renew — ${fee}`;
  return `Pay ${fee} now`;
}

function saveProfileIfNotDemo() {
  if (typeof isDemoAccount === "function" && isDemoAccount()) return;
  const email = sessionStorage.getItem("bookr_provider_email");
  if (!email || typeof profileKey !== "function") return;
  localStorage.setItem(
    profileKey(email),
    JSON.stringify({
      provider: DASH_PROVIDER,
      services: DASH_SERVICES,
      availability: DASH_AVAILABILITY,
      bookings: DASH_BOOKINGS,
      subscription: DASH_SUBSCRIPTION,
    })
  );
}

// ---- Live updates across tabs (same device only) ---------------------------
// The browser fires a "storage" event in every OTHER tab on this origin whenever
// localStorage changes in one tab. A client paying for a booking (or requesting
// a quote) in one tab writes straight into this provider's stored profile (see
// app.js), which fires this listener here — so if the provider's dashboard is
// open, it updates without them needing to refresh. This does NOT reach a
// different device; that needs a real backend, which is the honest limit here.
if (typeof isDemoAccount !== "function" || !isDemoAccount()) {
  window.addEventListener("storage", (e) => {
    const email = sessionStorage.getItem("bookr_provider_email");
    if (!email || typeof profileKey !== "function") return;
    if (e.key !== profileKey(email)) return; // a change to some other provider's data — ignore

    const previousBookingCount = DASH_BOOKINGS.length;
    const previousStatusById = new Map(DASH_BOOKINGS.map((b) => [b.id, b.status]));

    const profile = getStoredProfile(email);
    if (!profile) return;

    DASH_PROVIDER = profile.provider;
    DASH_SERVICES = profile.services;
    DASH_AVAILABILITY = profile.availability;
    DASH_BOOKINGS = profile.bookings;
    DASH_SUBSCRIPTION = profile.subscription;

    if (DASH_BOOKINGS.length > previousBookingCount) {
      const newest = DASH_BOOKINGS[0];
      showLiveToast(newest && newest.status === "Pending" ? "💬 New quote request received!" : "🎉 New booking received!");
    } else {
      const newlyCancelled = DASH_BOOKINGS.find(
        (b) => b.status === "Cancelled" && previousStatusById.get(b.id) && previousStatusById.get(b.id) !== "Cancelled"
      );
      if (newlyCancelled) {
        showLiveToast(`A client cancelled: ${newlyCancelled.service}, ${newlyCancelled.day}`);
      }
    }

    if (activeTab === "overview" || activeTab === "bookings") {
      renderTab();
    }
  });
}

function showLiveToast(message) {
  const existing = document.getElementById("liveToast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "liveToast";
  toast.className = "live-toast";
  toast.setAttribute("role", "status");
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.classList.add("show"), 10);
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

const content = document.getElementById("dashContent");
const nav = document.getElementById("dashNav");

nav.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-tab]");
  if (!btn) return;
  activeTab = btn.dataset.tab;
  showAddForm = false;
  document.querySelectorAll(".dash-nav-item").forEach((el) => {
    el.classList.remove("active");
    el.removeAttribute("aria-current");
  });
  btn.classList.add("active");
  btn.setAttribute("aria-current", "page");
  renderTab();
});

function renderTab() {
  if (activeTab === "overview") return renderOverview();
  if (activeTab === "services") return renderServices();
  if (activeTab === "availability") return renderAvailability();
  if (activeTab === "bookings") return renderBookings();
  if (activeTab === "billing") return renderBilling();
  if (activeTab === "settings") return renderSettings();
}

// ---- Overview ------------------------------------------------------------

function renderOverview() {
  const active = DASH_BOOKINGS.filter((b) => b.status !== "Cancelled");
  const upcoming = active.slice(0, 4);
  const revenue = active.reduce((sum, b) => sum + b.price, 0);

  content.innerHTML = `
    <h1 class="dash-title">Welcome back, ${esc(DASH_PROVIDER.name)}</h1>
    <p class="dash-sub">${
      DASH_SERVICES.length === 0
        ? "Let's get your profile set up — start by adding your services."
        : "Here's what's happening with your bookings."
    }</p>

    ${
      !(typeof isDemoAccount === "function" && isDemoAccount()) && !isSubscriptionActive(DASH_SUBSCRIPTION)
        ? `<p class="settings-demo-note">Clients can't see your profile until your subscription is active. <button class="inline-link-btn" id="goToBilling">Go to Billing</button></p>`
        : ""
    }

    <div class="stat-grid">
      <div class="stat-card">
        <p class="stat-value">${active.length}</p>
        <p class="stat-label">Upcoming bookings</p>
      </div>
      <div class="stat-card">
        <p class="stat-value">₦${revenue.toLocaleString()}</p>
        <p class="stat-label">Expected revenue</p>
      </div>
      <div class="stat-card">
        <p class="stat-value">${DASH_SERVICES.length}</p>
        <p class="stat-label">Active services</p>
      </div>
      <div class="stat-card">
        <p class="stat-value">${typeof isDemoAccount === "function" && isDemoAccount() ? "4.9" : "New"}</p>
        <p class="stat-label">Average rating</p>
      </div>
    </div>

    <h2 class="section-label">Upcoming</h2>
    <div class="upcoming-list">
      ${
        upcoming.length
          ? upcoming
              .map(
                (b) => `
        <div class="upcoming-row">
          <div>
            <p class="upcoming-client">${esc(b.client)} — ${esc(b.service)}</p>
            <p class="upcoming-meta">${esc(b.day)} at ${esc(b.time)}</p>
          </div>
          <span class="status-chip ${b.status === "Confirmed" ? "status-confirmed" : "status-pending"}">${b.status}</span>
        </div>
      `
              )
              .join("")
          : `<p class="empty-state" style="padding:24px 0;">No upcoming bookings right now.</p>`
      }
    </div>
  `;

  const goBtn = document.getElementById("goToBilling");
  if (goBtn) goBtn.addEventListener("click", () => document.querySelector('[data-tab="billing"]').click());
}

// ---- Services --------------------------------------------------------------

function formatDuration(mins) {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} hr${h > 1 ? "s" : ""}` : `${h} hr${h > 1 ? "s" : ""} ${m} min`;
}

function renderServices() {
  content.innerHTML = `
    <h1 class="dash-title">Services</h1>
    <p class="dash-sub">What you offer, and what clients pay.</p>

    <div id="serviceRows">
      ${
        DASH_SERVICES.length
          ? DASH_SERVICES.map(serviceRowHTML).join("")
          : `<p class="empty-state" style="padding:24px 0;">You haven't added any services yet.</p>`
      }
    </div>

    ${
      showAddForm
        ? `
      <div class="inline-form" id="addForm">
        <div>
          <label>Service name</label>
          <input type="text" id="newServiceName" placeholder="e.g. Gel Manicure" />
        </div>
        <div>
          <label>Duration (min)</label>
          <input type="number" id="newServiceDuration" placeholder="60" />
        </div>
        <div>
          <label>Price (₦)</label>
          <input type="number" id="newServicePrice" placeholder="8000" />
        </div>
        <button class="save-btn" id="saveServiceBtn">Save</button>
        <label class="quote-toggle" style="grid-column: 1 / -1;">
          <input type="checkbox" id="newServiceQuoteOnly" />
          Request only — clients send a request with their preferred date, and you confirm the final price and time. Good for big or custom jobs.
        </label>
        <p class="settings-status" id="addServiceError" style="grid-column: 1 / -1; margin: 4px 0 0;"></p>
      </div>
    `
        : `<button class="add-btn" id="showAddFormBtn">+ Add a service</button>`
    }
  `;

  document.querySelectorAll("[data-remove-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      DASH_SERVICES = DASH_SERVICES.filter((s) => s.id !== btn.dataset.removeId);
      saveProfileIfNotDemo();
      renderServices();
    });
  });

  const showBtn = document.getElementById("showAddFormBtn");
  if (showBtn) {
    showBtn.addEventListener("click", () => {
      showAddForm = true;
      renderServices();
    });
  }

  const saveBtn = document.getElementById("saveServiceBtn");
  if (saveBtn) {
    saveBtn.addEventListener("click", () => {
      const name = document.getElementById("newServiceName").value.trim();
      const durationRaw = document.getElementById("newServiceDuration").value.trim();
      const priceRaw = document.getElementById("newServicePrice").value.trim();
      const errorEl = document.getElementById("addServiceError");

      if (!name) {
        errorEl.textContent = "Give the service a name.";
        errorEl.classList.add("settings-status-error");
        return;
      }
      if (!priceRaw || Number(priceRaw) <= 0) {
        errorEl.textContent = "Enter a price for this service.";
        errorEl.classList.add("settings-status-error");
        return;
      }

      const duration = Number(durationRaw) || 30;
      const price = Number(priceRaw);
      const service = { id: "s" + Date.now(), name, duration, price };
      if (document.getElementById("newServiceQuoteOnly").checked) service.quoteOnly = true;
      DASH_SERVICES.push(service);
      showAddForm = false;
      saveProfileIfNotDemo();
      renderServices();
    });
  }
}

function serviceRowHTML(s) {
  return `
    <div class="service-manage-row">
      <div class="service-manage-info">
        <p class="service-manage-name">${esc(s.name)} ${s.quoteOnly ? '<span class="quote-badge">Request only</span>' : ""}</p>
        <p class="service-manage-detail">${formatDuration(s.duration)} · ${s.quoteOnly ? "from " : ""}₦${s.price.toLocaleString()}</p>
      </div>
      <div class="service-actions">
        <button class="icon-btn danger" data-remove-id="${s.id}">Remove</button>
      </div>
    </div>
  `;
}

// ---- Availability ----------------------------------------------------------

function renderAvailability() {
  content.innerHTML = `
    <h1 class="dash-title">Availability</h1>
    <p class="dash-sub">Click a time slot to open or close it for bookings.</p>

    <div class="avail-grid" id="availGrid">
      ${WEEK_DAYS.map(
        (day) => `
        <div class="avail-day-row">
          <span class="avail-day-name">${day}</span>
          <div class="avail-slots">
            ${HOURS.map(
              (h) => `
              <button class="avail-toggle ${DASH_AVAILABILITY[day].includes(h) ? "on" : ""}" data-day="${day}" data-hour="${h}" aria-pressed="${DASH_AVAILABILITY[day].includes(h)}" aria-label="${day} ${formatHourLabel(h)}">${h}</button>
            `
            ).join("")}
          </div>
        </div>
      `
      ).join("")}
    </div>
  `;

  document.getElementById("availGrid").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-day]");
    if (!btn) return;
    const { day, hour } = btn.dataset;
    const list = DASH_AVAILABILITY[day];
    const idx = list.indexOf(hour);
    if (idx === -1) list.push(hour);
    else list.splice(idx, 1);
    list.sort((a, b) => HOURS.indexOf(a) - HOURS.indexOf(b)); // keep times in day order
    saveProfileIfNotDemo();
    renderAvailability();
  });
}

// ---- Bookings ----------------------------------------------------------------

let editingBookingId = null;

function renderBookings() {
  content.innerHTML = `
    <h1 class="dash-title">Bookings</h1>
    <p class="dash-sub">All appointments and quote requests. Click Edit to change the day, time or status, or to set a quote's final price.</p>

    <div class="booking-table-wrap">
    ${
      DASH_BOOKINGS.length
        ? `<table class="booking-table">
      <thead>
        <tr>
          <th>Client</th>
          <th>Service</th>
          <th>When</th>
          <th>Status</th>
          <th>Price</th>
          <th></th>
        </tr>
      </thead>
      <tbody id="bookingRows">
        ${DASH_BOOKINGS.map(bookingRowHTML).join("")}
      </tbody>
    </table>`
        : `<p class="empty-state" style="padding:24px 0;">No bookings yet — they'll show up here once clients start booking you.</p>`
    }
    </div>
  `;

  attachBookingListeners();
}

// Date/time helpers for editing bookings (the dashboard doesn't load data.js).
const DASH_WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DASH_MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayLabelFromDateKey(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return `${DASH_WEEKDAYS_SHORT[date.getDay()]} ${d} ${DASH_MONTHS_SHORT[m - 1]}`;
}

function formatHourLabel(hour24) {
  const [hStr, mStr] = hour24.split(":");
  let h = parseInt(hStr, 10);
  const meridiem = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${mStr} ${meridiem}`;
}

function bookingRowHTML(b) {
  const noteHTML = b.note ? `<p class="upcoming-meta" style="margin-top:4px;">“${esc(b.note)}”</p>` : "";

  if (b.id === editingBookingId) {
    // Bookings made in the client app carry a real date and slot (dateKey/hour24),
    // so they're edited with a date picker and slot list. That keeps slot-blocking
    // accurate: the old slot frees up and the new one is taken. Demo bookings
    // without a real date keep the free-text fields.
    const whenFields = b.dateKey
      ? `<input class="edit-input" type="date" id="editDate-${b.id}" value="${esc(b.dateKey)}" aria-label="Date" />
          <select class="edit-input" id="editHour-${b.id}" aria-label="Time">
            ${HOURS.map((h) => `<option value="${h}" ${h === b.hour24 ? "selected" : ""}>${formatHourLabel(h)}</option>`).join("")}
          </select>`
      : `<input class="edit-input" type="text" id="editDay-${b.id}" value="${esc(b.day)}" aria-label="Day" />
          <input class="edit-input" type="text" id="editTime-${b.id}" value="${esc(b.time)}" aria-label="Time" />`;

    return `
      <tr class="booking-edit-row">
        <td>${esc(b.client)}</td>
        <td>${esc(b.service)}${noteHTML}</td>
        <td>
          ${whenFields}
          <p class="settings-status settings-status-error" id="editError-${b.id}" role="alert" style="margin:4px 0 0; min-height:0;"></p>
        </td>
        <td>
          <select class="edit-input" id="editStatus-${b.id}" aria-label="Status">
            <option value="Confirmed" ${b.status === "Confirmed" ? "selected" : ""}>Confirmed</option>
            <option value="Pending" ${b.status === "Pending" ? "selected" : ""}>Pending</option>
            <option value="Cancelled" ${b.status === "Cancelled" ? "selected" : ""}>Cancelled</option>
          </select>
        </td>
        <td class="font-mono">${
          b.type === "quote"
            ? `<input class="edit-input" type="number" min="1" id="editPrice-${b.id}" value="${b.price}" aria-label="Final price (₦)" />`
            : `₦${b.price.toLocaleString()}`
        }</td>
        <td>
          <div class="service-actions">
            <button class="icon-btn" data-save-id="${b.id}">Save</button>
            <button class="icon-btn danger" data-cancel-edit-id="${b.id}">Cancel</button>
          </div>
        </td>
      </tr>
    `;
  }

  const statusClass =
    b.status === "Confirmed" ? "status-confirmed" : b.status === "Pending" ? "status-pending" : "status-cancelled";

  return `
    <tr>
      <td>${esc(b.client)}</td>
      <td>${esc(b.service)}${b.type === "quote" ? ' <span class="quote-badge">Quote</span>' : ""}${noteHTML}</td>
      <td>${esc(b.day)}, ${esc(b.time)}</td>
      <td><span class="status-chip ${statusClass}">${b.status}</span></td>
      <td class="font-mono">₦${b.price.toLocaleString()}</td>
      <td><button class="icon-btn" data-edit-id="${b.id}">Edit</button></td>
    </tr>
  `;
}

function attachBookingListeners() {
  document.querySelectorAll("[data-edit-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      editingBookingId = btn.dataset.editId;
      renderBookings();
    });
  });

  document.querySelectorAll("[data-cancel-edit-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      editingBookingId = null;
      renderBookings();
    });
  });

  document.querySelectorAll("[data-save-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.saveId;
      const booking = DASH_BOOKINGS.find((b) => b.id === id);
      const status = document.getElementById(`editStatus-${id}`).value;
      const errorEl = document.getElementById(`editError-${id}`);

      if (booking.dateKey) {
        const dateKey = document.getElementById(`editDate-${id}`).value;
        const hour24 = document.getElementById(`editHour-${id}`).value;
        if (!dateKey) {
          errorEl.textContent = "Pick a date.";
          return;
        }
        const clash =
          status !== "Cancelled" &&
          DASH_BOOKINGS.some(
            (o) => o.id !== id && o.status !== "Cancelled" && o.dateKey === dateKey && o.hour24 === hour24
          );
        if (clash) {
          errorEl.textContent = "Another booking already has that slot.";
          return;
        }
        booking.dateKey = dateKey;
        booking.hour24 = hour24;
        booking.day = dayLabelFromDateKey(dateKey);
        booking.time = formatHourLabel(hour24);
      } else {
        const day = document.getElementById(`editDay-${id}`).value.trim();
        const time = document.getElementById(`editTime-${id}`).value.trim();
        if (day) booking.day = day;
        if (time) booking.time = time;
      }

      if (booking.type === "quote") {
        const price = Number(document.getElementById(`editPrice-${id}`).value);
        if (!price || price <= 0) {
          errorEl.textContent = "Enter the final price for this job.";
          return;
        }
        booking.price = price;
      }

      booking.status = status;
      editingBookingId = null;
      saveProfileIfNotDemo();
      renderBookings();
    });
  });
}

// ---- Billing ----------------------------------------------------------------

function renderBilling() {
  const sub = DASH_SUBSCRIPTION;
  const active = isSubscriptionActive(sub);
  const expired = !active && !!sub.paidUntil;
  const untilLabel = sub.paidUntil ? formatLongDate(sub.paidUntil) : "";
  const daysLeft = active && sub.paidUntil ? Math.ceil((new Date(sub.paidUntil).getTime() - Date.now()) / 86400000) : null;

  let chipClass = "status-pending";
  let chipText = "Not active";
  if (active && daysLeft !== null && daysLeft <= 5) {
    chipText = `Ends in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;
  } else if (active) {
    chipClass = "status-confirmed";
    chipText = "Active";
  } else if (expired) {
    chipClass = "status-cancelled";
    chipText = "Expired";
  }

  let detail = "Pay your monthly fee to make your profile visible to clients and start taking bookings.";
  if (active && sub.paidUntil) {
    detail = `Your profile is visible to clients until <strong>${untilLabel}</strong>. Paying now adds another month on top.`;
  } else if (active) {
    detail = "Your subscription is active.";
  } else if (expired) {
    detail = `Your subscription ended on <strong>${untilLabel}</strong>, so clients can't see your profile. Renew to start taking bookings again.`;
  }

  content.innerHTML = `
    <h1 class="dash-title">Billing</h1>
    <p class="dash-sub">Your Bookr subscription.</p>

    <div class="billing-card">
      <div class="billing-status-row">
        <div>
          <p class="billing-plan-name">Bookr Provider Plan</p>
          <p class="billing-plan-price">₦${sub.monthlyFee.toLocaleString()}<span class="billing-per">/month</span></p>
        </div>
        <span class="status-chip ${chipClass}">${chipText}</span>
      </div>

      <p class="billing-detail">${detail}</p>
      ${sub.lastPaymentRef ? `<p class="billing-detail" style="font-size:13px;">Last payment ref: <span class="font-mono">${esc(sub.lastPaymentRef)}</span></p>` : ""}
      <button class="add-btn" id="paySubscriptionBtn"><span id="subBtnLabel">${subscriptionButtonLabel()}</span></button>
      <p class="payment-note" id="subPaymentStatus" style="text-align:left; margin-top:16px;">Secure test payment via Paystack. No real charge will be made.</p>
    </div>
  `;

  document.getElementById("paySubscriptionBtn").addEventListener("click", () => paySubscription());
}

// Confirms the payment with Paystack (via our Netlify function) before
// switching the subscription on.
async function handleSubscriptionPaymentSuccess(response) {
  const payBtn = document.getElementById("paySubscriptionBtn");
  const label = document.getElementById("subBtnLabel");
  const status = document.getElementById("subPaymentStatus");

  label.innerHTML = '<span class="btn-spinner"></span> Verifying payment…';
  status.textContent = "Confirming your payment — one moment…";

  const expectedKobo = DASH_SUBSCRIPTION.monthlyFee * 100;
  const result = await verifyPaymentServerSide(response.reference);

  if (!result.verified || result.amount !== expectedKobo || result.currency !== "NGN") {
    payBtn.disabled = false;
    payBtn.classList.remove("processing");
    label.textContent = subscriptionButtonLabel();
    status.textContent = "We couldn't verify this payment — subscription not activated. Please try again.";
    status.classList.add("payment-status-error");
    return;
  }

  const start =
    isSubscriptionActive(DASH_SUBSCRIPTION) && DASH_SUBSCRIPTION.paidUntil
      ? new Date(DASH_SUBSCRIPTION.paidUntil)
      : new Date();
  start.setDate(start.getDate() + SUBSCRIPTION_DAYS);
  DASH_SUBSCRIPTION.paidUntil = start.toISOString();
  DASH_SUBSCRIPTION.active = true;
  DASH_SUBSCRIPTION.lastPaymentRef = response.reference;
  saveProfileIfNotDemo();
  renderBilling();
}

function paySubscription() {
  const email = sessionStorage.getItem("bookr_provider_email") || "provider@example.com";
  const payBtn = document.getElementById("paySubscriptionBtn");
  const label = document.getElementById("subBtnLabel");
  const status = document.getElementById("subPaymentStatus");

  payBtn.disabled = true;
  payBtn.classList.add("processing");
  label.innerHTML = '<span class="btn-spinner"></span> Opening secure payment…';
  status.textContent = "Redirecting to Paystack — don't close this tab.";
  status.classList.remove("payment-status-error");

  const handler = PaystackPop.setup({
    key: PAYSTACK_PUBLIC_KEY,
    email: email,
    amount: DASH_SUBSCRIPTION.monthlyFee * 100,
    currency: "NGN",
    ref: "bookr_sub_" + Date.now(),
    callback: function (response) {
      // Paystack's inline.js rejects an async callback, so hand off to one.
      handleSubscriptionPaymentSuccess(response);
    },
    onClose: function () {
      const btn = document.getElementById("paySubscriptionBtn");
      const lbl = document.getElementById("subBtnLabel");
      const st = document.getElementById("subPaymentStatus");
      if (btn) {
        btn.disabled = false;
        btn.classList.remove("processing");
      }
      if (lbl) lbl.textContent = subscriptionButtonLabel();
      if (st) {
        st.textContent = "Payment was cancelled — nothing was charged. You can try again anytime.";
        st.classList.add("payment-status-error");
      }
    },
  });
  handler.openIframe();
}

// ---- Settings ----------------------------------------------------------------

const CATEGORY_OPTIONS = PROVIDER_CATEGORIES;

function renderSettings() {
  const p = DASH_PROVIDER;
  const isDemo = typeof isDemoAccount === "function" && isDemoAccount();

  content.innerHTML = `
    <h1 class="dash-title">Settings</h1>
    <p class="dash-sub">Your business profile, as clients see it.</p>

    <div class="settings-card">
      ${
        isDemo
          ? `<p class="settings-demo-note">You're viewing the demo account — changes here won't be saved, since this profile resets each session.</p>`
          : ""
      }

      <label class="login-label" for="settingsName">Business name</label>
      <input class="edit-input" type="text" id="settingsName" value="${escapeAttr(p.name)}" />

      <label class="login-label" for="settingsCategory">Category</label>
      <select class="edit-input" id="settingsCategory">
        ${CATEGORY_OPTIONS.map((c) => `<option value="${c}" ${p.category === c ? "selected" : ""}>${c}</option>`).join("")}
      </select>

      <label class="login-label" for="settingsLocation">Location</label>
      <input class="edit-input" type="text" id="settingsLocation" value="${escapeAttr(p.location || "")}" />

      <p class="settings-status" id="settingsStatus" role="status" aria-live="polite"></p>

      <button class="add-btn" id="saveSettingsBtn">Save changes</button>
    </div>
  `;

  document.getElementById("saveSettingsBtn").addEventListener("click", () => {
    const name = document.getElementById("settingsName").value.trim();
    const category = document.getElementById("settingsCategory").value;
    const location = document.getElementById("settingsLocation").value.trim();
    const status = document.getElementById("settingsStatus");

    if (!name || !location) {
      status.textContent = "Business name and location can't be empty.";
      status.classList.add("settings-status-error");
      return;
    }

    DASH_PROVIDER.name = name;
    DASH_PROVIDER.category = category;
    DASH_PROVIDER.location = location;
    saveProfileIfNotDemo();

    status.textContent = isDemo ? "Updated for this session (demo changes aren't saved)." : "Saved.";
    status.classList.remove("settings-status-error");
  });
}

// Escapes text before it goes into innerHTML or an attribute, so a business
// name, email or note typed by a user can never inject markup into the page.
function escapeAttr(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function esc(str) {
  return escapeAttr(str);
}

// ---- Init -----------------------------------------------------------------------

renderTab();
