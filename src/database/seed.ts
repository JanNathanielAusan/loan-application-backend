import { DataSource } from 'typeorm';
import { hashPassword } from '../auth/password';
import { databaseOptions } from './database';
import { Role, UserAccount } from './entities';

async function seed() {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 12 || password.length > 128) {
    throw new Error('Set DEMO_PASSWORD to a local demo value 12 to 128 characters long.');
  }
  const dataSource = await new DataSource(databaseOptions()).initialize();
  const names: [string, string, Role][] = [
    ['client', 'Demo Client', Role.Client],
    ['other', 'Other Demo Client', Role.Client],
    ['officer', 'Demo Loan Officer', Role.LoanOfficer],
    ['analyst', 'Demo Credit Analyst', Role.CreditAnalyst],
    ['manager', 'Demo Branch Manager', Role.BranchManager],
    ['admin', 'Demo Administrator', Role.Administrator],
  ];
  try {
    const accounts = dataSource.getRepository(UserAccount);
    for (const [label, fullName, role] of names) {
      const email = label + '@example.test';
      if (await accounts.existsBy({ email })) continue;
      await accounts.insert({ fullName, email, role, phoneNumber: '00000000000',
        passwordHash: await hashPassword(password) });
    }
    console.log('Demo accounts are available. Existing accounts were preserved.');
  } finally {
    await dataSource.destroy();
  }
}

void seed().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
