// Assemble an offline preview in a single document. The sandboxed UI has no
// WebKit application bridge, file access or network privileges.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const read=p=>readFileSync(p,'utf8');
const svg=n=>'data:image/svg+xml;base64,'+readFileSync('UI/'+n+'.svg').toString('base64');
const mark=svg('mark');
const css=read('UI/style.css').replace(/"(edge(?:-dark)?\.png)"/g,
  (_,name)=>'"data:image/png;base64,'+readFileSync('UI/'+name).toString('base64')+'"');
const script=s=>'<script>'+s.replaceAll('</script>', '<\\/script>')+'</script>';
let child=read('UI/index.html').replace("script-src 'self'","script-src 'unsafe-inline'")
  .replace(/<link href="style\.css"[^>]*>/,()=>'<style>'+css+'</style>')
  .replace(/<script defer src="[^"]+"><\/script>/g,'')
  .replace('mark.svg',mark);
const bridge=`window.voltidePanel=VT_PANEL;
window.previewBridge={postMessage(action){parent.postMessage({action},'*');}};
window.addEventListener("message",e=>{
  if(e.source===parent && e.data?.state) VoltideUI.receive(e.data.state,e.data.ack);
  else if(e.source===parent && e.data?.live) VoltideUI.live(e.data.live,e.data.point);
});
if(!window.voltidePanel) {
  const lights=document.createElement('i');
  lights.style.cssText='position:fixed;left:17px;top:15px;width:12px;height:12px;border-radius:50%;pointer-events:none;background:#ff6058;box-shadow:20px 0 #ffbd44,40px 0 #27c840';
  document.body.append(lights);
}`;
const scripts=['icons','strings','components','flow','charts','trace','monitor','dashboard','views','app'].map(n=>script(read('UI/'+n+'.js')
  .replaceAll('window.webkit?.messageHandlers?.voltide','window.previewBridge')
  .replaceAll('mark.svg',mark))).join('\n');
child=child.replace('</body>',()=>script(bridge)+scripts+'</body>');
const page=read('tests/preview.html')
  .replaceAll('APP_MARK',mark)
  .replace('</head>',()=>'<script type="text/plain" id="icon-license">'+read('UI/Lucide-LICENSE.txt')+'</script></head>')
  .replace('DOCUMENT_BASE64',Buffer.from(child,'utf8').toString('base64'))
  .replace('<!-- engine -->',()=>script(read('Core/engine.js'))+script(read('UI/strings.js'))+script(read('UI/trace.js'))+script(read('tests/fixture.js')));
mkdirSync('dist',{recursive:true});
writeFileSync('dist/Voltide-preview.html',page);
console.log('Built dist/Voltide-preview.html');
