# Neural Pong

Neural Pong é um jogo de tênis de mesa digital desenvolvido com assistência de IA generativa para o curso de extensão sobre IA Generativa da Universidade de Brasília (UnB). O projeto foi preparado para a apresentação acadêmica de 7 de dezembro de 2026 e demonstra como a IA generativa pode apoiar o desenvolvimento de um software funcional, do planejamento aos testes.

## Como jogar

1. Abra [index.html](index.html) em um navegador moderno. O jogo funciona offline e dispensa instalação.
2. Escolha **Individual** ou **Dupla local**. No modo individual, selecione **Fácil**, **Normal**, **Difícil** ou **Adaptativa**.
3. Selecione **Iniciar partida**. O primeiro lado a marcar **10 pontos** vence.

| Ação | Controle |
| --- | --- |
| Mover a raquete da esquerda | **W** e **S** |
| Mover a raquete da direita em dupla local | **↑** e **↓** |
| Pausar ou continuar | **Esc** ou botão da arena |
| Zerar o placar e iniciar nova partida | **Reiniciar** |
| Alternar os efeitos sonoros | Botão de som no cabeçalho |

Em telas sensíveis ao toque, arraste na metade correspondente à sua raquete. Na dupla local, as duas pessoas podem jogar simultaneamente, cada uma em uma metade. Use **Voltar ao menu** na tela de pausa ou de resultado para trocar as configurações.

## IA generativa no desenvolvimento

A IA generativa auxiliou no planejamento, na implementação, na revisão e nos testes. O [registro de desenvolvimento](DEVELOPMENT_LOG.md) descreve as etapas e as decisões técnicas.

Durante a partida, o adversário usa um algoritmo de regras em JavaScript. Ele estima o ponto de chegada da bola considerando os rebotes nas paredes e aplica parâmetros de velocidade, tempo de reação e erro de pontaria. Na dificuldade adaptativa, esses parâmetros variam com a diferença no placar e o número de devoluções do jogador. Toda a lógica é executada no navegador, sem chamadas a modelos ou serviços externos.

## Arquitetura

O projeto usa HTML5, CSS3 e JavaScript puro. A Canvas API desenha a arena, as partículas e os rastros. A Web Audio API sintetiza os efeitos sonoros e o LocalStorage guarda os dados da partida.

| Arquivos | Responsabilidade |
| --- | --- |
| [index.html](index.html) e [css/styles.css](css/styles.css) | Interface responsiva em português brasileiro |
| [js/engine.js](js/engine.js) | Física, pontuação e adversário |
| [js/renderer.js](js/renderer.js) e [js/audio.js](js/audio.js) | Efeitos visuais e sonoros |
| [js/storage.js](js/storage.js) | Preferências, histórico e estatísticas |
| [js/app.js](js/app.js) | Integração da interface com os controles e os módulos |

O histórico mostra as últimas 20 partidas concluídas e conserva os totais acumulados. O aproveitamento individual é a proporção de vitórias entre as partidas individuais concluídas. Os dados ficam no navegador e são associados ao endereço do jogo. Ao abrir o HTML diretamente por `file:`, a persistência depende do navegador. Se o armazenamento estiver bloqueado, os dados ficam disponíveis enquanto a página estiver aberta.

## Testes

Com Node.js 22 ou mais recente, execute na raiz do projeto:

```sh
node --test
```

A suíte cobre os rebotes, o placar e a vitória, os controles das raquetes, a pausa, o reinício, os perfis de dificuldade e a recuperação de dados após uma recarga. O Node.js é usado apenas para executar os testes.

## GitHub Pages

O projeto pode ser servido diretamente da raiz de uma branch, inclusive no subdiretório de um repositório. Quando o repositório estiver disponível, selecione **Settings → Pages → Deploy from a branch** e escolha a branch e a pasta **/ (root)**. O arquivo `.nojekyll` permite servir os arquivos estáticos diretamente. [Documentação do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
