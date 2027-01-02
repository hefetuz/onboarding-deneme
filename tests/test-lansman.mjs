// tests/test-lansman.mjs — ogren.html içindeki GERÇEK kodu çıkararak sınar. Dış bağımlılık yok.
// Çalıştır: node tests/test-lansman.mjs   (ya da: node --test tests/test-lansman.mjs)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'ogren.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const code = scripts.reduce((a, b) => (b.length > a.length ? b : a), '');

// Kaynaktan, süslü parantezleri sayarak bir fonksiyon/ifade bloğunu çıkarır (string ve şablonları atlar).
function block(startMarker) {
  const i = code.indexOf(startMarker);
  if (i < 0) throw new Error('bulunamadı: ' + startMarker);
  let depth = 0, j = i, q = null;
  for (; j < code.length; j++) {
    const c = code[j];
    if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) { j++; break; } }
  }
  return code.slice(i, j);
}
function statement(startMarker) { // tek satırlık const tanımı
  const i = code.indexOf(startMarker);
  if (i < 0) throw new Error('bulunamadı: ' + startMarker);
  return code.slice(i, code.indexOf('\n', i));
}

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }

// ─── Bağlantılar: üç başlangıç noktası dersBaslat kullanıyor ───
const line = marker => { const i = code.indexOf(marker); assert.ok(i >= 0, 'bulunamadı: ' + marker); return code.slice(i, code.indexOf('\n', i)); };
test('replayLesson dersBaslat kullanır', () => {
  const l = line('const replayLesson = ');
  assert.match(l, /dersBaslat\(id, git, 'ders\/yukleniyor'/);
  assert.doesNotMatch(l, /[^.\w]git\('ders\/yukleniyor'/);
});
test('yol ekranındaki basla dersBaslat kullanır', () => {
  const l = line('basla: (s, b, y, git) => { const H = yhS(s)');
  assert.match(l, /dersBaslat\(H\.oyna, git, 'ders\/yukleniyor'/);
});
test('ACIL (hedef === ders) dersBaslat kullanır', () => {
  const l = line('const ACIL=');
  assert.match(l, /dersBaslat\(ad,\(yer,o\)=>__A\.git\(yer,o\),'ders\/yukleniyor'/);
});
test('Harfler ekranındaki ders düğmesi dersBaslat kullanır', () => {
  assert.match(line('  ey: { hr: (s, b, y, git) => git('), /dersBaslat\(k, git, 'ders\/yukleniyor'/);
});
test('ısınma turundan çıkış cevapları işler ve yola döner', () => {
  assert.match(code, /if \(s\.isinma\) isinmaKaydet\(s\);\s*const hedef = s\.isinma\s*\? \(typeof yolHal === 'function' \? `yol\/\$\{yolHal\(\)\}` : 'yol'\)/);
});
test('OGR_VER 4 kalır', () => { assert.match(code, /const OGR_VER = 4,/); });

// ─── Gerçek fonksiyonları izole bağlamda çalıştır ───
const bayrakSatiri = statement('const AKILLI_IPUCU_BAYRAK =');
test('AKILLI_IPUCU_BAYRAK kaynakta varsayılan false', () => { assert.match(bayrakSatiri, /const AKILLI_IPUCU_BAYRAK = false;/); });
test('bayrak yanında dini onay yorumu var', () => {
  const i = code.indexOf('const AKILLI_IPUCU_BAYRAK =');
  assert.match(code.slice(i - 300, i), /kurrâ|ilahiyatçı/);
});

const hintSrc = [
  bayrakSatiri,
  block('const AKILLI_IPUCU_HARF = {'), ';',
  block('const AKILLI_IPUCU_KURAL = {'), ';',
  statement('const akilliMetin ='),
  statement('const akilliHarekesiz ='),
  block('function akilliTekFark('),
  statement('const akilliHarfCifti ='),
  block('function akilliHarfFarki('),
  statement('const AKILLI_UNLU ='),
  block('function akilliOkuIpucu('),
  block('function akilliIpucu('),
].join('\n');

function hintCtx(bayrakAcik) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(hintSrc.replace('const AKILLI_IPUCU_BAYRAK = false;', 'const AKILLI_IPUCU_BAYRAK = ' + (bayrakAcik ? 'true' : 'false') + ';') + '\nthis.akilliIpucu = akilliIpucu; this.HARF = AKILLI_IPUCU_HARF; this.KURAL = AKILLI_IPUCU_KURAL;', ctx);
  return ctx;
}
const kapali = hintCtx(false), acik = hintCtx(true);

test('30 ipucu metni tabloda (22 harf + 8 kural)', () => {
  assert.equal(Object.keys(acik.HARF).length, 22);
  assert.equal(Object.keys(acik.KURAL).length, 8);
});
test('bayrak kapalıyken ipucu dönmez', () => {
  const q = { tur: 'kart', op: ['م', 'ه'], dog: 0 };
  assert.equal(kapali.akilliIpucu({ sec: 1, kuy: ['x'] }, q), '');
});
test('kart: م/ه karışması ipucu verir', () => {
  const q = { tur: 'kart', op: ['م', 'ه', 'ن'], dog: 0 };
  assert.equal(acik.akilliIpucu({ sec: 1, kuy: ['x'] }, q), acik.HARF['مه']);
});
// Uygulamadaki gerçek biçim: [html, harf adı] ve html içinde soru metni
const nh = x => `<span class="nh " lang="ar" dir="rtl" style="--o:0.125em">${x}</span>`;
test('gerçek veri biçimi: html + harf adı olan şıklar eşleşir', () => {
  const q = { tur: 'kart', op: [[nh('ن'), 'Nun'], [nh('ت'), 'Te'], [nh('ث'), 'Se'], [nh('ب'), 'Be']], dog: 3 };
  assert.equal(acik.akilliIpucu({ sec: 0 }, q), acik.HARF['بن']);
  assert.equal(acik.akilliIpucu({ sec: 1 }, q), acik.HARF['بت']);
  assert.equal(acik.akilliIpucu({ sec: 2 }, q), acik.HARF['بث']);
  assert.equal(acik.akilliIpucu({ sec: 3 }, q), '');
});
test('gerçek veri biçimi: html içindeki soru metninde hemze, güneş harfi, şedde ve tenvin bulunur', () => {
  const K = acik.KURAL, o = (buy, op, dog, sec) => acik.akilliIpucu({ sec }, { tur: 'oku', buy: nh(buy), op: op.map(x => [x]), dog });
  assert.equal(o('إِلَٰه', ['elâh', 'ilâh', 'ilhâ'], 1, 0), K.hemzeYer);
  assert.equal(o('إِلَٰه', ['elâh', 'ilâh', 'ilhâ'], 1, 2), '');
  assert.equal(o('ٱلنَّاسِ', ['en-nâsü', 'en-nâsi', 'el-nâsi'], 1, 2), K.gunesLam);
  assert.equal(o('ٱلنَّاسِ', ['en-nâsü', 'en-nâsi', 'el-nâsi'], 1, 0), K.esreOtre);
  assert.equal(o('إِلَّا', ['ilâ', 'illâ', 'ellâ'], 1, 0), K.seddeSiz);
  assert.equal(o('هُدًى', ['hüden', 'hüdin', 'hüdâ'], 0, 2), K.tenvin);
  assert.equal(o('هُدًى', ['hüden', 'hüdin', 'hüdâ'], 0, 0), '');
});
test('anlam sorusunda (liste, bul) ipucu yok', () => {
  for (const tur of ['liste', 'bul']) assert.equal(acik.akilliIpucu({ sec: 0 }, { tur, op: [[nh('ب')], [nh('ت')]], dog: 1 }), '');
});
test('kart: tabloda olmayan çift boş döner', () => {
  const q = { tur: 'kart', op: ['م', 'ن'], dog: 0 };
  assert.equal(acik.akilliIpucu({ sec: 1, kuy: ['x'] }, q), '');
});
test('hece: tek harf farkı ب/ت verir', () => {
  const q = { tur: 'hece', hav: ['ت', 'ب', 'ا'], par: ['ب', 'ا'] };
  // öğrenci ت ا dizdi → tek fark ت/ب
  assert.equal(acik.akilliIpucu({ diz: [0, 2], kuy: ['x'] }, q), acik.HARF['بت']);
});
test('hece: doğru dizilimde ipucu yok, iki fark varsa yok', () => {
  const q = { tur: 'hece', hav: ['ت', 'ب', 'ث', 'ا'], par: ['ب', 'ا'] };
  assert.equal(acik.akilliIpucu({ diz: [1, 3], kuy: ['x'] }, q), '');
  assert.equal(acik.akilliIpucu({ diz: [0, 2], kuy: ['x'], sec: null }, q), '');
});
test('hece: harekeli havuz harfleri harekesiz karşılaştırılır', () => {
  const q = { tur: 'hece', hav: ['دَ', 'رَ'], par: ['دَ'] };
  assert.equal(acik.akilliIpucu({ diz: [1], kuy: ['x'] }, q), acik.HARF['در']);
});
const oku = (buy, op, dog, sec) => [{ sec, kuy: ['x'] }, { tur: 'oku', buy, op: op.map(x => [x]), dog }];
test('okuma: hareke sorusunda le → üstün/esre', () => {
  assert.equal(acik.akilliIpucu(...oku('لِ', ['le', 'li', 'lü'], 1, 0)), acik.KURAL.ustunEsre);
  assert.equal(acik.akilliIpucu(...oku('لِ', ['le', 'li', 'lü'], 1, 2)), acik.KURAL.esreOtre);
});
test('okuma: le / lâ → kısa/uzun', () => {
  assert.equal(acik.akilliIpucu(...oku('لَا', ['le', 'lâ', 'el'], 1, 0)), acik.KURAL.kisaUzun);
});
test('okuma: ilâ / illâ → şedde', () => {
  assert.equal(acik.akilliIpucu(...oku('إِلَّا', ['ilâ', 'illâ', 'ellâ'], 1, 0)), acik.KURAL.seddeSiz);
});
test('okuma: başka yerde geçen harf eşleşme sayılmaz (sıkı kural)', () => {
  // iki fark: anlam sorusu benzeri, e ve başka harf değişmiş
  assert.equal(acik.akilliIpucu(...oku('كِتَاب', ['kitap', 'kitâbî'], 1, 0)), '');
});
test('okuma: güneş harfi el- ile başlayan yanlış', () => {
  const q = { tur: 'oku', buy: 'ٱلنَّاسِ', op: [['en-nâs'], ['el-nâs']], dog: 0 };
  assert.equal(acik.akilliIpucu({ sec: 1, kuy: ['x'] }, q), acik.KURAL.gunesLam);
});
test('okuma: hemze altta e/i → hemze kuralı', () => {
  const q = { tur: 'oku', buy: 'إِلَٰه', op: [['elâh'], ['ilâh']], dog: 1 };
  assert.equal(acik.akilliIpucu({ sec: 0, kuy: ['x'] }, q), acik.KURAL.hemzeYer);
});
test('sec null ve hece değilse boş', () => {
  assert.equal(acik.akilliIpucu({ sec: null, kuy: ['x'] }, { tur: 'esles' }), '');
});

// ─── Tekrar kuralı: gerçek yanlisKaydet, bekleyenYanlislar, dersBaslat, isinmaBitir, dersDevam ───
function tekrarCtx(kart = {}, yarim = {}) {
  const src = [
    statement('const ISINMA_MAX ='),
    block('function yanlisKaydet('),
    code.slice(code.indexOf('const bekleyenYanlislar ='), code.indexOf('// Yeni dersi açar;')),
    block('function dersBaslat('),
    block('function isinmaKaydet('),
    block('function reviewKaydet('),
    block('function dersDevam(s, git) {'),
  ].join('\n');
  const calls = [], odul = [];
  const state = { v: 4, kart, yarim };
  const ctx = {
    SORU: new Proxy({}, { get: () => () => ({ tur: 'kart' }) }),
    DERS: { la: { u: 1, d: 1 }, lb: { u: 1, d: 2 }, sinav1: { sinav: 1 }, tekrar: {} },
    puansizMi: k => k === 'soyle1',
    ogrenState: () => state,
    saklaOgr: () => {},
    OGR_DAY: () => '2027-01-02',
    freshDersBas: ad => ({ ders: ad, kuy: [], lessonQ: [], ilkK: [], hatK: [] }),
    dersBas: ad => ({ ders: ad, taze: true }),
    validYarim: (id, r) => !!r,
    temizle: s => Object.assign(s, { faz: 'bos' }),
    saveLesson: () => {}, soyl: () => false, dinl: () => false,
    KB: { ders: ad => odul.push(ad) },
  };
  vm.createContext(ctx);
  vm.runInContext(src + '\nthis.api = { yanlisKaydet, bekleyenYanlislar, dersBaslat, isinmaKaydet, dersDevam };', ctx);
  const git = (yer, o) => calls.push({ yer, o });
  return { api: ctx.api, calls, odul, state, git };
}

test('yanlisKaydet puanlı soruyu kart olarak kaydeder, puansızı kaydetmez', () => {
  const c = tekrarCtx();
  c.api.yanlisKaydet('la', { u: 3, d: 7 });
  c.api.yanlisKaydet('soyle1');
  assert.equal(c.state.kart.la.wrong, true);
  assert.ok(c.state.kart.la.yanlisAt > 0);
  assert.equal(c.state.kart.la.u + '/' + c.state.kart.la.d, '3/7');
  assert.equal(c.state.kart.soyle1, undefined);
});
test('bekleyenYanlislar en fazla 3, en eski önce', () => {
  const kart = { a: { wrong: true, yanlisAt: 30 }, b: { wrong: true, yanlisAt: 10 }, c: { wrong: true, yanlisAt: 20 }, d: { wrong: true, yanlisAt: 40 }, e: { wrong: false, yanlisAt: 1 } };
  const c = tekrarCtx(kart);
  assert.deepEqual([...c.api.bekleyenYanlislar()], ['b', 'c', 'a']);
});
test('dersBaslat bekleyen yanlış varsa ısınmayı ders/tekrar rotasında açar ve asıl ders hedefini saklar', () => {
  const c = tekrarCtx({ b: { wrong: true, yanlisAt: 1 } });
  const durum = { ders: 'lb', yuk: 1, oto: 1, ilkG: true };
  c.api.dersBaslat('lb', c.git, 'ders/yukleniyor', { s: durum });
  assert.equal(c.calls[0].yer, 'ders/tekrar');
  const z = c.calls[0].o.s;
  assert.equal(z.review, 1);
  assert.equal(z.once, 1);
  assert.equal(z.isinma.yer, 'ders/yukleniyor');
  assert.deepEqual([...z.kuy], ['b']);
  assert.equal(z.isinma.s, durum);
});
test('dersBaslat bekleyen yoksa asıl dersi aynen açar', () => {
  const c = tekrarCtx();
  const o = { s: { ders: 'lb', yuk: 1 } };
  c.api.dersBaslat('lb', c.git, 'ders/yukleniyor', o);
  assert.equal(c.calls[0].yer, 'ders/yukleniyor');
  assert.equal(c.calls[0].o, o);
});
test('dersBaslat yarım derste ve sınavda ısınma açmaz', () => {
  const c = tekrarCtx({ b: { wrong: true, yanlisAt: 1 } }, { lb: { s: {} } });
  c.api.dersBaslat('lb', c.git, 'ders/yukleniyor', { s: {} });
  assert.equal(c.calls[0].yer, 'ders/yukleniyor');
  const d = tekrarCtx({ b: { wrong: true, yanlisAt: 1 } });
  d.api.dersBaslat('sinav1', d.git, 'ders/yukleniyor', { s: {} });
  assert.equal(d.calls[0].yer, 'ders/yukleniyor');
});
test('ısınma: doğru çıkar, yanlış kalır, tekrar sorulmaz, ödül verilmez, asıl ders açılır', () => {
  const c = tekrarCtx({ a: { wrong: true, yanlisAt: 1, n: 0 }, b: { wrong: true, yanlisAt: 2, n: 0 } });
  const ders = { ders: 'lb', yuk: 1, oto: 1 };
  c.api.dersBaslat('lb', c.git, 'ders/yukleniyor', { s: ders });
  const s = c.calls[0].o.s;
  s.faz = 'dogru'; c.api.dersDevam(s, c.git);
  assert.deepEqual([...s.kuy], ['b']);
  s.faz = 'yanlis'; s.ilkK = ['b']; s.hatK = ['b']; c.api.dersDevam(s, c.git);
  assert.equal(c.calls[1].yer, 'ders/yukleniyor');
  assert.equal(c.calls[1].o.s, ders);
  assert.equal(c.calls[1].o.geri, 1);
  assert.equal(c.state.kart.a.wrong, false);
  assert.equal(c.state.kart.b.wrong, true);
  assert.ok(c.state.kart.b.yanlisAt > 2);
  assert.deepEqual(c.odul, []);
  assert.deepEqual([...c.api.bekleyenYanlislar()], ['b']);
});
test('ısınmadan yarıda çıkınca yalnız cevaplananlar işlenir', () => {
  const c = tekrarCtx({ a: { wrong: true, yanlisAt: 1, n: 0 }, b: { wrong: true, yanlisAt: 2, n: 0 } });
  c.api.dersBaslat('lb', c.git, 'ders/yukleniyor', { s: {} });
  const s = c.calls[0].o.s;
  s.faz = 'dogru'; c.api.isinmaKaydet(s);
  assert.equal(c.state.kart.a.wrong, false);
  assert.equal(c.state.kart.b.wrong, true);
  assert.equal(c.state.kart.b.yanlisAt, 2);
});
test('normal tekrar bitişi hâlâ tekrar/bitti', () => {
  const c = tekrarCtx();
  c.api.dersDevam({ review: 1, kuy: [], ders: 'tekrar' }, c.git);
  assert.equal(c.calls[0].yer, 'tekrar/bitti');
});

console.log('\nTüm testler geçti (' + passed + ' test).');
