function showAuthAlert(msg, type = 'danger') {
  const el = document.getElementById('authAlert');
  if (!el) return;
  el.className = `alert alert-${type} py-2 small`;
  el.textContent = msg;
  el.classList.remove('d-none');
}

function fillDemoLogin(role) {
  const emailEl = document.getElementById('loginEmail');
  const passEl = document.getElementById('loginPassword');
  if (!emailEl || !passEl) return;

  if (role === 'owner') {
    emailEl.value = 'owner@rentcap.id';
    passEl.value = 'Owner123!';
  } else {
    emailEl.value = 'pelanggan@rentcap.id';
    passEl.value = 'Pelanggan123!';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Handler halaman login.html -> php/login.php
  const loginForm = document.getElementById('loginPageForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSubmitLogin');
      btn.disabled = true;

      try {
        const res = await fetch('php/login.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: document.getElementById('loginEmail').value.trim(),
            password: document.getElementById('loginPassword').value
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Gagal login.');
        }
        showAuthAlert(data.message || 'Login berhasil! Mengalihkan...', 'success');
        setTimeout(() => {
          window.location.href = 'index.html';
        }, 600);
      } catch (err) {
        showAuthAlert(err.message, 'danger');
        btn.disabled = false;
      }
    });
  }

  // Handler halaman regist.html -> php/regist.php
  const registForm = document.getElementById('registPageForm');
  if (registForm) {
    registForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSubmitRegist');
      btn.disabled = true;

      try {
        const res = await fetch('php/regist.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: document.getElementById('regName').value.trim(),
            email: document.getElementById('regEmail').value.trim(),
            phone: document.getElementById('regPhone').value.trim(),
            password: document.getElementById('regPassword').value
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Pendaftaran gagal.');
        }
        showAuthAlert(data.message || 'Pendaftaran berhasil! Mengalihkan...', 'success');
        setTimeout(() => {
          window.location.href = 'index.html';
        }, 600);
      } catch (err) {
        showAuthAlert(err.message, 'danger');
        btn.disabled = false;
      }
    });
  }
});
