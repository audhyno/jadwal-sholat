import {jadwal, jam, kiblat, hijriah, rashdulKiblat, bayanganKiblat, arahMataAngin, METODE, ZONA, URUTAN, NAMA, BULAN_H} from './hitung.js';

const $ = s => document.querySelector(s);
const el = (tag, attr = {}, ...anak) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const a of anak.flat()) if (a != null && a !== false) e.append(a.nodeType ? a : document.createTextNode(a));
  return e;
};
const IKON = {
  lonceng: '<svg class="i" viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>',
  pin: '<svg class="i" viewBox="0 0 24 24"><path d="M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  kota: '<svg class="i" viewBox="0 0 24 24"><path d="M3 21h18M5 21V8l6-4v17M19 21V11l-8-4M9 9v.01M9 13v.01M9 17v.01M15 13v.01M15 17v.01"/></svg>',
  jam: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
};

// ---------- penyimpanan ----------
const KUNCI = 'jadwal-sholat';
const BAWAAN = {
  metode: 'kemenag', ashar: 1, ihtiyat: null, koreksi: {}, hijriah: 0, tema: 'otomatis',
  pengingat: false, sebelum: 0, suara: true, ingat: ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'],
  lokasi: null, riwayat: [],
};
let P = muat();
function muat() {
  try { return {...BAWAAN, ...JSON.parse(localStorage.getItem(KUNCI) || '{}')}; } catch { return {...BAWAAN}; }
}
function simpan() { try { localStorage.setItem(KUNCI, JSON.stringify(P)); } catch { /* penyimpanan penuh/diblokir */ } }

// ---------- data wilayah ----------
let W = null; // {p, k, c}
const ZONA_PROV = p => (p >= 30 ? 9 : [16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28, 29].includes(p) ? 8 : 7);
const rapi = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’`.-]/g, '').replace(/\s+/g, ' ').trim();
let indeks = null;
async function muatWilayah() {
  const r = await fetch('data/wilayah.json');
  if (!r.ok) throw new Error('Gagal memuat data wilayah');
  W = await r.json();
  indeks = [];
  W.k.forEach((k, i) => {
    const nama = k[0];
    const inti = nama.replace(/^(Kab\.|Kota) /, '');
    indeks.push({t: 'k', i, cari: rapi(inti), lengkap: rapi(nama + ' ' + W.p[k[1]])});
  });
  W.c.forEach((c, i) => {
    const kab = W.k[c[1]];
    indeks.push({t: 'c', i, cari: rapi(c[0]), lengkap: rapi(c[0] + ' ' + kab[0] + ' ' + W.p[kab[1]])});
  });
}
function lokasiDari(t, i) {
  if (t === 'k') {
    const [nama, p, lat, lon] = W.k[i];
    return {t, i, nama, detail: W.p[p], lat, lon, tz: ZONA_PROV(p)};
  }
  const [nama, ki, lat, lon] = W.c[i];
  const [kab, p] = W.k[ki];
  return {t, i, nama: 'Kec. ' + nama, detail: `${kab}, ${W.p[p]}`, lat, lon, tz: ZONA_PROV(p)};
}
const LOKASI_BAWAAN = {t: 'k', nama: 'Kota Jakarta Pusat', detail: 'DKI Jakarta', lat: -6.176, lon: 106.84, tz: 7, bawaan: true};
const lokasi = () => P.lokasi || LOKASI_BAWAAN;

// ---------- waktu lokal di zona lokasi (tidak tergantung zona waktu perangkat) ----------
const sekarangLokal = () => {
  const ms = Date.now() + lokasi().tz * 3600000;
  const d = new Date(ms);
  return {y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), menit: d.getUTCHours() * 60 + d.getUTCMinutes(), detik: d.getUTCSeconds(), ms: d.getUTCMilliseconds(), dow: d.getUTCDay()};
};
const geserTanggal = (t, n) => { const d = new Date(Date.UTC(t.y, t.m - 1, t.d + n)); return {y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: d.getUTCDay()}; };
const tglKey = t => `${t.y}-${String(t.m).padStart(2, '0')}-${String(t.d).padStart(2, '0')}`;
const fmtPanjang = new Intl.DateTimeFormat('id-ID', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
const fmtSedang = new Intl.DateTimeFormat('id-ID', {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'});
const fmtBulan = new Intl.DateTimeFormat('id-ID', {month: 'long', timeZone: 'UTC'});
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const utc = t => new Date(Date.UTC(t.y, t.m - 1, t.d, 12));
const hij = t => hijriah(new Date(t.y, t.m - 1, t.d, 12), Number(P.hijriah) || 0);
const angkaID = (n, d = 0) => n.toLocaleString('id-ID', {minimumFractionDigits: d, maximumFractionDigits: d});

const opsi = () => ({metode: P.metode, ashar: P.ashar, ihtiyat: P.ihtiyat ?? undefined, koreksi: P.koreksi});
const hitungHari = t => jadwal(t, lokasi(), opsi());

// ---------- toast ----------
let tToast;
function toast(teks, lama = 2600) {
  const t = $('#toast');
  t.textContent = teks;
  t.classList.add('tampil');
  clearTimeout(tToast);
  tToast = setTimeout(() => t.classList.remove('tampil'), lama);
}

// ---------- tema ----------
const mqGelap = matchMedia('(prefers-color-scheme: dark)');
function terapkanTema() {
  const gelap = P.tema === 'gelap' || (P.tema === 'otomatis' && mqGelap.matches);
  document.documentElement.dataset.tema = gelap ? 'gelap' : 'terang';
}
mqGelap.addEventListener?.('change', terapkanTema);
$('#bTema').addEventListener('click', () => {
  const gelapSekarang = document.documentElement.dataset.tema === 'gelap';
  P.tema = gelapSekarang ? 'terang' : 'gelap';
  simpan(); terapkanTema(); sinkronAtur();
});

// ---------- kartu waktu hari ini ----------
const WAJIB = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'];
let hariIni = null, jadwalHariIni = null, jadwalBesok = null;
function bangunKartu() {
  const wadah = $('#waktu');
  wadah.textContent = '';
  for (const k of URUTAN) {
    const sunah = !WAJIB.includes(k);
    const btn = el('button', {class: 'lonceng', type: 'button', 'aria-pressed': String(P.pengingat && P.ingat.includes(k)), 'aria-label': `Pengingat ${NAMA[k]}`, title: `Pengingat ${NAMA[k]}`, html: IKON.lonceng});
    btn.addEventListener('click', () => toggleIngat(k));
    wadah.append(el('div', {class: 'w' + (sunah ? ' sunah' : ''), 'data-k': k},
      el('div', {class: 'nm'}, el('span', {class: 'lbl-nm'}, NAMA[k]), btn),
      el('div', {class: 'jm angka'}, '--:--'),
      el('div', {class: 'ket'}, ' ')));
  }
}
function toggleIngat(k) {
  if (!P.pengingat) {
    aktifkanPengingat(true).then(ok => {
      if (!ok) return;
      if (!P.ingat.includes(k)) P.ingat.push(k);
      simpan(); perbaruiLonceng(); sinkronAtur();
      toast(`Pengingat ${NAMA[k]} aktif`);
    });
    return;
  }
  const ada = P.ingat.includes(k);
  P.ingat = ada ? P.ingat.filter(x => x !== k) : [...P.ingat, k];
  simpan(); perbaruiLonceng(); sinkronAtur();
  toast(ada ? `Pengingat ${NAMA[k]} dimatikan` : `Pengingat ${NAMA[k]} aktif`);
}
function perbaruiLonceng() {
  for (const b of document.querySelectorAll('#waktu .w')) {
    b.querySelector('.lonceng').setAttribute('aria-pressed', String(P.pengingat && P.ingat.includes(b.dataset.k)));
  }
  const n = P.pengingat ? P.ingat.length : 0;
  $('#lblPengingat').textContent = n ? `Pengingat aktif (${n})` : 'Pengingat';
}

function hitungUlang() {
  const s = sekarangLokal();
  hariIni = {y: s.y, m: s.m, d: s.d, dow: s.dow};
  jadwalHariIni = hitungHari(hariIni);
  jadwalBesok = hitungHari(geserTanggal(hariIni, 1));
  const L = lokasi();
  $('#namaLokasi').textContent = L.nama;
  $('#zonaLokasi').textContent = ZONA[L.tz] || `UTC${L.tz >= 0 ? '+' : ''}${L.tz}`;
  document.title = `Jadwal Sholat ${L.nama.replace(/^Kec\. /, '')} Hari Ini`;
  $('#tglMasehi').textContent = fmtPanjang.format(utc(hariIni));
  $('#tglHijriah').textContent = hij(hariIni).teks;
  $('#pesanDef').hidden = !L.bawaan;
  for (const k of URUTAN) {
    const b = document.querySelector(`#waktu .w[data-k="${k}"]`);
    b.querySelector('.jm').textContent = jam(jadwalHariIni[k]);
    b.querySelector('.lbl-nm').textContent = k === 'dzuhur' && hariIni.dow === 5 ? 'Jumat' : NAMA[k];
  }
  perbaruiLonceng();
  renderPeristiwa();
  renderBulanan();
  renderImsakiyah();
  renderKiblat();
  centang(true);
}

