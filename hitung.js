// Perhitungan waktu sholat dan arah kiblat secara astronomis (tanpa internet).
// Rumus posisi matahari mengikuti algoritme yang dipakai luas (Jean Meeus / praytimes.org).

const RAD = Math.PI / 180;
const sin = d => Math.sin(d * RAD), cos = d => Math.cos(d * RAD), tan = d => Math.tan(d * RAD);
const asin = x => Math.asin(x) / RAD, acos = x => Math.acos(x) / RAD, atan2 = (y, x) => Math.atan2(y, x) / RAD;
const acot = x => Math.atan(1 / x) / RAD;
const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

export const METODE = {
  kemenag: {nama: 'Kemenag RI', subuh: 20, isya: 18, ihtiyat: 2},
  muhammadiyah: {nama: 'Muhammadiyah', subuh: 18, isya: 18, ihtiyat: 2},
  mwl: {nama: 'Liga Muslim Dunia (MWL)', subuh: 18, isya: 17, ihtiyat: 0},
  isna: {nama: 'ISNA (Amerika Utara)', subuh: 15, isya: 15, ihtiyat: 0},
  mesir: {nama: 'Mesir', subuh: 19.5, isya: 17.5, ihtiyat: 0},
  jakim: {nama: 'JAKIM (Malaysia)', subuh: 18, isya: 18, ihtiyat: 2},
};
export const ZONA = {7: 'WIB', 8: 'WITA', 9: 'WIT'};
export const URUTAN = ['imsak', 'subuh', 'terbit', 'dhuha', 'dzuhur', 'ashar', 'maghrib', 'isya'];
export const NAMA = {imsak: 'Imsak', subuh: 'Subuh', terbit: 'Terbit', dhuha: 'Dhuha', dzuhur: 'Dzuhur', ashar: 'Ashar', maghrib: 'Maghrib', isya: 'Isya'};

// tanggal Julian untuk tanggal kalender (tengah malam UT)
function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}
function posisiMatahari(jd) {
  const D = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * D, 360);
  const q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = fix(atan2(cos(e) * sin(L), cos(L)) / 15, 24);
  const eqt = q / 15 - RA;
  return {dek: asin(sin(e) * sin(L)), eqt: eqt - 24 * Math.round(eqt / 24)};
}

/**
 * Hitung jadwal satu hari.
 * @param {Date|{y,m,d}} tgl tanggal (kalender lokal)
 * @param {{lat:number, lon:number, tz:number, tinggi?:number}} lok
 * @param {{metode?:string, ashar?:1|2, koreksi?:Object, ihtiyat?:number}} o
 * @returns {Object} menit sejak tengah malam lokal (angka pecahan sudah dibulatkan ke menit), plus info
 */
