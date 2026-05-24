const { execSync } = require('child_process');

try {
  const diffOutput = execSync('git diff src/components/RecipeBuilder.tsx', { encoding: 'utf8' });
  console.log("--- GIT DIFF ---");
  console.log(diffOutput || "No diff found.");
} catch (error) {
  console.error("Error executing git diff:", error.message);
}
