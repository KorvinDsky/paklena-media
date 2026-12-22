// ==========================================================================
// paklena — Конфигурация приёма заявок и подписок (без собственного сервера)
// ==========================================================================
// Как подключить внешнюю отправку позже:
// 1. Telegram-бот: поставьте mode: "telegram" и заполните botToken + chatId.
// 2. Google Таблица (Apps Script): поставьте mode: "webhook" и вставьте URL веб-приложения.
// 3. E-mail (Formspree): поставьте mode: "formspree" и вставьте endpoint вида https://formspree.io/f/xxxx.
// В режиме "local" заявки сохраняются в localStorage браузера (ключ storageKey).

window.PAKLENA_CONFIG = {
  mode: "local", // "local" | "telegram" | "webhook" | "formspree"
  storageKey: "paklena_submissions_v1",
  contentUrl: "./content.json",

  telegram: {
    botToken: "",
    chatId: ""
  },

  webhook: {
    url: ""
  },

  formspree: {
    endpoint: ""
  }
};
