// Used only until an admin changes the password in this browser.
const ADMIN_PASSWORD = "Ajay123";
const ADMIN_PASSWORD_KEY = "mw_admin_password_hash";
const ADMIN_PASSWORD_ITERATIONS = 160000;
const STATUSES = ["New", "Packed", "Shipped", "Delivered"];

const $ = (id) => document.getElementById(id);
const getOrders = () => JSON.parse(localStorage.getItem("mw_orders") || "[]");
const saveOrders = (o) => localStorage.setItem("mw_orders", JSON.stringify(o));
const money = (n) => "₹" + Number(n).toFixed(2);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let filter = { q: "", status: "all" };

function bytesToBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

async function deriveAdminPasswordHash(password, salt) {
  const key = await window.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await window.crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt,
    iterations: ADMIN_PASSWORD_ITERATIONS,
    hash: "SHA-256"
  }, key, 256);
  return new Uint8Array(bits);
}

function equalBase64Values(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

async function verifyAdminPassword(password) {
  const saved = localStorage.getItem(ADMIN_PASSWORD_KEY);
  if (!saved) return password === ADMIN_PASSWORD;

  const record = JSON.parse(saved);
  if (record.algorithm !== "PBKDF2-SHA-256" || !record.salt || !record.hash) {
    throw new Error("Stored password data is invalid. Contact the site administrator.");
  }
  const hash = await deriveAdminPasswordHash(password, base64ToBytes(record.salt));
  return equalBase64Values(bytesToBase64(hash), record.hash);
}

// ---------- Login ----------
function init() {
  setupStoreSettings();
  setupAdminPasswordChange();
  $("admin-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const message = $("admin-msg");
    const submit = $("admin-form").querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      if (await verifyAdminPassword($("admin-pass").value)) {
        sessionStorage.setItem("mw_admin", "1");
        showDash();
      } else {
        message.style.color = "#dc2626";
        message.textContent = "Wrong password.";
      }
    } catch (error) {
      message.style.color = "#dc2626";
      message.textContent = `Password verification failed: ${error.message}`;
    } finally {
      submit.disabled = false;
    }
    if (!$("dash").hidden) {
      message.textContent = "";
    } else if (!message.textContent) {
      $("admin-msg").style.color = "#dc2626";
      $("admin-msg").textContent = "Wrong password.";
    }
  });

  $("logout").onclick = () => {
    sessionStorage.removeItem("mw_admin");
    $("dash").hidden = true;
    $("login-box").hidden = false;
    $("admin-form").reset();
  };

  $("search").addEventListener("input", (e) => { filter.q = e.target.value.trim(); render(); });
  $("status-filter").addEventListener("change", (e) => { filter.status = e.target.value; render(); });
  $("export").onclick = exportCSV;
  $("modal-close").onclick = () => $("modal").hidden = true;
  $("modal").addEventListener("click", (e) => { if (e.target.id === "modal") $("modal").hidden = true; });

  // Row actions (event delegation)
  $("rows").addEventListener("change", (e) => {
    if (e.target.matches("select[data-status]")) setStatus(Number(e.target.dataset.status), e.target.value);
  });
  $("rows").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const i = Number(b.dataset.i);
    if (b.dataset.act === "view") showDetail(i);
    if (b.dataset.act === "invoice") printInvoice(i);
    if (b.dataset.act === "delete") deleteOrder(i);
  });

  if (sessionStorage.getItem("mw_admin") === "1") showDash();
}

