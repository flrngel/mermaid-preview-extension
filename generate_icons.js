import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';

const svgContent = `
<svg width="128" height="128" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg">
  <rect width="128" height="128" rx="24" fill="#ff3670"/>
  <text x="64" y="96" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="88" fill="white">M</text>
</svg>
`;

async function generateIcons() {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  await page.setContent(svgContent);
  const svgElement = await page.$('svg');

  if (svgElement) {
      console.log('Generating icons...');
      
      // 128x128
      await page.setViewport({ width: 128, height: 128 });
      await svgElement.screenshot({ path: 'public/icon-128.png', omitBackground: true });
      console.log('Generated public/icon-128.png');

      // 34x34
      await page.evaluate(() => {
          const svg = document.querySelector('svg');
          svg.setAttribute('width', '34');
          svg.setAttribute('height', '34');
      });
      
      await page.setViewport({ width: 34, height: 34 });
      await svgElement.screenshot({ path: 'public/icon-34.png', omitBackground: true });
      console.log('Generated public/icon-34.png');
  } else {
      console.error('SVG element not found');
  }

  await browser.close();
}

generateIcons().catch(console.error);