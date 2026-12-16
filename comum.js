const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dinheiro = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
async function api(corpo, senha) {
  const h = { 'Content-Type': 'application/json' };
  if (senha !== undefined) h['x-senha'] = encodeURIComponent(senha);
  const r = await fetch('/api/dados', corpo ? { method: 'POST', headers: h, body: JSON.stringify(corpo) } : { headers: h });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'Sem conexão');
  return j;
}
function aviso(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  (document.querySelector('dialog[open]') || document.body).appendChild(t);
  setTimeout(() => t.remove(), 2500);
}
const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const diaSemana = () => new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long' }).replace('-feira', '');
