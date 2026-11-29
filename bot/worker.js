// TopGameHub Telegram boti (Cloudflare Worker, webhook rejimi).
// O'yinlar ro'yxati saytning index.html faylidan olinadi (bot/games.json deploy paytida avtomatik yasaladi):
// saytga o'yin qo'shilsa, bot GitHub Actions orqali o'zi yangilanadi.
import catalog from "./games.json" with { type: "json" };

const CATS = {
  all: { emoji: "🎮", uz: "Barcha o'yinlar", ru: "Все игры", en: "All games" },
  racing: { emoji: "🏎", uz: "Poyga", ru: "Гонки", en: "Racing" },
  action: { emoji: "🔫", uz: "Ekshn / Shuter", ru: "Экшен / Шутер", en: "Action / Shooter" },
  sport: { emoji: "🥊", uz: "Sport / Jangari", ru: "Спорт / Файтинг", en: "Sport / Fighting" }
};

const T = {
  uz: {
    welcome: "👋 <b>TopGameHub</b>ga xush kelibsiz!\n\nKompyuter o'yinlarini brauzerda, yuklamasdan o'ynang. Toifani tanlang yoki o'yin nomini yozing.",
    catalog: "📚 Katalog", search: "🔍 Qidirish", site: "🌐 Sayt", back: "⬅️ Orqaga", menu: "🏠 Menyu",
    play: "▶️ O'ynash", pickCat: "Toifani tanlang:", page: "Sahifa",
    searchHint: "🔍 O'yin nomini yozing, masalan: <i>tekken</i>",
    notFound: "😕 Hech narsa topilmadi. Boshqa nom bilan urinib ko'ring.",
    found: "Topildi:", heavy: "⚡ Kuchli telefon kerak", pc: "💻 Kompyuterda yaxshiroq ishlaydi",
    thirdParty: "Havola uchinchi tomon saytiga olib boradi.",
    empty: "Katalog hozir yuklanmadi. Birozdan keyin qayta urinib ko'ring.",
    help: "Buyruqlar:\n/start — menyu\n/catalog — katalog\n/search — qidirish"
  },
  ru: {
    welcome: "👋 Добро пожаловать в <b>TopGameHub</b>!\n\nИграйте в компьютерные игры в браузере, без установки. Выберите категорию или напишите название игры.",
    catalog: "📚 Каталог", search: "🔍 Поиск", site: "🌐 Сайт", back: "⬅️ Назад", menu: "🏠 Меню",
    play: "▶️ Играть", pickCat: "Выберите категорию:", page: "Страница",
    searchHint: "🔍 Напишите название игры, например: <i>tekken</i>",
    notFound: "😕 Ничего не найдено. Попробуйте другое название.",
    found: "Найдено:", heavy: "⚡ Нужен мощный телефон", pc: "💻 Лучше играть на компьютере",
    thirdParty: "Ссылка ведёт на сторонний сайт.",
    empty: "Каталог сейчас не загрузился. Попробуйте чуть позже.",
    help: "Команды:\n/start — меню\n/catalog — каталог\n/search — поиск"
  },
  en: {
    welcome: "👋 Welcome to <b>TopGameHub</b>!\n\nPlay PC games in your browser, no install. Pick a category or type a game name.",
    catalog: "📚 Catalog", search: "🔍 Search", site: "🌐 Website", back: "⬅️ Back", menu: "🏠 Menu",
    play: "▶️ Play", pickCat: "Pick a category:", page: "Page",
    searchHint: "🔍 Type a game name, for example: <i>tekken</i>",
    notFound: "😕 Nothing found. Try another name.",
    found: "Found:", heavy: "⚡ Needs a powerful phone", pc: "💻 Best played on a computer",
    thirdParty: "The link opens a third-party site.",
    empty: "The catalog did not load. Please try again shortly.",
    help: "Commands:\n/start — menu\n/catalog — catalog\n/search — search"
  }
};

