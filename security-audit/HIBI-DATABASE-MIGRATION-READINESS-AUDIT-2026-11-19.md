# Hikaru Bouken — Database Migration Readiness Audit

**Tanggal:** 2026-11-19  
**Workspace / Git root:** `A:\Hibi`  
**Branch:** `main`  
**Target:** `script/sql/16_atomic_order_checkout.sql`  
**Status:** **NOT READY FOR PRODUCTION DEPLOYMENT**  
**Mode:** repository-only, read-only review. Migration, database, source code, dependencies, commits, and pushes were not changed or run.

## 1. Ringkasan keputusan

Migration 16 mengatasi sebagian besar risiko checkout yang sebelumnya teridentifikasi: harga/discount dibaca dari produk di database, item diambil dari cart pemanggil, stok dikunci dan dikurangi, order dan order items dibuat dalam satu transaksi PostgreSQL, dan direct customer writes pada order tables dibatasi oleh RLS. Aplikasi memanggil dua RPC yang didefinisikan migration tersebut.

Namun migration **belum layak diterapkan ke production** sebelum temuan berikut ditangani atau dibuktikan aman di staging:

1. RPC menghapus **semua row cart user**, bukan hanya row yang dikonversi ke order. Cart item baru yang dimasukkan bersamaan dengan checkout berisiko ikut terhapus tanpa masuk order.
2. Checkout mengurangi stok, tetapi jalur admin untuk menyetujui pembatalan order tidak mengembalikan stok. Produk dapat hilang dari inventory setelah order dibatalkan.
3. Migration tidak membungkus DDL/policy changes dalam transaction eksplisit. Bila eksekusi dihentikan setelah beberapa statement, schema/RLS dapat berada pada kondisi parsial. Dampak transaksi tergantung runner, sehingga harus dibuktikan atau migration dibuat aman untuk atomic apply.
4. Function berstatus `SECURITY DEFINER`; owner/privilege aktual dan bypass RLS saat function berjalan belum diketahui. Kebenaran write authority tidak boleh diasumsikan hanya dari `GRANT EXECUTE`.
5. Tidak ada migration history atau database runtime untuk memastikan baseline yang sesungguhnya. `sql2/` tampak kompatibel pada objek utama, tetapi migration secara eksplisit menargetkan jalur `sql/`; belum ada dasar untuk menyatakan `sql2/` deployment-compatible.
6. Order lama memperoleh kolom rincian harga baru bernilai `NULL`. Invoice fallback masih menghitung ulang sebagian angka dari data produk saat ini/ongkir default, yang tidak menjamin angka sama dengan harga historis yang dibayar.
7. Tidak ada idempotency key untuk retry RPC. Respons jaringan yang hilang setelah commit dapat membuat UI tidak yakin apakah order dibuat.

Migration tidak menghapus atau mengubah row order, order item, produk, role pengguna, maupun invoice yang ada secara langsung. Kolom baru nullable dan constraint `NOT VALID` tidak memvalidasi ulang data historis. Tetapi perubahan RLS mengubah kemampuan akses pada data lama, dan invoice legacy berpotensi menampilkan rincian berbeda.

## 2. Temuan migration review

