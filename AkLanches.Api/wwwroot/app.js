'use strict';

const estado = { sessao: null, tela: 'pedidos', catalogo: {}, pedidos: [], rascunho: [], pedidoId: null };
const chaveSessao = 'ak-lanches-sessao';
const recursos = {
  produtos: { titulo: 'Produtos', singular: 'produto', campos: [['nome', 'Nome'], ['codigo', 'Código'], ['preco', 'Preço (R$)', 'decimal'], ['categoriaId', 'Categoria', 'categoria']] },
  categorias: { titulo: 'Categorias', singular: 'categoria', novoCadastro: 'Nova categoria', campos: [['nome', 'Nome']] },
  adicionais: { titulo: 'Adicionais', singular: 'adicional', campos: [['nome', 'Nome'], ['preco', 'Preço (R$)', 'decimal']] },
  tamanhosbebida: { titulo: 'Tamanhos de bebida', singular: 'tamanho', campos: [['descricao', 'Descrição'], ['acrescimo', 'Acréscimo (R$)', 'decimal']] }
};
const moeda = valor => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0);
const centavos = valor => Math.round(Number(valor || 0) * 100);
const obter = id => document.getElementById(id);
const conteudo = obter('conteudo');
let sequenciaCampo = 0;
let tempoAviso;
let revisaoTela = 0;
let salvandoPedido = false;
let tempoSessao;

function elemento(tag, texto, classe) {
  const novo = document.createElement(tag);
  if (texto !== undefined && texto !== null) novo.textContent = texto;
  if (classe) novo.className = classe;
  return novo;
}

function botao(texto, acao, classe = '') {
  const controle = elemento('button', texto, classe);
  controle.type = 'button';
  controle.addEventListener('click', acao);
  return controle;
}

function informar(mensagem) {
  obter('aviso').textContent = mensagem;
  obter('aviso').hidden = false;
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => { obter('aviso').hidden = true; }, 5000);
}

async function api(caminho, opcoes = {}) {
  const sessaoDaRequisicao = estado.sessao;
  const headers = { ...opcoes.headers };
  if (estado.sessao) headers.Authorization = `Bearer ${estado.sessao.token}`;
  if (opcoes.body !== undefined) headers['Content-Type'] = 'application/json';
  let resposta;
  try {
    resposta = await fetch(`/api/${caminho}`, { ...opcoes, headers, body: opcoes.body === undefined ? undefined : JSON.stringify(opcoes.body) });
  } catch {
    throw new Error('Não foi possível conectar. Confira a conexão e tente novamente.');
  }
  if (resposta.status === 401 && sessaoDaRequisicao && estado.sessao === sessaoDaRequisicao) {
    expirarSessao();
    throw new Error('Sua sessão expirou. Entre novamente.');
  }
  if (!resposta.ok) {
    let detalhe;
    try { detalhe = await resposta.json(); } catch { detalhe = null; }
    const validacoes = detalhe?.errors && Object.values(detalhe.errors).flat().join(' ');
    const mensagem = typeof detalhe === 'string' ? detalhe : detalhe?.mensagem || detalhe?.message || validacoes || detalhe?.title;
    throw new Error(mensagem || (resposta.status === 403 ? 'Seu perfil não permite esta ação.' : `Não foi possível concluir a ação (${resposta.status}).`));
  }
  if (resposta.status === 204) return null;
  const texto = await resposta.text();
  return texto ? JSON.parse(texto) : null;
}

function administrador() { return estado.sessao?.perfil?.toLowerCase() === 'administrador'; }

function guardarSessao() {
  try {
    if (!estado.sessao) {
      sessionStorage.removeItem(chaveSessao);
      return;
    }
    const editor = estado.tela === 'editor';
    sessionStorage.setItem(chaveSessao, JSON.stringify({
      sessao: estado.sessao,
      tela: estado.tela,
      pedidoId: editor ? estado.pedidoId : null,
      rascunho: editor ? estado.rascunho : []
    }));
  } catch {
    // A sessão continua em memória se o navegador bloquear o armazenamento.
  }
}

function expirarSessao() {
  sair();
  obter('erro-login').textContent = 'Sua sessão expirou. Entre novamente.';
}

async function iniciarSessao(sessao, anterior) {
  const restante = Date.parse(sessao.expiraEm) - Date.now();
  if (!Number.isFinite(restante) || restante <= 0) {
    expirarSessao();
    return;
  }
  estado.sessao = sessao;
  clearTimeout(tempoSessao);
  tempoSessao = setTimeout(expirarSessao, restante);
  obter('senha').value = '';
  obter('login').hidden = true;
  obter('aplicacao').hidden = false;
  obter('perfil-cabecalho').textContent = sessao.perfil;
  criarNavegacao();

  const tela = anterior?.tela;
  if (tela === 'editor') {
    await abrirEditor(anterior.pedidoId, Array.isArray(anterior.rascunho) ? anterior.rascunho : null);
  } else if (tela === 'pedidos' || (administrador() && Object.hasOwn(recursos, tela))) {
    await navegar(tela);
  } else if (administrador()) {
    await navegar('gestao');
  } else {
    await abrirEditor();
  }
}

function restaurarSessao() {
  let anterior;
  try {
    anterior = JSON.parse(sessionStorage.getItem(chaveSessao));
  } catch {
    guardarSessao();
  }
  if (anterior?.sessao?.token) return iniciarSessao(anterior.sessao, anterior);
}

function sair() {
  revisaoTela++;
  salvandoPedido = false;
  estado.sessao = null;
  estado.catalogo = {};
  estado.pedidos = [];
  estado.rascunho = [];
  estado.pedidoId = null;
  estado.tela = 'pedidos';
  clearTimeout(tempoSessao);
  guardarSessao();
  marcarMenu(false);
  clearTimeout(tempoAviso);
  obter('aviso').hidden = true;
  obter('erro-login').textContent = '';
  obter('aplicacao').hidden = true;
  obter('login').hidden = false;
  if (obter('dialogo').open) obter('dialogo').close();
  if (obter('comanda-mobile').open) obter('comanda-mobile').close();
  if (obter('opcoes-conta').matches(':popover-open')) obter('opcoes-conta').hidePopover();
  obter('senha').value = '';
  obter('nome').focus();
}

obter('sair').addEventListener('click', sair);
function prepararConta(evento) {
  if (!estado.sessao) return;
  marcarMenu(false);
  const { nome, perfil } = estado.sessao;
  const noCelular = evento.currentTarget.id === 'conta-mobile';
  const mesmoNome = nome.trim().localeCompare(perfil.trim(), 'pt-BR', { sensitivity: 'base' }) === 0;
  const nomeConta = obter('nome-conta-mobile');
  const perfilConta = obter('perfil-conta-mobile');
  nomeConta.textContent = mesmoNome ? perfil : nome;
  perfilConta.textContent = perfil;
  perfilConta.hidden = !noCelular || mesmoNome;
  nomeConta.parentElement.hidden = !noCelular && mesmoNome;
  const posicao = evento.currentTarget.getBoundingClientRect();
  const opcoes = obter('opcoes-conta');
  opcoes.style.setProperty('--topo-conta', `${posicao.bottom + 8}px`);
  opcoes.style.setProperty('--direita-conta', `${Math.max(10, document.documentElement.clientWidth - posicao.right)}px`);
}
obter('conta-mobile').addEventListener('click', prepararConta);
obter('conta-desktop').addEventListener('click', prepararConta);
const consultaDesktop = matchMedia('(min-width: 900px)');
consultaDesktop.addEventListener('change', evento => {
  if (evento.matches && obter('comanda-mobile').open) obter('comanda-mobile').close();
});
obter('comanda-mobile').addEventListener('close', () => {
  if (!estado.sessao || estado.tela !== 'editor') return;
  const destino = consultaDesktop.matches
    ? obter('resumo-pedido').querySelector('[data-editar-item]')
    : obter('rodape-comanda').querySelector('.abrir-comanda');
  (destino || conteudo.querySelector('.escolha-catalogo') || conteudo).focus({ preventScroll: true });
});
function marcarMenu(aberto) {
  document.querySelector('.lateral').classList.toggle('aberto', aberto);
  obter('menu').setAttribute('aria-expanded', String(aberto));
}

