(function () {
  const {
    fetchOrders,
    formatRupiah,
    getCurrentUser,
    getWishlist,
    loginUser,
    logoutUser,
    registerUser,
    searchMenu,
    updateProfile
  } = window.JRC.api;

  // LOGIN / SIGNUP PAGE
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const authError = document.getElementById('authError');

  if (loginForm && signupForm) {
    const params = new URLSearchParams(window.location.search);
    const redirectTarget = params.get('redirect') || '';

    document.querySelectorAll('.auth-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.authMode;
        document.querySelectorAll('.auth-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
        loginForm.classList.toggle('is-active', mode === 'login');
        signupForm.classList.toggle('is-active', mode === 'signup');
        if (authError) authError.textContent = '';
      });
    });

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (authError) authError.textContent = '';
      const fd = new FormData(loginForm);
      try {
        const res = await loginUser(fd.get('email'), fd.get('password'));
        if (res.user.role === 'admin') {
          window.location.href = redirectTarget === 'admin.html' || !redirectTarget ? 'admin.html' : redirectTarget;
        } else {
          window.location.href = redirectTarget && redirectTarget !== 'admin.html' ? redirectTarget : 'account.html';
        }
      } catch (err) {
        if (authError) authError.textContent = err.message || 'Gagal masuk.';
      }
    });

    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (authError) authError.textContent = '';
      const fd = new FormData(signupForm);
      try {
        await registerUser({
          firstName: fd.get('firstName'),
          lastName: fd.get('lastName'),
          email: fd.get('email'),
          password: fd.get('password')
        });
        window.location.href = redirectTarget && redirectTarget !== 'admin.html' ? redirectTarget : 'account.html';
      } catch (err) {
        if (authError) authError.textContent = err.message || 'Gagal mendaftar.';
      }
    });
  }

  // CUSTOMER ACCOUNT PAGE
  const accountMain = document.getElementById('accountMain');
  if (accountMain) {
    let user = getCurrentUser();
    if (!user) {
      window.location.href = 'login.html?redirect=account.html';
      return;
    }

    function syncProfileHeader(u) {
      const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || 'Pelanggan';
      const initials = `${(u.first_name || 'P')[0]}${(u.last_name || u.first_name || 'J')[0]}`.toUpperCase();
      const pts = Number(u.points || 0);

      document.getElementById('memberAvatar').textContent = initials;
      document.getElementById('memberName').textContent = fullName;
      document.getElementById('memberEmail').textContent = u.email || '-';
      document.getElementById('memberTier').textContent = `${u.role === 'admin' ? 'Admin' : 'Member'} · ${pts.toLocaleString('id-ID')} poin`;
      document.getElementById('accountGreeting').textContent = `Selamat datang, ${u.first_name || 'Pelanggan'}.`;
      document.getElementById('statPoints').textContent = pts.toLocaleString('id-ID');

      const loyaltyTitle = document.getElementById('loyaltyBannerTitle');
      if (loyaltyTitle) {
        loyaltyTitle.textContent = pts > 0
          ? `Anda memiliki ${pts.toLocaleString('id-ID')} poin loyalitas`
          : 'Mulai kumpulkan poin loyalitas dari pesanan pertama Anda';
      }
    }

    function activateAccountTab(tabId) {
      document.querySelectorAll('.account-nav__btn[data-account-tab]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.accountTab === tabId);
      });
      document.querySelectorAll('.account-panel').forEach((p) => {
        p.classList.toggle('is-active', p.id === tabId);
      });
    }

    document.querySelectorAll('.account-nav__btn[data-account-tab]').forEach((btn) => {
      btn.addEventListener('click', () => activateAccountTab(btn.dataset.accountTab));
    });
    document.querySelectorAll('[data-jump-acc-tab]').forEach((btn) => {
      btn.addEventListener('click', () => activateAccountTab(btn.dataset.jumpAccTab));
    });

    syncProfileHeader(user);

    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
      profileForm.querySelector('[name="firstName"]').value = user.first_name || '';
      profileForm.querySelector('[name="lastName"]').value = user.last_name || '';
      profileForm.querySelector('[name="email"]').value = user.email || '';
      profileForm.querySelector('[name="phone"]').value = user.phone || '';

      profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(profileForm);
        try {
          const res = await updateProfile({
            firstName: fd.get('firstName'),
            lastName: fd.get('lastName'),
            phone: fd.get('phone')
          });
          if (res.user) {
            user = res.user;
            syncProfileHeader(user);
          }
          window.JRC.toast?.('Profil berhasil diperbarui');
        } catch (err) {
          window.JRC.toast?.(err.message || 'Gagal memperbarui profil');
        }
      });
    }

    document.getElementById('logoutBtn')?.addEventListener('click', () => {
      logoutUser();
      window.location.href = 'login.html';
    });

    Promise.all([fetchOrders(true), searchMenu('')]).then(([ordersRes, menuRes]) => {
      const orders = ordersRes.orders || [];
      const active = orders.find((o) => o.status !== 'completed' && o.status !== 'cancelled') || null;
      const wishlistIds = getWishlist();
      const favItems = (menuRes.items || []).filter((i) => wishlistIds.has(i.id));

      document.getElementById('statActive').textContent = String(orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled').length);
      document.getElementById('statOrders').textContent = String(orders.length);
      document.getElementById('statFavs').textContent = String(favItems.length);
      document.getElementById('navOrderCount').textContent = String(orders.length);
      document.getElementById('navFavCount').textContent = String(favItems.length);

      const activeLink = document.getElementById('activeOrderLink');
      if (active) {
        document.getElementById('activeOrderTitle').textContent = `Pesanan #${active.order_code}`;
        document.getElementById('activeOrderSub').textContent = `${active.items?.length || 1} item · Status: ${active.status}`;
        if (activeLink) {
          activeLink.href = `order-tracking.html?order=${encodeURIComponent(active.order_code)}`;
          activeLink.style.display = 'inline-flex';
        }
      } else {
        document.getElementById('activeOrderTitle').textContent = 'Belum ada pesanan aktif';
        document.getElementById('activeOrderSub').textContent = 'Pesanan yang Anda buat akan tampil status terbarunya di sini.';
        if (activeLink) activeLink.style.display = 'none';
      }

      const renderOrdersList = (targetId, limit) => {
        const el = document.getElementById(targetId);
        if (!el) return;
        const slice = limit ? orders.slice(0, limit) : orders;
        el.innerHTML =
          slice.length === 0
            ? '<p style="font-size:0.84rem;color:var(--jrc-ink-muted);margin:0;">Belum ada pesanan.</p>'
            : slice
                .map(
                  (o) => `
          <div class="account-list-row">
            <div>
              <div style="font-weight:700;font-size:0.86rem;">#${o.order_code}</div>
              <div style="font-size:0.75rem;color:var(--jrc-ink-muted);">${o.items?.[0]?.item_name || 'Pesanan JRC'} · ${o.status}</div>
            </div>
            <a href="order-tracking.html?order=${encodeURIComponent(o.order_code)}" class="tnum" style="color:var(--jrc-spice);font-weight:700;font-size:0.85rem;">${formatRupiah(o.total_idr)}</a>
          </div>
        `
                )
                .join('');
      };

      const renderFavsList = (targetId, limit) => {
        const el = document.getElementById(targetId);
        if (!el) return;
        const slice = limit ? favItems.slice(0, limit) : favItems;
        el.innerHTML =
          slice.length === 0
            ? '<p style="font-size:0.84rem;color:var(--jrc-ink-muted);margin:0;">Belum ada menu favorit tersimpan.</p>'
            : slice
                .map(
                  (m) => `
            <div class="account-list-row">
              <div style="display:flex;align-items:center;gap:10px;">
                <img src="${m.image_url}" alt="${m.name}" style="width:42px;height:42px;border-radius:8px;object-fit:cover;" />
                <div>
                  <div style="font-weight:700;font-size:0.86rem;">${m.name}</div>
                  <div style="font-size:0.75rem;color:var(--jrc-ink-muted);">★ ${m.rating || 4.8}</div>
                </div>
              </div>
              <a href="menu-detail.html?slug=${encodeURIComponent(m.slug)}" class="tnum" style="font-weight:700;font-size:0.84rem;">${formatRupiah(m.price_idr)}</a>
            </div>
          `
                )
                .join('');
      };

      renderOrdersList('accountRecentOrders', 4);
      renderOrdersList('accountAllOrders', 0);
      renderFavsList('accountFavDishes', 4);
      renderFavsList('accountAllFavs', 0);
    });
  }
})();
