import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET() {
  try {
    const admin = createAdminClient();
    if (!admin) return NextResponse.json({ success: false, error: 'Admin client not initialized' }, { status: 500 });

    // Check pg_cron extension
    const { data: extData, error: extErr } = await admin.rpc('pg_extension', {} as any).catch(() => ({ data: null, error: 'rpc not available' }));

    // Fallback raw query using FROM: use .from('pg_extension') - PostgREST may not expose pg_catalog, so use SQL via rpc if available
    // As a conservative approach, attempt a simple query via admin.rpc('sql', ...) is not available here — return guidance for manual SQL instead

    return NextResponse.json({
      success: true,
      note: 'Run the following SQL in Supabase SQL editor to check pg_cron:\nselect * from pg_extension where extname = ''pg_cron'';\nselect * from cron.job where jobname = ''cleanup-unverified-users'';'
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Unexpected error', details: String(error) }, { status: 500 });
  }
}
