const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'js/main.js'),'utf8'),context=vm.createContext({});
new vm.Script(fs.readFileSync(path.join(root,'js/error-messages.js'),'utf8')).runInContext(context);
const catalogue=context.KiryuErrorMessages;
function object(name){const start=source.indexOf('const '+name),begin=source.indexOf('{',start),end=source.indexOf('\n};',begin);return vm.runInNewContext('('+source.slice(begin,end+2)+')');}
const translations=object('TRANSLATIONS'),auth=object('CODE_AUTH_TEXT'),keys={'1011':'error_owned_msg','1012':'msg_invalid','1013':'error_used_msg','2011':'error_points_msg','3001':'error_locked_msg','3002':'error_expired_msg'};
for(const [lang,t]of Object.entries(translations)){
 for(const [code,key]of Object.entries(keys))assert.equal(catalogue.get(code,lang),t[key],`${code}/${lang} must match the index wording`);
 assert.equal(catalogue.get('5000',lang),auth[lang].network);
}
const helper=source.slice(source.indexOf('function errorSummary('),source.indexOf('function showLockedError('));
const purchase=source.slice(source.indexOf('function showPurchaseError('),source.indexOf('function showPurchasePreview('));
const renderIcons=source.slice(source.indexOf('function refreshContentIcons('),source.indexOf('// トークン付きで安全に fetch'));
const element=()=>({style:{},textContent:'',innerHTML:''});const els=Object.fromEntries(['errorCodeText','errorTime','errorMessage','errorSubMessage','errorInfoBox','btnErrorClose','phasePreview','phaseSuccess','phaseError'].map(k=>[k,element()]));
const display=vm.createContext({window:{KiryuErrorMessages:catalogue},TRANSLATIONS:translations,CURRENT_LANG:'ja',els,getFormattedCurrentTime:()=>'',escapeHTML:String});new vm.Script(renderIcons+helper+purchase).runInContext(display);
for(const lang of Object.keys(translations)){display.CURRENT_LANG=lang;vm.runInContext('showPurchaseError(0,100)',display);assert.equal(els.errorMessage.textContent,catalogue.get('2011',lang));}
assert.equal(catalogue.get('2011','ja'),'ポイントが不足しています。');assert.equal(catalogue.get('9999','ja'),'');assert.equal(catalogue.fallback('ja'),'詳細を確認する');assert.equal(catalogue.get('2011','unknown'),catalogue.get('2011','ja'));
console.log('PASS shared messages match all 7 index codes in all 6 languages');
console.log('PASS actual index purchase dialog uses the shared 2011 summary in all 6 languages');
console.log('PASS unknown codes do not substitute database details into the list');
