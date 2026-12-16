const L = window.LOJA;
let senha = '', d = {};
const todos = (s, el = document) => [...el.querySelectorAll(s)];
const salvos = () => d.pratosSalvos || L.pratosSalvos;
const cartao = (p = {}) => `<section class="prato"><input class="n" list="salvos" placeholder="Nome do prato" value="${esc(p.nome)}"><input class="det" placeholder="Detalhe (opcional)" value="${esc(p.detalhe)}">
  <div class="precos"><input class="p" type="number" min="0" step="0.5" placeholder="Pequena R$" value="${esc(p.p || '')}"><input class="g" type="number" min="0" step="0.5" placeholder="Grande R$" value="${esc(p.g || '')}"></div>
  <label><input type="checkbox" class="acabou" ${p.acabou ? 'checked' : ''}> Acabou</label><button class="sec" data-tirar>Tirar prato</button></section>`;
const linha = (i = {}, campo) => `<div class="linha"><input class="n" placeholder="Nome" value="${esc(i.nome)}"><input class="v" type="number" min="0" step="0.5" placeholder="R$" value="${esc(i[campo])}"><button class="sec" data-tirar>✖</button></div>`;
const ler = (id, campo) => todos(id + ' .linha').map(el => ({ nome: el.querySelector('.n').value.trim(), [campo]: Number(el.querySelector('.v').value) })).filter(i => i.nome);

async function carregar() {
  d = await api(null, senha);
  const dia = d.doDia?.data === hojeSP() ? d.doDia : null;
  $('#loja').textContent = d.lojaAberta ? '🟢 Aberta' : '🔴 Fechada';
  const data = x => new Date(x).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  $('#hoje').textContent = dinheiro((d.historicoPedidos || []).filter(p => data(p.data) === hojeSP()).reduce((s, p) => s + p.valor, 0));
  $('#salvos').innerHTML = salvos().map(p => `<option value="${esc(p.nome)}">`).join('');
  $('#pratos').innerHTML = dia ? dia.pratos.map(cartao).join('') : cartao();
  $('#acomp').value = dia ? dia.acompanhamentos.join('\n') : '';
  $('#esp').innerHTML = (d.espetinhos || L.espetinhos).map((e, n) => `<label class="linha"><input type="checkbox" data-n="${n}" ${dia && e.hoje ? 'checked' : ''}> ${esc(e.nome)} - ${dinheiro(e.preco)}</label>`).join('');
  $('#ex').innerHTML = (d.extras || L.extras).map(i => linha(i, 'preco')).join('');
  $('#bai').innerHTML = (d.bairros?.length ? d.bairros : L.bairros).map(i => linha(i, 'taxa')).join('');
}
async function salvar(dados, msg) {
  try { await api({ acao: 'salvar', dados }, senha); await carregar(); aviso(msg); } catch (e) { aviso(e.message); }
}
$('#login').onsubmit = async e => {
  e.preventDefault(); senha = $('#senha').value;
  try { await carregar(); $('#login').hidden = true; $('#painel').hidden = false; } catch (x) { aviso(x.message); }
};
$('#pratos').addEventListener('change', e => {   // prato repetido: preenche o preço da última vez
  if (!e.target.matches('.n')) return;
  const s = salvos().find(p => p.nome.toLowerCase() === e.target.value.trim().toLowerCase()); if (!s) return;
  const c = e.target.closest('.prato');
  for (const [cls, v] of [['.det', s.detalhe], ['.p', s.p], ['.g', s.g]]) c.querySelector(cls).value = v || '';
});
document.addEventListener('click', e => { if (e.target.matches('[data-tirar]')) e.target.closest('.linha, .prato').remove(); });
$('#mais').onclick = () => $('#pratos').insertAdjacentHTML('beforeend', cartao());
$('#novoEx').onclick = () => $('#ex').insertAdjacentHTML('beforeend', linha({}, 'preco'));
$('#novoBai').onclick = () => $('#bai').insertAdjacentHTML('beforeend', linha({}, 'taxa'));
$('#abrir').onclick = () => salvar({ lojaAberta: true }, 'Aberta!');
$('#fechar').onclick = () => salvar({ lojaAberta: false }, 'Fechada!');
$('#salvarFixos').onclick = () => salvar({ extras: ler('#ex', 'preco'), bairros: ler('#bai', 'taxa') }, 'Salvo!');
$('#publicar').onclick = () => {
  const pratos = todos('.prato').map(c => { const v = s => c.querySelector(s).value.trim(); return { nome: v('.n'), detalhe: v('.det'), p: Number(v('.p')), g: Number(v('.g')), acabou: c.querySelector('.acabou').checked }; }).filter(p => p.nome);
  if (pratos.some(p => !(p.p > 0 || p.g > 0))) return aviso('Coloque o preço em todos os pratos.');
  const esp = (d.espetinhos || L.espetinhos).map((e, n) => ({ ...e, hoje: $(`#esp [data-n="${n}"]`).checked }));
  if (!pratos.length && !esp.some(e => e.hoje)) return aviso('Escreva pelo menos um prato.');
  const memoria = new Map(salvos().map(p => [p.nome.toLowerCase(), p]));
  pratos.forEach(({ acabou, ...p }) => memoria.set(p.nome.toLowerCase(), p));
  salvar({ doDia: { data: hojeSP(), pratos, acompanhamentos: $('#acomp').value.split('\n').map(s => s.trim()).filter(Boolean) }, espetinhos: esp, pratosSalvos: [...memoria.values()].slice(-100) }, 'Cardápio publicado!');
};
