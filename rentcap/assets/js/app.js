let state = {
  user: null,
  motors: [],
  rentals: [],
  totalPelanggan: 0,
  selectedCategory: 'Semua',
  activeSection: 'dashboard',
  activeBookingMotor: null,
  revenueChartInstance: null,
  categoryChartInstance: null
};

function formatRupiah(num) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(num || 0));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showNotify(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const bgClass = type === 'danger' ? 'text-bg-danger' : (type === 'warning' ? 'text-bg-warning' : 'text-bg-dark');
  const toastEl = document.createElement('div');
  toastEl.className = `toast align-items-center ${bgClass} border-0 show mb-2`;
  toastEl.setAttribute('role', 'alert');
  toastEl.innerHTML = `
    <div class="d-flex">
      <div class="toast-body fw-semibold">${escapeHtml(message)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" onclick="this.parentElement.parentElement.remove()"></button>
    </div>
  `;
  container.appendChild(toastEl);
  setTimeout(() => toastEl.remove(), 3800);
}

function statusBadgeHtml(status) {
  if (status === 'Tersedia' || status === 'Selesai') {
    return `<span class="badge text-bg-success">${escapeHtml(status)}</span>`;
  }
  if (status === 'Disewa' || status === 'Aktif') {
    return `<span class="badge text-bg-warning">${escapeHtml(status)}</span>`;
  }
  if (status === 'Menunggu Konfirmasi') {
    return `<span class="badge text-bg-primary">${escapeHtml(status)}</span>`;
  }
  return `<span class="badge text-bg-secondary">${escapeHtml(status)}</span>`;
}

function navigateTo(sectionKey) {
  const isOwner = state.user && state.user.role === 'owner';

  if ((sectionKey === 'manage_motor' || sectionKey === 'rekap_pendapatan') && !isOwner) {
    showNotify('Menu ini khusus untuk akun Owner.', 'warning');
    sectionKey = 'dashboard';
  }
  if (sectionKey === 'sewa_saya' && !state.user) {
    window.location.href = 'login.html';
    return;
  }

  state.activeSection = sectionKey;

  const sections = ['dashboard', 'manage_motor', 'rekap_pendapatan', 'katalog_pelanggan', 'sewa_saya'];
  sections.forEach(sec => {
    const el = document.getElementById(`sec_${sec}`);
    if (el) {
      el.classList.toggle('d-none', sec !== sectionKey);
    }
  });

  document.querySelectorAll('.sidebar-nav-item').forEach(link => {
    link.classList.toggle('active', link.dataset.section === sectionKey);
  });

  const titles = {
    dashboard: isOwner ? 'Dashboard Owner' : 'Katalog Rental Motor Cilacap',
    manage_motor: 'Manage Motor',
    rekap_pendapatan: 'Rekap Pendapatan',
    katalog_pelanggan: 'Katalog Armada Motor',
    sewa_saya: 'Riwayat Sewa Saya'
  };
  document.getElementById('pageTitle').textContent = titles[sectionKey] || 'Dashboard';
  document.getElementById('breadcrumbCurrent').textContent = titles[sectionKey] || 'Dashboard';
}

function filterSidebarMenu() {
  const q = (document.getElementById('sidebarSearchInput').value || '').toLowerCase().trim();
  document.querySelectorAll('#sidebarMenuList > li.nav-item').forEach(li => {
    if (li.classList.contains('d-none')) return;
    const text = li.textContent.toLowerCase();
    li.style.display = !q || text.includes(q) ? '' : 'none';
  });
}

async function handleLogout() {
  try {
    await fetch('php/logout.php', { method: 'POST' });
    showNotify('Anda telah keluar dari RentCap.');
    await loadDashboardData();
    navigateTo('dashboard');
  } catch (err) {
    showNotify('Gagal keluar sesi.', 'danger');
  }
}

