const L = window.LOJA;
let estado = {}, pedido = [], atual = null;
const bairros = () => estado.bairros?.length ? estado.bairros : L.bairros;
const extras = () => estado.extras || L.extras;
const espetinhos = () => estado.espetinhos || L.espetinhos.map(e => ({ ...e, hoje: false }));
const doDia = () => estado.doDia?.data === hojeSP() ? estado.doDia : null;   // cardápio de ontem não vale
const aberta = () => estado.ok && estado.lojaAberta && doDia();
const taxa = () => Number(bairros().find(b => b.nome === $('#bairro').value)?.taxa || 0);
const subtotal = () => pedido.reduce((s, i) => s + i.preco, 0);
const botao = (attr, txt, fora) => `<button ${attr} ${fora || !aberta() ? 'disabled' : ''}>${fora ? 'Acabou' : txt}</button>`;

async function atualizar() {
  try { estado = await api(); estado.ok = true; } catch { estado = { ok: false }; }
  const dia = doDia();
  $('#status').textContent = !estado.ok ? '⚠️ Sem conexão. Peça pelo ' + L.telefone : aberta() ? '🟢 Aberto! Faça seu pedido' : '🔴 Fechado no momento';
  $('#titulo').textContent = 'Cardápio de ' + diaSemana();
  $('#pratos').innerHTML = dia?.pratos?.length ? dia.pratos.map((p, n) => `<div class="lanche ${p.acabou ? 'fora' : ''}"><div class="info">
      <h3>${esc(p.nome)}</h3><p>${esc(p.detalhe)}</p><p>${esc((dia.acompanhamentos || []).join(', '))}</p>
      <div class="precos">${p.p ? botao(`data-prato="${n}" data-tam="Pequena"`, 'Pequena ' + dinheiro(p.p), p.acabou) : ''}${p.g ? botao(`data-prato="${n}" data-tam="Grande"`, 'Grande ' + dinheiro(p.g), p.acabou) : ''}</div>
    </div></div>`).join('') : '<section>O cardápio de hoje ainda não saiu. Volte daqui a pouco!</section>';
  const tem = dia ? espetinhos().filter(e => e.hoje) : [];
  $('#espetinhos').innerHTML = tem.map(e => `<div class="lanche"><div class="info"><h3>${esc(e.nome)}</h3><span class="preco">${dinheiro(e.preco)}</span>${botao(`data-esp="${esc(e.nome)}"`, 'Adicionar')}</div><img src="img/espetinho.jpg" alt=""></div>`).join('') || '<section>Hoje não tem espetinho.</section>';
  $('#extras').innerHTML = extras().map((x, n) => `<p class="linha">${esc(x.nome)} - <b>${dinheiro(x.preco)}</b> ${botao(`data-extra="${n}" class="sec"`, '+')}</p>`).join('');
  const antes = $('#bairro').value;
  $('#bairro').innerHTML = '<option value="">Selecione</option>' + bairros().map(b => `<option value="${esc(b.nome)}">${esc(b.nome)} - ${dinheiro(b.taxa)}</option>`).join('') + '<option value="Outro bairro">Outro bairro - taxa a combinar</option>';
  $('#bairro').value = antes;
  if (estado.ok && !dia) pedido = [];
  renderPedido();
}
const detalhe = i => [i.sem?.length ? 'Sem: ' + i.sem.join(', ') : '', i.obs ? 'Obs: ' + i.obs : ''].filter(Boolean).join(' | ');
function renderPedido() {
  $('#itens').innerHTML = pedido.map((i, n) => `<li><div><b>${esc(i.nome)}</b> - ${dinheiro(i.preco)}<br><small>${esc(detalhe(i))}</small></div><button class="sec" data-del="${n}" aria-label="Remover">✖</button></li>`).join('') || '<li><small>Nenhum item ainda.</small></li>';
  $('#subtotal').textContent = dinheiro(subtotal());
  $('#taxa').textContent = $('#bairro').value === 'Outro bairro' ? 'a combinar' : dinheiro(taxa());
  $('#total').textContent = dinheiro(subtotal() + taxa());
  $('#contador').textContent = pedido.length;
}
function abrir(item, opcoes) {
  atual = item; $('#itemNome').textContent = item.nome; $('#itemOpcoes').innerHTML = opcoes;
  $('#itemObs').value = ''; $('#dItem').returnValue = ''; $('#dItem').showModal();
}
$('#dItem').addEventListener('close', () => {
  if ($('#dItem').returnValue !== 'ok') return;
  const item = { ...atual, obs: $('#itemObs').value.trim(), sem: [...document.querySelectorAll('.acomp:not(:checked)')].map(c => c.value) };
  if ($('#molho')?.checked) { item.preco += L.molhoFarofa; item.nome += ' com molho e farofa'; }
  pedido.push(item); renderPedido(); aviso('Adicionado!');
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.prato) {
    const p = doDia().pratos[d.prato];
    abrir({ nome: `${p.nome} (${d.tam})`, prato: p.nome, preco: Number(d.tam === 'Pequena' ? p.p : p.g) },
      '<p>Desmarque o que <b>não</b> quer:</p><div class="chips">' + (doDia().acompanhamentos || []).map(a => `<label><input type="checkbox" class="acomp" value="${esc(a)}" checked>${esc(a)}</label>`).join('') + '</div>');
  }
  if (d.esp) {
    const x = espetinhos().find(x => x.nome === d.esp);
    abrir({ nome: x.nome, preco: Number(x.preco) }, `<div class="chips"><label><input type="checkbox" id="molho">Com molho e farofa (+ ${dinheiro(L.molhoFarofa)})</label></div>`);
  }
  if (d.extra) { const x = extras()[d.extra]; pedido.push({ nome: x.nome, preco: Number(x.preco) }); renderPedido(); aviso('Adicionado!'); }
  if (d.del) { pedido.splice(+d.del, 1); renderPedido(); }
});
$('#bairro').onchange = renderPedido;
$('#finalizar').onclick = async () => {
  if (!pedido.length) return aviso('Seu pedido está vazio.');
  if (!$('#bairro').value) { $('#bairro').focus(); return aviso('Selecione o bairro.'); }
  await atualizar();
  if (!aberta()) return aviso('A pensão está fechada no momento.');
  if (pedido.some(i => i.prato && !doDia().pratos.some(p => p.nome === i.prato && !p.acabou))) return aviso('Um prato do pedido acabou. Remova para continuar.');
  const retira = $('#bairro').value === 'Retirar no local';
  $('#campoEndereco').hidden = retira; $('#endereco').required = !retira;
  $('#resumo').textContent = 'Total: ' + $('#total').textContent + ($('#bairro').value === 'Outro bairro' ? ' + entrega a combinar' : '');
  $('#dFim').showModal();
};
$('#fFim').onsubmit = e => {
  e.preventDefault();
  const bairro = $('#bairro').value, total = subtotal() + taxa(), pag = $('#pagamento').value, troco = Number($('#troco').value);
  if (pag === 'Dinheiro' && troco && troco < total) return aviso('O troco precisa ser maior que o total.');
  const msg = [`*NOVO PEDIDO - ${L.nome.toUpperCase()}*`, '',
    ...pedido.map((i, n) => `${n + 1}. *${i.nome}* - ${dinheiro(i.preco)}${detalhe(i) ? '\n   _' + detalhe(i) + '_' : ''}`), '',
    bairro === 'Retirar no local' ? '*Retirada no local*' : `*Entrega (${bairro}):* ${bairro === 'Outro bairro' ? 'a combinar' : dinheiro(taxa())}`,
    `*Total:* ${dinheiro(total)}${bairro === 'Outro bairro' ? ' + entrega' : ''}`, '',
    `*Cliente:* ${$('#nome').value.trim()}`,
    bairro === 'Retirar no local' ? '' : `*Endereço:* ${$('#endereco').value.trim()} ${$('#complemento').value.trim()}`,
    `*Pagamento:* ${pag}${pag === 'Dinheiro' && troco ? ' (troco para ' + dinheiro(troco) + ')' : ''}`].join('\n');
  api({ acao: 'pedido', dados: { valor: total, itens: pedido.map(i => i.nome).join(', '), pagamento: pag } }).catch(() => {});
  const url = `https://wa.me/${L.whatsapp}?text=${encodeURIComponent(msg)}`;
  pedido = []; renderPedido(); $('#dFim').close();
  if (!window.open(url, '_blank')) location.href = url;
};
$('footer').innerHTML = `<p>Feito com carinho para a Pensão da Lú 🧡<br>📞 ${esc(L.telefone)}</p>`;
atualizar(); setInterval(atualizar, 60000);
