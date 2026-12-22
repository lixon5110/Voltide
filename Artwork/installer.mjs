// The Finder window uses the same original coast, at 1× and 2× resolution.
// Finder supplies the two actual icons and their localized labels.
import {fileURLToPath} from 'node:url';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
mkdirSync('build',{recursive:true});
const scene=readFileSync('UI/day.svg','utf8').split('>').slice(1).join('>').replace('</svg>','');
const mark=readFileSync('UI/mark.svg','utf8').split('>').slice(1).join('>').replace('</svg>','');
const art=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 434" width="660" height="434">
<defs>
  <clipPath id="top"><path d="M0 0H660V169Q500 185 330 173T0 179Z"/></clipPath>
  <linearGradient id="paper" x2="0" y2="1">
    <stop offset="0" stop-color="#ddf7f3"/><stop offset="1" stop-color="#f7fbfc"/>
  </linearGradient>
  <linearGradient id="fade">
    <stop stop-color="#a5dacf"/><stop offset="1" stop-color="#008776"/>
  </linearGradient>
</defs>
<rect width="660" height="434" fill="url(#paper)"/>
<g clip-path="url(#top)"><g transform="translate(0 -7) scale(.66)">${scene}</g></g>
<path d="M0 179Q160 161 330 173T660 169" fill="none" stroke="#fff" stroke-width="2" opacity=".75"/>
<g transform="translate(42 65) scale(.47)" fill="none">${mark}</g>
<text x="101" y="100" font-family="Nimbus Sans,Helvetica,Arial,sans-serif" font-size="37" letter-spacing="-1.6" font-weight="bold" fill="#12383d">Voltide</text>
<path d="M274 260H386M373 248L386 260L373 272" stroke="url(#fade)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<g fill="#34575a" text-anchor="middle">
 <text x="330" y="377" font-family="Noto Sans CJK SC,sans-serif" font-size="16" font-weight="bold" letter-spacing=".35">将 Voltide 拖入“应用程序”</text>
 <text x="330" y="400" font-family="Nimbus Sans,Helvetica,Arial,sans-serif" font-size="14" fill="#4c6d71">Drag Voltide to Applications</text>
</g></svg>`;
writeFileSync('build/installer.svg',art);
for(const n of [1,2]) execFileSync('inkscape',['build/installer.svg','--export-width='+660*n,'-o','Artwork/Installer'+(n===1?'':'@2x')+'.png']);
