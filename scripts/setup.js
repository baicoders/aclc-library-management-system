// Creates the tables in Supabase and the first librarian account: `npm run setup`
import { setup } from '../server.js';

try {
  const pw = await setup();
  console.log('Database schema is up to date.');
  if (pw) console.log(`Created librarian account  username: admin  password: ${pw}  (log in and change it)`);
  process.exit(0);
} catch (e) {
  console.error('Setup failed:', e.message);
  process.exit(1);
}
