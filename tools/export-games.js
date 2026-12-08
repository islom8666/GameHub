#!/usr/bin/env node
// index.html ichidagi o'yinlar bazasidan bot/games.json yasaydi (Telegram bot deploy paytida shuni o'z ichiga oladi).
// Ishlatish: node tools/export-games.js
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const SITE = "https://topgamehub.uz";
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

const start = html.indexOf("const GAMES_DB = {");
const end = html.indexOf("\n    };", start);
if (start === -1 || end === -1) throw new Error("GAMES_DB topilmadi");
const db = vm.runInNewContext("(" + html.slice(start + "const GAMES_DB = ".length, end + 6) + ")");

const hubStart = html.indexOf("const HUB_GAMES = [");
const hubEnd = html.indexOf("];", hubStart);
if (hubStart === -1 || hubEnd === -1) throw new Error("HUB_GAMES topilmadi");
const order = [...html.slice(hubStart, hubEnd).matchAll(/GAMES_DB\.(\w+)/g)].map((m) => m[1]);

const abs = (u) => (!u ? "" : /^https?:\/\//.test(u) ? u : `${SITE}/${u.replace(/^\//, "")}`);

const games = order
  .map((key) => db[key])
  .filter((g) => g && g.url) // havolasiz o'yin botda ko'rsatilmaydi
  .map((g) => ({
    id: g.id,
    title: g.title,
    cat: g.cat,
    url: g.url,
    img: abs(g.img),
    heavy: !!g.heavy,
    gfx: !!g.gfx,
    tag: g.tag,
    ...(g.warn ? { warn: g.warn } : {})
  }));

const out = JSON.stringify({ site: SITE, games }, null, 2) + "\n";
const file = path.join(root, "bot", "games.json");
if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== out) fs.writeFileSync(file, out);
console.log(`bot/games.json: ${games.length} ta o'yin`);
