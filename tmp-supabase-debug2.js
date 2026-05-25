const dotenv = require('dotenv');
dotenv.config({ path: './.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

(async () => {
  try {
    const adminId = 'ccffbfc6-52f3-4ef9-8bed-0dacf3334e43';
    const res = await supabase
      .from('notifications')
      .select('id, user_id, type, message, created_at, read_status')
      .eq('user_id', adminId)
      .order('created_at', { ascending: false })
      .limit(20);

    console.log('admin notifications count', res.data?.length, 'error', JSON.stringify(res.error));
    console.log(res.data);
  } catch (err) {
    console.error('unexpected error', err);
  }
})();
