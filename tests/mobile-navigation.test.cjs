const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'js/mobile-navigation.js'),'utf8');
assert.doesNotMatch(source,/security-pass|mobile-store-header|rgl-hero-content/,'Do not add redemption cards or buttons to the home content');

// A deferred head script is interactive BEFORE the existing auth handlers run.
for(const state of ['loading','interactive']){
 const events=[];
 vm.runInNewContext(source,{document:{readyState:state,addEventListener:(...args)=>events.push(args)}});
 assert.equal(events.length,1);
 assert.equal(events[0][0],'DOMContentLoaded');
 assert.equal(typeof events[0][1],'function');
}

const openingSource=source.slice(source.indexOf('  async function open(){'),source.indexOf('  const helpHashes='));
const pasteSource=source.slice(source.indexOf("    paste.addEventListener('click',async()=>{"),source.indexOf('    new MutationObserver(()=>paste.disabled'));
async function testPaste({disabled=false,deny=false}={}){
 let handler,reads=0,focused=false;const events=[];
 const input={disabled,value:'',dispatchEvent:event=>events.push(event.type),focus:()=>focused=true},status={textContent:''};
 vm.runInNewContext(pasteSource,{paste:{addEventListener:(_,fn)=>handler=fn},input,status,document:{documentElement:{lang:'ja'}},text:{ja:{pasteHelp:'入力欄を長押しして貼り付けてください。'}},navigator:{clipboard:{readText:async()=>{reads++;if(deny)throw new Error('denied');return '  DEMO-CODE  ';}}},Event:class{constructor(type){this.type=type;}}});
 await handler();return {input,status,events,reads,focused};
}
function makeOpen({pending=false,active=false,deny=false,legacy=false}={}){
 let finish,calls=0;
 const session=pending?new Promise(resolve=>finish=resolve):Promise.resolve();
 const context={opening:false,opener:null,auth:{classList:{contains:()=>active}},document:{activeElement:{id:'origin'},querySelector:()=>null},window:{KiryuSessionReady:session},$:()=>({click:()=>calls++})};
 if(!legacy)context.window.openAuthModal=async()=>{calls++;if(!deny)active=true;};
 vm.createContext(context);vm.runInContext(openingSource,context);
 return {context,finish:()=>finish?.(),calls:()=>calls,open:()=>context.open()};
}

(async()=>{
 const pasted=await testPaste();assert.equal(pasted.input.value,'DEMO-CODE');assert.deepEqual(pasted.events,['input']);assert.equal(pasted.focused,true);
 const unavailable=await testPaste({deny:true});assert.match(unavailable.status.textContent,/長押し/);assert.equal(unavailable.input.value,'');
 const disabled=await testPaste({disabled:true});assert.equal(disabled.reads,0,'Never read the clipboard or modify a disabled input');
 const waiting=makeOpen({pending:true});
 const first=waiting.open();await waiting.open();
 assert.equal(waiting.calls(),0,'Do not open before the server session resolves');
 waiting.finish();await first;
 assert.equal(waiting.calls(),1,'A double tap must open only once');
 assert.equal(waiting.context.opener.id,'origin');
 await waiting.open();assert.equal(waiting.calls(),1,'Do not reset an active redemption');
 const denied=makeOpen({deny:true});await denied.open();
 assert.equal(denied.calls(),1,'Use the original handler for bans and purchase guards');
 assert.equal(denied.context.auth.classList.contains(),false,'Never force a denied dialog open');
 const legacy=makeOpen({legacy:true});await legacy.open();assert.equal(legacy.calls(),1,'Legacy pages use their existing redemption trigger');

 const entrySource=source.slice(source.indexOf('  const entry=new URL(location.href);'),source.indexOf('  translate();onHash();'));
 let result;
 vm.runInNewContext(entrySource,{URL,home:true,location:{href:'https://example.test/index.html?code=ABC&redeem=1#account'},history:{replaceState:(_,__,url)=>result=url}});
 assert.equal(result,'https://example.test/index.html?code=ABC#redeem','Keep other parameters while consuming the login-safe redemption intent');
 const middleware=fs.readFileSync(path.join(root,'middleware.js'),'utf8').replace('export const config','const config').replace('export default function middleware','function middleware');
 const context={URL,Response};vm.createContext(context);vm.runInContext(middleware,context);
 const response=context.middleware({url:'https://example.test/index.html?redeem=1',cookies:{has:()=>false}});
 assert.equal(new URL(response.headers.get('location')).searchParams.get('redirect'),'/index.html?redeem=1');
 assert.match(source,/href="index\.html\?redeem=1#redeem"/);
 const pageSource=source.match(/const isHelpPage=([^\n]+);/)[0];
 for(const pathname of ['/error/','/error.html','/support/','/support.html','/support-link.html'])assert.equal(vm.runInNewContext(pageSource+'isHelpPage()',{location:{pathname}}),true,pathname+' must highlight Support');
 for(const page of ['index.html','index-legacy.html','professional-xbox.html','support.html','error.html','terms-of-service.html','software-update.html']){
  const html=fs.readFileSync(path.join(root,page),'utf8');
  assert.match(html,/js\/mobile-navigation\.js[^>]* defer/);
  assert.match(html,/css\/mobile-navigation\.css/);
  assert.match(html,/viewport-fit=cover/);
 }
 console.log('PASS: no home additions, clipboard success/denied/disabled, deferred initialization, session guards, legacy trigger, login-safe deep links, and shared page coverage.');
})().catch(error=>{console.error(error);process.exitCode=1;});
