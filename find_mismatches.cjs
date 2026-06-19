const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/RecipeBuilder.tsx');
let content = fs.readFileSync(file, 'utf8');

const lines = content.split('\n');

let stack = [];
console.log("Analyzing JSX tags for entire file...");

// A robust multiline regex or simple line-by-line tag parser
for (let i = 0; i < lines.length; i++) {
  const lineNum = i + 1;
  const line = lines[i];
  
  // Find tags
  const regex = /<(\/?[a-zA-Z0-9_\:\.\/]+)/g;
  let match;
  while ((match = regex.exec(line)) !== null) {
    let rawTag = match[1];
    
    // Check if it's actually self-closing with a trailing slash e.g. <img/ or if the line has "/>" on same tag
    // Let's get the full substring of the tag to see if it self-closes
    let isSelfClosing = false;
    let isClose = rawTag.startsWith('/');
    let cleanName = isClose ? rawTag.slice(1) : rawTag;
    
    if (cleanName.endsWith('/')) {
      cleanName = cleanName.slice(0, -1);
      isSelfClosing = true;
    }
    
    // Standard self-closing HTML tags
    if (['img', 'input', 'br', 'hr', 'link', 'meta'].includes(cleanName.toLowerCase())) {
      continue;
    }
    
    // Check if tag is self-closing by matching trailing slash in tag
    const remaining = line.slice(match.index);
    const endOfTagIndex = remaining.indexOf('>');
    if (endOfTagIndex !== -1) {
      const tagBody = remaining.slice(0, endOfTagIndex);
      if (tagBody.trim().endsWith('/')) {
        isSelfClosing = true;
      }
    }
    
    if (isSelfClosing) {
      continue;
    }
    
    if (!isClose) {
      stack.push({ name: cleanName, line: lineNum });
    } else {
      if (stack.length === 0) {
        console.log(`Error: Closing tag </${cleanName}> on line ${lineNum} has no opening tag.`);
      } else {
        const last = stack.pop();
        if (last.name !== cleanName) {
          console.log(`Mismatch on line ${lineNum}: closed </${cleanName}>, but expected </${last.name}> (opened on line ${last.line})`);
          // Re-push last
          stack.push(last);
        }
      }
    }
  }
}

console.log(`Analysis complete. Stack size: ${stack.length}`);
if (stack.length > 0) {
  console.log("Remaining unclosed tags detail (top 20):", stack.slice(-20));
}