obter('menu').addEventListener('click', () => {
  const abrir = obter('menu').getAttribute('aria-expanded') !== 'true';
  marcarMenu(abrir);
  if (abrir) obter('navegacao').querySelector('button')?.focus();
});
obter('fundo-menu').addEventListener('click', () => {
  marcarMenu(false);
  obter('menu').focus();
});
document.addEventListener('keydown', evento => {
  if (evento.key === 'Escape' && !evento.defaultPrevented && obter('menu').getAttribute('aria-expanded') === 'true') {
    marcarMenu(false);
    obter('menu').focus();
  }
});
obter('exibir-senha').addEventListener('click', evento => {
  const senha = obter('senha');
  const exibir = senha.type === 'password';
  senha.type = exibir ? 'text' : 'password';
  evento.currentTarget.setAttribute('aria-pressed', String(exibir));
});

obter('form-login').addEventListener('submit', async evento => {
  evento.preventDefault();
  obter('senha').type = 'password';
  obter('exibir-senha').setAttribute('aria-pressed', 'false');
  const entrar = evento.submitter;
  entrar.disabled = true;
  entrar.textContent = 'Entrando…';
  obter('erro-login').textContent = '';
  try {
    const sessao = await api('autenticacao/login', { method: 'POST', body: { nome: obter('nome').value.trim(), senha: obter('senha').value } });
    await iniciarSessao(sessao);
  } catch (erro) { obter('erro-login').textContent = erro.message; }
  finally { entrar.disabled = false; entrar.textContent = 'Entrar'; }
});

function criarNavegacao() {
  obter('navegacao').replaceChildren();
  if (administrador()) {
    const gestao = botao('Gestão', () => navegar('gestao'));
    gestao.dataset.tela = 'gestao';
    obter('navegacao').append(gestao);
  }
  const novoPedido = botao('Novo pedido', () => {
    if (estado.tela === 'editor') marcarTela('editor');
    else abrirEditor();
  });
  novoPedido.dataset.tela = 'editor';
  obter('navegacao').append(novoPedido);
  const destinos = [['pedidos', 'Pedidos']];
  if (administrador()) {
    destinos.push(...Object.entries(recursos).map(([chave, recurso]) => [chave, recurso.titulo]));
  }
  for (const [chave, titulo] of destinos) {
    const item = botao(titulo, () => navegar(chave));
    item.dataset.tela = chave;
    obter('navegacao').append(item);
  }
}

async function navegar(tela) {
  if (salvandoPedido || (tela === 'gestao' && !administrador())) return;
  if (estado.tela === 'editor' && estado.rascunho.length && !confirm('Descartar a montagem deste pedido?')) return;
  estado.tela = tela;
  estado.rascunho = [];
  guardarSessao();
  revisaoTela++;
  marcarTela(tela);
  if (tela === 'gestao') await mostrarGestao();
  else if (tela === 'pedidos') await mostrarPedidos();
  else await mostrarCatalogo(tela);
  if (estado.sessao && estado.tela === tela) conteudo.querySelector('h1')?.focus({ preventScroll: true });
}

function marcarTela(tela) {
  marcarMenu(false);
  document.querySelectorAll('[data-tela]').forEach(item => {
    if (item.dataset.tela === tela) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  obter('local-atual').textContent = { gestao: 'Gestão', pedidos: 'Pedidos', editor: 'Novo pedido' }[tela] || recursos[tela].titulo;
}

async function mostrarGestao() {
  const hoje = new Date();
  const data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(hoje);
  const atualizar = botao('Atualizar', mostrarGestao, 'atualizar-gestao');
  atualizar.prepend(iconeBalcao('atualizar'));
  tituloPagina('Resumo do dia', 'Visão do caixa · ' + data, atualizar);
  const regiao = elemento('div', null, 'resumo-gestao');
  const carregando = elemento('p', 'Carregando resumo…', 'carregando');
  carregando.setAttribute('role', 'status');
  regiao.append(carregando);
  conteudo.append(regiao);

  try {
    const pedidos = await api('pedidos');
    if (!regiao.isConnected || !administrador()) return;
    const dia = hoje.toDateString();
    const pedidosDoDia = pedidos.filter(pedido => new Date(pedido.dataPedido).toDateString() === dia)
      .sort((primeiro, segundo) => new Date(segundo.dataPedido) - new Date(primeiro.dataPedido) || segundo.id - primeiro.id);
    const total = pedidosDoDia.reduce((soma, pedido) => soma + centavos(pedido.valorTotal), 0);
    const quantidade = pedidosDoDia.length;
    const indicadores = elemento('dl', null, 'indicadores-gestao');
    for (const [rotulo, valor] of [
      ['Total dos pedidos', moeda(total / 100)],
      ['Pedidos registrados', quantidade],
      ['Valor médio por pedido', moeda(quantidade ? total / 100 / quantidade : 0)]
    ]) {
      const painel = elemento('div');
      painel.append(elemento('dt', rotulo), elemento('dd', valor));
      indicadores.append(painel);
    }
    const recentes = elemento('section', null, 'painel lista-gestao recentes-gestao');
    recentes.append(elemento('h2', 'Últimos pedidos de hoje'));
    if (!quantidade) {
      recentes.append(elemento('p', 'Nenhum pedido registrado hoje.', 'secundario'));
    } else {
      const cabecalho = elemento('div', null, 'colunas-recentes');
      cabecalho.setAttribute('aria-hidden', 'true');
      for (const rotulo of ['Pedido', 'Horário', 'Valor']) cabecalho.append(elemento('span', rotulo));
      recentes.append(cabecalho);
      const lista = elemento('ul');
      for (const pedido of pedidosDoDia.slice(0, 5)) {
        const linha = elemento('li');
        const hora = new Date(pedido.dataPedido).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const acao = botao('Ver comanda', () => mostrarDetalhes(pedido.id));
        acao.setAttribute('aria-label', `Ver comanda do pedido #${pedido.id}`);
        linha.append(elemento('strong', `#${pedido.id}`), elemento('span', hora, 'hora-recente'),
          elemento('strong', moeda(pedido.valorTotal), 'valor-recente'), acao);
        lista.append(linha);
      }
      recentes.append(lista);
    }
    regiao.replaceChildren(indicadores, recentes);
  } catch (erro) {
    if (regiao.isConnected && administrador()) mostrarFalha(regiao, erro, mostrarGestao);
  }
}

function tituloPagina(titulo, descricao, acao) {
  conteudo.replaceChildren();
  const cabecalho = elemento('div', null, 'titulo');
  const texto = elemento('div');
  const heading = elemento('h1', titulo);
  heading.tabIndex = -1;
  texto.append(heading);
  if (descricao) texto.append(elemento('p', descricao, 'secundario'));
  cabecalho.append(texto);
  if (acao) cabecalho.append(acao);
  conteudo.append(cabecalho);
}

function mostrarFalha(destino, erro, tentar) {
  const caixa = elemento('div', null, 'estado');
  caixa.setAttribute('role', 'alert');
  caixa.append(elemento('p', erro.message, 'erro'), botao('Tentar novamente', tentar));
  destino.replaceChildren(caixa);
}

async function carregarCatalogos() {
  const entradas = await Promise.all(Object.keys(recursos).map(async chave => [chave, await api(chave)]));
  estado.catalogo = Object.fromEntries(entradas);
}

function criarTabela(cabecalhos) {
  const area = elemento('div', null, 'tabela-area');
  const tabela = elemento('table');
  const linha = elemento('tr');
  for (const cabecalho of cabecalhos) {
    const classe = cabecalho.acoes ? 'coluna-acoes' : cabecalho.numero ? 'numero' : '';
    const celula = elemento('th', cabecalho.texto, classe);
    celula.scope = 'col';
    linha.append(celula);
  }
  const head = elemento('thead');
  head.append(linha);
  const corpo = elemento('tbody');
  tabela.append(head, corpo);
  area.append(tabela);
  return { area, corpo };
}

async function mostrarPedidos() {
  tituloPagina('Pedidos', 'Comandas registradas no balcão.', botao('Novo pedido', () => abrirEditor(), 'principal'));
  const regiao = elemento('section');
  regiao.setAttribute('aria-label', 'Pedidos registrados');
  regiao.append(elemento('p', 'Carregando pedidos…', 'carregando'));
  conteudo.append(regiao);
  try {
    estado.pedidos = await api('pedidos');
    if (estado.tela !== 'pedidos') return;
    regiao.replaceChildren();
    const grade = elemento('div', null, 'grade-pedidos gestao-pedidos');
    const lista = elemento('section', null, 'painel lista-gestao');
    const topo = elemento('div', null, 'cabecalho-painel');
    const totalPedidos = estado.pedidos.length;
    topo.append(elemento('h2', `${totalPedidos} ${totalPedidos === 1 ? 'pedido' : 'pedidos'}`), botao('Atualizar', mostrarPedidos, 'texto'));
    lista.append(topo);
    if (!estado.pedidos.length) lista.append(elemento('p', 'Nenhum pedido registrado. Abra uma nova comanda para começar.', 'vazio'));
    else {
      const { area, corpo } = criarTabela([{ texto: 'Comanda' }, { texto: 'Data' }, { texto: 'Total', numero: true }, { texto: 'Ações', acoes: true }]);
      area.classList.add('lista-comandas');
      for (const pedido of [...estado.pedidos].sort((a, b) => b.id - a.id)) {
        const linha = elemento('tr');
        linha.append(elemento('td', `#${pedido.id}`), elemento('td', formatarData(pedido.dataPedido)), elemento('td', moeda(pedido.valorTotal), 'numero'));
        const acoes = elemento('td', null, 'coluna-acoes');
        const grupo = elemento('div', null, 'acoes acoes-gestao');
        grupo.append(
          botao('Ver comanda', () => mostrarDetalhes(pedido.id), 'texto'),
          botaoComIcone('editar', `Editar pedido #${pedido.id}`, () => abrirEditor(pedido.id)),
          botaoComIcone('remover', `Excluir pedido #${pedido.id}`, () => excluirPedido(pedido.id), 'perigo')
        );
        acoes.append(grupo);
        linha.append(acoes);
        corpo.append(linha);
      }
      lista.append(area);
    }
    const resumo = elemento('aside', null, 'resumo');
    const total = estado.pedidos.reduce((soma, pedido) => soma + centavos(pedido.valorTotal), 0);
    resumo.append(elemento('h2', 'Total registrado'), elemento('p', moeda(total / 100), 'valor'), elemento('p', 'Soma dos pedidos da lista', 'secundario'));
    grade.append(lista, resumo);
    regiao.append(grade);
  } catch (erro) { mostrarFalha(regiao, erro, mostrarPedidos); }
}

function formatarData(valor) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(valor));
}