function setupAdminPasswordChange() {
  const form = $("admin-password-form");
  const message = $("admin-password-message");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const currentPassword = form.currentPassword.value;
    const newPassword = form.newPassword.value;

    if (newPassword.length < 8) {
      message.style.color = "#dc2626";
      message.textContent = "The new password must be at least 8 characters.";
      return;
    }
    if (newPassword !== form.confirmPassword.value) {
      message.style.color = "#dc2626";
      message.textContent = "The new passwords do not match.";
      return;
    }
    if (newPassword === currentPassword) {
      message.style.color = "#dc2626";
      message.textContent = "Choose a password different from your current password.";
      return;
    }
    if (!window.isSecureContext || !window.crypto?.subtle) {
      message.style.color = "#dc2626";
      message.textContent = "Password changes require HTTPS or localhost with Web Crypto support.";
      return;
    }

    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      if (!await verifyAdminPassword(currentPassword)) {
        message.style.color = "#dc2626";
        message.textContent = "The current password is incorrect.";
        return;
      }

      const salt = window.crypto.getRandomValues(new Uint8Array(16));
      const hash = await deriveAdminPasswordHash(newPassword, salt);
      const record = JSON.stringify({
        algorithm: "PBKDF2-SHA-256",
        salt: bytesToBase64(salt),
        hash: bytesToBase64(hash)
      });
      localStorage.setItem(ADMIN_PASSWORD_KEY, record);
      form.reset();
      sessionStorage.removeItem("mw_admin");
      $("dash").hidden = true;
      $("login-box").hidden = false;
      $("admin-form").reset();
      $("admin-msg").style.color = "#14532d";
      $("admin-msg").textContent = "Password changed. Log in again using your new password.";
    } catch (error) {
      message.style.color = "#dc2626";
      message.textContent = `Password could not be changed: ${error.message}`;
    } finally {
      submit.disabled = false;
    }
  });
}