function applyRoleUI() {
  const isOwner = state.user && state.user.role === 'owner';
  const isLoggedIn = Boolean(state.user);

  const topbarUserArea = document.getElementById('topbarUserArea');
  if (!isLoggedIn) {
    topbarUserArea.innerHTML = `
      <a href="login.html" class="btn btn-primary btn-sm fw-semibold me-1">
        <i class="bi bi-box-arrow-in-right me-1"></i> Masuk
      </a>
      <a href="regist.html" class="btn btn-outline-light btn-sm fw-semibold">
        Daftar
      </a>
    `;
  } else {
    const badge = isOwner
      ? '<span class="badge text-bg-warning ms-1">Owner</span>'
      : '<span class="badge text-bg-info ms-1">Pelanggan</span>';
    topbarUserArea.innerHTML = `
      <div class="d-flex align-items-center gap-2">
        <span class="text-white small d-none d-md-inline fw-semibold">
          <i class="bi bi-person-circle me-1"></i>${escapeHtml(state.user.name)} ${badge}
        </span>
        <button class="btn btn-outline-light btn-sm" onclick="handleLogout()">
          <i class="bi bi-box-arrow-right me-1"></i> Keluar
        </button>
      </div>
    `;
  }

  // Sidebar menu visibility
  document.getElementById('navItemManageMotor').classList.toggle('d-none', !isOwner);
  document.getElementById('navItemRekap').classList.toggle('d-none', !isOwner);
  document.getElementById('navItemKatalogOwner').classList.toggle('d-none', !isOwner);
  document.getElementById('navItemSewaSaya').classList.toggle('d-none', !isLoggedIn);

  document.getElementById('navHeaderAkun').classList.toggle('d-none', isLoggedIn);
  document.getElementById('navItemLoginLink').classList.toggle('d-none', isLoggedIn);
  document.getElementById('navItemRegistLink').classList.toggle('d-none', isLoggedIn);

  const heroBtns = document.getElementById('heroGuestButtons');
  if (heroBtns) heroBtns.classList.toggle('d-none', isLoggedIn);

  document.getElementById('ownerDashboardPane').classList.toggle('d-none', !isOwner);
  document.getElementById('customerDashboardPane').classList.toggle('d-none', isOwner);
}

async function loadDashboardData() {
  try {
    const res = await fetch('php/dashboard.php');
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Gagal terhubung ke database.');
    }
    document.getElementById('dbAlertBox').classList.add('d-none');
    state.user = data.user || null;
    state.motors = data.motors || [];
    state.rentals = data.rentals || [];
    state.totalPelanggan = Number(data.total_pelanggan || 0);

    applyRoleUI();
    renderCatalogs();
    renderMyRentals();
    renderOwnerDashboard();
    renderManageMotorTable();
    renderRekapPendapatan();
  } catch (err) {
    const alertBox = document.getElementById('dbAlertBox');
    alertBox.classList.remove('d-none');
    document.getElementById('dbAlertMsg').textContent = err.message;
  }
}

// Katalog Motor
function setCategoryFilter(cat) {
  state.selectedCategory = cat;
  document.querySelectorAll('.cat-filter-btn').forEach(btn => {
    btn.className = btn.dataset.cat === cat
      ? 'btn btn-primary btn-sm cat-filter-btn'
      : 'btn btn-outline-secondary btn-sm cat-filter-btn';
  });
  renderCatalogs();
}

