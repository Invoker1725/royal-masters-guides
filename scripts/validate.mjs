import { loadGuides } from '../lib/guides.mjs';

const { guides, errors, warnings } = loadGuides();
for (const w of warnings) console.warn(`aviso: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
console.log(`${guides.length} archivos de guía, ${errors.length} errores, ${warnings.length} avisos`);
if (errors.length) process.exit(1);
