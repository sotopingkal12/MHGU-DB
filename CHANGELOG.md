# MHGU Desk — CHANGELOG & catatan serah-terima untuk AI

> Baca dulu sebelum mengubah apa pun. `README.md` sudah usang; file ini sumber kebenaran.

## Konteks
- PWA Android **pribadi** (pemilik + kawan), di GitHub Pages. Kawan cukup reload/buka ulang untuk dapat versi terbaru. Konten terus bertambah.
- Fokus saat ini: **matangkan dasar (UI/UX bersih, mudah, hangat). Jangan menambah fitur baru tanpa diminta.** Tidak butuh: dokumentasi publik, lisensi, atribusi, tombol install, CSP, refactor modul, backend.
- Balas pemilik dalam bahasa Indonesia.

## Arsitektur
- `index.html` (~2,35 MB): CSS + HTML + satu `<script>` dengan **20 database gzip+base64** (`RAW_*_GZ_B64`: ARMOR, GUIDES, IG, HBG, LBG, BOW, MON, ITEMS, CB, HAM, GS, LS, DB, SA, SNS, HH, LAN, GL, SKILLS, DECOS; baris sangat panjang, **jangan dicetak**). Satu file disengaja agar kode dan data selalu sinkron. Ada **dua `<script>`**: skrip kecil di `<head>` (memasang tema & mode 120Hz sebelum cat pertama, v12.2/v12.6) dan skrip besar di akhir `<body>`; `node --check` keduanya. Semua **14 kelas senjata Hunter MHGU** terdaftar di `WEAPONS_REGISTRY` (`hbg, lbg, bow, ig, cb, ham, gs, ls, db, sa, sns, hh, lan, gl`). Database didekompresi secara **lazy on-demand** (`ensureDb(key)`) sejak v12.7 agar waktu muat awal dan memori tetap ringan. Skrip scraper & auditor terpisah tersedia di `scripts/scrape_skills.py`, `scripts/scrape_weapons.py`, dan `scripts/scrape_decorations.py`.
- `sw.js`: navigasi network-first, aset statis cache-first. Rilis baru: naikkan `MHGU_APP_VERSION` (index.html) dan `CACHE_VERSION` + komentar header (sw.js).
- Gaya kode: ES5, banyak fungsi satu-baris, `onclick` inline + delegasi `data-act`. Teks dinamis ke HTML wajib lewat `esc()`.

## Bahasa ID/EN (area rawan, baca ini)
- String dinamis: `L(id, en)`. String HTML/JS statis berbahasa Indonesia diterjemahkan mesin kamus `I18N_EXACT` (+ observer) **berdasarkan kecocokan teks persis**.
- **Jika mengubah teks statis, ubah juga kunci kamusnya.** Regresi v12.0: judul Build diubah ("... / CB / Hammer") tapi kunci kamus tidak, sehingga tetap Indonesia di mode EN.
- Mesin hanya menerjemahkan `<main>` dan `sub-controls`; teks statis di modal/luar main harus diberi `id` dan diset lewat `L()` di `setAppLang()`.
- Atribut `title`/`aria-label` (sejak v12.2): diterjemahkan `i18nAttrs()` lewat kamus `I18N_EXACT` (teks ID asli disimpan di `data-i18n-title`/`data-i18n-aria`, dipulihkan saat kembali ke ID). Yang dinamis (disusun di JS) pakai `L()`. Tombol `#btn-lang-toggle` diatur terpisah di `applyStaticLang()`.
- Isi **Panduan (Guides) hanya berbahasa Indonesia** (data JSON ±33 KB), disengaja.
- Cara uji tanpa HP (bahasa): jalankan app di jsdom (npm `jsdom`; polyfill `DecompressionStream/Blob/Response` dari Node), pindah ke EN, kunjungi semua tab dan jenis senjata, cari teks berbahasa Indonesia; lalu kembali ke ID dan cari sisa Inggris.
- Cara uji tanpa HP (tata letak): jsdom TIDAK merender layout. Pakai Chromium (Playwright) viewport 390×844 dan 360×800, `serviceWorkers:'block'`: ukur `getBoundingClientRect` tombol, cari teks terpotong/melebar, ambil screenshot. Bandingkan dengan baseline sebelum menyerahkan perubahan.

