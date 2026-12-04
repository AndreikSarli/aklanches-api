"use strict";

const estado = { sessao: null, tela: "pedidos", catalogo: {}, pedidos: [], rascunho: [], nomeCliente: "", pedidoId: null };
const chaveSessao = "ak-lanches-sessao";
const recursos = {
  produtos: {
    titulo: "Produtos",
    singular: "produto",
    campos: [
      ["nome", "Nome"],
      ["codigo", "Código"],
      ["preco", "Preço (R$)", "decimal"],
      ["categoriaId", "Categoria", "categoria"],
    ],
  },
  categorias: { titulo: "Categorias", singular: "categoria", novoCadastro: "Nova categoria", campos: [["nome", "Nome"]] },
  adicionais: {
    titulo: "Adicionais",
    singular: "adicional",
    campos: [
      ["nome", "Nome"],
      ["preco", "Preço (R$)", "decimal"],
    ],
  },
  tamanhosbebida: {
    titulo: "Tamanhos de bebida",
    singular: "tamanho",
    campos: [
      ["descricao", "Descrição"],
      ["acrescimo", "Acréscimo (R$)", "decimal"],
    ],
  },
};
const moeda = (valor) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor || 0);
const centavos = (valor) => Math.round(Number(valor || 0) * 100);
const obter = (id) => document.getElementById(id);
const conteudo = obter("conteudo");
let sequenciaCampo = 0;
let tempoAviso;
let revisaoTela = 0;
let salvandoPedido = false;
let tempoSessao;

function elemento(tag, texto, classe) {
  const novo = document.createElement(tag);
  if (texto !== undefined && texto !== null) novo.textContent = texto;
  if (classe) {
    const aliases = { principal: "primary", texto: "ghost", perigo: "danger", secundario: "muted", erro: "error", "acao-item-resumo": "icon" };
    novo.className = classe.split(/\s+/).filter(Boolean).flatMap(nome => aliases[nome] ? [nome, aliases[nome]] : [nome]).join(" ");
  }
  return novo;
}

function botao(texto, acao, classe = "") {
  const controle = elemento("button", texto, classe);
  controle.type = "button";
  controle.addEventListener("click", acao);
  return controle;
}

function informar(mensagem) {
  obter("aviso").textContent = mensagem;
  obter("aviso").hidden = false;
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => {
    obter("aviso").hidden = true;
  }, 5000);
}

async function api(caminho, opcoes = {}) {
  const sessaoDaRequisicao = estado.sessao;
  const headers = { ...opcoes.headers };
  if (estado.sessao) headers.Authorization = `Bearer ${estado.sessao.token}`;
  if (opcoes.body !== undefined) headers["Content-Type"] = "application/json";
  let resposta;
  try {
    resposta = await fetch(`/api/${caminho}`, {
      ...opcoes,
      headers,
      body: opcoes.body === undefined ? undefined : JSON.stringify(opcoes.body),
    });
  } catch {
    throw new Error("Não foi possível conectar. Confira a conexão e tente novamente.");
  }
  if (resposta.status === 401 && sessaoDaRequisicao && estado.sessao === sessaoDaRequisicao) {
    expirarSessao();
    throw new Error("Sua sessão expirou. Entre novamente.");
  }
  if (!resposta.ok) {
    let detalhe;
    try {
      detalhe = await resposta.json();
    } catch {
      detalhe = null;
    }
    const validacoes = detalhe?.errors && Object.values(detalhe.errors).flat().join(" ");
    const mensagem = typeof detalhe === "string" ? detalhe : detalhe?.mensagem || detalhe?.message || validacoes || detalhe?.title;
    throw new Error(
      mensagem ||
        (resposta.status === 403 ? "Seu perfil não permite esta ação." : `Não foi possível concluir a ação (${resposta.status}).`),
    );
  }
  if (resposta.status === 204) return null;
  const texto = await resposta.text();
  return texto ? JSON.parse(texto) : null;
}

function administrador() {
  return estado.sessao?.perfil?.toLowerCase() === "administrador";
}

function guardarSessao() {
  try {
    if (!estado.sessao) {
      sessionStorage.removeItem(chaveSessao);
      return;
    }
    const editor = estado.tela === "editor";
    sessionStorage.setItem(
      chaveSessao,
      JSON.stringify({
        sessao: estado.sessao,
        tela: estado.tela,
        pedidoId: editor ? estado.pedidoId : null,
        rascunho: editor ? estado.rascunho : [],
        nomeCliente: editor ? estado.nomeCliente : "",
      }),
    );
  } catch {
    // A sessão continua em memória se o navegador bloquear o armazenamento.
  }
}

function expirarSessao() {
  sair();
  obter("erro-login").textContent = "Sua sessão expirou. Entre novamente.";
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
  obter("senha").value = "";
  obter("login").hidden = true;
  obter("aplicacao").hidden = false;
  obter("perfil-cabecalho").textContent = sessao.perfil;
  criarNavegacao();

  const tela = anterior?.tela;
  if (tela === "editor") {
    if (anterior.pedidoId) await navegar("pedidos");
    await abrirEditor(anterior.pedidoId, Array.isArray(anterior.rascunho) ? anterior.rascunho : null, anterior.nomeCliente);
  } else if (tela === "pedidos" || (administrador() && Object.hasOwn(recursos, tela))) {
    await navegar(tela);
  } else if (administrador()) {
    await navegar("gestao");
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
  estado.tela = "pedidos";
  clearTimeout(tempoSessao);
  guardarSessao();
  marcarMenu(false);
  clearTimeout(tempoAviso);
  obter("aviso").hidden = true;
  obter("rodape-comanda").hidden = true;
  obter("erro-login").textContent = "";
  fecharEditorPedido();
  obter("aplicacao").hidden = true;
  obter("login").hidden = false;
  if (obter("confirmacao").open) obter("confirmacao").close("cancelar");
  if (obter("dialogo").open) obter("dialogo").close();
  if (obter("comanda-mobile").open) obter("comanda-mobile").close();
  if (obter("opcoes-conta").matches(":popover-open")) obter("opcoes-conta").hidePopover();
  obter("senha").value = "";
  obter("nome").focus();
}

obter("sair").addEventListener("click", sair);
function prepararConta(evento) {
  if (!estado.sessao) return;
  marcarMenu(false);
  const { nome, perfil } = estado.sessao;
  const noCelular = evento.currentTarget.id === "conta-mobile";
  const nomeNormalizado = normalizarBusca(nome);
  const perfilNormalizado = normalizarBusca(perfil);
  const mesmoNome = nomeNormalizado === perfilNormalizado ||
    (perfilNormalizado === "administrador" && nomeNormalizado === "admin");
  const nomeConta = obter("nome-conta-mobile");
  const perfilConta = obter("perfil-conta-mobile");
  nomeConta.textContent = mesmoNome ? perfil : nome;
  perfilConta.textContent = perfil;
  perfilConta.hidden = !noCelular || mesmoNome;
  nomeConta.parentElement.hidden = !noCelular && mesmoNome;
  const posicao = evento.currentTarget.getBoundingClientRect();
  const opcoes = obter("opcoes-conta");
  opcoes.style.setProperty("--topo-conta", `${posicao.bottom + 8}px`);
  opcoes.style.setProperty("--direita-conta", `${Math.max(10, document.documentElement.clientWidth - posicao.right)}px`);
}
obter("conta-mobile").addEventListener("click", prepararConta);
obter("conta-desktop").addEventListener("click", prepararConta);
const consultaDesktop = matchMedia("(min-width: 1000px)");
matchMedia("(min-width: 1151px)").addEventListener("change", () => marcarMenu(false));
consultaDesktop.addEventListener("change", (evento) => {
  if (evento.matches && obter("comanda-mobile").open) obter("comanda-mobile").close();
});
obter("comanda-mobile").addEventListener("close", () => {
  if (!estado.sessao || estado.tela !== "editor") return;
  const destino = consultaDesktop.matches
    ? obter("resumo-pedido").querySelector("[data-editar-item]")
    : obter("rodape-comanda").querySelector(".abrir-comanda");
  (destino || conteudo.querySelector(".escolha-catalogo") || conteudo).focus({ preventScroll: true });
});
function marcarMenu(aberto) {
  const visivel = aberto && administrador() && matchMedia("(max-width: 1150px)").matches;
  const menu = obter("navegacao");
  menu.classList.toggle("open", visivel);
  menu.inert = !visivel && matchMedia("(max-width: 1150px)").matches;
  obter("fundo-menu").hidden = !visivel;
  obter("menu").setAttribute("aria-expanded", String(visivel));
  obter("menu").setAttribute("aria-label", visivel ? "Fechar menu" : "Abrir menu");
}

obter("menu").addEventListener("click", () => {
  const abrir = obter("menu").getAttribute("aria-expanded") !== "true";
  marcarMenu(abrir);
  if (abrir) obter("navegacao").querySelector("button")?.focus();
});
obter("fundo-menu").addEventListener("click", () => {
  marcarMenu(false);
  obter("menu").focus();
});
document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape" && !evento.defaultPrevented && obter("menu").getAttribute("aria-expanded") === "true") {
    marcarMenu(false);
    obter("menu").focus();
  }
});
obter("exibir-senha").addEventListener("click", (evento) => {
  const senha = obter("senha");
  const exibir = senha.type === "password";
  senha.type = exibir ? "text" : "password";
  evento.currentTarget.setAttribute("aria-pressed", String(exibir));
  evento.currentTarget.setAttribute("aria-label", exibir ? "Ocultar senha" : "Mostrar senha");
});

obter("form-login").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  obter("senha").type = "password";
  obter("exibir-senha").setAttribute("aria-pressed", "false");
  const entrar = evento.submitter;
  entrar.disabled = true;
  entrar.textContent = "Entrando…";
  obter("erro-login").textContent = "";
  try {
    const sessao = await api("autenticacao/login", {
      method: "POST",
      body: { nome: obter("nome").value.trim(), senha: obter("senha").value },
    });
    await iniciarSessao(sessao);
  } catch (erro) {
    obter("erro-login").textContent = erro.message;
  } finally {
    entrar.disabled = false;
    entrar.textContent = "Entrar";
  }
});

function criarNavegacao() {
  const menu = obter("navegacao");
  const atalhos = obter("navegacao-rapida");
  const admin = administrador();
  obter("aplicacao").classList.toggle("operator", !admin);
  obter("aplicacao").classList.toggle("admin", admin);
  menu.replaceChildren();
  atalhos.replaceChildren();
  const principais = [
    ...(admin ? [["gestao", "Gestão", "gestao"]] : []),
    ["editor", "Novo pedido", "novoPedido"],
    ["pedidos", "Pedidos", "pedidos"]
  ];
  const destinos = [
    ...principais,
    ...(admin ? Object.entries(recursos).map(([chave, recurso]) => [chave, recurso.titulo, chave]) : [])
  ];
  function criar([tela, titulo, icone]) {
    const item = botao(titulo, () => {
      if (tela === "editor") {
        if (estado.tela === "editor" && !estado.pedidoId) marcarTela("editor");
        else navegar("editor");
      } else navegar(tela);
    });
    item.dataset.tela = tela;
    const figura = iconeBalcao(icone);
    if (figura) item.prepend(figura);
    return item;
  }
  destinos.forEach(destino => menu.append(criar(destino)));
  principais.forEach(destino => atalhos.append(criar(destino)));
}

