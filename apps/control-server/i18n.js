/** Creative-facing translations; no credentials or production data stored in browser. */
(()=>{
 const pairs=[
 ['Lanjut dengan Google','Continue with Google'],['Gunakan akun Google untuk masuk atau mendaftar.','Use your Google account to sign in or register.'],['Harga per job','Job prices'],['Lanjutkan dengan akun Google untuk membuka studio.','Continue with your Google account to open the studio.'],
  ["Kredit saya", "My credit"],
  ["Saldo dan pemakaian pribadi di semua studio.", "Your balance and usage across all studios."],
  ["Pengelolaan kredit", "Credit management"],
  ["Konfirmasi dana tim dan cocokkan biaya dengan laporan provider.", "Confirm team funds and reconcile costs against provider statements."],
  ["Saldo tersedia", "Available balance"],
  ["Dana ditahan", "Funds on hold"],
  ["Pemakaian aktual", "Actual usage"],
  ["Draf, preview lokal, dan unduh ulang hasil tersimpan Rp0.", "Drafts, local previews and repeat downloads cost Rp0."],
  ["Nominal top-up (Rp)", "Top-up amount (Rp)"],
  ["Ajukan top-up", "Request a top-up"],
  ["Permintaan top-up", "Top-up requests"],
  ["Top-up dan alokasi", "Top-ups and allocations"],
  ["Pemakaian per studio", "Usage by studio"],
  ["Saldo pengguna dalam rupiah. Biaya transfer ditanggung admin.", "User balances are in rupiah. The admin covers transfer fees."],
  ["Muat ulang transaksi", "Refresh transactions"],
  ["Belum ada transaksi.", "No transactions yet."],
  ["Penerima", "Recipient"],
  ["Jenis transaksi", "Transaction type"],
  ["Top-up pribadi", "Personal top-up"],
  ["Alokasi tim", "Team allocation"],
  ["Koreksi", "Adjustment"],
  ["Jumlah (Rp)", "Amount (Rp)"],
  ["Referensi transaksi unik", "Unique transaction reference"],
  ["ID permintaan atau transaksi terkait", "Related request or transaction ID"],
  ["Alasan koreksi", "Reason for adjustment"],
  ["Catat kredit", "Record credit"],
  ["Pemakaian dan rekonsiliasi", "Usage and reconciliation"],
  ["Sumber biaya", "Cost source"],
  ["Tagihan provider", "Provider invoice"],
  ["Penggunaan terukur × tarif resmi", "Measured usage × official rate"],
  ["Bukti unik per baris tagihan / laporan", "Unique invoice or statement line reference"],
  ["Sumber konversi", "Conversion basis"],
  ["Tagihan dalam rupiah", "Invoice amount in rupiah"],
  ["Biaya dalam unit asal (USD/CNY/kredit)", "Cost in original units (USD/CNY/credits)"],
  ["Kuantitas penggunaan terukur", "Measured quantity"],
  ["Tarif per blok (unit asal)", "Rate per block (original units)"],
  ["Ukuran blok tarif", "Rate block size"],
  ["Admin menanggung selisih di atas persetujuan pengguna", "Admin absorbs the excess above the approved amount"],
  ["Verifikasi biaya", "Verify cost"],
  ["Pembelian saldo provider dan kurs", "Provider purchases and exchange rates"],
  ["Satuan", "Unit"],
  ["Unit yang diterima", "Units received"],
  ["Harga pembelian tanpa biaya transfer (Rp)", "Purchase price excluding transfer fees (Rp)"],
  ["Biaya transfer admin (Rp)", "Admin transfer fee (Rp)"],
  ["Referensi pembelian", "Purchase reference"],
  ["Simpan pembelian", "Save purchase"],
  ["Estimasi penahanan dana", "Estimated hold"],
  ["ID model", "Model ID"],
  ["Satuan estimasi", "Estimate basis"],
  ["Per permintaan", "Per request"],
  ["Per blok karakter suara", "Per speech character block"],
  ["Ukuran blok", "Block size"],
  ["Batas per blok (Rp)", "Cap per block (Rp)"],
  ["Verifikasi biaya otomatis", "Automatic cost verification"],
  ["Cocokkan dengan laporan provider", "Reconcile with provider statement"],
  ["Karakter TTS berhasil", "Successful TTS characters"],
  ["Jumlah gambar dari provider", "Number of provider images"],
  ["Total token dari provider", "Total tokens reported by provider"],
  ["Pembelian saldo", "Credit purchase"],
  ["Harga per blok (unit asal)", "Price per block (original units)"],
  ["Unit penggunaan per blok", "Usage units per block"],
  ["Referensi tarif resmi yang mencakup seluruh biaya", "Official rate reference covering the full cost"],
  ["Simpan estimasi", "Save estimate"],
  ["Riwayat top-up, alokasi, dan koreksi", "Top-up, allocation and adjustment history"],
  ["Terverifikasi", "Verified"],
  ["Menunggu admin", "Awaiting admin"],
  ["Dikonfirmasi", "Confirmed"],
  ["Konfirmasi top-up", "Confirm top-up"],
  ["Transaksi tersimpan.", "Transaction saved."],
  ["Review selisih", "Review excess"],
  ["Tanggal", "Date"],
  ["Biaya pengguna", "User charge"],
  ["Biaya provider", "Provider cost"],
  ["Bukti biaya", "Billing evidence"],
  ["Ditahan", "On hold"],
  ["Menunggu verifikasi biaya", "Awaiting cost verification"],
  ["Dana dilepas", "Funds released"],
  ["Pembuatan audio sedang nonaktif. Kamu tetap bisa menyimpan draf narasi.", "Audio generation is off. You can still save narration drafts."],
  ["Saldo tersedia belum mencukupi.", "Insufficient available balance."],
  ["Admin belum mengisi estimasi model ini.", "The admin has not configured an estimate for this model."],
  ["Periksa nominal rupiah.", "Check the amount in rupiah."],
  ["Referensi transaksi sudah digunakan.", "This transaction reference has already been used."],
  ["Bukti biaya sudah tercatat. Gunakan koreksi untuk perubahan.", "This cost is already recorded. Use an adjustment to change it."],
  ["Estimasi biaya berubah. Periksa lagi.", "The estimated cost has changed. Please review it."],
  ["Video dan Gerak mengikuti batas rupiah jalur video. Isi estimasi model lain berdasarkan kontrak provider. Debit akhir mengikuti bukti pemakaian.", "Video and Motion use the video route cap. Set other model estimates from the provider contract. Final charges follow verified usage."],
 ['Login Google dibatalkan. Kamu bisa mencoba lagi.','Google sign-in was cancelled. You can try again.'],['Sesi login berakhir. Mulai lagi dari halaman ini.','Your sign-in session expired. Please start again.'],['Akun Google ini belum terdaftar. Pilih Daftar dengan Google.','This account is new to Aragi. Choose Sign up with Google.'],['Akses akun ini telah dicabut. Hubungi admin Aragi.','Access was revoked. Contact your Aragi admin.'],['Ruang kerja lama belum dapat dihubungkan. Periksa kode atau hubungi admin.','Your previous workspace could not be linked. Check your code or contact an admin.'],['Aragi belum dapat memverifikasi akun Google. Coba lagi.','Aragi could not verify your Google account. Please try again.'],['Periksa kode operator lama.','Check your previous operator code.'],['Google belum dapat dihubungi. Coba lagi.','Google sign-in is unavailable. Please try again.'],['Terlalu banyak percobaan. Coba lagi nanti.','Too many attempts. Try again later.'],['Password admin belum diterima.','The admin password was not accepted.'],

 ['Masuk dengan Google','Sign in with Google'],['Daftar dengan Google','Sign up with Google'],['Masuk Admin','Admin sign-in'],['Password admin','Admin password'],['Masuk ke Dashboard Admin','Sign in to the admin dashboard'],['Kembali ke login pengguna','Back to user sign-in'],['Akun pengguna','User accounts'],['Login Google belum diaktifkan oleh admin.','Google sign-in has not been enabled by the admin.'],['Sudah punya kode operator lama?','Already have an operator code?'],['Kode untuk menghubungkan karya lama saat mendaftar','Code to link your previous work during sign-up'],['Masuk untuk membuka karya tersimpan, atau buat akun Aragi dengan Google.','Sign in to open your saved work, or create an Aragi account with Google.'],

 ['Tampilan awal','Workspace view'],['Pengguna','User'],['Kode akses atau password tim','Access code or team password'],['Pilih tampilan studio, lalu masuk dengan aksesmu.','Choose your workspace view, then sign in.'],['Akses admin diperlukan. Pilih Pengguna untuk masuk dengan kode operator.','Admin access is required. Choose User to sign in with an operator code.'],
 ['Jika revisi membuat batch baru, tempel tautan batch yang diekspor di Warkai.','If a revision creates a new batch, paste the link to the batch exported from Warkai.'],
 ['Hasilkan Video Previz','Generate Previz video'],['Hasil Previz','Previz results'],['Batch tersimpan','Saved batches'],['Hubungkan batch hasil ekspor','Connect an exported batch'],['ID batch atau tautan Warkai','Batch ID or Warkai link'],['Hubungkan','Connect'],['Buka Warkai untuk pengarahan dan render','Open Warkai to direct and render'],
 ['Siapkan Video Previz','Prepare Previz video'],['Lanjut ke penyusunan prompt','Continue to prompt planning'],['Arahan produksi (opsional)','Production direction (optional)'],['Contoh: ikuti arah pandang tokoh dan pertahankan posisi pintu.','Example: follow the actor’s eyeline and keep the door in the same position.'],['Pembagian klip','Clip planning'],['Multiklip otomatis','Automatic multi-clip'],['Manual berbantuan','Assisted manual'],['Durasi dan arahan per klip','Duration and direction per clip'],['Satu klip per baris. Tulis detik, lalu arahan opsional setelah tanda |. Total harus sama dengan durasi cerita.','Enter one clip per line. Specify seconds followed by an optional | and direction. The total must match the story duration.'],
 ['Cerita atau skenario','Story or screenplay'],['Model tujuan','Target model'],['Durasi cerita (detik)','Story duration (seconds)'],['Impor dokumen cerita · TXT, DOCX, DOC · 5 MB','Import a story document · TXT, DOCX, DOC · 5 MB'],['Susun klip','Plan clips'],['Unduh rencana klip','Download clip plan'],['Susun dan render aset yang sudah tersedia','Assemble and render existing assets'],['Siapkan klip previsualisasi dari cerita atau skenario.','Plan previsualization clips from a story or screenplay.'],
 ['Aktif untuk job baru','Enabled for new jobs'],['Antrean tim','Team queue'],['Pengaturan provider','Provider settings'],['Slot provider','Provider slots'],['Provider manual','Manual provider'],['Otomatis','Automatic'],['Batas biaya per klip (Rp)','Cost ceiling per clip (Rp)'],['Sisa anggaran lokal (Rp)','Available local budget (Rp)'],['Simpan pengaturan','Save settings'],['Akun operator lokal','Local operator accounts'],['Buat kode masuk','Create sign-in code'],['Nama operator','Operator name'],['Provider & Kredit','Providers & Credit'],['Isi batas biaya berdasarkan tarif akun dan saldo yang sudah diperiksa. Reservasi mengurangi anggaran lokal ketika job masuk.','Enter the verified account rate and available balance. Queued jobs reserve the local budget.'],
 ['Hasilkan Gerak','Generate Motion'],['Model gambar','Image model'],['Ukuran keluaran','Output size'],['Periksa API gambar','Check image API'],['Hasil gambar','Image results'],['Riwayat generate gambar','Image generation history'],['Unduh gambar','Download image'],['Lampirkan hasil','Attach result'],['Gerak Kamera','Camera Motion'],['Referensi Gerak','Motion Reference'],['Kontrol Karakter','Character Control'],['Hasil gerak','Motion results'],['Unduh video gerak','Download motion video'],['Cek pengaturan lokal','Check local settings'],['Gerakan kamera','Camera movement'],

 ['Hasil generate AIIDE','AIIDE video result'],['Buka Aset','Open assets'],['Simpan ke Aset proyek aktif','Save to current project assets'],
 ['AIIDE menolak parameter permintaan. Tidak ada video yang dapat diunduh.','AIIDE rejected the request parameters. No video is available to download.'],['Task gagal di AIIDE. Tidak ada video yang dapat diunduh.','The AIIDE task failed. No video is available to download.'],
  ['Pengaturan video','Video settings'],
  ['Ceritakan videomu dan pilih model.','Describe your video and choose a model.'],
  ['AIIDE · Backend lokal','AIIDE · Local backend'],
  ['Model video','Video model'],
  ['Hasil Video','Video results'],
  ['Engine AIIDE terhubung','AIIDE engine connected'],
  ['model video didukung','supported video models'],
  ['Generate memerlukan konfirmasi biaya.','Paid generation requires confirmation.'],
  ['Uji Mode Lokal tanpa biaya.','Local testing is free.'],
  ['Batas generate harian tercapai.','Daily generation limit reached.'],
  ['Status AIIDE belum dimuat','AIIDE status has not loaded yet'],
  ['Status AIIDE belum dapat diperiksa','AIIDE status could not be verified'],
  ['Key video AIIDE belum tersedia','No available AIIDE video key'],
  ['AIIDE terhubung tanpa model video yang cocok','AIIDE connected with no compatible video models'],
  ['Key ditolak AIIDE','AIIDE rejected the key'],
  ['Pemeriksaan katalog dibatasi AIIDE','AIIDE rate-limited the catalog check'],
  ['Mode video offline','Video engine offline'],
  ['Belum ada permintaan video. Hasil muncul setelah tugas selesai.','No video requests yet. Results appear when a task finishes.'],
  ['Periksa riwayat tugas','Check task history'],
  ['Status tugas tersedia di riwayat video.','Check video history for the task status.'],
  ['Belum ada hasil video.','No video results yet.'],

 ['▧  Aset','▧  Assets'],['Aset','Assets'],['Aset tersimpan','Saved assets'],['Kelola media lokal untuk produksi.','Manage local production media.'],['Tambah gambar, video, atau audio','Add images, video, or audio'],['Lampirkan ke video','Attach to video'],['Belum ada aset tersimpan.','No saved assets.'],['Setiap file disimpan 72 jam sejak diunggah. Waktu hapus tertera pada setiap aset.','Each file is kept for 72 hours after upload. Its deletion time is shown on the card.'],
 ['Ganti Password','Change Password'],['Password tim','Team password'],['Password saat ini','Current password'],['Password baru','New password'],['Ulangi password baru','Confirm new password'],['Simpan password','Save password'],['Penerbit API key','API key issuer'],['Pilih penyedia','Select provider'],['Masukkan password tim untuk membuka studio.','Enter the team password to open the studio.'],
 ['Mulai Cerita','Start a Story'],['Lihat Storyboard','View Storyboard'],['Ruang untuk cerita.','Room for stories.'],['Arah untuk setiap frame.','Direction for every frame.'],['Mulai dari naskah, bentuk identitas visual, dan siapkan produksi dalam satu ruang kerja.','Start with a script, shape visual identity, and prepare production in one workspace.'],['Cerita & Identitas','Story & Identity'],['Shot & Visual','Shots & Visuals'],['Produksi & Review','Production & Review'],
 ['Perluas prompt','Expand prompt'],['Ringkas tampilan','Collapse prompt'],['Gunakan untuk Gambar','Use in Image Studio'],['Karakter dan gaya visual','Characters and visual style'],
 ['Pilih dari pustaka lokal','Choose from local library'],['Cari nama media','Search media by name'],['Media yang dapat dilampirkan','Available media'],['Lampirkan media','Attach media'],['Belum ada media yang dapat dipilih','No available media'],['Tidak ada media yang cocok','No matching media'],['Gambar referensi','Reference images'],
 ['Cari aktivitas, draf, atau tugas video','Search activity, drafts, or video tasks'],['Tugas video di perangkat ini','Video tasks on this device'],['Status tugas','Task status'],['Semua status','All statuses'],['Siap diputar','Ready to play'],['Dalam proses','In progress'],['Perlu diperiksa','Needs attention'],['Pakai di Studio Previz','Use in Previz Studio'],
 ['Tambahkan gambar atau klip ke susunan film.','Add an image or clip to the timeline.'],['Simpan susunan terbaru sebelum render.','Save timeline changes before rendering.'],['Siap merender MP4 di perangkat ini.','Ready to render an MP4 on this device.'],
 ['Tidak ada aktivitas yang cocok.','No matching activity.'],['Tidak ada draf yang cocok.','No matching drafts.'],['Tidak ada tugas yang cocok.','No matching tasks.'],['Belum ada tugas video di perangkat ini.','No video tasks on this device.'],
 ['Gambar & audio MP3','Images & MP3 audio'],['Video referensi (MP4)','Video references (MP4)'],['Alat tes lokal & draf','Local tests & drafts'],['URL publik aset ini','Public URL for this asset'],
 ['Klik tag untuk memasukkannya ke prompt. Untuk live, pasangkan file dengan URL publik aset yang sama.','Click a tag to insert it into the prompt. For live generation, pair each file with its matching public asset URL.'],
 ['Tempel key AIIDE untuk Video. Koneksi dan katalog diperiksa tanpa membuat video.','Paste an AIIDE key for Video. Connection and catalog checks do not generate videos.'],
 ['Pengaturan lanjutan / provider lain','Advanced settings / other providers'],
 ['Pilih penyedia secara manual untuk key selain AIIDE. Aktivasi otomatis gambar dan video saat ini mendukung AIIDE, sesuai model pada katalog key.','Select the provider manually for non-AIIDE keys. Automatic image/video activation supports AIIDE according to the key model catalog.'],
 ['Otomatis jika dikosongkan','Automatic if left blank'],
 ['Simpan Draf Gambar','Save Image Brief'],['Siapkan di Buat Video','Prepare in Video Studio'],['Render Film Lokal','Render Local Film'],['Uji Mode Lokal','Test Mode Locally'],['Ekspor Paket Tim','Export Team Package'],['Impor Paket Tim','Import Team Package'],['Simpan Draf Gerak','Save Motion Brief'],['Setujui Aset','Approve Asset'],['Minta Revisi','Request Revision'],['Simpan Susunan','Save Timeline'],['Keluar','Sign Out'],
 ['Periksa Koneksi','Check Connection'],
 ['Buka Draf','Open Draft'],['Muat Cerita Terbaru','Load Latest Story'],['Draf versi lama tidak menyimpan teks narasi.','Older drafts did not store narration text.'],
 ['Beranda','Overview'],['Proyek & Cerita','Projects & Story'],['Storyboard & Karakter','Storyboard & Characters'],['Studio Gambar','Image Studio'],['Buat Video','Generate Video'],['Studio Gerak','Motion Studio'],['Studio Suara','Voice Studio'],['Studio Previz','Previz Studio'],['Alur Otomatis','Automation'],['Alur Produksi','Production Workflow'],['Persetujuan','Approvals'],['Riwayat','History'],['Kunci API','API Keys'],['Status Sistem','System Status'],['Panduan & Ketentuan','Help & Terms'],
 ['▦  Beranda','▦  Overview'],['▣  Proyek & Cerita','▣  Projects & Story'],['▥  Storyboard & Karakter','▥  Storyboard & Characters'],['▧  Studio Gambar','▧  Image Studio'],['▶  Buat Video','▶  Generate Video'],['◉  Studio Gerak','◉  Motion Studio'],['◖  Studio Suara','◖  Voice Studio'],['▤  Studio Previz','▤  Previz Studio'],['◇  Alur Otomatis','◇  Automation'],['✓  Persetujuan','✓  Approvals'],['◷  Riwayat','◷  History'],['⚙  Kunci API','⚙  API Keys'],['♢  Status Sistem','♢  System Status'],['ⓘ  Panduan & Ketentuan','ⓘ  Help & Terms'],
 ['MENU UTAMA','MAIN MENU'],['STUDIO KREATIF','CREATIVE STUDIOS'],['PRODUKSI','PRODUCTION'],['PENGATURAN','SETTINGS'],['KREASI VISUAL AI','AI VISUAL CREATION'],['Semua karya dalam satu tempat.','All your creative work in one place.'],['● Mode uji coba','● Preview mode'],['ARAGI STUDIO','ARAGI STUDIO'],['SELAMAT DATANG','WELCOME'],
 ['Dari ide menjadi karya visual.','Turn ideas into visual stories.'],['Rencanakan cerita, siapkan gambar dan video, lalu lihat hasilnya di satu studio.','Plan stories, prepare images and videos, and review results in one studio.'],['Semua fitur dalam satu studio','Everything in one studio'],['Mulai ide dan simpan cerita.','Start ideas and save stories.'],['Atur karakter serta adegan.','Plan characters and scenes.'],['Pilih model dan buat draf video.','Choose a model and prepare a video.'],['Ikuti tahapan pembuatan karya.','Follow your production steps.'],['Kelola akun layanan AI.','Manage AI service accounts.'],['Lihat kesiapan fitur.','View feature availability.'],['Mode Studio','Studio Mode'],['Rencana Adegan','Planned Scenes'],['Status Karya','Project Status'],['Biaya API','API Costs'],['Informasi karya saat ini','Current project information'],['Uji coba','Preview'],
 ['Buat cerita, gambar, video, dan kelola karya dalam satu tempat.','Create stories, images, videos and manage your work in one place.'],['Mode uji coba: beberapa fitur masih dalam pengembangan. Tidak ada biaya API yang dijalankan.','Preview mode: some features are still being developed. No paid AI requests will run.'],['Masuk ke Studio','Sign In'],['Masukkan kode akses operator yang diberikan saat aplikasi dijalankan.','Enter the operator access code shown when the app starts.'],['Kode akses','Access code'],['Masuk','Sign In'],['Belum masuk.','Not signed in.'],
 ['Tulis cerita dan siapkan karakter untuk karya berikutnya.','Write a story and prepare characters for your next project.'],['Draf','Draft'],['Nama proyek','Project name'],['Gaya visual','Visual style'],['Naskah / Cerita','Screenplay / Story'],['Karakter — satu karakter per baris: NAMA | tampilan | pakaian','Character — one per line: NAME | appearance | wardrobe'],['Jumlah shot per adegan','Shots per scene'],['Perkiraan durasi per shot (detik)','Estimated duration per shot (seconds)'],['Periksa Cerita','Check Story'],['Simpan Proyek','Save Project'],['Ekspor Cerita','Export Story'],['Impor Cerita','Import Story'],['Pengeluaran AI','AI Spend'],['Belum ada laporan biaya terverifikasi','No verified spending report yet'],['Siap digunakan','Ready'],['Belum masuk','Not signed in'],['Buka Storyboard →','Open Storyboard →'],['Simpan cerita dulu sebelum melanjutkan ke storyboard.','Save your story before moving to the storyboard.'],['Masuk untuk menyiapkan draf.','Log in to prepare a draft.'],
 ['Atur adegan, karakter, dan arahan visual secara berurutan.','Organize scenes, characters, and visual direction.'],['Perencanaan','Planning'],['CERITA → KARAKTER → ADEGAN → GAMBAR → VIDEO','STORY → CHARACTER → SCENE → IMAGE → VIDEO'],['Ubah cerita','Edit story'],['Belum ada adegan. Buat proyek dan cerita dahulu.','No planned shots yet. Prepare a project under Projects & Story.'],
 ['Siapkan gambar','Prepare Images'],['Tulis gambaran visual atau gunakan ide dari storyboard.','Describe your visual idea or use a storyboard prompt.'],['Konsep gambar','Image concept'],['Gunakan shot pertama','Use first shot'],['Gunakan prompt untuk video →','Use prompt for video →'],['Pustaka referensi','Reference Library'],['Gerakan','Motion'],['Buat video dari gambar, video referensi, atau lanjutkan cuplikan.','Animate an image, use a reference video, or extend a clip.'],['Pilihan yang tersedia bergantung pada model video.','Available options depend on the video model.'],['Belum tersedia','Not available yet'],['Rencanakan suara karakter atau narasi di sini.','Plan character dialogue or narration here.'],['Gunakan suara seseorang hanya dengan izin yang sah.','Only use someone’s voice with their permission.'],
 ['Studio Suara / Voice Studio','Voice Studio'],['Buat narasi dari teks. Dengarkan hasilnya, lalu gunakan di video.','Create narration from text, listen to the result and use it in your video.'],['Penyedia suara / Provider','Speech provider'],['Bahasa / Language','Language'],['Suara / Voice','Voice'],['Teks narasi / Narration','Narration text'],['Kecepatan bicara / Speaking speed','Speaking speed'],['Periksa Naskah','Check Text'],['Simpan Draf Suara','Save Speech Draft'],['Buat Suara (Berbayar)','Generate Speech (Paid)'],['Kunci API untuk Studio Suara','Voice Studio API Key'],['Kunci suara terpisah dari kunci Video AI. Kunci tidak ditampilkan kembali setelah disimpan.','Speech keys are separate from video keys and are never shown again after saving.'],['Simpan Kunci Suara','Save Voice Key'],['Hasil Suara / Audio Result','Audio Result'],['Pakai sebagai Referensi Video','Use in Video Studio'],['Riwayat Suara / Voice History','Voice History'],['Hasil voice-over akan muncul di sini setelah berhasil dibuat.','Generated voice-over will appear here when ready.'],['Belum ada narasi tersimpan.','No narration yet.'],
 ['Buat Video AI','Create AI Video'],['Pilih model, tulis ide, atur video, lalu tambahkan referensi.','Choose a model, describe your idea, set video options and add references.'],['Siapkan video','Prepare Video'],['Buat videomu','Create your video'],['Pilih model dan cara membuat video','Choose model & generation mode'],['Model Seedance','Seedance model'],['Jenis pembuatan','Generation mode'],['Deskripsi video','Creative prompt'],['Rasio gambar','Aspect ratio'],['Durasi','Duration'],['Resolusi','Resolution'],['Buat audio','Generate audio'],['Tanda air','Watermark'],['Draf cepat (480p)','Draft preview (480p)'],['Pengaturan tambahan','Advanced settings'],['Tambahkan referensi','Reference attachments'],['Karakter, produk, gambar, gerakan, dan audio','Character, product, keyframe, motion and audio'],['＋ Pilih gambar / video / audio','＋ Choose image / video / audio'],['Tambahkan ke Pustaka','Add to Library'],['Periksa Pengaturan','Check Settings'],['Simpan Draf Video','Save Video Draft'],['Pratinjau Video','Video Preview'],['Video yang selesai akan tampil di sini.','Your finished video will appear here.'],['Belum ada video','No video yet'],['Detail Pembuatan','Creation Details'],['Draf video terbaru','Recent video drafts'],['Muat ulang','Refresh'],['Saat ini tombol Siapkan hanya menyimpan draf. Video AI baru dibuat setelah layanan diaktifkan dan disetujui.','Saving a draft does not create a paid video. Video generation requires approved activation.'],
 ['Lihat hasil video dari proses yang sudah disiapkan.','Preview video output from your prepared work.'],['Penyuntingan video lengkap akan tersedia setelah integrasi berikutnya.','Full video editing will be available after the next integration.'],['Perencanaan Karya','Project Planning'],['Siap digunakan untuk draf dan pratinjau.','Available for drafts and previews.'],['Tersedia','Available'],['Video AI Aktif','Live AI Video'],['Belum aktif. Admin perlu menghubungkan layanan terlebih dahulu.','Not active. An administrator needs to connect a service.'],['Segera hadir','Coming soon'],['Publikasi','Publishing'],['Masih dalam tahap uji coba.','Still in preview mode.'],['Status Studio','Studio Status'],['Lihat fitur yang siap dicoba dan yang masih disiapkan.','See which features are ready and which are coming next.'],['Fitur yang belum tersedia tidak akan berjalan otomatis.','Unavailable features do not run automatically.'],['Tidak ada pembuatan video berbayar tanpa persetujuan.','No paid video creation without approval.'],
 ['Pengaturan Kunci API','API Key Settings'],['Tambahkan kunci untuk layanan teks, gambar, dan video. Kunci yang disimpan tidak akan ditampilkan lagi.','Add keys for text, image and video services. Saved keys are never shown again.'],['Hanya admin','Admin only'],['Creative AI','Creative AI'],['Satu kelompok untuk teks dan gambar, bila penyedia mendukung keduanya.','One group for text and images when supported by the provider.'],['Video AI','Video AI'],['Kelompok tersendiri untuk Seedance dan layanan video lainnya.','A separate group for Seedance and other video services.'],['Tambah Kunci API','Add API Key'],['Untuk layanan','Service group'],['Teks & Gambar','Text & Image'],['Video','Video'],['Penyedia','Provider'],['Nama kunci','Key name'],['Kunci API','API key'],['Batas permintaan per hari','Daily request limit'],['Prioritas (1 paling tinggi)','Priority (1 is highest)'],['Tambahkan Kunci','Add Key'],['Masuk untuk menambahkan kunci.','Sign in to add a key.'],['Kelola Pemilihan Kunci','Automatic Key Selection'],['Kelompok','Group'],['Cara memilih kunci','Key selection'],['Prioritas','Priority'],['Bergantian','Round robin'],['Simpan Aturan','Save Rule'],['Cek Pilihan Kunci','Preview Key Selection'],['Belum ada pemeriksaan.','Not checked yet.'],['Daftar Kunci Tersimpan','Saved Keys'],['Belum ada kunci.','No keys yet.'],['Batas harian di sini adalah pengaturan internal. Sisa saldo dan batas akun penyedia belum diperiksa otomatis. Tidak ada request AI berbayar yang dijalankan.','Daily limits here are local settings. Provider balance and limits are not checked automatically. No paid AI calls will run.'],['Aktif','Enabled'],['Nonaktif','Disabled'],['Hapus','Delete'],['Aktifkan','Enable'],['Matikan','Disable'],
 ['Pelajari fitur, cara menggunakan studio, dan informasi penting untuk pengguna.','Learn the features, how to use the studio, and important user information.'],['Proyek & Cerita','Projects & Story'],['Mulai dari ide cerita, buat karakter, lalu susun adegan untuk storyboard.','Start with a story, create characters, and arrange scenes on a storyboard.'],['Gambar & Video','Images & Video'],['Pilih model, atur ukuran dan durasi, tulis deskripsi, lalu tambahkan gambar atau video referensi.','Choose a model, set size and duration, write a prompt, and add reference media.'],['Review & Hasil','Review & Results'],['Periksa draf dan hasil. Karya yang disetujui bisa disiapkan untuk tahap berikutnya.','Check drafts and results. Approved work can move to the next stage.'],['Cara menggunakan Aragi','How to use Aragi'],['Buka','Open'],['dan simpan ide karya.','and save your creative idea.'],['Atur karakter serta adegan di','Set characters and scenes in'],['Masuk ke','Go to'],[', pilih model dan tulis arahan visual.',', choose a model and describe the visuals.'],['Tambahkan referensi bila dibutuhkan, lalu simpan draf.','Add references if needed, then save a draft.'],['Tinjau karya di','Review work in'],['dan','and'],['Fungsi setiap menu','What each menu does'],['Studio Gambar untuk referensi visual, Studio Gerak untuk gerakan, Studio Suara untuk narasi, Studio Previz untuk melihat hasil, Kunci API untuk mengatur layanan AI.','Image Studio prepares references, Motion Studio handles movement, Voice Studio plans narration, Previz Studio previews results, and API Keys connects services.'],['Kunci API dan biaya','API keys and billing'],['Hanya admin yang boleh memasukkan API key. Setiap penyedia punya ketentuan, kuota, dan biaya sendiri. Batas harian Aragi tidak menggantikan batas asli penyedia. Pembuatan video berbayar tidak berjalan tanpa aktivasi dan persetujuan.','Only admins can add API keys. Each provider sets its own terms, quotas, and prices. Aragi limits do not replace provider limits. Paid video creation requires activation and approval.'],['Privasi dan keamanan karya','Privacy and content safety'],['Unggah hanya materi yang berhak Anda gunakan. Jangan mengunggah dokumen rahasia, wajah, suara, atau karya orang lain tanpa izin. Simpan kunci API hanya melalui halaman pengaturan, bukan di naskah atau deskripsi video.','Only upload content you have rights to use. Do not upload confidential files, faces, voices, or third-party work without permission. Enter API keys only in Settings, never in prompts.'],['Ketentuan penggunaan (draf)','Terms of use (draft)'],['Gunakan Aragi secara sah dan bertanggung jawab. Pengguna bertanggung jawab atas izin atas aset, hak cipta, persetujuan subjek, dan kelayakan konten. Fitur percobaan belum menjamin ketersediaan atau hasil akhir. Penggunaan layanan pihak ketiga tunduk pada kebijakan masing-masing penyedia. Ketentuan final perlu disetujui pemilik produk sebelum dirilis publik.','Use Aragi lawfully and responsibly. Users are responsible for their assets, copyright, subject consent, and content suitability. Preview features do not guarantee availability or final results. Third-party services follow their own policies. Final terms require product-owner approval before public release.'],['Informasi yang perlu diketahui pengguna','Important information for users'],['Model AI dapat menghasilkan hasil yang berbeda dari deskripsi. Periksa karakter, dialog, dan kualitas video sebelum publikasi. Hubungi admin studio untuk pertanyaan akun, saldo, persetujuan, atau laporan masalah.','AI models may create results that differ from prompts. Review characters, dialogue, and video quality before publishing. Contact the studio admin for account, billing, approval, or support questions.'],
 ['Susun Storyboard','Build Storyboard'],['Hasilkan Gambar','Generate Image'],['Gunakan Storyboard','Use Storyboard'],['Lanjut ke Video →','Continue to Video →'],['Hasilkan Gerakan','Generate Motion'],['Hasilkan Suara','Generate Speech'],['Hasilkan Video','Generate Video'],['Simpan Draf','Save Draft'],['Hasilkan Film Contoh','Render Sample Film'],['Buka Alur Produksi →','Open Production Workflow →'],['Video Live','Live Videos'],['Unduh MP4','Download MP4'],['Periksa Hasil','Check Result'],
 ['Masuk untuk menyiapkan draf.','Sign in to prepare a draft.'],
 ['Perencanaan karya','Project planning'],['Pilih rasio sesuai model.','Select an aspect ratio supported by the model.'],
 ['Model Seedance','Seedance model'],['Jenis pembuatan','Generation mode'],['Rasio gambar','Aspect ratio'],['Durasi','Duration'],['Resolusi','Resolution'],['Deskripsi video','Video description'],
 ['Pilih model dan jenis video','Choose a model and video type'],['Buat videomu','Create your video'],['Tambahkan referensi','Add references'],['Draf video terbaru','Recent video drafts'],['Seed (opsional)','Seed (optional)'],
 ['Pengaturan sesuai. Draf bisa disimpan.','Settings look good. You can save the draft.'],['Draf video berhasil disimpan. Belum ada biaya.','Video draft saved. No charges.'],
 ['Video contoh siap diputar.','Sample video is ready to play.'],['Belum ada paket karya.','No creative package yet.'],['Tidak ada hasil untuk ditinjau.','Nothing to review yet.'],
 ['Tulis ide dan siapkan cerita berikutnya.','Write your next idea and story.'],['Susun karakter, adegan, dan arahan visual.','Arrange characters, scenes and visual direction.'],['Siapkan ide dan referensi visual.','Prepare ideas and visual references.'],['Pilih model dan siapkan video.','Choose a model and prepare a video.'],['Beri gerakan pada gambar dan cuplikan.','Bring images and clips to life.'],['Rencanakan dialog dan narasi.','Plan dialogue and narration.'],['Tinjau dan lihat hasil video.','Review and watch finished videos.'],['Ikuti tahap pembuatan karya.','Follow the production steps.'],['Tinjau hasil sebelum melanjutkan.','Review results before continuing.'],['Lihat aktivitas dan draf terbaru.','View activity and recent drafts.'],['Kelola layanan AI untuk tim.','Manage AI services for the team.'],['Lihat fitur yang siap digunakan.','See what is available.'],['Pelajari cara menggunakan Aragi.','Learn how to use Aragi.'],
 ['ARAGI STUDIO · Satu aplikasi untuk semua karya','ARAGI STUDIO · One app for your creative work'],['Mode uji coba','Preview mode'],['Pilih bahasa antarmuka','Choose interface language'],['Bahasa / Language','Language / Bahasa']
 ];
 const translations=new Map();for(const [id,en] of pairs){translations.set(id,{id,en});translations.set(en,{id,en});}
 const excluded='script,style,pre,code,textarea,[data-no-translate]';
 let current='id',busy=false,pending=false;
 const trim=(str)=>str.trim();
 function translateValue(raw){const core=trim(raw),t=translations.get(core);if(!t)return raw;
   const a=raw.match(/^\s*/)?.[0]||'',b=raw.match(/\s*$/)?.[0]||'';
   return a+t[current]+b;
 }
 function apply(){if(busy)return;busy=true;try{
   document.documentElement.lang=current;
   const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
   while((node=walker.nextNode())){
     if(node.parentElement?.closest(excluded))continue;
     const out=translateValue(node.nodeValue);if(out!==node.nodeValue)node.nodeValue=out;
   }
   for(const el of document.querySelectorAll('[placeholder], [aria-label]')){
     for(const attr of ['placeholder','aria-label'])if(el.hasAttribute(attr)){
       const val=el.getAttribute(attr),out=translateValue(val);if(out!==val)el.setAttribute(attr,out);
     }
   }
   const s=document.getElementById('language-switch');if(s&&s.value!==current)s.value=current;
  }finally{busy=false;}}
 function schedule(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;apply();});}
 function setLanguage(lang){if(!['id','en'].includes(lang))return;current=lang;try{localStorage.setItem('aragi.language',lang);}catch{}apply();}
 try{const v=localStorage.getItem('aragi.language');if(v==='en')current='en';}catch{}
 const s=document.getElementById('language-switch');s?.addEventListener('change',()=>setLanguage(s.value));
 const observer=new MutationObserver(schedule);observer.observe(document.body,{subtree:true,childList:true,characterData:true});
 apply();window.AragiLang={get language(){return current;},setLanguage,apply};
})();