function setupStoreSettings() {
  const form = $("settings-form");
  const settings = window.getStoreSettings();
  const logoInput = $("store-logo");
  const previewWrap = $("logo-preview-wrap");
  const preview = $("logo-preview");
  const message = $("settings-message");
  const updated = $("settings-updated");

  const activeTheme = Array.from(form.querySelectorAll('input[name="theme"]'))
    .find(input => input.value === settings.theme)
    || form.querySelector('input[name="theme"][value="violet"]');
  activeTheme.checked = true;
  activeTheme.closest(".theme-option").classList.add("is-selected");
  const shopLocation = settings.shopLocation || {};
  form.shopAddress.value = shopLocation.address || form.shopAddress.value;
  form.shopMapUrl.value = shopLocation.mapUrl || form.shopMapUrl.value;
  form.shopCity.value = shopLocation.city || form.shopCity.value;
  form.shopState.value = shopLocation.state || form.shopState.value;
  form.shopPincode.value = shopLocation.pincode || form.shopPincode.value;
  form.shopLatitude.value = shopLocation.latitude ?? 22.9561711;
  form.shopLongitude.value = shopLocation.longitude ?? 73.3370129;
  const payments = settings.payments || {};
  form.bankTransferEnabled.checked = Boolean(payments.bankTransferEnabled);
  form.accountName.value = payments.accountName || "";
  form.bankName.value = payments.bankName || "";
  form.accountNumber.value = payments.accountNumber || "";
  form.ifsc.value = payments.ifsc || "";
  form.upiId.value = payments.upiId || "";
  if (settings.updatedAt) {
    updated.textContent = `Last saved: ${new Date(settings.updatedAt).toLocaleString()}`;
  }

  const qrInput = $("bank-qr");
  const qrPreviewWrap = $("bank-qr-preview-wrap");
  const qrPreview = $("bank-qr-preview");
  const showLogoPreview = logo => {
    if (logo) {
      preview.src = logo;
      previewWrap.hidden = false;
    } else {
      preview.removeAttribute("src");
      previewWrap.hidden = true;
    }
  };
  const showQrPreview = qr => {
    if (typeof qr === "string" && qr.startsWith("data:image/")) {
      qrPreview.src = qr;
      qrPreviewWrap.hidden = false;
    } else {
      qrPreview.removeAttribute("src");
      qrPreviewWrap.hidden = true;
    }
  };
  showLogoPreview(settings.logo);
  showQrPreview(payments.qrImage);

  const readImage = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The selected image could not be read."));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });

  logoInput.addEventListener("change", () => {
    const file = logoInput.files[0];
    if (!file) return;
    logoInput.dataset.remove = "";
    if (!file.type.startsWith("image/")) {
      message.textContent = "Choose an image file for the logo.";
      message.style.color = "#dc2626";
      logoInput.value = "";
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      message.textContent = "Choose a logo smaller than 1.5 MB.";
      message.style.color = "#dc2626";
      logoInput.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      message.textContent = "The selected logo could not be read.";
      message.style.color = "#dc2626";
    };
    reader.onload = () => showLogoPreview(reader.result);
    reader.readAsDataURL(file);
  });

  qrInput.addEventListener("change", () => {
    const file = qrInput.files[0];
    if (!file) return;
    qrInput.dataset.remove = "";
    if (!file.type.startsWith("image/")) {
      message.textContent = "Choose an image file for the payment QR.";
      message.style.color = "#dc2626";
      qrInput.value = "";
      return;
    }
    if (file.size > 500 * 1024) {
      message.textContent = "Choose a QR image smaller than 500 KB.";
      message.style.color = "#dc2626";
      qrInput.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      message.textContent = "The selected QR image could not be read.";
      message.style.color = "#dc2626";
    };
    reader.onload = () => showQrPreview(reader.result);
    reader.readAsDataURL(file);
  });

  $("remove-logo").addEventListener("click", () => {
    showLogoPreview("");
    logoInput.value = "";
    logoInput.dataset.remove = "true";
    message.textContent = "";
  });

  $("remove-bank-qr").addEventListener("click", () => {
    showQrPreview("");
    qrInput.value = "";
    qrInput.dataset.remove = "true";
    message.textContent = "";
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const selectedTheme = form.querySelector('input[name="theme"]:checked');
    if (!selectedTheme) {
      message.textContent = "Choose a website color theme.";
      message.style.color = "#dc2626";
      return;
    }

    const hasBankAccount = Boolean(form.accountNumber.value.trim() && form.ifsc.value.trim());
    const hasQrImage = Boolean(qrInput.files[0] || (payments.qrImage && qrInput.dataset.remove !== "true"));
    if (form.bankTransferEnabled.checked && !hasBankAccount && !form.upiId.value.trim() && !hasQrImage) {
      message.textContent = "Add bank details, a UPI ID, or a QR image before enabling bank transfer.";
      message.style.color = "#dc2626";
      return;
    }

    const saveSettings = (logo, qr) => {
      const next = {
        ...window.getStoreSettings(),
        theme: selectedTheme.value,
        shopLocation: {
          address: form.shopAddress.value.trim(),
          mapUrl: form.shopMapUrl.value.trim(),
          city: form.shopCity.value.trim(),
          state: form.shopState.value.trim(),
          pincode: form.shopPincode.value.trim(),
          latitude: Number(form.shopLatitude.value),
          longitude: Number(form.shopLongitude.value)
        },
        payments: {
          bankTransferEnabled: form.bankTransferEnabled.checked,
          accountName: form.accountName.value.trim(),
          bankName: form.bankName.value.trim(),
          accountNumber: form.accountNumber.value.trim(),
          ifsc: form.ifsc.value.trim().toUpperCase(),
          upiId: form.upiId.value.trim(),
          ...(payments.qrImage ? { qrImage: payments.qrImage } : {})
        },
        updatedAt: new Date().toISOString()
      };
      if (logo !== undefined) {
        if (logo) next.logo = logo;
        else delete next.logo;
      }
      if (qr !== undefined) {
        if (qr) next.payments.qrImage = qr;
        else delete next.payments.qrImage;
      }

      try {
        localStorage.setItem("mw_store_settings", JSON.stringify(next));
        window.applyStoreBranding(next);
        logoInput.dataset.remove = "";
        qrInput.dataset.remove = "";
        if (next.payments.qrImage) payments.qrImage = next.payments.qrImage;
        else delete payments.qrImage;
        updated.textContent = `Last saved: ${new Date(next.updatedAt).toLocaleString()}`;
        message.style.color = "#14532d";
        message.textContent = "Store settings saved in this browser.";
      } catch (error) {
        message.style.color = "#dc2626";
        message.textContent = error.name === "QuotaExceededError"
          ? "Browser storage is full. Use a smaller logo or clear saved browser data."
          : `Settings could not be saved: ${error.message}`;
      }
    };

    try {
      const logo = logoInput.dataset.remove === "true"
        ? ""
        : logoInput.files[0] ? await readImage(logoInput.files[0]) : undefined;
      const qr = qrInput.dataset.remove === "true"
        ? ""
        : qrInput.files[0] ? await readImage(qrInput.files[0]) : undefined;
      saveSettings(logo, qr);
    } catch (error) {
      message.style.color = "#dc2626";
      message.textContent = error.message;
    }
  });

  const themeInputs = form.querySelectorAll('input[name="theme"]');
  themeInputs.forEach(input => input.addEventListener("change", () => {
    form.querySelectorAll(".theme-option").forEach(option => option.classList.remove("is-selected"));
    input.closest(".theme-option").classList.add("is-selected");
    window.applyStoreBranding({ ...window.getStoreSettings(), theme: input.value });
  }));
}