// Confirmações internas: cancelar, fechar ou pressionar Esc nunca executa a ação.
function confirmarAcao(titulo, mensagem, confirmar, cancelar = "Cancelar") {
  const dialogo = obter("confirmacao");
  if (dialogo.open) return Promise.resolve(false);
  marcarMenu(false);
  obter("titulo-confirmacao").textContent = titulo;
  obter("mensagem-confirmacao").textContent = mensagem;
  obter("confirmar-acao").textContent = confirmar;
  obter("cancelar-acao").textContent = cancelar;
  dialogo.returnValue = "cancelar";

  return new Promise(resolve => {
    dialogo.addEventListener("close", () => {
      resolve(dialogo.returnValue === "confirmar");
    }, { once: true });
    dialogo.showModal();
    obter("cancelar-acao").focus({ preventScroll: true });
  });
}

async function navegar(tela) {
  if (salvandoPedido || (tela === "gestao" && !administrador())) return;
  if (estado.tela === "editor" && (estado.rascunho.length || estado.nomeCliente.trim())) {
    const sessao = estado.sessao;
    const revisao = revisaoTela;
    const aceitou = await confirmarAcao(
      estado.pedidoId ? "Sair da edição?" : "Descartar pedido?",
      estado.pedidoId ? "O pedido registrado será mantido. Alterações não salvas serão descartadas." : "Os itens que ainda não foram salvos serão perdidos.",
      estado.pedidoId ? "Sair da edição" : "Descartar pedido",
      estado.pedidoId ? "Continuar editando" : "Continuar pedido"
    );
    if (!aceitou || estado.sessao !== sessao || revisaoTela !== revisao || salvandoPedido) return;
  }
  fecharEditorPedido();
  if (tela === "editor") return abrirEditor();

  estado.tela = tela;
  estado.rascunho = [];
  guardarSessao();
  revisaoTela++;
  marcarTela(tela);
  if (tela === "gestao") await mostrarGestao();
  else if (tela === "pedidos") await mostrarPedidos();
  else await mostrarCatalogo(tela);
  if (estado.sessao && estado.tela === tela) conteudo.querySelector("h1")?.focus({ preventScroll: true });
}

function marcarTela(tela) {
  marcarMenu(false);
  const destino = tela === "editor" && estado.pedidoId ? "pedidos" : tela;
  document.querySelectorAll("[data-tela]").forEach(item => {
    const atual = item.dataset.tela === destino;
    item.classList.toggle("selected", atual);
    if (atual) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  obter("rodape-comanda").hidden = tela !== "editor" || !obter("resumo-pedido");
  obter("area-rolavel").scrollTop = 0;
  obter("local-atual").textContent = { gestao: "Gestão", pedidos: "Pedidos", editor: estado.pedidoId ? "Editar pedido #" + estado.pedidoId : "Novo pedido" }[tela] || recursos[tela].titulo;
}

function dataLocalISO(data) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return data.getFullYear() + "-" + mes + "-" + dia;
}

function produtosMaisVendidos(pedidos) {
  const produtos = new Map();
  for (const pedido of pedidos) {
    for (const item of pedido.itens) {
      const produto = produtos.get(item.produtoId) ?? { nome: item.produtoNome, quantidade: 0 };
      produto.quantidade += item.quantidade;
      produtos.set(item.produtoId, produto);
    }
  }
  return [...produtos.values()]
    .sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, "pt-BR"))
    .slice(0, 3);
}

function imprimirRelatorioDiario(data, pedidos, total) {
  const relatorio = obter("relatorio-diario");
  const cabecalho = elemento("header");
  const marca = elemento("p", "AK Lanches", "relatorio-marca");
  const titulo = elemento("h1", "Relatório diário de pedidos");
  const periodo = elemento("p", data.split("-").reverse().join("/"));
  cabecalho.append(marca, titulo, periodo);

  const indicadores = elemento("dl", null, "relatorio-indicadores");
  for (const [rotulo, valor] of [
    ["Total vendido", moeda(total / 100)],
    ["Pedidos registrados", pedidos.length],
    ["Ticket médio", moeda(pedidos.length ? total / 100 / pedidos.length : 0)],
  ]) {
    const indicador = elemento("div");
    indicador.append(elemento("dt", rotulo), elemento("dd", valor));
    indicadores.append(indicador);
  }

  const registros = elemento("section");
  registros.append(elemento("h2", "Comandas do dia"));
  if (pedidos.length) {
    const { area, corpo } = criarTabela([
      { texto: "Comanda" }, { texto: "Cliente" }, { texto: "Data e horário" }, { texto: "Total" },
    ]);
    for (const pedido of pedidos) {
      const linha = elemento("tr");
      for (const valor of ["#" + pedido.id, pedido.nomeCliente || "—", formatarData(pedido.dataPedido), moeda(pedido.valorTotal)])
        linha.append(elemento("td", valor));
      corpo.append(linha);
    }
    registros.append(area);
  } else {
    registros.append(elemento("p", "Nenhum pedido registrado nesta data."));
  }

  const ranking = elemento("section", null, "relatorio-ranking");
  ranking.append(elemento("h2", "Produtos mais vendidos"));
  const produtos = produtosMaisVendidos(pedidos);
  if (produtos.length) {
    const lista = elemento("ol");
    for (const produto of produtos) {
      const linha = elemento("li");
      const rotulo = elemento("div", null, "relatorio-ranking-rotulo");
      const unidades = produto.quantidade === 1 ? "1 unidade" : produto.quantidade + " unidades";
      rotulo.append(elemento("span", produto.nome), elemento("strong", unidades));
      const barra = elemento("div", null, "relatorio-ranking-barra");
      barra.setAttribute("aria-hidden", "true");
      barra.style.inlineSize = (100 * produto.quantidade / produtos[0].quantidade) + "%";
      linha.append(rotulo, barra);
      lista.append(linha);
    }
    ranking.append(lista);
  } else {
    ranking.append(elemento("p", "Nenhum produto vendido nesta data."));
  }
  relatorio.replaceChildren(cabecalho, indicadores, ranking, registros);
  window.print();
}

