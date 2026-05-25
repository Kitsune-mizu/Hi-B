const dotenv = require('dotenv');
dotenv.config({ path: './.env.local' });
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

(async () => {
  try {
    const { data: admins, error: adminErr } = await supabase
      .from('users')
      .select('id, name, email, role')
      .eq('role','admin')
      .limit(1);
    console.log('adminErr', adminErr);
    console.log('admins', admins);
    if (!admins || admins.length === 0) {
      console.error('No admin users found');
      return;
    }
    const admin = admins[0];
    const { data, error } = await supabase
      .from('notifications')
      .insert([{ user_id: admin.id, type: 'new_order', message: 'Test admin notification from service role', link: '/admin/orders', read_status: false, category: 'order', priority: 'high' }])
      .select();
    console.log('insert error', error);
    console.log('insert data', data);
  } catch (err) {
    console.error('unexpected', err);
  }
})();
