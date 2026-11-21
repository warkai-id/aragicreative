# Studio Previz

Studio Aragi dapat meneruskan brief yang tersimpan dan nomor revisi proyek ke Studio Previz dari langkah Cerita atau Review. Pilihan penyusunan prompt mengikuti alur target, mapping, dan QC yang sudah ada. Di Studio Previz mandiri, admin dan operator dapat mengetik naskah atau mengimpor TXT dan DOCX (DOC lama memerlukan textutil di macOS). Impor dan perencanaan berlangsung di server lokal tanpa job provider. Mengubah teks setelah transfer membuat salinan mandiri. Mengganti revisi proyek di tab lain membuat referensi revisi lama ditolak saat menyusun rencana.

## Paket rencana Aragi

`GET /api/previz/targets` mengembalikan profil dari katalog lokal dan status renderer. Target untuk perencanaan belum menjamin saldo, akses model, atau penerimaan vid-ref oleh provider. Rasio adalah irisan kemampuan model dan renderer Bejo CP002. `POST /api/previz/plan` menerima story, model, ratio, seconds, requirements, dan mode. Mode manual menerima manualClips dengan seconds dan direction per klip. Backend menguji setiap durasi serta totalnya. Mode otomatis menyeimbangkan durasi klip dan memetakan kalimat menurut panjang teks. Sutradara dapat memeriksa hasil pemetaan sebelum produksi.

JSON unduhan menggunakan schema `aragi.previz.plan.v1` dengan source, storyHash, target, mode, requirements, fps, ratio, durationSeconds, shots dan clips. source.kind bernilai standalone atau workflow. Referensi workflow juga membawa projectId, revision, dan title. Setiap klip memiliki id, order, shotIds, direction serta startFrame inklusif dan endFrameExclusive pada 24 fps. Status planned menyatakan posisi dalam rencana. Batas keluaran model tercatat sebagai minSeconds/maxSeconds. referenceSeconds adalah batas total durasi video referensi yang diketahui per request. Nilai null berarti belum terverifikasi. Satu rencana 180 detik dapat memuat enam klip 30 detik untuk profil WT/G5-v2; jumlah itu tidak mengalokasikan enam slot generate. Kuota dua job aktif per akun berlaku saat benar-benar mengirim ke antrean video.

## Penghubung ke Bejo

Bejo melaporkan status PARSIAL pada CP002, commit 7961e5b. Encoder CP002 menerima frame dari browser dan menghasilkan satu MP4 proyek. Penghubung batch yang menerima rencana Aragi dan mengembalikan MP4 per clipId menunggu persetujuan rancangan Bejo. JSON rencana ini belum merupakan input native CP002.

Untuk tes lintas engine, gunakan satu cerita yang sama melalui kedua pintu masuk. Kirim versi sumber, hash, arahan, rasio, fps, ordered clipId, shotIds dan rentang frame. Penghubung harus menghormati batas manual. Jika pengarahan kamera atau blocking masih diperlukan, kembalikan status needs_direction. Untuk setiap klip hasil, cocokkan clipId, frame pertama/akhir, jumlah frame terukur, rasio, dimensi, checksum MP4 serta hasil QC. Bedakan keberhasilan ekspor teknis dan persetujuan kreatif. Sebelum aktivasi, buktikan pemulihan sesudah restart, cancel, dan pengulangan aman tanpa render ganda menggunakan fixture lokal. Integrasi provider vid-ref memerlukan pemeriksaan batas input aktual per model secara terpisah.