async function excluirPedido(id) {
  if (!confirm(`Excluir o pedido #${id}? Esta ação não pode ser desfeita.`)) return;
  try { await api(`pedidos/${id}`, { method: 'DELETE' }); informar('Pedido excluído.'); await mostrarPedidos(); }
  catch (erro) { informar(erro.message); }
}

async function mostrarDetalhes(id) {
  const dialogo = obter('dialogo');
  const corpo = obter('dialogo-conteudo');
  corpo.replaceChildren(elemento('p', 'Carregando comanda…'));
  dialogo.showModal();
  try {
    const pedido = await api(`pedidos/${id}`);
    corpo.replaceChildren();
    const topo = elemento('div', null, 'detalhe-titulo');
    topo.append(elemento('h2', `Comanda #${pedido.id}`), botaoComIcone('fechar', 'Fechar comanda', () => dialogo.close(), 'fechar-dialogo'));
    corpo.append(topo, elemento('p', formatarData(pedido.dataPedido), 'secundario'), elemento('p', 'Valores registrados na data do pedido.', 'nota'));
    const itens = elemento('div', null, 'historico');
    for (const item of pedido.itens) {
      const linha = elemento('article');
      linha.append(elemento('h3', `${item.quantidade} × ${item.produtoNome}`), elemento('p', `Preço unitário: ${moeda(item.precoUnitario)}`));
      if (item.tamanhoBebidaId) linha.append(elemento('p', `${item.tamanhoDescricao} · acréscimo unitário ${moeda(item.acrescimoTamanho)}`));
      if (item.adicionais?.length) {
        const lista = elemento('ul');
        item.adicionais.forEach(adicional => lista.append(elemento('li', `${adicional.quantidade} × ${adicional.nome} · ${moeda(adicional.precoUnitario)} cada`)));
        linha.append(lista);
      }
      itens.append(linha);
    }
    corpo.append(itens, linhaTotal('Subtotal', pedido.subtotal), linhaTotal('Desconto', -pedido.valorDesconto), linhaTotal('Total', pedido.valorTotal, 'total'));
  } catch (erro) { corpo.replaceChildren(elemento('p', erro.message, 'erro'), botao('Fechar', () => dialogo.close())); }
}

function linhaTotal(rotulo, valor, classe = '') {
  const linha = elemento('div', null, `linha-total ${classe}`);
  linha.append(elemento('span', rotulo), elemento('span', moeda(valor)));
  return linha;
}

function campo(rotulo, tipo = 'text', valor = '') {
  const grupo = elemento('div');
  const id = `campo-${++sequenciaCampo}`;
  const label = elemento('label', rotulo);
  label.htmlFor = id;
  const input = elemento('input');
  input.id = id;
  input.type = tipo;
  input.value = valor;
  grupo.append(label, input);
  return { grupo, input };
}

function seletor(rotulo, opcoes, valor = '', vazio = 'Selecione') {
  const grupo = elemento('div');
  const id = `campo-${++sequenciaCampo}`;
  const label = elemento('label', rotulo);
  label.htmlFor = id;
  const select = elemento('select');
  select.id = id;
  const inicial = elemento('option', vazio);
  inicial.value = '';
  select.append(inicial);
  opcoes.forEach(opcao => {
    const option = elemento('option', opcao.nome);
    option.value = opcao.id;
    select.append(option);
  });
  // Uma referência removida do catálogo continua visível até ser substituída.
  if (valor && !opcoes.some(opcao => Number(opcao.id) === Number(valor))) {
    const ausente = elemento('option', `Indisponível (#${valor}) — substitua`);
    ausente.value = valor;
    select.append(ausente);
  }
  select.value = valor || '';
  grupo.append(label, select);
  return { grupo, select };
}

function categoriaProduto(produtoId) {
  const produto = estado.catalogo.produtos.find(produto => produto.id === Number(produtoId));
  return estado.catalogo.categorias.find(categoria => categoria.id === produto?.categoriaId)?.nome?.trim().toLocaleLowerCase('pt-BR');
}

async function abrirEditor(id = null, rascunhoSalvo = null) {
  if (salvandoPedido) return;
  estado.filtroCardapio = null;
  estado.comandaAberta = Boolean(id);
  marcarTela('editor');
  const revisaoEditor = ++revisaoTela;
  tituloPagina(id ? `Editar pedido #${id}` : 'Novo pedido', 'Monte a comanda antes de registrar.');
  const regiao = elemento('div');
  regiao.append(elemento('p', 'Carregando cardápio…', 'carregando'));
  conteudo.append(regiao);
  estado.tela = 'editor';
  estado.pedidoId = id;
  estado.rascunho = rascunhoSalvo ?? [];
  if (!id || rascunhoSalvo) guardarSessao();
  try {
    await carregarCatalogos();
    const pedido = id ? await api(`pedidos/${id}`) : null;
    if (revisaoEditor !== revisaoTela || !estado.sessao || estado.tela !== 'editor') return;
    const categoriasComProdutos = estado.catalogo.categorias.filter(categoria =>
      estado.catalogo.produtos.some(produto => produto.categoriaId === categoria.id));
    const primeiraCategoria = categoriasComProdutos.find(categoria => categoria.nome.trim().toLowerCase() === 'lanche') || categoriasComProdutos[0];
    estado.filtroCardapio = primeiraCategoria?.id ?? null;
    estado.pedidoId = id;
    estado.rascunho = rascunhoSalvo ?? (pedido ? pedido.itens.map(item => ({ produtoId: item.produtoId, quantidade: item.quantidade, tamanhoBebidaId: item.tamanhoBebidaId, adicionais: item.adicionais.map(adicional => ({ adicionalId: adicional.adicionalId, quantidade: adicional.quantidade })) })) : []);
    desenharEditor();
  } catch (erro) {
    if (revisaoEditor === revisaoTela && estado.sessao) mostrarFalha(regiao, erro, () => abrirEditor(id, rascunhoSalvo));
  }
}