const PAGE_SIZE = 6;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pickLang = (code) => {
  const c = String(code || "").toLowerCase();
  return c.startsWith("uz") ? "uz" : c.startsWith("ru") ? "ru" : "en";
};

export async function tg(env, method, body) {
  const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw new Error(`${method}: ${data.description || res.status}`);
  return data.result;
}

async function loadCatalog(env) {
  return { site: env.SITE_URL || catalog.site, games: catalog.games };
}

// ---------- Ekranlar ----------
function mainMenu(l, site) {
  return {
    text: T[l].welcome,
    markup: {
      inline_keyboard: [
        [{ text: T[l].catalog, callback_data: `c:${l}:all:0` }, { text: T[l].search, callback_data: `s:${l}` }],
        [{ text: T[l].site, web_app: { url: site } }],
        [
          { text: "🇺🇿 UZ", callback_data: "m:uz" },
          { text: "🇷🇺 RU", callback_data: "m:ru" },
          { text: "🇬🇧 EN", callback_data: "m:en" }
        ]
      ]
    }
  };
}

function categoryScreen(l, games, cat, page) {
  const list = cat === "all" ? games : games.filter((g) => g.cat === cat);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const p = Math.min(Math.max(page, 0), pages - 1);
  const rows = list.slice(p * PAGE_SIZE, p * PAGE_SIZE + PAGE_SIZE).map((g) => [
    { text: `${(CATS[g.cat] || CATS.all).emoji} ${g.title}`, callback_data: `g:${l}:${g.id}:${cat}:${p}` }
  ]);
  const nav = [];
  if (p > 0) nav.push({ text: "‹", callback_data: `c:${l}:${cat}:${p - 1}` });
  if (pages > 1) nav.push({ text: `${p + 1}/${pages}`, callback_data: "noop" });
  if (p < pages - 1) nav.push({ text: "›", callback_data: `c:${l}:${cat}:${p + 1}` });
  if (nav.length) rows.push(nav);
  const cats = ["all", "racing", "action", "sport"].map((k) => ({
    text: (k === cat ? "• " : "") + CATS[k].emoji,
    callback_data: `c:${l}:${k}:0`
  }));
  rows.push(cats);
  rows.push([{ text: T[l].menu, callback_data: `m:${l}` }]);
  const title = `${CATS[cat].emoji} <b>${esc(CATS[cat][l])}</b> · ${list.length}`;
  return { text: `${title}\n${T[l].pickCat}`, markup: { inline_keyboard: rows } };
}

function gameCard(l, g, backCat, backPage) {
  const lines = [`<b>${esc(g.title)}</b>`, esc((g.tag && (g.tag[l] || g.tag.en)) || "")];
  if (g.heavy) lines.push("", T[l].heavy);
  lines.push(T[l].pc);
  if (g.warn) lines.push("", `⚠️ ${esc(g.warn[l] || g.warn.en)}`);
  else lines.push("", `<i>${T[l].thirdParty}</i>`);
  return {
    text: lines.join("\n"),
    img: g.img,
    markup: {
      inline_keyboard: [
        [{ text: T[l].play, url: g.url }],
        [{ text: T[l].back, callback_data: `c:${l}:${backCat}:${backPage}` }, { text: T[l].menu, callback_data: `m:${l}` }]
      ]
    }
  };
}

function searchResults(l, games, query) {
  const q = query.trim().toLowerCase();
  const hits = games.filter((g) => g.title.toLowerCase().includes(q)).slice(0, 8);
  if (!hits.length) {
    return { text: T[l].notFound, markup: { inline_keyboard: [[{ text: T[l].menu, callback_data: `m:${l}` }]] } };
  }
  const rows = hits.map((g) => [{ text: `${(CATS[g.cat] || CATS.all).emoji} ${g.title}`, callback_data: `g:${l}:${g.id}:all:0` }]);
  rows.push([{ text: T[l].menu, callback_data: `m:${l}` }]);
  return { text: T[l].found, markup: { inline_keyboard: rows } };
}

