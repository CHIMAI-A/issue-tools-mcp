// Chấm độ chính xác khi chọn tool. Dùng: node T01/eval/cham.js
import { readdirSync, readFileSync } from 'node:fs';
import { createStore } from '../../src/issues.js';
import { runTool } from '../../src/tools.js';

const doc = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const cauHoi = doc('cau-hoi.json');
const MOI_QUYEN = ['issues:read', 'issues:write', 'issues:delete'];
const khoa = (c) => JSON.stringify([c.name, c.input.issue_id ?? '']);

for (const f of readdirSync(new URL('ket-qua/', import.meta.url)).filter((x) => x.endsWith('.json')).sort()) {
  const traLoi = new Map(doc(`ket-qua/${f}`).map((x) => [x.id, x.calls]));
  let chon = 0, thamSo = 0, soLenh = 0, hopLe = 0;
  const loi = [];
  for (const { id, cau, dung } of cauHoi) {
    const goi = [...(traLoi.get(id) ?? [])].sort((a, b) => khoa(a).localeCompare(khoa(b)));
    if (!traLoi.has(id)) { loi.push(`${id} không có câu trả lời`); continue; }
    for (const c of goi) {
      soLenh++;
      if (runTool(createStore(), MOI_QUYEN, c.name, c.input).error?.code !== 'INVALID_INPUT') hopLe++;
      else loi.push(`${id} tham số không hợp lệ: ${JSON.stringify(c)}`);
    }
    const dungTen = goi.length === dung.length && goi.every((c, i) => c.name === dung[i].name);
    if (!dungTen) { loi.push(`${id} "${cau}" cần [${dung.map((c) => c.name)}], model gọi [${goi.map((c) => c.name)}]`); continue; }
    chon++;
    const sai = dung.flatMap((d, i) => Object.entries(d.input).filter(([k, v]) => goi[i].input[k] !== v).map(([k, v]) => `${k}: cần ${v}, model ghi ${goi[i].input[k]}`));
    if (sai.length) loi.push(`${id} ${sai.join('; ')}`); else thamSo++;
  }
  console.log(`${f}: chọn đúng tool ${chon}/${cauHoi.length} | đúng cả tham số chính ${thamSo}/${cauHoi.length} | lệnh gọi hợp lệ theo schema ${hopLe}/${soLenh}`);
  for (const x of loi) console.log(`   ${x}`);
}