function iconeBalcao(tipo) {
  const desenhos = {
    lanche: 'M4 12a8 7 0 0 1 16 0H4ZM3 15h18M4 18h16l-1 3H5l-1-3ZM10 9h.01M14 9h.01',
    bebida: 'M6 8h12l-2 13H8L6 8ZM12 8l2-5 4-1M5 8h14',
    editar: 'M4 20l4-.8L20 7l-3-3L5 16l-1 4ZM15 6l3 3',
    remover: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7',
    fechar: 'm6 6 12 12M18 6 6 18',
    atualizar: 'M20 11a8 8 0 1 0-.7 5M20 4v7h-7',
    expandir: 'm5 15 7-7 7 7'
  };
  if (!Object.hasOwn(desenhos, tipo)) return null;
  const namespace = 'http://www.w3.org/2000/svg';
  const icone = document.createElementNS(namespace, 'svg');
  const desenho = document.createElementNS(namespace, 'path');
  icone.setAttribute('viewBox', '0 0 24 24');
  icone.setAttribute('aria-hidden', 'true');
  desenho.setAttribute('d', desenhos[tipo]);
  icone.append(desenho);
  return icone;
}

function botaoComIcone(tipo, rotulo, acao, classe = '') {
  const controle = botao('', acao, `acao-item-resumo ${classe}`.trim());
  controle.setAttribute('aria-label', rotulo);
  controle.title = rotulo;
  controle.append(iconeBalcao(tipo));
  return controle;
}

function desenharCardapioPedido() {
  const painel = elemento('section', null, 'cardapio-pedido');
  painel.setAttribute('aria-label', 'Cardápio');
  const grade = elemento('div', null, 'escolhas-catalogo');
  const filtros = elemento('div', null, 'acoes filtros-cardapio');
  filtros.setAttribute('role', 'group');
  filtros.setAttribute('aria-label', 'Categorias do cardápio');
  const ids = new Set(estado.catalogo.produtos.map(produto => produto.categoriaId));
  const categorias = estado.catalogo.categorias.filter(categoria => ids.has(categoria.id));
  for (const categoria of categorias) {
    const tipo = categoria.nome.trim().toLowerCase();
    const rotulos = { lanche: 'Lanches', bebida: 'Bebidas' };
    const filtro = botao(rotulos[tipo] || categoria.nome, () => {
      estado.filtroCardapio = categoria.id;
      desenharEditor();
      conteudo.querySelector('.filtros-cardapio [aria-pressed=true]')?.focus({ preventScroll: true });
    });
    const icone = iconeBalcao(tipo);
    if (icone) filtro.prepend(icone);
    filtro.setAttribute('aria-pressed', String((estado.filtroCardapio ?? null) === categoria.id));
    filtros.append(filtro);
  }
  painel.append(filtros);
  const produtos = estado.catalogo.produtos.filter(produto => estado.filtroCardapio == null || produto.categoriaId === estado.filtroCardapio);
  for (const produto of produtos) {
    const categoria = categoriaProduto(produto.id);
    const temOpcoes = (categoria === 'lanche' && estado.catalogo.adicionais.length > 0) ||
      (categoria === 'bebida' && estado.catalogo.tamanhosbebida.length > 0);
    const adicionar = botao('', () => escolherOpcoesProduto(produto, categoria), 'escolha-catalogo');
    const foto = fotoCatalogo(produto.nome, fotosProdutos);
    adicionar.dataset.produtoId = produto.id;
    adicionar.classList.toggle('com-foto', Boolean(foto));
    if (foto) adicionar.append(foto);
    const dados = elemento('span', null, 'dados-produto');
    dados.append(elemento('strong', produto.nome), elemento('span', moeda(produto.preco)), elemento('span', 'Adicionar', 'acao-produto'));
    dados.append(elemento('small', 'Código ' + produto.codigo));
    dados.append(elemento('small', temOpcoes ? (categoria === 'lanche' ? 'Quantidade e adicionais' : 'Quantidade e tamanho') : 'Escolher quantidade'));
    adicionar.append(dados);
    adicionar.setAttribute('aria-label', 'Escolher opções de ' + produto.nome + ', código ' + produto.codigo);
    adicionar.setAttribute('aria-haspopup', 'dialog');
    grade.append(adicionar);
  }
  if (!estado.catalogo.produtos.length) {
    painel.append(elemento('p', 'O cardápio está vazio. Cadastre produtos para montar pedidos.', 'vazio'));
  } else {
    painel.append(grade);
  }
  return painel;
}

function incluirProdutoNaComanda(produto, quantidade, tamanhoBebidaId, adicionais) {
  const item = { produtoId: produto.id, quantidade, tamanhoBebidaId, adicionais };
  const linhaVazia = estado.rascunho.findIndex(linha => !linha.produtoId);
  if (linhaVazia >= 0) estado.rascunho[linhaVazia] = item;
  else estado.rascunho.push(item);
  desenharEditor();
  conteudo.querySelector(`[data-produto-id="${produto.id}"]`)?.focus({ preventScroll: true });
  obter('estado-comanda').textContent = produto.nome + ' adicionado à comanda.';
}

function criarControleQuantidade(rotulo, inicial, minimo, maximo) {
  const grupo = elemento('div', null, 'controle-quantidade');
  const input = elemento('input');
  input.type = 'number';
  input.inputMode = 'numeric';
  input.value = inicial;
  input.min = minimo;
  input.max = maximo;
  input.required = true;
  input.setAttribute('aria-label', rotulo);

  const diminuir = botao('−', () => alterar(-1));
  diminuir.setAttribute('aria-label', 'Diminuir ' + rotulo.toLowerCase());
  const aumentar = botao('+', () => alterar(1));
  aumentar.setAttribute('aria-label', 'Aumentar ' + rotulo.toLowerCase());
  function alterar(passo) {
    const atual = Number.isInteger(input.valueAsNumber) ? input.valueAsNumber : minimo;
    input.value = Math.min(maximo, Math.max(minimo, atual + passo));
  }
  grupo.append(diminuir, input, aumentar);
  return { grupo, input };
}

