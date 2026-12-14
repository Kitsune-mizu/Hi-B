# Hibi - Database SQL Scripts

`supabase/migrations/` adalah **sumber riwayat schema untuk deployment**. Migration bertimestamp yang sudah diterapkan ke Production tidak boleh dihapus, digabung, diganti nama, atau diedit.

Folder ini berisi SQL pendukung untuk bootstrap manual dan operasi khusus. File baseline harus ditinjau dan diselaraskan setiap kali migration mengubah schema, fungsi, policy, atau publication. Jalankan pengujian parity sebelum menganggap baseline manual identik dengan migration terbaru.

## 1. Baseline manual - satu file

Gunakan satu file berikut hanya untuk membangun database baru secara manual.
Jangan jalankan baseline ini pada Production yang sudah berjalan.

| File | Tanggung jawab |
|---|---|
| `hibi_database_baseline.sql` | Bootstrap schema, extensions, tabel, constraints, indeks, functions, triggers, views, RLS, grants, publication Realtime, dan atomic checkout. |

Baseline gabungan menjalankan komponen SQL dalam urutan yang diperlukan:
schema dan indexes, functions dan triggers, RLS dan grants, lalu atomic checkout.

Riwayat deployment incremental tetap dikelola melalui `supabase/migrations/`.
Jangan menggabungkan atau menghapus migration yang sudah diterapkan ke Production.## 2. Tabel aktif yang menjadi target baseline

- `users`
- `admin_device_links` (server-only; HttpOnly cookie fast path plus device-bound platform passkey fallback; browser/OS fields are display telemetry only)
- `products`
- `orders`
- `order_items`
- `cart`
- `wishlist`
- `user_profile_entries`
- `reviews`
- `payment_methods`
- `notifications`
- `notification_settings`
- `login_history`
- `password_history`
- `auth_logs`
- `customer_account_deletion_audit`
- `admin_audit_log`
- `inventory_movements`
- `inventory_alert_settings`
- `inventory_alert_states`
- `payment_transactions`
- `integration_jobs`
- `integration_dead_letter_queue`

View `saved_payment_methods` bukan tabel terpisah; view itu memediasi akses ke `payment_methods`.

Schema privat juga memiliki `private.phone_change_reservations` untuk mengunci satu target nomor selama proses OTP. Objek ini bukan tabel API publik; operasi reservasi hanya tersedia bagi `service_role`.

Tabel berikut sudah dikeluarkan dari schema aktif oleh migration `20261128002422_remove_unused_database_tables.sql` dan tidak boleh dibuat kembali di baseline: `categories`, `coupons`, `coupon_usage`, `shipping_methods`, `user_sessions`, `verification_logs`, dan `audit_logs`.

`admin_device_links` menyimpan hash token cookie dan `session_id` Auth yang terikat; token mentah hanya berada di cookie HttpOnly. Kolom passkey menyimpan credential ID publik dan ID record Supabase Auth, bukan private key atau data biometrik. Cookie menjadi jalur cepat; jika cookie hilang, verifikasi WebAuthn dari platform authenticator memulihkan binding di browser mana pun pada perangkat yang sama. Browser, OS, dan label perangkat hanya telemetri tampilan, bukan bukti identitas. Jangan memberi grant langsung ke `anon` atau `authenticated`.

