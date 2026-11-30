/* Rival Code editor upgrades for every code box (textarea inside .code): colored code (syntax highlighting),
   auto-closing brackets and quotes, Ctrl+/ to comment lines, and A−/A+ text size. The language comes from data-lang. */
(function(){
  if(window.RREDIT) return;
  const esc=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  const KW={
    js:'await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield async',
    python:'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield print len range input int str float list dict set self',
    c:'auto break case char const continue default do double else enum extern float for goto if int long register return short signed sizeof static struct switch typedef union unsigned void volatile while bool true false include define using namespace std cout cin endl class public private new delete byte',
    lua:'and break do else elseif end false for function goto if in local nil not or repeat return then true until while print',
    ruby:'BEGIN END alias and begin break case class def defined? do else elsif end ensure false for if in module next nil not or redo rescue retry return self super then true undef unless until when while yield puts require attr_accessor',
    sql:'select from where insert into values update set delete create table drop alter add primary key integer text real null not and or order by group having limit join on as inner left count sum avg max min distinct desc asc',
    css:'',html:''};
  const KWS={}; for(const k in KW) KWS[k]=new Set(KW[k].split(' ').map(w=>k==='sql'?w.toLowerCase():w));
  const norm=l=>({javascript:'js',typescript:'js',coffeescript:'js',js:'js',ts:'js',mjs:'js',json:'js',arduino:'c',cpp:'c',c:'c',ino:'c',h:'c',py:'python',python:'python',rb:'ruby',ruby:'ruby',lua:'lua',sql:'sql',css:'css',html:'html',htm:'html',svg:'html',scheme:'lisp',scm:'lisp',prolog:'pl',pl:'pl',basic:'bas',bas:'bas'})[String(l||'').toLowerCase()]||'plain';
  const span=(c,t)=>`<span class="rr-${c}">${esc(t)}</span>`;
  function code(src,lang){ const cm=lang==='python'||lang==='ruby'?'#[^\\n]*':lang==='lua'||lang==='sql'?'--[^\\n]*':lang==='lisp'?';[^\\n]*':lang==='pl'?'%[^\\n]*':lang==='bas'?"(?:REM|')[^\\n]*":'//[^\\n]*|/\\*[\\s\\S]*?\\*/';
    const str=lang==='python'?'"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'':'`(?:\\\\.|[^`\\\\])*`|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'';
    const re=new RegExp(`(${cm})|(${str})|(\\b0x[0-9a-fA-F]+\\b|\\b\\d+(?:\\.\\d+)?\\b)|(#\\s*include|#\\s*define)|([A-Za-z_$][\\w$]*)(\\s*\\()?|([^\\w\\s])`,'g');
    const K=KWS[lang==='js'||lang==='plain'?'js':lang]||KWS.js; let out='', last=0, m;
    while((m=re.exec(src))){ out+=esc(src.slice(last,m.index)); last=re.lastIndex;
      if(m[1]) out+=span('c',m[1]); else if(m[2]) out+=span('s',m[2]); else if(m[3]) out+=span('n',m[3]); else if(m[4]) out+=span('k',m[4]);
      else if(m[5]){ const w=m[5], kw=K.has(lang==='sql'?w.toLowerCase():w); out+=kw?span('k',w):m[6]?span('f',w):/^[A-Z][A-Za-z0-9_]*$/.test(w)&&w.length>1?span('t',w):esc(w); if(m[6]) out+=esc(m[6]); }
      else if(m[7]) out+=/[{}()\[\]]/.test(m[7])?span('b',m[7]):span('o',m[7]); }
    return out+esc(src.slice(last)); }
  function css(src){ return src.replace(/(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|(#[0-9a-fA-F]{3,8}\b)|([\w-]+)(\s*:)(?!\s*[\w-]+\s*\{)|(\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|s|ms|deg)?)|([^\w\s])|([\w-]+)/g,(a,c,s,col,prop,colon,num,sym,word)=>{ if(c) return span('c',c); if(s) return span('s',s); if(col) return span('n',col); if(prop) return span('p',prop)+esc(colon); if(num) return span('n',num); if(sym) return /[{}]/.test(sym)?span('b',sym):esc(sym); return span('t',word); }); }
  function html(src){ let out='', i=0; const re=/<!--[\s\S]*?-->|<\/?[A-Za-z][\w-]*(?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*\s*\/?>|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi; let m;
    while((m=re.exec(src))){ out+=esc(src.slice(i,m.index)); i=re.lastIndex; const t=m[0];
      if(t.startsWith('<!--')) out+=span('c',t);
      else if(/^<script\b/i.test(t)){ const o=t.match(/^<script\b[^>]*>/i)[0], body=t.slice(o.length,-9); out+=tag(o)+code(body,'js')+tag('</script>'); }
      else if(/^<style\b/i.test(t)){ const o=t.match(/^<style\b[^>]*>/i)[0], body=t.slice(o.length,-8); out+=tag(o)+css(body)+tag('</style>'); }
      else out+=tag(t); }
    return out+esc(src.slice(i));
    function tag(t){ return t.replace(/^(<\/?)([\w-]+)/,(a,b,n)=>esc(b)+span('k',n)).replace(/(\s)([^\s=>\/"']+)(=)("[^"]*"|'[^']*')/g,(a,sp,n,eq,v)=>sp+span('p',n)+esc(eq)+span('s',v)).replace(/(\/?>)$/,a=>esc(a)); } }
  function highlight(src,lang){ const L=norm(lang); if(src.length>120000) return esc(src); if(L==='html') return html(src); if(L==='css') return css(src); if(L==='bas') return esc(src).replace(/\b(PRINT|INPUT|FOR|TO|NEXT|IF|THEN|ELSE|GOTO|GOSUB|RETURN|END|LET|DIM|STEP|REM)\b/g,'<span class="rr-k">$1</span>'); return code(src,L); }
  /* comment toggling and auto-closing pairs */
  const CM={python:'# ',ruby:'# ',lua:'-- ',sql:'-- ',lisp:'; ',pl:'% ',bas:"' ",html:null,css:null};
  function toggleComment(ta){ const L=norm(ta.dataset.lang), v=ta.value, s=ta.selectionStart, e=ta.selectionEnd, a=v.lastIndexOf('\n',s-1)+1, bEnd=v.indexOf('\n',e-(e>s&&v[e-1]==='\n'?1:0)), b=bEnd<0?v.length:bEnd, block=v.slice(a,b);
    let nb; if(L==='html'||L==='css'){ const [o,c]=L==='html'?['<!-- ',' -->']:['/* ',' */']; nb=block.trim().startsWith(o.trim())?block.replace(o,'').replace(c,''):o+block+c; }
    else { const p=CM[L]||'// ', lines=block.split('\n'), on=lines.filter(l=>l.trim()).every(l=>l.trimStart().startsWith(p.trim())); nb=lines.map(l=>!l.trim()?l:on?l.replace(new RegExp('^(\\s*)'+p.trim().replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&')+' ?'),'$1'):l.replace(/^(\s*)/,'$1'+p)).join('\n'); }
    ta.setRangeText(nb,a,b,'select'); fire(ta); }
  const PAIRS={'(':')','[':']','{':'}','"':'"',"'":"'",'`':'`'};
  function fire(ta){ if(typeof ta.oninput==='function') ta.oninput(); ta.dispatchEvent(new Event('input')); }
  function attach(ta){ if(ta.__rre) return; ta.__rre=1; const box=ta.parentNode; if(!box) return;
    const pre=document.createElement('pre'); pre.className='rre-hl'; pre.setAttribute('aria-hidden','true'); box.insertBefore(pre,ta); box.classList.add('rre');
    const cs=getComputedStyle(ta); for(const k of ['fontFamily','fontSize','lineHeight','paddingTop','paddingRight','paddingBottom','paddingLeft','tabSize','letterSpacing']) pre.style[k]=cs[k];
    const place=()=>{ pre.style.left=ta.offsetLeft+'px'; pre.style.top=ta.offsetTop+'px'; pre.style.width=ta.clientWidth+'px'; pre.style.height=ta.clientHeight+'px'; };
    let last=null, lastL=null; const paint=()=>{ if(!ta.isConnected){ clearInterval(iv); return; } const L=ta.dataset.lang||''; if(ta.value!==last||L!==lastL){ last=ta.value; lastL=L; pre.innerHTML=highlight(ta.value,L)+'\n'; } place(); pre.scrollTop=ta.scrollTop; pre.scrollLeft=ta.scrollLeft; };
    ta.addEventListener('input',paint); ta.addEventListener('scroll',()=>{ pre.scrollTop=ta.scrollTop; pre.scrollLeft=ta.scrollLeft; }); const iv=setInterval(paint,250); paint();
    ta.addEventListener('keydown',e=>{ if((e.ctrlKey||e.metaKey)&&e.key==='/'){ e.preventDefault(); e.stopImmediatePropagation(); toggleComment(ta); return; }
      const s=ta.selectionStart, en=ta.selectionEnd, v=ta.value;
      if(PAIRS[e.key]&&!e.ctrlKey&&!e.metaKey&&!e.altKey){ const q=e.key==='"'||e.key==="'"||e.key==='`'; if(q&&/\w/.test(v[s-1]||'')&&s===en) return; if(q&&v[s]===e.key&&s===en){ e.preventDefault(); ta.setSelectionRange(s+1,s+1); return; }
        e.preventDefault(); e.stopImmediatePropagation(); ta.setRangeText(e.key+v.slice(s,en)+PAIRS[e.key],s,en,'end'); ta.setSelectionRange(s+1,en+1); fire(ta); return; }
      if((e.key===')'||e.key===']'||e.key==='}')&&s===en&&v[s]===e.key){ e.preventDefault(); ta.setSelectionRange(s+1,s+1); return; }
      if(e.key==='Backspace'&&s===en&&s>0&&PAIRS[v[s-1]]===v[s]){ e.preventDefault(); ta.setRangeText('',s-1,s+1,'end'); fire(ta); return; } },true); }
  /* text size (A− / A+), remembered */
  const fs=()=>{ try{ return +localStorage.getItem('rrEdFont')||13; }catch(e){ return 13; } };
  function applyFont(){ const st=document.getElementById('rreFont')||document.head.appendChild(Object.assign(document.createElement('style'),{id:'rreFont'})); const f=fs(); st.textContent=`.code textarea,.code .gut,.code .rre-hl{font-size:${f}px!important;line-height:1.5!important}`; document.querySelectorAll('.code textarea').forEach(t=>{ const p=t.parentNode.querySelector('.rre-hl'); if(p){ p.style.fontSize=f+'px'; p.style.lineHeight='1.5'; } }); }
  function font(d){ try{ localStorage.setItem('rrEdFont',Math.max(10,Math.min(24,fs()+d))); }catch(e){} applyFont(); }
  const css2=document.createElement('style'); css2.textContent=`.rre{position:relative}.rre textarea{position:relative;z-index:1;background:transparent!important;color:transparent!important;-webkit-text-fill-color:transparent;caret-color:#e2e8f0}.rre textarea::selection{background:#3b82f666;-webkit-text-fill-color:transparent}
  .rre-hl{position:absolute;margin:0;pointer-events:none;overflow:hidden;white-space:pre;color:#e2e8f0;box-sizing:border-box;z-index:0;background:transparent}
  .rr-k{color:#c084fc;font-weight:600}.rr-s{color:#86efac}.rr-n{color:#fbbf24}.rr-c{color:#64748b;font-style:italic}.rr-f{color:#7dd3fc}.rr-t{color:#f9a8d4}.rr-p{color:#93c5fd}.rr-b{color:#fde68a}.rr-o{color:#cbd5e1}`; document.head.appendChild(css2);
  const scan=()=>document.querySelectorAll('.code textarea').forEach(attach);
  new MutationObserver(()=>scan()).observe(document.documentElement,{childList:true,subtree:true}); addEventListener('DOMContentLoaded',()=>{ scan(); applyFont(); }); scan(); applyFont();
  window.RREDIT={attach,highlight,font,toggleComment};
})();