function escolherOpcoesProduto(produto, categoria, indice = null) {
  const dialogo = obter('dialogo');
  const item = indice === null ? null : estado.rascunho[indice];
  const cabecalho = elemento('div', null, 'detalhe-titulo cabecalho-opcoes-produto');
  const titulo = elemento('h2', item ? 'Editar ' + produto.nome : produto.nome);
  titulo.id = 'titulo-opcoes-produto';
  titulo.tabIndex = -1;
  titulo.setAttribute('autofocus', '');
  cabecalho.append(titulo, botao('Cancelar', () => dialogo.close(), 'texto cancelar-opcoes'));
  const formulario = elemento('form', null, 'opcoes-produto');
  const campos = elemento('div', null, 'campos-opcoes-produto');
  const quantidade = criarControleQuantidade('Quantidade de ' + produto.nome, item?.quantidade ?? 1, 1, 1000);
  const linhaQuantidade = elemento('div', null, 'opcao-produto quantidade-produto');
  linhaQuantidade.append(elemento('strong', 'Quantidade'), quantidade.grupo);
  campos.append(linhaQuantidade);
  const grupo = elemento('fieldset');
  const lanche = categoria === 'lanche';
  grupo.append(elemento('legend', lanche ? 'Adicionais (opcional)' : 'Tamanho'));
  const extras = [];
  const opcoes = lanche
    ? estado.catalogo.adicionais
    : categoria === 'bebida' && estado.catalogo.tamanhosbebida.length
      ? [{ id: '', descricao: 'Sem tamanho', acrescimo: 0 }, ...estado.catalogo.tamanhosbebida]
      : [];

  if (lanche && opcoes.length) {
    grupo.append(elemento('p', 'Informe o total de cada adicional para os lanches desta linha.', 'secundario'));
  }

  for (const opcao of opcoes) {
    const escolha = elemento(lanche ? 'div' : 'label', null, lanche ? 'opcao-produto opcao-adicional' : 'opcao-produto');
    if (lanche) {
      const foto = fotoCatalogo(opcao.nome, fotosAdicionais);
      if (foto) escolha.append(foto);
      const descricao = elemento('span', null, 'descricao-adicional');
      descricao.append(elemento('strong', opcao.nome), elemento('small', '+' + moeda(opcao.preco) + ' por unidade'));
      const quantidadeAtual = item?.adicionais.find(adicional => adicional.adicionalId === opcao.id)?.quantidade ?? 0;
      const controle = criarControleQuantidade('Quantidade de ' + opcao.nome, quantidadeAtual, 0, 10000);
      extras.push({ id: opcao.id, input: controle.input });
      escolha.append(descricao, controle.grupo);
    } else {
      const controle = elemento('input');
      controle.type = 'radio';
      controle.name = 'tamanho';
      controle.value = opcao.id;
      controle.checked = opcao.id === (item?.tamanhoBebidaId ?? '');
      escolha.append(controle, elemento('span', opcao.descricao));
      if (opcao.id !== '') escolha.append(elemento('strong', '+' + moeda(opcao.acrescimo)));
    }
    grupo.append(escolha);
  }

  const adicionar = elemento('button', item ? 'Salvar item' : 'Adicionar à comanda', 'principal');
  adicionar.type = 'submit';
  if (opcoes.length) campos.append(grupo);
  const rodape = elemento('div', null, 'rodape-opcoes-produto');
  const erro = elemento('p', '', 'erro');
  erro.setAttribute('role', 'alert');
  rodape.append(erro, adicionar);
  formulario.append(campos, rodape);
  formulario.addEventListener('submit', evento => {
    evento.preventDefault();
    const dados = new FormData(formulario);
    const unidades = quantidade.input.valueAsNumber;
    const adicionais = extras.filter(extra => extra.input.valueAsNumber > 0)
      .map(extra => ({ adicionalId: extra.id, quantidade: extra.input.valueAsNumber }));
    const totalAdicionais = adicionais.reduce((soma, adicional) => soma + adicional.quantidade, 0);
    if (totalAdicionais > unidades * 10) {
      erro.textContent = 'O limite é de 10 adicionais por unidade de lanche.';
      return;
    }
    dialogo.close();
    const tamanho = Number(dados.get('tamanho')) || null;
    if (item) {
      Object.assign(item, { quantidade: unidades, tamanhoBebidaId: tamanho, adicionais });
      desenharEditor();
      const resumo = obter('comanda-mobile').open ? obter('itens-comanda-mobile') : obter('resumo-pedido');
      resumo.querySelector(`[data-editar-item="${indice}"]`)?.focus({ preventScroll: true });
      obter('estado-comanda').textContent = produto.nome + ' atualizado.';
    } else {
      incluirProdutoNaComanda(produto, unidades, tamanho, adicionais);
    }
  });
  obter('dialogo-conteudo').replaceChildren(cabecalho, formulario);
  dialogo.setAttribute('aria-labelledby', titulo.id);
  dialogo.addEventListener('close', () => dialogo.removeAttribute('aria-labelledby'), { once: true });
  dialogo.showModal();
}

function desenharEditor() {
  tituloPagina(estado.pedidoId ? `Editar pedido #${estado.pedidoId}` : 'Novo pedido');
  const grade = elemento('div', null, 'editor-balcao');
  const formulario = elemento('form');
  formulario.id = 'form-pedido';
  if (estado.pedidoId) formulario.append(elemento('p', 'Ao salvar, todos os itens serão recalculados com os preços atuais do cardápio. A data original será mantida.', 'nota'));
  formulario.append(desenharCardapioPedido());
  const revisao = elemento('details', null, 'revisao-comanda');
  revisao.id = 'revisao-comanda';
  revisao.open = estado.comandaAberta;
  revisao.addEventListener('toggle', () => {
    if (revisao.isConnected) estado.comandaAberta = revisao.open;
  });
  revisao.append(elemento('summary', 'Itens da comanda'));
  const linhas = elemento('div');
  estado.rascunho.forEach((item, indice) => linhas.append(desenharLinha(item, indice)));
  if (!estado.rascunho.length) linhas.append(elemento('p', 'A comanda está vazia. Adicione um produto.', 'vazio'));
  revisao.append(linhas);
  const rodape = elemento('div', null, 'rodape-editor');
  rodape.append(botao('Adicionar produto', () => {
    estado.rascunho.push({ produtoId: '', quantidade: 1, tamanhoBebidaId: null, adicionais: [] });
    desenharEditor();
    document.querySelectorAll('.campos-linha select')[estado.rascunho.length - 1]?.focus();
  }), botao('Cancelar', () => { estado.rascunho = []; navegar('pedidos'); }, 'texto'));
  revisao.append(rodape);
  formulario.append(revisao);
  const erro = elemento('p', '', 'erro');
  erro.id = 'erro-pedido';
  erro.setAttribute('role', 'alert');
  formulario.append(erro);
  formulario.addEventListener('invalid', () => {
    revisao.open = true;
    estado.comandaAberta = true;
  }, true);
  formulario.addEventListener('submit', salvarPedido);
  const resumo = elemento('aside', null, 'resumo');
  resumo.id = 'resumo-pedido';
  const painelComanda = elemento('section', null, 'painel-comanda');
  painelComanda.setAttribute('aria-label', 'Comanda e finalização');
  const pagamento = elemento('div', null, 'pagamento-comanda');
  pagamento.id = 'pagamento-comanda';
  painelComanda.append(resumo, pagamento);
  const rodapeComanda = elemento('footer');
  rodapeComanda.id = 'rodape-comanda';
  const estadoComanda = elemento('p', '', 'somente-leitor');
  estadoComanda.id = 'estado-comanda';
  estadoComanda.setAttribute('role', 'status');
  const areaCardapio = elemento('div', null, 'area-cardapio');
  areaCardapio.append(formulario, rodapeComanda);
  grade.append(areaCardapio, painelComanda, estadoComanda);
  conteudo.append(grade);
  atualizarEstimativa();
}

const fotosProdutos = {
  'x-burguer': ['lanches-recortes', 0],
  'x-salada': ['lanches-recortes', 1],
  'x-bacon': ['lanches-recortes', 2],
  'x-egg': ['novos-lanches', 0, 1],
  'x-frango': ['novos-lanches', 1, 1],
  'x-calabresa': ['novos-lanches', 2, 1],
  'coca-cola': ['bebidas-classicas', 1, 1],
  'suco de laranja': ['bebidas-classicas', 2, 1],
  'suco natural': ['bebidas-classicas', 2, 1],
  'agua mineral': ['bebidas-classicas', 0, 1],
  'sprite': ['novas-bebidas', 0, 1],
  'guarana antarctica': ['novas-bebidas', 1, 1],
  'fanta uva': ['fanta-uva', 0, 1, 1]
};

const fotosAdicionais = {
  'queijo extra': ['adicionais', 0],
  'bacon extra': ['adicionais', 1],
  'hamburguer extra': ['adicionais', 2],
  'ovo extra': ['ovo-extra', 0, 1, 1]
};

function fotoCatalogo(nome, fotos) {
  const imagem = elemento('span', null, 'foto-catalogo');
  imagem.setAttribute('aria-hidden', 'true');
  const chave = nome.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!Object.hasOwn(fotos, chave)) return null;

  const [arquivo, posicao, linhas = 2, colunas = 3] = fotos[chave];
  const recorte = arquivo === 'lanches-recortes' || linhas === 1;
  imagem.classList.toggle('foto-recortada', recorte);
  imagem.style.backgroundImage = 'url(ak-' + arquivo + '.png)';
  imagem.style.backgroundSize = (colunas * 100) + '% ' + (recorte ? 100 : linhas * 100) + '%';
  const horizontal = colunas === 1 ? 50 : (posicao % colunas) * 100 / (colunas - 1);
  const vertical = linhas === 1 ? 50 : Math.floor(posicao / colunas) * 100 / (linhas - 1);
  imagem.style.backgroundPosition = horizontal + '% ' + vertical + '%';
  return imagem;
}

