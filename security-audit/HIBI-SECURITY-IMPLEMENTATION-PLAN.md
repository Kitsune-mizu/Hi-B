# Rencana Implementasi Perbaikan Keamanan

**Tanggal:** 18 November 2026  
**Status:** Rencana saja — belum ada source code atau dependency yang diubah  
**Workspace yang tersedia:** `A:\Hibi`

## 1. Workspace dan identitas proyek

- Git melaporkan root repository `A:\Hibi` (`git rev-parse --show-toplevel` menghasilkan `A:/Hibi`), branch `main`.
- Path `A:\Hibi\Hi-B` tidak tersedia pada filesystem yang diperiksa. File proyek dan route yang dirujuk dalam laporan berada langsung di `A:\Hibi`.
- Struktur file tersebut cocok dengan proyek yang sedang diaudit, tetapi tidak dapat dipastikan apakah `A:\Hibi` identik dengan checkout yang sebelumnya disebut `A:\Hibi\Hi-B`, karena checkout itu tidak tersedia untuk dibandingkan.
- `package.json` berisi nama `my-project`; repository belum memiliki commit awal dan file proyek tidak terlacak, sehingga metadata tersebut tidak cukup untuk membuktikan identitas checkout.
- `C:\Hibi` juga tidak tersedia. Perbandingan isi file/hash dengan checkout itu belum dapat dilakukan.

**Kesimpulan:** rencana ini menargetkan source tree yang tersedia di `A:\Hibi`, yang berisi route dan komponen dari temuan audit. Sebelum implementasi, pastikan tidak ada checkout lain yang seharusnya menjadi target.

## 2. Temuan yang diverifikasi ulang

| Prioritas | File / lokasi | Verifikasi terkini |
|---|---|---|
| P1 | `app/auth/callback/route.ts:53-60, 93-150, 256-271, 314-316, 379-393, 427-451`; `lib/supabase/middleware.ts` | Callback menerima email dari query. Ada penghapusan akun melalui fallback ketika token/code tidak tersedia atau verifikasi gagal, dan jalur callback juga dapat menghapus akun lama setelah verifikasi token/code berhasil. `/auth` dapat diakses tanpa sesi. Penghapusan menggunakan admin client; hasil `listUsers()` tidak dipaging secara eksplisit. |
| P2 | `app/api/payment-methods/route.ts:114-119`; `app/api/payment-methods/[id]/route.ts:33-35`; `components/account/payment-methods-list.tsx:61-70` | POST mencatat body mentah sebelum data kartu disamarkan. UI mengirim nomor kartu dan data pemegang/masa berlaku. PATCH juga mencatat body mentah; UI normal yang diperiksa mengirim flag `is_default`, tetapi endpoint menerima dan mencatat body request. |
| P2 | `app/auth/callback/route.ts:63-78, 314-316` | `token_hash` dicatat sebelum `verifyOtp`; alur kompatibilitas juga mencatat `code`. |
| P3 | `app/api/orders/[id]/invoice/route.ts:20-47` dan interpolasi HTML; `components/account/invoice-display.tsx:57-61` | Order dibatasi ke pemiliknya, tetapi nilai dinamis dimasukkan ke HTML tanpa escaping kontekstual dan ditampilkan melalui `document.write`. Bukti mendukung hardening/self-XSS, bukan eksploitasi lintas akun. |
| P3 | `app/api/cron/cleanup-unverified/route.ts:7-13, 65-68`; `script/sql/06_cron_automation.sql`; `script/sql2/06_cron_automation.sql` | Route menerima secret dari query atau header dan GET meneruskan ke POST. Tidak ditemukan pemanggil HTTP di repository; ada cron SQL terpisah yang menjalankan fungsi cleanup database. Konfigurasi deployment aktif belum diketahui. |

## 3. Rencana perubahan minimal

### P1 — Batasi penghapusan akun pada proses yang aman

**File utama:** `app/auth/callback/route.ts`  
**File terkait untuk pemeriksaan alur:** `app/actions/auth-cleanup.ts`, `app/auth/sign-up/page.tsx`, `lib/supabase/middleware.ts`

**Perubahan yang direncanakan**