function criarSeletorData(dataInicial, aoSelecionar) {
  const dialogo = elemento("dialog", null, "calendario-gestao");
  dialogo.setAttribute("aria-label", "Escolher data do resumo");
  const rotulo = elemento("span", "", "data-selecionada");
  const abrir = botao("", () => {
    mes = new Date(dataSelecionada + "T12:00:00");
    desenharMes();
    dialogo.showModal();
  }, "seletor-data");
  abrir.append(iconeBalcao("calendario"), rotulo);
  abrir.setAttribute("aria-haspopup", "dialog");
  const fechar = botaoComIcone("fechar", "Fechar calendário", () => dialogo.close());
  const titulo = elemento("h2", "Data do resumo");
  const topo = elemento("div", null, "detalhe-titulo");
  topo.append(titulo, fechar);
  const mesAno = elemento("strong");
  mesAno.setAttribute("aria-live", "polite");
  let dataSelecionada = dataInicial;
  let mes = new Date(dataInicial + "T12:00:00");
  const moverMes = passo => {
    mes = new Date(mes.getFullYear(), mes.getMonth() + passo, 1);
    desenharMes();
  };
  const navegacao = elemento("div", null, "calendario-mes");
  navegacao.append(
    botaoComIcone("setaEsquerda", "Mês anterior", () => moverMes(-1)),
    mesAno,
    botaoComIcone("seta", "Próximo mês", () => moverMes(1)),
  );
  const dias = elemento("div", null, "calendario-dias");
  const hoje = botao("Hoje", () => selecionar(dataLocalISO(new Date())), "ghost");
  dialogo.append(topo, navegacao, dias, hoje);

  function atualizarRotulo() {
    rotulo.textContent = dataSelecionada.split("-").reverse().join("/");
    abrir.setAttribute("aria-label", "Data do resumo: " + rotulo.textContent);
  }

  function selecionar(data) {
    dataSelecionada = data;
    atualizarRotulo();
    dialogo.close();
    aoSelecionar(data);
  }

  function desenharMes() {
    mesAno.textContent = mes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    dias.replaceChildren();
    for (const dia of ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"])
      dias.append(elemento("span", dia));
    const ano = mes.getFullYear();
    const indiceMes = mes.getMonth();
    const inicio = new Date(ano, indiceMes, 1).getDay();
    const ultimoDia = new Date(ano, indiceMes + 1, 0).getDate();
    for (let dia = 1; dia <= ultimoDia; dia++) {
      const data = dataLocalISO(new Date(ano, indiceMes, dia));
      const controle = botao(String(dia), () => selecionar(data), "calendario-dia");
      if (dia === 1) controle.style.gridColumnStart = inicio + 1;
      controle.setAttribute("aria-label", data.split("-").reverse().join("/"));
      controle.setAttribute("aria-pressed", String(data === dataSelecionada));
      dias.append(controle);
    }
  }

  atualizarRotulo();
  return { abrir, dialogo };
}

async function mostrarGestao(dataInicial = dataLocalISO(new Date())) {
  let dataSelecionada = dataInicial;
  const atualizar = () => mostrarGestao(dataSelecionada);
  tituloPagina("Resumo do dia", "Visão do caixa", acaoVisual("Atualizar", atualizar, "atualizar", "botao-atualizar"), "Gestão");
  const controles = elemento("section", null, "panel periodo-gestao");
  const relatorio = elemento("button", "Gerar PDF", "principal");
  relatorio.type = "button";
  relatorio.disabled = true;
  controles.append(relatorio);
  const regiao = elemento("div");
  regiao.append(elemento("p", "Carregando resumo…", "muted"));
  conteudo.append(controles, regiao);
  try {
    const pedidos = await api("pedidos");
    if (!regiao.isConnected || !administrador()) return;
    let pedidosDoDia = [];
    let total = 0;
    function renderizarResumo(data) {
      dataSelecionada = data;
      pedidosDoDia = pedidos.filter(pedido => dataLocalISO(new Date(pedido.dataPedido)) === data)
        .sort((a, b) => new Date(b.dataPedido) - new Date(a.dataPedido) || b.id - a.id);
      total = pedidosDoDia.reduce((soma, pedido) => soma + centavos(pedido.valorTotal), 0);
      const quantidade = pedidosDoDia.length;
      const indicadores = elemento("div", null, "metrics");
      for (const [tipo, rotulo, valor] of [
        ["carteira", "Total vendido", moeda(total / 100)],
        ["pedidos", "Pedidos registrados", quantidade],
        ["grafico", "Ticket médio", moeda(quantidade ? total / 100 / quantidade : 0)],
      ]) {
        const painel = elemento("article", null, "panel metric");
        const figura = elemento("div", null, "row between");
        figura.append(iconeMetrica(tipo));
        painel.append(figura, elemento("p", rotulo, "muted"), elemento("span", valor, "value amount"));
        indicadores.append(painel);
      }
      const recentes = elemento("section", null, "panel");
      recentes.append(
        cabecalhoPainel("Pedidos recentes", "Últimas comandas do dia selecionado", acaoVisual("Ver todos", () => navegar("pedidos"), "seta")),
        tabelaPedidos(pedidosDoDia.slice(0, 5), true),
      );
      regiao.replaceChildren(indicadores, recentes);
    }
    const seletor = criarSeletorData(dataSelecionada, renderizarResumo);
    controles.prepend(seletor.abrir);
    controles.append(seletor.dialogo);
    relatorio.addEventListener("click", () => imprimirRelatorioDiario(dataSelecionada, pedidosDoDia, total));
    relatorio.disabled = false;
    renderizarResumo(dataSelecionada);
  } catch (erro) {
    if (regiao.isConnected && administrador()) mostrarFalha(regiao, erro, atualizar);
  }
}

function tituloPagina(titulo, descricao, acao, secao = "Balcão de atendimento") {
  conteudo.replaceChildren();
  const cabecalho = elemento("div", null, "pagehead");
  const texto = elemento("div");
  const heading = elemento("h1", titulo);
  heading.tabIndex = -1;
  texto.append(elemento("div", secao, "eyebrow"), heading);
  if (descricao) texto.append(elemento("p", descricao, "muted"));
  cabecalho.append(texto);
  if (acao) cabecalho.append(acao);
  conteudo.append(cabecalho);
  return cabecalho;
}

function acaoVisual(rotulo, acao, tipo, classe = "ghost") {
  const controle = botao(rotulo, acao, classe + " acao-visual");
  const figura = iconeBalcao(tipo);
  if (figura) controle.prepend(figura);
  return controle;
}

function cabecalhoLista(atualizar) {
  const cabecalho = elemento("header", null, "panel-title lista-topo");
  const contagem = elemento("p", null, "lista-contagem");
  contagem.setAttribute("aria-live", "polite");
  cabecalho.append(
    contagem,
    acaoVisual("Atualizar", atualizar, "atualizar", "botao-atualizar"),
  );
  return { cabecalho, contagem };
}

function cabecalhoPainel(titulo, descricao, acao) {
  const topo = elemento("div", null, "panel-title");
  const texto = elemento("div");
  texto.append(elemento("h2", titulo));
  if (descricao) texto.append(elemento("p", descricao, "muted"));
  topo.append(texto);
  if (acao) topo.append(acao);
  return topo;
}

function estadoVazio(tipo, titulo, descricao) {
  const caixa = elemento("div", null, "empty");
  caixa.append(iconeBalcao(tipo), elemento("strong", titulo));
  if (descricao) caixa.append(elemento("p", descricao));
  return caixa;
}

function campoBusca(rotulo, valor = "") {
  const busca = campo(rotulo, "search", valor);
  busca.grupo.className = "search";
  busca.input.placeholder = rotulo;
  busca.grupo.prepend(iconeBalcao("buscar"));
  busca.input.addEventListener("keydown", evento => { if (evento.key === "Enter") evento.preventDefault(); });
  return busca;
}

function iconeMetrica(tipo) {
  const figura = elemento("span", null, "metric-icon");
  figura.append(iconeBalcao(tipo));
  return figura;
}

function celulaTabela(texto, rotulo, classe = "") {
  const celula = elemento("td", texto, classe);
  celula.dataset.label = rotulo;
  return celula;
}

function tabelaPedidos(pedidos, recentes = false) {
  if (!pedidos.length) return estadoVazio("pedidos", "Nenhum pedido registrado", "Abra uma comanda para começar.");
  const colunas = [{ texto: "Comanda" }, { texto: "Data" }, { texto: "Total", numero: true }];
  if (!recentes) colunas.push({ texto: "Ações", acoes: true });
  colunas.push({ texto: "Detalhes", classe: "comanda-detalhes" });
  const { area, corpo } = criarTabela(colunas);
  area.querySelector("table").classList.add("orders-table");
  if (!recentes) area.querySelector("table").classList.add("orders-table-com-acoes");
  for (const pedido of pedidos) {
    const linha = elemento("tr");
    const valor = celulaTabela(null, "Total", "amount numero");
    valor.append(elemento("b", moeda(pedido.valorTotal)));
    const nomeComanda = "#" + pedido.id + (pedido.nomeCliente ? " - " + pedido.nomeCliente : "");
    const comanda = celulaTabela(nomeComanda, "Comanda", "id");
    linha.append(comanda, celulaTabela(formatarData(pedido.dataPedido), "Data"), valor);
    if (!recentes) {
      const acoes = celulaTabela(null, "Ações", "coluna-acoes");
      const grupo = elemento("div", null, "actions");
      grupo.append(botaoComIcone("editar", "Editar pedido #" + pedido.id, () => abrirEditor(pedido.id)));
      if (administrador()) grupo.append(botaoComIcone("remover", "Excluir pedido #" + pedido.id, () => excluirPedido(pedido.id), "perigo"));
      acoes.append(grupo);
      linha.append(acoes);
    }
    const detalhes = celulaTabela(null, "Detalhes", "comanda-detalhes");
    detalhes.append(botao("Ver comanda", () => mostrarDetalhes(pedido.id), "ghost"));
    linha.append(detalhes);
    corpo.append(linha);
  }
  return area;
}

function mostrarFalha(destino, erro, tentar) {
  const caixa = elemento("div", null, "estado");
  caixa.setAttribute("role", "alert");
  caixa.append(elemento("p", erro.message, "erro"), botao("Tentar novamente", tentar));
  destino.replaceChildren(caixa);
}

async function carregarCatalogos() {
  const entradas = await Promise.all(Object.keys(recursos).map(async (chave) => [chave, await api(chave)]));
  estado.catalogo = Object.fromEntries(entradas);
}

function criarTabela(cabecalhos) {
  const area = elemento("div", null, "table-wrap");
  const tabela = elemento("table", null, "data-table");
  const linha = elemento("tr");
  for (const cabecalho of cabecalhos) {
    const classe = cabecalho.acoes ? "coluna-acoes" : cabecalho.numero ? "numero" : cabecalho.classe || "";
    const celula = elemento("th", cabecalho.texto, classe);
    celula.scope = "col";
    linha.append(celula);
  }
  const head = elemento("thead");
  head.append(linha);
  const corpo = elemento("tbody");
  tabela.append(head, corpo);
  area.append(tabela);
  return { area, corpo };
}

async function mostrarPedidos(buscaInicial = "", ordemInicial = "recentes") {
  tituloPagina("Pedidos", "Pedidos do balcão.", acaoVisual("Novo pedido", () => abrirEditor(), "adicionais", "principal"));
  const regiao = elemento("section");
  regiao.setAttribute("aria-label", "Pedidos registrados");
  regiao.append(elemento("p", "Carregando pedidos…", "muted"));
  conteudo.append(regiao);
  try {
    const pedidos = await api("pedidos");
    if (!regiao.isConnected || estado.tela !== "pedidos") return;
    estado.pedidos = pedidos;
    const grade = elemento("div", null, "orders-layout");
    const lista = elemento("section", null, "panel");
    const busca = campoBusca("Buscar por nome ou número", buscaInicial);
    const filtros = elemento("div", null, "filtros-pedidos");
    const ordem = elemento("select");
    const rotuloOrdem = elemento("label", "Ordenar por");
    ordem.id = "ordenar-pedidos";
    rotuloOrdem.htmlFor = ordem.id;
    const ordenarPorData = (a, b) => Date.parse(b.dataPedido) - Date.parse(a.dataPedido) || b.id - a.id;
    const ordenacoes = {
      recentes: ["Mais recentes", ordenarPorData],
      antigos: ["Mais antigos", (a, b) => ordenarPorData(b, a)],
      maior: ["Maior valor", (a, b) => centavos(b.valorTotal) - centavos(a.valorTotal) || ordenarPorData(a, b)],
      menor: ["Menor valor", (a, b) => centavos(a.valorTotal) - centavos(b.valorTotal) || ordenarPorData(a, b)],
    };
    for (const [valor, [texto]] of Object.entries(ordenacoes)) {
      const opcao = elemento("option", texto);
      opcao.value = valor;
      ordem.append(opcao);
    }
    ordem.value = ordemInicial;
    const campoOrdem = elemento("div", null, "ordem-pedidos");
    campoOrdem.append(rotuloOrdem, ordem);
    filtros.append(busca.grupo, campoOrdem);
    const { cabecalho, contagem } = cabecalhoLista(() => mostrarPedidos(busca.input.value, ordem.value));
    const resultados = elemento("div");
    lista.append(cabecalho, filtros, resultados);

    const resumo = elemento("aside", null, "panel total-card");
    const valorTotal = elemento("div", null, "amount");
    const tituloTotal = elemento("p", "Total registrado", "muted");
    resumo.append(iconeMetrica("carteira"), tituloTotal, valorTotal, elemento("p", "Soma dos pedidos da lista", "muted"));

    function renderizarPedidos() {
      const termo = normalizarBusca(busca.input.value.trim());
      const numero = /^#?\d+$/.test(termo) ? termo.replace(/^#/, "") : null;
      const filtrados = pedidos.filter(pedido =>
        !termo || normalizarBusca(pedido.nomeCliente ?? "").includes(termo) ||
        (numero !== null && String(pedido.id).startsWith(numero))
      );
      filtrados.sort(ordenacoes[ordem.value][1]);
      const quantidade = filtrados.length;
      contagem.textContent = quantidade + (quantidade === 1 ? " pedido" : " pedidos");
      tituloTotal.textContent = termo ? "Total da busca" : "Total registrado";
      valorTotal.textContent = moeda(filtrados.reduce((soma, pedido) => soma + centavos(pedido.valorTotal), 0) / 100);
      resultados.replaceChildren(termo && !quantidade
        ? estadoVazio("buscar", "Nenhum pedido encontrado", "Confira o nome ou o número da comanda.")
        : tabelaPedidos(filtrados));
    }
    busca.input.addEventListener("input", renderizarPedidos);
    ordem.addEventListener("change", renderizarPedidos);
    renderizarPedidos();
    grade.append(lista,resumo);
    regiao.replaceChildren(grade);
  } catch (erro) {
    if (regiao.isConnected) mostrarFalha(regiao, erro, mostrarPedidos);
  }
}

function formatarData(valor) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(valor));
}

async function excluirPedido(id) {
  const sessao = estado.sessao;
  const revisao = revisaoTela;
  if (!await confirmarAcao("Excluir pedido?", `O pedido #${id} será excluído. Esta ação não pode ser desfeita.`, "Excluir pedido") ||
      estado.sessao !== sessao || revisaoTela !== revisao || !administrador()) return;
  try {
    await api(`pedidos/${id}`, { method: "DELETE" });
    informar("Pedido excluído.");
    await mostrarPedidos();
  } catch (erro) {
    informar(erro.message);
  }
}