function seletorComFotos(grupo, registros, fotos, titulo) {
  const dialogo = obter('dialogo');
  const corpo = obter('dialogo-conteudo');
  const abrir = botao(titulo, () => {
    let selecionou = false;
    const cabecalho = elemento('div', null, 'detalhe-titulo');
    const heading = elemento('h2', titulo);
    heading.id = 'titulo-escolha-catalogo';
    cabecalho.append(heading, botaoComIcone('fechar', 'Fechar seleção', () => dialogo.close(), 'fechar-dialogo'));
    const grade = elemento('div', null, 'escolhas-catalogo');
    for (const registro of registros) {
      const escolher = botao('', () => {
        const indice = [...document.querySelectorAll('#form-pedido select')].indexOf(grupo.select);
        selecionou = true;
        grupo.select.value = registro.id;
        dialogo.close();
        grupo.select.dispatchEvent(new Event('change', { bubbles: true }));
        document.querySelectorAll('#form-pedido select')[indice]?.focus();
      }, 'escolha-catalogo');
      const imagem = fotoCatalogo(registro.nome, fotos);
      if (imagem) escolher.append(imagem);
      escolher.append(elemento('strong', registro.nome), elemento('span', moeda(registro.preco)));
      grade.append(escolher);
    }
    if (!registros.length) grade.append(elemento('p', 'Nenhum cadastro disponível.'));
    corpo.replaceChildren(cabecalho, grade);
    dialogo.setAttribute('aria-labelledby', heading.id);
    dialogo.addEventListener('close', () => {
      dialogo.removeAttribute('aria-labelledby');
      if (!selecionou && abrir.isConnected) abrir.focus();
    }, { once: true });
    dialogo.showModal();
  }, 'texto abrir-catalogo');
  abrir.setAttribute('aria-haspopup', 'dialog');
  grupo.grupo.append(abrir);
}

function desenharLinha(item, indice) {
  const linha = elemento('section', null, 'linha-pedido');
  const topo = elemento('div', null, 'cabecalho-painel');
  topo.append(elemento('h2', `Produto ${indice + 1}`), botao('Remover', () => { estado.rascunho.splice(indice, 1); desenharEditor(); }, 'texto perigo'));
  linha.append(topo);
  const campos = elemento('div', null, 'campos-linha');
  const produto = seletor('Produto', estado.catalogo.produtos.map(produto => ({ id: produto.id, nome: `${produto.nome} · ${moeda(produto.preco)}` })), item.produtoId);
  produto.select.required = true;
  seletorComFotos(produto, estado.catalogo.produtos, fotosProdutos, 'Abrir cardápio');
  produto.select.addEventListener('change', () => {
    item.produtoId = Number(produto.select.value);
    item.adicionais = [];
    item.tamanhoBebidaId = null;
    desenharEditor();
  });
  const quantidade = campo('Quantidade', 'number', item.quantidade);
  quantidade.input.required = true;
  quantidade.input.min = '1';
  quantidade.input.max = '1000';
  quantidade.input.step = '1';
  quantidade.input.addEventListener('input', () => { item.quantidade = Number(quantidade.input.value); atualizarEstimativa(); });
  campos.append(produto.grupo, quantidade.grupo);
  const categoria = categoriaProduto(item.produtoId);
  if (categoria === 'bebida') {
    const tamanho = seletor('Tamanho', estado.catalogo.tamanhosbebida.map(tamanho => ({ id: tamanho.id, nome: `${tamanho.descricao} · +${moeda(tamanho.acrescimo)}` })), item.tamanhoBebidaId, 'Sem tamanho');
    tamanho.select.addEventListener('change', () => { item.tamanhoBebidaId = Number(tamanho.select.value) || null; atualizarEstimativa(); });
    campos.append(tamanho.grupo);
  }
  linha.append(campos);
  if (categoria === 'lanche') {
    const adicionais = elemento('div', null, 'adicionais');
    adicionais.append(elemento('h3', 'Adicionais'), elemento('p', 'A quantidade vale para toda esta linha. Limite: 10 adicionais por unidade de lanche.'));
    item.adicionais.forEach((adicional, posicao) => {
      const linhaAdicional = elemento('div', null, 'adicional');
      const escolha = seletor('Adicional', estado.catalogo.adicionais.map(opcao => ({ id: opcao.id, nome: `${opcao.nome} · ${moeda(opcao.preco)}` })), adicional.adicionalId);
      escolha.select.required = true;
      seletorComFotos(escolha, estado.catalogo.adicionais, fotosAdicionais, 'Ver adicionais');
      escolha.select.addEventListener('change', () => { adicional.adicionalId = Number(escolha.select.value); atualizarEstimativa(); });
      const quantidadeAdicional = campo('Quantidade total', 'number', adicional.quantidade);
      quantidadeAdicional.input.required = true;
      quantidadeAdicional.input.min = '1';
      quantidadeAdicional.input.step = '1';
      quantidadeAdicional.input.addEventListener('input', () => { adicional.quantidade = Number(quantidadeAdicional.input.value); atualizarEstimativa(); });
      linhaAdicional.append(escolha.grupo, quantidadeAdicional.grupo, botao('Remover adicional', () => { item.adicionais.splice(posicao, 1); desenharEditor(); }, 'texto'));
      adicionais.append(linhaAdicional);
    });
    adicionais.append(botao('Adicionar extra', () => { item.adicionais.push({ adicionalId: '', quantidade: 1 }); desenharEditor(); }));
    linha.append(adicionais);
  }
  return linha;
}

function subtotalItem(item, produto) {
  const tamanho = estado.catalogo.tamanhosbebida.find(tamanho => tamanho.id === Number(item.tamanhoBebidaId));
  let subtotal = (centavos(produto?.preco) + centavos(tamanho?.acrescimo)) * (item.quantidade || 0);
  for (const adicional of item.adicionais) {
    const opcao = estado.catalogo.adicionais.find(opcao => opcao.id === Number(adicional.adicionalId));
    subtotal += centavos(opcao?.preco) * (adicional.quantidade || 0);
  }
  return subtotal;
}

function calcularEstimativa() {
  const subtotal = estado.rascunho.reduce((soma, item) => {
    const produto = estado.catalogo.produtos.find(produto => produto.id === Number(item.produtoId));
    return soma + subtotalItem(item, produto);
  }, 0);
  const desconto = subtotal >= 3000 ? Math.round(subtotal * 0.1) : 0;
  return { subtotal, desconto, total: subtotal - desconto };
}

