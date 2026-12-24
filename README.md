# MHGU Desk

Kompendium offline & Build Simulator untuk **Monster Hunter Generations Ultimate** dengan tampilan **Mac OS 8 / 9 Platinum**.

## Cara Hosting di GitHub Pages (Otomatis)

1. Push seluruh isi folder proyek ini ke branch `main` di repositori GitHub kamu.
2. Buka **Settings → Pages** di repositori GitHub.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Workflow `.github/workflows/deploy.yml` akan otomatis membangun folder `dist/` dan menayangkan situs di `https://<username>.github.io/<nama-repo>/`.

## Cara Install di Android (Offline PWA)

1. Buka alamat GitHub Pages menggunakan **Google Chrome** di Android.
2. Tunggu sebentar sampai halaman selesai dimuat (Service Worker akan menyimpan 20 database offline ~1,45 MB).
3. Ketuk menu titik tiga `⋮` → pilih **Instal aplikasi** (*Install app*) atau **Tambahkan ke layar utama** (*Add to Home screen*).
4. MHGU Desk sekarang bisa dibuka layar penuh seperti aplikasi biasa dan bekerja offline.

## Perintah Lokal

```bash
npm install
npm run dev
npm run build
npx tsx --test src/mhgu-ui.test.ts
```
