// Cache the two soft card shadows as small stretchable edge images. This
// avoids blurring every card again when a reading changes or the view scrolls.
import {fileURLToPath} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
mkdirSync('build',{recursive:true});
for(const night of [false,true]){
  const name=night?'edge-dark':'edge';
  const layers=night?[[.65,1,.28],[6,10,.19]]:[[.65,.5,.043],[4,8,.057],[6,14,.032]];
  const shape='x="34" y="34" width="68" height="68" rx="19"';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="136" height="136" viewBox="0 0 136 136">
    <defs>
      <mask id="ring" maskUnits="userSpaceOnUse" x="0" y="0" width="136" height="136">
        <rect width="136" height="136" fill="#fff"/><rect ${shape} fill="#000"/>
      </mask>
      ${layers.map(([,blur],i)=>`<filter id="f${i}" x="-60%" y="-60%" width="220%" height="230%"><feGaussianBlur stdDeviation="${blur}"/></filter>`).join('')}
    </defs>
    <g mask="url(#ring)" fill="${night?'#000':'#171928'}">
      ${layers.map(([y,,alpha],i)=>`<rect ${shape} transform="translate(0 ${y})" filter="url(#f${i})" opacity="${alpha}"/>`).join('')}
    </g>
  </svg>`;
  writeFileSync('build/'+name+'.svg',svg);
  execFileSync('inkscape',['build/'+name+'.svg','--export-png-use-dithering=false','--export-width=272','-o','UI/'+name+'.png']);
}
