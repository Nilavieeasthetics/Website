import { spawn } from 'child_process';
import process from 'process';

console.log('✨ Starting Nilavi Studio Full-Stack (Backend API: 2004 + Client: 3000)...\n');

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

// Spawn Express backend
const serverProcess = spawn(npmCmd, ['--prefix', 'server', 'run', 'dev'], {
  shell: true,
  stdio: 'inherit',
  env: { ...process.env }
});

// Spawn Vite client
const clientProcess = spawn(npmCmd, ['--prefix', 'client', 'run', 'dev'], {
  shell: true,
  stdio: 'inherit',
  env: { ...process.env }
});

let isShuttingDown = false;
function shutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log('\n🛑 Stopping Nilavi Studio servers...');
  try { serverProcess.kill(); } catch {}
  try { clientProcess.kill(); } catch {}
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