## Konvensi UI (sejak v12.2)
- Area ketuk: kontrol utama (tombol topbar, tab, kartu aksi) berukuran nyata ≥ 40–44px; chip padat mendapat hit-area tak terlihat (`::after`, selalu lebih kecil dari separuh jarak antar-elemen agar tidak saling menimpa). Blok CSS ada di akhir `<style>`, diberi komentar `v12.2`.
- Ukuran font minimum 11,5px (label kapital kecil/lencana 11px; `.nb` 11px). Jangan menurunkannya lagi. Pengecualian yang disengaja: matriks peluru `.amx-*` (±11,1px, monospace di grid ketat).
- Warna/kontras ketiga tema TIDAK diubah.

## Riwayat versi
### v12.8 (2026-12-04) — Sistem Decoration (Jewel) Penuh, Katalog Jewel & Progressive Rendering
- **Database Decoration MHGU Lengkap (`RAW_DECOS_GZ_B64`, ±9,8 KB gzip+base64)**: seluruh **242 Jewel MHGU** (*156 1-slot, 46 2-slot, 40 3-slot*) dari Kiranico via `scripts/scrape_decorations.py` dengan audit otomatis (0 skill hilang, 0 bahan hilang, 0 resep kosong, 33 resep ganda A+B) dan dimuat **lazy on-demand** (`ensureDb('decos')`, 0ms beban startup).
- **Slotting Jewel Penuh di Build Simulator**:
  - Slot Jewel per kontainer pada seluruh 7 bagian (**Weapon, Head, Chest, Arms, Waist, Legs, Charm** + pemilih **Slot Charm 0–3**), dilengkapi orb slot live (`●`/`◯`), auto-eject Jewel berlebih + toast saat jumlah slot berkurang, serta ringkasan bahan craft Jewel (`#sim-deco-summary`) lengkap dengan tombol **Pin semua Jewel** & **Lepas semua**.
  - **Perhitungan Mekanik MHGU Akurat (`computeBuildSkillTotals`)**: **Torso Up** menggandakan poin Armor Chest + Jewel di Chest (positif & negatif), **Neset Talisman Boost (Double Talisman)** menggandakan poin Charm + Jewel di Charm (positif & negatif), **Neset Secret Arts (Skill +2)** menambah `+2` pada seluruh pohon skill aktif non-nol (kecuali `Secret Arts`), dan poin negatif Jewel dapat memicu skill negatif (`≤ -10`).
  - **Bottom-Sheet Pemilih Jewel (`#deco-modal`) & Smart Suggest (`+ Jewel`)**: pencarian cepat nama/skill, filter 1/2/3 slot, baki Jewel terpasang dengan lepas 1-ketuk, entri multi-slot berurutan, dan saran `+ Jewel` langsung pada skill yang kurang poin di Bagian 3.
  - Simpan/Muat Build, Salin Build, Backup/Restore, dan Wishlist/Pin sepenuhnya mendukung Jewel (`dec-*`) beserta rangkuman bahan forge Recipe A secara backward-compatible.
- **Katalog Jewel Mandiri (`Info → Jewel`) & Integrasi Modal Skill**:
  - Sub-tab baru **Jewel (242)** di tab Info dengan filter cepat 1/2/3 slot & tanpa efek negatif, detail Resep A/B, chip skill & bahan yang bisa diketuk untuk cek drop rate, tombol Pin, `+ Build`, dan tautan Kiranico.
  - Modal Deskripsi Skill (`#skill-modal`) kini menampilkan bagian **Jewel Terkait** dan tombol **Katalog Jewel**.
