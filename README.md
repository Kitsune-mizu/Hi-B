<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Audiowide&weight=700&size=32&duration=3200&pause=1000&color=E10600&center=true&vCenter=true&width=780&height=65&lines=HIKARU+BOUKEN+(%E5%85%89%E3%82%8B%E5%86%92%E9%99%BA);TECHNICAL+OUTDOOR+E-COMMERCE;NEO-TOKYO+HUD+%26+OBSERVABILITY" alt="Hikaru Bouken Animated Header" />

**Platform E-Commerce Modern untuk Peralatan Petualangan Luar Ruangan**

[![Next.js](https://img.shields.io/badge/Next.js_16.5-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React_19.2-0F172A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript_5.7-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-0F172A?style=for-the-badge&logo=tailwind-css&logoColor=38B2AC)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase_SSR-1E293B?style=for-the-badge&logo=supabase&logoColor=3ECF8E)](https://supabase.com/)
[![Motion](https://img.shields.io/badge/Motion_60fps-FFE600?style=for-the-badge&logo=framer&logoColor=000000)](https://motion.dev/)

[![Tests](https://img.shields.io/badge/Regression_Tests-85%2F85_Passing-10B981?style=flat-square&logo=checkmarx&logoColor=white)](#-pengujian--standar-kualitas)
[![Build](https://img.shields.io/badge/Next.js_Build-Verified-10B981?style=flat-square&logo=vercel&logoColor=white)](#-instalasi--pengembangan-lokal)
[![Observability](https://img.shields.io/badge/Telemetry-OTel_%7C_Prometheus_%7C_Sentry-E10600?style=flat-square&logo=prometheus&logoColor=white)](#-admin-command-center--observability)

*Dikembangkan dengan standar rekayasa perangkat lunak modern: arsitektur zero-waterfall, animasi GPU 60fps bebas memory leak, pertahanan berlapis, dan pemantauan sistem real-time.*

</div>

---

## <img src="https://api.iconify.design/lucide/mountain.svg?color=%23E10600" width="20" height="20" align="absmiddle" /> Konsep Branding

**Hikaru Bouken (光る冒険)** bermakna *"Petualangan yang Bersinar"* dalam bahasa Jepang. Platform ini memadukan estetika peralatan ekspedisi luar ruangan dengan antarmuka **Neo-Tokyo Technical HUD** yang presisi, kontras tinggi, dan responsif.

| Kanji | Romaji | Makna | Representasi Sistem |
| :---: | :--- | :--- | :--- |
| **冒険** | *Bouken* | Petualangan | Eksplorasi katalog perlengkapan ekspedisi & fitur belanja interaktif |
| **山** | *Yama* | Gunung | Ketahanan performa tinggi & stabilitas infrastruktur backend |
| **道** | *Michi* | Jalan | Alur *checkout* atomik, navigasi halus (`Lenis`), & *routing* terproteksi |
| **旅** | *Tabi* | Perjalanan | Pengalaman pelanggan menyeluruh dari penemuan produk hingga pelacakan pesanan |
| **監視** | *Kanshi* | Pemantauan | Pusat telemetri *real-time* untuk kesehatan runtime, latensi DB/API, & metrik |

---

## <img src="https://api.iconify.design/lucide/compass.svg?color=%23E10600" width="20" height="20" align="absmiddle" /> Fitur Utama Platform

| Domain | Kapabilitas Utama |
| :--- | :--- |
| **Storefront & Katalog** | Halaman produk interaktif (`/products`, `/products/[slug]`), pencarian *PostgREST-safe*, filter harga & kategori, serta *quick actions* ramah perangkat sentuh |
| **Keranjang & Wishlist** | Sinkronisasi *real-time* via `CartContext` & `WishlistContext` tanpa duplikasi store, lengkap dengan kontrol stok dan proteksi mutasi konkuren |
| **Checkout & Pembayaran** | Eksekusi *atomic checkout RPC* di database untuk penguncian stok & kalkulasi harga tepercaya, integrasi **Stripe** (`/api/checkout/stripe`, `/api/webhooks/stripe`), serta invoice terpersisten |
| **Portal Akun Pelanggan** | Manajemen profil (`/account/profile`), buku alamat (`/account/addresses`), metode pembayaran tersimpan (`/account/payment-methods`), riwayat & pembatalan pesanan (`/account/orders`), serta pusat notifikasi (`/account/notifications`) |
| **Autentikasi & Keamanan** | Login terpisah pelanggan (`/auth/login`) dan admin (`/panel/login`), PKCE password recovery, verifikasi email, serta audit aktivitas autentikasi sisi server |

---

## <img src="https://api.iconify.design/lucide/cpu.svg?color=%23E10600" width="20" height="20" align="absmiddle" /> Spesifikasi Teknologi & Arsitektur Sistem

### 1. Frontend & Antarmuka Pengguna

| Komponen | Teknologi | Spesifikasi & Implementasi |
| :--- | :--- | :--- |
| **Core Framework** | **Next.js 16.5 (Turbopack)** | App Router, Server Components, Server Actions, & caching terstruktur (*zero-waterfall data fetching*) |
| **UI Library** | **React 19.2** | Komposisi komponen modular dengan pemisahan ketat *Server* & *Client Components* |
| **Styling & UI Kit** | **Tailwind CSS 4 & Radix UI** | Utilitas CSS modern dengan komponen ShadCN berbasis Radix UI yang aksesibel dan konsisten |
| **Type Safety** | **TypeScript 5.7** | Pengecekan tipe statis ketat di seluruh lapisan API, aksi server, dan komponen |
| **Animasi 60fps** | **Motion (`motion/react`)** | Mode `LazyMotion strict` (`m`), akselerasi GPU (`transform`/`opacity`), & dukungan `useReducedMotion` |
| **Smooth Scroll** | **Lenis** | Guliran layar halus dengan siklus pembersihan event otomatis (*anti-memory leak*) |
| **Data & Visualisasi** | **TanStack Table & Recharts** | Tabel admin interaktif (*sorting, filtering, pagination*) serta grafik gelombang latensi & *radial gauge* |

### 2. Backend, Keamanan & Reliabilitas

| Lapisan | Teknologi / Pola | Detail Implementasi |
| :--- | :--- | :--- |
| **Database & Auth** | **Supabase SSR** | PostgreSQL, *Row Level Security* (RLS), manajemen sesi cookie SSR, & *Supabase Realtime* |
| **Kontrol Akses** | **Role & Portal Isolation** | Verifikasi peran berbasis database (`getTrustedUserRole`) dengan pemisahan login pelanggan (`/auth/login`) dan panel admin (`/panel/login`) |
| **Proxy & Session Guard** | **`proxy.ts` & Middleware** | Pembersihan otomatis cookie *refresh token* yang kedaluwarsa tanpa mengganggu alur navigasi |
| **Validasi Data** | **React Hook Form & Zod 4** | Validasi skema berlapis di sisi klien, *Server Actions*, API Routes, dan variabel lingkungan (`lib/validations/`, `lib/env/`) |
| **Sanitasi Log & Socket** | **`error-logger` & `instrumentation`** | Redaksi otomatis data sensitif (email, kata sandi, JWT, Bearer token) pada log konsol serta *socket guard* Node.js untuk `ECONNRESET`/`EPIPE` |

---

## <img src="https://api.iconify.design/lucide/radar.svg?color=%23E10600" width="20" height="20" align="absmiddle" /> Admin Command Center & Observability

Panel administratif dirancang dengan struktur 8 sektor modular (`SYS.01` – `SYS.08`) serta sinkronisasi sesi antar-tab:

| Sektor | Rute | Modul & Fungsi |
| :---: | :--- | :--- |
| **`01`** | `/admin/dashboard` | **Dashboard Analytics** — Ringkasan pendapatan, volume pesanan, stok menipis, dan pesanan terbaru |
| **`02`** | `/admin/products` | **Products Management** — Manajemen katalog produk, stok, harga, diskon, dan unggah media |
| **`03`** | `/admin/orders` | **Orders & Fulfillment** — Pemrosesan pesanan pelanggan, pembaruan status, dan restorasi stok pembatalan |
| **`04`** | `/admin/customers` | **Customers Directory** — Direktori akun pelanggan, detail profil, dan riwayat transaksi |
| **`05`** | `/admin/notifications` | **Notifications Center** — Umpan peringatan operasional sistem & toko secara *real-time* |
| **`06`** | `/admin/analytics` | **Store Analytics** — Visualisasi performa penjualan dan metrik pertumbuhan toko |
| **`07`** | `/admin/monitoring` | **System Monitoring (`監視`)** — Pusat telemetri *real-time* (`/api/admin/monitoring`) dengan *5-second anti-leak polling* (`AbortController` + `visibilitychange`) |
| **`08`** | `/admin/settings` | **System Settings** — Konfigurasi operasional toko dan preferensi sistem panel admin |

**Kemampuan Telemetri Sektor `07`:**
- <img src="https://api.iconify.design/lucide/activity.svg?color=%23E10600" width="15" height="15" align="absmiddle" /> **Live Telemetry Waterfall** — Grafik 12-sampel (*Line Wave* & *Bar Matrix*) untuk memantau latensi **Supabase DB** dan **API Roundtrip** terhadap target `100ms`.
- <img src="https://api.iconify.design/lucide/hard-drive.svg?color=%23E10600" width="15" height="15" align="absmiddle" /> **V8 Heap & RSS Breakdown** — *Circular radial gauge* persentase penggunaan memori serta alokasi *Heap Used*, *Heap Free*, dan *Native/Buffers*.
- <img src="https://api.iconify.design/lucide/plug.svg?color=%23E10600" width="15" height="15" align="absmiddle" /> **Observability Stack Integration** — Pemantauan status untuk **Sentry**, **OpenTelemetry**, **Jaeger**, **Prometheus** (`/api/admin/monitoring?format=prometheus`), dan **Grafana**.

---

## <img src="https://api.iconify.design/lucide/palette.svg?color=%23E10600" width="20" height="20" align="absmiddle" /> Sistem Desain (Neo-Tokyo HUD)

### Palet Warna

| Peran | Kode Warna | Preview | Penggunaan |
| :--- | :--- | :---: | :--- |
| **Primary Crimson** | `#E10600` | ![#E10600](https://img.shields.io/badge/-%23E10600-E10600?style=flat-square) | Tombol aksi utama, indikator latensi DB, sorotan aktif |
| **Cyber Yellow** | `#FFE600` | ![#FFE600](https://img.shields.io/badge/-%23FFE600-FFE600?style=flat-square) | Badge nomor sektor (`01`–`08`), penanda kode HUD |
| **Light Surface** | `#FFFFFF` | ![#FFFFFF](https://img.shields.io/badge/-%23FFFFFF-FFFFFF?style=flat-square) | Permukaan kartu utama, area baca bersih & terang |
| **Obsidian Dark** | `#000000` | ![#000000](https://img.shields.io/badge/-%23000000-000000?style=flat-square) | Tipografi kontras tinggi, elemen header, & aksen gelap |
| **Subtle Border** | `#E5E5E5` | ![#E5E5E5](https://img.shields.io/badge/-%23E5E5E5-E5E5E5?style=flat-square) | Garis pembatas kartu, grid tabel, & pemisah sektor |

### Tipografi

| Kategori | Font Family | Peran Antarmuka |
| :--- | :--- | :--- |
| **Display & HUD Metrics** | `Audiowide` | Angka metrik telemetri, kode sektor, dan aksen futuristik |
| **Headings** | `Outfit` | Judul utama halaman dan hierarki bagian yang tegas |
| **Body Text** | `Inter` | Teks deskripsi, formulir, dan konten keterbacaan tinggi |
| **Technical / Monospace** | `Geist Mono` | Timestamp telemetri, endpoint API, label status, dan kode sistem |

---

## <img src="https://api.iconify.design/lucide/folder-tree.svg?color=%23E10600" width="20" height="20" align="absmiddle" /> Struktur Direktori

```text
Hibi/
 ┣ app/                    # Next.js App Router (Halaman Publik, Auth, Account, Admin Panel, API Routes)
 ┣ components/             # Komponen UI (ShadCN, Home, Products, Checkout, Account, Admin & Monitoring HUD)
 ┣ contexts/               # React Context (Auth, Cart, Wishlist, SmoothScrollProvider)
 ┣ docs/                   # Dokumentasi arsitektur internal (architecture.md)
 ┣ hooks/                  # Custom React Hooks (Supabase Realtime & utilitas state)
 ┣ lib/                    # Utilitas, Skema Zod (validations/), Validasi Env (env/), Error Logger, Supabase SSR
 ┣ public/                 # Aset statis publik
 ┣ script/                 # Canonical database SQL baseline (script/database/)
 ┣ supabase/               # Konfigurasi Supabase CLI, seed lokal, dan riwayat migration
 ┣ tests/                  # Suite pengujian regresi (7 file test, 85 test cases)
 ┣ instrumentation.ts      # Entry point instrumentasi Next.js (Edge-safe runtime router)
 ┣ instrumentation.node.ts # Guard runtime Node.js untuk koneksi soket klien (ECONNRESET/EPIPE)
 ┣ proxy.ts                # Proxy/Middleware untuk otentikasi sesi, pembersihan token basi, & proteksi rute
 ┣ next.config.mjs         # Konfigurasi Next.js, image allowlist, & header keamanan
 ┗ package.json            # Skrip proyek & dependensi
```

---

## <img src="https://api.iconify.design/lucide/terminal.svg?color=%23E10600" width="20" height="20" align="absmiddle" /> Instalasi & Pengembangan Lokal

### Prasyarat
- **Node.js** `22.x` atau lebih baru & **npm**
- Proyek **Supabase** (atau Supabase CLI lokal)

### 1. Instalasi Dependensi

```bash
npm install
```

### 2. Konfigurasi Variabel Lingkungan

Buat file `.env.local` pada root proyek dan isi variabel yang divalidasi oleh `lib/env/client.ts` dan `lib/env/server.ts`:

| Variabel | Sifat | Keterangan |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Wajib | URL endpoint proyek Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Wajib | Public anonymous key Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Wajib (Server) | Service role key Supabase (khusus sisi server) |
| `STRIPE_SECRET_KEY` | Opsional | Secret key Stripe untuk alur checkout & pembayaran |
| `STRIPE_WEBHOOK_SECRET` | Opsional | Signing secret webhook Stripe (`/api/webhooks/stripe`) |
| `VERCEL_ANALYTICS_ID` | Opsional | ID analitik Vercel |

### 3. Skrip Perintah (`npm scripts`)

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan Next.js (`next dev`) |
| `npm run build` | Membangun bundle produksi teroptimasi & pengecekan TypeScript (`next build`) |
| `npm run start` | Menjalankan server produksi (`next start`) |
| `npm run lint` | Menjalankan pemeriksaan ESLint pada seluruh proyek (`eslint .`) |
| `npm test` | Menjalankan seluruh 7 suite pengujian regresi via `tsx --test` |

---

## <img src="https://api.iconify.design/lucide/shield-check.svg?color=%23E10600" width="20" height="20" align="absmiddle" /> Pengujian & Standar Kualitas

Proyek ini dilengkapi **85 test cases** terverifikasi di dalam direktori `tests/`:

| Suite Pengujian | Cakupan Verifikasi |
| :--- | :--- |
| `tests/database-rebuild-compatibility.test.ts` | Kompatibilitas skema baseline, view, RPC atomik, RLS, & publikasi Realtime |
| `tests/order-checkout-regressions.test.ts` | Kalkulasi harga, penguncian stok atomik, idempotensi checkout, & restorasi stok |
| `tests/security-regressions.test.ts` | Isolasi peran berbasis database, proteksi auth trigger, & pembatasan akses admin |
| `tests/error-handling.test.ts` | Klasifikasi error jaringan/DB, redaksi log sensitif, & *bounded retry* |
| `tests/profile-redesign-regressions.test.ts` | Alur profil, manajemen alamat, metode pembayaran, & lockout keamanan |
| `tests/architecture-regressions.test.ts` | Pencegahan duplikasi provider, validasi webhook Stripe, CSP, & guard `server-only` |
| `tests/catalog-domain-regressions.test.ts` | Sanitasi pencarian PostgREST, filter harga, diskon efektif, & status pesanan kanonik |
