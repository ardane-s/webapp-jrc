(function () {
  const {
    formatRupiah,
    getDisplayPrice,
    getStrikePrice,
    getWishlist,
    searchMenu,
    subscribeNewsletter,
    toggleWishlist,
    updateCartItem
  } = window.JRC.api;

  // 1. Hero Search
  const heroForm = document.getElementById('heroSearchForm');
  const heroInput = document.getElementById('heroSearchInput');
  const heroResults = document.getElementById('heroSearchResults');

  if (heroForm && heroInput && heroResults) {
    let timer = null;
    const showResults = async (query) => {
      const { items = [], source } = await searchMenu(query);
      heroResults.innerHTML = `<div class="search-results__meta">Menu (${source === 'postgresql' ? 'PostgreSQL' : 'Preview'})</div>`;
      if (items.length === 0) {
        heroResults.innerHTML += '<div class="search-results__empty">Menu tidak ditemukan.</div>';
      } else {
        items.slice(0, 4).forEach((item) => {
          const row = document.createElement('div');
          row.className = 'search-results__item';
          row.innerHTML = `
            <a href="menu-detail.html?slug=${encodeURIComponent(item.slug)}">
              <div class="search-results__title">${item.name}</div>
              <div class="search-results__price tnum">${formatRupiah(getDisplayPrice(item))}</div>
            </a>
          `;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'search-results__add';
          btn.textContent = '+ Keranjang';
          btn.addEventListener('click', async () => {
            try {
              await updateCartItem(item.id, 1);
              window.JRC.toast?.(`${item.name} ditambahkan`);
            } catch (err) {
              window.JRC.toast?.(err.message);
            }
          });
          row.appendChild(btn);
          heroResults.appendChild(row);
        });
      }
      heroResults.classList.add('is-open');
    };

    heroInput.addEventListener('input', (e) => {
      clearTimeout(timer);
      if (!e.target.value.trim()) {
        heroResults.classList.remove('is-open');
        return;
      }
      timer = setTimeout(() => showResults(e.target.value), 160);
    });
    heroForm.addEventListener('submit', (e) => {
      e.preventDefault();
      showResults(heroInput.value);
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#heroSearchWrap')) heroResults.classList.remove('is-open');
    });

    // Typing placeholder animation on Hero Search Bar
    const typingPhrases = [
      'Cari "Roti Canai Original"...',
      'Cari "Roti Canai Mozzarela"...',
      'Cari "Roti Canai Choco Crunchy"...',
      'Cari "Roti Canai Kari"...',
      'Cari "Teh Tarik Juragan"...'
    ];
    let phraseIdx = 0;
    let charIdx = 0;
    let deleting = false;
    let typingPaused = false;

    heroInput.addEventListener('focus', () => {
      typingPaused = true;
      heroInput.placeholder = 'Mau pesan roti canai apa hari ini?';
    });
    heroInput.addEventListener('blur', () => {
      if (!heroInput.value.trim()) typingPaused = false;
    });

    const stepTyping = () => {
      if (!typingPaused && document.activeElement !== heroInput && !heroInput.value.trim()) {
        const current = typingPhrases[phraseIdx];
        if (!deleting) {
          charIdx += 1;
          heroInput.placeholder = current.slice(0, charIdx) + '|';
          if (charIdx >= current.length) {
            deleting = true;
            setTimeout(stepTyping, 1400);
            return;
          }
          setTimeout(stepTyping, 62);
          return;
        }
        charIdx -= 1;
        heroInput.placeholder = charIdx > 0 ? current.slice(0, charIdx) + '|' : 'Cari menu Juragan Roti Canai...';
        if (charIdx <= 0) {
          deleting = false;
          phraseIdx = (phraseIdx + 1) % typingPhrases.length;
          setTimeout(stepTyping, 420);
          return;
        }
        setTimeout(stepTyping, 34);
        return;
      }
      setTimeout(stepTyping, 500);
    };
    setTimeout(stepTyping, 500);
  }

  // 2. Shared Dish Card Renderer (Used identically for both Flash Sale & Menu Populer)
  function buildProductCard(item, idx, wishlist, isFlashSection = false) {
    const liked = wishlist.has(item.id);
    const activePrice = getDisplayPrice(item);
    const oldPrice = getStrikePrice(item);
    const discountPct = oldPrice > activePrice ? Math.round((1 - activePrice / oldPrice) * 100) : 0;

    const badgeText = isFlashSection && discountPct > 0
      ? `Flash -${discountPct}%`
      : item.badge || '';

    const card = document.createElement('article');
    card.className = 'dish-card';
    card.innerHTML = `
      <div class="dish-card__media">
        <a href="menu-detail.html?slug=${encodeURIComponent(item.slug)}">
          <img class="dish-card__img" src="${item.image_url}" alt="${item.name}" loading="lazy" />
        </a>
        ${badgeText ? `<span class="dish-card__badge">${badgeText}</span>` : ''}
        <button type="button" class="dish-card__wish ${liked ? 'is-liked' : ''}" aria-label="Favorit ${item.name}">
          ${liked ? '♥' : '♡'}
        </button>
      </div>
      <h3 class="dish-card__title">
        <a href="menu-detail.html?slug=${encodeURIComponent(item.slug)}">${item.name}</a>
      </h3>
      <div class="dish-card__meta">
        <span class="dish-card__stars">★ ${item.rating || 4.8}</span>
        <span>(${item.review_count || 42}) · ${isFlashSection ? `Sisa ${item.stock_qty} porsi` : `${item.prep_minutes || 12} mnt`}</span>
      </div>
      <p class="dish-card__desc">${item.description}</p>
      <div class="dish-card__footer">
        <div class="dish-card__price-stack">
          ${oldPrice > activePrice ? `<span class="dish-card__price-old tnum">${formatRupiah(oldPrice)}</span>` : ''}
          <span class="dish-card__price tnum">${formatRupiah(activePrice)}</span>
        </div>
        <button type="button" class="dish-card__cta ${idx === 1 ? 'is-featured' : ''}">+ Keranjang</button>
      </div>
    `;

    card.querySelector('.dish-card__wish').addEventListener('click', (e) => {
      const nextSet = toggleWishlist(item.id);
      const isNowLiked = nextSet.has(item.id);
      e.currentTarget.classList.toggle('is-liked', isNowLiked);
      e.currentTarget.textContent = isNowLiked ? '♥' : '♡';
    });

    card.querySelector('.dish-card__cta').addEventListener('click', async () => {
      try {
        await updateCartItem(item.id, 1);
        window.JRC.toast?.(`${item.name} ditambahkan ke keranjang`);
        window.JRC.openCartDrawer?.();
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    return card;
  }

  // 3. Flash Sale Countdown + Unified Product Cards
  const flashTimerEl = document.getElementById('flashCountdown');
  if (flashTimerEl) {
    let remainingSec = 2 * 3600 + 45 * 60 + 19;
    const tick = () => {
      const h = String(Math.floor(remainingSec / 3600)).padStart(2, '0');
      const m = String(Math.floor((remainingSec % 3600) / 60)).padStart(2, '0');
      const s = String(remainingSec % 60).padStart(2, '0');
      flashTimerEl.textContent = `Berakhir dalam ${h}:${m}:${s}`;
      remainingSec = remainingSec > 0 ? remainingSec - 1 : 3 * 3600;
    };
    tick();
    setInterval(tick, 1000);
  }

  const flashSection = document.getElementById('flash-sale');
  const flashGrid = document.getElementById('flashSaleGrid');
  const categoryWrap = document.getElementById('categoryPreviewWrap');
  const categoryGrid = document.getElementById('categoryPreviewGrid');
  const categoryPreviewTitle = document.getElementById('categoryPreviewTitle');
  const categoryPreviewLink = document.getElementById('categoryPreviewLink');
  const popularSection = document.getElementById('menu');
  const dishesGrid = document.getElementById('popularDishesGrid');
  const prevBtn = document.getElementById('popularPrevBtn');
  const nextBtn = document.getElementById('popularNextBtn');
  const PAGE_SIZE = 4;

  let allItems = [];
  let flashItems = [];
  let flashOffset = 0;
  let activeCategory = 'canai-gurih';
  let activeKeywords = '';
  let activeCategoryLabel = 'Roti Canai Gurih';
  let offset = 0;

  function renderFlashSale() {
    if (!flashSection || !flashGrid) return;
    if (flashItems.length === 0) {
      flashSection.hidden = true;
      return;
    }
    flashSection.hidden = false;
    const wishlist = getWishlist();
    flashGrid.innerHTML = '';
    for (let i = 0; i < Math.min(4, flashItems.length); i += 1) {
      const item = flashItems[(flashOffset + i) % flashItems.length];
      flashGrid.appendChild(buildProductCard(item, i, wishlist, true));
    }
  }

  function renderCategoryPreview() {
    if (!categoryWrap || !categoryGrid) return;
    const kwList = activeKeywords
      ? activeKeywords.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean)
      : [];

    const filtered = allItems.filter((item) => {
      if (activeCategory && item.category_slug !== activeCategory) return false;
      if (kwList.length > 0) {
        const hay = `${item.name} ${item.description || ''}`.toLowerCase();
        return kwList.some((kw) => hay.includes(kw));
      }
      return true;
    });

    if (filtered.length === 0) {
      categoryWrap.hidden = true;
      return;
    }
    categoryWrap.hidden = false;
    const wishlist = getWishlist();
    if (categoryPreviewTitle) {
      categoryPreviewTitle.textContent = activeCategory || kwList.length > 0
        ? `Pilihan ${activeCategoryLabel}`
        : 'Pilihan Semua Menu';
    }
    categoryGrid.innerHTML = '';
    filtered.slice(0, 4).forEach((item, idx) => {
      categoryGrid.appendChild(buildProductCard(item, idx, wishlist, false));
    });
  }

  function renderDishes() {
    if (!popularSection || !dishesGrid) return;
    if (allItems.length === 0) {
      popularSection.hidden = true;
      return;
    }
    popularSection.hidden = false;
    const wishlist = getWishlist();
    const maxOffset = Math.max(0, allItems.length - PAGE_SIZE);
    offset = Math.min(offset, maxOffset);

    dishesGrid.innerHTML = '';
    allItems.slice(offset, offset + PAGE_SIZE).forEach((item, idx) => {
      dishesGrid.appendChild(buildProductCard(item, idx, wishlist, false));
    });

    if (prevBtn && nextBtn) {
      prevBtn.disabled = offset <= 0;
      nextBtn.disabled = offset >= maxOffset;
    }
  }

  searchMenu('').then(({ items = [] }) => {
    allItems = items;
    flashItems = items.filter((i) => i.is_flash_sale);
    renderFlashSale();
    renderCategoryPreview();
    renderDishes();
  });

  document.getElementById('flashPrevBtn')?.addEventListener('click', () => {
    if (flashItems.length > 0) {
      flashOffset = (flashOffset - 1 + flashItems.length) % flashItems.length;
      renderFlashSale();
    }
  });
  document.getElementById('flashNextBtn')?.addEventListener('click', () => {
    if (flashItems.length > 0) {
      flashOffset = (flashOffset + 1) % flashItems.length;
      renderFlashSale();
    }
  });

  prevBtn?.addEventListener('click', () => {
    offset = Math.max(0, offset - PAGE_SIZE);
    renderDishes();
  });
  nextBtn?.addEventListener('click', () => {
    offset += PAGE_SIZE;
    renderDishes();
  });

  document.querySelectorAll('.cat-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.cat-chip').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      activeCategory = chip.dataset.categorySlug || '';
      activeKeywords = chip.dataset.categoryKeywords || '';
      activeCategoryLabel = chip.querySelector('.cat-chip__label')?.textContent || 'Menu';
      renderCategoryPreview();
    });
  });

  document.querySelectorAll('.promo-card__btn[data-item-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await updateCartItem(Number(btn.dataset.itemId), 1);
        window.JRC.toast?.('Promo masuk keranjang');
        window.JRC.openCartDrawer?.();
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });
  });

  // 4. Testimonials pagination dots
  const FEEDBACK_PAGES = [
    [
      {
        initials: 'AR',
        name: 'Andi Pratama',
        text: 'Lapisan roti canainya renyah banget tapi tetap lembut di dalam. Kuah kari kambingnya kental dan rempahnya terasa autentik!',
        dish: 'assets/images/canai-kari-platter.svg'
      },
      {
        initials: 'SN',
        name: 'Siti Nurhaliza',
        text: 'Anak-anak suka banget Roti Canai Keju Susu, sementara saya favorit Canai Telur Bawang. Teh tariknya juga pas manisnya.',
        dish: 'assets/images/canai-manis.svg'
      },
      {
        initials: 'BP',
        name: 'Budi Prakoso',
        text: 'Pesan online cepat sampai dalam keadaan hangat. Jadi langganan sarapan akhir pekan bareng keluarga di rumah.',
        dish: 'assets/images/canai-telur.svg'
      }
    ],
    [
      {
        initials: 'DW',
        name: 'Dewi Lestari',
        text: 'Kari ayam kampungnya gurih tanpa bikin enek. Tempat makannya bersih dan pelayanan tim JRC ramah.',
        dish: 'assets/images/canai-kari-kambing.svg'
      },
      {
        initials: 'RF',
        name: 'Rizky Fajar',
        text: 'Promo Flash Sale-nya hemat banget tapi porsi roti canai tetap tebal dan bikin kenyang.',
        dish: 'assets/images/canai-stack.svg'
      },
      {
        initials: 'ML',
        name: 'Maya Larasati',
        text: 'Kombinasi Roti Canai Cokelat Pisang dan Teh Tarik Juragan paling cocok untuk sore hari.',
        dish: 'assets/images/teh-tarik-canai.svg'
      }
    ]
  ];

  const feedbackGrid = document.getElementById('feedbackGrid');
  const feedbackDots = document.querySelectorAll('.feedback-dot');
  feedbackDots.forEach((dot, idx) => {
    dot.addEventListener('click', () => {
      const page = FEEDBACK_PAGES[idx] || FEEDBACK_PAGES[0];
      if (!feedbackGrid) return;
      feedbackGrid.innerHTML = page
        .map(
          (item) => `
          <article class="feedback-card">
            <div>
              <div class="feedback-card__quote" aria-hidden="true">
                <svg width="24" height="20" viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M12 4H6C3.8 4 2 5.8 2 8v6c0 2.2 1.8 4 4 4h4v-6H6V8h6V4Zm16 0h-6c-2.2 0-4 1.8-4 4v6c0 2.2 1.8 4 4 4h4v-6h-4V8h6V4Z" />
                </svg>
              </div>
              <p class="feedback-card__text">${item.text}</p>
            </div>
            <div class="feedback-card__author">
              <span class="feedback-card__avatar">${item.initials}</span>
              <div>
                <div class="feedback-card__name">${item.name}</div>
                <div class="feedback-card__stars">★★★★★</div>
              </div>
            </div>
            <img class="feedback-card__dish" src="${item.dish}" alt="${item.name}" loading="lazy" />
          </article>
        `
        )
        .join('');
      feedbackDots.forEach((d, dIdx) => d.classList.toggle('is-active', dIdx === idx));
    });
  });

  // 5. Newsletter
  const subForm = document.getElementById('subscribeForm');
  const subEmail = document.getElementById('subscribeEmail');
  const subMsg = document.getElementById('subscribeFeedback');
  subForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await subscribeNewsletter(subEmail.value.trim());
    subMsg.textContent = `Terima kasih, ${res.email} terdaftar untuk info promo mingguan (${res.source === 'postgresql' ? 'PostgreSQL' : 'Preview'}).`;
    subForm.reset();
  });
})();
