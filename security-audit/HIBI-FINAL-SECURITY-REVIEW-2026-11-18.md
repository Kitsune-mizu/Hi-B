# Final Security Review — Hikaru Bouken

**Tanggal:** 18 November 2026  
**Root yang ditinjau:** `A:\Hibi`  
**Mode:** Review read-only atas perubahan implementasi dan alur terkait

## Ringkasan

Perbaikan callback, logging pembayaran/token, dan invoice konsisten dengan tujuan keamanan; review tidak menemukan regresi nyata pada login, verifikasi token/code, API pembayaran, atau pemilik invoice. Satu risiko akses kontrol **MEDIUM** masih ada pada server action cleanup yang dipanggil dari halaman signup: pemanggil anonim yang mengetahui email dapat memicu penghapusan akun Auth yang belum terverifikasi dan sudah berumur lima menit. Perubahan yang ada membatasi dampak ke akun belum terverifikasi, tetapi belum mengotorisasi pemanggil.

Endpoint cron sengaja tidak diubah. Integrasi deployment eksternal belum tersedia untuk memastikan perubahan kontraknya aman.

## Temuan

| # | Severity | File / baris | Temuan dan bukti | Rekomendasi |
|---|---|---|---|---|
| 1 | **MEDIUM** | `app/actions/auth-cleanup.ts:9-62`; dipanggil dari `app/auth/sign-up/page.tsx:39-42` | `cleanupUnverifiedUser(email)` adalah server action yang dipanggil dari alur signup publik. Fungsi memeriksa email, status belum terverifikasi, dan umur akun ≥5 menit, lalu menggunakan admin client untuk menghapus user Auth dan profilnya. Tidak ada pemeriksaan sesi/otorisasi pemilik email atau pembatasan frekuensi. Pemanggil anonim yang mengetahui email dapat menghapus akun yang masih belum terverifikasi. Status belum terverifikasi membatasi dampak, tetapi pemanggil dapat mengganggu proses signup/verifikasi target. | Hilangkan pemanggilan cleanup destruktif dari signup publik dan gunakan cleanup terjadwal yang berjalan di sisi server setelah memverifikasi status akun. Validasi job database/cron produksi sebelum menjadikannya mekanisme pengganti. Jika cleanup harus dipicu pengguna, rancang ulang dengan bukti kepemilikan/otorisasi dan proteksi penyalahgunaan. |

### Catatan risiko rendah / belum terbukti sebagai kerentanan

- Callback masih dapat mengarahkan ke login dengan status “verified” setelah pemeriksaan admin berdasarkan email, termasuk fallback ketika token tidak ada atau gagal. Review tidak menemukan bahwa jalur tersebut membuat sesi baru atau memungkinkan takeover; namun status sukses/log verifikasi tanpa bukti token pada request dapat membingungkan dan membocorkan status akun. Pertimbangkan menampilkan respons netral atau hanya menandai sukses setelah token/code valid.
- Nama file pada respons invoice API disanitasi, tetapi `download` attribute di komponen masih menggunakan `orderNumber` dari props. Browser biasanya menormalkan nama unduhan; tidak ditemukan bukti XSS. Sanitasi nama client-side dapat disamakan pada perubahan mendatang.
- Nilai numerik invoice menggunakan `toFixed()`. Data tidak valid dapat membuat respons 500, tetapi ini tidak dinilai sebagai eksploitasi keamanan berdasarkan bukti yang ada.

## Validasi alur dan perubahan

### Signup, cleanup, login, dan verifikasi email

- Signup masih menjalankan cleanup sebelum `signUpUser()`. Perilaku ini mempertahankan retry signup, tetapi menjadi sumber temuan MEDIUM di atas karena cleanup dapat dipicu dari alur publik.
- Cleanup tidak lagi menghapus profil berdasarkan email sebelum memeriksa Auth. Target harus ditemukan sebagai akun belum terverifikasi dan berumur minimal lima menit; penghapusan profil dilakukan berdasarkan ID setelah penghapusan Auth berhasil.
- Login tetap memeriksa kredensial, status verifikasi, dan profil; pengguna yang belum terverifikasi tetap logout dan diarahkan ke proses verifikasi.
- Callback tetap mendukung `token_hash` dan fallback `code`. Pemanggilan `deleteUser()` dan batas umur lima menit telah dihilangkan dari callback. Token/code valid tetap menuju alur sukses; tidak ada penghapusan akun dari fallback email-only.
- Tidak ada pengujian runtime terhadap Supabase atau kasus race antara pengecekan status akun dan penghapusan cleanup.

