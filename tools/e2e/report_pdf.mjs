import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs';

const htmlPath = fileURLToPath(new URL('../../docs/实验四_完整分析报告_示例.html', import.meta.url));
const pdfPath = fileURLToPath(new URL('../../docs/实验四_完整分析报告_示例.pdf', import.meta.url));
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
const executablePath = chromeCandidates.find((p) => p && fs.existsSync(p));
if (!executablePath) {
  console.error('未找到 Chrome/Edge，请设置 CHROME_PATH');
  process.exit(2);
}
const browser = await chromium.launch({ executablePath, headless: true, args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
await page.waitForTimeout(1200);
await page.pdf({ path: pdfPath, preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log('PDF:', pdfPath, fs.statSync(pdfPath).size);
