/* Rival Code languages: runs Python, C, C++, Lua, Ruby, SQL, TypeScript, CoffeeScript, Scheme, Prolog, BASIC and JavaScript
   inside a locked sandbox frame. Every engine is open source and served from this site's /lib/lang (see LICENSES.txt there). */
(function(){
  const LIB=location.origin+'/lib/';
  const L=[
    {id:'python',name:'Python',ic:'🐍',ext:['py'],big:true,hello:`# Python! Press Run.
name = input("What's your name? ")
print("Hi " + name + "! Let's count:")
for i in range(1, 6):
    print(i, "x 7 =", i * 7)

import random
print("Your lucky number is", random.randint(1, 100))
`},
    {id:'javascript',name:'JavaScript',ic:'⚡',ext:['js','mjs'],hello:`// JavaScript (in a console)
const name = prompt("What's your name?") || 'friend';
console.log('Hi ' + name + '!');
for (let i = 1; i <= 5; i++) console.log(i + ' squared is ' + i * i);
`},
    {id:'c',name:'C',ic:'🇨',ext:['c'],hello:`#include <stdio.h>

int main() {
    int age;
    printf("How old are you? ");
    scanf("%d", &age);
    printf("In 10 years you will be %d!\\n", age + 10);
    for (int i = 1; i <= 3; i++) {
        printf("Loop %d\\n", i);
    }
    return 0;
}
`},
    {id:'cpp',name:'C++',ic:'➕',ext:['cpp','cc','cxx','hpp'],hello:`#include <iostream>
using namespace std;

int main() {
    char name[50];
    cout << "What's your name? ";
    cin >> name;
    cout << "Hi " << name << "!" << endl;
    int total = 0;
    for (int i = 1; i <= 10; i++) total += i;
    cout << "1 + 2 + ... + 10 = " << total << endl;
    return 0;
}
`},
    {id:'lua',name:'Lua',ic:'🌙',ext:['lua'],hello:`-- Lua (the language Roblox is based on!)
local function greet(name)
  return "Hello, " .. name .. "!"
end
print(greet("Rival"))
local fruits = {"apple", "banana", "cherry"}
for i, f in ipairs(fruits) do
  print(i, f)
end
`},
    {id:'ruby',name:'Ruby',ic:'💎',ext:['rb'],hello:`# Ruby
class Dog
  def initialize(name)
    @name = name
  end
  def bark
    "#{@name} says woof!"
  end
end

puts Dog.new("Rex").bark
[1, 2, 3].each { |n| puts n * 100 }
puts "ruby".upcase.reverse
`},
    {id:'sql',name:'SQL',ic:'🗃️',ext:['sql'],hello:`-- SQL: make a table, fill it, ask it questions
CREATE TABLE players (name TEXT, team TEXT, goals INTEGER);
INSERT INTO players VALUES ('Sam', 'Sharks', 12), ('Ava', 'Hawks', 19), ('Leo', 'Sharks', 7), ('Mia', 'Hawks', 15);

SELECT name, goals FROM players ORDER BY goals DESC;
SELECT team, SUM(goals) AS total FROM players GROUP BY team;
`},
    {id:'typescript',name:'TypeScript',ic:'🔷',ext:['ts'],big:true,hello:`// TypeScript = JavaScript with types
interface Player { name: string; score: number }
const players: Player[] = [
  { name: 'Sam', score: 40 },
  { name: 'Ava', score: 75 },
];
function best(list: Player[]): Player {
  return list.reduce((a, b) => (b.score > a.score ? b : a));
}
console.log('Top player: ' + best(players).name);
`},
    {id:'coffeescript',name:'CoffeeScript',ic:'☕',ext:['coffee'],hello:`# CoffeeScript
square = (x) -> x * x
console.log "#{n} squared is #{square n}" for n in [1..5]
`},
    {id:'scheme',name:'Scheme (Lisp)',ic:'🧮',ext:['scm','ss','lisp'],hello:`; Scheme, a kind of Lisp
(define (factorial n)
  (if (= n 0) 1 (* n (factorial (- n 1)))))
(display "10! = ")
(display (factorial 10))
(newline)
(map (lambda (x) (* x x)) '(1 2 3 4 5))
`},
    {id:'prolog',name:'Prolog',ic:'🦉',ext:['pl','pro'],hello:`% Prolog: write facts and rules, then ask questions with ?-
parent(tom, bob).
parent(bob, ann).
parent(bob, pat).
grandparent(X, Z) :- parent(X, Y), parent(Y, Z).

?- grandparent(tom, Who).
?- parent(bob, Kid).
`},
    {id:'basic',name:'BASIC',ic:'📟',ext:['bas'],hello:`10 PRINT "HELLO FROM BASIC!"
20 INPUT "WHAT IS YOUR NAME"; N$
30 FOR I = 1 TO 5
40 PRINT "HI "; N$; " #"; I
50 NEXT I
60 PRINT "GOODBYE!"
`}];
  const byId=id=>L.find(x=>x.id===id), byExt=e=>L.find(x=>x.ext.includes(String(e||'').toLowerCase()));
  const CSP=`default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' ${LIB}; connect-src ${LIB} https://pypi.org https://files.pythonhosted.org; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; worker-src blob:`;
  const J=s=>JSON.stringify(s).replace(/</g,'\\u003c');
  /* page(): the complete HTML for the sandbox frame. files: other text files in the same project (for Python imports). msg: extra fields added to every message sent to the parent page. */
  function page(id,code,opt){ opt=opt||{}; const lg=byId(id); if(!lg) return '<p>Unknown language</p>';
    const head=mkHead(lg,opt);
    return pageBody(id,lg,code,opt,head); }
  function mkHead(lg,opt){ return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:#0b0f1a;color:#e2e8f0;font:14px/1.5 ui-monospace,Consolas,monospace}#out{white-space:pre-wrap;word-break:break-word;padding:12px 14px}#st{position:sticky;top:0;background:#111827;color:#94a3b8;padding:5px 14px;font:700 12px system-ui;border-bottom:1px solid #1f2937}.e{color:#fca5a5}.w{color:#fde68a}.ok{color:#86efac}.in{color:#93c5fd}table{border-collapse:collapse;margin:6px 0 12px;font-size:13px}td,th{border:1px solid #334155;padding:4px 10px;text-align:left}th{background:#1e293b}</style>
<script>(function(){ var M=${J(opt.msg||{})}; var send=function(t,m){ try{ var o={rrcode:1,rrpc:1,t:t,m:String(m).slice(0,600)}; for(var k in M) o[k]=M[k]; parent.postMessage(o,'*'); }catch(e){} };
 window.__send=send; var OUT=null, buf=[]; window.out=function(s,c){ s=String(s); if(!OUT){ buf.push([s,c]); return; } var sp=document.createElement('span'); if(c) sp.className=c; sp.textContent=s; OUT.appendChild(sp); window.scrollTo(0,document.body.scrollHeight); if(c==='e') send('error',s.trim().split('\\n').slice(-3).join(' ')); };
 window.setSt=function(s){ var e=document.getElementById('st'); if(e) e.textContent=s; };
 window.__ready=function(){ OUT=document.getElementById('out'); buf.forEach(function(b){ out(b[0],b[1]); }); buf=[]; };
 window.NL=true; ['log','info','warn','error'].forEach(function(k){ var o=console[k]; console[k]=function(){ if(window.QUIET){ if(o) o.apply(console,arguments); return; } var s=Array.prototype.map.call(arguments,function(x){ try{ return typeof x==='object'&&x!==null?JSON.stringify(x):String(x); }catch(e){ return String(x); } }).join(' '); out(s+(window.NL?'\\n':''),k==='error'?'e':k==='warn'?'w':''); if(o) o.apply(console,arguments); }; });
 addEventListener('error',function(e){ out((e.message||'Error')+'\\n','e'); });
 addEventListener('unhandledrejection',function(e){ out(String(e.reason&&e.reason.message||e.reason)+'\\n','e'); });
 var ask=window.prompt; window.prompt=function(q,d){ var r=ask.call(window,q==null?'':q,d==null?'':d); return r; };
})();<\/script></head><body><div id="st">${lg.ic} ${lg.name}</div><div id="out"></div><script>__ready();<\/script>`; }
  function pageBody(id,lg,code,opt,head){
    const C=J(code), FILES=J(opt.files||{}), done=`setSt('${lg.ic} ${lg.name} · finished ✓');`;
    let run='';
    switch(id){
      case 'javascript': run=`<script>setSt('⚡ JavaScript · running');<\/script><script>${String(code).replace(/<\/script/gi,'<\\/script')}\n<\/script><script>${done}<\/script>`; break;
      case 'python': run=`<script src="${LIB}lang/py/pyodide.js"><\/script><script>(async function(){ setSt('🐍 Starting Python… (the first time takes a few seconds)');
  try{ window.QUIET=true; var py=await loadPyodide({indexURL:'${LIB}lang/py/'}); window.QUIET=false;
    py.setStdout({batched:function(s){ out(s+'\\n'); }}); py.setStderr({batched:function(s){ out(s+'\\n','e'); }});
    var F=${FILES}; for(var k in F){ try{ var parts=k.split('/'); for(var i=1;i<parts.length;i++){ try{ py.FS.mkdir(parts.slice(0,i).join('/')); }catch(e){} } var v=F[k]; if(typeof v==='string'&&v.indexOf('b64:')===0){ var bin=atob(v.slice(4)), u=new Uint8Array(bin.length); for(var j=0;j<bin.length;j++) u[j]=bin.charCodeAt(j); v=u; } py.FS.writeFile(k,v); }catch(e){} }
    py.runPython("import builtins, js\\ndef _rr_input(p=''):\\n    r = js.prompt(str(p))\\n    r = '' if r is None else str(r)\\n    print(str(p) + r)\\n    return r\\nbuiltins.input = _rr_input\\nimport sys\\nsys.path.insert(0, '.')");
    var CODE=${C}, PIP=${J(opt.pip||[])}, ALL=CODE+'\\n'; for(var k2 in F) if(/\\.py$/.test(k2)) ALL+=F[k2]+'\\n';
    /* packages: the ones this code imports load by themselves (numpy, pandas, matplotlib…); extra ones come from PyPI with micropip */
    var msg=function(m){ if(/^Loading|Loaded/.test(m)) setSt('📦 '+String(m).replace(/^Loading /,'Loading ').slice(0,90)); };
    await py.loadPackagesFromImports(ALL,{messageCallback:msg,errorCallback:function(m){ out(m+'\\n','w'); }});
    var WH=Object.keys(F).filter(function(k){ return /\\.whl$/.test(k); });
    if(PIP.length||WH.length||/\\bmicropip\\b/.test(ALL)){ setSt('📦 Getting packages…'); await py.loadPackage('micropip',{messageCallback:msg}); var mp=py.pyimport('micropip');
      for(var w=0;w<WH.length;w++){ try{ await mp.install('emfs:'+WH[w]); }catch(e){ out('Could not install '+WH[w]+': '+String(e.message||e).split('\\n').pop()+'\\n','e'); } }
      for(var q=0;q<PIP.length;q++){ try{ setSt('📦 Installing '+PIP[q]+' from PyPI…'); await mp.install(PIP[q]); out('📦 installed '+PIP[q]+'\\n','ok'); }catch(e){ out('Could not install '+PIP[q]+': '+String(e.message||e).split('\\n').filter(Boolean).pop()+'\\n','e'); } }
      await py.loadPackagesFromImports(ALL,{messageCallback:msg}); }
    /* charts: plt.show() draws the picture right in the output */
    window.__img=function(src){ var im=document.createElement('img'); im.src=src; im.style.cssText='max-width:100%;background:#fff;border-radius:8px;margin:6px 0;display:block'; document.getElementById('out').appendChild(im); window.scrollTo(0,document.body.scrollHeight); };
    var MPL=/matplotlib|pyplot|seaborn/.test(ALL);
    if(MPL) py.runPython("import matplotlib, warnings\\nmatplotlib.use('Agg')\\nwarnings.filterwarnings('ignore', category=matplotlib.MatplotlibDeprecationWarning)\\nimport matplotlib.pyplot as _plt, io as _io, base64 as _b64, js as _js\\ndef _rr_show(*a, **k):\\n    for _n in _plt.get_fignums():\\n        _fig = _plt.figure(_n)\\n        _buf = _io.BytesIO()\\n        _fig.savefig(_buf, format='png', dpi=100, bbox_inches='tight')\\n        _js.__img('data:image/png;base64,' + _b64.b64encode(_buf.getvalue()).decode())\\n    _plt.close('all')\\n_plt.show = _rr_show");
    setSt('🐍 Python · running'); await py.runPythonAsync(CODE); if(MPL) py.runPython("_rr_show()"); ${done}
  }catch(e){ var m=String(e&&e.message||e); var lines=m.trim().split('\\n'); var keep=lines.filter(function(l){ return !/^\\s*File "\\/lib\\/python|_pyodide|pyodide\\/|^\\s+\\^+$/.test(l); }); out(keep.join('\\n')+'\\n','e'); setSt('🐍 Python · error'); } })();<\/script>`; break;
      case 'c': case 'cpp': run=`<script src="${LIB}lang/jscpp.js"><\/script><script>(function(){ setSt('${lg.ic} ${lg.name} · running');
  try{ var code=${C}.replace(/"(?:[^"\\\\\\n]|\\\\.)*"/g,function(m){ return m.replace(/, /g,',\\u00a0'); }); var r=JSCPP.run(code,'',{stdio:{drain:function(){ var x=prompt('Your program is waiting for input:'); if(x==null) x=''; return x+'\\n'; },write:function(s){ out(String(s).replace(/\\u00a0/g,' ')); }},unsigned_overflow:'warn'});
    out('\\n[program finished with exit code '+r+']\\n','ok'); ${done} }catch(e){ out(String(e&&e.message||e)+'\\n','e'); setSt('${lg.ic} ${lg.name} · error'); } })();<\/script>`; break;
      case 'lua': run=`<script src="${LIB}lang/lua.js"><\/script><script>(function(){ setSt('🌙 Lua · running'); try{ var f=fengari.load(${C}); f(); ${done} }catch(e){ out(String(e&&e.message||e)+'\\n','e'); setSt('🌙 Lua · error'); } })();<\/script>`; break;
      case 'ruby': run=`<script src="${LIB}lang/opal.js"><\/script><script>(function(){ setSt('💎 Ruby · getting ready'); try{ Opal.require('opal-builder'); }catch(e){}
  try{ Opal.gvars.stdout.write_proc=function(s){ out(s); }; }catch(e){}
  try{ var js=Opal.Opal.$compile(${C}); setSt('💎 Ruby · running'); (0,eval)(js); ${done} }catch(e){ var m=e&&(e.$message?e.$message():e.message)||String(e); out(m+'\\n','e'); setSt('💎 Ruby · error'); } })();<\/script>`; break;
      case 'sql': run=`<script src="${LIB}lang/sql-wasm.js"><\/script><script>(async function(){ setSt('🗃️ SQL · starting the database');
  try{ var SQL=await initSqlJs({locateFile:function(f){ return '${LIB}lang/'+f; }}); var db=new SQL.Database(); var code=${C};
    var stmts=[]; var cur=''; code.split('\\n').forEach(function(l){ cur+=l+'\\n'; if(/;\\s*(--.*)?$/.test(l.trim())){ stmts.push(cur); cur=''; } }); if(cur.trim()) stmts.push(cur);
    stmts.forEach(function(s){ var q=s.replace(/^\\s*(--[^\\n]*\\n\\s*)*/,'').trim(); if(!q) return; out('sql> '+q.split('\\n')[0]+(q.indexOf('\\n')>0?' …':'')+'\\n','in');
      try{ var res=db.exec(s); if(!res.length){ var n=db.getRowsModified(); out(/^\\s*(insert|update|delete)/i.test(q)?'('+n+' row'+(n===1?'':'s')+' changed)\\n':'ok\\n','ok'); }
        res.forEach(function(r){ var t=document.createElement('table'); var h='<tr>'+r.columns.map(function(c){ return '<th>'+String(c).replace(/</g,'&lt;')+'</th>'; }).join('')+'</tr>'; r.values.forEach(function(v){ h+='<tr>'+v.map(function(x){ return '<td>'+(x===null?'<i>NULL</i>':String(x).replace(/</g,'&lt;'))+'</td>'; }).join('')+'</tr>'; }); t.innerHTML=h; document.getElementById('out').appendChild(t); });
      }catch(e){ out('Error: '+e.message+'\\n','e'); } }); ${done}
  }catch(e){ out(String(e&&e.message||e)+'\\n','e'); } })();<\/script>`; break;
      case 'typescript': run=`<script>setSt('🔷 TypeScript · loading the compiler (big, first time is slow)');<\/script><script src="${LIB}lang/typescript.js"><\/script><script>(function(){ try{ var r=ts.transpileModule(${C},{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.None},reportDiagnostics:true});
  (r.diagnostics||[]).forEach(function(d){ out('⚠️ '+ts.flattenDiagnosticMessageText(d.messageText,'\\n')+'\\n','w'); }); setSt('🔷 TypeScript · running'); (0,eval)(r.outputText); ${done} }catch(e){ out(String(e&&e.message||e)+'\\n','e'); setSt('🔷 TypeScript · error'); } })();<\/script>`; break;
      case 'coffeescript': run=`<script src="${LIB}lang/coffeescript.js"><\/script><script>(function(){ setSt('☕ CoffeeScript · running'); try{ var js=CoffeeScript.compile(${C},{bare:true}); (0,eval)(js); ${done} }catch(e){ out(String(e&&e.message||e)+'\\n','e'); setSt('☕ CoffeeScript · error'); } })();<\/script>`; break;
      case 'scheme': run=`<script src="${LIB}lang/biwascheme.js"><\/script><script>(function(){ setSt('🧮 Scheme · running'); var B=window.BiwaScheme;
  try{ B.Port.current_output=new B.Port.CustomOutput(function(s){ out(s); }); }catch(e){}
  try{ var it=new B.Interpreter(function(e){ out(String(e&&e.message||e)+'\\n','e'); setSt('🧮 Scheme · error'); });
    it.evaluate(${C},function(r){ if(r!==undefined&&r!==B.undef) out('=> '+B.to_write(r)+'\\n','ok'); ${done} }); }catch(e){ out(String(e&&e.message||e)+'\\n','e'); } })();<\/script>`; break;
      case 'prolog': run=`<script src="${LIB}lang/prolog/core.js"><\/script><script src="${LIB}lang/prolog/lists.js"><\/script><script>(function(){ window.NL=false; setSt('🦉 Prolog · running');
  var src=${C}, prog=[], qs=[]; src.split('\\n').forEach(function(l){ var m=l.match(/^\\s*\\?-\\s*(.*)$/); if(m) qs.push(m[1].trim().replace(/\\.?\\s*$/,'.')); else prog.push(l); });
  var s=pl.create(1000); try{ s.consult(prog.join('\\n'),{success:function(){ next(0); },error:function(e){ out('Error in your program: '+pl.format_answer(e)+'\\n','e'); }}); }catch(e){ out(String(e)+'\\n','e'); }
  function next(i){ if(i>=qs.length){ if(!qs.length) out('Program loaded. Add a question like:  ?- parent(tom, X).\\n','w'); ${done} return; } out('\\n?- '+qs[i]+'\\n','in');
    s.query(qs[i],{success:function(){ var n=0; s.answers(function(a){ if(a===false||a===null){ if(!n) out('false.\\n'); return; } n++; out(s.format_answer(a)+'\\n',/^error/i.test(s.format_answer(a))?'e':'ok'); },20,function(){ next(i+1); }); },error:function(e){ out('Error: '+pl.format_answer(e)+'\\n','e'); next(i+1); }}); } })();<\/script>`; break;
      case 'basic': run=`<script>document.getElementById('st').textContent='📟 BASIC · click the screen if it asks you to type';document.getElementById('out').remove();<\/script><script type="text/basic">${String(code).replace(/<\/script/gi,'')}<\/script><script src="${LIB}lang/wwwbasic.js"><\/script>`; break;
    }
    return head+run+'</body></html>'; }

  /* testPage(): runs the player's code on a worker thread (so an endless loop can't freeze the site), then calls their function fn
     with each test's arguments and posts {rrtest:1,results:[{ok,v|e}]} to the parent. results is null when the code has an error. */
  function testPage(id,code,fn,tests,opt){ opt=opt||{}; const lg=byId(id)||L[0]; const head=mkHead(lg,opt); const ARGS=JSON.stringify(tests.map(t=>t[0]));
    const W={code:String(code),fn:String(fn),args:ARGS,lib:LIB};
    const workerSrc=id==='python'?
`var P=null; var send=function(t,m){ postMessage({t:t,m:m}); };
self.onmessage=async function(e){ var d=e.data; try{
  importScripts(d.lib+'lang/py/pyodide.js'); send('st','🐍 Starting Python… (the first time takes a few seconds)');
  P=await loadPyodide({indexURL:d.lib+'lang/py/'}); P.setStdout({batched:function(s){ send('out',s+'\\n'); }}); P.setStderr({batched:function(s){ send('err',s+'\\n'); }});
  P.runPython("import builtins\\ndef _rr_input(p=''):\\n    print(str(p))\\n    return ''\\nbuiltins.input = _rr_input");
  send('st','🐍 Running your code'); await P.runPythonAsync(d.code);
  P.globals.set('__rr_fn',d.fn); P.globals.set('__rr_args',d.args);
  var res=P.runPython("import json\\n_f = globals().get(__rr_fn)\\n_out = None\\nif callable(_f):\\n    _out = []\\n    for _a in json.loads(__rr_args):\\n        try:\\n            _v = _f(*_a)\\n            _out.append({'ok': True, 'v': json.dumps(_v)})\\n        except Exception as _e:\\n            _out.append({'ok': False, 'e': type(_e).__name__ + ': ' + str(_e)})\\njson.dumps(_out)");
  var r=JSON.parse(res); if(r===null) send('err','Could not find a function called '+d.fn+'. Make sure it is spelled exactly like that (def '+d.fn+'(...):).\\n'); send('done',r);
 }catch(err){ var m=String(err&&err.message||err); send('err',m.trim().split('\\n').filter(function(l){ return !/^\\s*File "\\/lib\\/python|_pyodide|pyodide\\/|^\\s+\\^+$/.test(l); }).join('\\n')+'\\n'); send('done',null); } };`
:
`var send=function(t,m){ postMessage({t:t,m:m}); };
var show=function(a){ return Array.prototype.map.call(a,function(x){ try{ return typeof x==='object'&&x!==null?JSON.stringify(x):String(x); }catch(e){ return String(x); } }).join(' '); };
console.log=console.info=function(){ send('out',show(arguments)+'\\n'); }; console.warn=console.error=function(){ send('err',show(arguments)+'\\n'); };
self.prompt=function(){ return ''; }; self.alert=function(m){ send('out',String(m)+'\\n'); };
self.onmessage=function(e){ var d=e.data, f;
  try{ f=(0,eval)(d.code+'\\n;(typeof '+d.fn+'==="function"?'+d.fn+':undefined)'); }catch(err){ send('err',String(err&&err.message||err)+'\\n'); send('done',null); return; }
  if(!f){ send('err','Could not find a function called '+d.fn+'. Make sure it is spelled exactly like that.\\n'); send('done',null); return; }
  var A=JSON.parse(d.args), r=[]; for(var i=0;i<A.length;i++){ try{ var v=f.apply(null,A[i]); r.push({ok:true,v:v===undefined?'undefined':JSON.stringify(v)}); }catch(err){ r.push({ok:false,e:String(err&&err.message||err)}); } }
  send('done',r); };`;
    return head+`<script>(function(){ var M=${J(opt.msg||{})}; var res=function(r){ var o={rrtest:1,results:r}; for(var k in M) o[k]=M[k]; try{ parent.postMessage(o,'*'); }catch(e){} };
  setSt('${lg.ic} Running your code');
  try{ var w=new Worker(URL.createObjectURL(new Blob([${J(workerSrc)}],{type:'text/javascript'})));
    w.onmessage=function(e){ var d=e.data||{}; if(d.t==='out') out(d.m); else if(d.t==='err') out(d.m,'e'); else if(d.t==='st') setSt(d.m); else if(d.t==='done'){ setSt('${lg.ic} Done'); res(d.m); } };
    w.onerror=function(e){ out(String(e.message||'Error')+'\\n','e'); res(null); };
    w.postMessage(${J(W)}); }catch(e){ out(String(e&&e.message||e)+'\\n','e'); res(null); } })();<\/script></body></html>`; }
  window.RRLANG={list:L,byId,byExt,page,testPage};
})();
