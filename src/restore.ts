import { execSync } from 'child_process';
try {
  const out = execSync('git checkout src/components/RecipeBuilder.tsx', { encoding: 'utf8' });
  console.log('Restore output:', out);
} catch (err: any) {
  console.error('Error during restore:', err.message, err.stdout, err.stderr);
}
