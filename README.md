# O Elefante Desaparece

Diário com trilha sonora, no estilo da internet de 2000 a 2004. É HTML, CSS e JavaScript puros: não há nada para instalar nem compilar.

## Pastas

| Caminho | O que vai ali |
| --- | --- |
| `index.html` | Página inicial (texto e fotos de boas-vindas) |
| `posts/` | Um arquivo HTML por post |
| `images/` | Fotos |
| `songs/` | Músicas em `.mp3` |
| `originais/` | Arquivos originais (WAV, fotos grandes). Ficam só no seu computador |
| `assets/lista.js` | Lista de posts e texto do letreiro |
| `assets/site.js` | Janelas, player, lista e contador |
| `assets/style.css` | Visual |

## Tipos de post

| Tipo | O que o bloco em `assets/lista.js` tem | Onde aparece na inicial |
| --- | --- | --- |
| Música | `faixa` e `audio` | Player e "Músicas disponíveis" |
| Texto | sem `audio`; `resumo` e, se houver, `original` | "Outros posts", com "ver mais" |

`original` é o endereço do artigo de origem. Sem ele, aparece só o "ver mais".

## Página de inserção (só no seu computador)

Na pasta do projeto:

```powershell
node admin/servidor.js
```

Abra <http://localhost:8123/admin/>. Pela página você cria e edita posts com textos, fotos, música, vídeos do YouTube e links. Um post com música entra no player; sem música, aparece em "Outros posts".

- Precisa do Node.js e do ffmpeg.
- Os arquivos são só gravados no projeto. Commit e envio ao GitHub ficam por sua conta.
- Envios originais e versões anteriores ficam em `originais/`, que o git ignora.
- Não edite à mão o HTML de um post criado pela página: ao salvar por ela, ele é sobrescrito.

## Publicar um post novo à mão

1. Copie `posts/modelo.html` para `posts/meu-post.html`.
2. Dentro dele, troque o `<title>`, o `data-post="modelo"` para `data-post="meu-post"`, as fotos e o texto.
3. Coloque as fotos em `images/` e, se for música, o áudio em `songs/`.
4. Acrescente um bloco em `assets/lista.js`. Para música:

```js
{
  slug: "meu-post",
  titulo: "Meu post",
  data: "2027-01-05",
  faixa: "Nome da música",
  audio: "songs/minha-musica.mp3"
},
```

Para texto:

```js
{
  slug: "meu-texto",
  titulo: "Meu texto",
  data: "2027-01-05",
  resumo: "Uma ou duas frases de chamada.",
  original: "https://endereco-do-artigo"
},
```

Use nomes de arquivo sem espaços nem acentos. O GitHub Pages diferencia maiúsculas de minúsculas: `Foto.JPG` e `foto.jpg` são arquivos diferentes.

## Ver no computador

Abra o `index.html` no navegador.

## Deixar os arquivos leves

Guarde o original em `originais/` e gere a versão do site com o [ffmpeg](https://ffmpeg.org), na pasta do projeto:

```powershell
ffmpeg -i "originais/minha-musica.wav" -b:a 192k songs/minha-musica.mp3
```

```powershell
ffmpeg -i "originais/minha-foto.jpg" -map_metadata -1 -vf "scale=960:-2" -q:v 4 images/minha-foto.jpg
```

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie este projeto para ele (branch `main`).
2. No repositório, abra **Settings > Pages**.
3. Em **Source**, escolha **Deploy from a branch**, depois `main` e a pasta `/ (root)`.

O endereço será `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

## Observações

- As músicas, fotos e textos atuais são exemplos: troque pelos seus.
- O contador de visitas é decorativo: conta só as visitas do navegador de quem está olhando.
