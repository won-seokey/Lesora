import { readFileSync } from 'node:fs';
import { checkLicenses } from './license-policy.ts';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const { checked, excepted, violations } = checkLicenses(lock.packages ?? {});
console.log(`Checked ${checked} packages, ${excepted.length} covered by reviewed exceptions.`);
for (const line of excepted) console.log(`  exception: ${line}`);
if (checked === 0) violations.push('No packages found in package-lock.json');
for (const line of violations) console.error(`  VIOLATION: ${line}`);
if (violations.length) process.exitCode = 1;
