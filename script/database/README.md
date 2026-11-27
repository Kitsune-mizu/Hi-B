# Hikaru Bouken (Hibi) – Canonical Database Baseline

Folder `script/database/` adalah **sumber utama (canonical baseline)** untuk membangun database Hibi baru dari nol secara manual (misalnya melalui Supabase SQL Editor atau psql).

Seluruh skrip dalam folder ini telah diaudit dan diselaraskan secara penuh dengan:
- Kebutuhan kode aplikasi Hibi aktif (`app/`, `components/`, `lib/`, `hooks/`, `contexts/`).
- Kontrak tipe TypeScript di `lib/database-types.ts`.
- Migrasi Supabase CLI di `supabase/migrations/`.
- Seluruh rangkaian pengujian di `tests/`.

---

## 1. Urutan Eksekusi Baseline Utama (Wajib)

Jalankan file SQL berikut secara berurutan saat membangun database baru dari nol:

| Urutan | File | Fungsi Utama | Keterangan |
|:---:|---|---|---|
| **1** | `01_schema_indexes.sql` | Extensions, schemas (`private`, `private_admin`), seluruh tabel, kolom terstruktur, generated columns, dan indeks. | Mendefinisikan tabel `users`, `products`, `categories`, `orders`, `order_items`, `cart`, `wishlist`, `user_profile_entries`, `reviews`, `coupons`, `coupon_usage`, `shipping_methods`, `payment_methods`, `notifications`, `notification_settings`, `login_history`, `password_history`, `auth_logs`, `verification_logs`, `user_sessions`, `admin_audit_log`, `audit_logs`. |
| **2** | `02_functions_triggers.sql` | Fungsi helper, validator, timestamps (`set_updated_at`), role guard (`guard_user_role`), provisioning (`provision_user`), view `saved_payment_methods`, dan write trigger view. | Semua fungsi `SECURITY DEFINER` menggunakan `set search_path = pg_catalog, pg_temp`. View `saved_payment_methods` menggunakan `security_invoker = true` dan trigger `INSTEAD OF` untuk menulis ke tabel `payment_methods`. |
| **3** | `03_rls_grants.sql` | Default deny, enable RLS di seluruh tabel, kebijakan akses baris (RLS), dan GRANT dengan prinsip least privilege. | Hak akses customer pada `payment_methods` dibatasi ke kolom aman dan view. Hak tulis langsung pesanan (`orders`, `order_items`) oleh customer ditutup; order hanya bisa dibuat via atomic checkout RPC. User biasa tidak dapat menaikkan role menjadi `admin`. |
| **4** | `04_realtime_publication.sql` | Publikasi Realtime Supabase (`supabase_realtime`) secara aditif. | Hanya mendaftarkan tabel yang benar-benar memiliki subscription aktif di aplikasi (`orders` dan `notifications`), tanpa membebani WAL replication. |
| **5** | `05_atomic_checkout.sql` | Transaksi checkout atomik dan idempotensi pesanan (`create_order_from_cart`), pembatalan pesanan (`request_order_cancellation`), serialisasi cart (`serialize_cart_user_writes`), dan pemulihan stok tepat satu kali (`restore_order_stock_on_cancellation`). | Mencegah overselling dengan row locking (`FOR UPDATE`), memvalidasi harga dan stok di database, serta menjamin idempotensi pesanan via `checkout_idempotency_key`. |
| **6** | `06_cron_automation.sql` | Definisi fungsi cleanup akun belum terverifikasi. | Hanya mendefinisikan fungsi cleanup dan deduplikasi cron. Tidak memasang extension atau jadwal otomatis. Aktivasi memerlukan skrip opt-in dan persetujuan eksplisit. |

---

## 2. File Opsional (`optional/`)

File dalam subfolder `optional/` **tidak wajib** dijalankan untuk operasional aplikasi, melainkan digunakan untuk inisialisasi lingkungan khusus:

| File | Kapan Digunakan |
|---|---|
| `optional/provision_admin.sql` | Digunakan untuk mengangkat user Auth tertentu menjadi administrator pada lingkungan production. Edit variabel `v_email` dan `v_name` sebelum dieksekusi oleh `service_role`. |
| `optional/seed_development.sql` | Digunakan untuk mengisi atau menyinkronkan akun pengujian pada lingkungan lokal/development/staging/QA. Dilengkapi guard ketat (`app.seed_environment`) agar tidak dapat dieksekusi di database non-testing. |
| `optional/enable_unverified_cleanup_cron.sql` | Hanya dijalankan manual setelah persetujuan eksplisit atas kebijakan keamanan, retensi, dan penghapusan akun. Mengaktifkan pg_cron untuk cleanup setiap lima menit. Bersifat destruktif. |

---

## 3. Skrip Pemeliharaan Destruktif (`maintenance/`)

> [!CAUTION]
> Skrip di folder `maintenance/` bersifat **manual dan destruktif**. File-file ini **TIDAK PERNAH** dijalankan otomatis oleh baseline. Jalankan hanya jika Anda secara sengaja ingin mereset database lokal/disposable. Jangan jalankan di database production!

