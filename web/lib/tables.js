// Keep the source's column order, including unfamiliar future columns and empty cells.
// Legacy snapshots stored table rows separated by " · "; new collections retain cells.
export function historyTable(detail){
 if(detail.kind!=='amount')return null;
 let table=detail.table;
 if(!table){
  const lines=(detail.text||'').split('\n').filter(line=>line.trim());
  if(lines.length<2||!lines[0].includes(' · '))return null;
  const [headers,...rows]=lines.map(line=>line.split(' · ').map(cell=>cell.trim()));
  table={headers,rows};
 }
 if(!Array.isArray(table.headers)||!Array.isArray(table.rows)||!table.headers.every(cell=>typeof cell==='string')||!table.rows.every(row=>Array.isArray(row)&&row.every(cell=>typeof cell==='string')))return null;
 const width=Math.max(table.headers.length,...table.rows.map(row=>row.length));
 if(!width)return null;
 const pad=row=>Array.from({length:width},(_,index)=>row[index]??'');
 return {headers:pad(table.headers),rows:table.rows.map(pad)};
}
