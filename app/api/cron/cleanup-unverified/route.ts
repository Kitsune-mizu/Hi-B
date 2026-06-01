import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

// Basic secret protection — set NEXT_INTERNAL_CRON_SECRET in your environment
const CRON_SECRET = process.env.NEXT_INTERNAL_CRON_SECRET;

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const provided = url.searchParams.get('secret') || request.headers.get('x-cron-secret');

    if (!CRON_SECRET || provided !== CRON_SECRET) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      return NextResponse.json({ success: false, error: 'Admin client not initialized' }, { status: 500 });
    }

    // List users and remove unverified ones older than 5 minutes (exclude admins)
    const { data: listData, error: listErr } = await adminSupabase.auth.admin.listUsers();
    if (listErr) {
      return NextResponse.json({ success: false, error: 'Failed to list users' }, { status: 500 });
    }

    const now = new Date();
    const threshold = new Date(now.getTime() - 5 * 60 * 1000); // 5 minutes

    let removed: string[] = [];

    for (const u of listData.users) {
      if (u.email_confirmed_at) continue;
      const created = new Date(u.created_at);
      if (created > threshold) continue;

      // Skip admins by checking public.users
      const { data: profile, error: profErr } = await adminSupabase
        .from('users')
        .select('role')
        .eq('id', u.id)
        .single();

      if (profErr) {
        // If profile missing, treat as non-admin and allow deletion
      }

      if (profile?.role === 'admin') continue;

      // Delete from public.users (best-effort)
      await adminSupabase.from('users').delete().eq('id', u.id);

      // Delete auth user
      await adminSupabase.auth.admin.deleteUser(u.id);
      removed.push(u.email || u.id);
    }

    return NextResponse.json({ success: true, removed });
  } catch (error) {
    console.error('[cron/cleanup-unverified] error', error);
    return NextResponse.json({ success: false, error: 'Unexpected error' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  // allow GET for manual trigger if secret provided
  return POST(request);
}
