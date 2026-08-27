(function(global){
'use strict';
const COLUMNS=[
 ['Fecha','fecha'],['Hora','hora'],['Cuenta','cuenta'],['Pertenece a','pertenencia_ia'],['Confianza IA','confianza_ia'],['Motivo IA','motivo_ia'],['Tema / proyecto IA','tema_ia'],['Publicación','publicacion'],['URL','url'],['Formato','formato'],['Reacciones','reacciones'],['Comentarios','comentarios'],['Compartidos','compartidos'],['Menciones / etiquetas','menciones'],['Método clasificación','metodo_clasificacion'],['Post ID','post_id'],['Cuenta ID','cuenta_id'],['Consulta GraphQL','consulta_graphql'],['Archivo origen','archivo_origen']
];
const MONTHS=['','Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
function monthly(rows){
  const map=new Map();
  for(const r of rows){const m=String(r.fecha||'').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!m)continue;const key=`${m[3]}-${m[2]}`;if(!map.has(key))map.set(key,{Propia:0,Gobierno:0,Gobernador:0,'Sin clasificar':0,Total:0,year:Number(m[3]),month:Number(m[2])});const rec=map.get(key),b=String(r.pertenencia_ia||'');if(['Propia','Gobierno','Gobernador'].includes(b))rec[b]++;else rec['Sin clasificar']++;rec.Total++;}
  return [...map.values()].sort((a,b)=>a.year-b.year||a.month-b.month).map(r=>[`${MONTHS[r.month]} ${r.year}`,r.Propia,r.Gobierno,r.Gobernador,r['Sin clasificar'],r.Total]);
}
function count(rows,key){const m=new Map();for(const r of rows){const v=r[key]||'(sin clasificar)';m.set(v,(m.get(v)||0)+1)}return [...m.entries()].sort((a,b)=>b[1]-a[1]);}
function exportXlsx(rows,diag,filename){
  if(!global.XLSX) throw new Error('No se cargó la librería de Excel. Revisa la conexión a Internet y vuelve a abrir la página.');
  const wb=XLSX.utils.book_new();
  const pub=[COLUMNS.map(x=>x[0]),...rows.map(r=>COLUMNS.map(([,k])=>r[k]??''))];
  const ws=XLSX.utils.aoa_to_sheet(pub);ws['!autofilter']={ref:`A1:S${Math.max(1,pub.length)}`};ws['!cols']=[13,11,24,16,13,42,32,80,62,20,12,12,12,42,22,22,22,34,32].map(w=>({wch:w}));
  XLSX.utils.book_append_sheet(wb,ws,'Publicaciones');
  const monthlyRows=monthly(rows), belongs=Object.fromEntries(count(rows,'pertenencia_ia')), formats=count(rows,'formato');
  const confs=rows.map(r=>Number(r.confianza_ia)).filter(Number.isFinite);const avg=confs.length?Math.round(confs.reduce((a,b)=>a+b,0)/confs.length*10)/10:0;
  const summary=[['Indicador','Valor'],['Publicaciones / menciones totales',rows.length],['Propia',belongs.Propia||0],['Gobierno',belongs.Gobierno||0],['Gobernador',belongs.Gobernador||0],['Confianza promedio',avg],['Meses incluidos',monthlyRows.length],['',''],['Formato','Publicaciones'],...formats];
  const wsr=XLSX.utils.aoa_to_sheet(summary);wsr['!cols']=[{wch:34},{wch:60}];XLSX.utils.book_append_sheet(wb,wsr,'Resumen');
  const diagRows=[['Campo','Valor']];for(const [k,v] of Object.entries(diag||{}))diagRows.push([k,typeof v==='object'?JSON.stringify(v):v]);const wsd=XLSX.utils.aoa_to_sheet(diagRows);wsd['!cols']=[{wch:38},{wch:110}];XLSX.utils.book_append_sheet(wb,wsd,'Diagnóstico');
  const mon=[['Mes','Propia','Gobierno','Gobernador','Sin clasificar','Total de menciones'],...monthlyRows];const wsm=XLSX.utils.aoa_to_sheet(mon);wsm['!cols']=[{wch:24},{wch:14},{wch:14},{wch:14},{wch:16},{wch:20}];XLSX.utils.book_append_sheet(wb,wsm,'Menciones por mes');
  XLSX.writeFile(wb,filename||'Facebook_HAR_IA.xlsx',{compression:true});
}
function csvEscape(v){const s=String(v??'');return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function exportCsv(rows,filename){const lines=[COLUMNS.map(x=>csvEscape(x[0])).join(',')];for(const r of rows)lines.push(COLUMNS.map(([,k])=>csvEscape(r[k]??'')).join(','));const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename||'Facebook_HAR_IA.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1200)}
global.FBExport={exportXlsx,exportCsv};
})(window);
