/* Formulário de inserção e edição de posts e da página inicial. Só funciona em localhost, com admin/servidor.js. */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const aviso = $("aviso");
  const form = $("form");

  if (!["localhost", "127.0.0.1"].includes(location.hostname)) {
    aviso.textContent = "Esta página só funciona no computador de quem cuida do site (localhost).";
    return;
  }

  const INICIAL = "_inicial"; // valor da página inicial no seletor
  const endereco = (s) => (s === INICIAL ? "/api/inicial" : "/api/posts/" + s);

  let slug = "";          // vazio = post novo
  let fotos = [];         // { arquivo } já salvas ou { file } novas, com legenda
  let musicaAtual = null; // música já salva no post
  let removerMusica = false;
  let mudou = false;

  const tamanho = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.ceil(b / 1024) + " KB");

  function hoje() {
    const d = new Date();
    return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  function el(tag, attrs, filhos) {
    const no = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === "texto") no.textContent = v;
      else no.setAttribute(k, v);
    });
    (filhos || []).forEach((f) => no.append(f));
    return no;
  }

  function campo(rotulo, tag, attrs, valor) {
    const entrada = el(tag, attrs);
    entrada.value = valor || "";
    return el("label", {}, [rotulo, entrada]);
  }

  function botaoRemover(rotulo, acao) {
    const b = el("button", { type: "button", texto: rotulo });
    b.addEventListener("click", () => { mudou = true; acao(); });
    return b;
  }

  function item(classe, campos) {
    const caixa = el("div", { class: "item " + classe }, campos);
    caixa.append(botaoRemover("remover", () => caixa.remove()));
    return caixa;
  }

  const novoBloco = (b = {}) => $("blocos").append(item("bloco", [
    campo("Título do bloco", "input", { type: "text", class: "b-titulo" }, b.titulo),
    campo("Texto", "textarea", { rows: "6", class: "b-texto" }, b.texto),
  ]));
  const novoVideo = (id) => $("videos").append(item("video-item", [
    campo("Link do vídeo", "input", { type: "url", class: "v-url", placeholder: "https://www.youtube.com/watch?v=..." },
      id ? "https://www.youtube.com/watch?v=" + id : ""),
  ]));
  const novoLink = (l = {}) => $("links").append(item("link", [
    campo("Nome do link", "input", { type: "text", class: "l-rotulo" }, l.rotulo),
    campo("Endereço", "input", { type: "url", class: "l-url", placeholder: "https://" }, l.url),
  ]));

  function desenharFotos() {
    $("lista-fotos").replaceChildren(...fotos.map((f) => {
      if (f.file && !f.previa) f.previa = URL.createObjectURL(f.file);
      const legenda = campo(f.file ? "Legenda (" + f.file.name + ", " + tamanho(f.file.size) + ")" : "Legenda", "input", { type: "text" }, f.legenda);
      legenda.querySelector("input").addEventListener("input", (e) => { f.legenda = e.target.value; });
      return el("div", { class: "item foto" }, [
        el("img", { src: f.previa || "../" + f.arquivo, alt: "" }),
        legenda,
        botaoRemover("remover", () => { fotos.splice(fotos.indexOf(f), 1); desenharFotos(); }),
      ]);
    }));
  }

  function atualizarTipo() {
    const temArquivo = $("musica").files.length > 0;
    const temMusica = temArquivo || Boolean(musicaAtual && !removerMusica);
    $("tipo").textContent = temMusica ? "Música (entra no player)" : "Texto (aparece em Outros posts)";
    $("so-texto").hidden = temMusica;
    $("musica-atual").hidden = !musicaAtual;
    if (musicaAtual) {
      $("musica-atual").textContent = removerMusica ? "A música será tirada do post ao salvar."
        : temArquivo ? "A música atual será trocada pelo novo arquivo." : "Música atual: " + musicaAtual.audio;
    }
    $("tirar-musica").hidden = !musicaAtual || removerMusica;
  }

  function preencher(d) {
    slug = d ? d.slug : "";
    form.reset();
    ["blocos", "videos", "links"].forEach((id) => $(id).replaceChildren());
    const inicial = slug === INICIAL;
    document.querySelectorAll(".so-post").forEach((no) => { no.hidden = inicial; });
    document.querySelectorAll(".so-inicial").forEach((no) => { no.hidden = !inicial; });
    $("salvar").textContent = inicial ? "Salvar página inicial" : "Salvar post";
    $("letreiro").value = (d && d.letreiro) || "";
    $("titulo").value = (d && d.titulo) || "";
    $("data").value = (d && d.data) || hoje();
    $("resumo").value = d && !d.musica ? d.resumo || "" : "";
    $("original").value = (d && d.original) || "";
    fotos = d ? d.fotos.map((f) => ({ arquivo: f.arquivo, legenda: f.legenda })) : [];
    musicaAtual = (d && d.musica) || null;
    removerMusica = false;
    $("faixa").value = musicaAtual ? musicaAtual.faixa : "";
    (d && d.blocos.length ? d.blocos : [{}]).forEach(novoBloco);
    if (d) { d.videos.forEach(novoVideo); d.links.forEach(novoLink); }
    desenharFotos();
    atualizarTipo();
    $("resultado").hidden = true;
    mudou = false;
  }

  async function pedir(url, opcoes) {
    const resposta = await fetch(url, opcoes);
    const corpo = await resposta.json().catch(() => null);
    if (!resposta.ok || !corpo) throw new Error((corpo && corpo.erro) || "O servidor respondeu " + resposta.status + ".");
    return corpo;
  }

  async function carregarLista() {
    const posts = await pedir("/api/posts");
    const opcoes = posts.map((p) => {
      const o = el("option", { value: p.slug, texto: p.titulo + (p.editavel ? "" : " (feito à mão)") });
      o.disabled = !p.editavel;
      return o;
    });
    $("post").replaceChildren(
      el("option", { value: "", texto: "+ Novo post" }),
      el("option", { value: INICIAL, texto: "★ Página inicial" }),
      ...opcoes,
    );
    $("post").value = slug;
  }

  $("post").addEventListener("change", async () => {
    const escolhido = $("post").value;
    if (mudou && !confirm("Descartar o que ainda não foi salvo?")) { $("post").value = slug; return; }
    try {
      preencher(escolhido ? await pedir(endereco(escolhido)) : null);
      aviso.hidden = true;
    } catch (e) {
      aviso.hidden = false;
      aviso.className = "caixa erro";
      aviso.textContent = e.message;
    }
  });

  $("mais-bloco").addEventListener("click", () => novoBloco());
  $("mais-video").addEventListener("click", () => novoVideo());
  $("mais-link").addEventListener("click", () => novoLink());
  $("fotos").addEventListener("change", () => {
    for (const file of $("fotos").files) fotos.push({ file, legenda: "" });
    $("fotos").value = "";
    desenharFotos();
  });
  $("musica").addEventListener("change", () => { removerMusica = false; atualizarTipo(); });
  $("tirar-musica").addEventListener("click", () => {
    removerMusica = true;
    mudou = true;
    $("musica").value = "";
    atualizarTipo();
  });
  form.addEventListener("input", () => { mudou = true; });
  window.addEventListener("beforeunload", (e) => { if (mudou) e.preventDefault(); });

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const todos = (sel, fn) => [...document.querySelectorAll(sel)].map(fn);
    const envio = new FormData();
    const inicial = slug === INICIAL;
    let novas = 0;
    const dados = {
      slug,
      titulo: $("titulo").value,
      data: $("data").value,
      resumo: $("resumo").value,
      original: $("original").value,
      faixa: $("faixa").value,
      letreiro: $("letreiro").value,
      removerMusica,
      blocos: todos(".bloco", (b) => ({ titulo: b.querySelector(".b-titulo").value, texto: b.querySelector(".b-texto").value })),
      videos: todos(".v-url", (v) => v.value),
      links: todos(".link", (l) => ({ rotulo: l.querySelector(".l-rotulo").value, url: l.querySelector(".l-url").value })),
      fotos: fotos.map((f) => {
        if (!f.file) return { arquivo: f.arquivo, legenda: f.legenda };
        envio.append("fotos", f.file);
        return { novo: novas++, legenda: f.legenda };
      }),
    };
    envio.append("dados", JSON.stringify(dados));
    if ($("musica").files[0]) envio.append("musica", $("musica").files[0]);

    const resultado = $("resultado");
    resultado.hidden = false;
    resultado.className = "caixa";
    resultado.textContent = "Salvando e otimizando os arquivos... músicas grandes demoram um pouco.";
    $("salvar").disabled = true;
    $("post").disabled = true;

    let salvo;
    try {
      salvo = await pedir(inicial ? "/api/inicial" : "/api/posts", { method: "POST", headers: { "X-Elefante": "1" }, body: envio });
    } catch (e) {
      resultado.className = "caixa erro";
      resultado.textContent = "Não salvou: " + e.message;
      return;
    } finally {
      $("salvar").disabled = false;
      $("post").disabled = false;
    }

    // recarrega o post salvo, para que um novo "Salvar" edite em vez de duplicar
    slug = salvo.slug;
    preencher(await pedir(endereco(salvo.slug)));
    await carregarLista();
    resultado.hidden = false;
    resultado.replaceChildren(
      inicial ? "Página inicial salva. " : "Post salvo como " + (salvo.tipo === "musica" ? "música" : "texto") + ". ",
      el("a", { href: salvo.url, target: "_blank", texto: inicial ? "ver a página" : "ver o post" }),
      el("ul", {}, salvo.otimizados.map((o) => el("li", { texto: o.nome + ": " + tamanho(o.antes) + " → " + tamanho(o.depois) }))),
    );
  });

  carregarLista().then(() => {
    preencher(null);
    aviso.hidden = true;
    $("escolha").hidden = false;
    form.hidden = false;
  }).catch(() => {
    aviso.className = "caixa erro";
    aviso.textContent = "Não achei o servidor de inserção. Na pasta do projeto, rode: node admin/servidor.js";
  });
})();
