import { execSync } from 'node:child_process';

const checks = [
  ['node', 'node -v'],
  ['npm', 'npm -v'],
  ['git', 'git --version'],
  ['java (17.x)', 'java -version'],
  ['adb', 'adb version'],
  ['emulator AVDs', 'emulator -list-avds'],
  ['eas', 'eas --version'],
  ['docker', 'docker --version'],
];

let failed = 0;
for (const [name, cmd] of checks) {
  try {
    const out = execSync(cmd, { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim().split('\n')[0];
    console.log(`OK    ${name}: ${out}`);
  } catch {
    failed += 1;
    console.log(`FAIL  ${name}: not found or failed (${cmd})`);
  }
}
if (!process.env.ANDROID_HOME) {
  failed += 1;
  console.log('FAIL  ANDROID_HOME is not set');
}
process.exit(failed === 0 ? 0 : 1);