async function mostrarDetalhes(id) {
  const dialogo = obter("dialogo");
  const corpo = obter("dialogo-conteudo");
  corpo.replaceChildren(elemento("p", "Carregando comanda…"));
  dialogo.showModal();
  try {
    const pedido = await api(`pedidos/${id}`);
    corpo.replaceChildren();
    const topo = elemento("div", null, "detalhe-titulo");
    topo.append(
      elemento("h2", `Comanda #${pedido.id}`),
      botaoComIcone("fechar", "Fechar comanda", () => dialogo.close(), "fechar-dialogo"),
    );
    corpo.append(topo);
    if (pedido.nomeCliente) corpo.append(elemento("p", "Cliente: " + pedido.nomeCliente, "nome-cliente-lista"));
    corpo.append(
      elemento("p", formatarData(pedido.dataPedido), "secundario"),
      elemento("p", "Valores registrados na data do pedido.", "nota"),
    );
    const itens = elemento("div", null, "historico order-detail");
    for (const item of pedido.itens) {
      const linha = elemento("article");
      linha.append(
        elemento("h3", `${item.quantidade} × ${item.produtoNome}`),
        elemento("p", `Preço unitário: ${moeda(item.precoUnitario)}`),
      );
      if (item.tamanhoBebidaId)
        linha.append(elemento("p", `${item.tamanhoDescricao} · acréscimo unitário ${moeda(item.acrescimoTamanho)}`));
      if (item.adicionais?.length) {
        const lista = elemento("ul");
        item.adicionais.forEach((adicional) =>
          lista.append(elemento("li", `${adicional.quantidade} × ${adicional.nome} · ${moeda(adicional.precoUnitario)} cada`)),
        );
        linha.append(lista);
      }
      itens.append(linha);
    }
    corpo.append(
      itens,
      linhaTotal("Subtotal", pedido.subtotal),
      linhaTotal("Desconto", -pedido.valorDesconto),
      linhaTotal("Total", pedido.valorTotal, "total"),
    );
  } catch (erro) {
    corpo.replaceChildren(
      elemento("p", erro.message, "erro"),
      botao("Fechar", () => dialogo.close()),
    );
  }
}

function linhaTotal(rotulo,valor,classe="") {
  const linha = elemento("div",null,"row between linha-total "+classe);
  linha.append(elemento("span",rotulo),elemento("b",moeda(valor),"amount"));return linha;
}

function campo(rotulo, tipo = "text", valor = "") {
  const grupo = elemento("div");
  const id = `campo-${++sequenciaCampo}`;
  const label = elemento("label", rotulo);
  label.htmlFor = id;
  const input = elemento("input");
  input.id = id;
  input.type = tipo;
  input.value = valor;
  grupo.append(label, input);
  return { grupo, input };
}

function seletor(rotulo, opcoes, valor = "", vazio = "Selecione") {
  const grupo = elemento("div");
  const id = `campo-${++sequenciaCampo}`;
  const label = elemento("label", rotulo);
  label.htmlFor = id;
  const select = elemento("select");
  select.id = id;
  const inicial = elemento("option", vazio);
  inicial.value = "";
  select.append(inicial);
  opcoes.forEach((opcao) => {
    const option = elemento("option", opcao.nome);
    option.value = opcao.id;
    select.append(option);
  });
  // Uma referência removida do catálogo continua visível até ser substituída.
  if (valor && !opcoes.some((opcao) => Number(opcao.id) === Number(valor))) {
    const ausente = elemento("option", `Indisponível (#${valor}) — substitua`);
    ausente.value = valor;
    select.append(ausente);
  }
  select.value = valor || "";
  grupo.append(label, select);
  return { grupo, select };
}

function categoriaProduto(produtoId) {
  const produto = estado.catalogo.produtos.find((produto) => produto.id === Number(produtoId));
  return estado.catalogo.categorias
    .find((categoria) => categoria.id === produto?.categoriaId)
    ?.nome?.trim()
    .toLocaleLowerCase("pt-BR");
}

function fecharEditorPedido() {
  const dialogo = obter("editar-pedido-dialogo");
  if (dialogo.open) dialogo.close();
  obter("editar-pedido-conteudo").replaceChildren();
}

function destinoEditor() {
  return estado.pedidoId ? obter("editar-pedido-conteudo") : conteudo;
}

obter("editar-pedido-dialogo").addEventListener("cancel", evento => {
  evento.preventDefault();
  navegar("pedidos");
});
obter("fechar-edicao-pedido").addEventListener("click", () => navegar("pedidos"));

async function abrirEditor(id = null, rascunhoSalvo = null, nomeClienteSalvo = null) {
  if (salvandoPedido) return;
  estado.filtroCardapio = null;
  estado.buscaCardapio = "";

  estado.pedidoId = id;
  marcarTela("editor");
  const revisaoEditor = ++revisaoTela;
  if (id) {
    obter("titulo-editar-pedido").textContent = "Editar pedido #" + id;
    const dialogo = obter("editar-pedido-dialogo");
    if (!dialogo.open) dialogo.showModal();
  } else {
    tituloPagina("Novo pedido", "Monte a comanda antes de registrar.");
  }
  const regiao = elemento("div");
  regiao.append(elemento("p", "Carregando cardápio…", "carregando"));
  destinoEditor().append(regiao);
  estado.tela = "editor";
  estado.rascunho = rascunhoSalvo ?? [];
  estado.nomeCliente = nomeClienteSalvo ?? "";
  if (!id || rascunhoSalvo) guardarSessao();
  try {
    await carregarCatalogos();
    const pedido = id ? await api(`pedidos/${id}`) : null;
    if (revisaoEditor !== revisaoTela || !estado.sessao || estado.tela !== "editor") return;
    const categoriasComProdutos = estado.catalogo.categorias.filter((categoria) =>
      estado.catalogo.produtos.some((produto) => produto.categoriaId === categoria.id),
    );
    const primeiraCategoria =
      categoriasComProdutos.find((categoria) => categoria.nome.trim().toLowerCase() === "lanche") || categoriasComProdutos[0];
    estado.filtroCardapio = primeiraCategoria?.id ?? null;
    estado.pedidoId = id;
    estado.nomeCliente = nomeClienteSalvo ?? pedido?.nomeCliente ?? "";
    estado.rascunho =
      rascunhoSalvo ??
      (pedido
        ? pedido.itens.map((item) => ({
            produtoId: item.produtoId,
            quantidade: item.quantidade,
            tamanhoBebidaId: item.tamanhoBebidaId,
            adicionais: item.adicionais.map((adicional) => ({ adicionalId: adicional.adicionalId, quantidade: adicional.quantidade })),
          }))
        : []);
    desenharEditor();
  } catch (erro) {
    if (revisaoEditor === revisaoTela && estado.sessao) mostrarFalha(regiao, erro, () => abrirEditor(id, rascunhoSalvo, nomeClienteSalvo));
  }
}

function iconeBalcao(tipo) {
  const desenhos = {
    cliente: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21v-2a7 7 0 0 1 14 0v2",
    calendario: "M4 6h16v15H4zM8 3v6m8-6v6M4 11h16",
    buscar: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1 5 5 5",
    carteira: "M3 5h18v15H3zM3 8h18M16 12h5M17 16h1",
    grafico: "M4 20h16M6 17V9M12 17V4M18 17v-5",
    voltar: "m14 5-7 7 7 7M7 12h14",
    seta: "m9 6 6 6-6 6",
    setaEsquerda: "m15 6-6 6 6 6",
    confirmar: "m5 12 5 5L19 7",
    gestao: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    novoPedido: "M3 5h2l2.4 12h11l2.6-8H6M9 20h.01M18 20h.01",
    pedidos: "M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8M8 16h5",
    produtos: "M4 9h16M4 13h16M5 7a7 7 0 0 1 14 0zM5 17h14v3H5z",
    categorias: "m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5M3 16l9 5 9-5",
    adicionais: "M12 5v14M5 12h14",
    tamanhosbebida: "M6 8h12l-2 13H8L6 8ZM12 8l2-5 4-1M5 8h14",
    lanche: "M4 12a8 7 0 0 1 16 0H4ZM3 15h18M4 18h16l-1 3H5l-1-3ZM10 9h.01M14 9h.01",
    bebida: "M6 8h12l-2 13H8L6 8ZM12 8l2-5 4-1M5 8h14",
    editar: "M4 20l4-.8L20 7l-3-3L5 16l-1 4ZM15 6l3 3",
    remover: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7",
    fechar: "m6 6 12 12M18 6 6 18",
    atualizar: "M20 11a8 8 0 1 0-.7 5M20 4v7h-7",
    expandir: "m5 15 7-7 7 7",
  };
  if (!Object.hasOwn(desenhos, tipo)) return null;
  const namespace = "http://www.w3.org/2000/svg";
  const icone = document.createElementNS(namespace, "svg");
  const desenho = document.createElementNS(namespace, "path");
  icone.setAttribute("viewBox", "0 0 24 24");
  icone.setAttribute("class", "ico");
  icone.setAttribute("fill", "none");
  icone.setAttribute("stroke", "currentColor");
  icone.setAttribute("stroke-linecap", "round");
  icone.setAttribute("stroke-linejoin", "round");
  icone.setAttribute("aria-hidden", "true");
  desenho.setAttribute("d", desenhos[tipo]);
  icone.append(desenho);
  return icone;
}

function botaoComIcone(tipo, rotulo, acao, classe = "") {
  const controle = botao("", acao, `acao-item-resumo ${classe}`.trim());
  controle.setAttribute("aria-label", rotulo);
  controle.title = rotulo;
  controle.append(iconeBalcao(tipo));
  if (tipo === "fechar") controle.classList.add("fechar-dialogo");
  return controle;
}

function normalizarBusca(valor) {
  return String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");
}

function desenharCardapioPedido() {
  const painel = elemento("section",null,"panel menu-panel");
  painel.setAttribute("aria-label","Cardápio");
  const cabecalho = elemento("div",null,"menu-header");
  const busca = campoBusca("Buscar produto",estado.buscaCardapio || "");
  cabecalho.append(elemento("h2","Cardápio"));
  const filtros = elemento("div",null,"tabs");
  filtros.setAttribute("role","group");
  filtros.setAttribute("aria-label","Categorias do cardápio");
  const ids = new Set(estado.catalogo.produtos.map(produto=>produto.categoriaId));
  const categorias = estado.catalogo.categorias.filter(categoria=>ids.has(categoria.id));
  for (const categoria of categorias) {
    const tipo = categoria.nome.trim().toLowerCase();
    const filtro = acaoVisual(categoria.nome, () => trocarCategoria(categoria, ".tabs [aria-pressed=true]"), tipo, "");
    const atual = estado.filtroCardapio===categoria.id;
    filtro.classList.toggle("active",atual);
    filtro.setAttribute("aria-pressed",String(atual));
    filtros.append(filtro);
  }
  const grade = elemento("div",null,"product-grid");
  const vazio=estadoVazio("buscar","Nenhum produto encontrado");
  const produtos=estado.catalogo.produtos.filter(produto=>estado.filtroCardapio==null||produto.categoriaId===estado.filtroCardapio);
  for (const produto of produtos){
    const categoria=categoriaProduto(produto.id);
    const adicionar = botao("",()=>escolherOpcoesProduto(produto,categoria),"product escolha-catalogo");
    adicionar.dataset.produtoId=produto.id;
    adicionar.dataset.busca=normalizarBusca(produto.nome+" "+produto.codigo);
    const imagem = elemento("div",null,"product-visual");
    imagem.append(fotoCatalogo(produto,fotosProdutos));
    const dados = elemento("div",null,"product-info");
    const preco = elemento("div",null,"row between");
    preco.append(elemento("strong",moeda(produto.preco),"amount"),elemento("span","+","add-mark"));
    dados.append(elemento("h3",produto.nome),preco);
    adicionar.append(imagem,dados);
    adicionar.setAttribute("aria-label","Escolher opções de "+produto.nome+", código "+produto.codigo);
    adicionar.setAttribute("aria-haspopup","dialog");
    grade.append(adicionar);
  }
  function trocarCategoria(categoria, seletorFoco) {
    estado.filtroCardapio = categoria.id;
    estado.buscaCardapio = "";
    desenharEditor();
    destinoEditor().querySelector(seletorFoco)?.focus({ preventScroll: true });
  }

  const resultados = elemento("div", null, "resultados-cardapio");
  resultados.append(grade, vazio);
  const controles = elemento("div", null, "controles-cardapio");
  controles.append(busca.grupo, filtros);
  cabecalho.append(controles);
  painel.append(cabecalho);
  if (categorias.length > 1) {
    const faixa = elemento("div", null, "navegacao-cardapio");
    const indice = Math.max(0, categorias.findIndex(categoria => categoria.id === estado.filtroCardapio));
    for (const [passo, icone, posicao] of [[-1, "setaEsquerda", "anterior"], [1, "seta", "seguinte"]]) {
      const categoria = categorias[(indice + passo + categorias.length) % categorias.length];
      const classe = "categoria-" + posicao;
      const seta = botaoComIcone(icone, "Mostrar " + categoria.nome + " (" + posicao + ")", () => trocarCategoria(categoria, "." + classe), "seta-cardapio " + classe);
      faixa.append(seta);
    }
    faixa.insertBefore(resultados, faixa.lastChild);
    painel.append(faixa);
  } else {
    painel.append(resultados);
  }
  function filtrar(){
    estado.buscaCardapio=busca.input.value;
    const termo=normalizarBusca(estado.buscaCardapio);
    let visiveis=0;
    for (const produto of grade.children){produto.hidden=!produto.dataset.busca.includes(termo);if(!produto.hidden)visiveis++;}
    vazio.hidden=visiveis>0;
  }
  busca.input.addEventListener("input",filtrar);
  filtrar();
  return painel;
}

