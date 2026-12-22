// ==========================================================================
// paklena — Интерактивная логика работающего медиа:
// загрузка content.json (с fallback на data.js), фильтры, калькулятор ВТО,
// запись на МК, заказ изделий и подписка с поддержкой config.js + localStorage
// ==========================================================================

let PAKLENA_STATE = {
  data: null,
  activeRubric: "Все"
};

document.addEventListener("DOMContentLoaded", async () => {
  await loadSiteContent();

  renderRubricFilters();
  renderArticles("Все");
  renderDeskNotes();
  renderTutorials();
  renderWorkshops();
  renderProducts();
  renderSlidesGallery();
  recalcGauge();

  // Check URL hash on load
  const hash = window.location.hash.replace("#", "");
  if (["journal", "tutorials", "workshops", "collections", "about"].includes(hash)) {
    switchMainView(hash);
  }
});

// Загрузка контента из content.json (работает на GitHub Pages / HTTP-сервере),
// с автоматическим fallback на window.PAKLENA_DATA при открытии через file://
async function loadSiteContent() {
  const cfg = window.PAKLENA_CONFIG || {};
  const url = cfg.contentUrl || "./content.json";
  try {
    const res = await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    PAKLENA_STATE.data = await res.json();
  } catch (err) {
    console.warn("Не удалось загрузить content.json, используется резервный data.js:", err.message);
    PAKLENA_STATE.data = window.PAKLENA_DATA || {
      articles: [],
      deskNotes: [],
      tutorials: [],
      workshops: [],
      products: [],
      originalSlides: []
    };
  }
}

function getSiteData() {
  return PAKLENA_STATE.data || window.PAKLENA_DATA || {};
}

