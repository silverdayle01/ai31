const fs = require('fs');
const filepath = './src/components/RecipeBuilder.tsx';
const content = fs.readFileSync(filepath, 'utf8');

// A simple stack-based tag matcher for JSX tags
// We look for tags like <div>, </div >, <motion.div ...>, </motion.div>
// We ignore self-closing tags like <div />, <Trash2 />, etc.
const lines = content.split('\n');
const stack = [];

// A regex to match tags. Let's be careful to support React-specific names, namespaces, etc.
// We want to find:
// - Opening tag: <([\w\.\-]+)(?:\s+[^>]*[^\/>])?>
// - Closing tag: <\/([\w\.\-]+)\s*>
// - Self closing tag: <([\w\.\-]+)(?:\s+[^>]*)?\/>
const tagRegex = /<(\/?)([\w\.\-]+)(?:\s+[^>]*?)?(\/?)>/g;

lines.forEach((line, index) => {
  const lineNum = index + 1;
  
  // Clean line from comments first
  let cleanedLine = line.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  cleanedLine = cleanedLine.replace(/\/\/.*/g, '');

  let match;
  // Reset regex state
  tagRegex.lastIndex = 0;
  
  while ((match = tagRegex.exec(cleanedLine)) !== null) {
    const isClosing = !!match[1];
    const tagName = match[2];
    const isSelfClosing = !!match[3];

    // Ignore tags inside strings or comments (this is a simplified parser)
    // Avoid tracking standard lower-case tags except main layout tags like div, table, etc. to reduce false-positives,
    // or we can track all JSX component wrappers.
    // Also, ignoring standard HTML tags that are self-closing like input, img, br, hr, col
    const ignoredTags = ['input', 'img', 'br', 'hr', 'col', 'link', 'meta'];
    if (ignoredTags.includes(tagName.toLowerCase()) || isSelfClosing) {
      continue;
    }

    if (isClosing) {
      if (stack.length === 0) {
        console.log(`[Mismatch] Line ${lineNum}: Found closing tag </${tagName}> but stack is empty`);
      } else {
        const top = stack.pop();
        if (top.name !== tagName) {
          // It's a mismatch!
          console.log(`[Mismatch] Line ${lineNum}: Closing tag </${tagName}> does not match opening tag <${top.name}> from line ${top.line}`);
          // Put them back to simulate recovery
          stack.push(top);
        }
      }
    } else {
      stack.push({ name: tagName, line: lineNum });
    }
  }
});

console.log("\n--- Remaining unclosed tags at EOF ---");
stack.reverse().forEach(t => {
  console.log(`Unclosed: <${t.name}> from line ${t.line}`);
});
