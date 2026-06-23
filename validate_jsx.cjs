const fs = require('fs');

const content = fs.readFileSync('src/components/RecipeBuilder.tsx', 'utf8');
const lines = content.split('\n');

const tags = [];
const selfClosingTags = new Set([
  'img', 'input', 'br', 'hr', 'link', 'meta', 'base', 'area', 'col', 'embed', 'keygen', 'param', 'source', 'track', 'wbr'
]);

let insideComment = false;
let insideTag = false;
let insideString = false;
let stringChar = '';

for (let i = 5558; i < 9467; i++) {
  const lineNo = i + 1;
  let line = lines[i];
  if (!line) continue;

  let index = 0;
  while (index < line.length) {
    const char = line[index];
    const nextChar = line[index + 1];

    if (insideComment) {
      if (char === '*' && nextChar === '/') {
        insideComment = false;
        index += 2;
        continue;
      }
      index++;
      continue;
    }

    if (char === '/' && nextChar === '*') {
      insideComment = true;
      index += 2;
      continue;
    }

    if (insideString) {
      if (char === stringChar && line[index - 1] !== '\\') {
        insideString = false;
      }
      index++;
      continue;
    }

    if (insideTag) {
      if (char === '"' || char === "'") {
        insideString = true;
        stringChar = char;
        index++;
        continue;
      }
      if (char === '>') {
        insideTag = false;
      }
    }

    if (char === '<') {
      if (nextChar === '!') {
        index += 2;
        continue;
      }
      
      const isClose = (nextChar === '/');
      const startPos = isClose ? index + 2 : index + 1;
      let endPos = startPos;
      while (endPos < line.length && /[a-zA-Z0-9.:-]/i.test(line[endPos])) {
        endPos++;
      }
      const tagName = line.slice(startPos, endPos).trim();
      
      if (tagName && /^[A-Za-z]/.test(tagName)) {
        insideTag = true;
        const closingIndex = line.indexOf('>', index);
        const isSelfClosing = closingIndex !== -1 && line[closingIndex - 1] === '/' || selfClosingTags.has(tagName.toLowerCase());

        if (isClose) {
          const lastTag = tags.pop();
          if (!lastTag || lastTag.name !== tagName) {
            console.log(`Mismatched close tag </${tagName}> at line ${lineNo} (expected to close <${lastTag ? lastTag.name : 'NONE'}> opened at line ${lastTag ? lastTag.line : 'NONE'})`);
            if (lastTag) tags.push(lastTag);
          }
        } else if (!isSelfClosing) {
          tags.push({ name: tagName, line: lineNo });
        }
      }
    }
    index++;
  }
}

console.log("\nUnclosed tags at the end:");
tags.forEach(t => console.log(`<${t.name}> opened at line ${t.line}`));