// detik berjalan
let terakhirMenit = -1, kunciHari = '';
function centang(paksa = false) {
  const s = sekarangLokal();
  const key = `${s.y}-${s.m}-${s.d}`;
  if (!paksa && key !== kunciHari) { kunciHari = key; hitungUlang(); return; }
  kunciHari = key;
  const nowM = s.menit + s.detik / 60;
  const J = jadwalHariIni;
  // waktu sholat sekarang & berikutnya
  const daftar = WAJIB.map(k => ({k, m: J[k]})).filter(x => x.m != null);
  let kini = null, depan = null;
  for (const x of daftar) { if (x.m <= nowM) kini = x; else if (!depan) depan = x; }
  if (kini?.k === 'subuh' && J.terbit != null && nowM >= J.terbit) kini = {k: 'terbit', m: J.terbit};
  let selisih, labelDepan;
  const ramadan = hij(hariIni).m === 9;
  if (ramadan && J.imsak != null && nowM < J.imsak) depan = {k: 'imsak', m: J.imsak};
  if (depan) { selisih = depan.m - nowM; labelDepan = depan; }
  else {
    const kb = ramadan || hij(geserTanggal(hariIni, 1)).m === 9 ? 'imsak' : 'subuh';
    labelDepan = {k: kb, m: jadwalBesok[kb], besok: true};
    selisih = 1440 - nowM + jadwalBesok[kb];
  }
  const totalDetik = Math.max(0, Math.ceil(selisih * 60 - s.ms / 1000));
  const hh = Math.floor(totalDetik / 3600), mm = Math.floor(totalDetik / 60) % 60, ss = totalDetik % 60;
  $('#mundur').innerHTML = `${String(hh).padStart(2, '0')}<span class="titik">:</span>${String(mm).padStart(2, '0')}<span class="titik">:</span>${String(ss).padStart(2, '0')}`;
  const nmDepan = labelDepan.k === 'dzuhur' && hariIni.dow === 5 && !labelDepan.besok ? 'Jumat' : NAMA[labelDepan.k];
  $('#menuju').innerHTML = `Menuju <b>${nmDepan}</b>${labelDepan.besok ? ' besok' : ''}, pukul <b class="angka">${jam(labelDepan.m)}</b>`;
  if (s.menit !== terakhirMenit || paksa) {
    terakhirMenit = s.menit;
    $('#sekarang').innerHTML = kini
      ? (kini.k === 'terbit' ? `Waktu Subuh sudah habis (matahari terbit ${jam(J.terbit)}). Sekarang <b class="angka">${jam(s.menit)}</b>` : `Sekarang waktu <b>${kini.k === 'dzuhur' && hariIni.dow === 5 ? 'Jumat' : NAMA[kini.k]}</b> · pukul <b class="angka">${jam(s.menit)}</b> ${ZONA[lokasi().tz] || ''}`)
      : `Pukul <b class="angka">${jam(s.menit)}</b> ${ZONA[lokasi().tz] || ''}`;
    for (const b of document.querySelectorAll('#waktu .w')) {
      const k = b.dataset.k, m = J[k];
      b.classList.toggle('lewat', m != null && m <= s.menit && k !== kini?.k);
      b.classList.toggle('kini', k === kini?.k);
      b.classList.toggle('depan', !labelDepan.besok && k === labelDepan.k);
      let ket = ' ';
      if (k === kini?.k && k !== 'terbit') ket = 'Sekarang';
      else if (!labelDepan.besok && k === labelDepan.k) ket = hh ? `${hh} jam ${mm} mnt` : `${mm + (ss ? 1 : 0)} mnt lagi`;
      else if (k === 'imsak') ket = 'Batas sahur';
      else if (k === 'terbit') ket = 'Akhir Subuh';
      else if (k === 'dhuha') ket = 'Sunah';
      b.querySelector('.ket').textContent = ket;
    }
    cekPengingat(s);
  }
}

// ---------- hari besar ----------
const HARI_BESAR = [
  [1, 1, 'Tahun Baru Islam'], [1, 10, "Puasa Asyura"], [3, 12, 'Maulid Nabi'], [7, 27, "Isra Mi'raj"],
  [8, 15, "Nisfu Sya'ban"], [9, 1, 'Awal Ramadan'], [9, 17, 'Nuzulul Quran'], [10, 1, 'Idul Fitri'],
  [12, 9, 'Puasa Arafah'], [12, 10, 'Idul Adha'],
];
function cariHariBesar(dari, batas = 400) {
  const hasil = [];
  for (let n = 0; n < batas && hasil.length < 4; n++) {
    const t = geserTanggal(dari, n), h = hij(t);
    const hb = HARI_BESAR.find(x => x[0] === h.m && x[1] === h.d);
    if (hb) hasil.push({t, n, nama: hb[2], h});
  }
  return hasil;
}
function renderPeristiwa() {
  const w = $('#peristiwa');
  w.textContent = '';
  for (const p of cariHariBesar(hariIni)) {
    w.append(el('div', {class: 'ps'},
      el('div', {class: 'hr angka', html: p.n === 0 ? 'Hari<small>ini</small>' : `${p.n}<small>hari lagi</small>`}),
      el('div', {}, el('b', {}, p.nama), el('span', {}, `${fmtSedang.format(utc(p.t))} · ${p.h.d} ${p.h.bulan} ${p.h.y}`))));
  }
}

