// Pulls the full Al Makhazen (Khaldeh branch) catalog and writes public/data/makhazen.json
// Zero dependencies. Node 20+.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const API = process.env.MAKHAZEN_API || 'https://minimapi.weevi.com';
const OUT = process.env.OUT || 'public/data/makhazen.json';
const COUNTRY = 246, BRANCH = 288, LANG = 3, TAKE = 100, DELAY = 250;
const H = { applicationId: '117', accept: 'application/json', 'user-agent': 'family-grocery-budget/1.0 (personal use; daily refresh)' };
const PROMO = new Set(['Offers & Promotions', 'Weekly Offers', 'Promotion']);

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(path, tries = 4) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(API + path, { headers: H });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { last = e; await sleep(1000 * (i + 1)); }
  }
  throw new Error(`${path.slice(0, 90)}... failed: ${last.message}`);
}

const q = `countryId=${COUNTRY}&languageId=${LANG}&branchId=${BRANCH}&orderchannel=1&returnasstring=false&isWebsite=true`;
const stat = await get(`/api/ekomcategories/md_GetStaticData?${q}`);
const cats = stat.staticData.data[`country_${COUNTRY}`].primaryLang.categories.Data.map(c => ({ id: c.id, title: c.title }));
console.log(`${cats.length} top-level categories`);

const bySku = new Map();
for (const c of cats) {
  for (let skip = 0; ; skip += TAKE) {
    const j = await get(`/api/ekomcategories/md_GetStaticData?countryId=${COUNTRY}&languageId=${LANG}&apitype=litebycriteria&searchKey=categories&branchId=${BRANCH}&orderchannel=1&searchValue=${c.id}&skip=${skip}&take=${TAKE}&returnasstring=false&preventcaching=true&isWebsite=true`);
    for (const p of j.products || []) if (!bySku.has(p.sku)) bySku.set(p.sku, p);
    await sleep(DELAY);
    if (!j.hasLoadMore || !(j.products || []).length) break;
  }
  console.log(`  ${c.title}: total unique so far ${bySku.size}`);
}

// previous snapshot (for price-change tracking)
let prev = null;
try { prev = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
const old = new Map((prev?.items || []).map(r => [r[0], r]));
const today = new Date().toISOString().slice(0, 10);

const items = [];
for (const p of bySku.values()) {
  if (!p.available) continue;
  const price = +p.finalPrice;
  if (!(price > 0)) continue;
  const was = +p.price > price ? +p.price : 0;
  const cl = String(p.categories || '').split(',').map(s => s.trim()).filter(Boolean);
  const cat = cl.filter(s => !PROMO.has(s)).slice(0, 2).join(' › ');
  const promo = cl.some(s => PROMO.has(s)) ? 1 : 0;
  const row = [p.sku, p.title, price, was, cat, promo, 0, ''];
  const o = old.get(p.sku);
  if (o) {
    if (Math.abs(o[2] - price) > 0.004) { row[6] = o[2]; row[7] = today; }
    else if (o[6]) { row[6] = o[6]; row[7] = o[7] || ''; }
  }
  items.push(row);
}

// sanity guards: never overwrite good data with a broken pull
if (items.length < 3000) throw new Error(`Only ${items.length} items, refusing to write`);
if (prev && items.length < prev.items.length * 0.7) throw new Error(`Item count fell from ${prev.items.length} to ${items.length}, refusing to write`);

const sameAsBefore = prev && JSON.stringify(prev.items) === JSON.stringify(items);
const out = { updatedAt: new Date().toISOString(), branch: 'Khaldeh', fx: prev?.fx || 89500, count: items.length, items };
if (sameAsBefore) { out.updatedAt = prev.updatedAt; console.log('No price changes.'); }
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(out));
const changed = items.filter(r => r[7] === today).length;
console.log(`Wrote ${items.length} items, ${changed} price changes today.`);
