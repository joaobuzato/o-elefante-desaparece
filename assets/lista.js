/*
  LISTA DO SITE: este é o único arquivo que você edita além do próprio post.

  O jeito fácil: rode "node admin/servidor.js" e abra http://localhost:8123/admin/

  Para publicar um post novo à mão:
    1. copie posts/modelo.html para posts/meu-post.html
    2. ponha as fotos em images/ (e o áudio em songs/, se for música)
    3. acrescente um bloco em POSTS, com slug igual ao nome do arquivo (sem .html)

  Há dois tipos de post:
    música: tem "faixa" e "audio". Aparece no player e em "Músicas disponíveis".
    texto:  não tem "audio". Aparece na inicial, em "Outros posts", com "ver mais".
            "resumo" é a chamada; "original" (opcional) é o link do artigo de origem.

  A ordem aqui não importa: o site ordena pela data (mais novo primeiro).
*/

window.LETREIRO = "*** bem-vindo! o elefante sumiu, mas a música ficou *** aumente o volume *** post novo no ar ***";

window.POSTS = [
  {
    slug: "quando-eu-era-um-palhaco",
    titulo: "Quando Eu Era Um Palhaço",
    data: "2026-12-29",
    faixa: "Quando Eu Era Um Palhaço",
    audio: "songs/quando-eu-era-um-palhaco-my8674kl.mp3"
  },
  {
    slug: "cheiro-de-terra-molhada",
    titulo: "Cheiro de Terra Molhada",
    data: "2026-12-27",
    faixa: "Cheiro de Terra Molhada",
    audio: "songs/cheiro-de-terra-molhada.mp3"
  },
  {
    slug: "distorcido-e-fora-lugar",
    titulo: "Distorcido e Fora do Lugar",
    data: "2026-12-27",
    faixa: "Mesmo Distorcido e Fora Lugar",
    audio: "songs/mesmo-distorcido-e-fora-lugar.mp3"
  }
];
