// Única parte que conhece a chave do banco. Roda no servidor da Vercel.
// Variáveis de ambiente: JSONBIN_BIN_ID, JSONBIN_KEY, ADMIN_SENHA
const URL_BIN = () => `https://api.jsonbin.io/v3/b/${process.env.JSONBIN_BIN_ID}`;
const texto = (v, n) => String(v ?? '').slice(0, n);

async function ler() {
  const r = await fetch(URL_BIN() + '/latest', { headers: { 'X-Master-Key': process.env.JSONBIN_KEY } });
  if (!r.ok) throw new Error('leitura ' + r.status);
  return (await r.json()).record;
}
async function gravar(d) {
  const r = await fetch(URL_BIN(), { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Master-Key': process.env.JSONBIN_KEY }, body: JSON.stringify(d) });
  if (!r.ok) throw new Error('gravação ' + r.status);
}
const CAMPOS_ADMIN = ['lojaAberta', 'doDia', 'pratosSalvos', 'extras', 'espetinhos', 'bairros'];

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { JSONBIN_BIN_ID, JSONBIN_KEY, ADMIN_SENHA } = process.env;
  if (!JSONBIN_BIN_ID || !JSONBIN_KEY || !ADMIN_SENHA) return res.status(500).json({ erro: 'Servidor sem configuração' });
  const bruta = req.headers['x-senha'];
  const senha = bruta === undefined ? undefined : decodeURIComponent(bruta);
  const admin = senha === ADMIN_SENHA;
  if (senha !== undefined && !admin) return res.status(401).json({ erro: 'Senha incorreta' });
  try {
    if (req.method === 'GET') {
      const d = await ler();
      if (!admin) delete d.historicoPedidos;   // cliente não vê as vendas
      return res.status(200).json(d);
    }
    if (req.method !== 'POST') return res.status(405).end();
    const { acao, dados = {} } = req.body || {};
    const d = await ler();
    if (acao === 'pedido') {
      if (!d.lojaAberta) return res.status(409).json({ erro: 'Loja fechada' });
      (d.historicoPedidos ||= []).push({ data: new Date().toISOString(), valor: Number(dados.valor) || 0, itens: texto(dados.itens, 500), pagamento: texto(dados.pagamento, 20) });
      d.historicoPedidos = d.historicoPedidos.slice(-400);
    } else if (acao === 'avaliacao') {
      const estrelas = Math.round(Number(dados.estrelas));
      if (!(estrelas >= 1 && estrelas <= 5)) return res.status(400).json({ erro: 'Nota inválida' });
      (d.avaliacoes ||= []).push({ estrelas, nome: texto(dados.nome, 40) || 'Cliente', comentario: texto(dados.comentario, 240), data: new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) });
      d.avaliacoes = d.avaliacoes.slice(-100);
    } else if (acao === 'salvar') {
      if (!admin) return res.status(401).json({ erro: 'Senha necessária' });
      for (const c of CAMPOS_ADMIN) if (c in dados) d[c] = dados[c];
    } else return res.status(400).json({ erro: 'Ação inválida' });
    await gravar(d);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ erro: 'Falha no banco de dados' });
  }
};