function renderCatalogCards(containerId, searchInputId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const searchEl = document.getElementById(searchInputId);
  const query = (searchEl ? searchEl.value : '').toLowerCase().trim();

  const filtered = state.motors.filter(m => {
    const matchCat = state.selectedCategory === 'Semua' || m.category === state.selectedCategory;
    const matchQ = !query ||
      m.name.toLowerCase().includes(query) ||
      m.plate_number.toLowerCase().includes(query) ||
      m.category.toLowerCase().includes(query);
    return matchCat && matchQ;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="col-12"><div class="alert alert-light border text-center py-4 text-muted">Tidak ada armada motor yang sesuai dengan pencarian.</div></div>`;
    return;
  }

  container.innerHTML = filtered.map(m => {
    const available = m.status === 'Tersedia';
    const btnLabel = available
      ? (state.user ? 'Sewa Motor' : 'Login untuk Sewa')
      : escapeHtml(m.status);

    return `
      <div class="col-md-6 col-lg-4 mb-4">
        <div class="motor-card h-100 d-flex flex-column">
          <div class="position-relative">
            <img src="${escapeHtml(m.image_url)}" alt="${escapeHtml(m.name)}" class="motor-thumb" onerror="this.src='https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=80'">
            <div class="position-absolute top-0 start-0 m-2">${statusBadgeHtml(m.status)}</div>
            <span class="badge text-bg-dark position-absolute top-0 end-0 m-2">${escapeHtml(m.category)}</span>
          </div>
          <div class="p-3 d-flex flex-column flex-grow-1 justify-content-between">
            <div>
              <h5 class="fw-bold mb-1 text-dark">${escapeHtml(m.name)}</h5>
              <div class="small text-muted fw-semibold mb-2"><i class="bi bi-card-text me-1"></i>Plat: ${escapeHtml(m.plate_number)}</div>
              <p class="small text-secondary mb-3">${escapeHtml(m.description || 'Unit terawat siap jalan area Cilacap.')}</p>
            </div>
            <div class="pt-2 border-top d-flex align-items-center justify-content-between">
              <div>
                <span class="fw-bold text-primary fs-5">${formatRupiah(m.price_per_day)}</span>
                <small class="text-muted">/hari</small>
              </div>
              <button
                class="btn ${available ? 'btn-primary' : 'btn-secondary'} btn-sm fw-semibold px-3"
                ${available ? '' : 'disabled'}
                onclick="onClickSewa(${m.id})"
              >
                ${btnLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderCatalogs() {
  renderCatalogCards('customerCatalogGrid', 'customerSearchInput');
  renderCatalogCards('ownerPreviewCatalogGrid', 'ownerCatalogSearchInput');
}

// Booking Pelanggan -> php/rental.php
function onClickSewa(motorId) {
  if (!state.user) {
    window.location.href = 'login.html';
    return;
  }
  const motor = state.motors.find(m => m.id === motorId);
  if (!motor || motor.status !== 'Tersedia') return;

  state.activeBookingMotor = motor;
  document.getElementById('bookMotorId').value = motor.id;
  document.getElementById('bookMotorTitle').textContent = `${motor.name} (${motor.plate_number})`;
  document.getElementById('bookMotorRate').textContent = `${formatRupiah(motor.price_per_day)} / hari`;
  document.getElementById('bookCustomerName').value = state.user.name || '';
  document.getElementById('bookCustomerPhone').value = state.user.phone || '';
  document.getElementById('bookStartDate').value = new Date().toISOString().split('T')[0];
  document.getElementById('bookDays').value = 1;
  updateBookingEstimate();

  bootstrap.Modal.getOrCreateInstance(document.getElementById('bookingModal')).show();
}

function updateBookingEstimate() {
  const days = Math.max(1, parseInt(document.getElementById('bookDays').value || '1', 10));
  const rate = state.activeBookingMotor ? Number(state.activeBookingMotor.price_per_day) : 0;
  document.getElementById('bookTotalEstimate').textContent = formatRupiah(days * rate);
}

async function handleBookingSubmit(e) {
  e.preventDefault();
  try {
    const res = await fetch('php/rental.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        motor_id: Number(document.getElementById('bookMotorId').value),
        customer_name: document.getElementById('bookCustomerName').value.trim(),
        customer_phone: document.getElementById('bookCustomerPhone').value.trim(),
        start_date: document.getElementById('bookStartDate').value,
        days: Number(document.getElementById('bookDays').value)
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Gagal membuat pesanan.');
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById('bookingModal')).hide();
    showNotify(data.message || 'Pesanan berhasil dibuat!');
    await loadDashboardData();
    if (state.user && state.user.role === 'pelanggan') {
      navigateTo('sewa_saya');
    }
  } catch (err) {
    showNotify(err.message, 'danger');
  }
}

// Riwayat Sewa Pelanggan
function renderMyRentals() {
  const tbody = document.getElementById('myRentalsTableBody');
  if (!tbody) return;
  if (!state.user || state.rentals.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">Belum ada transaksi penyewaan.</td></tr>`;
    return;
  }
  tbody.innerHTML = state.rentals.map((r, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td>
        <div class="fw-bold">${escapeHtml(r.motor_name || 'Unit Motor')}</div>
        <small class="text-muted">${escapeHtml(r.plate_number || '')}</small>
      </td>
      <td>${escapeHtml(r.start_date)}</td>
      <td>${Number(r.days)} hari</td>
      <td class="fw-bold text-primary">${formatRupiah(r.total_price)}</td>
      <td>${statusBadgeHtml(r.status)}</td>
    </tr>
  `).join('');
}

// Dashboard Owner
function renderOwnerDashboard() {
  if (!state.user || state.user.role !== 'owner') return;

  const validRentals = state.rentals.filter(r => r.status !== 'Dibatalkan');
  const totalOrders = state.rentals.length;
  const availableCount = state.motors.filter(m => m.status === 'Tersedia').length;
  const totalRevenue = validRentals.reduce((sum, r) => sum + Number(r.total_price || 0), 0);

  document.getElementById('kpiTotalOrders').textContent = totalOrders;
  document.getElementById('kpiAvailableMotors').textContent = `${availableCount} / ${state.motors.length}`;
  document.getElementById('kpiTotalPelanggan').textContent = state.totalPelanggan;
  document.getElementById('kpiTotalRevenue').textContent = formatRupiah(totalRevenue);

  const tbody = document.getElementById('ownerRecentOrdersBody');
  if (state.rentals.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">Belum ada transaksi masuk.</td></tr>`;
  } else {
    tbody.innerHTML = state.rentals.map(r => {
      const cleanPhone = String(r.customer_phone || '').replace(/[^0-9]/g, '');
      const wa = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone;
      return `
        <tr>
          <td>
            <div class="fw-bold">${escapeHtml(r.customer_name)}</div>
            <a href="https://wa.me/${escapeHtml(wa)}" target="_blank" class="small text-success text-decoration-none">
              <i class="bi bi-whatsapp"></i> ${escapeHtml(r.customer_phone)}
            </a>
          </td>
          <td>
            <div class="fw-semibold">${escapeHtml(r.motor_name || '-')}</div>
            <small class="text-muted">${escapeHtml(r.plate_number || '')}</small>
          </td>
          <td>${escapeHtml(r.start_date)} (${Number(r.days)} hari)</td>
          <td class="fw-bold">${formatRupiah(r.total_price)}</td>
          <td>${statusBadgeHtml(r.status)}</td>
          <td class="text-end text-nowrap">
            ${r.status === 'Menunggu Konfirmasi' ? `
              <button class="btn btn-primary btn-sm py-0 px-2" onclick="changeRentalStatus(${r.id}, 'Aktif')">Aktifkan</button>
            ` : ''}
            ${(r.status === 'Menunggu Konfirmasi' || r.status === 'Aktif') ? `
              <button class="btn btn-success btn-sm py-0 px-2" onclick="changeRentalStatus(${r.id}, 'Selesai')">Selesai</button>
              <button class="btn btn-outline-danger btn-sm py-0 px-2" onclick="changeRentalStatus(${r.id}, 'Dibatalkan')">Batal</button>
            ` : '<span class="text-muted small">-</span>'}
          </td>
        </tr>
      `;
    }).join('');
  }

  renderOwnerCharts();
}

function renderOwnerCharts() {
  if (typeof Chart === 'undefined') return;

  const byDate = {};
  state.rentals
    .filter(r => r.status !== 'Dibatalkan')
    .forEach(r => {
      const d = r.start_date || 'Lainnya';
      byDate[d] = (byDate[d] || 0) + Number(r.total_price || 0);
    });

  const sortedDates = Object.keys(byDate).sort();
  const dateValues = sortedDates.map(d => byDate[d]);

  const ctxRev = document.getElementById('revenueLineChart');
  if (ctxRev) {
    if (state.revenueChartInstance) state.revenueChartInstance.destroy();
    state.revenueChartInstance = new Chart(ctxRev, {
      type: 'line',
      data: {
        labels: sortedDates.length ? sortedDates : ['Belum ada data'],
        datasets: [{
          label: 'Pendapatan Harian (Rp)',
          data: dateValues.length ? dateValues : [0],
          borderColor: '#0d6efd',
          backgroundColor: 'rgba(13, 110, 253, 0.14)',
          fill: true,
          tension: 0.35
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
  }

  const byCat = { Matic: 0, Sport: 0, 'Bebek/Manual': 0 };
  state.rentals
    .filter(r => r.status !== 'Dibatalkan')
    .forEach(r => {
      const cat = r.motor_category || 'Matic';
      byCat[cat] = (byCat[cat] || 0) + Number(r.total_price || 0);
    });

  const ctxCat = document.getElementById('categoryDoughnutChart');
  if (ctxCat) {
    if (state.categoryChartInstance) state.categoryChartInstance.destroy();
    state.categoryChartInstance = new Chart(ctxCat, {
      type: 'doughnut',
      data: {
        labels: Object.keys(byCat),
        datasets: [{
          data: Object.values(byCat),
          backgroundColor: ['#0d6efd', '#198754', '#ffc107']
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false
      }
    });
  }
}

async function changeRentalStatus(id, status) {
  try {
    const res = await fetch('php/rental.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_status', id, status })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Gagal memperbarui status.');
    }
    showNotify(data.message || 'Status diperbarui.');
    await loadDashboardData();
  } catch (err) {
    showNotify(err.message, 'danger');
  }
}

// Manage Motor -> php/manage_motor.php
function renderManageMotorTable() {
  const tbody = document.getElementById('manageMotorTableBody');
  if (!tbody) return;
  const q = (document.getElementById('manageMotorSearch')?.value || '').toLowerCase().trim();

  const list = state.motors.filter(m =>
    !q ||
    m.name.toLowerCase().includes(q) ||
    m.plate_number.toLowerCase().includes(q) ||
    m.category.toLowerCase().includes(q)
  );

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">Tidak ada data unit motor.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((m, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td>
        <img src="${escapeHtml(m.image_url)}" alt="" style="width:54px;height:38px;object-fit:cover;border-radius:6px;" onerror="this.src='https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=80'">
      </td>
      <td>
        <div class="fw-bold">${escapeHtml(m.name)}</div>
        <small class="text-muted">${escapeHtml(m.description || '-')}</small>
      </td>
      <td><span class="badge text-bg-light border">${escapeHtml(m.category)}</span></td>
      <td class="font-monospace fw-semibold">${escapeHtml(m.plate_number)}</td>
      <td class="fw-bold">${formatRupiah(m.price_per_day)}</td>
      <td>${statusBadgeHtml(m.status)}</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-warning btn-sm py-0 px-2 me-1" onclick="openMotorFormModal(${m.id})">
          <i class="bi bi-pencil-square"></i> Edit
        </button>
        <button class="btn btn-danger btn-sm py-0 px-2" onclick="deleteMotorUnit(${m.id}, '${escapeHtml(m.name)}')">
          <i class="bi bi-trash"></i> Hapus
        </button>
      </td>
    </tr>
  `).join('');
}

function openMotorFormModal(motorId = null) {
  const motor = motorId ? state.motors.find(m => m.id === motorId) : null;
  document.getElementById('motorFormModalTitle').textContent = motor ? 'Edit Armada Motor' : 'Tambah Armada Motor Baru';
  document.getElementById('formMotorId').value = motor ? motor.id : '';
  document.getElementById('formMotorName').value = motor ? motor.name : '';
  document.getElementById('formMotorCategory').value = motor ? motor.category : 'Matic';
  document.getElementById('formMotorPlate').value = motor ? motor.plate_number : '';
  document.getElementById('formMotorPrice').value = motor ? motor.price_per_day : '';
  document.getElementById('formMotorStatus').value = motor ? motor.status : 'Tersedia';
  document.getElementById('formMotorImage').value = motor ? (motor.image_url || '') : '';
  document.getElementById('formMotorDesc').value = motor ? (motor.description || '') : '';

  bootstrap.Modal.getOrCreateInstance(document.getElementById('motorFormModal')).show();
}

async function handleSaveMotor(e) {
  e.preventDefault();
  try {
    const res = await fetch('php/manage_motor.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save',
        id: document.getElementById('formMotorId').value,
        name: document.getElementById('formMotorName').value.trim(),
        category: document.getElementById('formMotorCategory').value,
        plate_number: document.getElementById('formMotorPlate').value.trim(),
        price_per_day: Number(document.getElementById('formMotorPrice').value),
        status: document.getElementById('formMotorStatus').value,
        image_url: document.getElementById('formMotorImage').value.trim(),
        description: document.getElementById('formMotorDesc').value.trim()
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Gagal menyimpan data motor.');
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById('motorFormModal')).hide();
    showNotify(data.message || 'Data motor berhasil disimpan.');
    await loadDashboardData();
  } catch (err) {
    showNotify(err.message, 'danger');
  }
}

async function deleteMotorUnit(id, name) {
  if (!confirm(`Hapus unit "${name}" dari armada RentCap?`)) return;
  try {
    const res = await fetch('php/manage_motor.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Gagal menghapus unit.');
    }
    showNotify(data.message || 'Unit dihapus.');
    await loadDashboardData();
  } catch (err) {
    showNotify(err.message, 'danger');
  }
}

// Rekap Pendapatan
function renderRekapPendapatan() {
  const tbody = document.getElementById('rekapTableBody');
  if (!tbody) return;

  const filterMonth = document.getElementById('rekapFilterMonth')?.value || '';
  const filterStatus = document.getElementById('rekapFilterStatus')?.value || 'Semua';

  const filtered = state.rentals.filter(r => {
    const matchMonth = !filterMonth || String(r.start_date || '').startsWith(filterMonth);
    const matchStatus = filterStatus === 'Semua'
      ? r.status !== 'Dibatalkan'
      : r.status === filterStatus;
    return matchMonth && matchStatus;
  });

  const totalGross = filtered.reduce((s, r) => s + Number(r.total_price || 0), 0);
  const completedSum = filtered
    .filter(r => r.status === 'Selesai')
    .reduce((s, r) => s + Number(r.total_price || 0), 0);
  const ongoingSum = filtered
    .filter(r => r.status === 'Aktif' || r.status === 'Menunggu Konfirmasi')
    .reduce((s, r) => s + Number(r.total_price || 0), 0);

  document.getElementById('rekapTotalOmzet').textContent = formatRupiah(totalGross);
  document.getElementById('rekapSelesaiOmzet').textContent = formatRupiah(completedSum);
  document.getElementById('rekapBerjalanOmzet').textContent = formatRupiah(ongoingSum);
  document.getElementById('rekapJumlahTransaksi').textContent = `${filtered.length} Transaksi`;

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">Tidak ada data transaksi pada periode/filter ini.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((r, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${escapeHtml(r.start_date)}</td>
      <td>
        <div class="fw-semibold">${escapeHtml(r.customer_name)}</div>
        <small class="text-muted">${escapeHtml(r.customer_phone)}</small>
      </td>
      <td>${escapeHtml(r.motor_name || '-')} <small class="text-muted">(${escapeHtml(r.plate_number || '')})</small></td>
      <td>${Number(r.days)} hari</td>
      <td>${statusBadgeHtml(r.status)}</td>
      <td class="text-end fw-bold">${formatRupiah(r.total_price)}</td>
    </tr>
  `).join('');
}

function exportRekapCSV() {
  const filterMonth = document.getElementById('rekapFilterMonth')?.value || '';
  const filterStatus = document.getElementById('rekapFilterStatus')?.value || 'Semua';

  const filtered = state.rentals.filter(r => {
    const matchMonth = !filterMonth || String(r.start_date || '').startsWith(filterMonth);
    const matchStatus = filterStatus === 'Semua'
      ? r.status !== 'Dibatalkan'
      : r.status === filterStatus;
    return matchMonth && matchStatus;
  });

  const rows = [
    ['No', 'Tanggal Mulai', 'Nama Pelanggan', 'No HP', 'Unit Motor', 'Plat Nomor', 'Durasi (Hari)', 'Status', 'Total Biaya (Rp)']
  ];
  filtered.forEach((r, idx) => {
    rows.push([
      idx + 1,
      r.start_date,
      r.customer_name,
      r.customer_phone,
      r.motor_name || '',
      r.plate_number || '',
      r.days,
      r.status,
      r.total_price
    ]);
  });

  const csvContent = rows.map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rekap-pendapatan-rentcap-${filterMonth || 'semua'}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

document.addEventListener('DOMContentLoaded', () => {
  loadDashboardData();
});