- Hapus efek penghapusan akun dari fallback callback yang hanya memiliki email.
- Pada token/code yang tidak ada atau gagal diverifikasi, pertahankan respons/redirect error yang sesuai tanpa mencari dan menghapus akun berdasarkan email.
- Pada token/code yang berhasil diverifikasi, jangan menghapus akun hanya karena umur akun lebih dari lima menit; pertahankan alur sukses verifikasi dan navigasi yang ada.
- Jika penghapusan akun belum terverifikasi masih diperlukan, jalankan hanya melalui mekanisme cleanup terpisah yang memeriksa status belum terverifikasi secara eksplisit dan menggunakan akses server yang sesuai. Jangan menggunakan callback verifikasi untuk cleanup tersebut.
- Jangan langsung memakai ulang `app/actions/auth-cleanup.ts` sebagai mekanisme cleanup: pemeriksaan menemukan action itu dipanggil sebelum signup dan menghapus profil `public.users` berdasarkan email sebelum memeriksa status verifikasi. Nilai perilaku dan dampaknya secara terpisah sebelum mengubah atau menggunakannya.

**Alasan:** callback yang dapat dijangkau anonim tidak boleh menghapus akun berdasarkan email, dan keberhasilan verifikasi tidak boleh berujung pada penghapusan akun.

**Risiko/kompatibilitas:** pengguna dengan link lama atau callback gagal mungkin melihat pesan/redirect berbeda dari perilaku cleanup lama. Pertahankan jalur verifikasi valid dan jangan mengubah kontrak route yang tidak terkait.

**Regresi yang direncanakan**

- Request tanpa token/code dengan email target tidak pernah memanggil admin `deleteUser`.
- Token/code invalid dengan email target tidak pernah menghapus akun.
- Token/code valid tetap memverifikasi akun dan menghasilkan redirect sukses, termasuk untuk akun yang lebih tua dari lima menit.
- Uji cleanup terpisah—jika memang diperlukan—memastikan akun terverifikasi tidak pernah dihapus.

**Target test:** `app/auth/callback/route.test.ts` (jika test harness proyek mendukung route handler).

### P2 — Hilangkan logging body pembayaran

**File:** `app/api/payment-methods/route.ts`, `app/api/payment-methods/[id]/route.ts`

**Perubahan yang direncanakan**

- Hapus logging seluruh body POST dan PATCH.
- Jika diagnostik diperlukan, catat hanya metadata yang tidak sensitif dan memang diperlukan, bukan PAN, nama pemegang kartu, masa berlaku, atau body request mentah.
- Jangan mengubah format request/response, validasi, atau perilaku penyimpanan kartu yang sudah ada.
- Setelah perubahan, tinjau akses dan retensi log deployment yang mungkin sudah berisi PAN; tindakan terhadap sistem log produksi memerlukan persetujuan/akses terpisah.

**Alasan:** body POST berisi nomor kartu sebelum proses penyamaran; redaksi setelah logging tidak mencegah data masuk ke log.

**Risiko/kompatibilitas:** log diagnostik yang bergantung pada body lengkap tidak akan lagi berisi payload. API dan UI seharusnya tetap kompatibel karena perubahan hanya pada logging.

**Regresi yang direncanakan**

- POST dengan nomor kartu penanda tidak menulis PAN atau body mentah ke logger.
- PATCH dengan body penanda juga tidak mencatat body mentah.
- Respons API dan data yang disimpan tetap mengikuti perilaku lama, termasuk penyamaran nomor kartu.

**Target test:** `app/api/payment-methods/route.test.ts` dan `app/api/payment-methods/[id]/route.test.ts`.

### P2 — Hilangkan logging token/kode verifikasi

**File:** `app/auth/callback/route.ts`

**Perubahan yang direncanakan**

- Hapus nilai `token_hash` dan `code` dari log callback.
- Pertahankan diagnostik non-sensitif yang diperlukan, misalnya jenis alur atau indikator boolean bahwa token tersedia.
- Jangan mengubah pertukaran token/code, validasi, maupun redirect verifikasi yang berhasil.
- Periksa konfigurasi logging infrastruktur untuk redaksi query sensitif secara terpisah; konfigurasi deployment tidak dapat diverifikasi dari source.

**Alasan:** token/kode adalah kredensial verifikasi yang dapat disalahgunakan jika terbaca dari log.

**Risiko/kompatibilitas:** observabilitas tidak lagi menampilkan kredensial; gunakan metadata aman untuk troubleshooting.

**Regresi yang direncanakan**

- Spy logger memastikan nilai `token_hash` dan `code` tidak pernah muncul dalam pesan log.
- Alur token/code valid tetap memverifikasi dan mengarahkan pengguna seperti sebelumnya.
- Alur token invalid tetap mengembalikan hasil error yang sama tanpa logging rahasia.

