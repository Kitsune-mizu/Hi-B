# Supabase - Hibi

Folder ini berisi konfigurasi Supabase, seed development, dan riwayat migration.

## Isi folder

- `config.toml` - konfigurasi Supabase CLI untuk development lokal.
- `migrations/` - rangkaian migration SQL bertimestamp yang menjadi riwayat perubahan schema.
- `seed.sql` - fixture produk untuk database lokal/disposable. Bukan data Production.

## Aturan migration Production

1. Migration yang sudah diterapkan ke Production adalah riwayat deployment. **Jangan menghapus, menggabungkan, mengganti nama, atau mengedit migration yang sudah applied.**
2. Perubahan schema selanjutnya harus dibuat sebagai migration baru:
   `npx supabase migration new nama_perubahan`
3. Periksa rencana sebelum deployment:
   `npx supabase migration list --remote`
   `npx supabase db push --dry-run --remote`
4. Terapkan hanya migration baru yang sudah ditinjau:
   `npx supabase db push --remote`
5. Pastikan selesai:
   `npx supabase migration list --remote`
   `npx supabase db push --dry-run --remote`

Migration historis dapat berisi definisi tabel yang kemudian dihapus oleh migration baru. Itu disengaja: rangkaian migration harus dapat membangun database dari nol dan berakhir pada schema terbaru. Jangan mengedit migration lama untuk menghilangkan jejak sejarahnya.

## Migration terakhir yang diterapkan

`20261128002422_remove_unused_database_tables.sql` menghapus tabel yang tidak dipakai oleh runtime aplikasi: `categories`, `coupons`, `coupon_usage`, `shipping_methods`, `user_sessions`, `verification_logs`, dan `audit_logs`. Migration ini tidak memakai `CASCADE`.

Migration lanjutan yang sudah tercatat di production:

- `20261205045300_atomic_profile_addresses.sql`
- `20261205045304_atomic_security_attempts.sql`
- `20261205050441_sync_legacy_address_atomically.sql`
- `20261205050513_sync_legacy_address_atomically.sql`
- `20261205050604_normalize_legacy_address_mirror.sql`
- `20261205051130_private_phone_change_reservations.sql`
- `20261209120000_gap_analysis_inventory_search_payments_queue.sql`
- `20261210062724_remove_unused_pg_graphql_extension.sql`
- `20261210073226_remove_exact_unused_index_duplicates.sql`
- `20261210091839_remove_redundant_prefix_indexes.sql`
- `20261211110000_enrich_login_history_telemetry.sql`

Migration terbaru menambahkan kolom nullable `ip_address` dan `user_agent` pada `public.login_history`.

 
## Admin device binding dan mode akun (12 Desember 2026)

Migration berikut telah tercatat di Production:

- `20261212113143_admin_device_binding` - membuat penyimpanan binding perangkat khusus server.
- `20261212161000_enforce_admin_device_session_rls` - menegakkan pasangan perangkat dan Auth session. File migration ini sudah applied dan tidak boleh diedit.

Migration berikut juga telah tercatat di Production:

- `20261212170000_admin_device_link_modes` - menambahkan `users.device_link_required` dengan default `true`. Akun yang sudah ada tetap berada dalam mode linked.

Migration berikut telah masuk ke `main` dan tercatat **sudah diterapkan ke Production pada 13 Desember 2026**, setelah deployment aplikasi berhasil:

- `20261213011500_admin_operator_module_access` - membatasi `private.is_admin_safe()` untuk linked admin dan memperkenalkan helper RLS khusus modul Products/Orders/Inventory. Policy notifikasi saat itu masih linked-admin-only; parity notifikasi diterapkan oleh migration berikutnya.
- `20261213064928_admin_operator_notifications_parity` - menyamakan RLS empat policy notifikasi untuk linked admin dan operator, melakukan backfill riwayat notifikasi operasional dengan deduplikasi per detik, dan memasang trigger otomatis saat akun menjadi admin.

Migration linked-device terbaru:

