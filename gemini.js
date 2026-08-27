(function(global){
'use strict';
const VALID=new Set(['Propia','Gobierno','Gobernador']);
function terms(v){return Array.isArray(v)?v.map(String).map(x=>x.trim()).filter(Boolean):String(v||'').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean)}
function fallback(row,governorTerms,governmentTerms,reason='Respaldo por reglas'){
  const text=[row.publicacion,row.menciones,row.cuenta].join(' ').toLocaleLowerCase('es-MX');
  const gr=terms(governorTerms).map(x=>x.toLocaleLowerCase('es-MX')).filter(x=>x.length>=4&&text.includes(x));
  const gv=terms(governmentTerms).map(x=>x.toLocaleLowerCase('es-MX')).filter(x=>x.length>=4&&text.includes(x));
  let belongs='Propia',confidence=58,why=`${reason}: el contenido se mantiene centrado en la cuenta que publica.`;
  if(gr.length){belongs='Gobernador';confidence=62;why=`${reason}: coincidencia con ${gr[0]}.`;}
  else if(gv.length){belongs='Gobierno';confidence=55;why=`${reason}: coincidencia con ${gv[0]}.`;}
  const topic=String(row.publicacion||'').trim().split('\n')[0].slice(0,140);
  return {post_id:String(row.post_id||''),pertenencia_ia:belongs,confianza_ia:confidence,motivo_ia:why,tema_ia:topic,metodo_clasificacion:'Reglas de respaldo'};
}
function buildPrompt(batch,own,governorTerms,governmentTerms,extra){
  const posts=batch.map(r=>({post_id:String(r.post_id||''),cuenta:r.cuenta||'',texto:String(r.publicacion||'').slice(0,7000),menciones:r.menciones||'',formato:r.formato||''}));
  return `Eres un analista institucional de redes sociales. Clasifica cada publicación de Facebook según A QUIÉN PERTENECE PRINCIPALMENTE EL CONTENIDO.\n\nCUENTA QUE ESTAMOS MONITOREANDO:\n${own||'(detéctala por el campo cuenta de cada publicación)'}\n\nREFERENCIAS DEL GOBERNADOR / ACTOR PRINCIPAL:\n${terms(governorTerms).join(', ')||'Sin referencias configuradas'}\n\nREFERENCIAS DEL GOBIERNO:\n${terms(governmentTerms).join(', ')||'Sin referencias configuradas'}\n\nCATEGORÍAS OBLIGATORIAS:\n1. "Propia": la publicación trata principalmente de actividades, servicios, logros, convocatorias, personal, eventos, campañas o acciones propias de la cuenta/institución que publica. Puede llevar hashtags, logos, agradecimientos o menciones del Gobierno/Gobernador y seguir siendo Propia si ellos NO son el sujeto central.\n2. "Gobierno": la publicación reproduce, difunde o centra el contenido en una acción, programa, estrategia, anuncio o mensaje del Gobierno del Estado/dependencias gubernamentales. No uses esta categoría únicamente por hashtags institucionales.\n3. "Gobernador": el Gobernador/actor configurado es el protagonista central: agenda, declaración, acción, imagen, instrucción, logro, mensaje o participación del Gobernador. Una mención incidental no basta.\n\nREGLAS IMPORTANTES:\n- Determina el SUJETO CENTRAL, no una palabra aislada.\n- Si una institución publica su propia convocatoria y solo usa #PorAmorAPuebla o #PensarEnGrande, normalmente es "Propia".\n- Si la nota anuncia una acción del Gobernador y la institución solo la replica, es "Gobernador".\n- Si difunde un programa general del Gobierno sin centrarlo en el Gobernador, es "Gobierno".\n- En casos ambiguos elige la categoría dominante y baja la confianza.\n- confianza debe ser un entero de 0 a 100.\n- motivo debe ser breve y específico (máximo 28 palabras).\n- tema debe resumir el tema/proyecto institucional en máximo 12 palabras.\n${extra?'CRITERIO ADICIONAL DEL USUARIO: '+extra:''}\n\nDevuelve EXCLUSIVAMENTE un arreglo JSON, sin Markdown, con un objeto por post y exactamente estas claves:\npost_id, pertenencia, confianza, motivo, tema\n\nLos únicos valores permitidos para pertenencia son: "Propia", "Gobierno", "Gobernador".\nConserva exactamente el post_id recibido.\n\nPUBLICACIONES:\n${JSON.stringify(posts)}`;
}
function extractText(payload){try{return (payload.candidates?.[0]?.content?.parts||[]).map(p=>p?.text||'').join('\n').trim()}catch(_){return''}}
function parseAnswer(text){let s=String(text||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');try{const o=JSON.parse(s);return Array.isArray(o)?o:(Array.isArray(o?.resultados)?o.resultados:[])}catch(_){const m=s.match(/\[[\s\S]*\]/);if(m){try{const o=JSON.parse(m[0]);return Array.isArray(o)?o:[]}catch(__){}}return[]}}
async function callGemini(apiKey,model,prompt){
  const m=(model||'gemini-2.5-flash').trim();
  const endpoint=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const resp=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.05,responseMimeType:'application/json'}})});
  const txt=await resp.text(); let data; try{data=JSON.parse(txt)}catch(_){throw new Error(`Gemini devolvió una respuesta no JSON (HTTP ${resp.status}).`)}
  if(!resp.ok) throw new Error(`Gemini HTTP ${resp.status}: ${data?.error?.message||txt.slice(0,500)}`);
  return data;
}
async function classify(rows,opts,progressCb=null){
  const apiKey=String(opts.apiKey||'').trim(); if(!apiKey) throw new Error('Escribe tu API key de Gemini.');
  const batchSize=Math.max(1,Math.min(15,Number(opts.batchSize)||10));
  const out=new Map(),errors=[]; let batches=0;
  for(let i=0;i<rows.length;i+=batchSize){
    const batch=rows.slice(i,i+batchSize);batches++;
    if(progressCb) progressCb(`Clasificando lote ${batches} de ${Math.ceil(rows.length/batchSize)}…`);
    try{
      const payload=await callGemini(apiKey,opts.model,buildPrompt(batch,opts.ownAccount,opts.governorTerms,opts.governmentTerms,opts.extraCriteria));
      for(const item of parseAnswer(extractText(payload))){
        if(!item||typeof item!=='object') continue;
        const pid=String(item.post_id||''),belongs=String(item.pertenencia||'').trim();
        if(!pid||!VALID.has(belongs)) continue;
        const conf=Math.max(0,Math.min(100,Math.round(Number(item.confianza)||0)));
        out.set(pid,{post_id:pid,pertenencia_ia:belongs,confianza_ia:conf,motivo_ia:String(item.motivo||'').trim().slice(0,500),tema_ia:String(item.tema||'').trim().slice(0,300),metodo_clasificacion:'Gemini'});
      }
    }catch(e){errors.push(`Lote ${batches}: ${e.message}`);}
  }
  let fallbacks=0;
  const results=rows.map(r=>{const x=out.get(String(r.post_id||''));if(x)return x;fallbacks++;return fallback(r,opts.governorTerms,opts.governmentTerms,'Gemini no devolvió una clasificación válida')});
  return {results,diag:{ai_batches:batches,fallbacks,errors,model:opts.model||'gemini-2.5-flash'}};
}
global.GeminiClassifier={classify};
})(window);