function montarItensResumo(destino) {
  const lista = elemento('ul', null, 'linhas-resumo');
  estado.rascunho.forEach((item, indice) => {
    const produto = estado.catalogo.produtos.find(produto => produto.id === Number(item.produtoId));
    if (!produto) return;
    const linha = elemento('li', null, 'item-resumo');
    const nome = elemento('span', null, 'produto-resumo');
    const foto = fotoCatalogo(produto.nome, fotosProdutos);
    if (foto) nome.append(foto);
    const descricao = elemento('span');
    descricao.append(elemento('strong', produto.nome));
    const tamanho = estado.catalogo.tamanhosbebida.find(tamanho => tamanho.id === item.tamanhoBebidaId);
    if (tamanho) descricao.append(elemento('small', tamanho.descricao));
    nome.append(descricao);
    const quantidade = elemento('span', null, 'quantidade-resumo');
    const alterar = (rotulo, passo, acao) => {
      const controle = botao(rotulo, () => {
        item.quantidade = Math.min(1000, Math.max(1, (item.quantidade || 0) + passo));
        document.querySelectorAll('.campos-linha input')[indice].value = item.quantidade;
        atualizarEstimativa();
        const linhaAtual = destino.querySelectorAll('.item-resumo')[indiceVisivel];
        (linhaAtual?.querySelector(`[data-passo="${passo}"]:not(:disabled)`) ||
          linhaAtual?.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
      });
      controle.dataset.passo = passo;
      controle.setAttribute('aria-label', acao + ' ' + produto.nome);
      controle.disabled = passo < 0 ? item.quantidade <= 1 : item.quantidade >= 1000;
      return controle;
    };
    const indiceVisivel = lista.children.length;
    quantidade.append(alterar('−', -1, 'Diminuir quantidade de'), elemento('strong', item.quantidade), alterar('+', 1, 'Aumentar quantidade de'));
    const acoes = elemento('div', null, 'acoes-item-resumo');
    const editar = botao('', () => escolherOpcoesProduto(produto, categoriaProduto(produto.id), indice), 'acao-item-resumo');
    editar.setAttribute('aria-label', 'Editar ' + produto.nome);
    editar.setAttribute('aria-haspopup', 'dialog');
    editar.dataset.editarItem = indice;
    editar.append(iconeBalcao('editar'));
    const remover = botao('', () => {
      estado.rascunho.splice(indice, 1);
      desenharEditor();
      const resumo = obter('comanda-mobile').open ? obter('itens-comanda-mobile') : obter('resumo-pedido');
      const botoes = resumo.querySelectorAll('[data-editar-item]');
      const alternativa = obter('comanda-mobile').open
        ? obter('comanda-mobile').querySelector('button')
        : conteudo.querySelector('.escolha-catalogo') || conteudo;
      (botoes[Math.min(indiceVisivel, botoes.length - 1)] || alternativa).focus({ preventScroll: true });
      obter('estado-comanda').textContent = produto.nome + ' removido da comanda.';
    }, 'acao-item-resumo perigo');
    remover.setAttribute('aria-label', 'Remover ' + produto.nome + ' da comanda');
    remover.append(iconeBalcao('remover'));
    acoes.append(editar, remover);
    linha.append(nome, quantidade, elemento('strong', moeda(subtotalItem(item, produto) / 100), 'preco-resumo'), acoes);
    lista.append(linha);
  });
  return lista.children.length ? lista : elemento('p', 'A comanda está vazia.', 'linhas-resumo');
}

function atualizarComandaMobile(valores) {
  const lista = obter('itens-comanda-mobile');
  lista.replaceChildren(montarItensResumo(lista));
  obter('total-comanda-mobile').replaceChildren(...linhasTotalComanda(valores));
}

function linhasTotalComanda(valores) {
  const linhas = [];
  if (valores.desconto) {
    linhas.push(
      linhaTotal('Subtotal', valores.subtotal / 100, 'subtotal-comanda'),
      linhaTotal('Desconto de 10%', -valores.desconto / 100, 'desconto-comanda')
    );
  }
  linhas.push(linhaTotal('Total estimado', valores.total / 100, 'total'));
  return linhas;
}

function atualizarEstimativa() {
  if (salvandoPedido) return;
  guardarSessao();
  const resumo = obter('resumo-pedido');
  const valores = calcularEstimativa();
  const quantidade = estado.rascunho.reduce((total, item) => total + (item.produtoId ? item.quantidade || 0 : 0), 0);
  const itens = elemento('div', null, 'itens-resumo');
  const titulo = elemento('h2', 'Comanda', 'titulo-resumo');
  const temProduto = estado.rascunho.some(item => item.produtoId);
  const contagem = quantidade === 1 ? '1 item na comanda' : `${quantidade} itens na comanda`;
  const conferir = temProduto ? botao('', () => {
    atualizarComandaMobile(calcularEstimativa());
    obter('comanda-mobile').showModal();
  }, 'comanda-recolhida abrir-comanda') : elemento('div', null, 'comanda-recolhida');
  const total = moeda(valores.total / 100);
  conferir.append(
    elemento('span', temProduto ? contagem : 'Comanda vazia'),
    elemento('strong', total)
  );
  if (temProduto) {
    conferir.setAttribute('aria-label', `Ver comanda, ${contagem}, total estimado ${total}`);
    conferir.setAttribute('aria-haspopup', 'dialog');
    conferir.setAttribute('aria-controls', 'comanda-mobile');
    conferir.append(iconeBalcao('expandir'));
  }
  itens.append(montarItensResumo(resumo));
  const totais = elemento('div', null, 'totais-comanda');
  totais.append(...linhasTotalComanda(valores));
  const salvar = elemento('button', estado.pedidoId ? 'Salvar alterações' : 'Finalizar pedido', 'principal');
  salvar.type = 'submit';
  salvar.disabled = !temProduto;
  salvar.setAttribute('form', 'form-pedido');
  resumo.replaceChildren(titulo, itens);
  obter('pagamento-comanda').replaceChildren(totais, salvar);
  obter('rodape-comanda').replaceChildren(conferir);
  if (obter('comanda-mobile').open) atualizarComandaMobile(valores);
}

function validarRascunho() {
  if (!estado.rascunho.length) throw new Error('Adicione pelo menos um produto.');
  for (const item of estado.rascunho) {
    if (!estado.catalogo.produtos.some(produto => produto.id === Number(item.produtoId))) throw new Error('Selecione um produto disponível em cada linha.');
    if (!Number.isInteger(item.quantidade) || item.quantidade < 1) throw new Error('Informe uma quantidade inteira maior que zero.');
    if (item.tamanhoBebidaId && !estado.catalogo.tamanhosbebida.some(tamanho => tamanho.id === item.tamanhoBebidaId)) throw new Error('Substitua o tamanho indisponível.');
    const ids = new Set();
    let quantidadeAdicionais = 0;
    for (const adicional of item.adicionais) {
      if (!estado.catalogo.adicionais.some(opcao => opcao.id === Number(adicional.adicionalId))) throw new Error('Selecione um adicional disponível.');
      if (!Number.isInteger(adicional.quantidade) || adicional.quantidade < 1) throw new Error('A quantidade de adicionais deve ser um inteiro maior que zero.');
      if (ids.has(adicional.adicionalId)) throw new Error('Use uma única linha para cada adicional e ajuste sua quantidade.');
      ids.add(adicional.adicionalId);
      quantidadeAdicionais += adicional.quantidade;
    }
    if (quantidadeAdicionais > item.quantidade * 10) throw new Error('O limite é de 10 adicionais por unidade de lanche.');
  }
}

async function salvarPedido(evento) {
  evento.preventDefault();
  if (salvandoPedido) return;
  const salvar = evento.submitter;
  const sessaoDoPedido = estado.sessao;
  obter('erro-pedido').textContent = '';
  try {
    validarRascunho();
    salvandoPedido = true;
    document.querySelectorAll('#form-pedido input, #form-pedido select, #form-pedido button, .painel-comanda button, #rodape-comanda button').forEach(controle => { controle.disabled = true; });
    if (salvar) salvar.textContent = 'Salvando…';
    const editando = estado.pedidoId !== null;
    const pedido = await api(editando ? `pedidos/${estado.pedidoId}` : 'pedidos', { method: editando ? 'PUT' : 'POST', body: { itens: estado.rascunho } });
    if (estado.sessao !== sessaoDoPedido) return;
    estado.rascunho = [];
    salvandoPedido = false;
    await navegar('pedidos');
    informar(editando ? 'Pedido atualizado com os preços atuais.' : 'Pedido registrado.');
    if (pedido?.id) await mostrarDetalhes(pedido.id);
  } catch (erro) {
    if (estado.sessao !== sessaoDoPedido) return;
    salvandoPedido = false;
    document.querySelectorAll('#form-pedido input, #form-pedido select, #form-pedido button, .painel-comanda button, #rodape-comanda button').forEach(controle => { controle.disabled = false; });
    if (obter('erro-pedido')) { obter('erro-pedido').textContent = erro.message; obter('erro-pedido').scrollIntoView({ block: 'nearest' }); }
    else if (estado.sessao) informar(erro.message);
    if (salvar) { salvar.disabled = false; salvar.textContent = estado.pedidoId ? 'Salvar alterações' : 'Finalizar pedido'; }
  }
}

async function mostrarCatalogo(chave) {
  const recurso = recursos[chave];
  tituloPagina(recurso.titulo, administrador() ? 'Mantenha o cardápio usado nos próximos pedidos.' : 'Cardápio disponível para consulta. Alterações são exclusivas do administrador.');
  const regiao = elemento('div');
  regiao.append(elemento('p', 'Carregando catálogo…', 'carregando'));
  conteudo.append(regiao);
  try {
    await carregarCatalogos();
    if (estado.tela !== chave) return;
    desenharCatalogo(chave, regiao);
  } catch (erro) { mostrarFalha(regiao, erro, () => mostrarCatalogo(chave)); }
}

function desenharCatalogo(chave, regiao) {
  regiao.replaceChildren();
  const recurso = recursos[chave];
  const fotos = chave === 'produtos' ? fotosProdutos : chave === 'adicionais' ? fotosAdicionais : null;
  const grade = elemento('div', null, administrador() ? 'catalogo-grade gestao-catalogo' : '');
  const lista = elemento('section', null, 'painel lista-gestao');
  const topo = elemento('div', null, 'cabecalho-painel');
  const totalCadastros = estado.catalogo[chave].length;
  const acoesLista = elemento('div', null, 'acoes');
  acoesLista.append(botao('Atualizar', () => mostrarCatalogo(chave), 'texto'));
  if (administrador()) acoesLista.append(botao(recurso.novoCadastro ?? `Novo ${recurso.singular}`, () => abrirFormulario(), 'principal atalho-cadastro'));
  topo.append(elemento('h2', `${totalCadastros} ${totalCadastros === 1 ? 'cadastro' : 'cadastros'}`), acoesLista);
  lista.append(topo);
  const filtro = campo(`Buscar ${recurso.singular}`);
  filtro.grupo.className = 'filtro';
  filtro.input.type = 'search';
  lista.append(filtro.grupo);
  const resultados = elemento('div');
  lista.append(resultados);
  let formulario;
  function abrirFormulario(registro = null, acionador = null) {
    if (window.matchMedia('(max-width: 1050px)').matches) {
      const dialogo = obter('dialogo');
      const cadastro = criarFormularioCatalogo(chave, registro, () => dialogo.close());
      const titulo = cadastro.querySelector('h2');
      titulo.id = 'titulo-cadastro-dialogo';
      obter('dialogo-conteudo').replaceChildren(cadastro);
      dialogo.setAttribute('aria-labelledby', titulo.id);
      dialogo.addEventListener('close', () => dialogo.removeAttribute('aria-labelledby'), { once: true });
      dialogo.showModal();
      return;
    }
    const anterior = formulario;
    formulario = criarFormularioCatalogo(chave, registro, () => {
      const anterior = formulario;
      formulario = criarFormularioCatalogo(chave);
      anterior.replaceWith(formulario);
      acionador?.focus();
    });
    anterior.replaceWith(formulario);
    formulario.querySelector('input,select')?.focus();
  }
  function renderizarLista() {
    resultados.replaceChildren();
    const busca = filtro.input.value.toLocaleLowerCase('pt-BR');
    const registros = estado.catalogo[chave].filter(registro => String(registro.nome || registro.descricao).toLocaleLowerCase('pt-BR').includes(busca));
    if (!registros.length) { resultados.append(elemento('p', busca ? 'Nenhum cadastro corresponde à busca.' : `Nenhum ${recurso.singular} cadastrado.`, 'vazio')); return; }
    const cabecalhos = recurso.campos.map(([, rotulo, tipo]) => ({ texto: rotulo, numero: tipo === 'decimal' }));
    if (administrador()) cabecalhos.push({ texto: 'Ações', acoes: true });
    const { area, corpo } = criarTabela(cabecalhos);
    area.classList.add('tabela-gestao');
    area.querySelector('table').setAttribute('role', 'table');
    area.querySelector('thead tr').setAttribute('role', 'row');
    corpo.setAttribute('role', 'rowgroup');
    for (const registro of registros) {
      const linha = elemento('tr');
      linha.setAttribute('role', 'row');
      recurso.campos.forEach(([nome, rotulo, tipo]) => {
        let valor = registro[nome];
        if (tipo === 'decimal') valor = moeda(valor);
        if (tipo === 'categoria') valor = estado.catalogo.categorias.find(categoria => categoria.id === registro.categoriaId)?.nome || 'Categoria indisponível';
        const celula = elemento('td', null, tipo === 'decimal' ? 'numero' : '');
        celula.setAttribute('role', 'cell');
        if (nome === 'nome' || nome === 'descricao') celula.classList.add('celula-identidade');
        const legenda = elemento('span', rotulo, 'rotulo-celula');
        legenda.setAttribute('aria-hidden', 'true');
        const conteudoCelula = elemento('span', null, 'valor-celula');
        const foto = nome === 'nome' && fotos ? fotoCatalogo(registro.nome, fotos) : null;
        if (foto) {
          celula.classList.add('celula-com-foto');
          conteudoCelula.append(foto);
        }
        conteudoCelula.append(elemento('span', valor ?? '—'));
        celula.append(legenda, conteudoCelula);
        linha.append(celula);
      });
      if (administrador()) {
        const acoes = elemento('td', null, 'celula-acoes coluna-acoes');
        acoes.setAttribute('role', 'cell');
        const grupo = elemento('div', null, 'acoes acoes-gestao');
        const nome = registro.nome || registro.descricao;
        grupo.append(
          botaoComIcone('editar', 'Editar ' + nome, evento => abrirFormulario(registro, evento.currentTarget)),
          botaoComIcone('remover', 'Excluir ' + nome, () => excluirCadastro(chave, registro), 'perigo')
        );
        acoes.append(grupo);
        linha.append(acoes);
      }
      corpo.append(linha);
    }
    resultados.append(area);
  }
  filtro.input.addEventListener('input', renderizarLista);
  renderizarLista();
  grade.append(lista);
  if (administrador()) { formulario = criarFormularioCatalogo(chave); grade.append(formulario); }
  regiao.append(grade);
}

function criarFormularioCatalogo(chave, registro = null, aoCancelar = null) {
  const recurso = recursos[chave];
  const formulario = elemento('form', null, 'painel form-catalogo');
  let salvando = false;
  const titulo = registro ? `Editar ${recurso.singular}` : recurso.novoCadastro ?? `Novo ${recurso.singular}`;
  formulario.append(elemento('h2', titulo));
  const campos = elemento('div', null, 'campos');
  const controles = {};
  for (const [nome, rotulo, tipo] of recurso.campos) {
    const par = tipo === 'categoria' ? seletor(rotulo, estado.catalogo.categorias, registro?.[nome]) : campo(rotulo, tipo === 'decimal' ? 'number' : 'text', registro?.[nome] ?? '');
    const controle = par.input || par.select;
    controle.required = true;
    if (tipo === 'decimal') { controle.min = '0'; controle.step = '0.01'; }
    else if (tipo !== 'categoria') {
      controle.minLength = chave === 'categorias' ? 5 : 3;
      controle.maxLength = nome === 'codigo' || chave === 'tamanhosbebida' ? 20 : chave === 'categorias' ? 50 : 100;
    }
    controles[nome] = controle;
    campos.append(par.grupo);
  }
  formulario.append(campos);
  const erro = elemento('p', '', 'erro');
  erro.setAttribute('role', 'alert');
  const acoes = elemento('div', null, 'acoes');
  const salvar = elemento('button', registro ? 'Salvar alterações' : 'Cadastrar', 'principal');
  salvar.type = 'submit';
  acoes.append(salvar);
  if (aoCancelar) acoes.append(botao('Cancelar', aoCancelar, 'texto'));
  formulario.append(erro, acoes);
  formulario.addEventListener('submit', async evento => {
    evento.preventDefault();
    if (salvando) return;
    erro.textContent = '';
    const dto = {};
    for (const [nome, , tipo] of recurso.campos) dto[nome] = tipo === 'decimal' || tipo === 'categoria' ? Number(controles[nome].value) : controles[nome].value.trim();
    if (Object.values(dto).some(valor => valor === '')) { erro.textContent = 'Preencha os campos sem usar somente espaços.'; return; }
    const sessaoDoCadastro = estado.sessao;
    const revisaoDoCadastro = revisaoTela;
    salvando = true;
    formulario.querySelectorAll('input, select, button').forEach(controle => { controle.disabled = true; });
    salvar.textContent = 'Salvando…';
    try {
      await api(registro ? `${chave}/${registro.id}` : chave, { method: registro ? 'PUT' : 'POST', body: dto });
      if (estado.sessao !== sessaoDoCadastro || revisaoTela !== revisaoDoCadastro) return;
      formulario.closest('dialog[open]')?.close();
      informar('Cadastro salvo.');
      await mostrarCatalogo(chave);
    } catch (falha) {
      if (estado.sessao !== sessaoDoCadastro) return;
      erro.textContent = falha.message;
      salvando = false;
      formulario.querySelectorAll('input, select, button').forEach(controle => { controle.disabled = false; });
      salvar.textContent = registro ? 'Salvar alterações' : 'Cadastrar';
    }
  });
  return formulario;
}

async function excluirCadastro(chave, registro) {
  if (!confirm(`Excluir ${registro.nome || registro.descricao}? A exclusão pode ser recusada se houver vínculos com outros cadastros.`)) return;
  try { await api(`${chave}/${registro.id}`, { method: 'DELETE' }); informar('Cadastro excluído.'); await mostrarCatalogo(chave); }
  catch (erro) { informar(erro.message); }
}

restaurarSessao();
