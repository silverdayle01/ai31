import { execSync } from 'child_process';
try {
  console.log('CWD:', process.cwd());
  console.log('Parents git status:', execSync('git status', { encoding: 'utf8', cwd: '..' }));
} catch (e: any) {
  console.error('Error:', e.message, e.stdout, e.stderr);
}
