/* A pretend Arduino Uno for JSCPP: Arduino.h (pins, time, Serial) and Wire.h (I2C). HW is the virtual hardware. */
function ARDUINO_INCLUDES(HW){
  const str=(rt,v)=>{ try{ if(rt.isStringType(v.t)) return rt.getStringFromCharArray(v); }catch(e){} return null; };
  const num=(rt,v,d)=>{ if(v==null) return ''; const s=str(rt,v); if(s!=null) return s; const t=v.t&&v.t.name||''; if(/char/.test(t)&&!/\*/.test(t)) return String.fromCharCode(v.v); if(/bool/.test(t)) return v.v?'1':'0'; if(/float|double/.test(t)) return Number(v.v).toFixed(d==null?2:d); return String(v.v); };
  const mkObj=(rt,cls,name)=>{ const type=rt.newClass(cls,[]); const o={t:type,v:{members:{}},left:false}; rt.scope[0].variables[name]=o; const sig=rt.getTypeSignature(type); rt.types[sig]=rt.types[sig]||{}; rt.types[sig].father='object'; return type; };
  return {
    'Arduino.h':{ load(rt){ const I=rt.intTypeLiteral, B=rt.boolTypeLiteral, V=rt.voidTypeLiteral, UL=rt.unsignedlongTypeLiteral||rt.longTypeLiteral;
      const cst={HIGH:1,LOW:0,INPUT:0,OUTPUT:1,INPUT_PULLUP:2,LED_BUILTIN:13,A0:14,A1:15,A2:16,A3:17,A4:18,A5:19};
      for(const k in cst) rt.scope[0].variables[k]=rt.val(I,cst[k]);
      rt.regFunc((rt,_t,p,m)=>{ HW.pinMode(p.v,m.v); },'global','pinMode',[I,I],V);
      rt.regFunc((rt,_t,p)=>rt.val(I,HW.digitalRead(p.v)),'global','digitalRead',[I],I);
      rt.regFunc((rt,_t,p,v)=>{ HW.digitalWrite(p.v,v.v); },'global','digitalWrite',[I,I],V);
      rt.regFunc((rt,_t,p)=>rt.val(I,HW.analogRead?HW.analogRead(p.v):0),'global','analogRead',[I],I);
      rt.regFunc((rt,_t,ms)=>{ HW.delay(ms.v); },'global','delay',[UL],V);
      rt.regFunc((rt,_t)=>rt.val(UL,HW.millis()),'global','millis',[],UL);
      rt.regFunc((rt,_t,a,b)=>rt.val(I,Math.floor(a.v+Math.random()*(b.v-a.v))),'global','random',[I,I],I);
      const S=mkObj(rt,'HardwareSerial','Serial');
      rt.regFunc((rt,_t,b)=>{ HW.serialBegin&&HW.serialBegin(b.v); },S,'begin',[UL],V);
      rt.regFunc((rt,_t,a,d)=>{ HW.serial(num(rt,a,d&&d.v)); return rt.val(I,1); },S,'print',['?'],I);
      rt.regFunc((rt,_t,a,d)=>{ HW.serial((a?num(rt,a,d&&d.v):'')+'\n'); return rt.val(I,1); },S,'println',['?'],I);
    }},
    'Wire.h':{ load(rt){ const I=rt.intTypeLiteral, V=rt.voidTypeLiteral; let addr=0, buf=[], rx=[];
      const W=mkObj(rt,'TwoWire','Wire');
      rt.regFunc((rt,_t)=>{ HW.wireBegin&&HW.wireBegin(); },W,'begin',[],V);
      rt.regFunc((rt,_t,a)=>{ addr=a.v; buf=[]; },W,'beginTransmission',[I],V);
      rt.regFunc((rt,_t,b)=>{ buf.push(b.v&255); return rt.val(I,1); },W,'write',[I],I);
      rt.regFunc((rt,_t)=>rt.val(I,HW.i2cWrite(addr,buf)?0:2),W,'endTransmission',[],I);
      rt.regFunc((rt,_t,a,n)=>{ rx=HW.i2cRead(a.v,n.v)||[]; return rt.val(I,rx.length); },W,'requestFrom',[I,I],I);
      rt.regFunc((rt,_t)=>rt.val(I,rx.length),W,'available',[],I);
      rt.regFunc((rt,_t)=>rt.val(I,rx.length?rx.shift():-1),W,'read',[],I);
    }}};
}
/* turn an Arduino sketch into a program the interpreter understands */
function ARDUINO_PREP(src){ let s=String(src).replace(/"(?:[^"\\\n]|\\.)*"/g,m=>m.replace(/, /g,',\u00a0')).replace(/\bbyte\b/g,'unsigned char').replace(/\bboolean\b/g,'bool').replace(/\b(0x[0-9a-fA-F]+|\d+)[uU]?[lL]{1,2}\b/g,'$1').replace(/\bString\b/g,'char*');
  if(!/#include\s*<Arduino\.h>/.test(s)) s='#include <Arduino.h>\n'+s;
  return s+'\nint main() {\n  setup();\n  while (true) loop();\n  return 0;\n}\n'; }
if(typeof module!=='undefined') module.exports={ARDUINO_INCLUDES,ARDUINO_PREP};