- `20261213080610_admin_device_platform_passkeys` - menambahkan referensi passkey platform pada `public.admin_device_links`. Cookie HttpOnly tetap menjadi jalur cepat; saat cookie hilang, linked admin harus membuktikan kepemilikan autentikator platform yang sama melalui WebAuthn.
- `20261213081449_secure_admin_device_passkey_credential` dan `20261213081515_normalize_device_passkey_credential_id` - memverifikasi dari server bahwa credential ID benar-benar dimiliki akun terkait dan flag Supabase Auth menyatakan `backup_eligible=false` serta `backed_up=false`. Credential yang tersinkron ke perangkat lain ditolak.
- `20261213081642_reload_passkey_verifier_schema` - memuat ulang cache schema PostgREST agar RPC verifier tersedia bagi service-role client.
- `20261213082053_fix_device_passkey_credential_validation` - mengganti regex kuantifier yang tidak didukung PostgreSQL dengan pemeriksaan panjang + karakter credential.
- `20261213082053_fix_device_passkey_credential_validation` - mengganti rentang kuantifier regex yang tidak kompatibel dengan PostgreSQL menjadi validasi panjang dan karakter credential yang aman.

**Konfigurasi Auth Production yang wajib sebelum mengandalkan fallback passkey:**

1. Buka Supabase Dashboard → Authentication → Passkeys, lalu aktifkan Passkey authentication.
2. Tetapkan **Relying Party ID** ke domain produksi Hi-B tanpa skema atau path (contoh format: `shop.example.com`).
3. Daftarkan origin produksi yang tepat pada **Relying Party Origins** (contoh format: `https://shop.example.com`). Gunakan origin yang sama dengan domain aplikasi yang dibuka admin.
4. Jangan mengubah RP ID setelah passkey didaftarkan; kredensial yang sudah ada akan tidak berlaku bila RP ID berubah.
5. Browser client Hi-B sudah mengaktifkan opt-in eksperimen `auth.experimental.passkey`; fitur Supabase Auth Passkey sendiri masih berstatus **Experimental** dan API dapat berubah.

Untuk pengembangan lokal, `supabase/config.toml` mengaktifkan passkey dengan RP ID `localhost` dan origin `http://localhost:3000`. Buka Hi-B lokal melalui `http://localhost:3000` (bukan `127.0.0.1`) agar cocok dengan RP origin; restart stack Supabase setelah perubahan konfigurasi. Passkey memerlukan HTTPS di Production; loopback localhost diperbolehkan untuk pengembangan.

Mode akun setelah migration lanjutan (aktif di Production):
- `device_link_required=true`: linked admin penuh; menu lengkap, Linked Device, Admin Account, Security & Clearance, Login Audit History, dan Sign Out yang tidak menghapus binding.
- `device_link_required=false`: operator multi-device dengan menu Dashboard, Products, Orders, Notifications, dan Settings saja. Pusat notifikasi operasional memakai riwayat bersama dengan linked admin; notifikasi pelanggan tetap dibatasi pada pemiliknya. Settings hanya berisi Session Management untuk sesi milik akun itu sendiri; tidak ada panel Admin Account/Security/History atau daftar email admin lain.
- Customers, Analytics, Monitoring, payment reconciliation, admin audit global, dan penghapusan order arsip hanya untuk linked admin. Operator tetap dapat mengelola produk/stok dan memproses order.

Status Production Hikaru (13 Desember 2026): PR #5 telah di-merge ke `main`, deployment Vercel berstatus success, dan migration `20261213011500_admin_operator_module_access` tercatat di riwayat Supabase Production. Verifikasi schema mengonfirmasi helper dan policy RLS aktif. Terdapat satu akun admin linked dan satu akun admin non-linked; migration tidak mengubah flag akun. Akun non-linked kini tunduk pada akses operator. Jangan mengubah flag akun tanpa instruksi provisioning yang eksplisit. Migration ini forward-only; jangan mengedit migration versi lama yang sudah applied.

## Migration akun dan keamanan (5 Desember 2026)

Migration tambahan berikut sudah diterapkan pada project Supabase Hikaru. Pertahankan setiap file dengan prefix versi yang sama seperti `supabase migration list --remote`.

