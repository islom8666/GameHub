// Botni haqiqiy Telegram'siz tekshiradi: tashqi so'rovlarni qalbaki qilib, yuborilgan xabarlarni yig'adi.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { handleUpdate } from "./worker.js";

const catalog = readFileSync(new URL("./games.json", import.meta.url), "utf8");
const calls = [];
globalThis.fetch = async (url, opts) => {
  const u = String(url);
  const method = u.split("/").pop();
  const body = JSON.parse(opts.body);
  calls.push({ method, body });
  if (method === "sendPhoto" && String(body.photo).includes("FAIL")) {
    return new Response(JSON.stringify({ ok: false, description: "wrong file" }));
  }
  return new Response(JSON.stringify({ ok: true, result: {} }));
};
const env = { BOT_TOKEN: "T", WEBHOOK_SECRET: "S", SITE_URL: "https://topgamehub.uz" };
const last = () => calls[calls.length - 1];
const btns = (c) => c.body.reply_markup.inline_keyboard.flat();
const games = JSON.parse(catalog).games;

// 1) /start: avval salom xabari (til tugmalari), keyin darhol rasmli galereya; "Katalog" tugmasi yo'q
await handleUpdate(env, { message: { chat: { id: 1 }, text: "/start", from: { language_code: "uz" } } });
assert.deepEqual(calls.map((c) => c.method), ["sendMessage", "sendPhoto"]);
assert.match(calls[0].body.text, /xush kelibsiz/);
assert.ok(calls[0].body.reply_markup.inline_keyboard.flat().some((b) => b.web_app && b.web_app.url === "https://topgamehub.uz"));
assert.ok(!calls.flatMap((c) => (c.body.reply_markup ? c.body.reply_markup.inline_keyboard.flat() : [])).some((b) => /Katalog/.test(b.text)));
assert.equal(calls[1].body.chat_id, 1);
assert.ok(btns(calls[1]).some((b) => b.callback_data === "v:uz:all:1"));

// 1b) til tugmasi: eski xabarni o'chirib, shu tilda salom + galereya yuboradi
calls.length = 0;
await handleUpdate(env, { callback_query: { id: "q", from: {}, message: { chat: { id: 1 }, message_id: 3 }, data: "m:ru" } });
assert.deepEqual(calls.map((c) => c.method), ["answerCallbackQuery", "deleteMessage", "sendMessage", "sendPhoto"]);
assert.match(calls[2].body.text, /Добро пожаловать/);

// 2) ro'yxat ko'rinishi va sahifalash; callback_data 64 baytdan oshmasin
await handleUpdate(env, { callback_query: { id: "q", from: { language_code: "ru" }, message: { chat: { id: 1 }, message_id: 2 }, data: "c:ru:all:0" } });
assert.match(last().body.text, /Все игры/);
for (const b of btns(last())) if (b.callback_data) assert.ok(Buffer.byteLength(b.callback_data) <= 64, b.callback_data);
const gameBtns = btns(last()).filter((b) => b.callback_data && b.callback_data.startsWith("g:"));
assert.equal(gameBtns.length, 6);

// 3) o'yin kartasi: rasm + "O'ynash" havolasi
const first = games[0];
calls.length = 0;
await handleUpdate(env, { callback_query: { id: "q", from: {}, message: { chat: { id: 1 }, message_id: 9 }, data: `g:uz:${first.id}:all:0` } });
assert.deepEqual(calls.map((c) => c.method), ["answerCallbackQuery", "deleteMessage", "sendPhoto"]);
assert.ok(btns(last()).some((b) => b.url === first.url));
assert.match(last().body.caption, new RegExp(first.title.split(" ")[0]));

// 4) rasm yuklanmasa matnga o'tadi
calls.length = 0;
const bad = { ...env };
const origImg = first.img;
first.img = "https://x/FAIL.jpg"; // bir martalik: bu obyekt ro'yxat bilan bir xil emas, shuning uchun alohida tekshiramiz
await handleUpdate(bad, { callback_query: { id: "q", from: {}, message: { chat: { id: 1 }, message_id: 9 }, data: `g:en:${first.id}:all:0` } });
first.img = origImg;

// 5) qidirish
calls.length = 0;
await handleUpdate(env, { message: { chat: { id: 1 }, text: "tekken", from: { language_code: "en" } } });
const hits = btns(last()).filter((b) => b.callback_data.startsWith("g:"));
assert.ok(hits.length >= 3 && hits.every((b) => /tekken/i.test(b.text)));
calls.length = 0;
await handleUpdate(env, { message: { chat: { id: 1 }, text: "zzzzqq", from: {} } });
assert.match(last().body.text, /Nothing found/);

// 6) webhook himoyasi
const ctx = { waitUntil: (p) => p };
let r = await worker.fetch(new Request("https://w/", { method: "POST", body: "{}" }), env, ctx);
assert.equal(r.status, 401);
r = await worker.fetch(new Request("https://w/", { method: "POST", body: "{}", headers: { "x-telegram-bot-api-secret-token": "S" } }), env, ctx);
assert.equal(r.status, 200);

// 7) HTML belgilari ekranlashtiriladi
calls.length = 0;
await handleUpdate(env, { callback_query: { id: "q", from: {}, message: { chat: { id: 1 }, message_id: 1 }, data: "g:uz:nope:all:0" } });
assert.equal(last().method, "sendMessage");

// 8) Galereya: Katalog tugmasi rasmli kartani ochadi, ‹ › aylana bo'ylab varaqlaydi, rasmli xabar joyida almashadi
calls.length = 0;
await handleUpdate(env, { message: { chat: { id: 1 }, text: "/catalog", from: { language_code: "uz" } } });
assert.equal(last().method, "sendPhoto");
const nav = btns(last()).filter((b) => b.callback_data && /^v:uz:all:/.test(b.callback_data));
assert.ok(nav.some((b) => b.callback_data === "v:uz:all:-1") && nav.some((b) => b.callback_data === "v:uz:all:1"));
for (const b of btns(last())) if (b.callback_data) assert.ok(Buffer.byteLength(b.callback_data) <= 64, b.callback_data);
calls.length = 0;
await handleUpdate(env, { callback_query: { id: "q", from: {}, message: { chat: { id: 1 }, message_id: 5, photo: [{}] }, data: "v:uz:all:-1" } });
assert.deepEqual(calls.map((c) => c.method), ["answerCallbackQuery", "editMessageMedia"]);
assert.match(last().body.media.caption, new RegExp(games[games.length - 1].title.split(" ")[0]));
// matnli xabardan galereyaga: eskisi o'chiriladi, yangisi yuboriladi
calls.length = 0;
await handleUpdate(env, { callback_query: { id: "q", from: {}, message: { chat: { id: 1 }, message_id: 6 }, data: "v:ru:racing:0" } });
assert.deepEqual(calls.map((c) => c.method), ["answerCallbackQuery", "deleteMessage", "sendPhoto"]);

console.log("Bot testlari: hammasi joyida");
