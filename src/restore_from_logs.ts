import fs from 'fs';
import path from 'path';

const logPath = '/.gemini/antigravity/brain/02242e0c-ceef-4f67-aea2-cb22e5d3a257/.system_generated/logs/transcript.jsonl';

try {
  if (fs.existsSync(logPath)) {
    const lines = fs.readFileSync(logPath, 'utf8').split('\n');
    console.log(`Found ${lines.length} lines in transcript.`);
    
    // Let's search database mappings or App.tsx contents inside the transcript
    // We are looking for text that contains 'RecipeModals' or 'RecipeBuilder' or 'handlePublishRecipeGlobal'
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (!line) continue;
      try {
        const data = JSON.parse(line);
        // Let's see if there's any file content in tool calls or responses
        const text = JSON.stringify(data);
        if (text.includes('handlePublishRecipeGlobal') && text.includes('RecipeBuilder') && text.includes('handleExitWithoutCancel')) {
          console.log(`Found a match in transcript item at index ${i}`);
          // Let's write out some of this match to see if it's our original code
          fs.writeFileSync('src/found_match.json', JSON.stringify(data, null, 2));
          console.log('Saved match to src/found_match.json');
          break;
        }
      } catch (err) {
        // ignore JSON parse errors
      }
    }
  } else {
    console.log('Transcript file path does not exist:', logPath);
  }
} catch (e: any) {
  console.error('Error reading logs:', e.message);
}
