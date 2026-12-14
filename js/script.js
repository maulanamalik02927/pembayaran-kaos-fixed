"use strict";

const HARGA_KAOS = 80000;
const STORAGE_KEY = "kaos_class_payment_v2";

const $ = (id) => document.getElementById(id);
const rupiah = (angka) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0
}).format(angka);

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[c]);
}
function tanggalHariIni() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 10);
}
function buatDataAwal() {
  const daftarSiswa = [
    ["JENITA", "XXL"], ["SRI", "S"], ["WIDY", "S"], ["RENDI", "L"],
    ["ZAHRA", "M"], ["PEBY", "M"], ["TARI", "M"], ["GITA", "S"],
    ["ADEL", "M"], ["PUTRI", "S"], ["MALA", "M"], ["SANUR", "L"],
    ["HELIS", "M"], ["ZAKI", "L"], ["WINDA", "M"], ["SUCI", "S"],
    ["WINDY", "M"], ["SELVI", "S"], ["YAHYA", "L"], ["NABILA", "M"],
    ["FERDI", "XL"], ["DINDA", "S"], ["HAZMI", "M"], ["MAULANA", "M"],
    ["ADIN", "L"], ["HASBI", "L"], ["NOVAL", "M"], ["AJIZ", "XL"]
  ];

  return daftarSiswa.map(([name, size], index) => ({
    id: index + 1,
    name,
    size,
    payments: []
  }));
}
function ambilData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buatDataAwal();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return buatDataAwal();
    return parsed.filter(s =>
      s && Number.isSafeInteger(s.id) && typeof s.name === "string" &&
      Array.isArray(s.payments) && s.payments.every(p =>
        p && Number.isSafeInteger(p.amount) && p.amount > 0 &&
        typeof p.date === "string" && typeof p.note === "string"
      )
    ).map((s, sIdx) => ({
      ...s,
      size: s.size || "Belum Ditentukan",
      payments: s.payments.map((p, pIdx) => ({
        ...p,
        id: Number.isSafeInteger(p.id) ? p.id : (s.id * 10000 + pIdx + 1)
      }))
    }));
  } catch (error) {
    console.error("Data tersimpan tidak dapat dibaca:", error);
    return buatDataAwal();
  }
}
let students = ambilData();
function simpanData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
  } catch (error) {
    showNotice("Gagal Menyimpan", "Data tidak dapat disimpan. Periksa kapasitas penyimpanan browser.");
    console.error(error);
  }
}
function totalBayar(s) { return s.payments.reduce((sum, p) => sum + p.amount, 0); }
function sisaTagihan(s) { return Math.max(0, HARGA_KAOS - totalBayar(s)); }
function statusPembayaran(s) {
  const total = totalBayar(s);
  return total >= HARGA_KAOS ? "Lunas" : total > 0 ? "Belum Lunas" : "Belum Bayar";
}
function classStatus(status) {
  return status === "Lunas" ? "lunas" : status === "Belum Lunas" ? "belum" : "kosong";
}

function showNotice(title, message) {
  if (!$("confirm-modal")) { alert(`${title}: ${message}`); return; }
  $("confirm-title").textContent = title;
  $("confirm-message").textContent = message;
  const actions = $("confirm-actions");
  actions.innerHTML = `<button type="button" class="btn-primary" id="notice-ok-btn">Oke</button>`;
  $("notice-ok-btn").addEventListener("click", () => closeModal("confirm-modal"));
  openModal("confirm-modal");
}

function showConfirmDialog({ title, message, buttons }) {
  if (!$("confirm-modal")) {
    const ok = confirm(message);
    if (ok) {
      const primary = buttons.find(b => b.className === "btn-danger") || buttons[buttons.length - 1];
      primary?.onClick?.();
    }
    return;
  }
  $("confirm-title").textContent = title;
  $("confirm-message").textContent = message;
  const actions = $("confirm-actions");
  actions.innerHTML = "";
  buttons.forEach(btn => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = btn.className || "btn-secondary";
    el.textContent = btn.label;
    el.addEventListener("click", () => {
      closeModal("confirm-modal");
      btn.onClick?.();
    });
    actions.appendChild(el);
  });
  openModal("confirm-modal");
}

