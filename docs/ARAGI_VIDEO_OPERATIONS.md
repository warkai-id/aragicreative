# Kontrol video Aragi

## Uji lokal

Gunakan Node.js 22.13 atau lebih baru pada lini LTS, npm, FFmpeg dengan encoder libx264 dan AAC, serta FFprobe. Simpan data setiap instalasi di volume persisten. Dari akar repositori, jalankan `npm ci`, lalu `npm test`.

Untuk membuka konsol tanpa pengiriman generate, gunakan `STUDIO_OFFLINE=1 npm run console:start` di macOS/Linux. Di PowerShell jalankan `$env:STUDIO_OFFLINE='1'`, lalu `npm run console:start`. Buka [Aragi lokal](http://127.0.0.1:4284). Pemeriksaan katalog dan pengambilan task lama yang sudah memiliki ID dapat mengakses provider. Tes otomatis memakai transport mock dan direktori sementara.

## Kredit pribadi untuk tim internal

Konsol lokal memulai sesi dengan generate berbayar OFF secara bawaan. Akun baru memiliki saldo Rp0. Pengguna dapat menyimpan draf, membuat preview lokal, dan mengunduh kembali hasil tersimpan secara gratis.

1. **Pengguna** membuka saldo di header dan mengajukan nominal top-up. **Admin** memeriksa transfer lalu mengonfirmasi di **Pengelolaan kredit** dengan referensi transaksi unik. Pilih **Alokasi tim** untuk dana perusahaan. Koreksi memerlukan transaksi asal dan alasan.
2. **Admin** menyimpan semua kredensial melalui **Kunci API**, termasuk kredensial TTS. Untuk Gambar, Suara dan analisis AI di Studio Aragi, isi batas biaya model di **Pengelolaan kredit**. Video dan Gerak memakai plafon rupiah jalur video yang dipilih.
3. Saat pengguna menyetujui job, nilai maksimum ditahan dari saldo pribadinya. Pembatalan video sebelum pengiriman melepas dana. Selama biaya provider belum diketahui, saldo menampilkan dana tersebut sebagai *ditahan*.
4. Cocokkan job dan bukti tagihan di **Pemakaian dan rekonsiliasi**. Jika provider melaporkan unit asal, catat pembelian saldo beserta pokok rupiah dan biaya transfer terpisah. Konversi menggunakan pokok pembelian. Untuk verifikasi otomatis, masukkan tarif resmi yang mencakup seluruh biaya dan satuan yang cocok dengan data job. Karakter suara dihitung per Unicode code point. Bila kontrak menagih satuan lain atau beberapa tarif berbeda, gunakan tagihan aktual.
5. Setelah diverifikasi, biaya aktual tercatat per studio dan sisa dana yang ditahan tersedia kembali. Selisih di atas persetujuan memerlukan review admin dan menjadi beban studio. Dana pribadi, biaya provider, dan potongan pengguna dicatat terpisah. Harga jual dan markup belum diaktifkan.

Catatan kredit disimpan di `.local-private/internal-credit.sqlite`. Sertakan direktori privat lengkap saat membuat cadangan konsisten. Hasil QC simulasi memakai database sementara terpisah.

## Mengatur produksi

1. Masuk sebagai admin. Di **Ganti Password**, ubah password tim. Password admin memberikan akses ke proyek internal, kunci, anggaran, dan rekonsiliasi.
2. Di **Kunci API**, tambahkan key dalam kelompok Video dan pilih penerbitnya. Di **Provider & Kredit**, pilih jalur, isi batas biaya per klip dalam rupiah, sisa alokasi anggaran dan jumlah slot akun provider. Gunakan batas harga yang sudah diperiksa untuk model, resolusi dan referensi termahal yang akan diizinkan. Plafon per klip di Aragi Rp30.000. Tarif aktual, kurs, saldo, dan penyelesaian tagihan diperiksa di akun provider.
3. Pilih **Manual** untuk mengunci provider. Dalam mode **Otomatis**, pilih model **Seedance 2.5 · Admin routing** di komposer. Backend mencoba mencocokkan kontrak, kunci, kapasitas, prioritas dan anggaran sebelum mengirim. Pemilihan model tertentu tetap mengikat ke provider model tersebut. Jika rute berubah sesudah preview, kiriman perlu ditinjau ulang.
4. Aktifkan jalur yang akan digunakan. Hubmodel menyediakan pilihan **Seedance 2.5 Stable 720p** (`seedance_2.5_720p(稳定)`) dan **Seedance 2.5 Route 3** (`seedance-2-5-301010线路3`) sesuai katalog key. Keduanya mendukung 720p, 4–30 detik, serta hingga 30 gambar, 10 video, dan 10 audio MP3. Stable mendukung 16:9, 9:16, 1:1, 4:3, 3:4, dan 21:9. Route 3 mendukung 16:9, 9:16, dan 1:1. Untuk CDN hasil yang sudah diverifikasi, atur hostname persis melalui `ARAGI_YUNHUI_MEDIA_HOSTS`, `ARAGI_GWAY_MEDIA_HOSTS`, atau `ARAGI_HUBMODEL_MEDIA_HOSTS` (dipisah koma). Unduhan CDN berjalan tanpa header otorisasi dari provider.
5. Pengguna baru memilih **Daftar dengan Google**. Pengguna terdaftar memilih **Masuk dengan Google** untuk membuka kembali studio dan karya miliknya. Admin dapat melihat **Akun pengguna**, mencabut akses, dan mengawasi antrean tim. Pengaturan OAuth dan cara menghubungkan ruang kerja operator lama tersedia di [panduan masuk Aragi](../README.md#masuk-ke-aragi-studio).
6. Simpan key gambar dan LLM di kelompok Creative. Admin bisa mengizinkan penggunaan key video AIIDE melalui **Layanan kreatif**. Anggaran yang diatur di **Provider & Kredit** khusus jalur video. Admin perlu memperhitungkan penggunaan layanan lain jika beberapa layanan memakai saldo vendor yang sama.

## Siklus job dan biaya

- Satu akun dapat memiliki dua job video yang belum selesai, termasuk job yang masih menunggu atau perlu rekonsiliasi. Antrean FIFO berlaku per jalur yang kompatibel. Beberapa key di provider yang sama berbagi kapasitas jalur. Posisi antrean berasal dari urutan penerimaan backend. Estimasi membutuhkan minimal tiga hasil siap dari model dan provider yang sama.
- Backend mencadangkan alokasi biaya pada saat menerima job. Pembatalan sebelum pengiriman dan kegagalan validasi sebelum submit mengembalikan reservasi. Setelah pengiriman, nilai yang dicadangkan tetap diperhitungkan sampai admin mencocokkan alokasi dengan catatan provider. Aragi tidak dapat menjamin tarif aktual provider. Untuk percobaan ulang, batas kumulatif dihitung dari pemilik, proyek, prompt, durasi, dan referensi klip yang sama.
- Jika pengiriman terputus sesudah permintaan mungkin diterima, buka **Provider & Kredit** dan cocokkan akun serta waktu dengan log vendor. Tautkan Task ID yang benar, atau konfirmasikan bahwa provider tidak membuat task dan tidak menagih. Sebelum ada kepastian, job memakai satu slot. Polling, refresh, rekonsiliasi dan pengambilan ulang MP4 memakai task yang ada.
- Progress bar menampilkan angka dari provider. Jika angka belum tersedia, bar bergerak tanpa angka. Saat render selesai, backend mengambil berkas melalui endpoint hasil atau host CDN yang diizinkan, memeriksa MP4 dengan FFprobe, lalu menyediakan pemutar, unduhan dan arsip aset. Untuk codec sumber yang kurang kompatibel dengan browser, FFmpeg menyiapkan salinan H.264/AAC untuk preview. Tombol Unduh memberikan MP4 asli. Jika arsip proyek gagal, unduhan MP4 yang sudah lolos pemeriksaan tetap dapat dipakai.
- Job, pemilik, Task ID, pengiriman yang belum pasti, pengaturan dan anggaran tersimpan di SQLite dalam `.local-private/aiide-video`. Saat pertama berjalan, riwayat JSON sebelumnya disalin. Kredensial berada di penyimpanan terenkripsi yang terpisah.

### Lampiran di Studio Video

Untuk uji lokal ketika katalog akun menampilkan `Seedance2.5 · 720P（全参考 ¥9）`, pilih **Hubmodel · Seedance 2.5 Full Reference 720p** secara eksplisit. Katalog Hubmodel menyebut tarif tetap 9 CNY per job, durasi 5–30 detik, dan enam rasio. Profil multimodal Aragi menerima hingga 30 gambar, 10 MP3, dan 10 video per job. Batas akun untuk ID ini masih perlu dikonfirmasi melalui provider.

Unggah gambar, audio, dan video melalui kolom masing-masing. Ketik `@` untuk memilih lampiran. Penomoran `@image1`, `@audio1`, dan `@video1` terpisah. Geser thumbnail gambar untuk mengubah urutan. Jika gambar yang disebut dalam prompt dihapus, pilih pengganti sebelum mengirim. Untuk tes Hubmodel dari localhost sebagai admin, setiap lampiran dapat dipasangkan dengan URL HTTPS publik untuk file yang sama melalui **Pakai URL HTTPS yang sudah ada**.

Untuk aset unggahan, pasang `ARAGI_PUBLIC_ORIGIN` pada origin HTTPS Aragi. Proxy harus mengizinkan GET dan HEAD ke `/reference-media/` dengan Host publik. Backend memberi layanan tujuan tautan bertanda tangan untuk satu berkas saat job dikirim. Tautan berlaku hingga satu jam, dibatasi oleh sisa masa simpan aset sementara (72 jam sejak unggah). Berkas dibaca dari penyimpanan Aragi. Menghapus aset juga mencabut akses lewat tautannya. Pada localhost tanpa origin publik, lampiran baru dapat disusun dan diperiksa sebelum staging.

## Persiapan staging di VPS dan Cloudflare

1. Gunakan satu proses konsol dan satu volume lokal persisten untuk seluruh direktori `.local-private`. Worker lokal mengambil kunci eksklusif direktori melalui SQLite. Backup konsisten dapat dibuat saat proses berhenti. Lindungi backup karena berisi kredensial dan materi produksi. Uji pemulihan dengan salinan volume terisolasi.
2. Jalankan proses di loopback. Arahkan Cloudflare Tunnel untuk hostname staging yang dipilih ke port konsol; pertahankan Host publik pada permintaan. Isi `ARAGI_PUBLIC_ORIGIN` dengan origin HTTPS persis, misalnya `https://studio.example.org`. Server memeriksa Host, Origin dan token CSRF. Cookie sesi untuk origin publik menggunakan Secure, HttpOnly, dan SameSite=Strict. Password bawaan harus sudah diganti melalui akses lokal sebelum boot dengan origin publik.
3. Mulai staging dengan `STUDIO_OFFLINE=1`. Uji login, pembatasan dua akun, isolasi akses hasil, refresh, restart, kapasitas disk, backup dan restore pada VPS. Untuk uji integrasi dengan pengeluaran riil, tetapkan anggaran dan peroleh persetujuan biaya per submit.
4. Verifikasi live satu job yang disetujui per jalur sasaran, termasuk referensi, biaya aktual, keluaran audio/video, progres, CDN, playback, dan unduhan. Gunakan log provider untuk mencocokkan tagihan. Deploy produksi, DNS, dan pendaftaran Google adalah pekerjaan terpisah dari uji lokal ini.

Rujukan kontrak dapat diperiksa di [Yunhui](https://ai.yunhuiart.cn/yunhui-docs/), [katalog Gway](https://gway.dev/api/pricing), [katalog Hubmodel](https://huatianli.cc/api/pricing), dan [dokumentasi Hubmodel](https://huatianli.cc/docs/).
