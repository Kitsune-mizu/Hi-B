const dotenv = require('dotenv');
dotenv.config({ path: './.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

(async () => {
  console.log('Supabase URL present:', Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL));
  try {
    const admins = await supabase
      .from('users')
      .select('id, name, email, role')
      .eq('role', 'admin');

    console.log('admins error', JSON.stringify(admins.error));
    console.log('admins count', admins.data?.length);
    console.log(admins.data?.slice(0, 5));

    const notifs = await supabase
      .from('notifications')
      .select('id, user_id, type, message, created_at, read_status')
      .order('created_at', { ascending: false })
      .limit(20);

    console.log('notifications error', JSON.stringify(notifs.error));
    console.log('notifications count', notifs.data?.length);
    console.log(notifs.data?.slice(0, 10));
  } catch (err) {
    console.error('unexpected error', err);
  }
})();