// ---------- jadwal bulanan ----------
let lihat = null; // {y, m}
function isiPilihanBulan() {
  const sb = $('#pilihBulan'), st = $('#pilihTahun');
  for (let m = 1; m <= 12; m++) sb.append(el('option', {value: m}, fmtBulan.format(new Date(Date.UTC(2020, m - 1, 1)))));
  const y0 = sekarangLokal().y;
  for (let y = y0 - 2; y <= y0 + 5; y++) st.append(el('option', {value: y}, y));
  sb.addEventListener('change', () => { lihat.m = +sb.value; renderBulanan(); });
  st.addEventListener('change', () => { lihat.y = +st.value; renderBulanan(); });
  $('#bBulanSebelum').addEventListener('click', () => geserBulan(-1));
  $('#bBulanSesudah').addEventListener('click', () => geserBulan(1));
}
function geserBulan(n) {
  let m = lihat.m + n, y = lihat.y;
  if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
  const st = $('#pilihTahun');
  if (![...st.options].some(o => +o.value === y)) return;
  lihat = {y, m};
  renderBulanan();
}
const BULAN_PENDEK = ['Muh', 'Saf', 'R.Awal', 'R.Akhir', 'J.Awal', 'J.Akhir', 'Rajab', "Sya'ban", 'Ramadan', 'Syawal', "Dzulqa'dah", 'Dzulhijjah'];
const KOLOM = ['imsak', 'subuh', 'terbit', 'dhuha', 'dzuhur', 'ashar', 'maghrib', 'isya'];
let dataBulanan = [];
function renderBulanan() {
  if (!lihat) lihat = {y: hariIni.y, m: hariIni.m};
  $('#pilihBulan').value = lihat.m;
  $('#pilihTahun').value = lihat.y;
  const L = lokasi();
  const nmBulan = `${fmtBulan.format(new Date(Date.UTC(lihat.y, lihat.m - 1, 1)))} ${lihat.y}`;
  const jml = new Date(Date.UTC(lihat.y, lihat.m, 0)).getUTCDate();
  const h1 = hij({y: lihat.y, m: lihat.m, d: 1}), h2 = hij({y: lihat.y, m: lihat.m, d: jml});
  const rentangH = h1.y === h2.y ? (h1.m === h2.m ? `${h1.bulan} ${h1.y} H` : `${h1.bulan} – ${h2.bulan} ${h2.y} H`) : `${h1.bulan} ${h1.y} – ${h2.bulan} ${h2.y} H`;
  $('#judulBulan').innerHTML = '';
  $('#judulBulan').append(`Jadwal ${nmBulan}`, el('small', {}, `${L.nama} · ${rentangH}`));
  $('#cjBulanan').textContent = `Jadwal Sholat ${nmBulan} — ${L.nama}`;
  dataBulanan = [];
  const tb = el('tbody');
  for (let d = 1; d <= jml; d++) {
    const t = {y: lihat.y, m: lihat.m, d}, dow = utc(t).getUTCDay();
    const J = hitungHari(t), h = hij(t);
    const hb = HARI_BESAR.find(x => x[0] === h.m && x[1] === h.d);
    dataBulanan.push({t, dow, J, h, hb});
    const hariini = t.y === hariIni.y && t.m === hariIni.m && t.d === hariIni.d;
    tb.append(el('tr', {class: [dow === 5 && 'jumat', hariini && 'hariini', hb && 'besar'].filter(Boolean).join(' ') || null, 'aria-current': hariini ? 'date' : null},
      el('td', {class: 'tg'}, el('b', {class: 'angka'}, d), el('small', {}, HARI[dow])),
      el('td', {class: 'hj', title: hb ? hb[2] : null}, `${h.d} ${BULAN_PENDEK[h.m - 1]}${hb ? ' ★' : ''}`),
      ...KOLOM.map(k => el('td', {class: 'angka' + (k === 'imsak' && h.m === 9 ? ' imsak' : k === 'maghrib' && h.m === 9 ? ' buka' : '')}, jam(J[k]))),
    ));
  }
  const tabel = $('#tabelBulanan');
  tabel.textContent = '';
  tabel.append(el('thead', {}, el('tr', {}, el('th', {}, 'Tgl'), el('th', {}, 'Hijriah'), ...KOLOM.map(k => el('th', {}, NAMA[k])))), tb);
  const besar = dataBulanan.filter(x => x.hb);
  $('#catatanBulanan').innerHTML = `${besar.length ? besar.map(x => `<b>${x.t.d} ${fmtBulan.format(utc(x.t))}</b>: ${x.hb[2]}`).join(' · ') + ' (★, perkiraan). ' : ''}Baris hijau muda = hari Jumat. Metode: ${METODE[P.metode]?.nama}, Ashar ${P.ashar === 2 ? 'Hanafi' : "Syafi'i"}.`;
  document.querySelectorAll('.cj-sub').forEach(e => { e.textContent = `${L.nama}${L.detail ? ', ' + L.detail : ''} · ${koordTeks(L)} · ${ZONA[L.tz] || ''} · Metode ${METODE[P.metode]?.nama}`; });
}
const koordTeks = L => `${Math.abs(L.lat).toFixed(4).replace('.', ',')}° ${L.lat < 0 ? 'LS' : 'LU'}, ${Math.abs(L.lon).toFixed(4).replace('.', ',')}° ${L.lon < 0 ? 'BB' : 'BT'}`;

