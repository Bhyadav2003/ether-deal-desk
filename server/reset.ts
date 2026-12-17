/* npm run reset-db: wipe the database and re-seed the sample deals, team and settings. */
import './env';
import { seed, DB_PATH } from './db';

seed();
console.log(`Re-seeded ${DB_PATH} with 15 sample deals, 11 team members and default settings.`);