Rollout Production dipisah menjadi beberapa tahap:
- `20261212113143_admin_device_binding.sql` membuat tabel binding server-only. Cookie HttpOnly awalnya menjadi token fast-path.
- `20261212161000_enforce_admin_device_session_rls.sql` sudah diterapkan di Production dan harus dipertahankan tanpa perubahan; migration ini menegakkan kecocokan perangkat dan Auth session.
- `20261212170000_admin_device_link_modes.sql` telah diterapkan di Production sebagai migration forward-only. Migration ini menambahkan `users.device_link_required` (default `true`); akun admin yang sudah ada tetap `true` dan tetap membutuhkan session yang cocok dengan binding.
- `20261213011500_admin_operator_module_access.sql` telah di-merge ke `main` dan tercatat **sudah diterapkan ke Production pada 13 Desember 2026**, setelah deployment aplikasi Vercel berstatus success. Verifikasi Production mengonfirmasi `private.is_admin_safe()` hanya mengizinkan linked admin penuh dan `private.is_admin_or_operator_safe()` mengizinkan operator pada Products, Orders, dan Inventory. Saat diverifikasi terdapat satu admin linked dan satu admin non-linked; migration tidak mengubah flag `device_link_required`.
- `20261213064928_admin_operator_notifications_parity.sql` telah diterapkan ke Production. Migration ini menyamakan akses notifikasi operasional linked admin dan operator, menyalin riwayat ke seluruh akun admin dengan deduplikasi detik, serta memasang trigger sinkronisasi untuk akun admin baru/promosi role. Notifikasi pelanggan tetap berada pada cakupan kepemilikan masing-masing user.
- Mode `true`: menu full admin, Linked Device, Admin Account, Security & Clearance, Login Audit History, dan tombol Sign Out terpisah dari Unlink. Sign Out mempertahankan binding/cookie; Unlink tetap meminta password dan melepas binding.
- Mode `false`: hanya Dashboard, Products, Orders, Notifications, dan Settings. Pusat notifikasi operasional dibagi dengan linked admin; notifikasi pelanggan tetap owner-scoped. Settings hanya menampilkan Session Management untuk perangkat/sesi akun itu sendiri; tidak menampilkan Admin Account, Security & Clearance, atau Login Audit History. Customers, Analytics, Monitoring, pembayaran/reconciliation, audit global, dan penghapusan order arsip tetap khusus linked admin.
- Operator tetap dapat mengelola katalog/stok dan memproses order. RLS serta API server membatasi akses, bukan sekadar menyembunyikan menu. Setelah deployment aplikasi dan migration Production berhasil diverifikasi, akun mode false memakai akses operator terbatas tersebut.


- `20261213080610_admin_device_platform_passkeys.sql` telah diterapkan ke Production. Migration ini menambah pasangan referensi passkey platform pada tabel binding; kolom nullable mempertahankan semua binding lama tanpa memutus sesi yang sedang terhubung.
- `20261213081449_secure_admin_device_passkey_credential.sql` dan `20261213081515_normalize_device_passkey_credential_id.sql` menambah RPC server-only yang memeriksa credential ID terhadap `auth.webauthn_credentials` dan menolak credential yang dapat disinkronkan atau telah tersinkron. Hanya `service_role` yang dapat memanggilnya.
- `20261213081642_reload_passkey_verifier_schema.sql` memuat ulang schema cache PostgREST untuk RPC verifier tersebut.
- `20261213082053_fix_device_passkey_credential_validation.sql` mengganti validasi regex dengan pemeriksaan panjang + karakter yang kompatibel dengan PostgreSQL.
- `20261213082053_fix_device_passkey_credential_validation.sql` mengganti validasi regex dengan pemeriksaan panjang + karakter yang kompatibel dengan PostgreSQL.

## 3. File opsional - jangan dijalankan sebagai bootstrap wajib

| File | Fungsi / batasan |
|---|---|
| `optional/provision_admin.sql` | Operasi provisioning admin secara manual. Jalankan hanya setelah membuat akun Auth dan meninjau nilai email/nama. Memerlukan hak operator tepercaya. |
| `optional/seed_development.sql` | Akun/fixture pengujian untuk lokal, staging, atau QA. Jangan jalankan di Production. |
| `optional/cleanup_unverified_functions.sql` | Mendefinisikan helper cleanup akun belum terverifikasi; tidak memasang scheduler. Tidak diperlukan untuk fitur aplikasi normal. |
| `optional/enable_unverified_cleanup_cron.sql` | Mengaktifkan pg_cron untuk penghapusan akun belum terverifikasi setiap lima menit. Destruktif; jangan aktifkan tanpa persetujuan retention policy. Jalankan helper cleanup terlebih dahulu. |

## 4. File maintenance - sangat destruktif