function incluirProdutoNaComanda(produto, quantidade, tamanhoBebidaId, adicionais) {
  const item = { produtoId: produto.id, quantidade, tamanhoBebidaId, adicionais };
  const linhaVazia = estado.rascunho.findIndex((linha) => !linha.produtoId);
  if (linhaVazia >= 0) estado.rascunho[linhaVazia] = item;
  else estado.rascunho.push(item);
  desenharEditor();
  destinoEditor().querySelector(`[data-produto-id="${produto.id}"]`)?.focus({ preventScroll: true });
  obter("estado-comanda").textContent = produto.nome + " adicionado à comanda.";
}

const limitePorCategoria = 10;
const limitePorAdicional = 3;
const categoriasComLimite = { lanche: "lanches", bebida: "bebidas" };

function quantidadeCategoria(categoria, excluir = null) {
  return estado.rascunho.reduce((total, item) =>
    total + (item !== excluir && categoriaProduto(item.produtoId) === categoria ? item.quantidade : 0), 0);
}

function quantidadeAdicional(id, excluir = null) {
  return estado.rascunho.reduce((total, item) =>
    total + (item !== excluir ? item.adicionais.find(adicional => adicional.adicionalId === id)?.quantidade ?? 0 : 0), 0);
}

function criarControleQuantidade(rotulo, inicial, minimo, maximo) {
  const grupo = elemento("div", null, "controle-quantidade");
  const input = elemento("input");
  input.type = "number";
  input.inputMode = "numeric";
  input.value = inicial;
  input.min = minimo;
  input.max = maximo;
  input.required = true;
  input.setAttribute("aria-label", rotulo);

  const diminuir = botao("−", () => alterar(-1));
  diminuir.setAttribute("aria-label", "Diminuir " + rotulo.toLowerCase());
  const aumentar = botao("+", () => alterar(1));
  aumentar.setAttribute("aria-label", "Aumentar " + rotulo.toLowerCase());
  function alterar(passo) {
    const atual = Number.isInteger(input.valueAsNumber) ? input.valueAsNumber : minimo;
    input.value = passo < 0 ? Math.max(minimo, atual - 1) : Math.min(maximo, atual + 1);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function atualizarAcoes() {
    diminuir.disabled = input.valueAsNumber <= minimo;
    aumentar.disabled = input.valueAsNumber >= maximo;
  }
  input.addEventListener("input", atualizarAcoes);
  atualizarAcoes();
  grupo.append(diminuir, input, aumentar);
  return { grupo, input };
}

function escolherOpcoesProduto(produto, categoria, indice = null) {
  const dialogo = obter("dialogo");
  const item = indice === null ? null : estado.rascunho[indice];
  const cabecalho = elemento("div", null, "detalhe-titulo cabecalho-opcoes-produto modal-head");
  const titulo = elemento("h2", item ? "Editar item" : "Adicionar à comanda");
  titulo.id = "titulo-opcoes-produto";
  titulo.tabIndex = -1;
  titulo.setAttribute("autofocus", "");
  cabecalho.append(
    titulo,
    botaoComIcone("fechar", "Fechar", () => dialogo.close()),
  );
  const formulario = elemento("form", null, "opcoes-produto");
  const campos = elemento("div", null, "campos-opcoes-produto modal-body");
  const destaque = elemento("div", null, "modal-product");
  const visual = elemento("div", null, "product-visual");
  visual.append(fotoCatalogo(produto, fotosProdutos));
  const info = elemento("div");
  info.append(elemento("h2", produto.nome), elemento("p", moeda(produto.preco) + " · preço unitário", "muted"));
  destaque.append(visual, info);
  campos.append(destaque);
  const categoriaLimitada = Object.hasOwn(categoriasComLimite, categoria);
  const maximo = categoriaLimitada ? Math.max(0, limitePorCategoria - quantidadeCategoria(categoria, item)) : 1000;
  if (!item && maximo === 0) return;
  const quantidade = criarControleQuantidade("Quantidade de " + produto.nome, item?.quantidade ?? 1, 1, maximo);
  const avisoQuantidade = elemento("p", "", "aviso-limite");
  avisoQuantidade.setAttribute("role", "status");
  function atualizarAvisoQuantidade() {
    avisoQuantidade.textContent = categoriaLimitada && quantidade.input.valueAsNumber >= maximo
      ? "Limite de " + limitePorCategoria + " " + categoriasComLimite[categoria] + " por comanda."
      : "";
  }
  quantidade.input.addEventListener("input", atualizarAvisoQuantidade);
  atualizarAvisoQuantidade();
  const linhaQuantidade = elemento("div", null, "opcao-produto quantidade-produto");
  linhaQuantidade.append(elemento("strong", "Quantidade"), quantidade.grupo);
  campos.append(linhaQuantidade, avisoQuantidade);
  const grupo = elemento("fieldset");
  const lanche = categoria === "lanche";
  grupo.append(elemento("legend", lanche ? "Adicionais (opcional)" : "Tamanho"));
  const extras = [];
  const opcoes = lanche
    ? estado.catalogo.adicionais
    : categoria === "bebida" && estado.catalogo.tamanhosbebida.length
      ? [{ id: "", descricao: "Sem tamanho", acrescimo: 0 }, ...estado.catalogo.tamanhosbebida]
      : [];

  if (lanche && opcoes.length) {
    grupo.append(elemento("p", "Até 3 unidades de cada adicional por comanda.", "secundario"));
  }

  for (const opcao of opcoes) {
    const escolha = elemento(lanche ? "div" : "label", null, lanche ? "opcao-produto opcao-adicional" : "opcao-produto");
    if (lanche) {
      const foto = fotoCatalogo(opcao, fotosAdicionais);
      if (foto) escolha.append(foto);
      const descricao = elemento("span", null, "descricao-adicional");
      descricao.append(elemento("strong", opcao.nome), elemento("small", "+" + moeda(opcao.preco) + " por unidade"));
      const quantidadeAtual = item?.adicionais.find((adicional) => adicional.adicionalId === opcao.id)?.quantidade ?? 0;
      const maximoExtra = Math.max(0, limitePorAdicional - quantidadeAdicional(opcao.id, item));
      const controle = criarControleQuantidade("Quantidade de " + opcao.nome, quantidadeAtual, 0, maximoExtra);
      const avisoExtra = elemento("small", "", "aviso-limite");
      avisoExtra.setAttribute("role", "status");
      function atualizarAvisoExtra() {
        avisoExtra.textContent = controle.input.valueAsNumber >= maximoExtra ? "Limite atingido" : "";
      }
      controle.input.addEventListener("input", atualizarAvisoExtra);
      atualizarAvisoExtra();
      descricao.append(avisoExtra);
      extras.push({ id: opcao.id, input: controle.input });
      escolha.append(descricao, controle.grupo);
    } else {
      const controle = elemento("input");
      controle.type = "radio";
      controle.name = "tamanho";
      controle.value = opcao.id;
      controle.checked = opcao.id === (item?.tamanhoBebidaId ?? "");
      escolha.append(controle, elemento("span", opcao.descricao));
      if (opcao.id !== "") escolha.append(elemento("strong", "+" + moeda(opcao.acrescimo)));
    }
    grupo.append(escolha);
  }

  const adicionar = elemento("button", item ? "Salvar item" : "Adicionar", "principal");
  adicionar.type = "submit";
  if (opcoes.length) campos.append(grupo);
  const rodape = elemento("div", null, "rodape-opcoes-produto modal-foot");
  const erro = elemento("p", "", "erro");
  erro.setAttribute("role", "alert");
  rodape.append(erro, adicionar);
  formulario.append(campos, rodape);
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const dados = new FormData(formulario);
    const unidades = quantidade.input.valueAsNumber;
    const adicionais = extras
      .filter((extra) => extra.input.valueAsNumber > 0)
      .map((extra) => ({ adicionalId: extra.id, quantidade: extra.input.valueAsNumber }));
    dialogo.close();
    const tamanho = Number(dados.get("tamanho")) || null;
    if (item) {
      Object.assign(item, { quantidade: unidades, tamanhoBebidaId: tamanho, adicionais });
      desenharEditor();
      const resumo = obter("comanda-mobile").open ? obter("itens-comanda-mobile") : obter("resumo-pedido");
      resumo.querySelector(`[data-editar-item="${indice}"]`)?.focus({ preventScroll: true });
      obter("estado-comanda").textContent = produto.nome + " atualizado.";
    } else {
      incluirProdutoNaComanda(produto, unidades, tamanho, adicionais);
    }
  });
  obter("dialogo-conteudo").replaceChildren(cabecalho, formulario);
  dialogo.setAttribute("aria-labelledby", titulo.id);
  dialogo.addEventListener("close", () => dialogo.removeAttribute("aria-labelledby"), { once: true });
  dialogo.showModal();
}

function campoNomeCliente() {
  const cliente = campo("Nome do cliente", "text", estado.nomeCliente);
  cliente.grupo.className = "campo-cliente-pedido";
  const rotulo = cliente.grupo.querySelector("label");
  rotulo.append(elemento("span", "Opcional"));
  const controle = elemento("div", null, "entrada-cliente-pedido");
  controle.append(iconeBalcao("cliente"), cliente.input);
  cliente.grupo.append(controle);
  cliente.input.placeholder = "Ex.: Ana";
  cliente.input.maxLength = 100;
  cliente.input.addEventListener("input", () => {
    estado.nomeCliente = cliente.input.value;
    guardarSessao();
  });
  return cliente;
}

