import { execSync } from 'child_process';
try {
  const result = execSync('find / -name "transcript.jsonl" 2>/dev/null', { encoding: 'utf8' });
  console.log('Found transcript paths:', result);
} catch (e: any) {
  console.error('Error finding files:', e.message);
}