function renderDashboard() {
  const lunas = students.filter(s => statusPembayaran(s) === "Lunas").length;
  const terkumpul = students.reduce((sum, s) => sum + totalBayar(s), 0);
  if ($("total-students")) $("total-students").textContent = students.length;
  if ($("paid-students")) $("paid-students").textContent = lunas;
  if ($("unpaid-students")) $("unpaid-students").textContent = students.length - lunas;
  if ($("total-collected")) $("total-collected").textContent = rupiah(terkumpul);
  const tbody = $("dashboard-table");
  if (!tbody) return;
  const firstTen = students.slice(0, 10);
  tbody.innerHTML = firstTen.length ? firstTen.map((s, i) => {
    const status = statusPembayaran(s);
    return `<tr><td>${i+1}</td><td>${escapeHTML(s.name)}</td>
      <td>${rupiah(totalBayar(s))}</td><td>${rupiah(sisaTagihan(s))}</td>
      <td><span class="status ${classStatus(status)}">${status}</span></td></tr>`;
  }).join("") : `<tr><td colspan="5" class="empty-state">Belum ada data siswa.</td></tr>`;
}
function renderStudents() {
  const tbody = $("students-table");
  if (!tbody) return;
  const keyword = ($("search-student")?.value || "").trim().toLowerCase();
  const filter = $("filter-status")?.value || "all";
  const filtered = students.filter(s =>
    s.name.toLowerCase().includes(keyword) &&
    (filter === "all" || statusPembayaran(s) === filter)
  );
  tbody.innerHTML = filtered.length ? filtered.map(s => {
    const no = students.findIndex(item => item.id === s.id) + 1;
    const status = statusPembayaran(s);
    return `<tr><td>${no}</td><td><strong>${escapeHTML(s.name)}</strong></td><td>${escapeHTML(s.size || "Belum Ditentukan")}</td>
      <td>${rupiah(HARGA_KAOS)}</td><td>${rupiah(totalBayar(s))}</td>
      <td>${rupiah(sisaTagihan(s))}</td>
      <td><span class="status ${classStatus(status)}">${status}</span></td>
      <td><div class="action-group">
        <button class="btn-action pay" data-action="pay" data-id="${s.id}">+ Bayar</button>
        <button class="btn-action" data-action="detail" data-id="${s.id}">Detail</button>
        <button class="btn-action edit" data-action="edit" data-id="${s.id}">Edit</button>
        <button class="btn-action delete" data-action="delete" data-id="${s.id}">Hapus</button>
      </div></td></tr>`;
  }).join("") : `<tr><td colspan="8" class="empty-state">Data siswa tidak ditemukan.</td></tr>`;
}
function renderPayments() {
  const tbody = $("payments-table");
  if (!tbody) return;
  const keyword = ($("search-payment")?.value || "").trim().toLowerCase();
  const records = [];
  students.forEach(s => s.payments.forEach(p => records.push({...p, studentId: s.id, name: s.name})));
  records.sort((a,b) => b.date.localeCompare(a.date));
  const filtered = records.filter(p => p.name.toLowerCase().includes(keyword));
  tbody.innerHTML = filtered.length ? filtered.map((p,i) =>
    `<tr><td>${i+1}</td><td>${escapeHTML(p.name)}</td><td>${escapeHTML(p.date)}</td>
    <td><strong>${rupiah(p.amount)}</strong></td><td>${escapeHTML(p.note)}</td>
    <td><div class="action-group">
      <button class="btn-action edit" data-edit-payment="${p.id}" data-student-id="${p.studentId}">Edit</button>
      <button class="btn-action delete" data-delete-payment="${p.id}" data-student-id="${p.studentId}">Hapus</button>
    </div></td></tr>`
  ).join("") : `<tr><td colspan="6" class="empty-state">Belum ada riwayat pembayaran.</td></tr>`;
}
function renderAll() { renderDashboard(); renderStudents(); renderPayments(); }

