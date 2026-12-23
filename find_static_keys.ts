import fs from "fs";
import path from "path";

function walk(dir: string): string[] {
  let files: string[] = [];
  fs.readdirSync(dir).forEach(f => {
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) files.push(...walk(full));
    else if (full.endsWith(".tsx")) files.push(full);
  });
  return files;
}

const files = walk("src");
let issues: { file: string; line: number; mapLine: string; keyLine: string }[] = [];

files.forEach(f => {
  const content = fs.readFileSync(f, "utf8");
  const lines = content.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.includes(".map(")) {
      // Find what index parameter is used in .map(...)
      // e.g. .map((x, idx) => or .map(x =>
      const mapMatch = l.match(/\.map\s*\(\s*\(?\s*([a-zA-Z0-9_$]+)(?:\s*,\s*([a-zA-Z0-9_$]+))?/);
      const indexVar = mapMatch ? mapMatch[2] : null;

      // search next 5 lines for key=
      for (let j = i; j < Math.min(lines.length, i + 6); j++) {
        if (lines[j].includes("key=")) {
          const keyLine = lines[j].trim();
          // Check if indexVar is in keyLine
          if (!indexVar || !keyLine.includes(indexVar)) {
            issues.push({
              file: f,
              line: j + 1,
              mapLine: l.trim(),
              keyLine: keyLine
            });
          }
          break;
        }
      }
    }
  }
});

console.log("Total map keys without index:", issues.length);
issues.forEach(iss => {
  console.log(`${iss.file}:${iss.line}\n  Map: ${iss.mapLine}\n  Key: ${iss.keyLine}\n`);
});
