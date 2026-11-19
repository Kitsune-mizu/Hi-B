import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    success: true,
    note: 'This database rebuild does not enable pg_cron or schedule account cleanup. Do not configure cleanup until retention and authorization are approved.',
  });
}
