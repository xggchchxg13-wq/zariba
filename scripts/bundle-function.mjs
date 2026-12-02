// بيعمل ملف واحد للدالة (المحرك + السيرفر) عشان يتلصق في محرر Supabase من غير CLI.
// node scripts/bundle-function.mjs  =>  deploy/zariba-function.ts
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const engine = readFileSync('supabase/functions/_shared/engine.js', 'utf8');
const server = readFileSync('supabase/functions/zariba/index.ts', 'utf8')
  .replace(/^import \{[^}]+\} from '\.\.\/_shared\/engine\.js';\n/m, '');
mkdirSync('deploy', { recursive: true });
writeFileSync('deploy/zariba-function.ts',
  `// اتعمل أوتوماتيك من scripts/bundle-function.mjs. ما تعدّلش هنا.\n// @ts-nocheck\n${server.replace(/^(import .*\n)+/m, m => m + '\n' + engine + '\n')}`);
console.log('deploy/zariba-function.ts');