| Versi | Migration | Perubahan |
|---|---|---|
| `20261205045300` | `atomic_profile_addresses` | Unique partial index untuk satu alamat utama per pengguna serta RPC simpan/pilih/hapus alamat yang memakai advisory lock. |
| `20261205045304` | `atomic_security_attempts` | RPC pencatatan percobaan password dan lockout yang atomik; hanya `service_role` yang dapat menjalankannya. |
| `20261205050441` | `sync_legacy_address_atomically` | Mirror alamat utama ke kolom kompatibilitas `users` dalam transaksi yang sama. |
| `20261205050513` | `sync_legacy_address_atomically` | Definisi ulang idempotent untuk menyamakan helper mirror dengan baseline. |
| `20261205050604` | `normalize_legacy_address_mirror` | Menormalkan helper mirror agar pemformatan alamat konsisten saat rebuild. |
| `20261205051130` | `private_phone_change_reservations` | Reservasi target nomor OTP di schema privat; hanya `service_role` yang dapat membuat/melepas reservasi. |

Dua versi `sync_legacy_address_atomically` dipertahankan karena keduanya tercatat sebagai versi migration tersendiri di database. Jangan menghapus salah satunya.

### Konfigurasi Auth yang masih diperlukan

- **Leaked Password Protection:** aktifkan pemeriksaan kata sandi bocor di pengaturan Auth pada Supabase Dashboard. Sampai diaktifkan, linter keamanan masih menampilkan peringatan.
- **Perubahan nomor telepon:** secara default dinonaktifkan. Jangan set `HIBI_PHONE_CHANGE_ENABLED=true` sebelum Phone confirmations aktif, penyedia SMS terkonfigurasi, dan alur `phone_change` OTP berhasil diuji pada akun QA. Tanpa konfigurasi itu, perubahan nomor ditolak oleh server. Saat diaktifkan, nomor tujuan direservasi secara privat selama 65 menit agar satu nomor tidak menunggu OTP untuk beberapa akun sekaligus; reservasi otomatis kedaluwarsa atau dilepas setelah verifikasi.
- **Callback email:** daftarkan origin produksi pada Supabase Auth Redirect URLs dan pastikan `NEXT_PUBLIC_SITE_URL` mengarah ke origin produksi yang benar.

Migration di atas tidak memindahkan atau menghapus data alamat pengguna. Helper mirror tidak mengubah `users.phone`; nomor kontak akun tetap terpisah dari nomor penerima paket.

## Seed development

`seed.sql` dikonfigurasi melalui `[db.seed]` di `config.toml` dan hanya boleh digunakan pada database lokal/disposable. Isinya fixture produk; jangan jalankan terhadap Production.

## Admin session revocation (13 Desember 2026)

Migration `20261213115810_revoke_individual_admin_sessions.sql`, `20261213120401_harden_admin_session_revocation_checks.sql`, dan `20261213120639_index_admin_session_revocations_revoked_by.sql` telah diterapkan ke Production. Migration `20261213122431_use_auth_session_creation_time_for_admin_slots.sql` menambahkan RPC telemetry server-only yang membaca `auth.sessions.created_at` agar nomor slot identik dari semua browser. Migration `20261213123724_enrich_admin_session_browser_user_agents.sql` melengkapi User-Agent dengan heartbeat server terakhir per session ID, sehingga label menampilkan browser dan versi (Chrome, Edge, Firefox, Safari, Opera) bila tersedia; sesi saat ini memakai User-Agent dari request aktif. Tombol **REVOKE** menghapus satu row target dari `auth.sessions`, sehingga refresh token dan klaim MFA sesi tersebut ikut terhapus melalui foreign key cascade. Tabel `admin_session_revocations` menyimpan audit status pencabutan dengan RLS yang hanya mengizinkan pemilik membaca barisnya sendiri. Fungsi `is_current_admin_auth_session_active()` berjalan sebagai `SECURITY INVOKER` dan memeriksa status pencabutan pada request admin. Browser target memeriksa status berkala, logout lokal, lalu diarahkan ke halaman login. Operasi ini hanya tersedia untuk sesi milik akun admin non-linked; sesi yang melakukan revoke dan sesi customer tidak diubah. Untuk Linked Admin, endpoint status yang sama memverifikasi cookie perangkat dan `session_id` terhadap satu baris `admin_device_links`; `AdminSessionRevocationGuard` memeriksa setiap 4 detik dan browser lama logout lokal serta diarahkan ke `/panel/login?error=device_session_required` setelah pengikatan berpindah. Ini mempertahankan satu sesi Linked Admin aktif tanpa memutus sesi browser baru.
