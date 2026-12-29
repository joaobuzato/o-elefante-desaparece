/* Monta as janelas, o letreiro, o player, a lista e o contador em todas as páginas. */
(function () {
  "use strict";

  var corpo = document.body;
  var raiz = corpo.dataset.raiz || "";      // "" na inicial, "../" dentro de posts/
  var slug = corpo.dataset.post || "";      // vazio na inicial
  var conteudo = document.getElementById("conteudo");

  var posts = (window.POSTS || []).slice().sort(function (a, b) {
    return b.data.localeCompare(a.data);
  });
  var atual = posts.filter(function (p) { return p.slug === slug; })[0] || null;

  // Post com "audio" é do tipo música; sem "audio", é post de texto.
  var musicas = posts.filter(function (p) { return p.audio; });
  var textos = posts.filter(function (p) { return !p.audio; });
  var atualEhMusica = Boolean(atual && atual.audio);

  function el(tag, attrs, filhos) {
    var no = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "texto") no.textContent = attrs[k];
      else no.setAttribute(k, attrs[k]);
    });
    (filhos || []).forEach(function (f) { no.appendChild(f); });
    return no;
  }

  function dataBR(iso) {
    var p = iso.split("-");
    return p[2] + "/" + p[1] + "/" + p[0];
  }

  function janela(titulo, miolo, classe) {
    var botoes = el("span", { "class": "janela-botoes", "aria-hidden": "true" }, [
      el("span", { texto: "_" }), el("span", { texto: "□" }), el("span", { texto: "×" })
    ]);
    return el("section", { "class": "janela " + (classe || "") }, [
      el("div", { "class": "barra" }, [el("h2", { texto: titulo }), botoes]),
      el("div", { "class": "miolo" }, [miolo])
    ]);
  }

  /* ---------- cabeçalho e letreiro ---------- */
  function cabecalho() {
    return el("header", { "class": "topo" }, [
      el("a", { href: raiz + "index.html", "class": "marca" }, [
        el("img", { src: raiz + "images/elefante.svg", alt: "", width: "64", height: "64" }),
        el("h1", { texto: "O Elefante Desaparece" })
      ]),
      el("div", { "class": "letreiro" }, [
        el("p", { texto: window.LETREIRO || "" })
      ])
    ]);
  }

  /* ---------- player ---------- */
  function criarPlayer() {
    var audio = el("audio", { preload: "metadata" });
    var tempo = el("span", { "class": "lcd-tempo", texto: "00:00" });
    var faixa = el("span", { "class": "lcd-faixa", texto: "---" });
    var estado = el("span", { "class": "lcd-estado", role: "status", texto: "PARADO" });
    var barras = el("span", { "class": "visor-barras", "aria-hidden": "true" });
    for (var i = 0; i < 14; i++) barras.appendChild(el("i"));

    var progresso = el("input", { type: "range", min: "0", max: "1000", value: "0", "class": "progresso", "aria-label": "Posição na faixa" });
    var volume = el("input", { type: "range", min: "0", max: "100", value: "80", "class": "volume", "aria-label": "Volume" });

    function botao(rotulo, simbolo, acao) {
      var b = el("button", { type: "button", "aria-label": rotulo, title: rotulo, texto: simbolo });
      b.addEventListener("click", acao);
      return b;
    }

    var indice = -1;
    var aoTrocar = function () {};

    function carregar(i, tocar) {
      if (!musicas.length) return;
      indice = (i + musicas.length) % musicas.length;
      var p = musicas[indice];
      audio.src = raiz + p.audio;
      faixa.textContent = p.faixa;
      tempo.textContent = "00:00";
      progresso.value = 0;
      estado.textContent = "PARADO";
      aoTrocar(p);
      if (tocar) play();
    }

    function play() {
      var promessa = audio.play();
      if (promessa) promessa.catch(function () {
        if (!audio.error) estado.textContent = "CLIQUE EM TOCAR";
      });
    }

    function parar() {
      audio.pause();
      audio.currentTime = 0;
      estado.textContent = "PARADO";
    }

    var raizPlayer = el("div", { "class": "player" }, [
      el("div", { "class": "lcd" }, [tempo, faixa, barras, estado]),
      progresso,
      el("div", { "class": "controles" }, [
        botao("Faixa anterior", "|◀︎", function () { carregar(indice - 1, true); }),
        botao("Tocar", "▶︎", play),
        botao("Pausar", "❚❚", function () { audio.pause(); }),
        botao("Parar", "■", parar),
        botao("Próxima faixa", "▶︎|", function () { carregar(indice + 1, true); }),
        el("label", { "class": "vol" }, [el("span", { texto: "VOL" }), volume])
      ]),
      audio
    ]);

    audio.volume = 0.8;
    volume.addEventListener("input", function () { audio.volume = volume.value / 100; });
    progresso.addEventListener("input", function () {
      if (isFinite(audio.duration)) audio.currentTime = (progresso.value / 1000) * audio.duration;
    });
    audio.addEventListener("timeupdate", function () {
      var s = Math.floor(audio.currentTime);
      tempo.textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
      if (isFinite(audio.duration) && audio.duration > 0) {
        progresso.value = Math.round((audio.currentTime / audio.duration) * 1000);
      }
    });
    audio.addEventListener("play", function () {
      raizPlayer.classList.add("tocando");
      estado.textContent = "TOCANDO";
    });
    audio.addEventListener("pause", function () {
      raizPlayer.classList.remove("tocando");
      if (audio.currentTime > 0 && !audio.ended) estado.textContent = "PAUSADO";
    });
    audio.addEventListener("error", function () {
      raizPlayer.classList.remove("tocando");
      estado.textContent = "ARQUIVO NÃO ENCONTRADO";
    });
    audio.addEventListener("ended", function () {
      // Num post de música, a faixa só para; nas outras páginas segue a playlist.
      if (!atualEhMusica && indice < musicas.length - 1) carregar(indice + 1, true);
      else parar();
    });

    return {
      no: raizPlayer,
      tocar: function (i) { carregar(i, true); },
      carregar: function (i) { carregar(i, false); },
      aoTrocar: function (fn) { aoTrocar = fn; }
    };
  }

  /* ---------- lista de músicas ---------- */
  function criarLista(player) {
    var linhas = {};
    var corpoTabela = el("tbody");

    musicas.forEach(function (p, i) {
      var ouvir = el("button", { type: "button", "aria-label": "Ouvir " + p.faixa, texto: "▶︎ ouvir" });
      ouvir.addEventListener("click", function () { player.tocar(i); });

      var link = el("a", { href: raiz + "posts/" + p.slug + ".html", texto: p.titulo });
      if (p.slug === slug) link.setAttribute("aria-current", "page");

      var tr = el("tr", {}, [
        el("td", { "class": "col-data", texto: dataBR(p.data) }),
        el("td", {}, [link, el("small", { texto: "♪ " + p.faixa })]),
        el("td", { "class": "col-ouvir" }, [ouvir])
      ]);
      linhas[p.slug] = tr;
      corpoTabela.appendChild(tr);
    });

    player.aoTrocar(function (p) {
      Object.keys(linhas).forEach(function (s) {
        linhas[s].classList.toggle("selecionada", s === p.slug);
      });
    });

    return el("table", { "class": "lista" }, [
      el("thead", {}, [el("tr", {}, [
        el("th", { texto: "Data" }), el("th", { texto: "Música" }), el("th", { texto: "Ouvir" })
      ])]),
      corpoTabela
    ]);
  }

  /* ---------- posts de texto (só na inicial) ---------- */
  function criarNovidades() {
    return el("div", { "class": "novidades" }, textos.map(function (p) {
      var links = [el("a", { href: raiz + "posts/" + p.slug + ".html", "aria-label": "Ver mais: " + p.titulo, texto: "ver mais »" })];
      if (p.original) {
        links.push(el("a", { href: p.original, target: "_blank", rel: "noopener noreferrer", texto: "artigo original ↗︎" }));
      }
      return el("article", {}, [
        el("h3", { texto: p.titulo }),
        el("small", { texto: dataBR(p.data) }),
        el("p", { texto: p.resumo || "" }),
        el("div", { "class": "novidades-links" }, links)
      ]);
    }));
  }

  /* ---------- contador (só deste navegador) ---------- */
  function contador() {
    var n = 1;
    try {
      n = (parseInt(localStorage.getItem("elefante-visitas"), 10) || 0) + 1;
      localStorage.setItem("elefante-visitas", String(n));
    } catch (e) { /* armazenamento bloqueado: mostra 1 */ }

    var digitos = el("span", { "class": "digitos", "aria-label": String(n) });
    String(n).padStart(6, "0").split("").forEach(function (d) {
      digitos.appendChild(el("b", { "aria-hidden": "true", texto: d }));
    });
    return el("footer", { "class": "janela rodape" }, [
      el("span", { texto: "Suas visitas neste navegador:" }),
      digitos
    ]);
  }

  /* ---------- montagem ---------- */
  var pagina = el("div", { "class": "pagina" });
  pagina.appendChild(cabecalho());

  var tituloPost = atual
    ? atual.titulo + " - " + dataBR(atual.data)
    : (slug ? "Post fora da lista" : "Bem-vindo.txt");

  var player = criarPlayer();
  var lista = criarLista(player);

  corpo.insertBefore(pagina, conteudo);
  pagina.appendChild(janela(tituloPost, conteudo, "janela-post"));

  if (slug && !atual) {
    pagina.appendChild(janela("Aviso", el("p", {
      texto: "Este post ainda não está em assets/lista.js. Acrescente um bloco com slug \"" + slug + "\"."
    })));
  } else if (musicas.length) {
    pagina.appendChild(janela("Player", player.no, "janela-player"));
    player.carregar(atualEhMusica ? musicas.indexOf(atual) : 0);
  }

  if (musicas.length) {
    pagina.appendChild(janela(atualEhMusica ? "Outras músicas" : "Músicas disponíveis", lista, "janela-lista"));
  }
  if (!slug && textos.length) {
    pagina.appendChild(janela("Outros posts", criarNovidades(), "janela-novidades"));
  }
  pagina.appendChild(contador());

  /* ---------- fotos: clicar abre a imagem em nova guia, para baixar ---------- */
  // O elefante do cabeçalho fica de fora: ele já é o link para a inicial.
  conteudo.querySelectorAll("img").forEach(function (img) {
    if (img.closest("a")) return;
    var link = el("a", { href: img.getAttribute("src"), target: "_blank", rel: "noopener", title: "Abrir imagem em nova guia" });
    img.replaceWith(link);
    link.appendChild(img);
  });
})();
