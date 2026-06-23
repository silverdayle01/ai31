import { execSync } from 'child_process';
try {
  const out = execSync('git diff src/components/RecipeBuilder.tsx', { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  console.log(out);
} catch (err: any) {
  console.error('Error:', err.message);
}
