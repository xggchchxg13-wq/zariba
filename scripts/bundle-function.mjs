// بيعمل ملف واحد للدالة (المحرك + السيرفر) عشان يتلصق في محرر Supabase من غير CLI.
// node scripts/bundle-function.mjs  =>  deploy/zariba-function.ts
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

// ملفات ويندوز آخر سطرها CRLF، فنوحّدها الأول
const read = p => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const engine = read('supabase/functions/_shared/engine.js');
const server = read('supabase/functions/zariba/index.ts')
  .replace(/^import \{[^}]+\} from '\.\.\/_shared\/engine\.js';\n/m, '');
const body = server.replace(/^(import .*\n)+/m, m => m + '\n' + engine + '\n');
if (/^import .* from '\.\.?\//m.test(body)) throw new Error('الملف لسه فيه import لملف تاني');
mkdirSync('deploy', { recursive: true });
writeFileSync('deploy/zariba-function.ts', `// اتعمل أوتوماتيك من scripts/bundle-function.mjs. ما تعدّلش هنا.\n// @ts-nocheck\n${body}`);
console.log('deploy/zariba-function.ts');
