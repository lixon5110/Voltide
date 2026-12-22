// Finder places the actual app and Applications icons above this arrow.
import {fileURLToPath} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
mkdirSync('build',{recursive:true});
const art=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 434" width="660" height="434">
<rect width="660" height="434" fill="#f4f5f8"/>
<g text-anchor="middle" fill="#25262a">
  <text x="330" y="61" font-family="Nimbus Sans,Helvetica,Arial,sans-serif" font-size="35" letter-spacing="-1.4" font-weight="bold">Voltide</text>
  <text x="330" y="98" font-family="Noto Sans CJK SC,sans-serif" font-size="14" fill="#54565d">将 Voltide 拖入“应用程序”</text>
  <text x="330" y="121" font-family="Nimbus Sans,Helvetica,Arial,sans-serif" font-size="14" fill="#60616b">Drag Voltide to Applications</text>
  <text x="330" y="144" font-family="Noto Sans CJK JP,sans-serif" font-size="14" fill="#54565d">Voltide を「アプリケーション」にドラッグ</text>
</g>
<g fill="#fff" stroke="#e8e9ec">
  <rect x="114" y="186" width="144" height="144" rx="34"/>
  <rect x="402" y="186" width="144" height="144" rx="34"/>
</g>
<path d="M290 258H367M354 245L367 258L354 271" stroke="#858893" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
</svg>`;
writeFileSync('build/installer.svg',art);
for(const n of [1,2])execFileSync('inkscape',['build/installer.svg','--export-width='+660*n,'-o','Artwork/Installer'+(n===1?'':'@2x')+'.png']);
