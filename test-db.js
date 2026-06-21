const { drizzle } = require('drizzle-orm/libsql');
const { createClient } = require('@libsql/client');

const client = createClient({ url: 'file:xiangqi.db' });
const db = drizzle(client);

async function main() {
  const users = await db.select().from({ 
    id: 'users.id', 
    username: 'users.username',
    createdAt: 'users.created_at'
  }).from('users');
  console.log('Users:', JSON.stringify(users, null, 2));
  
  const profiles = await db.select().from('profiles');
  console.log('Profiles:', profiles.length);
  
  const convs = await db.select().from('conversations');
  console.log('Conversations:', convs.length);
  
  const msgs = await db.select().from('messages');
  console.log('Messages:', msgs.length);
  
  await client.close();
}

main().catch(console.error