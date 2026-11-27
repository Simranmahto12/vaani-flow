import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const modelfilePath = path.resolve(process.cwd(), 'ollama', 'Modelfile.vaaniflow');
const catalogPath = path.resolve(process.cwd(), 'server', 'data', 'groceryCatalog.json');

if (!fs.existsSync(modelfilePath) || !fs.existsSync(catalogPath)) {
  console.error('Missing Modelfile.vaaniflow or groceryCatalog.json');
  process.exit(1);
}

const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf-8'));
console.log(`Loaded ${catalog.length} Indian grocery products for Vaani Flow Ollama training.`);

try {
  execSync(`ollama create vaaniflow -f "${modelfilePath}"`, { stdio: 'inherit' });
  console.log('Successfully created custom Ollama model: vaaniflow');
} catch (err) {
  console.error('Could not run `ollama create`. Make sure `ollama serve` is running.');
  process.exit(1);
}