function desenharEditor() {
  const destino = destinoEditor();
  if (estado.pedidoId) destino.replaceChildren();
  else tituloPagina("Novo pedido", "Monte a comanda.");
  const grade = elemento("div",null,"order-editor editor-balcao");
  const formulario = elemento("form");
  formulario.id="form-pedido";
  formulario.append(desenharCardapioPedido());
  const erro = elemento("p","","erro");erro.id="erro-pedido";erro.setAttribute("role","alert");
  formulario.append(erro);formulario.addEventListener("submit",salvarPedido);
  const resumo = elemento("div");resumo.id="resumo-pedido";
  resumo.append(campoNomeCliente().grupo);
  const painel = elemento("section",null,"panel comanda painel-comanda");painel.setAttribute("aria-label","Comanda e finalização");
  const pagamento = elemento("div",null,"comanda-foot pagamento-comanda");pagamento.id="pagamento-comanda";
  painel.append(resumo,pagamento);
  const estadoComanda = elemento("p","","somente-leitor");estadoComanda.id="estado-comanda";estadoComanda.setAttribute("role","status");
  const area = elemento("div",null,"area-cardapio");area.append(formulario);
  grade.append(area,painel,estadoComanda);destino.append(grade);atualizarEstimativa();
}

const fotosProdutos = {
  "x-burguer": ["lanches-recortes", 0],
  "x-salada": ["lanches-recortes", 1],
  "x-bacon": ["lanches-recortes", 2],
  "x-egg": ["novos-lanches", 0, 1],
  "x-frango": ["novos-lanches", 1, 1],
  "x-calabresa": ["novos-lanches", 2, 1],
  "coca-cola": ["bebidas-classicas", 1, 1],
  "suco de laranja": ["bebidas-classicas", 2, 1],
  "suco natural": ["bebidas-classicas", 2, 1],
  "agua mineral": ["bebidas-classicas", 0, 1],
  sprite: ["novas-bebidas", 0, 1],
  "guarana antarctica": ["novas-bebidas", 1, 1],
  "fanta uva": ["fanta-uva", 0, 1, 1],
};

const fotosAdicionais = {
  "queijo extra": ["adicionais", 0],
  "bacon extra": ["adicionais", 1],
  "hamburguer extra": ["adicionais", 2],
  "ovo extra": ["ovo-extra", 0, 1, 1],
};