export function jadwal(tgl, lok, o = {}) {
  const y = tgl.y ?? tgl.getFullYear(), m = tgl.m ?? tgl.getMonth() + 1, d = tgl.d ?? tgl.getDate();
  const met = METODE[o.metode] || METODE.kemenag;
  const ihtiyat = o.ihtiyat ?? met.ihtiyat;
  const faktorAshar = o.ashar === 2 ? 2 : 1;
  const {lat, lon, tz} = lok;
  const jd0 = julian(y, m, d) - lon / 360;
  const tinggi = Math.max(0, lok.tinggi || 0);
  const terbenam = 0.8333 + 0.0347 * Math.sqrt(tinggi);

  // waktu (jam lokal matahari) saat matahari di sudut tertentu di bawah ufuk
  const waktuSudut = (sudut, t, pagi) => {
    const {dek, eqt} = posisiMatahari(jd0 + t / 24);
    const tengah = fix(12 - eqt, 24);
    const x = (-sin(sudut) - sin(dek) * sin(lat)) / (cos(dek) * cos(lat));
    if (x < -1 || x > 1) return NaN;
    const T = acos(x) / 15;
    return tengah + (pagi ? -T : T);
  };
  const waktuAshar = t => {
    const {dek} = posisiMatahari(jd0 + t / 24);
    const sudut = -acot(faktorAshar + tan(Math.abs(lat - dek)));
    return waktuSudut(sudut, t, false);
  };
  const waktuTengah = t => fix(12 - posisiMatahari(jd0 + t / 24).eqt, 24);

  // dua kali iterasi supaya posisi matahari dihitung di jam yang tepat
  let t = {subuh: 5, terbit: 6, dhuha: 6.5, dzuhur: 12, ashar: 15, maghrib: 18, isya: 19};
  for (let i = 0; i < 2; i++) {
    t = {
      subuh: waktuSudut(met.subuh, t.subuh, true),
      terbit: waktuSudut(terbenam, t.terbit, true),
      dhuha: waktuSudut(-4.5, t.dhuha, true),
      dzuhur: waktuTengah(t.dzuhur),
      ashar: waktuAshar(t.ashar),
      maghrib: waktuSudut(terbenam, t.maghrib, false),
      isya: waktuSudut(met.isya, t.isya, false),
    };
  }
  // ubah ke jam zona waktu setempat
  const geser = tz - lon / 15;
  const menit = {};
  for (const k in t) menit[k] = (t[k] + geser) * 60;
  // pembulatan ala Kemenag: tambah ihtiyat lalu bulatkan ke atas; terbit dikurangi lalu dibulatkan ke bawah
  const hasil = {};
  for (const k of ['subuh', 'dhuha', 'dzuhur', 'ashar', 'maghrib', 'isya']) hasil[k] = Math.ceil(menit[k] + ihtiyat - 1e-9);
  hasil.terbit = Math.floor(menit.terbit - ihtiyat + 1e-9);
  hasil.imsak = hasil.subuh - 10;
  const kor = o.koreksi || {};
  for (const k of URUTAN) {
    if (kor[k]) hasil[k] += Number(kor[k]) || 0;
    if (!isFinite(hasil[k])) hasil[k] = null;
  }
  return hasil;
}

