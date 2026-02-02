// netlify/functions/lcrefresh.js
let getStore; try { ({ getStore } = require('@netlify/blobs')); } catch (_) { getStore = null; }
const { rows: seedRows } = require('./_shared/dataset');
function makeNoopStore(){ let memory={}; return { async get(k,{type}={}){const v=memory[k]; if(!v) return null; return type==='json'? JSON.parse(v):v;}, async setJSON(k,val){memory[k]=JSON.stringify(val);} }; }
function store(){ if(!getStore) return makeNoopStore(); try{ return getStore({ name:'lowcarbon-equipment' }); } catch{ return makeNoopStore(); } }
exports.handler = async () => {
  const s = store();
  const rows = seedRows();
  await s.setJSON('rows.json', rows);
  return { statusCode:200, body: JSON.stringify({ ok:true, count: rows.length, ts: new Date().toISOString() }) };
};
