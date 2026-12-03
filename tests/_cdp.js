// Cross-OS Chrome/Chromium locator and common flags for CDP test scripts (Node 22+, no dependencies).
const fs = require('fs'), path = require('path');

const CANDIDATES = [
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
].filter(Boolean);

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  for (const p of CANDIDATES) if (fs.existsSync(p)) return p;
  return 'C:/Program Files/Google/Chrome/Application/chrome.exe';
}

function chromeArgs(port, userDataDir, size = '1280,800') {
  const args = ['--headless=new', '--disable-gpu', '--allow-file-access-from-files'];
  if (process.platform === 'linux') args.push('--no-sandbox');
  args.push(`--remote-debugging-port=${port}`, `--user-data-dir=${userDataDir}`);
  if (size) args.push(`--window-size=${size}`);
  args.push('about:blank');
  return args;
}

module.exports = { findChrome, chromeArgs };
