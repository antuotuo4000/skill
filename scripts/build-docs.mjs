#!/usr/bin/env node
/**
 * Package static site files into docs/ for GitHub Pages (/docs) or any static host.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(ROOT, 'docs');

function copyFile(srcRel, destRel = srcRel) {
  const src = path.join(ROOT, srcRel);
  const dest = path.join(DOCS_DIR, destRel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function main() {
  fs.rmSync(DOCS_DIR, { recursive: true, force: true });
  fs.mkdirSync(DOCS_DIR, { recursive: true });

  const starsJson = JSON.stringify(
    JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'stars.json'), 'utf8'))
  );

  // Copy static assets
  copyFile('styles.css');
  copyFile('visuals.js');
  copyFile('app.js');
  copyFile('data/stars.json');

  // Build docs/index.html with embedded initial stars data for instant first paint
  // while keeping ./data/stars.json available for external consumers.
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const packagedHtml = indexHtml.replace(
    '<script src="./visuals.js"></script>',
    `<script>window.__INITIAL_STARS__ = ${starsJson};</script>\n  <script src="./visuals.js"></script>`
  );
  fs.writeFileSync(path.join(DOCS_DIR, 'index.html'), packagedHtml, 'utf8');

  // Ensure GitHub Pages skips Jekyll processing
  fs.writeFileSync(path.join(DOCS_DIR, '.nojekyll'), '', 'utf8');

  console.log(`Packaged static site into ${DOCS_DIR}`);
}

main();