function showDash() {
  $("login-box").hidden = true;
  $("dash").hidden = false;
  render();
}

// ---------- Filtering & stats ----------
function filteredOrders() {
  const q = filter.q.toLowerCase();
  return getOrders()
    .map((o, i) => ({ o, i }))
    .filter(({ o }) => filter.status === "all" || o.status === filter.status)
    .filter(({ o }) => {
      if (!q) return true;
      const text = [o.id, o.customer.name, o.customer.phone, o.customer.city, o.customer.pincode,
      ...o.items.flatMap(x => [x.name, x.color || ""])].join(" ").toLowerCase();
      return text.includes(q);
    });
}

function renderStats() {
  const orders = getOrders();
  const count = (s) => orders.filter(o => o.status === s).length;
  $("st-total").textContent = orders.length;
  $("st-new").textContent = count("New");
  $("st-open").textContent = count("Packed") + count("Shipped");
  $("st-done").textContent = count("Delivered");
  $("st-rev").textContent = money(orders.reduce((s, o) => s + o.total, 0));
}

// ---------- Table ----------
function render() {
  renderStats();
  const list = filteredOrders();
  $("no-rows").hidden = list.length !== 0;

  $("rows").innerHTML = list.map(({ o, i }) => `
    <tr>
      <td><strong>${esc(o.id)}</strong><br><small>${esc(o.date)}</small></td>
      <td>${esc(o.customer.name)}<br><small>${esc(o.customer.phone)}</small></td>
      <td>${esc(o.customer.city)}${o.customer.state ? ", " + esc(o.customer.state) : ""}<br><small>${esc(o.customer.pincode)}</small></td>
      <td>${o.items.reduce((s, it) => s + it.qty, 0)} pcs</td>
      <td><strong>${money(o.total)}</strong></td>
      <td>
        <select data-status="${i}" class="status-select">
          ${STATUSES.map(s => `<option ${s === o.status ? "selected" : ""}>${s}</option>`).join("")}
        </select>
      </td>
      <td class="actions">
        <button class="btn btn-outline small" data-act="view" data-i="${i}">View</button>
        <button class="btn btn-outline small" data-act="invoice" data-i="${i}">Invoice</button>
        <button class="remove" data-act="delete" data-i="${i}">Delete</button>
      </td>
    </tr>`).join("");
}

function setStatus(i, status) {
  const all = getOrders();
  all[i].status = status;
  saveOrders(all);
  render();
}

function deleteOrder(i) {
  const all = getOrders();
  if (!confirm(`Delete order ${all[i].id}? This cannot be undone.`)) return;
  all.splice(i, 1);
  saveOrders(all);
  $("modal").hidden = true;
  render();
}