### API pembayaran

- Pemeriksaan autentikasi dan pembatasan akses berdasarkan `user_id`/ID metode pembayaran tetap ada pada GET/POST/PATCH/DELETE.
- Log body mentah, payload pembayaran, dan hasil insert/update telah dihapus dari POST/PATCH. Nomor kartu yang disimpan tetap dimasking sebelum insert.
- Review source tidak menemukan log yang mencatat data kartu pada jalur yang diubah. Logging error database tetap ada, tetapi tidak menerima body request secara eksplisit.

### Invoice

- Query invoice tetap membatasi order ke `user.id`.
- Nilai dinamis yang relevan—nomor invoice, nama produk, kuantitas, tanggal, nama/email/telepon/alamat, metode pembayaran, dan status—di-escape sebelum dimasukkan ke HTML.
- CSP tersedia pada response dan dokumen HTML. Nama file di header disanitasi.
- Komponen membuka HTML melalui Blob URL, memutus `opener`, dan tidak lagi menggunakan `document.write`. Gaya `@media print` tetap ada sehingga invoice dapat dibuka dan dicetak dari tab invoice.
- Penilaian browser bersifat source-based; tidak dilakukan uji manual di browser.

### Endpoint cron

- `app/api/cron/cleanup-unverified/route.ts` tidak berubah.
- Endpoint tetap menerima secret melalui query/header dan GET meneruskan ke POST. Risiko kebocoran secret melalui URL tetap kondisional; repository tidak membuktikan bahwa integrasi eksternal aktif menggunakan query string.
- Sebelum hardening header-only/POST-only, identifikasi dan uji pemanggil deployment eksternal. Jangan ubah kontrak sebelum kompatibilitas terkonfirmasi.

## `next-env.d.ts` dan validasi toolchain

`next-env.d.ts:3-7` masih berisi marker konflik Git antara:

- `import "./.next/dev/types/routes.d.ts";`
- `import "./.next/types/routes.d.ts";`

Jangan menyimpan marker konflik atau memilih kedua import sekaligus. Solusi yang disarankan adalah menyelesaikan file generated berdasarkan versi Next.js yang terpasang dan membiarkan Next menghasilkan ulang referensi route types. Jangan mengeditnya secara manual tanpa memastikan alur build/dev proyek; file tersebut sendiri menyatakan agar tidak diedit. Setelah regenerasi, periksa `git diff` dan pastikan hanya output generated yang diharapkan berubah.

| Pemeriksaan | Hasil |
|---|---|
| `git diff --check` | Lulus |
| `npx tsc --noEmit` | Gagal pada marker konflik di `next-env.d.ts:3,5,7` |
| Type-check dengan file konflik dikecualikan | Lulus pada 225 file proyek (validasi implementasi sebelumnya) |
| `npm run lint` | Tidak berjalan: executable `eslint` tidak tersedia dan tidak tercantum di dependency |
| Unit test | Tidak tersedia: tidak ada skrip `test`, test runner aplikasi, atau file test route |
| `npm run build` | Lulus dalam review; perubahan sementara pada generated output dikembalikan ke keadaan sebelumnya |
| Runtime Supabase/browser/deployment | Tidak diuji |

## Rekomendasi prioritas

1. **MEDIUM:** Hapus cleanup destruktif dari server action signup publik. Validasi mekanisme cleanup terjadwal yang memang aktif di production sebelum menjadikannya pengganti.
2. **MEDIUM:** Tambahkan regression tests untuk cleanup, callback token/code, API pembayaran, dan rendering invoice setelah test harness tersedia. Jangan menambah dependency sebelum kebutuhan dan pilihan runner disetujui.
3. **Hardening:** Selesaikan marker `next-env.d.ts` melalui regenerasi Next yang sesuai, kemudian jalankan ulang type-check, ESLint, dan build.
4. **Hardening:** Verifikasi pemanggil cron eksternal dan cara penyimpanan secret; setelah itu baru putuskan perubahan metode/transport dan rotasi secret bila diperlukan.
5. **Hardening:** Uji alur buka/cetak invoice di browser serta uji input markup pada profil dan produk.

**Kesimpulan:** perbaikan callback, logging sensitif, dan invoice tidak menunjukkan regresi keamanan baru pada pemeriksaan statis. Cleanup signup publik masih memerlukan tindak lanjut; cron belum diubah karena batasan integrasi eksternal. Tidak ada perubahan source, dependency, commit, atau push selama final review.
