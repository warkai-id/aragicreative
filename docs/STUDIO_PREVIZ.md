# Studio Previz

Studio Aragi dapat meneruskan brief yang tersimpan dan nomor revisi proyek ke Studio Previz dari langkah Cerita atau Review. Pilihan penyusunan prompt mengikuti alur target, mapping, dan QC yang sudah ada. Di Studio Previz mandiri, admin dan operator dapat mengetik naskah atau mengimpor TXT dan DOCX (DOC lama memerlukan textutil di macOS). Impor dan perencanaan berlangsung di server lokal tanpa job provider. Mengubah teks setelah transfer membuat salinan mandiri. Mengganti revisi proyek di tab lain membuat referensi revisi lama ditolak saat menyusun rencana.

## Paket rencana Aragi

`GET /api/previz/targets` mengembalikan profil dari katalog lokal dan status renderer. Target untuk perencanaan belum menjamin saldo, akses model, atau penerimaan vid-ref oleh provider. Rasio adalah irisan kemampuan model dan renderer Bejo CP002. `POST /api/previz/plan` menerima story, model, ratio, seconds, requirements, dan mode. Mode manual menerima manualClips dengan seconds dan direction per klip. Backend menguji setiap durasi serta totalnya. Mode otomatis menyeimbangkan durasi klip dan memetakan kalimat menurut panjang teks. Sutradara dapat memeriksa hasil pemetaan sebelum produksi.

JSON unduhan menggunakan schema `aragi.previz.plan.v1` dengan source, storyHash, target, mode, requirements, fps, ratio, durationSeconds, shots dan clips. source.kind bernilai standalone atau workflow. Referensi workflow juga membawa projectId, revision, dan title. Setiap klip memiliki id, order, shotIds, direction serta startFrame inklusif dan endFrameExclusive pada 24 fps. Status planned menyatakan posisi dalam rencana. Batas keluaran model tercatat sebagai minSeconds/maxSeconds. referenceSeconds adalah batas total durasi video referensi yang diketahui per request. Nilai null berarti belum terverifikasi. Satu rencana 180 detik dapat memuat enam klip 30 detik untuk profil WT/G5-v2; jumlah itu tidak mengalokasikan enam slot generate. Kuota dua job aktif per akun berlaku saat benar-benar mengirim ke antrean video.

## Render Clean Previz di Warkai lokal

1. Jalankan Warkai Previz Visual (build c4c8950 atau kompatibel) dan Aragi di komputer yang sama. Port Warkai standar 4318. Jika berubah, atur WARKAI_PORT pada kedua proses.
2. Dari langkah Cerita atau Review di Studio Aragi, pilih **Siapkan Video Previz**. Untuk prompt, pilih jalur penyusunan prompt seperti biasa. Studio Previz juga menerima cerita mandiri.
3. Pilih model tujuan, rasio dan durasi, kemudian **Susun klip → Hasilkan Video Previz**. Aragi mengirim rencana Clean lokal. Durasi, ID shot dan batas frame dikirim bersama arahan produksi.
4. Klik **Buka Warkai untuk pengarahan dan render**. Tinjau staging, pemain, dan kamera. Jalankan ekspor Clean di Warkai dan biarkan tab render terbuka.
5. Kembali ke **Hasil Previz** di Aragi. Status diperbarui saat halaman aktif. Jika pengarahan menghasilkan ID batch baru, pilih **Hubungkan batch hasil ekspor**, lalu tempel ID atau tautan batch yang benar-benar diekspor.
6. Saat tiap klip siap, periksa rentang waktunya, putar MP4 atau klik **Unduh MP4**. Kesiapan file menunjukkan hasil enkode tersedia. Penilaian visual tetap di tangan Director.

Riwayat batch disimpan per akun di backend lokal. Operator hanya dapat menautkan batch awal miliknya atau revisi yang membawa identitas pengiriman tersebut. Admin juga dapat mengambil batch Clean lain yang sudah ada di Warkai lokal. Komunikasi renderer memakai loopback dan tidak mengirim API key provider. Endpoint penghubung dibatasi untuk akses lokal. Server memeriksa ukuran dan SHA-256 sebelum menyajikan MP4 pada origin Aragi dan mendukung HTTP Range untuk pemutaran. Saat ditonton atau diunduh, byte MP4 berasal dari penyimpanan Warkai; folder batch Warkai harus tetap tersedia.
