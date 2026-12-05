# Acuan spesifikasi video Aragi

Diperiksa 6 Des 2026 WIB. Cocokkan nama model persis atau alias yang benar-benar dibuktikan. Kartu yang namanya mirip, dukungan UI provider, dan batas model upstream bukan jaminan bahwa key atau route API menerima kombinasi tertentu.

| Model | Bukti dan batas yang dipakai |
| --- | --- |
| Hubmodel Seedance 2.5 Route 3 | Kartu **Seedance2.5 · 720P（全参考）**: 720p, 4–30 detik, ¥0,468/detik. Gambar, video, dan audio didukung di katalog; Longlong menyebut 30/10/10. Tes 6 Des: dua audio total ±41,4 detik ditolak dan biaya ¥2,34 dikembalikan. Angka maksimum audio belum dipublikasikan untuk nama katalog ini. 20.000 karakter adalah batas Aragi, bukan janji provider. Entri Route 3 lain di docs berharga flat ¥6, bukan sumber tarif kartu ini. |
| Hubmodel Seedance 2.5 S | Kartu: maksimum 30 gambar/10 video/10 audio; 10 MB per file. Aragi pilot mengizinkan 720p, 5–30 detik, ¥0,35/detik. Batas prompt 8.000 karakter terbukti dari penolakan provider. Tidak ada angka durasi total audio di kartu. |
| Hubmodel Lanchi B | Nama persis lama tidak muncul ketika dicari ulang di Model Plaza; ¥7,50 per klip adalah catatan historis, bukan tarif live yang baru diverifikasi. Jangan pilih untuk tes baru sebelum katalog key dan tarif aktual cocok. |
| Hubmodel HT 2.5 Full Reference | Kartu HT-2.5（满血·官链）: 4–30 detik; 30 gambar/10 video/10 audio. Harga per detik 480p ¥0,30 / 720p ¥0,45 / 1080p ¥1,20 / 4K ¥3,00; minimal 4 detik. Kandidat Aragi hanya menyiapkan 720p pilot dengan opt-in manual. Kombinasi API, batas durasi audio, hasil, dan biaya aktual belum dibuktikan. |
| 888API Seedance 2.5 Flash 720p | Dokumentasi ID seedance2.5-flash-720p: 720p 4–30 detik, ¥0,20/detik; maks 10 gambar/5 audio, tanpa video referensi; durasi audio total maksimal 30 detik. Angka ini adalah batas provider untuk Flash; angka 30 detik pada model tanpa batas resmi adalah standar internal Aragi, bukan klaim provider. |
| 888API Lite / 720 Max | Dokumentasi saat diperiksa menyatakan Lite dan 720 Max tidak menerima job baru. Simpan profil lama hanya sebagai riwayat/kandidat verifikasi ulang; jangan gunakan untuk Generate sampai provider mengonfirmasi pembukaan kembali. |
| 888API Magi | Beberapa varian Magi di dokumen sedang maintenance. Profil Aragi tetap tidak aktif hingga nama, tarif, dan ketersediaan persis dapat diverifikasi. |

Sumber utama: [Hubmodel Model Plaza](https://huatianli.cc/pricing), [Hubmodel Docs](https://huatianli.cc/docs/), [888API Docs](https://888api.xin/docs). Temuan langsung dari tes Aragi melengkapi katalog, tetapi satu penolakan tidak membuktikan ambang numerik.

## Standar penampilan di Studio Video

- Tampilkan mode yang aktif, batas prompt dan sumbernya, jumlah gambar/video/audio, format audio, ukuran file individual yang terverifikasi, batas total ukuran dan durasi video, resolusi/rasio/durasi hasil, serta estimasi harga. Beda mode berarti beda lampiran. Untuk Otomatis, jangan mengambil batas satu model sebagai janji semua rute.
- Jika provider belum menyatakan batas durasi referensi, standar Aragi adalah total audio ≤30 detik dan total video ≤30 detik, terpisah. Aturan yang lebih ketat tetap menang: total video tidak melebihi durasi hasil untuk profil relevan (jadi hasil 5 detik tetap membatasi video ke sekitar 5 detik). Validator juga menjaga total ukuran video referensi hingga 10.000.000 byte bila profil menetapkannya. Ini batas Aragi, bukan klaim universal provider. Tidak memotong prompt, video, atau audio otomatis.
- Bedakan kegagalan lokal sebelum pengiriman, penolakan audio oleh provider setelah ada task, dan timeout render. Konfirmasi refund dari riwayat, bukan hanya pesan error.
- Uji ulang satu perubahan: dua cuplikan audio pendek, satu per karakter; jaga master, model, gambar, video dan prompt yang sama. Audit Task ID, MP4 atau alasan gagal, dan debit/refund sebelum tes lain.