| # | Severity | Bukti | Temuan dan dampak | Confidence |
|---|---|---|---|---|
| 1 | 🟠 HIGH | `script/sql/16_atomic_order_checkout.sql:306-307` | RPC menghapus seluruh cart `user_id` setelah memproses snapshot item. Row yang ditambahkan secara concurrent setelah proses baca/lock dapat tidak tercakup order tetapi ikut terhapus. | 9/10 |
| 2 | 🟠 HIGH | `script/sql/16_atomic_order_checkout.sql:290-307`; `app/api/admin/orders/[id]/status/route.ts:92-99` | Stok dikurangi pada checkout; admin dapat kemudian menandai order `cancelled`, tetapi tidak ada kompensasi stok dalam migration atau route status. Inventory dapat berkurang permanen untuk order dibatalkan. Perlu keputusan apakah dan kapan stok dipulihkan. | 9/10 |
| 3 | 🟠 HIGH | `script/sql/16_atomic_order_checkout.sql:7-482` | Tidak ada `BEGIN`/`COMMIT` eksplisit. Jika runner tidak membungkus seluruh file secara atomik, kegagalan setelah RLS aktif atau beberapa policy diubah dapat meninggalkan setup parsial. | 8/10 |
| 4 | 🟠 HIGH | `script/sql/16_atomic_order_checkout.sql:90-101, 318-325` | RPC checkout/cancel adalah `SECURITY DEFINER`. File tidak menetapkan owner function atau mengunci syarat pemilik/BYPASSRLS. Jika owner tidak punya hak efektif atas tabel atau tidak melewati RLS, checkout dapat gagal; konfigurasi owner aktual belum diketahui. | 8/10 |
| 5 | 🟡 MEDIUM | `script/sql/16_atomic_order_checkout.sql:60-64`; `script/sql/04_functions.sql:334-359` | Migration juga mengganti trigger signup—perubahan role yang tidak dibutuhkan checkout/RLS. Existing role dipertahankan pada `ON CONFLICT`, tetapi perubahan ini memperluas blast radius dan kedua function masih memakai `search_path = public`. | 9/10 |
| 6 | 🟡 MEDIUM | `script/sql/16_atomic_order_checkout.sql:7-11, 21-55`; `app/api/orders/[id]/invoice/route.ts:95-143` | Kolom rincian untuk order lama dibiarkan `NULL`; constraint `NOT VALID` tidak memperbaiki/memvalidasi historical data. Invoice fallback menghitung dari product tax/current data dan fallback ongkir, bukan bukti nilai transaksi historis. | 9/10 |
| 7 | 🟡 MEDIUM | `app/actions/orders.ts:116-135`; `script/sql/16_atomic_order_checkout.sql:90-105` | Order number baru dibuat per pemanggilan, bukan idempotency token. Jika RPC commit berhasil tetapi respons terputus, retry tidak dapat menemukan hasil dengan aman dan mungkin membuat order kedua bila cart kembali terisi. | 8/10 |
| 8 | 🟡 MEDIUM | `script/sql/16_atomic_order_checkout.sql:382-482` | Migration menghapus beberapa nama policy legacy, tetapi bukan semua nama yang pernah ada di set SQL, misalnya `admin_read_all_orders`, `admin_update_orders`, `orders_admin_access`, `admin_all_orders`, serta padanannya untuk items. Restrictive write policies membatasi customer write, tetapi policy SELECT permissive yang tersisa tetap dapat memperluas pembacaan. | 8/10 |
| 9 | ⚪ LOW | `script/sql/16_atomic_order_checkout.sql:3-4`; `script/sql/README.md:25-39` | Dokumen menyebut semua migration 09–15 sebagai prasyarat, padahal beberapa migrasi tersebut menangani alamat/login/password yang tidak digunakan RPC ini; migration 09 juga mengubah data shipping. Prasyarat terlalu luas dan dapat mendorong perubahan data yang tidak diperlukan. | 9/10 |
| 10 | ⚪ LOW | `script/sql/16_atomic_order_checkout.sql:236-241`; `lib/helpers/tax-helpers.ts:13-17, 61-76` | Aturan 8%, shipping standard/express, dan free-shipping `>=100` selaras dengan checkout saat ini. Namun price numeric tidak dibatasi dua desimal, sedangkan tampilan uang umumnya menampilkan dua desimal; hasil subtotal/total bisa memiliki pecahan lebih dari dua digit untuk data produk seperti itu. | 7/10 |

### 2.1 Struktur dan dependensi SQL

Migration menggunakan:

- Tabel `public.orders`, `public.order_items`, `public.cart`, `public.products`, `public.users`, dan `public.notification_settings`.
- Kolom product `id`, `name`, `price`, `discount_price`, `stock`, `is_active`.
- Kolom cart `user_id`, `product_id`, `quantity`.
- Kolom order `user_id`, `order_number`, `total_price`, `payment_method`, `shipping_method`, `carrier`, `shipping_address`, `status`, `notes`, `cancel_reason`, `updated_at`.
- Function `private.validate_price(numeric)`, `private.validate_stock(integer)`, `private.is_admin_safe()`, dan `auth.uid()`.
- Role Supabase `authenticated`, `anon`, `service_role`, skema `private`, RLS pada dua tabel order, dan privilege untuk tabel/function.

Definisi tersebut tersedia pada baseline `script/sql/02_tables_core.sql`, `04_functions.sql`, dan `05_rls_policies.sql`, dengan catatan:

