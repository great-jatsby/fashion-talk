#!/usr/bin/env node
/**
 * 1-Command Open-Source Quickstart (`npm run quickstart`)
 * Prints instant ready-to-click routes (Explore, 1-Click Start, Shareable Calling Card Preview,
 * Studios & Low-MOQ Sample Rooms, 12-Tool Open MCP) and boots the local Vite dev server.
 */
import { spawn } from 'node:child_process';

const checkOnly = process.argv.includes('--check');

console.log('\n======================================================================');
console.log('  FASHION TALK — Zero-Token-Burn Open Garment DNA & Calling Card Hub');
console.log('======================================================================');
console.log('  1-Click Local Routes (once Vite boots on http://localhost:5173):');
console.log('  • Explore & AI Couture Stage : http://localhost:5173/');
console.log('  • 1-Click Start & Card Link  : http://localhost:5173/start');
console.log('  • Sample Calling Card Preview: http://localhost:5173/preview/@atelier_sora');
console.log('  • Studios & Sample Rooms     : http://localhost:5173/studios');
console.log('  • 12-Tool Open MCP Hub       : http://localhost:5173/protocol');
console.log('  • Standalone Store Fit Widget: http://localhost:5173/embed/look/ft-001-rain-night-trench');
console.log('======================================================================\n');

if (checkOnly) {
  console.log('[quickstart] Environment check OK (Node ' + process.version + ').\n');
  process.exit(0);
}

const child = spawn('npx', ['vite'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
