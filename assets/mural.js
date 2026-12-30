/* Janela "Mural de recados" da página inicial. Os recados ficam numa planilha Google (ver mural/apps-script.gs). */
(function () {
  "use strict";

  // Cole aqui a URL do App da Web (termina em /exec). Vazia: o mural não aparece.
  var URL_MURAL = "https://script.google.com/macros/s/AKfycbyCRIZoZXTpvQUnCXxm_nhTr5N1jJVq7JW9RzB4YZ18SJUBjj5vRIQd-OPXL7p9FdIx/exec";

  var pagina = document.querySelector(".pagina");
  if (!URL_MURAL || !pagina) return;

  function el(tag, attrs, filhos) {
    var no = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "texto") no.textContent = attrs[k];
      else no.setAttribute(k, attrs[k]);
    });
    (filhos || []).forEach(function (f) { no.append(f); });
    return no;
  }

  function pedir(opcoes) {
    return fetch(URL_MURAL, opcoes).then(function (r) {
      if (!r.ok) throw new Error("resposta " + r.status);
      return r.json();
    });
  }

  var nome = el("input", { type: "text", name: "nome", maxlength: "40", required: "", autocomplete: "nickname" });
  var mensagem = el("textarea", { name: "mensagem", maxlength: "500", required: "", rows: "3" });
  var armadilha = el("input", { type: "text", name: "armadilha", "class": "armadilha", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
  var botao = el("button", { type: "submit", texto: "Deixar recado" });
  var estado = el("p", { role: "status" });
  var form = el("form", { "class": "mural-form" }, [
    el("label", {}, ["Nome", nome]),
    el("label", {}, ["Mensagem", mensagem]),
    armadilha,
    botao,
    estado
  ]);
  var lista = el("div", { "class": "novidades mural-lista" }, [el("p", { texto: "Carregando recados..." })]);

  var botoes = el("span", { "class": "janela-botoes", "aria-hidden": "true" }, [
    el("span", { texto: "_" }), el("span", { texto: "□" }), el("span", { texto: "×" })
  ]);
  var janela = el("section", { "class": "janela janela-mural" }, [
    el("div", { "class": "barra" }, [el("h2", { texto: "Mural de recados" }), botoes]),
    el("div", { "class": "miolo" }, [form, lista])
  ]);
  pagina.insertBefore(janela, pagina.querySelector(".rodape"));

  form.addEventListener("submit", function (evento) {
    evento.preventDefault();
    var envio = new URLSearchParams(new FormData(form));
    botao.disabled = true;
    estado.textContent = "Enviando...";
    pedir({ method: "POST", body: envio }).then(function (resposta) {
      if (!resposta.ok) {
        estado.textContent = resposta.erro || "Não deu para enviar o recado.";
        return;
      }
      form.reset();
      estado.textContent = "Recado enviado! Ele aparece aqui depois de aprovado.";
    }).catch(function () {
      estado.textContent = "Não deu para enviar o recado. Tente de novo mais tarde.";
    }).then(function () {
      botao.disabled = false;
    });
  });

  pedir().then(function (resposta) {
    // textContent em tudo: o que o visitante escreveu nunca vira HTML
    var recados = resposta.recados.map(function (r) {
      return el("article", {}, [
        el("h3", { texto: r.nome }),
        el("small", { texto: r.data ? new Date(r.data).toLocaleDateString("pt-BR") : "" }),
        el("p", { texto: r.mensagem })
      ]);
    });
    lista.replaceChildren.apply(lista, recados.length ? recados : [el("p", { texto: "Ainda não há recados. Deixe o primeiro!" })]);
  }).catch(function () {
    lista.replaceChildren(el("p", { texto: "Não deu para carregar os recados agora." }));
  });
})();
