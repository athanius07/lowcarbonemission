// netlify/functions/lcequipment.js
const { stringify } = require('csv-stringify/sync');
let getStore; try { ({ getStore } = require('@netlify/blobs')); } catch (_) { getStore = null; }
const { rows: seedRows } = require('./_shared/dataset');
function makeNoopStore(){ let memory={}; return { async get(k,{type}={}){const v=memory[k]; if(!v) return null; return type==='json'? JSON.parse(v):v;}, async setJSON(k,val){memory[k]=JSON.stringify(val);} }; }
function store(){ if(!getStore) return makeNoopStore(); try{ return getStore({ name:'lowcarbon-equipment' }); } catch{ return makeNoopStore(); } }
function filter(rows, q){
  const pow = ['battery','hydrogen','diesel hybrid','methanol'];
  const types = ['dump truck','bulldozer','grader','wheel loader','excavator'];
  const activePow = pow.filter(p=> q[p.replace(' ','')] );
  const activeTypes = types.filter(t=> q[t.split(' ')[0]] );
  const term = (q.q||'').trim().toLowerCase();
  return rows.filter(r => {
    const rp = (r['Power use']||'').toLowerCase();
    const rt = (r['Vehicle type']||'').toLowerCase();
    const inPow = !activePow.length || activePow.some(p=> rp.includes(p));
    const inType = !activeTypes.length || activeTypes.includes(rt);
    const inText = !term || Object.values(r).some(v=> String(v||'').toLowerCase().includes(term));
    return inPow && inType && inText;
  });
}
exports.handler = async (event) => {
  const qs = new URLSearchParams(event.rawQuery||'');
  const q = {
    battery: qs.get('battery')!=='0',
    hydrogen: qs.get('hydrogen')!=='0',
    dieselhybrid: qs.get('dieselhybrid')!=='0',
    methanol: qs.get('methanol')!=='0',
    dump: qs.get('dump')!=='0',
    bulldozer: qs.get('dozer')!=='0',
    grader: qs.get('grader')!=='0',
    wheel: qs.get('loader')!=='0',
    excavator: qs.get('excavator')!=='0',
    q: qs.get('q')||''
  };
  const useCached = qs.get('cached')==='1';
  const wantCSV = qs.get('format')==='csv';
  const s = store();
  let rows = [];
  if(useCached){ rows = await s.get('rows.json',{type:'json'}) || []; }
  if(!rows.length){ rows = seedRows(); await s.setJSON('rows.json', rows); }
  const filtered = filter(rows, q);
  const generated_at = new Date().toISOString();
  if(wantCSV){
    const headers = Object.keys(filtered[0] || {
      'Power use':'','OEM name':'','Country of origin':'','Vehicle type':'','Model':'','Class (t)':'','Engine power':'','Blade size (grader)':'','Bucket size (exc/loader)':'','Year of release':'','Status':'','Link':'','Link date (YYYY-MM-DD)':''
    });
    const data = filtered.map(r => headers.map(h => r[h] ?? ''));
    const csv = stringify([headers, ...data]);
    return { statusCode:200, headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="lowcarbon_equipment.csv"'}, body: csv };
  }
  return { statusCode:200, headers:{'Content-Type':'application/json; charset=utf-8'}, body: JSON.stringify({ generated_at, count: filtered.length, rows: filtered }) };
};
