import { execSync } from 'child_process';
try {
  console.log('Searching for *.jsonl recursively across root...');
  console.log(execSync('find / -name "*.jsonl" 2>/dev/null', { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }));
} catch (e: any) {
  console.error(e);
}
