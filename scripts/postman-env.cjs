require('dotenv/config');
const { mkdirSync, writeFileSync } = require('node:fs');

if (!process.env.DEMO_PASSWORD) {
  throw new Error('Set DEMO_PASSWORD in .env before making the local Postman environment.');
}
mkdirSync('.local', { recursive: true });
writeFileSync('.local/postman.json', JSON.stringify({
  name: 'Loan system local demo',
  values: [
    { key: 'baseUrl', value: 'http://127.0.0.1:' + (process.env.PORT || 3000), enabled: true },
    { key: 'demoPassword', value: process.env.DEMO_PASSWORD, enabled: true, type: 'secret' },
  ],
}, null, 2), { mode: 0o600 });
console.log('Created the ignored local Postman environment.');