| File | Cakupan & Tindakan | Batasan Keamanan |
|---|---|---|
| `maintenance/00_reset_pg_cron.sql` | Menghentikan dan menghapus (unschedule) jadwal cron job Hibi (`cleanup-unverified-users`, `hibi_cleanup_unverified_users`) serta menghapus fungsi cleanup terkait. | **Hanya menghapus job Hibi.** Tidak menghapus cron job milik aplikasi lain. **Tidak melepas extension `pg_cron`** managed Supabase. |
| `maintenance/01_reset_public_and_auth.sql` | Mereset schema `public` (`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`) dan mengosongkan seluruh data user `auth.users CASCADE`. | **Hanya mereset schema `public` dan user Auth.** Tidak mereset Storage buckets, Edge Functions, environment secrets, konfigurasi provider Auth, atau extension managed Supabase. |

---

## 4. Mekanisme Cron Cleanup Akun Belum Verifikasi

**Kebijakan default: cron cleanup tidak aktif.** Baseline utama tidak menjadwalkan penghapusan akun secara otomatis.

1. **Definisi fungsi:** `06_cron_automation.sql` menyediakan fungsi cleanup dan helper deduplikasi jadwal, tetapi tidak membuat extension `pg_cron` atau menjalankan `cron.schedule()`.
2. **Kriteria cleanup jika diaktifkan:**
   - `au.email_confirmed_at IS NULL`.
   - `au.created_at < now() - interval '5 minutes'`.
   - Akun dengan `public.users.role = 'admin'` dikecualikan.
3. **Dampak:** fungsi menghapus langsung dari `auth.users`; foreign key cascade dapat menghapus profil dan data terkait.
4. **Keamanan:** fungsi menggunakan `SECURITY DEFINER`, `SET search_path = pg_catalog, pg_temp`, dan tidak mencatat email atau kredensial ke log publik.
5. **Aktivasi opt-in:** hanya melalui `optional/enable_unverified_cleanup_cron.sql`, dijalankan manual oleh database owner tepercaya setelah persetujuan eksplisit atas kebijakan keamanan, retensi, dan penghapusan akun. Skrip tersebut menjadwalkan cleanup setiap lima menit.
6. **API endpoint:** `app/api/cron/cleanup-unverified/route.ts` tetap merupakan endpoint terpisah yang dilindungi `CRON_SECRET`; endpoint ini tidak mengaktifkan recurring scheduler.

> **PERINGATAN:** Jangan menjalankan skrip opt-in sebelum kebijakan retensi lima menit disetujui. Penghapusan akun bersifat destruktif.

---
## 5. Hubungan Baseline Manual dan Supabase CLI (`supabase/migrations/`)

- **`script/database/` (Canonical Baseline):** sumber rujukan untuk membangun skema database Hibi secara manual. File cron hanya mendefinisikan helper; scheduler tetap nonaktif secara default.
- **`supabase/migrations/` (Supabase CLI):** rangkaian 19 migration bertanggal yang membangun dan menyelaraskan skema secara bertahap.
- **Hasil replay:** seluruh 19 migration telah berhasil dijalankan berurutan pada database uji terisolasi dengan bootstrap Auth minimum. Signature kolom, constraints, policies, triggers, dan views cocok dengan database baseline yang dibandingkan.
- **Perbedaan yang disengaja:** beberapa helper/alias legacy dan fungsi cron tidak dibuat oleh migration chain. Dua indeks tambahan pada database baseline lokal tidak tercantum dalam sumber SQL dan tidak dimasukkan ke migration. Scheduler cron tidak diaktifkan.
- **Batas pengujian:** replay tersebut membuktikan migration dapat dieksekusi pada lingkungan uji dengan prasyarat Supabase Auth minimum; bukan pengganti pengujian penuh seluruh layanan Supabase atau pencatatan riwayat migration deployment.

---
## 6. Cara Menjalankan Uji Validasi

Untuk menjalankan seluruh rangkaian pengujian kompatibilitas database, aturan checkout, dan regresi keamanan:

```powershell
# Jalankan test suite terintegrasi
npm test

# Atau jalankan via tsx secara eksplisit
npx tsx --test tests/database-rebuild-compatibility.test.ts tests/order-checkout-regressions.test.ts tests/security-regressions.test.ts

# Jalankan type checking TypeScript
npx tsc --noEmit
```

---

## 7. Batasan Validasi yang Belum Diverifikasi

1. **Database Remote Tidak Diakses:** Seluruh pengujian dalam audit ini dilakukan secara lokal melalui static code/AST analysis, regex assertions, dan TypeScript type-checking. Database remote/production tidak disentuh sama sekali sesuai Aturan Keselamatan Wajib.
2. **Eksekusi SQL Nyata:** Jika ingin memvalidasi eksekusi langsung ke PostgreSQL, gunakan instance PostgreSQL/Supabase lokal yang benar-benar terisolasi dan disposable.