- **Progressive Rendering Katalog Senjata (`renderChunksTo`)**: seluruh 7 renderer pohon & daftar senjata (14 kelas senjata) merender batch awal seketika lalu mengalirkan sisa kartu lewat `requestAnimationFrame` (dengan `flushChunkRender` otomatis sebelum lompat pohon) agar cat awal tetap <8ms di Android, plus dukungan bilingual ID/EN penuh.
### v12.7 (2026-11-29) — Lengkap 14/14 Kelas Senjata (SnS, HH, Lance, GL) & Optimasi Performa Menyeluruh
- **4 Kelas Senjata Blademaster Terakhir** (+477 pohon / +3.334 level → **lengkap 14/14 kelas senjata Hunter MHGU, total 1.585 pohon**), hasil scraping + 2 putaran audit & revisi otomatis dari Kiranico (`scripts/scrape_weapons.py --batch 2`) dengan 0 cabang rusak, 0 tautan monster putus, dan cakupan penuh bahan Create/Upgrade per level:
  - **Sword & Shield (`sns`)**: 127 pohon · 872 level (15 Deviant).
  - **Hunting Horn (`hh`)**: 110 pohon · 796 level (15 Deviant) + dukungan penuh **kombinasi 3 not warna (`notes`)** & **tabel melodi/lagu lengkap** pada seluruh 50 kombinasi not + filter cepat Melodi (*Attack (L), Defense, Earplugs, Stamina, Wind, Heal, Affinity, Sonic*).
  - **Lance (`lan`)**: 126 pohon · 857 level (14 Deviant).
  - **Gunlance (`gl`)**: 114 pohon · 809 level (16 Deviant) + dukungan penuh **15 jenis & level Shelling** (*Normal/Long/Wide Lv1–5*) per level + filter cepat Shelling.
- **Optimasi Performa Menyeluruh** (mengatasi app terasa berat di Android/desktop):
  1. **Dekompresi Database Lazy On-Demand (`ensureDb`)**: saat startup, app kini hanya mendekode `HBG` + `Skills` (±62 KB terkompresi), bukan seluruh 19 database (±1,45 MB) sekaligus; tab & senjata lain langsung didekode saat dibuka dan di-cache di memori, serta indeks material (`MAT_TO_EQUIP`) dibangun on-demand.
  2. **Hapus 6.681 `<option>` Tersembunyi di Build Simulator**: mengganti 6 `<select>` tersembunyi dengan `<input type="hidden">` + peta lookup O(1) (`simPieceByKey`, `WEAPONS_BY_ID`, `ARMOR_BY_ID`), memangkas ribuan node DOM & mempercepat buka tab Build.
  3. **Bar Sharpness CSS `linear-gradient` Tunggal**: mengganti hingga 14 child `<span>` per kartu senjata Blademaster menjadi 1 elemen gradien CSS hard-stop — memangkas ribuan node DOM di daftar senjata Blademaster.
  4. **Ganti Bahasa Aktif-View Saja**: `setAppLang()` tidak lagi me-render paksa semua tab tersembunyi secara bersamaan; tab lain ditandai kotor dan ikut bahasa baru saat dibuka.
### v12.6 (2026-11-28) — Mode 120Hz / 120 FPS & 4 Kelas Senjata Baru (GS, LS, DB, SA)
- **Optimasi 120Hz / 120 FPS** (`data-perf="120hz"`, aktif otomatis, bisa dialihkan ke *Hemat* lewat menu `⋯` → **Mode 120Hz**): virtualisasi cat DOM (`content-visibility: auto; contain-intrinsic-size: auto 108px`) pada kartu tertutup, promosi lapisan GPU compositor pada bilah tempel/strip horizontal/carousel/sheet, durasi transisi tajam ramah 120Hz (`95ms`/`155ms`), listener gulir & carousel terkoalesensi `requestAnimationFrame`, serta penghormatan penuh `prefers-reduced-motion`.
- **4 Kelas Senjata Baru** (+492 pohon / +3.427 level, total 1.108 pohon senjata dari 10 kelas), hasil scraping & audit otomatis dari Kiranico (`scripts/scrape_weapons.py`) dengan cakupan 100% bahan Create/Upgrade & Zenny per level serta 0 cabang rusak:
  - **Great Sword (`gs`)**: 136 pohon · 958 level (17 Deviant).
  - **Long Sword (`ls`)**: 124 pohon · 865 level (16 Deviant).
  - **Dual Blades (`db`)**: 124 pohon · 839 level (dukungan pil elemen ganda penuh pada 11 pohon dual-element + Chaos Gore dual affinity).
  - **Switch Axe (`sa`)**: 108 pohon · 765 level (dukungan penuh seluruh 6 jenis Phial: Power, Element, Dragon, Exhaust, Paralysis, Poison + filter Phial cepat).