export const jam = (mnt, detik = false) => {
  if (mnt == null) return '--:--';
  const total = Math.round(mnt * (detik ? 60 : 1));
  const v = ((total % (detik ? 86400 : 1440)) + (detik ? 86400 : 1440)) % (detik ? 86400 : 1440);
  if (detik) return `${String(Math.floor(v / 3600)).padStart(2, '0')}:${String(Math.floor(v / 60) % 60).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
};

// ---------- kiblat ----------
export const KAABAH = {lat: 21.422487, lon: 39.826206};
export function kiblat(lat, lon) {
  const dl = KAABAH.lon - lon;
  const arah = fix(atan2(sin(dl), cos(lat) * tan(KAABAH.lat) - sin(lat) * cos(dl)), 360);
  // jarak lingkaran besar (haversine), km
  const p1 = lat * RAD, p2 = KAABAH.lat * RAD, dp = (KAABAH.lat - lat) * RAD, dL = dl * RAD;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dL / 2) ** 2;
  return {arah, jarak: 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))};
}
// Rashdul kiblat: saat matahari tepat di atas Ka'bah (bayangan benda tegak mengarah ke kiblat)
export function rashdulKiblat(tahun, tz) {
  // matahari melintas tepat di atas Ka'bah sekitar 27/28 Mei dan 15/16 Juli, kira-kira pukul 12.18 waktu Mekkah (UTC+3)
  const hasil = [];
  for (const [m, d0] of [[5, 26], [7, 14]]) {
    let terbaik = null;
    for (let d = d0; d <= d0 + 3; d++) {
      const jd = julian(tahun, m, d);
      const {dek, eqt} = posisiMatahari(jd + (12 - KAABAH.lon / 15) / 24);
      const selisih = Math.abs(dek - KAABAH.lat);
      if (!terbaik || selisih < terbaik.selisih) terbaik = {d, selisih, eqt};
    }
    const transitUtc = 12 - terbaik.eqt - KAABAH.lon / 15;
    hasil.push({tanggal: new Date(Date.UTC(tahun, m - 1, terbaik.d)), menit: Math.round((transitUtc + tz) * 60)});
  }
  return hasil;
}
export const arahMataAngin = a => ['utara', 'timur laut', 'timur', 'tenggara', 'selatan', 'barat daya', 'barat', 'barat laut'][Math.round(fix(a, 360) / 45) % 8];

// ---------- tanggal Hijriah ----------
const BULAN_H = ['Muharram', 'Safar', "Rabi'ul Awal", "Rabi'ul Akhir", 'Jumadil Awal', 'Jumadil Akhir', 'Rajab', "Sya'ban", 'Ramadan', 'Syawal', "Dzulqa'dah", 'Dzulhijjah'];
let fmtH = null;
export function hijriah(date, geser = 0) {
  const t = new Date(date.getFullYear(), date.getMonth(), date.getDate() + geser, 12);
  try {
    fmtH ||= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {day: 'numeric', month: 'numeric', year: 'numeric'});
    const p = Object.fromEntries(fmtH.formatToParts(t).map(x => [x.type, x.value]));
    const h = {d: +p.day, m: +p.month, y: parseInt(p.year, 10)};
    if (!h.d || !h.m || !h.y) throw 0;
    return {...h, teks: `${h.d} ${BULAN_H[h.m - 1]} ${h.y} H`, bulan: BULAN_H[h.m - 1]};
  } catch (e) {
    // cadangan: kalender Hijriah tabular
    const jd = Math.floor(julian(t.getFullYear(), t.getMonth() + 1, t.getDate()) + 0.5);
    const l0 = jd - 1948440 + 10632, n = Math.floor((l0 - 1) / 10631), l1 = l0 - 10631 * n + 354;
    const j = Math.floor((10985 - l1) / 5316) * Math.floor((50 * l1) / 17719) + Math.floor(l1 / 5670) * Math.floor((43 * l1) / 15238);
    const l2 = l1 - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    const m = Math.floor((24 * l2) / 709), d = l2 - Math.floor((709 * m) / 24), y = 30 * n + j - 30;
    return {d, m, y, teks: `${d} ${BULAN_H[m - 1]} ${y} H`, bulan: BULAN_H[m - 1]};
  }
}
export {BULAN_H};

// ---------- posisi matahari & bayangan kiblat harian ----------
// tinggi dan azimut matahari (derajat, azimut dari utara searah jarum jam) pada waktu UTC tertentu
export function matahari(msUtc, lat, lon) {
  const jd = msUtc / 86400000 + 2440587.5;
  const {dek, eqt} = posisiMatahari(jd);
  const jamUtc = ((msUtc / 3600000) % 24 + 24) % 24;
  const H = (jamUtc + lon / 15 + eqt - 12) * 15;
  const tinggi = asin(sin(lat) * sin(dek) + cos(lat) * cos(dek) * cos(H));
  const azimut = fix(atan2(-sin(H), tan(dek) * cos(lat) - sin(lat) * cos(H)), 360);
  return {tinggi, azimut};
}
const selisihSudut = (a, b) => ((a - b + 540) % 360) - 180;
// Cari jam (menit lokal) saat azimut matahari = arah tertentu, untuk satu tanggal. Hanya saat matahari > 3° di atas ufuk.
function cariAzimut(y, m, d, lok, target) {
  const awal = Date.UTC(y, m - 1, d) - lok.tz * 3600000;
  let sebelum = null;
  for (let mnt = 300; mnt <= 1170; mnt += 2) {
    const s = matahari(awal + mnt * 60000, lok.lat, lok.lon);
    const sel = selisihSudut(s.azimut, target);
    if (sebelum && s.tinggi > 3 && sebelum.tinggi > 3 && s.tinggi < 86 && Math.sign(sel) !== Math.sign(sebelum.sel) && Math.abs(sel - sebelum.sel) < 90) {
      // interpolasi linear
      const f = sebelum.sel / (sebelum.sel - sel);
      return {menit: Math.round(mnt - 2 + 2 * f), tinggi: s.tinggi};
    }
    sebelum = {sel, tinggi: s.tinggi};
  }
  return null;
}
/**
 * Waktu bayangan kiblat pada tanggal tertentu.
 * menghadap: matahari tepat di arah kiblat (bayangan membelakangi kiblat)
 * membelakangi: matahari tepat berlawanan arah kiblat (bayangan menunjuk ke kiblat)
 */
export function bayanganKiblat(tgl, lok) {
  const {arah} = kiblat(lok.lat, lok.lon);
  return {
    menghadap: cariAzimut(tgl.y, tgl.m, tgl.d, lok, arah),
    membelakangi: cariAzimut(tgl.y, tgl.m, tgl.d, lok, fix(arah + 180, 360)),
  };
}