// Переключение основных разделов сайта
function switchMainView(viewName) {
  const views = ["journal", "tutorials", "workshops", "collections", "about"];
  views.forEach((v) => {
    const el = document.getElementById(`view-${v}`);
    if (el) {
      el.style.display = v === viewName ? "block" : "none";
    }
  });

  document.querySelectorAll(".main-nav .nav-link").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-view") === viewName);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Динамический рендер кнопок-фильтров рубрик с актуальным счётчиком статей
function renderRubricFilters() {
  const container = document.getElementById("rubric-filter-container");
  if (!container) return;

  const articles = getSiteData().articles || [];
  const defaultRubrics = [
    "Дневник мастерской",
    "Разговор с мастером",
    "Процесс",
    "Материалы",
    "Фотоистория",
    "Едиториал"
  ];
  const dynamicRubrics = Array.from(new Set([
    ...defaultRubrics,
    ...articles.map((a) => a.rubric).filter(Boolean)
  ]));

  const pills = [
    `<button class="rubric-pill ${PAKLENA_STATE.activeRubric === "Все" ? "active" : ""}" onclick="filterArticles('Все', this)">Все материалы (${articles.length})</button>`,
    ...dynamicRubrics.map((r) => {
      const active = PAKLENA_STATE.activeRubric === r ? "active" : "";
      const escaped = escapeHtmlAttr(r);
      return `<button class="rubric-pill ${active}" onclick="filterArticles('${escaped}', this)">${escapeHtml(r)}</button>`;
    })
  ];

  container.innerHTML = pills.join("");
}

// Рендер карточек статей журнала
function renderArticles(rubricFilter) {
  const container = document.getElementById("articles-grid-container");
  if (!container) return;

  PAKLENA_STATE.activeRubric = rubricFilter;
  const articles = getSiteData().articles || [];
  const list = rubricFilter === "Все"
    ? articles
    : articles.filter((a) => a.rubric === rubricFilter);

  if (list.length === 0) {
    container.innerHTML = `<p style="color: var(--text-muted); padding: 24px 0;">В этой рубрике пока нет материалов.</p>`;
    return;
  }

  container.innerHTML = list.map((art) => `
    <article class="article-card" onclick="openArticleModal('${escapeHtmlAttr(art.id)}')">
      <div class="article-card__img-wrap">
        <img src="${art.image}" alt="${escapeHtmlAttr(art.title)}" loading="lazy" />
        <div class="article-card__badges">
          <span class="badge-rubric">${escapeHtml(art.rubric)}</span>
        </div>
      </div>
      <div class="article-card__body">
        <div class="article-card__date">
          <span>${escapeHtml(art.date)} • ${escapeHtml(art.format || "Статья")}</span>
          <span>⏱ ${escapeHtml(art.readTime || "5 мин")}</span>
        </div>
        <h3 class="article-card__title">${escapeHtml(art.title)}</h3>
        <p class="article-card__excerpt">${escapeHtml(art.excerpt)}</p>
        <div class="article-card__footer">
          <span>${escapeHtml(art.author || "Текст и фото: Лена")}</span>
          <span>Читать материал →</span>
        </div>
      </div>
    </article>
  `).join("");
}

function filterArticles(rubric, btnEl) {
  document.querySelectorAll("#rubric-filter-container .rubric-pill").forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  renderArticles(rubric);
}

// Рендер блока «Заметки с рабочего стола» из content.json
function renderDeskNotes() {
  const container = document.getElementById("desk-notes-list");
  if (!container) return;

  const notes = getSiteData().deskNotes || [];
  if (notes.length === 0) {
    container.innerHTML = `<p style="font-size: 13.5px; color: var(--text-muted);">Новые заметки с рабочего стола появятся здесь совсем скоро.</p>`;
    return;
  }

  container.innerHTML = notes.map((n) => `
    <div class="desk-note-item">
      <span class="desk-note-date">${escapeHtml(n.date)}</span>
      <div>
        <strong>${escapeHtml(n.title)}</strong>
        <p style="font-size: 13.5px; color: var(--text-charcoal); margin-top: 3px;">${escapeHtml(n.text)}</p>
      </div>
    </div>
  `).join("");
}

// Открытие полного текста статьи
function openArticleModal(articleId) {
  const articles = getSiteData().articles || [];
  const art = articles.find((a) => a.id === articleId);
  if (!art) return;

  const modalBody = document.getElementById("modal-body-content");
  modalBody.innerHTML = `
    <div style="margin-bottom: 16px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
      <span class="issue-pill">${escapeHtml(art.rubric)}</span>
      <span style="font-size: 13px; color: var(--text-muted);">${escapeHtml(art.format || "Статья")}</span>
    </div>
    <h1 style="font-family: var(--font-serif); font-size: 38px; line-height: 1.15; margin-bottom: 12px;">${escapeHtml(art.title)}</h1>
    <div style="font-size: 13.5px; color: var(--text-muted); margin-bottom: 20px; display: flex; gap: 14px; flex-wrap: wrap;">
      <span>${escapeHtml(art.date)}</span>
      <span>•</span>
      <span>${escapeHtml(art.author || "Текст и фото: Лена")}</span>
      <span>•</span>
      <span>Время чтения: ${escapeHtml(art.readTime || "5 мин")}</span>
    </div>
    <div style="border-radius: 14px; overflow: hidden; max-height: 380px; margin-bottom: 24px; border: 1px solid var(--border-warm);">
      <img src="${art.image}" alt="${escapeHtmlAttr(art.title)}" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
    </div>
    <div class="article-reader-content">
      ${art.contentHtml}
    </div>
  `;
  openModal();
}

// Рендер раздела «Учимся вязать»
function renderTutorials() {
  const container = document.getElementById("tutorials-list-container");
  if (!container) return;

  const tutorials = getSiteData().tutorials || [];
  container.innerHTML = tutorials.map((tut) => `
    <div class="workshop-card" style="margin-bottom: 28px;">
      <div class="workshop-card__img">
        <img src="${tut.image}" alt="${escapeHtmlAttr(tut.title)}" loading="lazy" />
      </div>
      <div style="display: flex; flex-direction: column; justify-content: space-between; gap: 14px;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
            <span class="issue-pill">${escapeHtml(tut.level)}</span>
            <span class="flow-state-pill state--published">ПРОВЕРЕНО МАСТЕРОМ НА ОБРАЗЦЕ</span>
          </div>
          <h2 style="font-family: var(--font-serif); font-size: 32px; margin: 10px 0 6px;">${escapeHtml(tut.title)}</h2>
          <p style="font-size: 14.5px; color: var(--text-charcoal); margin-bottom: 12px;">${escapeHtml(tut.summary)}</p>

          <div style="background: var(--bg-paper); border: 1px solid var(--border-warm); border-radius: 10px; padding: 14px 18px; margin-bottom: 14px;">
            <strong style="font-size: 13px; color: var(--moss-dark);">🧰 Что понадобится для практики:</strong>
            <ul class="flow-node__list" style="margin-top: 6px;">
              ${tut.tools.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}
            </ul>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 14px;">
            ${tut.steps.map((s) => `
              <div style="background: var(--bg-oat); border: 1px solid var(--border-warm); border-radius: 10px; padding: 12px 14px;">
                <div style="font-weight: 700; font-size: 13px; color: var(--moss-dark); margin-bottom: 4px;">${escapeHtml(s.step)}</div>
                <div style="font-size: 13px; color: var(--text-charcoal); line-height: 1.5;">${escapeHtml(s.text)}</div>
              </div>
            `).join("")}
          </div>

          <div style="background: var(--bg-sage-soft); border: 1px solid var(--border-sage); border-radius: 10px; padding: 12px 16px;">
            <strong style="font-size: 12.5px; text-transform: uppercase; color: var(--moss-dark);">Частые ошибки и как их исправить:</strong>
            <ul class="flow-node__list" style="margin-top: 4px;">
              ${tut.troubleshooting.map((tr) => `<li><strong>${escapeHtml(tr.problem)}:</strong> ${escapeHtml(tr.solution)}</li>`).join("")}
            </ul>
          </div>
        </div>
      </div>
    </div>
  `).join("");
}

// Интерактивный калькулятор плотности образца ВТО
function recalcGauge() {
  const beforeEl = document.getElementById("calc-st-before");
  const afterEl = document.getElementById("calc-st-after");
  const widthEl = document.getElementById("calc-target-cm");
  const outEl = document.getElementById("calc-result-text");
  if (!beforeEl || !afterEl || !widthEl || !outEl) return;

  const before = parseFloat(beforeEl.value) || 18;
  const after = parseFloat(afterEl.value) || 19.5;
  const widthCm = parseFloat(widthEl.value) || 28;

  const stitchesPerCm = after / 10;
  const totalStitches = Math.round(stitchesPerCm * widthCm) + 2; // +2 кромочные
  const shrinkagePct = (((after - before) / before) * 100).toFixed(1);
  const sign = shrinkagePct >= 0 ? `+${shrinkagePct}% усадка` : `${shrinkagePct}% растяжение`;

  outEl.textContent = `${totalStitches} петель (${sign})`;
}

// Рендер раздела «Мастер-классы»
function renderWorkshops() {
  const container = document.getElementById("workshops-list-container");
  if (!container) return;

  const workshops = getSiteData().workshops || [];
  container.innerHTML = workshops.map((ws) => `
    <div class="workshop-card">
      <div class="workshop-card__img">
        <img src="${ws.image}" alt="${escapeHtmlAttr(ws.title)}" loading="lazy" />
      </div>
      <div style="display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
            <span class="issue-pill">${escapeHtml(ws.badge)}</span>
            <span style="font-family: var(--font-serif); font-size: 28px; font-weight: 700; color: var(--moss-dark);">${escapeHtml(ws.price)}</span>
          </div>
          <h2 style="font-family: var(--font-serif); font-size: 32px; margin: 8px 0;">${escapeHtml(ws.title)}</h2>
          <p style="font-size: 14.5px; color: var(--text-charcoal);">${escapeHtml(ws.description)}</p>

          <div class="workshop-meta-strip">
            <span class="meta-chip">📅 ${escapeHtml(ws.date)}</span>
            <span class="meta-chip">⏱ ${escapeHtml(ws.duration)}</span>
            <span class="meta-chip">👥 ${escapeHtml(ws.groupSize)}</span>
            <span class="meta-chip">🧶 ${escapeHtml(ws.materials)}</span>
          </div>

          <div style="background: var(--bg-paper); border: 1px solid var(--border-warm); border-radius: 10px; padding: 12px 16px; margin-top: 10px;">
            <strong style="font-size: 13px; color: var(--text-ink);">Программа встречи по шагам:</strong>
            <ul class="flow-node__list">
              ${ws.agenda.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
            </ul>
          </div>
        </div>

        <div style="margin-top: 18px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
          <span style="font-size: 12.5px; color: var(--text-muted);">📍 ${escapeHtml(ws.location)}</span>
          <button class="btn-primary" onclick="openBookingModal('${escapeHtmlAttr(ws.id)}')">Записаться на мастер-класс →</button>
        </div>
      </div>
    </div>
  `).join("");
}

// Модальное окно записи на мастер-класс
function openBookingModal(wsId) {
  const workshops = getSiteData().workshops || [];
  const ws = workshops.find((w) => w.id === wsId);
  if (!ws) return;

  const modalBody = document.getElementById("modal-body-content");
  modalBody.innerHTML = `
    <span class="issue-pill">Запись на мастер-класс paklena</span>
    <h2 style="font-family: var(--font-serif); font-size: 34px; margin: 10px 0 6px;">${escapeHtml(ws.title)}</h2>
    <p style="font-size: 14px; color: var(--text-muted); margin-bottom: 18px;">
      ${escapeHtml(ws.date)} • ${escapeHtml(ws.duration)} • Стоимость: <strong>${escapeHtml(ws.price)}</strong> (все материалы включены)
    </p>
    <form onsubmit="submitWorkshopBooking(event, '${escapeHtmlAttr(ws.id)}')" style="display: flex; flex-direction: column; gap: 14px;">
      <div>
        <label style="font-size: 13px; font-weight: 600; display: block; margin-bottom: 4px;">Ваше имя:</label>
        <input type="text" name="name" required placeholder="Например, Мария" class="newsletter-input" style="width: 100%; border-radius: 10px;" />
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
        <div>
          <label style="font-size: 13px; font-weight: 600; display: block; margin-bottom: 4px;">Телефон или Telegram:</label>
          <input type="text" name="contact" required placeholder="+7 (999) ... или @username" class="newsletter-input" style="width: 100%; border-radius: 10px;" />
        </div>
        <div>
          <label style="font-size: 13px; font-weight: 600; display: block; margin-bottom: 4px;">Количество мест:</label>
          <select name="seats" class="newsletter-input" style="width: 100%; border-radius: 10px;">
            <option value="1">1 место (${escapeHtml(ws.price)})</option>
            <option value="2">2 места — приду с подругой</option>
          </select>
        </div>
      </div>
      <div>
        <label style="font-size: 13px; font-weight: 600; display: block; margin-bottom: 4px;">Ваш опыт в вязании и вопрос мастеру (необязательно):</label>
        <textarea name="comment" rows="3" placeholder="Держала спицы в детстве / хочу уточнить про выбор цвета..." class="newsletter-input" style="width: 100%; border-radius: 10px;"></textarea>
      </div>
      <label style="font-size: 12.5px; color: var(--text-charcoal); display: flex; gap: 8px; align-items: flex-start; background: var(--bg-sage-soft); padding: 12px 14px; border-radius: 10px; border: 1px solid var(--border-sage);">
        <input type="checkbox" required checked style="margin-top: 3px;" />
        <span>
          <strong>Защита данных paklena:</strong> Ваши контактные данные используются исключительно для связи с мастером и подтверждения места на мастер-классе и не передаются третьим лицам.
        </span>
      </label>
      <button type="submit" class="btn-primary" style="justify-content: center; padding: 13px;">Подтвердить бронь места в группе</button>
    </form>
    <div id="booking-confirm-msg" style="display: none; margin-top: 16px; background: #E5EFE7; border: 1px solid #9DC0A4; color: #265331; padding: 14px 18px; border-radius: 10px; font-size: 14px;"></div>
  `;
  openModal();
}

async function submitWorkshopBooking(e, wsId) {
  e.preventDefault();
  const form = e.target;
  const ws = (getSiteData().workshops || []).find((w) => w.id === wsId);
  const wsTitle = ws ? ws.title : wsId;
  const payload = {
    workshopId: wsId,
    workshopTitle: wsTitle,
    name: form.name.value.trim(),
    contact: form.contact.value.trim(),
    seats: form.seats.value,
    comment: form.comment.value.trim()
  };

  const result = await submitLead("workshop_booking", payload);
  const msg = document.getElementById("booking-confirm-msg");
  if (msg) {
    msg.style.display = "block";
    msg.innerHTML = `✅ <strong>Заявка на «${escapeHtml(wsTitle)}» принята!</strong> (${escapeHtml(result.deliveryNote)}) Мастер Лена свяжется с вами для подтверждения места.`;
  }
  form.reset();
}

// Рендер раздела «Коллекции»
function renderProducts() {
  const container = document.getElementById("products-grid-container");
  if (!container) return;

  const products = getSiteData().products || [];
  container.innerHTML = products.map((prod) => `
    <div class="product-card">
      <div class="product-card__img">
        <img src="${prod.image}" alt="${escapeHtmlAttr(prod.name)}" loading="lazy" />
      </div>
      <div class="product-card__body">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span class="issue-pill">${escapeHtml(prod.collection)}</span>
          <span style="font-family: var(--font-serif); font-size: 26px; font-weight: 700; color: var(--moss-dark);">${escapeHtml(prod.price)}</span>
        </div>
        <h3 style="font-family: var(--font-serif); font-size: 28px;">${escapeHtml(prod.name)}</h3>
        <div style="font-size: 12.5px; color: var(--state-published); font-weight: 600;">● ${escapeHtml(prod.availability)}</div>

        <table class="product-specs-table">
          <tbody>
            <tr>
              <th>Состав пряжи</th>
              <td>${escapeHtml(prod.composition)}</td>
            </tr>
            <tr>
              <th>Размеры (после ВТО)</th>
              <td>${escapeHtml(prod.dimensions)}</td>
            </tr>
            <tr>
              <th>Техника</th>
              <td>${escapeHtml(prod.technique)}</td>
            </tr>
            <tr>
              <th>Уход</th>
              <td>${escapeHtml(prod.care)}</td>
            </tr>
          </tbody>
        </table>

        <div style="display: flex; gap: 10px; margin-top: auto; padding-top: 8px;">
          <button class="btn-primary" style="flex: 1; justify-content: center;" onclick="openArticleModal('${escapeHtmlAttr(prod.linkedArticleId)}')">История создания вещи</button>
          <button class="btn-secondary" onclick="openOrderModal('${escapeHtmlAttr(prod.id)}')">Заказать</button>
        </div>
      </div>
    </div>
  `).join("");
}

// Модальное окно заказа изделия из коллекции (вместо системного alert)
function openOrderModal(prodId) {
  const products = getSiteData().products || [];
  const prod = products.find((p) => p.id === prodId);
  if (!prod) return;

  const modalBody = document.getElementById("modal-body-content");
  modalBody.innerHTML = `
    <span class="issue-pill">${escapeHtml(prod.collection)}</span>
    <h2 style="font-family: var(--font-serif); font-size: 34px; margin: 10px 0 6px;">Заказ: ${escapeHtml(prod.name)}</h2>
    <p style="font-size: 14px; color: var(--text-muted); margin-bottom: 18px;">
      Стоимость: <strong>${escapeHtml(prod.price)}</strong> • ${escapeHtml(prod.availability)}
    </p>
    <form onsubmit="submitProductOrder(event, '${escapeHtmlAttr(prod.id)}')" style="display: flex; flex-direction: column; gap: 14px;">
      <div>
        <label style="font-size: 13px; font-weight: 600; display: block; margin-bottom: 4px;">Ваше имя:</label>
        <input type="text" name="name" required placeholder="Например, Анна" class="newsletter-input" style="width: 100%; border-radius: 10px;" />
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
        <div>
          <label style="font-size: 13px; font-weight: 600; display: block; margin-bottom: 4px;">Telegram или телефон:</label>
          <input type="text" name="contact" required placeholder="@username или +7 (999) ..." class="newsletter-input" style="width: 100%; border-radius: 10px;" />
        </div>
        <div>
          <label style="font-size: 13px; font-weight: 600; display: block; margin-bottom: 4px;">Город доставки:</label>
          <input type="text" name="city" placeholder="Москва / Ташкент / другой" class="newsletter-input" style="width: 100%; border-radius: 10px;" />
        </div>
      </div>
      <div>
        <label style="font-size: 13px; font-weight: 600; display: block; margin-bottom: 4px;">Пожелания к заказу (оттенок, упаковка, сроки):</label>
        <textarea name="comment" rows="3" placeholder="Хочу уточнить оттенок или подарочную упаковку..." class="newsletter-input" style="width: 100%; border-radius: 10px;"></textarea>
      </div>
      <button type="submit" class="btn-primary" style="justify-content: center; padding: 13px;">Отправить запрос мастеру</button>
    </form>
    <div id="order-confirm-msg" style="display: none; margin-top: 16px; background: #E5EFE7; border: 1px solid #9DC0A4; color: #265331; padding: 14px 18px; border-radius: 10px; font-size: 14px;"></div>
  `;
  openModal();
}

async function submitProductOrder(e, prodId) {
  e.preventDefault();
  const form = e.target;
  const prod = (getSiteData().products || []).find((p) => p.id === prodId);
  const prodName = prod ? prod.name : prodId;
  const payload = {
    productId: prodId,
    productName: prodName,
    price: prod ? prod.price : "",
    name: form.name.value.trim(),
    contact: form.contact.value.trim(),
    city: form.city.value.trim(),
    comment: form.comment.value.trim()
  };

  const result = await submitLead("product_order", payload);
  const msg = document.getElementById("order-confirm-msg");
  if (msg) {
    msg.style.display = "block";
    msg.innerHTML = `✅ <strong>Запрос на «${escapeHtml(prodName)}» сохранён!</strong> (${escapeHtml(result.deliveryNote)}) Мастер Лена напишет вам для согласования деталей.`;
  }
  form.reset();
}

// Рендер галереи архивных материалов в разделе «О мастерской»
function renderSlidesGallery() {
  const container = document.getElementById("slides-gallery-container");
  if (!container) return;

  const slides = getSiteData().originalSlides || [];
  container.innerHTML = slides.map((s, idx) => `
    <div class="slide-thumb" onclick="openSlideModal(${idx})">
      <img src="${s.img}" alt="${escapeHtmlAttr(s.title)}" loading="lazy" />
      <div class="slide-thumb__caption">
        <span class="badge-rubric" style="margin-right: 6px;">${escapeHtml(s.hw || "Архив")}</span>
        <strong>${escapeHtml(s.title)}</strong>
      </div>
    </div>
  `).join("");
}

function openSlideModal(idx) {
  const slides = getSiteData().originalSlides || [];
  const slide = slides[idx];
  if (!slide) return;
  const modalBody = document.getElementById("modal-body-content");
  modalBody.innerHTML = `
    <span class="issue-pill">${escapeHtml(slide.hw || "Архив мастерской")}</span>
    <h2 style="font-family: var(--font-serif); font-size: 28px; margin: 10px 0 16px;">${escapeHtml(slide.title)}</h2>
    <div style="border-radius: 12px; overflow: hidden; border: 1px solid var(--border-warm);">
      <img src="${slide.img}" alt="${escapeHtmlAttr(slide.title)}" style="width: 100%; height: auto; display: block;" />
    </div>
  `;
  openModal();
}

// Подписка на ежемесячную рассылку «Письма из студии»
async function handleNewsletterSubmit(e) {
  e.preventDefault();
  const input = e.target.querySelector('input[type="email"]');
  const email = input ? input.value.trim() : "";
  const result = await submitLead("newsletter", { email });

  const statusEl = document.getElementById("newsletter-status");
  if (statusEl) {
    statusEl.style.display = "block";
    statusEl.textContent = `✓ Вы подписаны на «Письма из студии»! (${result.deliveryNote}) Ближайший выпуск — 1-го числа месяца в 10:00 МСК.`;
  }
  e.target.reset();
}

// Единый обработчик заявок: всегда сохраняет в localStorage +
// отправляет в Telegram / Google Apps Script / Formspree, если настроено в config.js
async function submitLead(type, payload) {
  const cfg = window.PAKLENA_CONFIG || { mode: "local", storageKey: "paklena_submissions_v1" };
  const record = {
    id: `pkl_${Date.now()}`,
    type,
    createdAt: new Date().toISOString(),
    ...payload
  };

  // 1. Локальное резервное сохранение в браузере
  try {
    const key = cfg.storageKey || "paklena_submissions_v1";
    const existing = JSON.parse(localStorage.getItem(key) || "[]");
    existing.unshift(record);
    localStorage.setItem(key, JSON.stringify(existing.slice(0, 100)));
  } catch (err) {
    console.warn("localStorage недоступен:", err);
  }

  // 2. Внешняя отправка по выбранному режиму из config.js
  try {
    if (cfg.mode === "telegram" && cfg.telegram && cfg.telegram.botToken && cfg.telegram.chatId) {
      const text = formatTelegramLead(record);
      await fetch(`https://api.telegram.org/bot${cfg.telegram.botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: cfg.telegram.chatId, text })
      });
      return { ok: true, deliveryNote: "отправлено в Telegram" };
    }

    if (cfg.mode === "webhook" && cfg.webhook && cfg.webhook.url) {
      await fetch(cfg.webhook.url, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record)
      });
      return { ok: true, deliveryNote: "отправлено на вебхук" };
    }

    if (cfg.mode === "formspree" && cfg.formspree && cfg.formspree.endpoint) {
      await fetch(cfg.formspree.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(record)
      });
      return { ok: true, deliveryNote: "отправлено на e-mail" };
    }
  } catch (err) {
    console.warn("Ошибка внешней отправки, заявка сохранена локально:", err);
    return { ok: true, deliveryNote: "сохранено локально" };
  }

  return { ok: true, deliveryNote: "сохранено локально" };
}

function formatTelegramLead(rec) {
  const labels = {
    newsletter: "📩 Новая подписка на «Письма из студии»",
    workshop_booking: "🎟️ Новая запись на мастер-класс",
    product_order: "👜 Новый запрос на изделие"
  };
  const header = labels[rec.type] || "Заявка с сайта paklena";
  const lines = Object.entries(rec)
    .filter(([k, v]) => !["id", "type", "createdAt"].includes(k) && v)
    .map(([k, v]) => `• ${k}: ${v}`);
  return `${header}\n${lines.join("\n")}`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeHtmlAttr(str) {
  return escapeHtml(str).replace(/'/g, "&#39;");
}

function openModal() {
  const m = document.getElementById("main-modal");
  if (m) m.classList.add("open");
}

function closeModal() {
  const m = document.getElementById("main-modal");
  if (m) m.classList.remove("open");
}

function closeModalOnBg(e) {
  if (e.target.id === "main-modal") {
    closeModal();
  }
}
