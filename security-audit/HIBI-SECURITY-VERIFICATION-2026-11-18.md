# Laporan Verifikasi Keamanan Hikaru Bouken

**Tanggal:** 18 November 2026  
**Status:** Verifikasi statis; belum ada perubahan source code  
**Prioritas:** P1 = paling mendesak; P2 = tinggi; P3 = hardening

## Ringkasan eksekutif

Peninjauan menemukan **3 temuan yang terverifikasi**, termasuk satu temuan tambahan yang tidak ada pada laporan awal:

1. **P1 / HIGH — Penghapusan akun dapat dipicu tanpa autentikasi** melalui fallback callback berbasis email.
2. **P2 / MEDIUM — Body metode pembayaran mencatat nomor kartu penuh ke log.**
3. **P2 / MEDIUM — Token verifikasi email dicatat ke log.**

Dua temuan awal lainnya perlu dikalibrasi: invoice HTML memang memasukkan nilai dinamis tanpa escaping, tetapi bukti yang tersedia hanya menunjukkan potensi self-XSS, bukan eksploitasi lintas pengguna. Secret cron dapat diterima melalui query string, tetapi belum ada bukti bahwa secret benar-benar dikirim atau bocor lewat URL.

## Temuan terverifikasi

| # | Prioritas / Severity | File dan baris | Bukti teknis | Dampak | Rekomendasi | Confidence |
|---|---|---|---|---|---|---|
| 1 | **P1 / HIGH** (tambahan) | `app/auth/callback/route.ts:431-453`; `lib/supabase/middleware.ts:107` | Fallback callback menerima `email` dari query tanpa mewajibkan `code` atau `token_hash`. Jika email cocok dengan akun terverifikasi yang berumur lebih dari lima menit, route menggunakan admin client untuk memanggil `deleteUser` (baris 451). Route `/auth` dapat dijangkau tanpa login menurut kondisi middleware. Hasil `listUsers()` menggunakan halaman default, sehingga jumlah akun yang dapat ditemukan bergantung pada paging Supabase. | Pemanggil anonim yang mengetahui email target berpotensi menghapus akun terverifikasi yang memenuhi kondisi tersebut. Operasi admin membuat dampaknya destruktif. | Hilangkan penghapusan akun dari fallback yang hanya menerima email dan dari callback dengan token hilang/gagal. Hapus hanya akun yang belum terverifikasi melalui proses cleanup terpisah; mensyaratkan token valid dan sekali pakai untuk alur callback. | **9/10** |
| 2 | **P2 / MEDIUM** (temuan awal #2) | `app/api/payment-methods/route.ts:114-119`; `components/account/payment-methods-list.tsx:61-70`; `app/api/payment-methods/[id]/route.ts:33-35` | POST mencatat seluruh `body` sebelum memproses atau menyamarkan nilainya. UI mengirim `card_number`, `card_holder`, `card_brand`, dan `expiry_date`; penyimpanan yang tersamarkan terjadi setelah body dicatat. PATCH juga mencatat body, tetapi UI normal hanya mengirim flag `is_default`; tidak ada bukti alur UI tersebut mengirim nomor kartu melalui PATCH. | Log dapat menyimpan PAN penuh dan data pemegang kartu. Siapa pun yang dapat membaca log atau sistem log terpusat dapat memperoleh data tersebut. UI yang diperiksa tidak mengirim CVV; laporan ini tidak menyatakan bahwa CVV tercatat. | Hapus log body mentah; catat hanya metadata yang aman. Tinjau akses/retensi log lama dan pertimbangkan tokenisasi penyedia pembayaran. | **9/10** |
| 3 | **P2 / MEDIUM** (temuan awal #1) | `app/auth/callback/route.ts:63-75, 78` | `token_hash` dicatat dua kali sebelum dipakai ke `verifyOtp` pada baris 78. Token verifikasi adalah kredensial sekali pakai. | Pihak yang dapat membaca log tepat waktu berpotensi menggunakan token lebih dahulu. Tidak ada bukti yang tersedia tentang akses atau retensi log di deployment. | Jangan mencatat token, kode, atau URL verifikasi penuh. Gunakan indikator non-sensitif seperti `hasTokenHash`, dan redaksi query sensitif pada infrastruktur logging. | **8/10** |

## Temuan awal yang tidak terkonfirmasi sebagai eksploitasi lintas pengguna

### Invoice HTML — perlu hardening; self-XSS saja yang didukung bukti

**Lokasi:** `app/api/orders/[id]/invoice/route.ts:90, 117, 340, 356-359, 376, 404, 408`; sink tampilan `components/account/invoice-display.tsx:58-60`.

Nilai dinamis memang diinterpolasi ke HTML tanpa escaping dan invoice dibuka pada jendela baru menggunakan `document.write`. Namun, query invoice membatasi order ke `user.id` (`route.ts:41-43`), sementara nilai yang tampak berisiko berasal dari profil pemilik order atau data produk. Tidak ditemukan jalur tulis yang memungkinkan penyerang menaruh nilai berbahaya ke data yang kemudian dilihat pengguna lain. Karena itu, bukti saat ini mendukung risiko self-XSS, bukan klaim XSS lintas akun.

**Rekomendasi hardening:** escape setiap nilai sesuai konteks HTML; hindari `document.write` atau gunakan rendering terisolasi/sandbox; pertahankan pemeriksaan kepemilikan order.

### Endpoint cleanup cron — risiko kondisional, belum terbukti terjadi

**Lokasi:** `app/api/cron/cleanup-unverified/route.ts:5, 9-13, 65-67`.

Endpoint menerima secret melalui query string atau header dan menyediakan GET. Namun, pemanggil masih harus mengetahui `NEXT_INTERNAL_CRON_SECRET`; tidak ditemukan pemanggil repo yang membuktikan secret saat ini dikirim dalam URL atau bocor. SQL cron yang diperiksa menjalankan fungsi database langsung, bukan endpoint HTTP ini. Maka bukti belum menunjukkan bypass autentikasi atau kebocoran secret yang benar-benar terjadi.

**Rekomendasi hardening:** terima secret hanya melalui header atau autentikasi cron platform, batasi operasi destruktif ke POST, dan jangan memasukkan secret ke URL. Jika secret pernah digunakan dalam URL, rotasi secret dan tinjau log terkait.

## Perbandingan checkout dan batasan

- Path literal yang diminta, `A:\Hibi\Hi-B`, tidak tersedia pada pemetaan workspace yang diperiksa. Root yang terlihat adalah `A:\Hibi`; `package.json` bernama `my-project` dan route-route yang diminta ada langsung di bawah root tersebut. Struktur dan file cocok dengan proyek yang dimaksud, tetapi hubungan path ini tidak dapat dibuktikan sebagai checkout identik.
- `C:\Hibi` tidak tersedia, sehingga perbandingan isi atau hash file antara kedua checkout tidak dapat dilakukan.
- Repository yang terlihat belum memiliki commit awal dan file-file tampak tidak terlacak; tidak ada baseline commit untuk perbandingan.
- Penilaian dilakukan secara statis. Tidak dilakukan pengujian deployment, akses log, pemanggil cron eksternal, atau penghapusan akun. Tidak ada source code yang diubah; tidak ada commit, push, atau publikasi.
- Tidak ada klaim bahwa area yang tidak dapat diperiksa bebas kerentanan.

## Rencana perbaikan berdasarkan prioritas

1. **P1 — Callback penghapusan akun:** hapus jalur destruktif berbasis email saja. Pisahkan pembersihan akun belum terverifikasi ke proses terbatas yang memeriksa status verifikasi. Tambahkan pengujian bahwa request anonim dengan email, tanpa token valid, tidak dapat menghapus akun apa pun.
2. **P2 — Data pembayaran di log:** hapus logging body mentah pada POST/PATCH. Tinjau dan batasi retensi serta akses log lama yang mungkin memuat PAN. Pastikan pengujian mencegah data kartu muncul di log.
3. **P2 — Token verifikasi di log:** hapus nilai `token_hash` dari seluruh log callback dan terapkan redaksi untuk token/kode pada sistem logging.
4. **P3 — Invoice:** lakukan escaping kontekstual pada semua nilai dinamis dan ganti `document.write` dengan rendering yang lebih aman/terisolasi. Uji input markup sebagai teks serta verifikasi isolasi kepemilikan invoice.
5. **P3 — Cron:** hapus dukungan secret dalam query string, batasi metode HTTP, dan rotasi secret jika pernah disebarkan melalui URL.

**Langkah berikutnya:** tunggu persetujuan sebelum menerapkan salah satu rekomendasi.
