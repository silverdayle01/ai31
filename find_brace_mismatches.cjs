const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/RecipeBuilder.tsx');
let content = fs.readFileSync(file, 'utf8');

let stack = [];
console.log("Analyzing braces and parentheses optimally...");

let inString = null;
let inComment = false;
let currentLine = 1;

for (let i = 0; i < content.length; i++) {
  const char = content[i];
  
  if (char === '\n') {
    currentLine++;
  }

  // Filter limit: lines 6000 to 9100
  if (currentLine < 6000 || currentLine > 9100) {
    if (char === '\n') {
      // Still need to reset string/comment triggers if they span lines, but within main file they don't block
      inString = null;
      inComment = false;
    }
    continue;
  }

  // Fast-track comment checking
  if (inComment === 'line') {
    if (char === '\n') {
      inComment = false;
    }
    continue;
  }
  if (inComment === 'block') {
    if (char === '*' && content[i+1] === '/') {
      inComment = false;
      i++;
    }
    continue;
  }
  if (!inString) {
    if (char === '/' && content[i+1] === '/') {
      inComment = 'line';
      i++;
      continue;
    }
    if (char === '/' && content[i+1] === '*') {
      inComment = 'block';
      i++;
      continue;
    }
  }

  // Fast-track strings
  if (inString) {
    if (char === '\\') {
      i++;
      continue;
    }
    if (char === inString) {
      inString = null;
    }
    continue;
  } else {
    if (char === '"' || char === "'" || char === '`') {
      inString = char;
      continue;
    }
  }

  // Fast-track characters
  if (char === '{' || char === '(') {
    stack.push({ char, line: currentLine });
  } else if (char === '}' || char === ')') {
    if (stack.length === 0) {
      console.log(`Unmatched closing char '${char}' on line ${currentLine}`);
    } else {
      const top = stack.pop();
      const matchFound = (top.char === '{' && char === '}') || (top.char === '(' && char === ')');
      if (!matchFound) {
        console.log(`Mismatch at line ${currentLine}: closed '${char}', but expected match for '${top.char}' from line ${top.line}`);
        stack.push(top);
      }
    }
  }
}

console.log(`Brace analysis complete. Stack size: ${stack.length}`);
if (stack.length > 0) {
  console.log("Unclosed brackets/parentheses in range:", stack.slice(-15));
}
