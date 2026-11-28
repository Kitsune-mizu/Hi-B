<div align="center">

# HIKARU BOUKEN (光る冒険)

**Platform E-Commerce Modern untuk Peralatan Petualangan Luar Ruangan**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

*Dikembangkan sebagai proyek universitas fungsional yang menerapkan standar pengembangan perangkat lunak dunia nyata.*

</div>

---

## KONSEP BRANDING

Hikaru Bouken (光る冒険) diterjemahkan sebagai "Petualangan yang Bersinar" dalam bahasa Jepang. Platform ini dirancang dengan estetika peralatan luar ruangan yang modern, minimalis, dan premium, memadukan fungsionalitas perdagangan elektronik dengan identitas visual yang kuat.

### Elemen Bahasa Jepang
- **冒険 (Bouken)** — Petualangan
- **山 (Yama)** — Gunung
- **道 (Michi)** — Jalan
- **旅 (Tabi)** — Perjalanan

---

## SPESIFIKASI TEKNOLOGI

| Kategori | Teknologi | Deskripsi |
| :--- | :--- | :--- |
| **Frontend** | Next.js 16 | Framework React dengan App Router |
| | React 19.2 | Pustaka UI utama |
| | Tailwind CSS 4 | Penataan berbasis utilitas |
| | ShadCN UI (Radix UI) | Koleksi komponen UI aksesibel dan modular |
| | TypeScript | Pengembangan berbasis tipe data aman |
| | Motion (`motion/react`) | Animasi transisi dan interaksi UI |
| | TanStack Table | Tabel data admin (sorting, filtering, pagination) |
| | Recharts | Visualisasi grafik pada dashboard analytics |
| **Formulir & Validasi** | React Hook Form | Manajemen state formulir performa tinggi (`@hookform/resolvers`) |
| | Zod | Validasi skema client & server (`lib/validations/`, `lib/env/`) |
| **Backend** | API Routes | Titik akhir RESTful melalui Next.js |
| | Server Actions | Mutasi data dan pengiriman formulir aman (`app/actions/`) |
| | Proxy (`proxy.ts`) | Manajemen sesi dan proteksi otentikasi rute |
| **Database** | Supabase | Database PostgreSQL, Auth, RLS, dan Realtime (tanpa TanStack Query; data menggunakan Server Components, Server Actions, dan Supabase Realtime) |
| **Peralatan** | Sonner & Lucide | Notifikasi toast dan sistem ikonografi (`lucide-react`) |
| | Lenis | Smooth scrolling |

---

## SISTEM DESAIN

Sistem desain menggunakan kontras tinggi dan warna aksen yang berani untuk memandu interaksi pengguna.

### Palet Warna
- **Primary:** `#E10600` (Aksen Merah) — Digunakan untuk tombol aksi, sorotan, dan elemen penting.
- **Background (Terang):** `#FFFFFF` — Permukaan bersih dan minimalis.
- **Background (Gelap):** `#000000` — Kontras yang elegan.
- **Borders:** `#E5E5E5` (Terang) / `#333333` (Gelap).

### Tipografi
- **Headings:** `Outfit` (Modern dan bersih).
- **Body:** `Inter` (Profesional dan mudah dibaca).
- **Code/Mono:** `Geist Mono` (Digunakan untuk elemen teknis).

### Komponen UI
- Tata letak produk berbasis kartu dan sistem grid.
- Animasi transisi dan efek hover yang halus dengan `motion/react`.
- Tabel data admin interaktif dengan `@tanstack/react-table` dan grafik analytics dengan `recharts`.
- Sistem notifikasi real-time untuk umpan balik pengguna.

---

## STRUKTUR DIREKTORI

```text
HIKARU-BOUKEN
 ┣ app          # Next.js App Router (Halaman, Layout, API Routes, Server Actions)
 ┣ components   # Komponen UI (ShadCN, Home, Products, Checkout, Account, Admin)
 ┣ contexts     # React Context (Auth, Cart, Wishlist, dsb.)
 ┣ hooks        # Custom React Hooks (termasuk Supabase Realtime)
 ┣ lib          # Utilitas, Skema Zod (validations), Tipe Database, Konfigurasi Env
 ┣ script       # Canonical database SQL baseline (script/database/)
 ┣ supabase     # Konfigurasi Supabase CLI, seed lokal, dan riwayat migration
 ┣ tests        # Regression tests (kompatibilitas database, checkout, keamanan, error)
 ┗ proxy.ts     # Proxy/Middleware untuk otentikasi dan routing
```