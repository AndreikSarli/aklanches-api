'use strict';

// A sessão fica somente em memória; recarregar a página exige um novo login.
const estado = { sessao: null, tela: 'pedidos', catalogo: {}, pedidos: [], rascunho: [], pedidoId: null };
const recursos = {
  produtos: { titulo: 'Produtos', singular: 'produto', campos: [['nome', 'Nome'], ['codigo', 'Código'], ['preco', 'Preço (R$)', 'decimal'], ['categoriaId', 'Categoria', 'categoria']] },
  categorias: { titulo: 'Categorias', singular: 'categoria', campos: [['nome', 'Nome']] },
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
    sair();
    obter('erro-login').textContent = 'Sua sessão expirou. Entre novamente.';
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

function sair() {
  revisaoTela++;
  salvandoPedido = false;
  estado.sessao = null;
  estado.catalogo = {};
  estado.pedidos = [];
  estado.rascunho = [];
  estado.pedidoId = null;
  estado.tela = 'pedidos';
  clearTimeout(tempoAviso);
  obter('aviso').hidden = true;
  obter('erro-login').textContent = '';
  obter('aplicacao').hidden = true;
  obter('login').hidden = false;
  if (obter('dialogo').open) obter('dialogo').close();
  obter('senha').value = '';
  obter('nome').focus();
}

obter('sair').addEventListener('click', sair);
obter('menu').addEventListener('click', () => {
  const aberto = document.querySelector('.lateral').classList.toggle('aberto');
  obter('menu').setAttribute('aria-expanded', String(aberto));
});
obter('form-login').addEventListener('submit', async evento => {
  evento.preventDefault();
  const entrar = evento.submitter;
  entrar.disabled = true;
  entrar.textContent = 'Entrando…';
  obter('erro-login').textContent = '';
  try {
    estado.sessao = await api('autenticacao/login', { method: 'POST', body: { nome: obter('nome').value.trim(), senha: obter('senha').value } });
    obter('senha').value = '';
    obter('login').hidden = true;
    obter('aplicacao').hidden = false;
    obter('usuario').textContent = estado.sessao.nome;
    obter('perfil').textContent = estado.sessao.perfil;
    criarNavegacao();
    await navegar('pedidos');
  } catch (erro) { obter('erro-login').textContent = erro.message; }
  finally { entrar.disabled = false; entrar.textContent = 'Entrar'; }
});

function criarNavegacao() {
  obter('navegacao').replaceChildren();
  for (const [chave, titulo] of [['pedidos', 'Pedidos'], ...Object.entries(recursos).map(([chave, recurso]) => [chave, recurso.titulo])]) {
    const item = botao(titulo, () => navegar(chave));
    item.dataset.tela = chave;
    obter('navegacao').append(item);
  }
}

async function navegar(tela) {
  if (salvandoPedido) return;
  if (estado.tela === 'editor' && estado.rascunho.length && !confirm('Descartar a montagem deste pedido?')) return;
  estado.tela = tela;
  revisaoTela++;
  document.querySelector('.lateral').classList.remove('aberto');
  obter('menu').setAttribute('aria-expanded', 'false');
  document.querySelectorAll('[data-tela]').forEach(item => {
    if (item.dataset.tela === tela) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  obter('local-atual').textContent = tela === 'pedidos' ? 'Pedidos' : recursos[tela].titulo;
  if (tela === 'pedidos') await mostrarPedidos();
  else await mostrarCatalogo(tela);
  conteudo.focus({ preventScroll: true });
}

function tituloPagina(titulo, descricao, acao) {
  conteudo.replaceChildren();
  const cabecalho = elemento('div', null, 'titulo');
  const texto = elemento('div');
  texto.append(elemento('h1', titulo), elemento('p', descricao, 'secundario'));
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
    const celula = elemento('th', cabecalho.texto, cabecalho.numero ? 'numero' : '');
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
    const grade = elemento('div', null, 'grade-pedidos');
    const lista = elemento('div');
    const topo = elemento('div', null, 'cabecalho-painel');
    topo.append(elemento('h2', `${estado.pedidos.length} pedido(s)`), botao('Atualizar', mostrarPedidos, 'texto'));
    lista.append(topo);
    if (!estado.pedidos.length) lista.append(elemento('p', 'Nenhum pedido registrado. Abra uma nova comanda para começar.', 'vazio'));
    else {
      const { area, corpo } = criarTabela([{ texto: 'Comanda' }, { texto: 'Data' }, { texto: 'Total', numero: true }, { texto: 'Ações' }]);
      for (const pedido of [...estado.pedidos].sort((a, b) => b.id - a.id)) {
        const linha = elemento('tr');
        linha.append(elemento('td', `#${pedido.id}`), elemento('td', formatarData(pedido.dataPedido)), elemento('td', moeda(pedido.valorTotal), 'numero'));
        const acoes = elemento('td');
        const grupo = elemento('div', null, 'acoes');
        grupo.append(botao('Ver', () => mostrarDetalhes(pedido.id), 'texto'), botao('Editar', () => abrirEditor(pedido.id), 'texto'), botao('Excluir', () => excluirPedido(pedido.id), 'texto perigo'));
        acoes.append(grupo);
        linha.append(acoes);
        corpo.append(linha);
      }
      lista.append(area);
    }
    const resumo = elemento('aside', null, 'resumo');
    const total = estado.pedidos.reduce((soma, pedido) => soma + centavos(pedido.valorTotal), 0);
    resumo.append(elemento('h2', 'Total registrado'), elemento('p', moeda(total / 100), 'valor'), elemento('p', 'Soma dos pedidos da lista.', 'secundario'), elemento('p', 'Pedidos a partir de R$ 30,00 recebem 10% de desconto.', 'nota'));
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
    topo.append(elemento('h2', `Comanda #${pedido.id}`), botao('Fechar', () => dialogo.close()));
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

async function abrirEditor(id = null) {
  if (salvandoPedido) return;
  const revisaoEditor = ++revisaoTela;
  tituloPagina(id ? `Editar pedido #${id}` : 'Novo pedido', 'Monte a comanda antes de registrar.');
  const regiao = elemento('div');
  regiao.append(elemento('p', 'Carregando cardápio…', 'carregando'));
  conteudo.append(regiao);
  estado.tela = 'editor';
  try {
    await carregarCatalogos();
    const pedido = id ? await api(`pedidos/${id}`) : null;
    if (revisaoEditor !== revisaoTela || !estado.sessao || estado.tela !== 'editor') return;
    estado.pedidoId = id;
    estado.rascunho = pedido ? pedido.itens.map(item => ({ produtoId: item.produtoId, quantidade: item.quantidade, tamanhoBebidaId: item.tamanhoBebidaId, adicionais: item.adicionais.map(adicional => ({ adicionalId: adicional.adicionalId, quantidade: adicional.quantidade })) })) : [];
    if (!id) estado.rascunho.push({ produtoId: '', quantidade: 1, tamanhoBebidaId: null, adicionais: [] });
    desenharEditor();
  } catch (erro) {
    if (revisaoEditor === revisaoTela && estado.sessao) mostrarFalha(regiao, erro, () => abrirEditor(id));
  }
}

function desenharEditor() {
  tituloPagina(estado.pedidoId ? `Editar pedido #${estado.pedidoId}` : 'Novo pedido', 'Monte a comanda antes de registrar.');
  const grade = elemento('div', null, 'grade-pedidos');
  const formulario = elemento('form');
  formulario.id = 'form-pedido';
  if (estado.pedidoId) formulario.append(elemento('p', 'Ao salvar, todos os itens serão recalculados com os preços atuais do cardápio. A data original será mantida.', 'nota'));
  const linhas = elemento('div');
  estado.rascunho.forEach((item, indice) => linhas.append(desenharLinha(item, indice)));
  if (!estado.rascunho.length) linhas.append(elemento('p', 'A comanda está vazia. Adicione um produto.', 'vazio'));
  formulario.append(linhas);
  const rodape = elemento('div', null, 'rodape-editor');
  rodape.append(botao('Adicionar produto', () => {
    estado.rascunho.push({ produtoId: '', quantidade: 1, tamanhoBebidaId: null, adicionais: [] });
    desenharEditor();
    document.querySelectorAll('.campos-linha select')[estado.rascunho.length - 1]?.focus();
  }), botao('Cancelar', () => { estado.rascunho = []; navegar('pedidos'); }, 'texto'));
  formulario.append(rodape);
  const erro = elemento('p', '', 'erro');
  erro.id = 'erro-pedido';
  erro.setAttribute('role', 'alert');
  formulario.append(erro);
  formulario.addEventListener('submit', salvarPedido);
  const resumo = elemento('aside', null, 'resumo');
  resumo.id = 'resumo-pedido';
  grade.append(formulario, resumo);
  conteudo.append(grade);
  atualizarEstimativa();
}

function desenharLinha(item, indice) {
  const linha = elemento('section', null, 'linha-pedido');
  const topo = elemento('div', null, 'cabecalho-painel');
  topo.append(elemento('h2', `Produto ${indice + 1}`), botao('Remover', () => { estado.rascunho.splice(indice, 1); desenharEditor(); }, 'texto perigo'));
  linha.append(topo);
  const campos = elemento('div', null, 'campos-linha');
  const produto = seletor('Produto', estado.catalogo.produtos.map(produto => ({ id: produto.id, nome: `${produto.nome} · ${moeda(produto.preco)}` })), item.produtoId);
  produto.select.required = true;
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

function calcularEstimativa() {
  let subtotal = 0;
  for (const item of estado.rascunho) {
    const produto = estado.catalogo.produtos.find(produto => produto.id === Number(item.produtoId));
    const tamanho = estado.catalogo.tamanhosbebida.find(tamanho => tamanho.id === Number(item.tamanhoBebidaId));
    subtotal += (centavos(produto?.preco) + centavos(tamanho?.acrescimo)) * (item.quantidade || 0);
    for (const adicional of item.adicionais) {
      const opcao = estado.catalogo.adicionais.find(opcao => opcao.id === Number(adicional.adicionalId));
      subtotal += centavos(opcao?.preco) * (adicional.quantidade || 0);
    }
  }
  const desconto = subtotal >= 3000 ? Math.round(subtotal * 0.1) : 0;
  return { subtotal, desconto, total: subtotal - desconto };
}

function atualizarEstimativa() {
  if (salvandoPedido) return;
  const resumo = obter('resumo-pedido');
  const valores = calcularEstimativa();
  resumo.replaceChildren(elemento('h2', 'Resumo da comanda'), linhaTotal('Subtotal', valores.subtotal / 100), linhaTotal('Desconto estimado', -valores.desconto / 100, valores.desconto ? 'desconto' : ''), linhaTotal('Total estimado', valores.total / 100, 'total'));
  resumo.append(elemento('p', valores.desconto ? '10% de desconto estimado aplicado.' : '10% de desconto a partir de R$ 30,00.', 'secundario'), elemento('p', 'Estimativa com preços atuais. O valor confirmado será calculado ao salvar.', 'nota'));
  const salvar = elemento('button', estado.pedidoId ? 'Salvar alterações' : 'Registrar pedido', 'principal');
  salvar.type = 'submit';
  salvar.setAttribute('form', 'form-pedido');
  resumo.append(salvar);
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
    document.querySelectorAll('#form-pedido input, #form-pedido select, #form-pedido button, #resumo-pedido button').forEach(controle => { controle.disabled = true; });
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
    document.querySelectorAll('#form-pedido input, #form-pedido select, #form-pedido button, #resumo-pedido button').forEach(controle => { controle.disabled = false; });
    if (obter('erro-pedido')) { obter('erro-pedido').textContent = erro.message; obter('erro-pedido').scrollIntoView({ block: 'nearest' }); }
    else if (estado.sessao) informar(erro.message);
    if (salvar) { salvar.disabled = false; salvar.textContent = estado.pedidoId ? 'Salvar alterações' : 'Registrar pedido'; }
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
  const grade = elemento('div', null, administrador() ? 'catalogo-grade' : '');
  const lista = elemento('section');
  const topo = elemento('div', null, 'cabecalho-painel');
  topo.append(elemento('h2', `${estado.catalogo[chave].length} cadastro(s)`), botao('Atualizar', () => mostrarCatalogo(chave), 'texto'));
  lista.append(topo);
  const filtro = campo(`Buscar ${recurso.singular}`);
  filtro.grupo.className = 'filtro';
  filtro.input.type = 'search';
  lista.append(filtro.grupo);
  const resultados = elemento('div');
  lista.append(resultados);
  let formulario;
  function renderizarLista() {
    resultados.replaceChildren();
    const busca = filtro.input.value.toLocaleLowerCase('pt-BR');
    const registros = estado.catalogo[chave].filter(registro => String(registro.nome || registro.descricao).toLocaleLowerCase('pt-BR').includes(busca));
    if (!registros.length) { resultados.append(elemento('p', busca ? 'Nenhum cadastro corresponde à busca.' : `Nenhum ${recurso.singular} cadastrado.`, 'vazio')); return; }
    const cabecalhos = recurso.campos.map(([nome, rotulo, tipo]) => ({ texto: rotulo, numero: tipo === 'decimal' }));
    if (administrador()) cabecalhos.push({ texto: 'Ações' });
    const { area, corpo } = criarTabela(cabecalhos);
    for (const registro of registros) {
      const linha = elemento('tr');
      recurso.campos.forEach(([nome, , tipo]) => {
        let valor = registro[nome];
        if (tipo === 'decimal') valor = moeda(valor);
        if (tipo === 'categoria') valor = estado.catalogo.categorias.find(categoria => categoria.id === registro.categoriaId)?.nome || 'Categoria indisponível';
        linha.append(elemento('td', valor ?? '—', tipo === 'decimal' ? 'numero' : ''));
      });
      if (administrador()) {
        const acoes = elemento('td');
        const grupo = elemento('div', null, 'acoes');
        grupo.append(botao('Editar', () => { formulario.replaceWith(formulario = criarFormularioCatalogo(chave, regiao, registro)); formulario.querySelector('input,select')?.focus(); }, 'texto'), botao('Excluir', () => excluirCadastro(chave, registro), 'texto perigo'));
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
  if (administrador()) { formulario = criarFormularioCatalogo(chave, regiao); grade.append(formulario); }
  regiao.append(grade);
}

function criarFormularioCatalogo(chave, regiao, registro = null) {
  const recurso = recursos[chave];
  const formulario = elemento('form', null, 'painel form-catalogo');
  let salvando = false;
  formulario.append(elemento('h2', `${registro ? 'Editar' : 'Novo'} ${recurso.singular}`));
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
  if (registro) acoes.append(botao('Cancelar', () => desenharCatalogo(chave, regiao), 'texto'));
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
