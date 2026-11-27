# Vila Plus — Website

Site do ginásio **Vila Plus** (Vila Caiz). Feito em **React 19 + TypeScript + Vite**, com **pré-renderização**: cada página é gerada
em HTML estático no build (rápido, bom para o Google e com pré-visualização ao partilhar no WhatsApp/Facebook) e depois fica
interativa no browser.

## Começar

Requer [Node.js](https://nodejs.org) 20 ou superior.

```bash
npm install
npm run dev        # servidor local em http://localhost:5173
```

| Comando            | O que faz                                                                 |
| ------------------ | ------------------------------------------------------------------------- |
| `npm run dev`      | Servidor de desenvolvimento (atualiza ao gravar)                          |
| `npm run build`    | Verifica tipos, gera o site em `dist/` e pré-renderiza as páginas         |
| `npm run preview`  | Pré-visualiza o build (só o site)                                         |
| `npm start`        | Corre o build com API e backoffice                                        |
| `npm test`         | Testes automáticos (site e API do backoffice)                             |
| `npm run lint`     | Procura erros comuns no código                                            |
| `npm run images`   | Otimiza fotos novas e gera miniaturas/capas (ver abaixo)                  |

## Backoffice

Tudo o que aparece no site edita-se em **`/admin`**, sem mexer em código: textos e fotos de todas as páginas, aulas, horários e
feriados, notícias, loja, equipa, serviços, projetos, galeria, parcerias, perguntas frequentes, quiz, campanhas, menu, cores, contactos
e textos do Google. Também lá chegam as mensagens dos formulários e as encomendas.

- **Guardar** deixa em rascunho; **Publicar** põe no site (quem tem o site aberto vê ao recarregar).
- Ao lado do formulário vê-se o site verdadeiro a mudar enquanto se escreve.
- **Histórico:** cada publicação fica guardada e pode ser reposta.
- **Contas:** Administrador (tudo), Editor (conteúdo, mensagens, encomendas), Receção (aulas, horários, avisos, mensagens, encomendas).
- As fotos são reduzidas e convertidas no browser antes de enviar; os vídeos ganham capa automática.

### No computador

```bash
npm run dev        # site em http://localhost:5173 · backoffice em http://localhost:5173/admin/
```

Na primeira vez, a consola mostra um **código de instalação**: serve para criar a primeira conta (administradora). As aulas, os
produtos e as notícias da Google Sheet são importados nesse momento. Os dados ficam em `.data/` (não vai para o git).

### Pôr online (Vercel)

1. No projeto da Vercel: **Storage → Create → Turso** (base de dados) e **Storage → Create → Blob** (fotos, com acesso
   **Public**). Liga os dois ao projeto em todos os ambientes e deixa o prefixo das variáveis como vem; as variáveis são criadas
   sozinhas.
2. **Settings → Environment Variables:** cria `ADMIN_SETUP_CODE` com um código à tua escolha.
3. Faz um deploy novo (as variáveis só contam a partir daí), abre `https://o-teu-site/admin`, cria a primeira conta com esse código e
   depois apaga a variável.
4. Opcional: cria um **Deploy Hook** e mete o endereço em `DEPLOY_HOOK_URL`. Ao publicar, a Vercel refaz as páginas e o Google vê logo
   os textos novos.

Sem base de dados, o site funciona na mesma com o conteúdo gravado no último build; só o backoffice fica indisponível.

### Noutro servidor

`npm run build && npm start` corre o site, a API e o backoffice num só processo Node (porta em `PORT`, dados em `DATA_DIR`). Mete-o atrás
de HTTPS. Faz cópias da pasta de dados: é lá que estão as contas, as mensagens e as fotos.

### Como funciona por dentro

| Pasta | O quê |
| --- | --- |
| `shared/schema.js` | Todos os campos editáveis. Os formulários e a validação do servidor saem daqui |
| `shared/default-content.json` | Conteúdo de origem (usado enquanto não se edita nada) |
| `server/` | API: sessões, conteúdo, ficheiros, mensagens, encomendas, contas |
| `api/index.js` | Ponto de entrada da API na Vercel |
| `src/admin/` | Interface do backoffice |
| `src/content/` | Como o site lê o conteúdo |

Segurança: palavras-passe com scrypt, sessões em cookie `HttpOnly`, bloqueio de tentativas, proteção contra pedidos de outros sites,
tipos de ficheiro confirmados pelo conteúdo, endereços validados e permissões verificadas no servidor (testes em `server/api.test.js`).

### Fotos e vídeos

O normal é enviar pelo backoffice. Para as que vivem no repositório:

1. Copia os ficheiros para `public/assets/<pasta>/`.
2. Corre `npm run images` — reduz fotos grandes (máx. 1920px, mesmo nome), gera miniaturas WebP e capas dos vídeos
   (requer [ffmpeg](https://ffmpeg.org) para as capas). Só processa ficheiros novos ou alterados.
3. Aparecem no backoffice, em “Escolher foto → Do site”.

### Design

- **Ideia base: os discos do logótipo.** O halter do Vila Plus tem oito discos; são eles que aparecem no topo da página inicial,
  a recortar as fotos das outras páginas, na transição entre páginas, na equipa e na faixa azul antes do rodapé.
- Cores, tipografia e espaçamentos: `src/styles/tokens.css` (azul `--navy`, azul das paredes do ginásio `--wall`, dourado `--gold`,
  azul-escuro `--ink`). Fundo branco, dourado só nos botões de marcação e em pormenores.
- Fonte: **Archivo** (variável) — títulos grandes condensados em maiúsculas; títulos de cartões e texto em letra normal.
- Vídeos do topo: `public/assets/hero/1…4.mp4` (540×960, sem som, ~1,2 MB no total) com capa `.webp`. Para trocar um, substitui os
  dois ficheiros com o mesmo nome.

| O quê | Onde |
| --- | --- |
| Topo da página inicial (halter que abre com o scroll) | `src/pages/home/HeroBarbell.tsx` |
| Slider de serviços em curva 3D (arrasta-se) | `src/pages/home/ServicesDrum.tsx` |
| Frase com fotos no meio do texto | `src/pages/home/Statement.tsx` |
| Linha do dia (aulas + hora atual) | `src/features/schedule/DayLine.tsx` |
| Equipa em discos | `src/pages/home/TrainersBarbell.tsx` |
| Topo das páginas interiores | `src/components/ui/PageHero.tsx` |
| Transição entre páginas e filtros | `src/components/layout/PageTransitions.tsx`, `src/styles/transitions.css` |
| Animações ligadas ao scroll | `src/hooks/useScrollScrub.ts` (escreve `--p` de 0 a 1 no elemento) |

- Animações do site original mantidas: barra de aviso a pulsar, slider infinito de serviços (pausa e fica a preto e branco no
  hover), sublinhado dourado no menu, cartões que sobem no hover, zoom nas imagens, entrada suave ao fazer scroll, botão de
  WhatsApp a pulsar e seta de scroll.
- Tudo respeita a opção “reduzir movimento” e a “poupança de dados” (sem vídeo), e o site funciona em browsers sem View Transitions
  (navega normalmente).

## Publicar

**Vercel (recomendado):** cada `git push` para `main` publica automaticamente. A configuração está em `vercel.json`
(build, redirecionamentos dos endereços antigos `/pages/*.html`, cache e cabeçalhos de segurança).

**Outro alojamento (Apache):** corre `npm run build` e envia o conteúdo de `dist/` (inclui `.htaccess`).

O domínio usado nos links de partilha e no `sitemap.xml` é `https://www.vilaplus.pt`; para mudar, define a variável de ambiente
`VITE_SITE_URL`.

## Estrutura

```
admin/                página do backoffice
api/  server/         API (Vercel / Node)
shared/               esquema e conteúdo de origem
public/assets/        fotos e vídeos do ginásio (_thumbs/ e _posters/ são gerados automaticamente)
scripts/              pré-renderização e otimização de imagens
src/
  admin/              interface do backoffice
  content/            conteúdo editável (leitura, tipos, pré-visualização)
  components/         layout (cabeçalho, rodapé…), formulários e componentes de UI (modal, galeria…)
  features/           carrinho, horários, campanha, notícias, loja
  hooks/  lib/        lógica partilhada (horários de Lisboa, formatação…)
  pages/              uma pasta/ficheiro por página
  styles/             cores, tipografia e estilos base
```

> **Windows + VS Code:** se `npm test` falhar com `Cannot read properties of undefined (reading 'config')`, abre o terminal
> a partir de `C:\…` (letra maiúscula) — é um problema conhecido do Vitest com caminhos `c:\` em minúscula.
