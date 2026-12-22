// Original vector artwork, shared across both appearances. No network or animation loop.
import { writeFileSync } from 'node:fs';
function landscape(night) {
  let seed = 8827;
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const fix = n => +n.toFixed(1);
  const t = (day, dark) => night ? dark : day;
  const circle = (x,y,a,c,op=1) => '<circle cx="'+fix(x)+'" cy="'+fix(y)+'" r="'+fix(a)+'" fill="'+c+'" opacity="'+op+'"/>';
  const p = (d,c,op=1) => '<path d="'+d+'" fill="'+c+'" opacity="'+op+'"/>';
  const l = (d,c,w=1,op=1) => '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" opacity="'+op+'"/>';
  const grad = (id, shades, props='x2="0" y2="1"', tag='linearGradient') =>
    '<'+tag+' id="'+id+'" '+props+'>'+shades.map(([offset,color,opacity=1])=>'<stop offset="'+offset+'" stop-color="'+color+'" stop-opacity="'+opacity+'"/>').join('')+'</'+tag+'>';
  const radial = (id,stops) => grad(id,stops,'', 'radialGradient');
  const line = points => 'M'+points.map(row=>row.map(fix).join(' ')).join(' ');
  const sky = t('#93dbef','#142947'), sea = t('#6bdbda','#19506a'), far=t('#7ecbcf','#376282');
  let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 290" preserveAspectRatio="none"><defs>';
  s += grad('sky',[[0,sky],[.67,t('#cff4ed','#2c5475')],[1,t('#fff5d6','#77949d')]])
    +grad('ocean',[[0,t('#99e0df','#367897')],[.35,sea],[1,t('#27b5bc','#07283d')]])
    +grad('veil',[[0,t('#e0f8f4','#163338')],[.29,t('#def7f3','#15323b'),1],[.39,t('#daf7f3','#173140'),.8],[.52,t('#d9f6f2','#183045'),.15],[.65,sky,0]],'x2="1" y2="0"')
    +radial('halo',[[0,t('#fffad4','#b8f6ff'),.97],[.32,t('#fff6da','#bfeeff'),t(.85,.36)],[1,t('#fff6d8','#cdf7ff'),0]])
    +grad('cliff',[[0,t('#3aab9a','#20536b')],[1,t('#076c76','#0b2339')]])
    +grad('pine',[[0,t('#096e68','#0a233c')],[.8,t('#0e847d','#091d36')],[1,t('#187779','#09273b')]])
    +grad('land',[[0,t('#59b69a','#255572')],[1,t('#197c77','#0c2c41')]])
    +grad('light',[[0,t('#fffae4','#d4eae5')],[.55,t('#fffdf1','#afd0d2')],[.58,t('#c1e0d8','#517b8c')],[1,t('#77b4b3','#28516c')]],'x2="1" y2="0"')
    +radial('shine',[[0,'#ffefa3',.95],[1,'#ffba59',0]])
    +grad('glitter',[[0,t('#fffce4','#d2f4fe'),.68],[1,t('#fffdeb','#8fe8fa'),0]]);
  s+='</defs><path fill="url(#sky)" d="M0 0h1000v185H0Z"/>';
  s+=circle(642,93,t(163,103),'url(#halo)');
  if(night){
    for(let i=0;i<117;i++) s+=circle(360+r()*640,r()*146,r()*.82+.24,'#e6fcff',fix(.25+r()*.73));
    s+=circle(642,82,30,'#edfffa')+circle(629,85,5,'#d9eff2',.52)+circle(654,67,7,'#cce9ee',.44)+circle(648,93,3,'#d5edef',.49);
    for(let [x,y] of [[552,38],[933,30],[492,81],[715,61]]) s+=p('M'+x+' '+y+'l1.2 4L'+(x+4)+' '+(y+5)+'l-3 1-1.1 4-1-4-3-1 3-1Z','#f4fff9',.95);
  } else {
    s+=circle(642,89,36,'#fffef2',.97)+circle(642,89,41,'none');
  }
  const cloud=t('#fffef2','#accfe1');
  for(const [x,y,a] of [[336,50,1.6],[471,78,.64],[687,97,.74],[814,42,.72],[915,64,.9],[499,114,.95]]) {
    s+='<g transform="translate('+x+' '+y+') scale('+a+')">'+p('M-57 0C-38-4-39-6-26-7Q-13-17 1-10C7-9 8-7 11-5Q23-7 35-3L68-1Q33 1-57 0Z',cloud,t(.66,.12))
      +l('M-39 5h49m8 0h11',cloud,1.6,t(.64,.15))+'</g>';
  }
  // Tapered brush-like ridges in the atmospheric haze.
  function ridge(points, fill, jitter=2, close=181) {
    const pts=[];
    for(let i=1;i<points.length;i++) {
      const [x,y]=points[i-1], [u,v]=points[i];
      for(let j=x;j<u;j+=4) pts.push([j, y+(j-x)/(u-x)*(v-y)+(r()-.5)*jitter]);
    }
    pts.push(points.at(-1));
    s+=p(line(pts)+'V'+close+'H'+pts[0][0]+'Z',fill);
  }
  ridge([[210,104],[308,74],[359,94],[388,92],[436,106],[458,102],[474,105],[503,121],[519,124],[557,138],[585,137],[606,147],[622,152],[643,153],[671,136],[698,129],[716,132],[754,111],[773,117],[801,94],[855,107],[932,77],[1000,92]],t('#a5dede','#42678a'),2.8);
  ridge([[264,119],[335,103],[369,112],[395,109],[406,111],[461,135],[494,129],[516,140],[545,149],[558,148],[596,158],[619,165],[670,159],[713,141],[736,142],[795,121],[898,112],[970,110],[1000,115]],far,2.5);
  ridge([[638,175],[678,164],[701,159],[721,150],[730,151],[755,142],[793,140],[820,131],[930,102],[992,90],[1000,90]],t('#58b5bc','#275576'),2.8);
  ridge([[268,112],[355,110],[371,118],[405,118],[421,129],[452,132],[492,157],[518,160],[535,166],[565,170],[579,175]],t('#54babc','#224561'),3);
  ridge([[287,118],[349,112],[390,124],[419,143],[453,151],[474,164],[489,168],[513,173],[523,178]],t('#259ea0','#153951'),4);
  s+=p('M0 175h1000v115H0Z','url(#ocean)')+l('M443 175h351',t('#eefff4','#ade8ec'),1,.9);
  s+=p('M620 175L565 290H739L664 175Z','url(#glitter)',.47);
  for(let i=0;i<150;i++) {
    const y=r()**1.85*115, x=r()*685+315, len=3+r()*65;
    s+=l('M'+fix(x)+' '+fix(175+y)+'h'+fix(len),i%4===0?t('#118e9c','#051e3e'):t('#ebfff5','#68d8e6'),fix(.6+r()*1.1),fix(.13+r()*.32));
  }
  for(let i=0;i<97;i++){
    let y=113*r()**1.45, x=643+(r()-.5)*(52+y*1.58), dx=r()*(y*.16+12);
    s+=p(line([[x,175+y],[x+dx,175+y+r()*.9],[x-dx*.6,175+y+1.4+r()*.88]])+'Z',t('#fffde1','#ccf8ff'),fix(.28+r()*.72));
  }
  // Spruces along the distant and near shore.
  const spruce = (x,y,h,c) => {
    const a=h*.18;
    let pts = [[x,y-h]];
    for(const dir of [1,-1]){
      if(dir===-1) pts.push([x,y+2]);
      const side=[];
      for (let i=2;i<=7;i++){
        let width=dir*a*i/7, yy=y-h+h*i/7;
        side.push([x+width,yy],[x+width*.36,yy-h*.045]);
      }
      pts.push(...(dir===1?side:side.reverse()));
    }
    return p(line(pts)+'Z',c);
  };
  function woods(points,fill,size,density) {
    for(let i=1;i<points.length;i++) {
      const [x,y]=points[i-1], [u,v]=points[i];
      for(let j=x;j<u;j+=density+r()*density) s+=spruce(j,y+(j-x)*(v-y)/(u-x),size*(r()*.85+.35),fill);
    }
  }
  const rear=[[705,179],[757,161],[789,151],[813,147],[858,152],[891,128],[921,115],[954,117],[1000,88]];
  woods(rear,t('#398e83','#1e4658'),19,3.7);
  ridge(rear,'url(#land)',3,187);
  // Exposed rock shelves and warm grass around the light.
  const shore=[[665,201],[693,195],[701,187],[723,181],[737,169],[777,159],[794,146],[821,141],[852,140],[867,149],[891,145],[946,161],[1000,155]];
  ridge(shore,'url(#cliff)',3,204);
  s+=p('M690 195L716 174L728 173L752 161L780 160L798 147L825 140L825 151L807 160L773 166L745 183Z',t('#77bfa3','#386480'))
    +p('M705 195L746 176L762 176L789 157L807 157L829 145L870 146L837 154L807 169L770 179L722 201Z',t('#1d8a7c','#1d495f'))
    +p('M695 195L712 184L727 183L720 192L772 184L750 202L678 204Z',t('#137882','#163a53'))
    +p('M735 171L788 149L815 140L852 136L894 148L854 148L823 145L783 161L756 163Z',t('#a9d587','#4a8380'));
  s+=l('M669 205h45m10 0h100m-122 6h85m-26 5h38',t('#e0fff4','#86dada'),1.7,.86);
  // Lighthouse and keeper's cottage.
  const shade=t('#134c58','#081e37'), red=t('#f77943','#c85e46'), redDark=t('#cf5535','#753a43');
  s+='<g transform="translate(833 138)">';
  s+=p('M-15 0L-10-69H10L15 0Z','url(#light)')+p('M-11-56H11L12-43H-12Z',red)
    +p('M1-56H11L12-43H1Z',redDark)+p('M-13-30H13L14-17H-14Z',red)+p('M2-30H13L14-17H2Z',redDark)
    +p('M-16-73H16L12-67H-12Z',shade)+p('M-8-85H8V-73H-8Z',shade)
    +p('M-6-84H6V-74H-6Z',t('#fff9b9','#ffd062'))+l('M0-98v9m-2 14v-9',shade,1.3)
    +circle(0,-98,1.5,shade)+p('M-12-85L0-94L12-85Z',red)+p('M0-94L12-85H4Z',redDark)
    +p('M-12-85H12V-83H-12ZM-4 0V-8Q0-13 4-8V0ZM-4-39H-1V-34H-4Z',shade)
    +l('M-16-74v-5h32v5M-11-74v-5M11-74v-5M-17-73h34M-16 0h32',shade,1.3);
  if(night) s+=circle(0,-79,32,'url(#shine)')+p('M-3-79L-135-84L-135-58Z','#ffe4a2',.14);
  s+='</g>';
  function home(x,y,k){
    s+='<g transform="translate('+x+' '+y+') scale('+k+')">'+p('M0 0v-15l10-10 10 10V0Z',t('#fff4d6','#bdd1cd'))
      +p('M20 0v-15H49V0Z',t('#b5dcd1','#406575'))+p('M-3-14L9-27H38L52-14H18L9-23L1-14Z',red)
      +p('M16-19L23-14H51L48-17ZM10-27L20-14H17L9-23Z',redDark)
      +p('M7 0v-10h6V0M25-10h5v6h-5M39-10h5v6h-5',t('#26606a','#ffda75'))
      +p('M28-25v-6h4v6Z',shade)+'</g>';
  }
  home(785,152,.8); home(848,145,.66);
  for(let i=0;i<10;i++) s+=spruce(743+r()*38,161+r()*5,12+r()*19,t('#228374','#183b4d'));
  s+=spruce(880,148,31,shade)+spruce(892,146,24,shade)+spruce(899,146,41,shade);
  for(let i=0;i<27;i++) s+=circle(790+r()*103,148+r()*10,r()*5,t('#388e6c','#21575b'),.88);
  const low=[[732,211],[762,193],[802,187],[834,170],[871,165],[909,142],[948,145],[974,127],[1000,129]];
  woods(low.slice(3),t('#126768','#102e46'),31,5.2);
  ridge(low,'url(#pine)',4,213);
  s+=p('M751 207L776 190L817 185L851 164L883 165L845 173L823 190L798 197L780 211Z',t('#38a086','#194761'))
    +p('M793 219L810 205L832 197L854 195L881 171L944 155L1000 135V230Z',t('#075d65','#0b2439'));
  s+=l('M719 213h78m-34 9h96m-48 14h117m-134-6h21',t('#e2fff6','#7693b1'),2,.86);
  for(let i=0;i<12;i++){
    const x=705+r()*184, y=213+r()*34, a=2+r()*14;
    s+=p(line([[x-a,y],[x-a*.38,y-a*.45],[x+a*.52,y-a*.4],[x+a,y]])+'Z',t('#187778','#0c2b42'))+l('M'+fix(x-a)+' '+fix(y+2)+'h'+fix(a*2.6),t('#b2f3e0','#498299'),1.4);
  }
  // Foreground headland, shaded facets and silhouettes.
  const front=[[794,290],[824,274],[865,249],[887,224],[922,215],[955,188],[982,180],[1000,157]];
  woods(front.slice(2),t('#095d59','#081f36'),60,8);
  ridge(front,t('#075a5c','#061e33'),5,294);
  s+=p('M870 290L915 242L959 230L1000 207V290Z',t('#044753','#061726'));
  woods([[899,264],[956,237],[1000,206]],t('#064754','#061827'),94,11);
  s+=spruce(977,238,149,t('#064754','#061827'))+spruce(949,236,104,t('#064754','#061827'));
  // Boat. Its reflection and wake are anchored to the hull.
  s+='<g transform="translate(567 227) scale(.92)">';
  s+=p('M-7 4L-21 32L-5 21ZM0 5L23 37L13 15Z','#f4fffe',.31)
    +l('M-55 1h73M-79 4h39M-20 5h22M-8 11h24','#eefef9',1.6,.92)
    +l('M-4 0v-59',shade,1.4)
    +p('M-7-55L-30-9L-7-6Z',t('#fffdf0','#daeef6'))
    +p('M-2-52Q19-30 23-7Q8-10-2-7Z',t('#fffdf0','#abcbd9'))
    +p('M-2-52L12-9L23-7Q17-32-2-52Z',t('#ffe4b5','#6799b5'))
    +p('M-3-59L10-55L-3-53Z',red)+p('M-31-3H29L16 3H-19Z',shade)
    +p('M-30-3H29L24-1H-25Z',t('#f38453','#f09852'))+'</g>';
  for(const [x,y,k] of [[461,54,.88],[485,41,.72],[507,56,.53],[707,79,.7],[722,69,.5],[382,96,.42]]) {
    s+='<g transform="translate('+x+' '+y+') scale('+k+')">'+l('M-10-3Q-3-3 0 2Q3-4 10-5',t('#227f83','#90bbcc'),2,.88)+'</g>';
  }
  s+=p('M0 0H1000V290H0Z','url(#veil)')+'</svg>';
  return s;
}
for (const mode of ['day','night']) writeFileSync(new URL('../UI/'+mode+'.svg',import.meta.url),landscape(mode==='night'));