function showPage(page) {
  const allowed = ["dashboard", "students", "payments"];
  if (!allowed.includes(page)) return;
  document.querySelectorAll(".page").forEach(el => el.classList.toggle("active", el.id === page));
  document.querySelectorAll(".nav-link").forEach(el => el.classList.toggle("active", el.dataset.page === page));
  const titles = {dashboard:"Dashboard", students:"Data Siswa", payments:"Riwayat Pembayaran"};
  if ($("page-title")) $("page-title").textContent = titles[page];
  renderAll();
}
function openModal(id) { $(id)?.classList.add("show"); }
function closeModal(id) { $(id)?.classList.remove("show"); }
function openStudentModal() {
  $("student-form")?.reset();
  if ($("student-id")) $("student-id").value = "";
  if ($("student-modal-title")) $("student-modal-title").textContent = "Tambah Siswa";
  openModal("student-modal");
}
function editStudent(id) {
  const s = students.find(x => x.id === id); if (!s) return;
  if ($("student-id")) $("student-id").value = s.id;
  if ($("student-name")) $("student-name").value = s.name;
  if ($("student-size")) $("student-size").value = s.size || "";
  if ($("student-modal-title")) $("student-modal-title").textContent = "Edit Siswa";
  openModal("student-modal");
}
function deleteStudent(id) {
  const s = students.find(x => x.id === id); if (!s) return;
  if (s.payments.length > 0) {
    showConfirmDialog({
      title: "Hapus Data Siswa",
      message: `${s.name} sudah memiliki ${s.payments.length} riwayat pembayaran (${rupiah(totalBayar(s))}). Pilih tindakan yang diinginkan:`,
      buttons: [
        { label: "Batal", className: "btn-secondary" },
        {
          label: "Hapus Riwayat Saja",
          className: "btn-warning",
          onClick: () => {
            s.payments = [];
            simpanData();
            renderAll();
          }
        },
        {
          label: "Hapus Siswa & Riwayat",
          className: "btn-danger",
          onClick: () => {
            students = students.filter(x => x.id !== id);
            simpanData();
            renderAll();
          }
        }
      ]
    });
    return;
  }

  showConfirmDialog({
    title: "Hapus Siswa",
    message: `Yakin ingin menghapus data siswa ${s.name}?`,
    buttons: [
      { label: "Batal", className: "btn-secondary" },
      {
        label: "Ya, Hapus",
        className: "btn-danger",
        onClick: () => {
          students = students.filter(x => x.id !== id);
          simpanData();
          renderAll();
        }
      }
    ]
  });
}
function deletePayment(studentId, paymentId) {
  const s = students.find(x => x.id === studentId); if (!s) return;
  const p = s.payments.find(x => x.id === paymentId); if (!p) return;
  showConfirmDialog({
    title: "Hapus Transaksi",
    message: `Hapus transaksi ${s.name} sebesar ${rupiah(p.amount)} (${p.date})?`,
    buttons: [
      { label: "Batal", className: "btn-secondary" },
      {
        label: "Hapus Transaksi",
        className: "btn-danger",
        onClick: () => {
          s.payments = s.payments.filter(x => x.id !== paymentId);
          simpanData();
          renderAll();
          if ($("detail-modal")?.classList.contains("show")) {
            showDetail(studentId);
          }
        }
      }
    ]
  });
}
function openPaymentModal(id, paymentId = null) {
  const s = students.find(x => x.id === id); if (!s) return;
  const existingPayment = paymentId ? s.payments.find(p => p.id === paymentId) : null;
  const maxAllowed = sisaTagihan(s) + (existingPayment ? existingPayment.amount : 0);

  if (!existingPayment && maxAllowed <= 0) {
    showNotice("Sudah Lunas", "Pembayaran siswa ini sudah lunas.");
    return;
  }

  $("payment-form")?.reset();
  if ($("payment-modal-title")) {
    $("payment-modal-title").textContent = existingPayment ? "Edit Pembayaran" : "Tambah Pembayaran";
  }
  if ($("payment-submit-btn")) {
    $("payment-submit-btn").textContent = existingPayment ? "Simpan Perubahan" : "Simpan Pembayaran";
  }
  if ($("payment-student-id")) $("payment-student-id").value = id;
  if ($("payment-id")) $("payment-id").value = existingPayment ? existingPayment.id : "";
  if ($("payment-student-name")) $("payment-student-name").textContent = s.name;
  if ($("payment-remaining")) $("payment-remaining").textContent = rupiah(maxAllowed);
  if ($("payment-date")) $("payment-date").value = existingPayment ? existingPayment.date : tanggalHariIni();
  if ($("payment-note")) $("payment-note").value = existingPayment ? existingPayment.note : "";
  if ($("payment-amount")) {
    $("payment-amount").max = maxAllowed;
    $("payment-amount").dataset.remaining = String(maxAllowed);
    $("payment-amount").value = existingPayment ? String(existingPayment.amount) : "";
  }
  openModal("payment-modal");
}
function editPayment(studentId, paymentId) {
  openPaymentModal(studentId, paymentId);
}
function showDetail(id) {
  const s = students.find(x => x.id === id); if (!s) return;
  const history = [...s.payments].sort((a,b) => b.date.localeCompare(a.date));
  let html = `<div class="student-summary"><span>Nama Siswa</span><strong>${escapeHTML(s.name)}</strong>
    <span>Ukuran Kaos</span><strong>${escapeHTML(s.size || "Belum Ditentukan")}</strong>
    <span>Total Pembayaran</span><strong>${rupiah(totalBayar(s))}</strong>
    <span>Sisa Tagihan</span><strong>${rupiah(sisaTagihan(s))}</strong>
    <span>Status</span><strong>${statusPembayaran(s)}</strong></div>
    <h4 style="margin:20px 0 10px;font-size:13px">Riwayat Cicilan</h4>`;
  html += history.length ? history.map(p => `<div class="history-item"><div><strong>${escapeHTML(p.note)}</strong><br><span>${escapeHTML(p.date)}</span></div><div class="history-right"><strong>${rupiah(p.amount)}</strong><button type="button" class="btn-action edit" data-detail-edit="${p.id}" data-student-id="${s.id}">Edit</button><button type="button" class="btn-action delete" data-detail-del="${p.id}" data-student-id="${s.id}">Hapus</button></div></div>`).join("") : `<p class="empty-state">Belum ada pembayaran.</p>`;
  if ($("detail-content")) $("detail-content").innerHTML = html;
  openModal("detail-modal");
}
function exportCSV() {
  const rows = [["No","Nama Siswa","Ukuran Kaos","Harga Kaos","Total Bayar","Sisa Tagihan","Status"]];
  students.forEach((s,i) => rows.push([i+1,s.name,s.size || "Belum Ditentukan",HARGA_KAOS,totalBayar(s),sisaTagihan(s),statusPembayaran(s)]));
  rows.push([],["TOTAL SISWA",students.length],["TOTAL TAGIHAN",students.length*HARGA_KAOS],
    ["TOTAL TERKUMPUL",students.reduce((sum,s)=>sum+totalBayar(s),0)],
    ["TOTAL SISA",students.reduce((sum,s)=>sum+sisaTagihan(s),0)]);
  const csv = "\uFEFF" + rows.map(row => row.map(v => `"${String(v ?? "").replace(/"/g,'""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a = document.createElement("a"); a.href=url; a.download="laporan-pembayaran-kaos.csv"; a.click(); URL.revokeObjectURL(url);
}

document.addEventListener("DOMContentLoaded", () => {
  $("main-nav")?.addEventListener("click", event => {
    const link = event.target.closest(".nav-link");
    if (!link) return;
    event.preventDefault();
    showPage(link.dataset.page);
  });
  document.querySelectorAll("[data-go]").forEach(btn => btn.addEventListener("click", () => showPage(btn.dataset.go)));
  document.querySelectorAll("[data-close]").forEach(btn => btn.addEventListener("click", () => closeModal(btn.dataset.close)));
  document.querySelectorAll(".modal").forEach(modal => modal.addEventListener("click", e => {
    if (e.target === modal) closeModal(modal.id);
  }));
  $("add-student-btn")?.addEventListener("click", openStudentModal);
  $("export-btn")?.addEventListener("click", exportCSV);
  $("search-student")?.addEventListener("input", renderStudents);
  $("filter-status")?.addEventListener("change", renderStudents);
  $("search-payment")?.addEventListener("input", renderPayments);

  $("quick-amounts")?.addEventListener("click", event => {
    const chip = event.target.closest("button[data-amount]");
    if (!chip || !$("payment-amount")) return;
    const sisa = Number($("payment-amount").dataset.remaining || $("payment-amount").max || HARGA_KAOS);
    const current = Number($("payment-amount").value || 0);
    const add = Number(chip.dataset.amount || 0);
    const next = Math.min(sisa, Math.max(0, current + add));
    $("payment-amount").value = next > 0 ? String(next) : "";
  });

  $("fill-remaining-btn")?.addEventListener("click", () => {
    if (!$("payment-amount")) return;
    const sisa = Number($("payment-amount").dataset.remaining || $("payment-amount").max || 0);
    if (sisa > 0) $("payment-amount").value = String(sisa);
  });

  $("students-table")?.addEventListener("click", event => {
    const btn = event.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const actions = {pay:openPaymentModal, detail:showDetail, edit:editStudent, delete:deleteStudent};
    actions[btn.dataset.action]?.(id);
  });

  $("payments-table")?.addEventListener("click", event => {
    const editBtn = event.target.closest("button[data-edit-payment]");
    if (editBtn) {
      editPayment(Number(editBtn.dataset.studentId), Number(editBtn.dataset.editPayment));
      return;
    }
    const delBtn = event.target.closest("button[data-delete-payment]");
    if (!delBtn) return;
    deletePayment(Number(delBtn.dataset.studentId), Number(delBtn.dataset.deletePayment));
  });

  $("detail-content")?.addEventListener("click", event => {
    const editBtn = event.target.closest("button[data-detail-edit]");
    if (editBtn) {
      editPayment(Number(editBtn.dataset.studentId), Number(editBtn.dataset.detailEdit));
      return;
    }
    const delBtn = event.target.closest("button[data-detail-del]");
    if (!delBtn) return;
    deletePayment(Number(delBtn.dataset.studentId), Number(delBtn.dataset.detailDel));
  });

  $("student-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const id = Number($("student-id")?.value || 0);
    const name = ($("student-name")?.value || "").trim();
    const size = $("student-size")?.value || "";
    if (!name || !size) return;
    if (id) {
      const s = students.find(x => x.id === id); if (s) { s.name = name; s.size = size; }
    } else {
      students.push({id: Date.now(), name, size, payments:[]});
    }
    simpanData(); closeModal("student-modal"); renderAll();
  });

  $("payment-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const id = Number($("payment-student-id")?.value || 0);
    const paymentId = Number($("payment-id")?.value || 0);
    const s = students.find(x => x.id === id); if (!s) return;
    const existingPayment = paymentId ? s.payments.find(p => p.id === paymentId) : null;
    const maxAllowed = sisaTagihan(s) + (existingPayment ? existingPayment.amount : 0);

    const amount = Number($("payment-amount")?.value || 0);
    const date = $("payment-date")?.value || "";
    const note = ($("payment-note")?.value || "").trim() || "Pembayaran cicilan";

    if (!Number.isSafeInteger(amount) || amount <= 0) { showNotice("Nominal Tidak Valid", "Masukkan nominal pembayaran yang valid."); return; }
    if (amount > maxAllowed) { showNotice("Nominal Melebihi Tagihan", "Nominal melebihi sisa tagihan."); return; }
    if (!date || date > tanggalHariIni()) { showNotice("Tanggal Tidak Valid", "Tanggal pembayaran tidak valid."); return; }

    if (existingPayment) {
      existingPayment.amount = amount;
      existingPayment.date = date;
      existingPayment.note = note;
    } else {
      s.payments.push({id:Date.now(), amount, date, note});
    }

    simpanData();
    closeModal("payment-modal");
    renderAll();
    if ($("detail-modal")?.classList.contains("show")) {
      showDetail(id);
    }
    showNotice(
      existingPayment ? "Pembayaran Diperbarui" : "Pembayaran Tersimpan",
      statusPembayaran(s) === "Lunas" ? "Pembayaran berhasil. Status siswa LUNAS." : "Data pembayaran berhasil disimpan."
    );
  });

  simpanData();
  renderAll();
});