| File | Fungsi / batasan |
|---|---|
| `maintenance/00_reset_pg_cron.sql` | Menghapus job cron khusus Hibi dan helper terkait. Bukan bagian bootstrap. |
| `maintenance/01_reset_public_and_auth.sql` | Menghapus seluruh objek schema `public` dan seluruh user Auth. Hanya untuk lingkungan lokal/disposable setelah backup; jangan jalankan di Production. |

Jangan menghapus file maintenance hanya karena tidak dipanggil aplikasi. Keduanya merupakan alat operator manual, bukan runtime feature.

## 5. Pemeriksaan dan sinkronisasi

Dari root project:

```powershell
npx supabase migration list --remote
npx supabase db push --dry-run --remote
npm test
npm run lint
npm run build
```

Jika Docker Desktop tersedia, pemeriksaan schema parity tambahan dapat dilakukan dengan:

```powershell
npx supabase db diff --from migrations --to remote --schema public,private,private_admin
```

Perintah diff hanya membandingkan schema dan tidak menerapkan hasilnya. Tinjau output jika ada perbedaan. Jangan memakai `supabase migration squash` pada riwayat Production yang sudah diterapkan sebagai cara mengurangi jumlah file.

## Login history telemetry

Baseline `public.login_history` mencakup kolom berikut:

- `ip_address text`
- `user_agent text`

Kedua kolom tersebut juga dibuat melalui migration
`20261211110000_enrich_login_history_telemetry.sql`.

Folder `supabase/migrations/` tetap menjadi sumber riwayat deployment incremental,
sedangkan `script/database/` merupakan baseline bootstrap manual yang harus
mencerminkan schema akhir.

## Admin session revocation

Baseline menyertakan tabel `public.admin_session_revocations` dengan RLS pemilik-saja, serta fungsi `public.revoke_admin_auth_session(...)` dan `public.is_current_admin_auth_session_active()`. Migration `20261213115810_revoke_individual_admin_sessions.sql` menghapus sesi target dari `auth.sessions`; migration `20261213120401_harden_admin_session_revocation_checks.sql` menambahkan ledger audit dengan RLS dan mengubah pemeriksaan sesi menjadi `SECURITY INVOKER`; migration `20261213120639_index_admin_session_revocations_revoked_by.sql` menambahkan indeks foreign key `revoked_by`. Hak `EXECUTE` fungsi pencabutan hanya diberikan kepada `service_role`. Middleware memblokir request admin setelah sesi dicabut. Migration `20261213122431_use_auth_session_creation_time_for_admin_slots.sql` menyediakan RPC telemetry khusus `service_role` yang membaca waktu pembuatan setiap sesi dari `auth.sessions.created_at`; slot NO.01/NO.02 sekarang dihitung dari urutan server yang sama, bukan waktu login akun yang dibagi antar-browser. Migration `20261213123724_enrich_admin_session_browser_user_agents.sql` melengkapi `user_agent` dari heartbeat server terbaru yang cocok berdasarkan `session_id`; endpoint heartbeat menyimpan User-Agent browser aktual dan menulis ulang heartbeat lama yang belum memiliki User-Agent.

## Index cleanup (14 Desember 2026)

Migration `20261214134727_remove_redundant_unused_indexes_followup.sql` menghapus 18 indeks yang tidak dipakai oleh pola query aplikasi saat ini, termasuk indeks duplikat/prefix yang sudah tercakup indeks komposit atau indeks untuk kolom yang tidak difilter langsung. Baseline manual `hibi_database_baseline.sql` sudah diselaraskan agar tidak membuat ulang indeks tersebut.

Indeks untuk foreign key, pencarian katalog (GIN/trigram/full-text), inventory ledger, queue/reconciliation, riwayat akun, dan audit penghapusan pelanggan tetap dipertahankan. Index yang belum dipakai tetapi masih mendukung relasi atau fitur yang memang ada tidak dihapus hanya untuk mengurangi INFO linter.

Tabel `admin_device_links` dan `customer_account_deletion_audit` tetap memakai RLS tanpa policy dan tanpa grant ke `anon`/`authenticated`; keduanya hanya diakses dari server dengan `service_role`. Jangan menambahkan policy browser hanya untuk menghilangkan INFO linter.
