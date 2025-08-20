/**
 * Development seed script.  This file contains routines that populate the
 * database with example data.  It is deliberately separated from the main
 * application code and must only be run when NODE_ENV=development.  Production
 * builds will omit this script and prevent accidental seeding of live
 * databases.
 */
import { createUser } from '../backend/src/models/user';

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Seeding is only allowed in development environments');
  }
  console.log('Seeding development database...');
  await createUser('alice', 'alice@example.com', 'password123');
  await createUser('bob', 'bob@example.com', 'password123');
  console.log('Done seeding');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});