function fotoCatalogo(registro, fotos) {
  const imagem = elemento("span", null, "foto-catalogo");
  imagem.setAttribute("aria-hidden", "true");

  if (typeof registro.foto === "string" && /^[A-Za-z0-9+/]+={0,2}$/.test(registro.foto)) {
    imagem.classList.add("foto-enviada");
    imagem.style.backgroundImage = "url(data:image/webp;base64," + registro.foto + ")";
    return imagem;
  }

  // O nome só é consultado ao acessar uma API anterior à migration de fotos.
  const chave = Object.hasOwn(registro, "fotoOriginal")
    ? registro.fotoOriginal
    : (registro.nome || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  if (!chave || !Object.hasOwn(fotos, chave)) {
    imagem.classList.add("sem-foto");
    imagem.append(elemento("small", "Sem foto"));
    return imagem;
  }

  const [arquivo, posicao, linhas = 2, colunas = 3] = fotos[chave];
  const recorte = arquivo === "lanches-recortes" || linhas === 1;
  imagem.classList.toggle("foto-recortada", recorte);
  imagem.style.backgroundImage = "url(ak-" + arquivo + ".webp)";
  imagem.style.backgroundSize = colunas * 100 + "% " + (recorte ? 100 : linhas * 100) + "%";
  const horizontal = colunas === 1 ? 50 : ((posicao % colunas) * 100) / (colunas - 1);
  const vertical = linhas === 1 ? 50 : (Math.floor(posicao / colunas) * 100) / (linhas - 1);
  imagem.style.backgroundPosition = horizontal + "% " + vertical + "%";
  return imagem;
}

function subtotalItem(item, produto) {
  const tamanho = estado.catalogo.tamanhosbebida.find(
    tamanho => tamanho.id === Number(item.tamanhoBebidaId)
  );

  let subtotal = (centavos(produto?.preco) + centavos(tamanho?.acrescimo)) * (item.quantidade || 0);

  for (const adicional of item.adicionais) {
    const opcao = estado.catalogo.adicionais.find(
      opcao => opcao.id === Number(adicional.adicionalId)
    );

    subtotal += centavos(opcao?.preco) * (adicional.quantidade || 0);
  }

  return subtotal;
}

function calcularEstimativa() {
  const subtotal = estado.rascunho.reduce((soma, item) => {
    const produto = estado.catalogo.produtos.find((produto) => produto.id === Number(item.produtoId));
    return soma + subtotalItem(item, produto);
  }, 0);
  const desconto = subtotal >= 3000 ? Math.round(subtotal * 0.1) : 0;
  return { subtotal, desconto, total: subtotal - desconto };
}

function montarItensResumo(destino) {
  const lista = elemento("div",null,"comanda-body");
  estado.rascunho.forEach((item,indice)=>{
    const produto=estado.catalogo.produtos.find(produto=>produto.id===Number(item.produtoId));
    if (!produto)return;
    const linha = elemento("div",null,"comanda-item item-resumo");
    const cabecalho = elemento("div",null,"comanda-identidade");
    const tamanho=estado.catalogo.tamanhosbebida.find(tamanho=>tamanho.id===item.tamanhoBebidaId);
    const miniatura = elemento("div",null,"comanda-foto");
    miniatura.append(fotoCatalogo(produto,fotosProdutos));
    const descricao = elemento("div",null,"comanda-descricao");
    descricao.append(elemento("strong",produto.nome));
    if (tamanho) descricao.append(elemento("small",tamanho.descricao));
    cabecalho.append(miniatura,descricao,elemento("strong",moeda(subtotalItem(item,produto)/100),"amount"));
    linha.append(cabecalho);
    if (item.adicionais.length){
      const detalhes=item.adicionais.map(adicional=>(estado.catalogo.adicionais.find(opcao=>opcao.id===Number(adicional.adicionalId))?.nome||"Adicional indisponível")+" × "+adicional.quantidade);
      linha.append(elemento("p",detalhes.join(" · "),"detail"));
    }
    const rodape = elemento("div",null,"row between comanda-controles");
    const quantidade = elemento("div",null,"stepper quantidade-resumo");
    const indiceVisivel=lista.children.length;
    const categoria = categoriaProduto(item.produtoId);
    const atingiuLimite = Object.hasOwn(categoriasComLimite, categoria)
      ? quantidadeCategoria(categoria) >= limitePorCategoria
      : item.quantidade >= 1000;
    const alterar=(rotulo,passo,acao)=>{
      const controle = botao(rotulo,()=>{
        item.quantidade += passo;
        atualizarEstimativa();
        const atual=destino.querySelectorAll(".item-resumo")[indiceVisivel];
        (atual?.querySelector('[data-passo="'+passo+'"]:not(:disabled)')||atual?.querySelector("button:not(:disabled)"))?.focus({preventScroll:true});
      });
      controle.dataset.passo=passo;controle.setAttribute("aria-label",acao+" "+produto.nome);controle.disabled=passo<0?item.quantidade<=1:atingiuLimite;return controle;
    };
    quantidade.append(alterar("−",-1,"Diminuir quantidade de"),elemento("span",item.quantidade),alterar("+",1,"Aumentar quantidade de"));
    const acoes = elemento("div",null,"mini-actions");
    const editar=botaoComIcone("editar","Editar "+produto.nome,()=>escolherOpcoesProduto(produto,categoriaProduto(produto.id),indice));editar.dataset.editarItem=indice;editar.setAttribute("aria-haspopup","dialog");
    const remover=botaoComIcone("remover","Remover "+produto.nome+" da comanda",()=>{
      estado.rascunho.splice(indice,1);atualizarEstimativa();
      const resumo = obter("comanda-mobile").open?obter("itens-comanda-mobile"):obter("resumo-pedido");
      const botoes=resumo.querySelectorAll("[data-editar-item]");
      const alternativa = obter("comanda-mobile").open?obter("comanda-mobile").querySelector("button"):destinoEditor().querySelector(".product")||destinoEditor();
      (botoes[Math.min(indiceVisivel,botoes.length-1)]||alternativa).focus({preventScroll:true});
      obter("estado-comanda").textContent=produto.nome+" removido da comanda.";
    },"perigo");
    acoes.append(editar,remover);rodape.append(quantidade,acoes);linha.append(rodape);lista.append(linha);
  });
  if (!lista.children.length)lista.append(estadoVazio("novoPedido","Sua comanda está vazia","Selecione um produto do cardápio para começar."));
  const limites = Object.entries(categoriasComLimite)
    .filter(([categoria]) => quantidadeCategoria(categoria) >= limitePorCategoria)
    .map(([, rotulo]) => limitePorCategoria + " " + rotulo);
  if (limites.length) lista.append(elemento("p", "Limite por comanda atingido: " + limites.join(" e ") + ".", "aviso-limite"));
  return lista;
}

function atualizarComandaMobile(valores) {
  obter("titulo-comanda-mobile").textContent = estado.pedidoId ? "Editar comanda #" + estado.pedidoId : "Comanda";
  const lista = obter("itens-comanda-mobile");
  const cliente = campoNomeCliente();
  cliente.input.addEventListener("input", () => {
    const campoDesktop = obter("resumo-pedido").querySelector(".campo-cliente-pedido input");
    campoDesktop.value = estado.nomeCliente;
  });
  lista.replaceChildren(cliente.grupo, montarItensResumo(lista));
  const erro = elemento("p","","erro");erro.id="erro-comanda-mobile";erro.setAttribute("role","alert");
  obter("total-comanda-mobile").replaceChildren(...linhasTotalComanda(valores),...avisosEdicaoPedido(),erro,botaoSalvarPedido(),botao("Continuar pedido",()=>obter("comanda-mobile").close(),"continuar-pedido"));
}

function avisosEdicaoPedido() {
  return estado.pedidoId
    ? [elemento("p", "Os preços atuais serão aplicados ao salvar. A data do pedido será mantida.", "nota-edicao-pedido")]
    : [];
}

function linhasTotalComanda(valores) {
  return [linhaTotal("Subtotal",valores.subtotal/100),linhaTotal("Desconto"+(valores.desconto?" (10%)":""),-valores.desconto/100),linhaTotal("Total",valores.total/100,"total")];
}

function botaoSalvarPedido() {
  const salvar = elemento("button",estado.pedidoId?"Salvar alterações":"Finalizar pedido","principal acao-visual");
  salvar.prepend(iconeBalcao("confirmar"));salvar.type="submit";salvar.disabled=!estado.rascunho.some(item=>item.produtoId);salvar.setAttribute("form","form-pedido");return salvar;
}

function atualizarEstimativa() {
  if (salvandoPedido)return;
  guardarSessao();
  for (const controle of destinoEditor().querySelectorAll(".product[data-produto-id]")) {
    const categoria = categoriaProduto(controle.dataset.produtoId);
    controle.disabled = Object.hasOwn(categoriasComLimite, categoria) && quantidadeCategoria(categoria) >= limitePorCategoria;
  }
  const resumo = obter("resumo-pedido"),valores=calcularEstimativa();
  const quantidade=estado.rascunho.reduce((soma,item)=>soma+(item.produtoId?item.quantidade||0:0),0);
  const contagem=quantidade+(quantidade===1?" item":" itens");
  const cabecalho = elemento("div",null,"comanda-head"),texto=elemento("div");
  texto.append(elemento("p",estado.pedidoId?"Edição #"+estado.pedidoId:"Pedido em montagem","eyebrow"),elemento("h2","Comanda"));
  cabecalho.append(texto,elemento("span",contagem,"counter"));
  const cliente = resumo.querySelector(".campo-cliente-pedido");
  cliente.querySelector("input").value = estado.nomeCliente;
  resumo.replaceChildren(cabecalho, cliente, montarItensResumo(resumo));
  obter("pagamento-comanda").replaceChildren(...linhasTotalComanda(valores),...avisosEdicaoPedido(),botaoSalvarPedido(),botao("Cancelar",()=>navegar("pedidos"),"ghost"));
  if (estado.pedidoId) {
    obter("rodape-comanda").hidden = true;
    return;
  }
  const conferir = botao("",()=>{atualizarComandaMobile(calcularEstimativa());obter("comanda-mobile").showModal();},"mobile-cart abrir-comanda");
  const esquerda = elemento("span",null,"row"),direita=elemento("span",null,"amount row");
  esquerda.append(iconeBalcao("novoPedido"),elemento("span","Comanda · "+contagem));
  direita.append(elemento("span",moeda(valores.total/100)),iconeBalcao("seta"));
  conferir.append(esquerda,direita);conferir.setAttribute("aria-label","Ver comanda, "+contagem+", total "+moeda(valores.total/100));
  conferir.setAttribute("aria-haspopup","dialog");conferir.setAttribute("aria-controls","comanda-mobile");
  const rodape = obter("rodape-comanda");rodape.replaceChildren(conferir);rodape.hidden=false;
  if (obter("comanda-mobile").open)atualizarComandaMobile(valores);
}

function validarRascunho() {
  if (!estado.rascunho.length) throw new Error("Adicione pelo menos um produto.");
  for (const [categoria, rotulo] of Object.entries(categoriasComLimite)) {
    if (quantidadeCategoria(categoria) > limitePorCategoria)
      throw new Error("O limite por comanda é de " + limitePorCategoria + " " + rotulo + ".");
  }
  for (const item of estado.rascunho) {
    if (!estado.catalogo.produtos.some((produto) => produto.id === Number(item.produtoId)))
      throw new Error("Selecione um produto disponível em cada linha.");
    if (!Number.isInteger(item.quantidade) || item.quantidade < 1) throw new Error("Informe uma quantidade inteira maior que zero.");
    if (item.tamanhoBebidaId && !estado.catalogo.tamanhosbebida.some((tamanho) => tamanho.id === item.tamanhoBebidaId))
      throw new Error("Substitua o tamanho indisponível.");
    const ids = new Set();
    for (const adicional of item.adicionais) {
      if (!estado.catalogo.adicionais.some((opcao) => opcao.id === Number(adicional.adicionalId)))
        throw new Error("Selecione um adicional disponível.");
      if (!Number.isInteger(adicional.quantidade) || adicional.quantidade < 1)
        throw new Error("A quantidade de adicionais deve ser um inteiro maior que zero.");
      if (ids.has(adicional.adicionalId)) throw new Error("Use uma única linha para cada adicional e ajuste sua quantidade.");
      ids.add(adicional.adicionalId);
      if (quantidadeAdicional(adicional.adicionalId) > limitePorAdicional)
        throw new Error("O limite por comanda é de 3 unidades de cada adicional.");
    }
  }
}

async function salvarPedido(evento) {
  evento.preventDefault();
  if (salvandoPedido) return;
  const salvar = evento.submitter;
  const sessaoDoPedido = estado.sessao;
  obter("erro-pedido").textContent = "";
  if (obter("erro-comanda-mobile")) obter("erro-comanda-mobile").textContent = "";
  try {
    validarRascunho();
    salvandoPedido = true;
    document
      .querySelectorAll("#form-pedido input, #form-pedido select, #form-pedido button, .campo-cliente-pedido input, .painel-comanda button, #rodape-comanda button, #comanda-mobile button")
      .forEach((controle) => {
        controle.disabled = true;
      });
    if (salvar) salvar.textContent = "Salvando…";
    const editando = estado.pedidoId !== null;
    const pedido = await api(editando ? `pedidos/${estado.pedidoId}` : "pedidos", {
      method: editando ? "PUT" : "POST",
      body: { itens: estado.rascunho, nomeCliente: estado.nomeCliente.trim() },
    });
    if (estado.sessao !== sessaoDoPedido) return;
    estado.rascunho = [];
    estado.nomeCliente = "";
    salvandoPedido = false;
    if (obter("comanda-mobile").open) obter("comanda-mobile").close();
    await navegar("pedidos");
    informar(editando ? "Pedido atualizado com os preços atuais." : "Pedido registrado.");
    if (pedido?.id) await mostrarDetalhes(pedido.id);
  } catch (erro) {
    if (estado.sessao !== sessaoDoPedido) return;
    salvandoPedido = false;
    document
      .querySelectorAll("#form-pedido input, #form-pedido select, #form-pedido button, .campo-cliente-pedido input, .painel-comanda button, #rodape-comanda button, #comanda-mobile button")
      .forEach((controle) => {
        controle.disabled = false;
      });
    if (obter("erro-pedido")) {
      obter("erro-pedido").textContent = erro.message;
      if (estado.pedidoId) obter("erro-pedido").scrollIntoView({ block: "nearest" });
      const erroMobile = obter("erro-comanda-mobile");
      if (obter("comanda-mobile").open && erroMobile) {
        erroMobile.textContent = erro.message;
        erroMobile.scrollIntoView({ block: "nearest" });
      } else obter("erro-pedido").scrollIntoView({ block: "nearest" });
    } else if (estado.sessao) informar(erro.message);
    if (salvar) {
      salvar.disabled = false;
      salvar.textContent = estado.pedidoId ? "Salvar alterações" : "Finalizar pedido";
    }
  }
}

async function mostrarCatalogo(chave) {
  const recurso = recursos[chave];
  const descricoes = {
    produtos: "Itens e preços do cardápio.",
    categorias: "Grupos do cardápio.",
    adicionais: "Extras dos lanches.",
    tamanhosbebida: "Volumes e acréscimos.",
  };
  tituloPagina(recurso.titulo, descricoes[chave], null, "Cadastros");
  const regiao = elemento("div");
  regiao.append(elemento("p", "Carregando catálogo…", "muted"));
  conteudo.append(regiao);
  try {
    await carregarCatalogos();
    if (!regiao.isConnected || estado.tela !== chave) return;
    desenharCatalogo(chave, regiao);
  } catch (erro) {
    if (regiao.isConnected) mostrarFalha(regiao, erro, () => mostrarCatalogo(chave));
  }
}

function desenharCatalogo(chave, regiao) {
  regiao.replaceChildren();
  const recurso = recursos[chave];
  const fotos = chave === "produtos" ? fotosProdutos : chave === "adicionais" ? fotosAdicionais : null;
  const grade = elemento("div", null, "catalog-layout");
  grade.dataset.cadastro = chave;
  const produtosPorCategoria = new Map();
  if (chave === "categorias") {
    for (const produto of estado.catalogo.produtos) {
      produtosPorCategoria.set(produto.categoriaId, (produtosPorCategoria.get(produto.categoriaId) ?? 0) + 1);
    }
  }
  const lista = elemento("section", null, "panel");
  const { cabecalho, contagem } = cabecalhoLista(() => mostrarCatalogo(chave));
  lista.append(cabecalho);
  const filtro = campoBusca("Buscar " + recurso.singular);
  const pesquisa = elemento("div", null, "catalog-search");
  pesquisa.append(filtro.grupo);
  const categoriasSelecionadas = new Set();
  if (chave === "produtos") {
    const filtros = elemento("div", null, "tabs filtros-produtos");
    filtros.setAttribute("role", "group");
    filtros.setAttribute("aria-label", "Filtrar produtos por categoria");
    for (const nome of ["Lanche", "Bebida"]) {
      const categoria = estado.catalogo.categorias.find(item => normalizarBusca(item.nome) === normalizarBusca(nome));
      if (!categoria) continue;
      const controle = acaoVisual(nome, () => {
        const selecionada = !categoriasSelecionadas.has(categoria.id);
        if (selecionada) categoriasSelecionadas.add(categoria.id);
        else categoriasSelecionadas.delete(categoria.id);
        controle.classList.toggle("active", selecionada);
        controle.setAttribute("aria-pressed", String(selecionada));
        renderizarLista();
      }, normalizarBusca(nome), "");
      controle.setAttribute("aria-pressed", "false");
      filtros.append(controle);
    }
    if (filtros.children.length) pesquisa.append(filtros);
  }
  const resultados = elemento("div");
  lista.append(pesquisa, resultados);
  function abrirFormulario(registro = null) {
    if (!administrador()) return;
    const dialogo = obter("dialogo");
    const cadastro = criarFormularioCatalogo(chave, registro, () => dialogo.close());
    const titulo = cadastro.querySelector("h2");
    titulo.id = "titulo-cadastro-dialogo";
    obter("dialogo-conteudo").replaceChildren(cadastro);
    dialogo.setAttribute("aria-labelledby", titulo.id);
    dialogo.addEventListener("close", () => dialogo.removeAttribute("aria-labelledby"), { once: true });
    dialogo.showModal();
  }
  if (administrador()) {
    const rotulo = recurso.novoCadastro ?? "Novo " + recurso.singular;
    const acao = acaoVisual(rotulo, () => abrirFormulario(), "adicionais", "principal");
    conteudo.querySelector(".pagehead").append(acao);
    if (chave !== "produtos") {
      acao.classList.add("novo-cadastro-dialogo");
      grade.classList.add("catalogo-com-formulario");
    }
  }
  function renderizarLista() {
    resultados.replaceChildren();
    const busca = normalizarBusca(filtro.input.value);
    const registros = estado.catalogo[chave].filter(registro => {
      const correspondeCategoria = !categoriasSelecionadas.size || categoriasSelecionadas.has(registro.categoriaId);
      const texto = normalizarBusca((registro.nome || registro.descricao) + " " + (registro.codigo || ""));
      return correspondeCategoria && texto.includes(busca);
    });
    contagem.textContent = registros.length + (registros.length === 1 ? " cadastro" : " cadastros");
    if (!registros.length) {
      resultados.append(estadoVazio("buscar", busca || categoriasSelecionadas.size ? "Nenhum cadastro encontrado" : "Nenhum cadastro registrado"));
      return;
    }
    const cabecalhos = recurso.campos.map(([, rotulo, tipo]) => ({ texto: rotulo, numero: tipo === "decimal" }));
    if (chave === "categorias") cabecalhos.push({ texto: "Produtos vinculados" });
    if (administrador()) cabecalhos.push({texto:"Ações",acoes:true});
    const {area,corpo} = criarTabela(cabecalhos);
    area.querySelector("table").setAttribute("role","table");
    area.querySelector("thead tr").setAttribute("role","row");
    corpo.setAttribute("role","rowgroup");
    for (const registro of registros) {
      const linha = elemento("tr");
      linha.setAttribute("role","row");
      for (const [nome,rotulo,tipo] of recurso.campos) {
        let valor = registro[nome];
        if (tipo === "decimal") valor = moeda(valor);
        if (tipo === "categoria") valor = estado.catalogo.categorias.find(categoria => categoria.id === registro.categoriaId)?.nome || "Categoria indisponível";
        const celula = celulaTabela(null, rotulo, tipo === "decimal" ? "amount numero" : "");
        celula.setAttribute("role","cell");
        if (nome === "nome" && fotos) {
          const info = elemento("span",null,"record-info");
          const imagem = elemento("span",null,"table-photo");
          imagem.append(fotoCatalogo(registro,fotos));
          info.append(imagem,elemento("span",valor ?? "—","record-name"));
          celula.append(info);
        } else if (chave === "categorias") {
          const tipo = normalizarBusca(registro.nome);
          const doBalcao = tipo === "lanche" || tipo === "bebida";
          const essencial = doBalcao || registro.essencial;
          const info = elemento("span", null, "identidade-categoria");
          const simbolo = elemento("span", null, "simbolo-categoria");
          simbolo.append(iconeBalcao(doBalcao ? tipo : "categorias"));
          info.append(simbolo, elemento("strong", registro.nome));
          if (essencial) info.append(elemento("span", "Essencial", "tag"));
          celula.append(info);
        } else {
          celula.append(elemento("span",valor ?? "—"));
        }
        linha.append(celula);
      }
      if (chave === "categorias") {
        const vinculados = celulaTabela(produtosPorCategoria.get(registro.id) ?? 0, "Produtos vinculados", "amount");
        vinculados.setAttribute("role", "cell");
        linha.append(vinculados);
      }
      if (administrador()) {
        const acoes = celulaTabela(null,"Ações","coluna-acoes");
        acoes.setAttribute("role","cell");
        const grupo = elemento("div",null,"actions");
        const nome = registro.nome || registro.descricao;
        grupo.append(botaoComIcone("editar", "Editar " + nome, () => abrirFormulario(registro)));
        const protegida = chave === "categorias" && (registro.essencial || ["lanche", "bebida"].includes(normalizarBusca(nome)));
        if (!protegida) grupo.append(botaoComIcone("remover", "Excluir " + nome, () => excluirCadastro(chave, registro), "perigo"));
        acoes.append(grupo);
        linha.append(acoes);
      }
      corpo.append(linha);
    }
    resultados.append(area);
  }
  filtro.input.addEventListener("input",renderizarLista);
  renderizarLista();
  grade.append(lista);
  if (grade.classList.contains("catalogo-com-formulario")) {
    const painel = elemento("section", null, "panel cadastro-lateral");
    painel.append(criarFormularioCatalogo(chave));
    grade.append(painel);
  }
  regiao.append(grade);
}

// Seleção da foto é local até salvar o cadastro; o servidor valida e recodifica o arquivo.
function criarCampoFoto(chave, registro, salvar) {
  const grupo = elemento("div", null, "campo-foto");
  const preview = elemento("div", null, "foto-previa");
  const opcoes = elemento("div", null, "foto-opcoes");
  const arquivo = elemento("input");
  arquivo.type = "file";
  arquivo.accept = "image/jpeg,image/png,image/webp";
  arquivo.hidden = true;
  const erro = elemento("p", "", "erro");
  erro.setAttribute("role", "alert");
  const escolher = botao("Selecionar foto", () => arquivo.click());
  const remover = botao("Remover foto", () => {
    revisao++;
    pendente = null;
    processando = false;
    salvar.disabled = false;
    erro.textContent = "";
    mostrar();
  }, "texto perigo");
  const fotos = chave === "produtos" ? fotosProdutos : fotosAdicionais;
  let pendente;
  let revisao = 0;
  let processando = false;

  function mostrar() {
    preview.replaceChildren();
    if (pendente) {
      const img = elemento("img");
      img.src = pendente;
      img.alt = "Prévia da foto selecionada";
      preview.append(img);
      remover.disabled = false;
    } else {
      const item = pendente === null ? { fotoOriginal: null } : (registro || { fotoOriginal: null });
      const foto = fotoCatalogo(item, fotos);
      preview.append(foto);
      remover.disabled = foto.classList.contains("sem-foto");
    }
  }

  arquivo.addEventListener("change", async () => {
    const foto = arquivo.files?.[0];
    arquivo.value = "";
    if (!foto) return;
    const atual = ++revisao;
    erro.textContent = "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(foto.type) || !foto.size || foto.size > 5 * 1024 * 1024) {
      erro.textContent = "Escolha uma foto JPG, PNG ou WebP de até 5 MB.";
      processando = false;
      salvar.disabled = false;
      return;
    }
    processando = true;
    salvar.disabled = true;
    let bitmap;
    try {
      bitmap = await createImageBitmap(foto);
      if (bitmap.width > 4096 || bitmap.height > 4096 || bitmap.width * bitmap.height > 16000000)
        throw new Error("A foto deve ter até 4096 × 4096 pixels (16 megapixels).");
      const escala = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
      const canvas = elemento("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * escala));
      canvas.height = Math.max(1, Math.round(bitmap.height * escala));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const preparada = canvas.toDataURL("image/webp", .84);
      if (atual !== revisao || !grupo.isConnected) return;
      if (!/^data:image\/(webp|png|jpeg);base64,/.test(preparada)) throw new Error("Não foi possível preparar a foto.");
      pendente = preparada;
      mostrar();
    } catch (falha) {
      if (atual === revisao && grupo.isConnected) erro.textContent = falha.message || "Não foi possível abrir a foto.";
    } finally {
      bitmap?.close();
      if (atual === revisao && grupo.isConnected) {
        processando = false;
        salvar.disabled = false;
      }
    }
  });

  const acoesFoto = elemento("div", null, "acoes-foto");
  acoesFoto.append(escolher, remover);
  opcoes.append(elemento("strong", "Foto (opcional)"), arquivo, acoesFoto,
    elemento("small", "JPG, PNG ou WebP · até 5 MB", "secundario"), erro);
  grupo.append(preview, opcoes);
  mostrar();

  return {
    grupo,
    estaProcessando: () => processando,
    preencher: (dto) => {
      if (pendente === undefined) return;
      dto.alterarFoto = true;
      dto.foto = pendente === null ? null : pendente.slice(pendente.indexOf(",") + 1);
    }
  };
}

function criarFormularioCatalogo(chave, registro = null, aoCancelar = null) {
  const recurso = recursos[chave];
  const formulario = elemento("form", null, "form-catalogo editor-form");
  let salvando = false;
  const titulo = registro ? `Editar ${recurso.singular}` : (recurso.novoCadastro ?? `Novo ${recurso.singular}`);
  const topo = elemento("div", null, "modal-head");
  topo.append(elemento("h2", titulo));
  if (aoCancelar) topo.append(botaoComIcone("fechar", "Fechar", aoCancelar));
  formulario.append(topo);
  const campos = elemento("div", null, chave === "produtos" ? "record-fields product-fields" : "record-fields");
  const controles = {};
  for (const [nome, rotulo, tipo] of recurso.campos) {
    const par =
      tipo === "categoria"
        ? seletor(rotulo, estado.catalogo.categorias, registro?.[nome])
        : campo(rotulo, tipo === "decimal" ? "number" : "text", registro?.[nome] ?? "");
    const controle = par.input || par.select;
    controle.required = true;
    if (tipo === "decimal") {
      controle.min = "0";
      controle.step = "0.01";
    } else if (tipo !== "categoria") {
      controle.minLength = chave === "categorias" ? 5 : 3;
      controle.maxLength = nome === "codigo" || chave === "tamanhosbebida" ? 20 : chave === "categorias" ? 50 : 100;
    }
    controles[nome] = controle;
    campos.append(par.grupo);
  }
  let essencial = null;
  if (chave === "categorias") {
    const rotulo = elemento("label", null, "categoria-essencial");
    essencial = elemento("input");
    essencial.type = "checkbox";
    essencial.disabled = ["lanche", "bebida"].includes(normalizarBusca(registro?.nome ?? ""));
    essencial.checked = essencial.disabled || Boolean(registro?.essencial);
    const texto = elemento("span");
    texto.append(elemento("strong", "Essencial"), elemento("small", "Impede a exclusão da categoria.", "muted"));
    rotulo.append(essencial, texto);
    campos.append(rotulo);
  }
  const erro = elemento("p", "", "erro");
  erro.setAttribute("role", "alert");
  const acoes = elemento("div", null, "acoes record-actions modal-foot");
  const rotuloSalvar = aoCancelar ? "Salvar" : "Adicionar";
  const salvar = elemento("button", rotuloSalvar, "principal");
  salvar.type = "submit";
  const foto = ["produtos", "adicionais"].includes(chave) ? criarCampoFoto(chave, registro, salvar) : null;
  const corpo = elemento("div", null, "modal-body");
  if (foto) corpo.append(foto.grupo);
  corpo.append(campos, erro);
  formulario.append(corpo);
  if (aoCancelar) acoes.append(botao("Cancelar", aoCancelar));
  acoes.append(salvar);
  formulario.append(acoes);
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (salvando || foto?.estaProcessando()) return;
    erro.textContent = "";
    const dto = {};
    for (const [nome, , tipo] of recurso.campos)
      dto[nome] = tipo === "decimal" || tipo === "categoria" ? Number(controles[nome].value) : controles[nome].value.trim();
    if (Object.values(dto).some((valor) => valor === "")) {
      erro.textContent = "Preencha os campos sem usar somente espaços.";
      return;
    }
    if (essencial) dto.essencial = essencial.checked;
    foto?.preencher(dto);
    const sessaoDoCadastro = estado.sessao;
    const revisaoDoCadastro = revisaoTela;
    salvando = true;
    formulario.querySelectorAll("input, select, button").forEach((controle) => {
      controle.disabled = true;
    });
    salvar.textContent = "Salvando…";
    try {
      await api(registro ? `${chave}/${registro.id}` : chave, { method: registro ? "PUT" : "POST", body: dto });
      if (estado.sessao !== sessaoDoCadastro || revisaoTela !== revisaoDoCadastro) return;
      formulario.closest("dialog[open]")?.close();
      informar("Cadastro salvo.");
      await mostrarCatalogo(chave);
    } catch (falha) {
      if (estado.sessao !== sessaoDoCadastro) return;
      erro.textContent = falha.message;
      erro.scrollIntoView({ block: "nearest" });
      salvando = false;
      formulario.querySelectorAll("input, select, button").forEach((controle) => {
        controle.disabled = false;
      });
      if (essencial && ["lanche", "bebida"].includes(normalizarBusca(registro?.nome ?? ""))) essencial.disabled = true;
      salvar.textContent = rotuloSalvar;
    }
  });
  return formulario;
}

async function excluirCadastro(chave, registro) {
  const sessao = estado.sessao;
  const revisao = revisaoTela;
  if (!await confirmarAcao("Excluir cadastro?", `Deseja excluir ${registro.nome || registro.descricao}? A exclusão pode ser recusada se houver vínculos com outros cadastros.`, "Excluir cadastro") ||
      estado.sessao !== sessao || revisaoTela !== revisao || !administrador()) return;
  try {
    await api(`${chave}/${registro.id}`, { method: "DELETE" });
    informar("Cadastro excluído.");
    await mostrarCatalogo(chave);
  } catch (erro) {
    informar(erro.message);
  }
}

restaurarSessao();