// ---------- imsakiyah Ramadan ----------
let dataImsakiyah = [];
function cariRamadan() {
  // Ramadan yang sedang berjalan, atau yang berikutnya
  for (let n = -30; n < 400; n++) {
    const t = geserTanggal(hariIni, n), h = hij(t);
    if (h.m !== 9 || h.d !== 1) continue;
    const hari = [];
    for (let i = 0; i < 30; i++) {
      const ti = geserTanggal(t, i), hi = hij(ti);
      if (hi.m !== 9) break;
      hari.push({t: ti, h: hi, ke: i + 1});
    }
    const akhir = hari[hari.length - 1].t;
    if (tglKey(akhir) < tglKey(hariIni)) continue;
    return {tahun: h.y, hari};
  }
  return null;
}
function renderImsakiyah() {
  const R = cariRamadan();
  const tabel = $('#tabelImsakiyah');
  tabel.textContent = '';
  dataImsakiyah = [];
  if (!R) return;
  const L = lokasi();
  const awal = R.hari[0].t, akhir = R.hari[R.hari.length - 1].t;
  $('#judulImsakiyah').innerHTML = '';
  $('#judulImsakiyah').append(`Imsakiyah Ramadan ${R.tahun} H`, el('small', {}, `${L.nama} · ${fmtSedang.format(utc(awal))} – ${fmtSedang.format(utc(akhir))} ${akhir.y}`));
  $('#cjImsakiyah').textContent = `Jadwal Imsakiyah Ramadan ${R.tahun} H — ${L.nama}`;
  const tb = el('tbody');
  const kol = ['imsak', 'subuh', 'terbit', 'dhuha', 'dzuhur', 'ashar', 'maghrib', 'isya'];
  for (const x of R.hari) {
    const J = hitungHari(x.t), dow = utc(x.t).getUTCDay();
    dataImsakiyah.push({...x, J, dow});
    const hariini = x.t.y === hariIni.y && x.t.m === hariIni.m && x.t.d === hariIni.d;
    tb.append(el('tr', {class: [dow === 5 && 'jumat', hariini && 'hariini'].filter(Boolean).join(' ') || null, 'aria-current': hariini ? 'date' : null},
      el('td', {class: 'tg'}, el('b', {class: 'angka'}, x.ke), el('small', {}, 'Ramadan')),
      el('td', {class: 'hj'}, `${HARI[dow]}, ${fmtSedang.format(utc(x.t)).replace(/^\w+,?\s*/, '')}`),
      ...kol.map(k => el('td', {class: 'angka' + (k === 'imsak' ? ' imsak' : k === 'maghrib' ? ' buka' : '')}, jam(J[k]))),
    ));
  }
  tabel.append(el('thead', {}, el('tr', {}, el('th', {}, 'Hari'), el('th', {}, 'Tanggal'), ...kol.map(k => el('th', {}, k === 'maghrib' ? 'Maghrib (Buka)' : NAMA[k])))), tb);
}

