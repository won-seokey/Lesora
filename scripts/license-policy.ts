// License policy for every npm package in package-lock.json. This is an engineering gate, not legal advice.
export type LockPackage = { version?: string; license?: string; link?: boolean; dev?: boolean };
type Exception = { name: RegExp; license: string; devOnly?: boolean; reason: string };

export const allowedLicenses = new Set([
  'MIT', 'ISC', '0BSD', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'BlueOak-1.0.0', 'Python-2.0',
]);

// Each exception matches one exact license string, so a license change requires a new review.
export const exceptions: Exception[] = [
  { name: /^@zoom\/videosdk$/, license: 'SEE LICENSE IN LICENSE.md', reason: 'Zoom Video SDK terms; candidate RTC provider' },
  { name: /^caniuse-lite$/, license: 'CC-BY-4.0', reason: 'Browser data used by Next.js; keep attribution' },
  { name: /^lightningcss(-[a-z0-9-]+)?$/, license: 'MPL-2.0', devOnly: true, reason: 'Unmodified build tool of Tailwind CSS' },
  { name: /^@img\/sharp-libvips-[a-z0-9-]+$/, license: 'LGPL-3.0-or-later', reason: 'Unmodified optional Next.js image library; review before publishing images' },
  { name: /^@img\/sharp-win32-[a-z0-9]+$/, license: 'Apache-2.0 AND LGPL-3.0-or-later', reason: 'Same as sharp-libvips' },
  { name: /^@img\/sharp-wasm32$/, license: 'Apache-2.0 AND LGPL-3.0-or-later AND MIT', reason: 'Same as sharp-libvips' },
];

function isAllowed(license: string): boolean {
  // Only plain identifiers joined by AND are understood. OR, WITH and nesting need an explicit exception.
  return license.replace(/^\((.*)\)$/, '$1').split(' AND ').every(id => allowedLicenses.has(id));
}

export function checkLicenses(packages: Record<string, LockPackage>) {
  const violations: string[] = [];
  const excepted: string[] = [];
  let checked = 0;
  for (const [path, entry] of Object.entries(packages)) {
    if (!path.includes('node_modules/') || entry.link) continue;
    checked++;
    const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
    const license = entry.license ?? 'UNKNOWN';
    if (isAllowed(license)) continue;
    const label = `${name}@${entry.version} (${license})`;
    const match = exceptions.find(e => e.name.test(name) && e.license === license && (!e.devOnly || entry.dev));
    if (match) excepted.push(`${label}: ${match.reason}`);
    else violations.push(label);
  }
  return { checked, excepted, violations };
}
