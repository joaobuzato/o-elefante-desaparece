/*
  Mural de recados do O Elefante Desaparece (Google Apps Script).
  Este arquivo não roda no site: ele é colado dentro de uma planilha Google.

  Como instalar:
    1. Crie uma planilha nova em https://sheets.new
    2. No menu, Extensões > Apps Script. Apague o que estiver lá, cole este arquivo e salve.
    3. Implantar > Nova implantação > tipo "App da Web".
         Executar como: Eu
         Quem pode acessar: Qualquer pessoa
    4. Autorize e copie a URL que termina em /exec.
    5. Cole essa URL em URL_MURAL, no arquivo assets/mural.js.

  Para aprovar um recado: marque a caixinha na coluna "aprovado" da aba "recados".

  Se mudar este código depois: Implantar > Gerenciar implantações > editar >
  Versão "Nova versão". Assim a URL continua a mesma.
*/

// A linha abaixo não é enfeite: ela limita o script a esta planilha, sem acesso às outras.
/** @OnlyCurrentDoc */

var ABA = "recados";
var MAX_NOME = 40;
var MAX_MENSAGEM = 500;
// total na planilha, aprovados ou não; apagar linhas inteiras libera espaço
var MAX_RECADOS = 200;

function abaDosRecados() {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var aba = planilha.getSheetByName(ABA);
  if (!aba) {
    aba = planilha.insertSheet(ABA);
    aba.appendRow(["data", "nome", "mensagem", "aprovado"]);
    aba.setFrozenRows(1);
  }
  return aba;
}

function responder(corpo) {
  return ContentService.createTextOutput(JSON.stringify(corpo)).setMimeType(ContentService.MimeType.JSON);
}

// Entrega só os aprovados, do mais novo para o mais antigo.
function doGet() {
  var recados = abaDosRecados().getDataRange().getValues().slice(1)
    .filter(function (linha) { return linha[3] === true; })
    .reverse()
    .map(function (linha) {
      return {
        data: linha[0] instanceof Date ? linha[0].toISOString() : "",
        nome: String(linha[1]),
        mensagem: String(linha[2])
      };
    });
  return responder({ recados: recados });
}

// Recebe um recado novo, sempre como não aprovado.
function doPost(e) {
  var campos = (e && e.parameter) || {};
  // campo escondido no site: só robô preenche
  if (campos.armadilha) return responder({ ok: true });

  var nome = String(campos.nome || "").replace(/\s+/g, " ").trim();
  var mensagem = String(campos.mensagem || "").replace(/\r\n/g, "\n").trim();
  if (!nome || !mensagem) return responder({ ok: false, erro: "Preencha o nome e a mensagem." });
  if (nome.length > MAX_NOME || mensagem.length > MAX_MENSAGEM) {
    return responder({ ok: false, erro: "O nome ou a mensagem passou do tamanho." });
  }

  var trava = LockService.getScriptLock();
  trava.waitLock(10000);
  try {
    var aba = abaDosRecados();
    // a primeira linha é o cabeçalho
    if (aba.getLastRow() - 1 >= MAX_RECADOS) {
      return responder({ ok: false, erro: "O mural está cheio no momento." });
    }
    // o apóstrofo faz a planilha guardar como texto, nunca como fórmula
    aba.appendRow([new Date(), "'" + nome, "'" + mensagem, false]);
    aba.getRange(aba.getLastRow(), 4).insertCheckboxes();
  } finally {
    trava.releaseLock();
  }
  return responder({ ok: true });
}