// ---------- CSV & cetak ----------
function unduhCsv(nama, baris) {
  const isi = '﻿' + baris.map(r => r.map(v => /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(';')).join('\r\n');
  const a = el('a', {href: URL.createObjectURL(new Blob([isi], {type: 'text/csv;charset=utf-8'})), download: nama});
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const namaFileLok = () => rapi(lokasi().nama.replace(/^Kec\. /, '')).replace(/[^a-z0-9]+/g, '-');
$('#bCsvBulanan').addEventListener('click', () => {
  unduhCsv(`jadwal-sholat-${namaFileLok()}-${lihat.y}-${String(lihat.m).padStart(2, '0')}.csv`,
    [['Tanggal', 'Hari', 'Hijriah', ...KOLOM.map(k => NAMA[k])], ...dataBulanan.map(x => [tglKey(x.t), HARI[x.dow], x.h.teks, ...KOLOM.map(k => jam(x.J[k]))])]);
});
$('#bCsvImsakiyah').addEventListener('click', () => {
  if (!dataImsakiyah.length) return;
  unduhCsv(`imsakiyah-${namaFileLok()}-${dataImsakiyah[0].h.y}H.csv`,
    [['Ramadan', 'Tanggal', 'Hari', ...KOLOM.map(k => NAMA[k])], ...dataImsakiyah.map(x => [x.ke, tglKey(x.t), HARI[x.dow], ...KOLOM.map(k => jam(x.J[k]))])]);
});
function cetak(jenis) {
  document.body.dataset.cetak = jenis;
  window.print();
}
window.addEventListener('afterprint', () => { delete document.body.dataset.cetak; });
$('#bCetakBulanan').addEventListener('click', () => cetak('bulanan'));
$('#bCetakImsakiyah').addEventListener('click', () => cetak('imsakiyah'));
// Ctrl+P biasa: cetak tab yang sedang terbuka
window.addEventListener('beforeprint', () => {
  if (!document.body.dataset.cetak) document.body.dataset.cetak = $('#pImsakiyah').hidden ? 'bulanan' : 'imsakiyah';
});

// ---------- tab ----------
const TAB = ['tBulanan', 'tImsakiyah', 'tKiblat', 'tAtur'];
function pilihTab(id, fokus = false) {
  for (const t of TAB) {
    const b = document.getElementById(t), aktif = t === id;
    b.setAttribute('aria-selected', String(aktif));
    b.tabIndex = aktif ? 0 : -1;
    document.getElementById(b.getAttribute('aria-controls')).hidden = !aktif;
  }
  if (fokus) document.getElementById(id).focus();
  const hash = {tBulanan: '', tImsakiyah: '#imsakiyah', tKiblat: '#kiblat', tAtur: '#pengaturan'}[id];
  history.replaceState(null, '', location.pathname + location.search + hash);
  if (id === 'tKiblat') renderKiblat();
}
for (const t of TAB) document.getElementById(t).addEventListener('click', () => pilihTab(t));
$('.tab').addEventListener('keydown', e => {
  const i = TAB.indexOf(document.activeElement.id);
  if (i < 0) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    pilihTab(TAB[(i + (e.key === 'ArrowRight' ? 1 : TAB.length - 1)) % TAB.length], true);
  }
});

// ---------- kiblat ----------
let arahKiblat = 0;
function bangunPiringan() {
  const g = $('#piringan');
  const ns = 'http://www.w3.org/2000/svg';
  const s = (tag, a) => { const e = document.createElementNS(ns, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
  g.textContent = '';
  g.append(s('circle', {cx: 150, cy: 150, r: 138, fill: 'var(--lembut)', stroke: 'var(--garis)', 'stroke-width': 2}));
  for (let a = 0; a < 360; a += 5) {
    const panjang = a % 30 === 0 ? 12 : 6;
    g.append(s('line', {x1: 150, y1: 14, x2: 150, y2: 14 + panjang, stroke: a % 90 === 0 ? 'var(--tinta)' : 'var(--redup)', 'stroke-width': a % 30 === 0 ? 2 : 1, transform: `rotate(${a} 150 150)`}));
    if (a % 30 === 0 && a % 90 !== 0) {
      const t = s('text', {x: 150, y: 42, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: 'var(--redup)', transform: `rotate(${a} 150 150)`});
      t.textContent = a;
      g.append(t);
    }
  }
  for (const [a, h] of [[0, 'U'], [90, 'T'], [180, 'S'], [270, 'B']]) {
    const t = s('text', {x: 150, y: 46, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 800, fill: a === 0 ? 'var(--merah)' : 'var(--tinta)', transform: `rotate(${a} 150 150)`});
    t.textContent = h;
    g.append(t);
  }
  const kb = s('g', {id: 'jarumKiblat'});
  kb.append(s('line', {x1: 150, y1: 150, x2: 150, y2: 80, stroke: 'var(--emas)', 'stroke-width': 6, 'stroke-linecap': 'round'}));
  kb.append(s('line', {x1: 150, y1: 150, x2: 150, y2: 200, stroke: 'var(--garis)', 'stroke-width': 6, 'stroke-linecap': 'round'}));
  // ikon Ka'bah
  kb.append(s('rect', {x: 137, y: 58, width: 26, height: 24, rx: 3, fill: '#1b1b1b', stroke: 'var(--emas)', 'stroke-width': 2}));
  kb.append(s('rect', {x: 137, y: 63, width: 26, height: 4, fill: 'var(--emas)'}));
  g.append(kb);
}
function renderKiblat() {
  const L = lokasi();
  const {arah, jarak} = kiblat(L.lat, L.lon);
  arahKiblat = arah;
  $('#kDerajat').innerHTML = `${angkaID(arah, 1)}°`;
  $('#kSub').textContent = `dari arah utara, searah jarum jam (arah ${arahMataAngin(arah)})`;
  $('#jarumKiblat')?.setAttribute('transform', `rotate(${arah} 150 150)`);
  $('#kLokasi').textContent = `${L.nama}${L.detail ? ', ' + L.detail : ''}`;
  const dariBarat = 270 - arah;
  $('#kArah').textContent = `${angkaID(arah, 2)}° (${Math.abs(dariBarat) < 0.05 ? 'tepat barat' : `${angkaID(Math.abs(dariBarat), 2)}° ke ${dariBarat < 0 ? 'utara' : 'selatan'} dari barat`})`;
  $('#kJarak').textContent = `${angkaID(Math.round(jarak))} km`;
  $('#kKoord').textContent = koordTeks(L);
  // bayangan matahari
  const ul = $('#kBayangan');
  ul.textContent = '';
  const b = bayanganKiblat(hariIni, L);
  const baris = (label, isi) => ul.append(el('li', {}, el('span', {}, label), el('b', {html: isi})));
  if (b.membelakangi) baris('Hari ini, bayangan menunjuk ke kiblat', `pukul ${jam(b.membelakangi.menit)} ${ZONA[L.tz] || ''}`);
  if (b.menghadap) baris('Hari ini, bayangan membelakangi kiblat', `pukul ${jam(b.menghadap.menit)} ${ZONA[L.tz] || ''}`);
  if (!b.membelakangi && !b.menghadap) {
    let berikut = null;
    for (let n = 1; n < 366 && !berikut; n++) {
      const t = geserTanggal(hariIni, n), x = bayanganKiblat(t, L);
      if (x.membelakangi || x.menghadap) berikut = {t, x};
    }
    baris('Hari ini', 'matahari tidak melintas arah kiblat');
    if (berikut) {
      const x = berikut.x.membelakangi || berikut.x.menghadap;
      baris('Berikutnya', `${fmtSedang.format(utc(berikut.t))}, pukul ${jam(x.menit)}`);
    }
  }
  const tahun = hariIni.y;
  const rk = [...rashdulKiblat(tahun, L.tz), ...rashdulKiblat(tahun + 1, L.tz)].filter(r => r.tanggal >= utc(hariIni) - 864e5).slice(0, 2);
  for (const r of rk) baris('Rashdul kiblat (matahari tepat di atas Ka\'bah)', `${fmtSedang.format(r.tanggal)} ${r.tanggal.getUTCFullYear()}, ${jam(r.menit)} ${ZONA[L.tz] || ''}`);
  ul.append(el('li', {}, el('span', {style: 'font-size:13px'}, '“Menunjuk ke kiblat”: arah dari pangkal tongkat ke ujung bayangan = arah kiblat. “Membelakangi”: arah dari ujung bayangan ke pangkal tongkat = arah kiblat. Saat rashdul kiblat, semua bayangan benda tegak di Indonesia membelakangi kiblat.')));
}

// kompas perangkat
let kompasAktif = false, arahHP = null, haluskan = null, sudahPas = false, tungguSensor;
function sudutHP(e) {
  if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) return e.webkitCompassHeading;
  if ((e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null) {
    const layar = (screen.orientation?.angle ?? window.orientation ?? 0) || 0;
    return (360 - e.alpha + layar) % 360;
  }
  return null;
}
function terimaOrientasi(e) {
  const h = sudutHP(e);
  if (h == null) return;
  clearTimeout(tungguSensor);
  // perhalus dengan rata-rata vektor
  if (haluskan == null) haluskan = h;
  else {
    const d = ((h - haluskan + 540) % 360) - 180;
    haluskan = (haluskan + d * 0.25 + 360) % 360;
  }
  arahHP = haluskan;
  gambarKompas();
}
let putaranSebelum = 0;
function gambarKompas() {
  if (arahHP == null) return;
  // putaran kumulatif supaya animasi tidak berputar balik di 0/360
  const target = -arahHP;
  const d = ((target - putaranSebelum + 540) % 360) - 180;
  putaranSebelum += d;
  $('#piringan').style.transform = `rotate(${putaranSebelum}deg)`;
  const selisih = ((arahKiblat - arahHP + 540) % 360) - 180;
  const st = $('#kStatus');
  const pas = Math.abs(selisih) <= 3;
  st.classList.toggle('pas', pas);
  st.innerHTML = pas
    ? '<b>✓ Sudah menghadap kiblat</b>'
    : `Putar ${selisih > 0 ? 'ke kanan' : 'ke kiri'} <b class="angka">${angkaID(Math.abs(selisih))}°</b> · HP menghadap ${angkaID(Math.round(arahHP))}°`;
  if (pas && !sudahPas) navigator.vibrate?.(60);
  sudahPas = pas;
}
async function mulaiKompas() {
  if (kompasAktif) { hentikanKompas(); return; }
  const DOE = window.DeviceOrientationEvent;
  if (!DOE) { $('#kStatus').textContent = 'Browser ini tidak mendukung sensor kompas.'; return; }
  if (typeof DOE.requestPermission === 'function') {
    try {
      const r = await DOE.requestPermission();
      if (r !== 'granted') { $('#kStatus').textContent = 'Izin sensor gerak & arah ditolak. Izinkan di pengaturan situs browser, lalu coba lagi.'; return; }
    } catch { $('#kStatus').textContent = 'Gagal meminta izin sensor arah.'; return; }
  }
  kompasAktif = true;
  haluskan = null;
  const jenis = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  window.addEventListener(jenis, terimaOrientasi);
  $('#bKompas').lastChild.textContent = 'Matikan kompas';
  $('#kStatus').textContent = 'Menunggu sensor kompas…';
  tungguSensor = setTimeout(() => {
    if (arahHP == null) $('#kStatus').textContent = 'Sensor kompas tidak terdeteksi (biasanya di laptop/PC). Pakai angka derajat di atas dengan kompas, atau cara bayangan matahari.';
  }, 3000);
}
function hentikanKompas() {
  kompasAktif = false;
  window.removeEventListener('deviceorientationabsolute', terimaOrientasi);
  window.removeEventListener('deviceorientation', terimaOrientasi);
  clearTimeout(tungguSensor);
  arahHP = null; putaranSebelum = 0;
  $('#piringan').style.transform = '';
  $('#kStatus').classList.remove('pas');
  $('#kStatus').textContent = 'Kompas belum aktif';
  $('#bKompas').lastChild.textContent = 'Aktifkan kompas';
}
$('#bKompas').addEventListener('click', mulaiKompas);

// ---------- pencarian lokasi ----------
const dLok = $('#dLokasi');
let hasilAktif = [], fokusIdx = -1;
function bukaLokasi() {
  $('#galatGps').hidden = true;
  $('#cari').value = '';
  tampilkanHasil('');
  dLok.showModal();
  if (matchMedia('(pointer:fine)').matches) $('#cari').focus();
}
$('#bLokasi').addEventListener('click', bukaLokasi);
$('#bCariCepat').addEventListener('click', bukaLokasi);
$('#bTutupLokasi').addEventListener('click', () => dLok.close());
dLok.addEventListener('click', e => { if (e.target === dLok) dLok.close(); });
function cariWilayah(q) {
  const awalan = (rapi(q).match(/^(kab|kabupaten|kota|kec|kecamatan) /) || [])[1];
  const kata = rapi(q).replace(/^(kab|kabupaten|kota|kec|kecamatan) /, '').split(' ').filter(Boolean);
  if (!kata.length || !indeks) return [];
  const mauJenis = awalan === 'kota' ? 'kota' : awalan === 'kab' || awalan === 'kabupaten' ? 'kab' : awalan ? 'kec' : null;
  const hasil = [];
  for (const x of indeks) {
    if (!kata.every(k => x.lengkap.includes(k))) continue;
    let skor = 0;
    if (x.cari === kata.join(' ')) skor += 100;
    else if (x.cari.startsWith(kata[0])) skor += 50;
    else if (x.cari.includes(' ' + kata[0])) skor += 25;
    if (x.t === 'k') skor += 20;
    if (mauJenis) {
      const jenis = x.t === 'c' ? 'kec' : x.lengkap.startsWith('kota ') ? 'kota' : 'kab';
      if (jenis === mauJenis) skor += 200;
    }
    hasil.push({x, skor});
  }
  hasil.sort((a, b) => b.skor - a.skor || a.x.cari.length - b.x.cari.length);
  return hasil.slice(0, 50).map(h => h.x);
}
function tandai(teks, q) {
  const kata = rapi(q).split(' ').filter(k => k.length > 1);
  const aman = teks.replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]);
  if (!kata.length) return aman;
  const re = new RegExp(`(${kata.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return aman.replace(re, '<mark>$1</mark>');
}
function itemHasil(L, q, ikon) {
  const b = el('button', {type: 'button', role: 'option'});
  b.innerHTML = `${ikon}<div><b>${tandai(L.nama, q)}</b><span>${tandai(L.detail || koordTeks(L), q)}</span></div>`;
  b.addEventListener('click', () => pakaiLokasi(L));
  return b;
}
function tampilkanHasil(q) {
  const w = $('#hasilCari');
  w.textContent = '';
  fokusIdx = -1;
  hasilAktif = [];
  if (rapi(q).length < 2) {
    if (P.riwayat.length) {
      w.append(el('h4', {}, 'Terakhir dipakai'));
      for (const L of P.riwayat) { const b = itemHasil(L, '', IKON.jam); hasilAktif.push(b); w.append(b); }
    }
    w.append(el('h4', {}, 'Kota besar'));
    if (W) {
      for (const nama of ['Kota Jakarta Pusat', 'Kota Surabaya', 'Kota Bandung', 'Kota Medan', 'Kota Semarang', 'Kota Makassar', 'Kota Yogyakarta', 'Kota Denpasar', 'Kota Banda Aceh', 'Kota Jayapura']) {
        const i = W.k.findIndex(k => k[0] === nama);
        if (i >= 0) { const b = itemHasil(lokasiDari('k', i), '', IKON.kota); hasilAktif.push(b); w.append(b); }
      }
    } else w.append(el('p', {class: 'kosong'}, 'Memuat data wilayah…'));
    return;
  }
  const hasil = cariWilayah(q);
  if (!hasil.length) { w.append(el('p', {class: 'kosong'}, `Tidak ketemu "${q}". Coba nama kabupaten/kota atau kecamatan lain, atau pakai GPS.`)); return; }
  for (const x of hasil) { const b = itemHasil(lokasiDari(x.t, x.i), q, x.t === 'k' ? IKON.kota : IKON.pin); hasilAktif.push(b); w.append(b); }
}
let tCari;
$('#cari').addEventListener('input', e => { clearTimeout(tCari); tCari = setTimeout(() => tampilkanHasil(e.target.value), 80); });
$('#cari').addEventListener('keydown', e => {
  if (!hasilAktif.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    hasilAktif[fokusIdx]?.classList.remove('fokus');
    fokusIdx = (fokusIdx + (e.key === 'ArrowDown' ? 1 : -1) + hasilAktif.length) % hasilAktif.length;
    hasilAktif[fokusIdx].classList.add('fokus');
    hasilAktif[fokusIdx].scrollIntoView({block: 'nearest'});
  } else if (e.key === 'Enter') {
    e.preventDefault();
    (hasilAktif[fokusIdx] || hasilAktif[0]).click();
  }
});
function pakaiLokasi(L) {
  const simpanL = {t: L.t, i: L.i, nama: L.nama, detail: L.detail, lat: L.lat, lon: L.lon, tz: L.tz};
  P.lokasi = simpanL;
  P.riwayat = [simpanL, ...P.riwayat.filter(r => !(r.nama === L.nama && r.detail === L.detail))].slice(0, 5);
  simpan();
  if (dLok.open) dLok.close();
  lihat = null;
  hitungUlang();
  perbaruiHashLokasi();
  toast(`Lokasi: ${L.nama}`);
}
// GPS
function jarakKasar(a1, o1, a2, o2) {
  const x = (o2 - o1) * Math.cos(((a1 + a2) / 2) * Math.PI / 180), y = a2 - a1;
  return Math.sqrt(x * x + y * y) * 111.32;
}
function terdekat(lat, lon) {
  let best = null, bd = Infinity;
  for (let i = 0; i < W.c.length; i++) {
    const c = W.c[i], d = jarakKasar(lat, lon, c[2], c[3]);
    if (d < bd) { bd = d; best = i; }
  }
  return {i: best, jarak: bd};
}
function pakaiGps() {
  const galat = $('#galatGps');
  galat.hidden = true;
  if (!navigator.geolocation) { galat.textContent = 'Browser ini tidak mendukung GPS.'; galat.hidden = false; return; }
  const tombol = [$('#bGps'), $('#bGpsCepat')];
  tombol.forEach(b => { b.disabled = true; });
  const lbl = $('#bGps span');
  lbl.textContent = 'Mencari lokasi…';
  navigator.geolocation.getCurrentPosition(async pos => {
    tombol.forEach(b => { b.disabled = false; });
    lbl.textContent = 'Pakai lokasi saya sekarang (GPS)';
    if (!W) await siapWilayah;
    const {latitude: lat, longitude: lon} = pos.coords;
    const dk = terdekat(lat, lon);
    let L;
    if (dk.jarak < 60) {
      const ref = lokasiDari('c', dk.i);
      L = {t: 'g', nama: ref.nama, detail: ref.detail, lat: +lat.toFixed(4), lon: +lon.toFixed(4), tz: ref.tz};
    } else {
      L = {t: 'g', nama: 'Lokasi GPS', detail: `${lat.toFixed(3)}, ${lon.toFixed(3)}`, lat: +lat.toFixed(4), lon: +lon.toFixed(4), tz: -new Date().getTimezoneOffset() / 60};
    }
    pakaiLokasi(L);
  }, err => {
    tombol.forEach(b => { b.disabled = false; });
    lbl.textContent = 'Pakai lokasi saya sekarang (GPS)';
    galat.textContent = err.code === 1 ? 'Izin lokasi ditolak. Izinkan akses lokasi untuk situs ini di pengaturan browser, atau cari kotamu di atas.' : 'Lokasi tidak bisa didapat. Pastikan GPS aktif, atau cari kotamu di atas.';
    galat.hidden = false;
    if (!dLok.open) { toast(galat.textContent, 5000); }
  }, {enableHighAccuracy: true, timeout: 15000, maximumAge: 600000});
}
$('#bGps').addEventListener('click', pakaiGps);
$('#bGpsCepat').addEventListener('click', pakaiGps);

// lokasi lewat tautan: #lokasi=-6.2,106.8,7 (lat,lon,zona) atau ?kota=nama
function perbaruiHashLokasi() {
  const u = new URL(location.href);
  u.searchParams.delete('lokasi');
  history.replaceState(null, '', u.pathname + u.search + u.hash);
}
function lokasiDariUrl() {
  const u = new URL(location.href);
  const q = u.searchParams.get('lokasi');
  if (!q) return null;
  const m = q.match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(\d{1,2}))?$/);
  if (m) {
    const lat = +m[1], lon = +m[2];
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    const dk = terdekat(lat, lon);
    const ref = dk.jarak < 60 ? lokasiDari('c', dk.i) : null;
    return {t: 'g', nama: ref?.nama || 'Lokasi dibagikan', detail: ref?.detail || `${lat}, ${lon}`, lat, lon, tz: m[3] ? +m[3] : ref?.tz ?? 7};
  }
  const hasil = cariWilayah(q);
  return hasil.length ? lokasiDari(hasil[0].t, hasil[0].i) : null;
}

// ---------- bagikan ----------
$('#bBagikan').addEventListener('click', async () => {
  const L = lokasi(), J = jadwalHariIni;
  const teks = `Jadwal sholat ${L.nama} (${ZONA[L.tz] || ''})\n${fmtPanjang.format(utc(hariIni))} / ${hij(hariIni).teks}\n\n` +
    URUTAN.map(k => `${(k === 'dzuhur' && hariIni.dow === 5 ? 'Jumat' : NAMA[k]).padEnd(8, ' ')} ${jam(J[k])}`).join('\n');
  const u = new URL(location.origin + location.pathname);
  u.searchParams.set('lokasi', `${L.lat},${L.lon},${L.tz}`);
  try {
    if (navigator.share) { await navigator.share({title: 'Jadwal Sholat', text: teks, url: u.href}); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(teks + '\n\n' + u.href); toast('Jadwal hari ini disalin'); }
  catch { toast('Gagal menyalin'); }
});

// ---------- pengingat ----------
let audio = null;
function konteksAudio() {
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
  return audio;
}
// bunyi lonceng lembut (sintesis, tanpa file)
function bunyi(kali = 3) {
  try {
    const ac = konteksAudio();
    const mulai = ac.currentTime + 0.05;
    const nada = [659.25, 523.25, 783.99];
    for (let i = 0; i < kali; i++) {
      for (const [j, f] of nada.entries()) {
        const t = mulai + i * 1.6 + j * 0.38;
        for (const [h, v] of [[1, 0.32], [2.01, 0.1], [3.02, 0.05]]) {
          const o = ac.createOscillator(), g = ac.createGain();
          o.type = 'sine'; o.frequency.value = f * h;
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(v, t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
          o.connect(g).connect(ac.destination);
          o.start(t); o.stop(t + 1.9);
        }
      }
    }
  } catch { /* audio tidak tersedia */ }
}
document.addEventListener('pointerdown', () => { if (P.pengingat && P.suara) konteksAudio(); }, {once: true});
async function notif(judul, isi) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const opsiN = {body: isi, icon: 'ikon/ikon-192.png', badge: 'ikon/ikon-192.png', tag: 'jadwal-sholat', renotify: true};
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(judul, opsiN); return true; }
  } catch { /* lanjut ke cara biasa */ }
  try { new Notification(judul, opsiN); return true; } catch { return false; }
}
async function aktifkanPengingat(nyala) {
  if (!nyala) { P.pengingat = false; simpan(); perbaruiLonceng(); sinkronAtur(); return true; }
  P.pengingat = true;
  if ('Notification' in window && Notification.permission === 'default') {
    try { await Notification.requestPermission(); } catch { /* abaikan */ }
  }
  if (P.suara) konteksAudio();
  simpan(); perbaruiLonceng(); sinkronAtur();
  return true;
}
const sudahDiingatkan = new Set();
function cekPengingat(s) {
  if (!P.pengingat) return;
  const J = jadwalHariIni, L = lokasi();
  const tgl = tglKey(s);
  for (const k of P.ingat) {
    const m = J[k];
    if (m == null) continue;
    const nm = k === 'dzuhur' && s.dow === 5 ? 'Jumat' : NAMA[k];
    const cek = (target, kunci, judul, isi) => {
      // toleransi 2 menit supaya tidak terlewat saat tab di latar belakang
      if (s.menit >= target && s.menit < target + 2 && !sudahDiingatkan.has(kunci)) {
        sudahDiingatkan.add(kunci);
        if (P.suara) bunyi(target === m ? 3 : 1);
        notif(judul, isi);
        toast(`${judul}. ${isi}`, 8000);
      }
    };
    cek(m, `${tgl}-${k}`, `Waktu ${nm} telah tiba`, `${jam(m)} ${ZONA[L.tz] || ''} · ${L.nama}`);
    if (P.sebelum > 0) cek(m - P.sebelum, `${tgl}-${k}-${P.sebelum}`, `${P.sebelum} menit lagi ${nm}`, `Masuk waktu pukul ${jam(m)} · ${L.nama}`);
  }
}
$('#bPengingatCepat').addEventListener('click', () => { pilihTab('tAtur'); $('#pAtur').scrollIntoView({behavior: 'smooth', block: 'start'}); });
$('#bTesSuara').addEventListener('click', async () => {
  if ('Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch { /* abaikan */ } }
  bunyi(1);
  const ok = await notif('Tes pengingat', 'Seperti ini notifikasinya saat masuk waktu sholat.');
  toast(ok ? 'Bunyi & notifikasi berhasil' : 'Bunyi diputar. Notifikasi tidak diizinkan di browser ini.');
  sinkronAtur();
});

// ---------- pengaturan ----------
function stepper(input, min, max, onUbah) {
  const bungkus = input.closest('.stepper');
  bungkus.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    input.value = Math.max(min, Math.min(max, (Number(input.value) || 0) + Number(b.dataset.langkah)));
    onUbah(Number(input.value));
  }));
  input.addEventListener('change', () => {
    input.value = Math.max(min, Math.min(max, Math.round(Number(input.value) || 0)));
    onUbah(Number(input.value));
  });
}
function chipGrup(id, getter, setter) {
  const g = document.getElementById(id);
  g.addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    setter(b.dataset.v);
    simpan(); sinkronAtur();
  });
  return () => g.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(String(getter()) === b.dataset.v)));
}
const sinkronChip = [];
function bangunAtur() {
  const sm = $('#aMetode');
  for (const [k, m] of Object.entries(METODE)) sm.append(el('option', {value: k}, `${m.nama} — Subuh ${String(m.subuh).replace('.', ',')}°, Isya ${String(m.isya).replace('.', ',')}°`));
  sm.addEventListener('change', () => { P.metode = sm.value; P.ihtiyat = null; simpan(); sinkronAtur(); hitungUlang(); });
  sinkronChip.push(chipGrup('aAshar', () => P.ashar, v => { P.ashar = +v; hitungUlang(); }));
  stepper($('#aIhtiyat'), 0, 5, v => { P.ihtiyat = v; simpan(); hitungUlang(); });
  const kor = $('#aKoreksi');
  for (const k of URUTAN) {
    const inp = el('input', {type: 'number', min: -15, max: 15, inputmode: 'numeric', 'data-k': k, 'aria-label': `Koreksi ${NAMA[k]} (menit)`});
    const st = el('div', {class: 'stepper'}, el('button', {type: 'button', 'data-langkah': -1, 'aria-label': 'Kurangi'}, '−'), inp, el('button', {type: 'button', 'data-langkah': 1, 'aria-label': 'Tambah'}, '+'));
    kor.append(el('label', {}, NAMA[k], st));
    stepper(inp, -15, 15, v => { P.koreksi = {...P.koreksi, [k]: v}; if (!v) delete P.koreksi[k]; simpan(); hitungUlang(); });
  }
  $('#aPengingat').addEventListener('change', e => aktifkanPengingat(e.target.checked));
  $('#aSuara').addEventListener('change', e => { P.suara = e.target.checked; simpan(); if (P.suara) konteksAudio(); });
  sinkronChip.push(chipGrup('aSebelum', () => P.sebelum, v => { P.sebelum = +v; }));
  sinkronChip.push(chipGrup('aHijriah', () => P.hijriah, v => { P.hijriah = +v; hitungUlang(); }));
  sinkronChip.push(chipGrup('aTema', () => P.tema, v => { P.tema = v; terapkanTema(); }));
  const di = $('#aDaftarIngat');
  for (const k of URUTAN) {
    const b = el('button', {class: 'chip', type: 'button', 'data-k': k}, NAMA[k]);
    b.addEventListener('click', () => {
      P.ingat = P.ingat.includes(k) ? P.ingat.filter(x => x !== k) : [...P.ingat, k];
      simpan(); sinkronAtur(); perbaruiLonceng();
    });
    di.append(b);
  }
  $('#bReset').addEventListener('click', () => {
    if (!confirm('Kembalikan semua pengaturan ke bawaan? Lokasi tetap disimpan.')) return;
    P = {...BAWAAN, lokasi: P.lokasi, riwayat: P.riwayat};
    simpan(); terapkanTema(); sinkronAtur(); hitungUlang();
    toast('Pengaturan dikembalikan');
  });
}
function sinkronAtur() {
  const m = METODE[P.metode] || METODE.kemenag;
  $('#aMetode').value = P.metode;
  $('#aMetodeKet').textContent = `Subuh saat matahari ${String(m.subuh).replace('.', ',')}° di bawah ufuk, Isya ${String(m.isya).replace('.', ',')}°.`;
  $('#aIhtiyat').value = P.ihtiyat ?? m.ihtiyat;
  for (const inp of document.querySelectorAll('#aKoreksi input')) inp.value = P.koreksi[inp.dataset.k] || 0;
  $('#aPengingat').checked = P.pengingat;
  $('#aSuara').checked = P.suara;
  for (const b of document.querySelectorAll('#aDaftarIngat .chip')) b.setAttribute('aria-pressed', String(P.ingat.includes(b.dataset.k)));
  sinkronChip.forEach(f => f());
  const izin = $('#aIzin');
  izin.textContent = '';
  if (P.pengingat) {
    if (!('Notification' in window)) izin.append(el('div', {class: 'peringatan'}, 'Browser ini tidak mendukung notifikasi; pengingat hanya berupa bunyi dan pesan di layar.'));
    else if (Notification.permission === 'denied') izin.append(el('div', {class: 'peringatan'}, 'Notifikasi diblokir. Izinkan lewat ikon gembok di bilah alamat supaya muncul saat tab tidak dibuka.'));
    else if (Notification.permission === 'granted') izin.append(el('div', {class: 'ok'}, 'Notifikasi diizinkan. Biarkan halaman ini tetap terbuka (boleh di tab lain).'));
  }
}

// ---------- PWA ----------
let promptPasang = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptPasang = e; $('#bPasang').hidden = false; });
$('#bPasang').addEventListener('click', async () => {
  if (!promptPasang) return;
  promptPasang.prompt();
  await promptPasang.userChoice.catch(() => null);
  promptPasang = null; $('#bPasang').hidden = true;
});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// ---------- mulai ----------
terapkanTema();
bangunKartu();
bangunPiringan();
bangunAtur();
isiPilihanBulan();
sinkronAtur();
hitungUlang();
const siapWilayah = muatWilayah().then(() => {
  const dariUrl = lokasiDariUrl();
  if (dariUrl) { pakaiLokasi(dariUrl); }
  if (dLok.open) tampilkanHasil($('#cari').value);
}).catch(() => toast('Data wilayah gagal dimuat. Periksa koneksi lalu muat ulang.', 6000));
const awalHash = location.hash.slice(1);
const petaHash = {imsakiyah: 'tImsakiyah', kiblat: 'tKiblat', pengaturan: 'tAtur'};
if (petaHash[awalHash]) pilihTab(petaHash[awalHash]);
// detak tiap detik, disinkronkan dengan pergantian detik
(function detak() {
  centang();
  setTimeout(detak, 1000 - (Date.now() % 1000) + 5);
})();
document.addEventListener('visibilitychange', () => { if (!document.hidden) centang(); });
window.__jadwal = {get P() { return P; }, hitungUlang, lokasi, pakaiLokasi, cariWilayah, lokasiDari, siapWilayah: () => siapWilayah, bunyi, BULAN_H};