- `discount_price` ditambahkan di `script/sql/11_add_product_images_array.sql` (juga ada duplikat `11.2_update.sql`).
- `orders.notes` ditambahkan di `script/sql/15_add_order_notes.sql`.
- `carrier` sudah ada pada definisi tabel `script/sql/02_tables_core.sql`; migration 09 menambahkannya untuk schema lama dan memutasi data invalid.
- Migration 16 tidak membuat schema, tabel inti, trigger pemasang `handle_new_user`, validator private, atau `is_admin_safe`; semua itu wajib ada sebelumnya.
- Migration tidak memeriksa `payment_methods` per produk; ini sama dengan UI saat ini yang menawarkan `card`/`cod` secara global. Jangan menambah aturan per-product tanpa keputusan bisnis.

`ALTER TABLE ... ADD COLUMN IF NOT EXISTS` dan penambahan constraint dengan cek nama membantu rerun, tetapi tidak membuktikan schema yang sudah ada mempunyai tipe/semantik yang benar. Bila nama kolom/constraint sudah dipakai objek manual yang berbeda, migration dapat menyelesaikan apply dengan asumsi yang salah.

### 2.2 SECURITY DEFINER, search path, dan grants

- `create_order_from_cart` dan `request_order_cancellation` menetapkan `search_path = pg_catalog, pg_temp`, dan objek aplikasi/private/auth yang sensitif dikualifikasi dengan schema. Ini praktik yang baik untuk dua RPC tersebut.
- Kedua RPC memeriksa `auth.uid()`, tidak menerima `user_id`, total, harga, atau quantity dari aplikasi, dan hanya diberikan ke `authenticated`; grant dari `PUBLIC`, `anon`, dan `service_role` dicabut secara eksplisit. Ini mengurangi pemanggilan tanpa sesi.
- RPC checkout mengambil data dari cart owner dan product rows, memvalidasi metode/carrier/alamat/notes, harga/discount, status aktif dan stock, lalu menyimpan order/items, mengurangi stock dan membersihkan cart dalam satu pemanggilan transaksi PostgreSQL. Exception sebelum commit akan me-rollback statement DML function bila seluruh panggilan berlangsung dalam transaksi database normal.
- `private.handle_new_user` merupakan `SECURITY DEFINER` dengan `search_path = public`. Tabelnya dikualifikasi `public`, tetapi hardening search path harus konsisten dengan fungsi RPC. Perubahan ini unrelated checkout dan sebaiknya dipisahkan atau disertai review trigger tersendiri.
- Function body bergantung pada function/table ownership dan privilege saat dieksekusi. Migration tidak mengatur owner atau `row_security`; **Needs Validation** bahwa migrator membuat function dengan owner tepercaya yang dapat menjalankan operasi di bawah RLS. Jangan mengganti owner secara spekulatif.
- Migration mempertahankan grants authenticated CRUD orders dan SELECT/INSERT order_items agar admin route dapat bekerja, lalu memakai restrictive policies yang mensyaratkan `private.is_admin_safe()` untuk customer-role database writes. Ini pola yang layak jika PostgreSQL/Supabase target mendukung restrictive RLS, function admin tersedia, dan policy efektif seperti yang diasumsikan.
- Service role tetap mendapat grants/policy penuh. Karena Supabase service role bypass RLS, jangan gunakan kredensial itu dari browser; API admin yang ada tetap harus melakukan role check.
- Uji secara aktual dengan authenticated customer/admin dan service role. Static inspection tidak dapat membuktikan privilege inheritance, function owner, atau policy tambahan yang dibuat manual.

### 2.3 Idempotency, transaksi, dan kehilangan data

