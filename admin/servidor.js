/*
  Servidor local da página de inserção. Uso, na pasta do projeto:

      node admin/servidor.js

  e abra http://localhost:8123/admin/

  Só escuta no próprio computador. Não precisa de pacotes do npm;
  precisa do ffmpeg para otimizar fotos e músicas.
*/
"use strict";

const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { execFile } = require("child_process");

const RAIZ = path.resolve(__dirname, "..");
const PORTA = Number(process.env.PORT) || 8123;
const HOSTS = ["localhost:" + PORTA, "127.0.0.1:" + PORTA];
const LIMITE = 500 * 1024 * 1024;

const LISTA = path.join(RAIZ, "assets", "lista.js");
const DADOS = path.join(RAIZ, "posts", "dados");
const LIXEIRA = path.join(RAIZ, "originais", "lixeira");

const TIPOS = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg",
};

class ErroDoUsuario extends Error {}

/* ---------- utilidades ---------- */
function rodar(programa, args) {
  return new Promise((ok, falha) => {
    execFile(programa, args, { windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (erro, saida, stderr) => {
      if (!erro) return ok(saida);
      if (erro.code === "ENOENT") return falha(new ErroDoUsuario("Não encontrei o " + programa + ". Instale o ffmpeg e reinicie o servidor."));
      falha(new ErroDoUsuario(String(stderr || erro.message).trim().split("\n").slice(-2).join(" ")));
    });
  });
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function criarSlug(titulo) {
  return titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
}

function idYoutube(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let id = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = u.pathname === "/watch" ? u.searchParams.get("v") : (/^\/(?:embed|shorts|live)\/([^/]+)/.exec(u.pathname) || [])[1];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

function enderecoWeb(url) {
  let u;
  try { u = new URL(url); } catch { throw new ErroDoUsuario("Link inválido: " + url); }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new ErroDoUsuario("Use um link que comece com http:// ou https://: " + url);
  return u.href;
}

const carimbo = () => Date.now().toString(36);

function paraLixeira(arquivo, copiar) {
  if (!fs.existsSync(arquivo)) return;
  fs.mkdirSync(LIXEIRA, { recursive: true });
  const destino = path.join(LIXEIRA, carimbo() + "-" + path.basename(arquivo));
  fs.copyFileSync(arquivo, destino);
  if (!copiar) fs.unlinkSync(arquivo);
}

/* ---------- lista.js ---------- */
function lerLista() {
  const fonte = fs.readFileSync(LISTA, "utf8");
  const janela = {};
  try {
    vm.runInNewContext(fonte, { window: janela }, { timeout: 1000 });
  } catch (e) {
    throw new ErroDoUsuario("assets/lista.js tem um erro de digitação: " + e.message);
  }
  return { fonte, posts: JSON.parse(JSON.stringify(janela.POSTS || [])), letreiro: janela.LETREIRO || "" };
}

function gravarLista(lista) {
  const cabecalho = (lista.fonte.match(/^\s*\/\*[\s\S]*?\*\//) || [""])[0].trim();
  const posts = JSON.stringify(lista.posts, null, 2).replace(/^(\s*)"([A-Za-z_]\w*)":/gm, "$1$2:");
  paraLixeira(LISTA, true);
  fs.writeFileSync(LISTA, cabecalho + "\n\nwindow.LETREIRO = " + JSON.stringify(lista.letreiro) + ";\n\nwindow.POSTS = " + posts + ";\n");
}

function lerDados(slug) {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const arquivo = path.join(DADOS, slug + ".json");
  return fs.existsSync(arquivo) ? JSON.parse(fs.readFileSync(arquivo, "utf8")) : null;
}

/* ---------- mídia ---------- */
async function otimizarFoto(entrada, saida) {
  // fundo branco (para PNG transparente), no máximo 960 px de largura, sem metadados (GPS etc.)
  await rodar("ffmpeg", ["-v", "error", "-y", "-i", entrada, "-frames:v", "1", "-update", "1", "-map_metadata", "-1",
    "-vf", "format=rgba,split[a][b];[a]drawbox=c=white:t=fill:replace=1[f];[f][b]overlay=format=auto,scale='min(960,iw)':-2,format=yuvj420p",
    "-q:v", "4", saida]);
  const [largura, altura] = (await rodar("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", saida])).trim().split(",").map(Number);
  return { largura, altura };
}

async function otimizarMusica(entrada, saida) {
  const info = JSON.parse(await rodar("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name,bit_rate", "-of", "json", entrada]));
  const faixa = (info.streams || [])[0];
  if (!faixa) throw new ErroDoUsuario("O arquivo de música não tem áudio.");
  // MP3 já leve é só copiado, para não perder qualidade recomprimindo
  const copiar = faixa.codec_name === "mp3" && Number(faixa.bit_rate) <= 200000;
  await rodar("ffmpeg", ["-v", "error", "-y", "-i", entrada, "-map", "0:a:0", "-map_metadata", "-1",
    ...(copiar ? ["-c:a", "copy"] : ["-c:a", "libmp3lame", "-b:a", "192k"]), saida]);
}

async function guardarEnvio(arquivo, pasta, nome) {
  const ext = (path.extname(arquivo.name).toLowerCase().match(/^\.[a-z0-9]{1,5}$/) || [""])[0];
  const destino = path.join(pasta, nome + ext);
  fs.writeFileSync(destino, Buffer.from(await arquivo.arrayBuffer()));
  return destino;
}

/* ---------- HTML do post ---------- */
function paragrafos(texto) {
  return texto.replace(/\r\n/g, "\n").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) =>
    "      <p>" + esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>") + "</p>");
}

function blocoTexto(titulo, linhas) {
  return ['    <div class="texto">', ...(titulo ? ["      <h3>" + esc(titulo) + "</h3>"] : []), ...linhas, "    </div>"].join("\n");
}

function htmlDoPost(d) {
  const partes = [];

  if (d.fotos.length) {
    partes.push(['    <div class="fotos">', ...d.fotos.map((f) => [
      "      <figure>",
      '        <img src="../' + esc(encodeURI(f.arquivo)) + '" alt="' + esc(f.legenda || "Foto do post " + d.titulo) + '"' +
        (f.largura ? ' width="' + f.largura + '" height="' + f.altura + '"' : "") + ' loading="lazy">',
      ...(f.legenda ? ["        <figcaption>" + esc(f.legenda) + "</figcaption>"] : []),
      "      </figure>",
    ].join("\n")), "    </div>"].join("\n"));
  }

  for (const b of d.blocos) partes.push(blocoTexto(b.titulo, paragrafos(b.texto)));

  if (d.videos.length) {
    partes.push(blocoTexto("Vídeos", d.videos.map((id) =>
      '      <iframe class="video" src="https://www.youtube-nocookie.com/embed/' + id + '" title="Vídeo do YouTube" loading="lazy" ' +
      'referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>')));
  }

  const links = d.links.concat(d.original ? [{ rotulo: "Artigo original", url: d.original }] : []);
  if (links.length) {
    partes.push(blocoTexto("Links", ["      <ul>", ...links.map((l) =>
      '        <li><a href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + esc(l.rotulo || l.url) + "</a></li>"), "      </ul>"]));
  }

  if (!d.blocos.length && !d.videos.length && !links.length) partes.push(blocoTexto(d.titulo, []));

  return `<!DOCTYPE html>
<!-- Gerado pela página de inserção (admin). Edite por lá: mudanças feitas à mão aqui são sobrescritas. -->
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(d.titulo)} :: O Elefante Desaparece</title>
  <link rel="icon" href="../images/elefante.svg" type="image/svg+xml">
  <link rel="stylesheet" href="../assets/style.css">
</head>
<body data-raiz="../" data-post="${d.slug}">

  <main id="conteudo">
${partes.join("\n\n")}
  </main>

  <noscript><p>Ligue o JavaScript para ver o player e a lista de músicas.</p></noscript>
  <script src="../assets/lista.js"></script>
  <script src="../assets/site.js"></script>
</body>
</html>
`;
}

/* ---------- salvar ---------- */
async function salvar(form) {
  const p = JSON.parse(String(form.get("dados") || "{}"));
  const limpo = (v) => String(v || "").trim();

  const titulo = limpo(p.titulo);
  if (!titulo) throw new ErroDoUsuario("Preencha o título.");
  const data = limpo(p.data);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new ErroDoUsuario("Preencha a data.");

  const lista = lerLista();
  const editando = Boolean(p.slug);
  const antigo = editando ? lerDados(p.slug) : null;
  if (editando && !antigo) throw new ErroDoUsuario("Este post não foi criado pela página e não pode ser editado por aqui.");

  let slug = p.slug;
  if (!editando) {
    const base = criarSlug(titulo);
    if (!base) throw new ErroDoUsuario("O título precisa ter letras ou números.");
    const ocupado = (s) => s === "modelo" || fs.existsSync(path.join(RAIZ, "posts", s + ".html")) || lista.posts.some((x) => x.slug === s);
    slug = base;
    for (let n = 2; ocupado(slug); n++) slug = base + "-" + n;
  }

  const blocos = (p.blocos || []).map((b) => ({ titulo: limpo(b.titulo), texto: limpo(b.texto) })).filter((b) => b.titulo || b.texto);
  const links = (p.links || []).filter((l) => limpo(l.url)).map((l) => ({ rotulo: limpo(l.rotulo), url: enderecoWeb(limpo(l.url)) }));
  const videos = (p.videos || []).map(limpo).filter(Boolean).map((v) => {
    const id = /^[A-Za-z0-9_-]{11}$/.test(v) ? v : idYoutube(v);
    if (!id) throw new ErroDoUsuario("Não reconheci este link do YouTube: " + v);
    return id;
  });
  const original = limpo(p.original) ? enderecoWeb(limpo(p.original)) : "";

  // Tudo é convertido numa pasta temporária; o projeto só muda se nada falhar.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "elefante-"));
  try {
    const enviadas = form.getAll("fotos");
    const marca = carimbo();
    const novos = [];      // { de, para } copiados para o projeto no fim
    const originais = [];  // { de, nome }
    const otimizados = [];
    const fotos = [];

    for (const f of p.fotos || []) {
      const legenda = limpo(f.legenda);
      if (f.arquivo) {
        const existente = antigo && antigo.fotos.find((x) => x.arquivo === f.arquivo);
        if (!existente) throw new ErroDoUsuario("Foto desconhecida: " + f.arquivo);
        fotos.push({ ...existente, legenda });
        continue;
      }
      const envio = enviadas[f.novo];
      if (!envio || typeof envio === "string") throw new ErroDoUsuario("Uma das fotos não chegou ao servidor.");
      const n = novos.length + 1;
      const entrada = await guardarEnvio(envio, tmp, "foto" + n);
      const saida = path.join(tmp, "foto" + n + "-web.jpg");
      let medidas;
      try { medidas = await otimizarFoto(entrada, saida); }
      catch (e) {
        console.error(e.message);
        throw new ErroDoUsuario("Não consegui ler a foto " + envio.name + ". O arquivo pode estar corrompido ou num formato não suportado (HEIC, por exemplo). Tente em JPG ou PNG.");
      }
      const arquivo = `images/${slug}-${marca}-${n}.jpg`;
      novos.push({ de: saida, para: arquivo });
      originais.push({ de: entrada, nome: `${marca}-${n}${path.extname(entrada)}` });
      otimizados.push({ nome: envio.name, antes: envio.size, depois: fs.statSync(saida).size });
      fotos.push({ arquivo, legenda, ...medidas });
    }

    let musica = antigo && !p.removerMusica ? antigo.musica : null;
    const envio = form.get("musica");
    if (envio && typeof envio !== "string" && envio.size) {
      const entrada = await guardarEnvio(envio, tmp, "musica");
      const saida = path.join(tmp, "musica-web.mp3");
      try { await otimizarMusica(entrada, saida); }
      catch (e) { throw new ErroDoUsuario("Não consegui converter a música " + envio.name + ". " + e.message); }
      musica = { audio: `songs/${slug}-${marca}.mp3` };
      novos.push({ de: saida, para: musica.audio });
      originais.push({ de: entrada, nome: `${marca}-musica${path.extname(entrada)}` });
      otimizados.push({ nome: envio.name, antes: envio.size, depois: fs.statSync(saida).size });
    }
    if (musica) musica = { audio: musica.audio, faixa: limpo(p.faixa) || titulo };

    const primeiro = blocos.map((b) => b.texto).find(Boolean) || "";
    let resumo = limpo(p.resumo);
    if (!resumo && !musica) {
      resumo = primeiro.replace(/\*\*/g, "").replace(/\s+/g, " ");
      if (resumo.length > 160) resumo = resumo.slice(0, 157).trimEnd() + "...";
    }

    const dados = { slug, titulo, data, resumo, original, blocos, fotos, links, videos, musica };
    const html = htmlDoPost(dados);

    const entrada = musica
      ? { slug, titulo, data, faixa: musica.faixa, audio: musica.audio }
      : { slug, titulo, data, resumo };
    if (!musica && original) entrada.original = original;

    const indice = lista.posts.findIndex((x) => x.slug === slug);
    if (indice >= 0) lista.posts[indice] = entrada;
    else lista.posts.unshift(entrada);

    /* a partir daqui o projeto é alterado */
    for (const pasta of [DADOS, path.join(RAIZ, "images"), path.join(RAIZ, "songs"), path.join(RAIZ, "originais", slug)]) {
      fs.mkdirSync(pasta, { recursive: true });
    }
    for (const n of novos) fs.copyFileSync(n.de, path.join(RAIZ, n.para));
    for (const o of originais) fs.copyFileSync(o.de, path.join(RAIZ, "originais", slug, o.nome));

    const arquivoHtml = path.join(RAIZ, "posts", slug + ".html");
    const arquivoDados = path.join(DADOS, slug + ".json");
    paraLixeira(arquivoHtml, true);
    paraLixeira(arquivoDados, true);
    fs.writeFileSync(arquivoDados, JSON.stringify(dados, null, 2) + "\n");
    fs.writeFileSync(arquivoHtml, html);
    gravarLista(lista);

    // Mídia que este post deixou de usar vai para originais/lixeira (nada é apagado de vez).
    if (antigo) {
      const emUso = new Set([...fotos.map((f) => f.arquivo), ...(musica ? [musica.audio] : [])]);
      const antes = [...antigo.fotos.map((f) => f.arquivo), ...(antigo.musica ? [antigo.musica.audio] : [])];
      const outros = fs.readdirSync(DADOS).filter((n) => n !== slug + ".json").map((n) => fs.readFileSync(path.join(DADOS, n), "utf8")).join("") +
        fs.readFileSync(path.join(RAIZ, "index.html"), "utf8") + JSON.stringify(lista.posts);
      for (const arq of antes) {
        const nome = path.basename(arq);
        const destePost = nome.startsWith(slug + "-") || nome.startsWith(slug + ".");
        if (destePost && !emUso.has(arq) && !outros.includes(arq)) paraLixeira(path.join(RAIZ, arq));
      }
    }

    return { slug, tipo: musica ? "musica" : "texto", url: "/posts/" + slug + ".html", otimizados };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/* ---------- HTTP ---------- */
function json(res, status, corpo) {
  res.writeHead(status, { "Content-Type": TIPOS[".json"], "Cache-Control": "no-store" });
  res.end(JSON.stringify(corpo));
}

function lerCorpo(req) {
  return new Promise((ok, falha) => {
    const partes = [];
    let total = 0;
    req.on("data", (c) => {
      total += c.length;
      if (total > LIMITE) { falha(new ErroDoUsuario("Envio grande demais (limite de 500 MB).")); req.destroy(); return; }
      partes.push(c);
    });
    req.on("end", () => ok(Buffer.concat(partes)));
    req.on("error", falha);
  });
}

function arquivoEstatico(req, res, caminho) {
  if (caminho.endsWith("/")) caminho += "index.html";
  const arquivo = path.join(RAIZ, caminho);
  const relativo = path.relative(RAIZ, arquivo).split(path.sep);
  const bloqueado = !arquivo.startsWith(RAIZ + path.sep) ||
    relativo.some((s) => s.startsWith(".") || s.toLowerCase() === "originais");
  if (bloqueado || !fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
    res.writeHead(404);
    return res.end("404");
  }
  const tamanho = fs.statSync(arquivo).size;
  const cabecalhos = { "Content-Type": TIPOS[path.extname(arquivo).toLowerCase()] || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "no-store" };
  const faixa = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
  let inicio = 0, fim = tamanho - 1, status = 200;
  if (faixa && (faixa[1] || faixa[2])) {
    if (faixa[1]) { inicio = Number(faixa[1]); if (faixa[2]) fim = Math.min(Number(faixa[2]), fim); }
    else inicio = Math.max(tamanho - Number(faixa[2]), 0);
    if (inicio > fim) { res.writeHead(416, { "Content-Range": "bytes */" + tamanho }); return res.end(); }
    status = 206;
    cabecalhos["Content-Range"] = `bytes ${inicio}-${fim}/${tamanho}`;
  }
  cabecalhos["Content-Length"] = fim - inicio + 1;
  res.writeHead(status, cabecalhos);
  if (req.method === "HEAD" || !tamanho) return res.end();
  fs.createReadStream(arquivo, { start: inicio, end: fim }).pipe(res);
}

let fila = Promise.resolve(); // um salvamento por vez

const servidor = http.createServer(async (req, res) => {
  try {
    // recusa outros nomes de host (proteção contra sites que apontam para 127.0.0.1)
    if (!HOSTS.includes(req.headers.host)) { res.writeHead(403); return res.end("Use http://localhost:" + PORTA); }
    const caminho = decodeURIComponent(new URL(req.url, "http://localhost").pathname);

    if (req.method === "GET" && caminho === "/api/posts") {
      return json(res, 200, lerLista().posts.map((p) => ({
        slug: p.slug, titulo: p.titulo, data: p.data, tipo: p.audio ? "musica" : "texto", editavel: Boolean(lerDados(p.slug)),
      })));
    }
    if (req.method === "GET" && caminho.startsWith("/api/posts/")) {
      const dados = lerDados(caminho.slice("/api/posts/".length));
      return dados ? json(res, 200, dados) : json(res, 404, { erro: "Post não encontrado." });
    }
    if (req.method === "POST" && caminho === "/api/posts") {
      // só aceita envios feitos pela própria página
      if (req.headers.origin !== "http://" + req.headers.host || req.headers["x-elefante"] !== "1") {
        return json(res, 403, { erro: "Envio recusado." });
      }
      const corpo = await lerCorpo(req);
      const form = await new Response(corpo, { headers: { "content-type": req.headers["content-type"] } }).formData();
      const vez = fila.then(() => salvar(form));
      fila = vez.catch(() => {});
      return json(res, 200, await vez);
    }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
    if (caminho === "/admin") { res.writeHead(302, { Location: "/admin/" }); return res.end(); }
    return arquivoEstatico(req, res, caminho);
  } catch (e) {
    if (!(e instanceof ErroDoUsuario)) console.error(e);
    if (!res.headersSent) json(res, e instanceof ErroDoUsuario ? 400 : 500, { erro: e.message });
  }
});

servidor.on("error", (e) => {
  console.error(e.code === "EADDRINUSE"
    ? `A porta ${PORTA} já está em uso. Feche o outro servidor ou rode com outra porta: $env:PORT=8200; node admin/servidor.js`
    : e.message);
  process.exit(1);
});

servidor.listen(PORTA, "127.0.0.1", () => {
  console.log(`Site:     http://localhost:${PORTA}/`);
  console.log(`Inserção: http://localhost:${PORTA}/admin/`);
  console.log("Para parar: Ctrl+C");
});