// ---------- Yuborish ----------
async function show(env, chatId, screen) {
  if (screen.img) {
    try {
      await tg(env, "sendPhoto", {
        chat_id: chatId, photo: screen.img, caption: screen.text,
        parse_mode: "HTML", reply_markup: screen.markup
      });
      return;
    } catch {
      /* rasm yuklanmasa, matn bilan yuboramiz */
    }
  }
  await tg(env, "sendMessage", {
    chat_id: chatId, text: screen.text, parse_mode: "HTML",
    reply_markup: screen.markup, link_preview_options: { is_disabled: true }
  });
}

async function onCallback(env, cq) {
  const data = String(cq.data || "");
  const chatId = cq.message && cq.message.chat.id;
  await tg(env, "answerCallbackQuery", { callback_query_id: cq.id }).catch(() => {});
  if (!chatId || data === "noop") return;

  const [kind, l0, a, b, c] = data.split(":");
  const l = T[l0] ? l0 : pickLang(cq.from && cq.from.language_code);
  const { site, games } = await loadCatalog(env);

  let screen;
  if (kind === "m") screen = mainMenu(l, site);
  else if (kind === "s") screen = { text: T[l].searchHint, markup: { inline_keyboard: [[{ text: T[l].menu, callback_data: `m:${l}` }]] } };
  else if (kind === "c") screen = games.length ? categoryScreen(l, games, CATS[a] ? a : "all", parseInt(b, 10) || 0) : { text: T[l].empty };
  else if (kind === "g") {
    const g = games.find((x) => x.id === a);
    screen = g ? gameCard(l, g, CATS[b] ? b : "all", parseInt(c, 10) || 0) : categoryScreen(l, games, "all", 0);
  } else return;

  // Eski xabarni olib tashlab, yangisini yuboramiz (rasmli va matnli xabarlar orasida o'tish uchun)
  await tg(env, "deleteMessage", { chat_id: chatId, message_id: cq.message.message_id }).catch(() => {});
  await show(env, chatId, screen);
}

async function onMessage(env, msg) {
  const chatId = msg.chat.id;
  const text = (msg.text || "").trim();
  if (!text) return;
  const l = pickLang(msg.from && msg.from.language_code);
  const { site, games } = await loadCatalog(env);

  if (/^\/start\b/.test(text) || /^\/menu\b/.test(text)) return show(env, chatId, mainMenu(l, site));
  if (/^\/catalog\b/.test(text)) return show(env, chatId, games.length ? categoryScreen(l, games, "all", 0) : { text: T[l].empty });
  if (/^\/search\b/.test(text)) return show(env, chatId, { text: T[l].searchHint });
  if (/^\/help\b/.test(text)) return show(env, chatId, { text: T[l].help });
  if (text.startsWith("/")) return show(env, chatId, { text: T[l].help });
  return show(env, chatId, games.length ? searchResults(l, games, text) : { text: T[l].empty });
}

export async function handleUpdate(env, update) {
  if (update.callback_query) return onCallback(env, update.callback_query);
  if (update.message) return onMessage(env, update.message);
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== "POST") return new Response("TopGameHub bot ishlayapti");
    if (!env.WEBHOOK_SECRET || request.headers.get("x-telegram-bot-api-secret-token") !== env.WEBHOOK_SECRET) {
      return new Response("forbidden", { status: 401 });
    }
    let update;
    try {
      update = await request.json();
    } catch {
      return new Response("bad request", { status: 400 });
    }
    // Telegram'ga darhol 200 qaytaramiz (qayta yuborishni oldini oladi), ishni fonda bajaramiz
    ctx.waitUntil(handleUpdate(env, update).catch((e) => console.error("update xatosi:", e.message)));
    return new Response("ok");
  }
};
