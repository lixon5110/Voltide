// Finder draws the two real, draggable objects over the artwork. The
// illustration is for the guides only, never part of a disk image.
import {fileURLToPath} from 'node:url';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
mkdirSync('build',{recursive:true});
const copy={
  'zh-Hans':['Noto Sans CJK SC','将 Voltide 拖到右侧的「应用程序」文件夹','拷贝完成后，从「应用程序」打开 Voltide。','应用程序'],
  en:['Nimbus Sans','Drag Voltide to the Applications folder','When the copy finishes, open Voltide from Applications.','Applications'],
  ja:['Noto Sans CJK JP','Voltide を「アプリケーション」にドラッグ','コピーが終わったら「アプリケーション」から Voltide を開きます。','アプリケーション']
};
const icon=readFileSync('UI/mark.svg','utf8').replace('<svg ', '<svg x="145" y="215" width="82" height="82" ');
const folder=`<g transform="translate(426 218)">
  <path fill="#45a4e4" d="M0 8Q0 1 7 1H33L42 8H89Q96 8 96 15V68Q96 76 88 76H8Q0 76 0 68Z"/>
  <rect x="4" y="13" width="88" height="51" rx="4" fill="#f5f9fc"/>
  <rect y="17" width="96" height="59" rx="7" fill="url(#folder)" stroke="#3998dd" stroke-width=".6"/>
  <path d="M45 31L63 62M52 31L34 62M31 54H65" stroke="#1e86c2" stroke-width="4" stroke-linecap="round" opacity=".84"/>
  <path fill="white" stroke="#393c41" stroke-width="1.3" d="M-1 80Q-1 61 11 61V55L24 65L11 75V69Q3 68 -1 80Z"/>
</g>`;
for(const [language,[font,direction,launch,destination]] of Object.entries(copy)){
  const name='Installer'+(language==='zh-Hans'?'':'-'+language);
  const source=`build/${name}.svg`;
  const design=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 434" width="660" height="434">
  <defs>
    <linearGradient id="paper" x1="0" y1="0" x2=".32" y2="1">
      <stop stop-color="#fdfdff"/><stop offset=".48" stop-color="#f5f8fc"/><stop offset="1" stop-color="#e9eef6"/>
    </linearGradient>
    <linearGradient id="folder" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#9bdafb"/><stop offset="1" stop-color="#56b8f5"/>
    </linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2=".18" y2="1">
      <stop stop-color="white" stop-opacity=".96"/><stop offset="1" stop-color="white" stop-opacity=".66"/>
    </linearGradient>
    <radialGradient id="shade" cx=".5" cy=".5" r=".53">
      <stop stop-color="#506177" stop-opacity=".19"/><stop offset="1" stop-color="#8190a8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="660" height="434" fill="url(#paper)"/>
  <g text-anchor="middle" fill="#1c2027">
    <text x="330" y="83" font-family="Nimbus Sans,Helvetica,Arial,sans-serif" font-size="35" letter-spacing="-1.45" font-weight="bold">Voltide</text>
    <text x="330" y="127" font-family="${font},sans-serif" font-size="${language==='en'?21:19}" font-weight="500">${direction}</text>
    <text x="330" y="393" font-family="${font},sans-serif" font-size="${language==='en'?15:13}" fill="#555f6b">${launch}</text>
  </g>
  ${[186,474].map(x=>`<ellipse cx="${x}" cy="293" rx="113" ry="76" fill="url(#shade)"/>
    <rect x="${x-82}" y="181" width="164" height="161" rx="38" stroke="#fff" stroke-width="1.4" fill="url(#glass)"/>`).join('\n  ')}
  <path d="M295 257H365M350 242L365 257L350 272" stroke="#1670db" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
</svg>`;
  const render=(file,target,scale)=>execFileSync('inkscape',[file,'--export-png-use-dithering=false','--export-png-color-mode=RGB_8','--export-width='+660*scale,'-o',target]);
  writeFileSync(source,design);
  for(const scale of [1,2])render(source,`Artwork/${name}${scale===2?'@2x':''}.png`,scale);
  const example=design.replace('</svg>',`${icon}${folder}
    <g text-anchor="middle" fill="#15181d" font-family="${font},sans-serif" font-size="13">
      <text x="186" y="321">Voltide</text><text x="474" y="321">${destination}</text>
    </g></svg>`);
  const guide=`build/${name}-guide.svg`;
  writeFileSync(guide,example);
  render(guide,`docs/images/${name.toLowerCase()}.png`,2);
}
