// يعيد بناء src/vendor/supabase.js: node scripts/vendor-supabase.mjs
import { execSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const VERSION = '2.49.4';
const dir = mkdtempSync(join(tmpdir(), 'sdk-'));
const out = resolve(import.meta.dirname, '../src/vendor/supabase.js');
execSync(`npm install --prefix "${dir}" @supabase/supabase-js@${VERSION} --ignore-scripts --no-audit --no-fund`, { stdio: 'inherit' });
writeFileSync(join(dir, 'entry.js'), "export { createClient } from '@supabase/supabase-js';\n");
execSync(`npx --yes esbuild@0.24 entry.js --bundle --format=esm --minify --platform=browser --target=es2020 --legal-comments=none --outfile="${out}"`, { cwd: dir, stdio: 'inherit' });
writeFileSync(out, `/* @supabase/supabase-js ${VERSION} (MIT, https://github.com/supabase/supabase-js). Rebuild: node scripts/vendor-supabase.mjs */\n` + readFileSync(out, 'utf8'));