- DDL utama menggunakan `IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, dan `DROP POLICY IF EXISTS`; constraint dihindari duplikasinya menurut nama. Namun constraint bernama sama yang definisinya salah tidak diperbaiki.
- Policy yang dikenal di-drop lalu dibuat ulang. Rerun akan menormalkan policy bernama sama, tetapi tidak otomatis menghapus seluruh nama lain atau mempertahankan policy custom.
- Tidak ada perintah `DELETE` terhadap users/admins, orders lama, order items, products, invoice files, atau payment data. `DELETE FROM public.cart WHERE user_id = v_user_id` adalah satu-satunya delete dalam transaksi checkout dan membersihkan semua cart user setelah order.
- Perubahan trigger tidak mengubah role row existing: upsert collision hanya memperbarui `email`/`name`/`updated_at`; tidak menyertakan `role`. Role baru hardcoded `customer`.
- Kolom baru nullable dan constraint `NOT VALID` membiarkan row lama bertahan, tanpa menjamin nilainya konsisten. Perubahan data existing lain tidak tampak.
- Tidak ada ledger, marker migrasi, atau kontrol apply satu-kali pada file ini. `CREATE OR REPLACE` dan DDL sebagian idempotent bukan pengganti prosedur deployment atomik dan validasi state.

## 3. SQL compatibility

| Area | `script/sql/` | `script/sql2/` | Kesimpulan |
|---|---|---|---|
| Schema order/product/cart | Kolom inti order, items, cart, product tersedia pada `02_tables_core.sql`; `discount_price` dan notes berada di migration 11 dan 15. | Snapshot `02_tables_core.sql` sudah mengandung `discount_price`, notes, carrier, serta alamat/history additions. | Bentuk objek yang dipakai RPC sebagian besar setara secara statis, tetapi lifecycle migrasi berbeda. |
| Validator/role trigger | `04_functions.sql` menyediakan validator `validate_price`, `validate_stock`, `is_admin_safe`, dan trigger. Source repo saat ini mengubah handler signup ke role customer. | `04_functions_triggers_grants.sql` mempunyai padanan; source repo juga mengubah handler yang sama. | Signature yang dibutuhkan RPC ditemukan pada kedua set; versi runtime belum diketahui. |
| Grants/RLS order | `04` memberi customer CRUD orders dan SELECT/INSERT items; `05` punya owner/admin/service-role policies; `10_update.sql` memberi ALL tambahan pada orders dan policy `admin_all_orders`. | Grants inti mirip; `05` punya owner/admin/service-role policies dan menghapus satu nama legacy tambahan `admin_all_orders`. | Migration 16 ditulis untuk `sql/`, bukan untuk `sql2/`; cleanup policy tidak mencakup semua nama yang muncul di source set. Write restriction ditambah, tetapi SELECT policy yang tak dikenal harus diinventarisasi. |
| Dokumentasi | README hanya memaparkan urutan inti 01–08, kini menyebut migration 16 dan dependensi 09–15 tanpa menyajikan urutan lengkap 09–16. | Tidak ditemukan README `sql2/`; `sql2/07_admin_setup.sql` menggabungkan provisioning admin dan test seed. | Tidak ada kontrak release yang menyatakan set mana yang dipakai deployment. Jangan jalankan dua set berurutan. |
| Migration side effects | `09_update_shipping_structure.sql` mengubah constraint/carrier dan memperbarui data order; `11.2_update.sql` menduplikasi operasi migration 11. | Snapshot memasukkan banyak perubahan tersebut tanpa urutan incremental yang sama. | Jangan menerapkan 09–15 hanya karena komentar migration 16 menyebutnya. Buat preflight object/version yang diperlukan dan pilih jalur setelah schema history dibuktikan. |

### Keputusan kompatibilitas

Migration 16 **secara tertulis dan dokumentasi hanya ditargetkan untuk `script/sql/`**. Secara statis, bagian besar dapat berinteraksi dengan objek snapshot `sql2/` karena nama/tipe utama sama. Namun itu **belum berarti migration aman dijalankan pada deployment `sql2/`**: tidak ada upgrade chain yang didokumentasikan, database aktif tidak diperiksa, dan snapshot policies/seed/setup berbeda.

Sebelum menetapkan jalur:

1. Ambil schema/migration history dari target staging dengan akses read-only.
2. Bandingkan kolom, tipe, constraints, function signatures/owners, grants, dan seluruh policy order aktual terhadap kedua set.
3. Pilih satu baseline kanonis dan catat lineage. Buat adapter/versi migration tersendiri bila `sql2/` tetap menjadi input resmi.
4. Jangan mengeksekusi gabungan `sql/` dan `sql2/`.

## 4. Perlindungan data existing

| Data | Efek statis migration 16 | Hal yang tetap harus diverifikasi |
|---|---|---|
| Admin dan role | Tidak ada UPDATE role. Trigger hanya menetapkan role `customer` pada insert; konflik user existing tidak mengganti role. | Inventaris akun admin sah dan periksa function trigger aktif sebelum/selepas staging apply. Jangan seed atau menjalankan `sql2/07_admin_setup.sql` sebagai bagian rollout. |
| Orders lama | Tidak ada update/delete langsung; empat kolom totals baru nullable. | Catat jumlah order, status, owner, total sebelum dan sesudah. Jangan backfill nilai harga historis dari product catalog saat ini. |
| Order items | Tidak ada update/delete langsung oleh migration. FK cascade order → items tetap ada. | Validasi orphan/null relations dan jumlah/order-item totals; perubahan policy customer mengubah akses API ke row lama. |
| Stock | Tidak ada stok yang diubah saat migration apply; stok baru berkurang saat checkout RPC. | Snapshot stock per product, uji checkout/cancel berulang dan race. Saat cancel disetujui, stok sekarang tidak dipulihkan oleh source workflow. |
| Cart | Data tidak diubah saat apply; RPC checkout menghapus semua cart user ketika order sukses. | Uji add/update cart bersamaan dengan checkout; patch target sebaiknya menghapus row IDs yang diproses, bukan semua row user. |
| Invoice | File/object invoice tidak dihapus atau diperbarui. Invoice HTML baru memakai breakdown tersimpan bila ada. | Order lama tidak memiliki breakdown; fallback dapat menghasilkan pajak/ongkir/total yang tidak sama dengan nilai historis. Pilih aturan display legacy dan jangan mengklaim hasil rekonstruksi adalah settlement aktual. |
| Riwayat transaksi | Tidak ada perubahan pada payment logs atau settlement rows. | Repo tidak menunjukkan gateway/payment settlement status. Pastikan laporan admin dan export memakai total historis, bukan kalkulasi ulang. |

## 5. Kompatibilitas aplikasi

| Caller | Integrasi saat ini | Penilaian / risiko |
|---|---|---|
| Checkout server action — `app/actions/orders.ts` | Memanggil `create_order_from_cart` setelah autentikasi, mengirim nomor order, metode bayar, shipping/carrier, address, notes. Harga/total/item tidak dikirim. | Cocok dengan signature migration. Mengembalikan error mentah dari database pada checkout; perlu staging verifikasi pesan yang aman dan user-readable. |
| Customer cancel action — `app/actions/orders.ts` | Memanggil `request_order_cancellation` dengan ID dan alasan default. | Signature cocok; status validasi ada di function. Helper lama tetap tersedia walau caller UI utama memakai API route. |
| Cancel-request API — `app/api/orders/[id]/cancel-request/route.ts` | RPC dengan `p_order_id`, `p_reason`; memetakan P0002 ke 404 dan P0001 ke 400, lalu notifikasi. | Cocok. Tidak ada batas panjang `reason` pada RPC/migration; staging perlu uji payload besar. Notifikasi dilakukan setelah commit, sehingga kegagalan notifikasi tidak membatalkan request. |
| Invoice — `app/api/orders/[id]/invoice/route.ts` | Membaca order `*`, order items dan relasi user/product; menggunakan empat kolom breakdown baru bila semua tidak null. | Memerlukan migration sebelum source ini dipakai pada schema lama; sebelum kolom ada, query `*` tidak rusak tetapi source baru akan mengharapkan field bila tersedia. Order lama memakai fallback yang tidak menjamin histori. |
| Riwayat/detail/success — `app/account/orders/page.tsx`, `app/account/orders/[id]/page.tsx`, `app/checkout/success/order-success-content.tsx`, details API | SELECT owner-scoped order dan items; tidak mengandalkan kolom breakdown baru. | Kompatibel terhadap kolom nullable tambahan. Pastikan read RLS dan foreign-key relation tetap bekerja untuk customer owner/non-owner. |
| Admin status/delete/dashboard/analytics | API memakai user session, memeriksa `public.users.role`, lalu update/delete orders; dashboard membaca total/status; item analytics membaca items. | Admin permissive policy dan authenticated grants dipertahankan. Harus diuji bahwa restrictive policies tidak memblokir admin, sementara customer direct writes gagal. Admin cancel belum memulihkan stock. |

### Urutan kompatibilitas source ↔ database

- Source checkout baru langsung memanggil RPC yang tidak ada pada schema sebelum migration 16. Jika source dideploy lebih dulu, checkout gagal.
- Migration harus diterapkan dan diverifikasi lebih dahulu pada staging dan target sebelum source release yang memakai RPC.
- Release aplikasi lama tetap dapat membaca order karena kolom tambahan nullable; namun jika RLS diperketat sebelum code lama tidak lagi melakukan direct order INSERT/cancel UPDATE, checkout/cancel dari versi lama akan gagal.
- Gunakan deployment bertahap dengan window yang jelas: database migration dahulu hanya setelah preflight, kemudian source compatible baru. Jika perlu rolling deploy, versi aplikasi harus sudah tidak mengandalkan direct writes sebelum write policies diperketat, atau gunakan deployment sequence/feature gate yang menjaga dua versi.
- Rollback source ke versi lama setelah migration dapat memulihkan halaman, tetapi old checkout action mengirim total dan direct insert akan ditolak oleh RLS; itu bukan rollback operasional yang valid tanpa forward-compatible bridge.

## 6. Testing plan untuk staging

Semua pengujian di bawah dilakukan pada disposable/staging DB dengan salinan data terkontrol, bukan production. Sebelum dan sesudah setiap fase, simpan schema dump, policy/grant/function inventory, jumlah row, status orders, dan stock snapshot.

### A. Setup kosong dan lineage

1. Terapkan hanya baseline kanonis terpilih pada database disposable kosong; jangan gabungkan `sql/` dan `sql2/`.
2. Verifikasi migrations prerequisites: private schema, tabel, columns, constraints, functions, trigger, RLS/grants.
3. Terapkan migration 16; pastikan seluruh statements sukses dan function owner/execute grants sesuai.
4. Rerun migration di database disposable; hasil dan object definition harus stabil tanpa duplicate objects.
5. Inject kegagalan terkendali ke disposable copy (mis. preflight/DDL check gagal) untuk memastikan tidak tertinggal half-applied DDL/policies. Pastikan file dieksekusi dalam transaction atau dokumentasikan state recovery.
6. Verifikasi schema inventory sesudah apply dan bandingkan policy/grant/function body dengan expected migration.

### B. Upgrade dan proteksi data

1. Restore snapshot staging yang mewakili schema/records existing; rekam admin roles, order/order_items counts, stock, cart, invoice references, order status dan totals.
2. Jalankan preflight migration tanpa apply: cek setiap kolom/function signature/constraint/policy yang sudah ada; identifikasi custom policies dan owner/grants.
3. Terapkan migration pada copy; assert:
   - Tidak ada row order, order_items, user, product, payment, invoice metadata yang hilang.
   - Role existing, khususnya admin sah, tidak berubah.
   - Kolom breakdown lama bernilai NULL dan tidak diisi dengan angka tebakan.
   - Cart tetap sama tepat setelah migration.
4. Bandingkan record counts, row-level hashes/spot checks, foreign keys, constraints dan RLS access sebelum/sesudah.
5. Generate invoice untuk order baru dan historis; cocokkan nominal historis dengan bukti data tersimpan, bukan hanya harga katalog terkini.

### C. Checkout success/failure dan authority

1. Checkout normal dengan satu/multi product; konfirmasi server membaca current cart, harga katalog, diskon valid, pajak, shipping, order total, item snapshots, stok, cart clear dan email memakai angka yang sama.
2. Manipulasi request/browser fields (harga/total/quantity/item list/user id): nilai harga/total client harus tidak relevan; client tidak dapat memilih cart user lain atau menambahkan product di luar cart.
3. Test price cases: diskon null, nol, positif lebih rendah, sama dengan harga, lebih tinggi, negatif, NaN/invalid data constraint. Hasil tetap mengikuti aturan checkout saat ini.
4. Test disabled product, deleted/missing product, stock 0, quantity 0/negative/fraction/lebih besar dari stock, cart empty dan cart item dengan product relation rusak.
5. Test shipping standard/express, carrier valid/tidak cocok, subtotal 99.99/100/lebih tinggi; pajak 8% dan rounding; payment `card`/`cod` dan nilai invalid.
6. Verify SQL transaction rollback jika order insert, item insert, stock update, atau cart deletion gagal. Semua side effects harus kembali ke snapshot.
7. Test dua checkout concurrent untuk stock terbatas dan concurrent checkout berbeda user untuk product sama. Stock tidak boleh negatif dan tidak boleh ada order lebih dari inventory.
8. Test concurrent add-to-cart/update cart selama checkout. Item yang tidak masuk order tidak boleh ikut hilang; migration saat ini belum lulus risiko ini sampai delete dibatasi pada cart rows yang diproses.
9. Simulasikan koneksi terputus setelah commit lalu retry. Pastikan tidak ada order duplikat atau cart terhapus namun user mendapat kegagalan ambigu; migration saat ini belum menyediakan idempotency key.

### D. Cancel, admin, invoice, dan history

1. Customer owner dapat SELECT order/items sendiri; customer lain/anon tidak dapat baca.
2. Customer direct API/SQL tidak dapat INSERT/UPDATE/DELETE orders atau items, mengganti total, status, owner, alamat, payment/shipping, atau menghapus row.
3. RPC cancel hanya menerima order pemilik dari status `pending`/`confirmed`; order non-owner/unknown, `processing`, `shipped`, `cancelled`, atau duplicate cancel ditolak.
4. Admin status route dapat meninjau cancel-request, menyetujui/menolak, mengubah status operasional, dan delete order yang diizinkan. Verifikasi admin tidak kehilangan akses karena restrictive policy.
5. Secara eksplisit uji pembatalan approved: migration/source saat ini tidak memulihkan stock. Persetujuan rollout harus menunggu business owner menentukan stock restock dan membuat operasinya atomik/idempotent.
6. Customer order list/detail/success, API details, invoice download/print dan dashboard/analytics harus berfungsi untuk data lama dan baru.
7. Bandingkan invoice baru dengan `orders.total_price` dan breakdown. Pastikan invoice lama diberi perlakuan yang jelas ketika breakdown null.
8. Test admin dashboard total/count, recent orders, delivered revenue dan analytics; customer tidak dapat mengubah status menjadi `delivered` atau mengubah angka yang dikonsumsi dashboard.

### E. Matriks rollback dan data validation

| Kondisi | Ekspektasi |
|---|---|
| Validasi/migration gagal sebelum commit | Tidak ada schema/policy state parsial; jika runner tidak memberi atomic transaction, ikuti recovery script teruji. |
| RPC gagal sebelum commit | Tidak ada order baru, line item, pengurangan stock, atau cart deletion parsial. |
| Notifikasi/email gagal setelah order commit | Order tetap ada; UI tidak mengklaim order gagal tanpa menyarankan cek history. |
| Source rollback | Old checkout tidak akan kompatibel dengan RLS baru; hanya rollback source yang sudah diuji dengan bridge atau DB rollback aman. |
| Migration rollback | Jangan drop kolom baru setelah source mulai menulis breakdown. Jangan rollback policy/function saat versi source masih memanggil RPC. Restore/forward-fix harus punya urutan yang diuji. |

## 7. Backup, rollback, dan deployment plan

### Sebelum deploy

1. Dapatkan persetujuan pemilik untuk environment target dan jadwal maintenance. **Tidak ada bukti repository yang menetapkan production schema sama dengan `script/sql/`.**
2. Ambil full database backup/PITR checkpoint, schema-only dump termasuk functions/triggers/policies/grants/publications, dan data snapshots untuk `users.role`, orders/items, products.stock, cart serta invoice references.
3. Simpan migration history dan versi aplikasi aktif; inventaris job/trigger/policy/role manual serta function owners.
4. Validasi kapasitas, lock duration, transaksi DDL, RLS behavior dan migration execution mechanism pada staging clone.
5. Resolve HIGH findings: cart row deletion race, stock return saat cancellation, atomic apply, SECURITY DEFINER ownership, and idempotency decision. Lakukan test plan sebelum approval production.

### Rilis berurutan

1. Pastikan baseline tunggal: pilih `script/sql/` atau jalur upgrade yang dibuktikan terhadap schema runtime. Jangan menjalankan `sql2/` berurutan dengan `sql/`.
2. Pada staging, apply migration lewat mechanism yang sama seperti release; verifikasi seluruh definitions, owners, grants, policies, RLS, signup trigger, dan data snapshots.
3. Deploy migration ke target hanya setelah approval eksplisit, backup/restore point, dan hasil staging disetujui. **Jangan deploy source RPC-dependent terlebih dahulu.**
4. Smoke test DB langsung di staging: RPC permission per role, checkout, rollback, stock, cart, cancel, admin transitions, read history/invoice.
5. Deploy source aplikasi setelah migration tervalidasi. Jika menggunakan rolling deploy, pastikan source lama/new coexistence aman dan direct write sudah tidak diperlukan.
6. Monitor error RPC/PostgREST, checkout conversion, duplicate orders, stock deltas, cancel rates, policy denials, email/notification failures, invoice totals, dan dashboard counts.
7. Lakukan reconciliation terhadap baseline snapshot dan tandatangani deployment record.

### Pemulihan

- Jika migration gagal sebelum ada source deploy: hentikan rollout. Bila transaction atomic, pastikan rollback penuh; bila tidak, ikuti recovery script dari uji staging atau restore snapshot. Jangan rerun buta setelah error parsial.
- Jika migration berhasil tetapi source deploy gagal: source lama mungkin tidak kompatibel karena RLS baru. Gunakan hanya versi bridge yang sudah diuji atau restore backup dengan koordinasi penuh; jangan mengasumsikan `git revert` cukup.
- Jika source baru sudah memproses order: jangan drop kolom breakdown atau RPC sebelum semua writer berhenti dan data hasil transaksi diekspor/diverifikasi.
- Jika stock/order mismatch ditemukan: freeze checkout sesuai incident procedure, rekonsiliasi dari order/item history dan stock ledger/bukti independen; jangan mengoreksi stok berdasarkan asumsi bahwa update lama selalu gagal/berhasil.
- Admin role/signup trigger adalah perubahan tambahan dalam file migration yang sama. Pisahkan atau tetapkan verifikasi pemulihannya, jangan mengubah role existing secara massal.

## 8. Daftar risiko dan deployment gates

| Gate | Syarat lulus sebelum apply production |
|---|---|
| Schema lineage | Migration history/schema runtime dibaca read-only; satu jalur canonical ditetapkan dan seluruh prerequisites cocok. |
| Atomicity/data integrity | Perubahan cart dibatasi ke rows yang diproses; race add-to-cart diuji; transaksi rollback lulus; retry/idempotency behavior ditentukan. |
| Stock lifecycle | Pemilik menyetujui kapan stock direstore pada approved cancellation; operasi restore atomik dan idempotent diuji. |
| Function security | Function owner, execute privileges, effective `auth.uid()`, RLS bypass dan role matrix dikonfirmasi terhadap target PostgreSQL. |
| RLS/policies | Seluruh existing/manual policies dan grants diinventarisasi; customer select/write isolation dan admin CRUD teruji; legacy SELECT policy tidak membocorkan cross-owner orders. |
| Historical data | Backup/restore diuji; admin roles, order/items, stock, cart, invoice dan totals terjaga; legacy invoice NULL breakdown diperlakukan secara eksplisit. |
| Application compatibility | RPC, cancel, invoice, order history, admin status/delete/dashboard bekerja; source baru tidak dirilis sebelum migration diverifikasi. |
| Migration execution | Staging membuktikan seluruh migration atomik/recoverable, rerunnable, dan tidak ada partial policy state. |

## 9. Status pemeriksaan dan batas bukti

- Dibaca statis: seluruh `script/sql/16_atomic_order_checkout.sql`; baseline dan forward migration terkait pada `script/sql/`; file inti `script/sql2/`; dokumentasi `script/sql/README.md`; caller checkout/cancel/invoice/history/admin; dan laporan audit database/order sebelumnya.
- Pencarian repository menemukan dua pemanggil checkout RPC (`app/actions/orders.ts`) dan dua pemanggil cancel RPC (server action serta cancel-request API).
- Tidak ada tes database, migration dry-run, staging/production connection, SQL parser/runtime, backup, atau query data yang dilakukan.
- Worktree sudah berisi perubahan keamanan/order dan laporan dari tugas sebelumnya. Tidak ada file source/SQL/database/dependency yang diubah dalam audit ini; hanya laporan baru ini yang dibuat.
- Semua hal terkait schema aktif, migration history, function ownership, effective grants/policies, backup/PITR dan production behavior adalah **Needs Validation**.

**Kesimpulan:** simpan migration 16 sebagai kandidat forward migration, tetapi jangan menerapkannya atau merilis source RPC-dependent sampai seluruh HIGH gates pada bagian 8 lulus dan pemilik menyetujui deployment. Laporan ini bukan izin untuk menjalankan migration.