// ---------- Full order details ----------
function detailHTML(o, i) {
  const c = o.customer;
  const waPhone = c.phone.replace(/\D/g, "");
  return `
    <h2>Order ${esc(o.id)}</h2>
    <p><small>${esc(o.date)}</small></p>
    <p style="margin:12px 0"><strong>Status:</strong> ${esc(o.status)}</p>
    <div class="detail-grid">
      <div>
        <h4>Customer</h4>
        <p>${esc(c.name)}<br>${esc(c.phone)}${c.email ? `<br>${esc(c.email)}` : ""}<br>Payment: ${c.paymentMethod === "bank_transfer" ? "Bank transfer / UPI (verify manually)" : "Confirm on WhatsApp"}</p>
      </div>
      <div>
        <h4>Delivery address</h4>
        <p>${esc(c.address)}<br>${esc(c.city)}${c.state ? ", " + esc(c.state) : ""} - ${esc(c.pincode)}</p>
      </div>
    </div>
    ${c.note ? `<p><strong>Note:</strong> ${esc(c.note)}</p>` : ""}
    <table class="admin-table" style="margin:14px 0">
      <thead><tr><th>Item</th><th>Color</th><th>Size</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead>
      <tbody>
        ${o.items.map(i => `<tr><td>${esc(i.name)}</td><td>${esc(i.color || "—")}</td><td>${esc(i.size)}</td><td>${i.qty}</td><td>${money(i.unitPrice)}</td><td>${money(i.lineTotal)}</td></tr>`).join("")}
      </tbody>
    </table>
    <p>Payment: ${c.paymentMethod === "bank_transfer" ? "Bank transfer / UPI (verify manually)" : "Confirm on WhatsApp"}<br>Subtotal: ${money(o.subtotal)}<br>Shipping: ${o.shipping ? money(o.shipping) : "Free"}<br><strong>Total: ${money(o.total)}</strong></p>
    <div class="actions" style="margin-top:16px">
      <a class="btn btn-wa small" href="https://wa.me/${waPhone}" target="_blank">Message customer</a>
      <button class="btn btn-outline small" onclick="printInvoice(${i})">Print invoice</button>
    </div>`;
}

function showDetail(i) {
  const o = getOrders()[i];
  if (!o) return;
  $("modal-body").innerHTML = detailHTML(o, i);
  $("modal").hidden = false;
}

// ---------- Invoice (print) ----------
function printInvoice(i) {
  const o = getOrders()[i];
  if (!o) return;
  const c = o.customer;
  const w = window.open("", "_blank");
  w.document.write(`<!DOCTYPE html><html><head><title>Invoice ${esc(o.id)}</title>
    <style>
      body { font-family: Arial, sans-serif; color: #111827; padding: 32px; }
      h1 { margin: 0; } .muted { color: #6b7280; }
      table { width: 100%; border-collapse: collapse; margin-top: 20px; }
      th, td { text-align: left; padding: 8px; border-bottom: 1px solid #ddd; }
      .total { font-size: 1.2rem; font-weight: bold; text-align: right; margin-top: 16px; }
    </style></head><body>
    <h1>Unique Fashion Point</h1><p class="muted">Invoice ${esc(o.id)} · ${esc(o.date)}</p>
    <p><strong>Bill to</strong><br>${esc(c.name)}<br>${esc(c.phone)}<br>${esc(c.address)}<br>${esc(c.city)}${c.state ? ", " + esc(c.state) : ""} - ${esc(c.pincode)}</p>
    <table><thead><tr><th>Item</th><th>Color</th><th>Size</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>
      ${o.items.map(i => `<tr><td>${esc(i.name)}</td><td>${esc(i.color || "—")}</td><td>${esc(i.size)}</td><td>${i.qty}</td><td>${money(i.unitPrice)}</td><td>${money(i.lineTotal)}</td></tr>`).join("")}
    </tbody></table>
    <p>Payment: ${c.paymentMethod === "bank_transfer" ? "Bank transfer / UPI (verify manually)" : "Confirm on WhatsApp"}<br>Subtotal: ${money(o.subtotal)}<br>Shipping: ${o.shipping ? money(o.shipping) : "Free"}</p>
    <p class="total">Total: ${money(o.total)}</p>
    </body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

// ---------- Export ----------
function exportCSV() {
  const rows = [["Order ID", "Date", "Status", "Name", "Phone", "Email", "Address", "City", "State", "Pincode", "Payment method", "Items", "Total"]];
  filteredOrders().forEach(({ o }) => {
    const c = o.customer;
    const paymentMethod = c.paymentMethod === "bank_transfer" ? "Bank transfer / UPI (verify manually)" : "Confirm on WhatsApp";
    rows.push([o.id, o.date, o.status, c.name, c.phone, c.email, c.address, c.city, c.state, c.pincode, paymentMethod,
    o.items.map(i => `${i.name} (${i.color ? `${i.color}, ` : ""}${i.size} x${i.qty})`).join("; "), o.total.toFixed(2)]);
  });
  const csv = rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

document.addEventListener("DOMContentLoaded", init);