**Target test:** tambahkan kasus ke `app/auth/callback/route.test.ts`.

### P3 — Hardening invoice HTML

**File:** `app/api/orders/[id]/invoice/route.ts`, `components/account/invoice-display.tsx`

**Perubahan yang direncanakan**

- Escape nilai dinamis sesuai konteks HTML sebelum dimasukkan ke invoice.
- Kurangi atau hilangkan penggunaan `document.write` untuk HTML dinamis; pilih rendering yang mempertahankan perilaku buka/cetak invoice tanpa mengeksekusi markup tak tepercaya.
- Pertahankan filter kepemilikan order yang membatasi invoice ke `user.id`.

**Alasan:** escaping kontekstual mencegah nilai profil/produk diperlakukan sebagai markup aktif; pembatasan kepemilikan tetap menjadi kontrol akses penting.

**Risiko/kompatibilitas:** encoding yang keliru dapat mengubah tampilan karakter khusus. Pastikan konten normal tetap tampil dan fungsi buka/cetak tetap tersedia.

**Regresi yang direncanakan**

- Nilai berisi tag/script tampil sebagai teks, bukan dieksekusi.
- Pengguna tetap tidak dapat mengambil invoice order milik pengguna lain.
- Tampilan dan fungsi cetak invoice normal tetap berfungsi.

**Target test:** `app/api/orders/[id]/invoice/route.test.ts`; jika komponen rendering diubah, `components/account/invoice-display.test.tsx`.

### P3 — Hardening autentikasi cron

**File:** `app/api/cron/cleanup-unverified/route.ts`; kemungkinan pemanggil deployment di luar repository perlu diperiksa sebelum implementasi.

**Perubahan yang direncanakan**

- Hanya terima secret melalui header; secret di query string tidak boleh mengotorisasi request.
- Tolak GET dengan `405 Method Not Allowed` alih-alih meneruskan ke POST.
- Pertahankan operasi cleanup hanya pada metode yang dimaksudkan dan sesudah autentikasi valid.
- Sebelum mengubah kontrak, konfirmasi konfigurasi pemanggil cron eksternal. Jika secret pernah dikirim di URL, rotasi secret dan tinjau log terkait.

**Alasan:** URL dapat tersimpan di access/proxy log atau history, sedangkan metode GET berisiko dipanggil tanpa sengaja.

**Risiko/kompatibilitas:** pemanggil eksternal yang saat ini memakai GET atau query secret akan berhenti berfungsi. Repository tidak menunjukkan pemanggil HTTP aktif; validasi konfigurasi deployment diperlukan.

**Regresi yang direncanakan**

- Secret yang hanya ada di query ditolak dan tidak menjalankan cleanup.
- Header secret valid tetap dapat menjalankan operasi yang diotorisasi.
- GET mengembalikan 405 dan tidak memanggil fungsi cleanup.
- Secret tidak muncul pada log aplikasi.

**Target test:** `app/api/cron/cleanup-unverified/route.test.ts`.

## 4. Kesiapan pengujian dan batasan

- `package.json` tidak memiliki skrip test aplikasi atau dependensi test runner. File `*.test.cjs` di `security-audit/` menguji validator laporan, bukan route aplikasi.
- Nama file test di atas adalah target usulan, bukan file yang sudah ada. Sebelum implementasi, periksa apakah test harness dapat digunakan; jangan menambah dependency tanpa bukti bahwa dependency memang diperlukan dan persetujuan.
- Pengujian yang direncanakan harus fokus pada regresi keamanan dan perilaku yang dipertahankan. Tidak ada test yang dijalankan pada tahap perencanaan ini.
- Tidak ada source code, dependency, konfigurasi, atau riwayat Git yang diubah.

## 5. Urutan implementasi setelah persetujuan

1. P1 — hilangkan penghapusan akun dari callback dan uji semua jalur token/email.
2. P2 — hapus logging body pembayaran; verifikasi payload tidak masuk log.
3. P2 — hapus logging token/kode callback; verifikasi alur autentikasi tetap berfungsi.
4. P3 — escape invoice dan harden rendering; uji konten markup serta kepemilikan order.
5. P3 — konfirmasi pemanggil cron, lalu terapkan header-only/POST-only dan uji tanpa efek samping.

**Berhenti di tahap rencana. Implementasi menunggu persetujuan pengguna.**