- Terintegrasi penuh pada Pohon Evolusi, pencarian lintas-tab, perbandingan 2 senjata, Build Simulator (EFR + pengali Sharpness + Picker 10 senjata), Wishlist/Pin bahan farming, dan kamus bilingual ID/EN.
### v12.5 (2026-11-27) — Set Bonus Armor, Deskripsi Skill Seamless & Kamus Skill Mandiri
- Database Skill terkompresi (`RAW_SKILLS_GZ_B64`, ±11,6 KB gzip+base64): hasil scraping & audit otomatis dari Kiranico (`scripts/scrape_skills.py`) berisi 205 pohon skill & 327 efek aktif/negatif, 100% cocok (186/186) dengan seluruh skill yang dipakai di `ARMOR_DATA` (termasuk normalisasi deskripsi `Torso Up`).
- Armor Catalog — Set Bonus: saat kartu armor dibuka, panel **Set Bonus · Skill Aktif Full Set** (atau *Skill Aktif Langsung* untuk item satuan seperti Hayabusa Feather) menampilkan skill yang otomatis aktif beserta efek & ambang batasnya, dukungan mekanik khusus MHGU (`Secret Arts +2` pada set Neset dan `Torso Up`), efek negatif aktif, tahap berikutnya, serta daftar poin hampir aktif (*partial points*).
- Deskripsi Skill seamless (`#skill-modal`): mengetuk pil skill pada kartu armor, baris Set Bonus, atau rincian skill di tab Build membuka bottom sheet berisi seluruh tier ambang batas (+10/+15/+20/-10) dengan tier aktif disorot, tombol **Filter Armor**, dan tautan **Buka di Kamus Skill →**.
- Kamus Skill mandiri (`Info → Skill`): sub-tab baru di tab Info dengan pencarian nama/efek/deskripsi, filter kategori cepat (Serangan, Blademaster, Gunner, Pertahanan, Utilitas, Kombinasi), filter tipe (Ada di Armor / Punya Efek Negatif / Multi-Tier), daftar armor pembawa skill, serta dukungan bilingual ID/EN penuh.
### v12.4 (2026-11-27) — header menyatu & hierarki konten lebih rapi, tetap seamless
- Header menyatu: `.topbar` dipadatkan menjadi 1 baris (subjudul statis dihapus), tombol update & backup dipindah ke menu `⋯` (`#topbar-menu`), permukaan `.topbar` → `.toolbar` → `.sub-controls .chip-row` memakai satu latar (`--nav-bg`) tanpa garis pemisah ganda, dengan batas halus tunggal di bawah kategori (atau `.topbar.is-solo` pada Build/Pin) dan bayangan lembut saat digulir (`.toolbar.is-scrolled`).
- Pencarian & strip status: tombol `✕` di kolom pencarian hanya muncul saat ada teks (`.search-box.has-val`), placeholder menyesuaikan tab aktif, strip filter mendapat gradien penanda gulir di tepi kanan, tombol `Reset filter` hanya tampil saat filter/pencarian aktif, serta aksi cabang senjata disederhanakan menjadi 1 tombol adaptif (`Tutup cabang` / `Buka cabang`) bersama `Detail LV` dan hitungan 1 baris yang ringkas.
- Hierarki konten 3-zona: kartu senjata & armor dide-badge (metadata identitas inline dipisah titik, stat inti tanpa kotak berat dengan `tabular-nums`, tombol `+ Build` tonal lebih tenang, panah ekspansi tanpa kotak, serta garis cabang pohon yang lebih rapi). Detail kartu terbuka memisahkan tautan aksi datar dari pil `LV1..LV5`.
- Build & Desktop: ringkasan live Build memakai 3 kolom metrik terstruktur (`EFR`, `Def`, `Slot`), daftar `Build tersimpan` menjadi akordeon ringkas (`#saved-builds-acc`), navigasi bawah desktop terpusat (`≥700px`), dan katalog Armor/Info memakai grid 2 kolom di layar lebar (`≥860px`).
### v12.2 (2026-11-24) — nyaman di mata & di jempol, tanpa fitur baru
- Area ketuk: `.icon-btn` 44, tombol topbar 44, `.m-chip`/`.q-pill`/`.hn-tab`/`.build-cls-btn`/`.search-clear` ≥ 44; `.act-btn` (kartu) 40, `.lv-pill`/`.branch-jump`/`.gd-cta`/`.src-link`/`.lvl-step` 40 + hit-area tak terlihat (efektif ≥ 44); `.link-btn` 39 + hit-area. Chip padat (`.tree-chip` 30, `.mat-chip`/`.pt-chip` ±31, `button.sk-pill` 28) efektif ±36–39px (batas wajar di tabel/kartu padat).
- Font: semua deklarasi ≤ 11px dinaikkan (9–10,5px → 10,5–11,5px; 11px → 11,5px; label tab bawah 12px), termasuk 4 gaya inline di template JS.
- Tema: skrip kecil di `<head>` memasang tema tersimpan SEBELUM cat pertama (sebelumnya baru terpasang setelah skrip 1,5 MB selesai → kilatan terang untuk pengguna Sepia/AMOLED). Bila belum pernah memilih tema, mengikuti sistem (`prefers-color-scheme: dark` → AMOLED; selain itu Terang). `manifest.json`: `background_color` & `theme_color` `#000000` → `#f3f1ed` (splash tidak lagi hitam→krem; berlaku setelah Android memperbarui WebAPK atau app dipasang ulang).
- i18n: `title`/`aria-label` kini bilingual (`i18nAttrs()`, 11 kunci kamus baru + `L()` untuk tooltip filter skill).
- Bug: label slot senjata di tab Build masih "Senjata (HBG / LBG / Bow / IG)" (tanpa CB/Hammer) → "Senjata (semua jenis)" / "Weapon (any type)" (sisa v12.1).
- UI: pill aksen panjang (`.sk-pill.accent`, mis. "Siege: …", "RF: …") sebelumnya terpotong "…" di 360–390px → kini membungkus baris. Subjudul topbar tidak terpotong di layar 360px (media query ≤380px).
### v12.1 (2026-11-24) — audit UI/UX & perapian bahasa, tanpa fitur baru
- Bug: Build tab tidak ikut ganti bahasa (flag salah nama `simInitialized` → `_simReady`).
- Bug: ganti bahasa hanya me-render tab aktif; kartu terbuka di tab lain tertinggal bahasa lama. Kini semua tab di-render ulang.
- Perbaikan CB/Hammer: judul "1. Pilih Senjata & 5 Bagian Armor" (daftar jenis senjata dihapus agar tak basi), label picker "senjata/Weapon", kamus disamakan.
- Judul modal Set Finder kini mengikuti bahasa (`#sf-best-t`).
- Area ketuk `.lvl-step` dan `.link-btn` diperluas (+6px tak terlihat).
### v12.0
- Menambah Charge Blade (79) dan Hammer (131).
### v11.x
- v11.4 SW network-first; v11.3 mesin i18n; v11.0 CSS Material 3, 3 tema (Terang, Sepia, AMOLED).

## Yang masih tersisa (tunggu keputusan pemilik)
- Guides (Panduan) hanya berbahasa Indonesia (±33 KB JSON, 15 sub-materi); menerjemahkan butuh keputusan pemilik dan pemeriksaan istilah game.
- Chip padat (`tree-chip`, `mat-chip`, `pt-chip`, `sk-pill`) hanya efektif ±36–39px (bukan 44). Menaikkannya lagi akan membuat kartu/tabel bahan terlalu longgar; ubah hanya bila ada keluhan salah-ketuk.
- README.md di repo masih v11.0 (usang); CHANGELOG.md ini belum ada di repo sampai diunggah.
- Ide fitur yang **ditunda** (pernah dirancang, TIDAK ada di repo): deteksi update otomatis saat app kembali dibuka, modal Info app + riwayat pembaruan, tombol Reset cache, tautan build, backup file.
- Kontras warna ketiga tema sudah lolos (≥5,2:1). Tidak perlu diubah.
