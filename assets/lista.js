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

window.LETREIRO = "*** Obrigado Por Visitar o Site Da Banda O Elefante Desaparece *** Próximos Shows: 16/01/2027 No Tranquilizze Lounge, em Rio Das Ostras!  *** Segue a gente no instagram e youtube! > @oelefantedesaparece < ***";

window.POSTS = [
  {
    slug: "the-chernobru-final-edition-guitarra-teclado-flauta-e-backin",
    titulo: "The Chernobru Final Edition - Guitarra, teclado, flauta e backing vocals",
    data: "2026-12-31",
    resumo: "Quem é essa tal de Bruna Garlipp?"
  },
  {
    slug: "a-arte-e-os-artistas",
    titulo: "A Arte e os Artistas",
    data: "2026-12-30",
    resumo: "Todo mundo que já trabalhou com a gente ou que nós admiramos na cena da arte da cidade! Você vai conhecer gente boa demais aqui!!!"
  },
  {
    slug: "as-pessoas-fazem-arte-sobre-a-gente-sabia",
    titulo: "As pessoas fazem arte sobre a gente, sabia?",
    data: "2026-12-29",
    resumo: "Uma das coisas mais legais que aconteceram quando a gente se apresentou pela primeira vez foi perceber que O Elefante Desaparece significa coisas pras pessoas assim como as bandas que nós curtimos significam pra nós."
  },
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
