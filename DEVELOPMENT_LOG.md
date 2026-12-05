# Registro de desenvolvimento

## Contexto

Neural Pong foi desenvolvido com assistência de IA generativa para o trabalho do curso de extensão sobre IA Generativa da Universidade de Brasília, com apresentação prevista para 7 de dezembro de 2026.

## 5 de dezembro de 2026

1. **Inspeção e planejamento.** A pasta de trabalho estava vazia e fora de um repositório Git. O pedido definiu a apresentação, as tecnologias e os requisitos do jogo. A IA organizou a implementação em motor, interface, persistência e validação.
2. **Motor e adversário.** A IA escreveu o motor com passo fixo de simulação de 120 Hz. O cálculo do primeiro contato dentro de cada passo evita que a bola atravesse uma raquete ou parede em alta velocidade. Os parâmetros dos três perfis fixos definem o comportamento do adversário. O perfil adaptativo interpola entre os extremos conforme o placar e as devoluções.
3. **Interface e integração.** A IA implementou as telas de menu, jogo, pausa e resultado, os controles por teclado e toque, os efeitos visuais de Canvas, os efeitos sonoros sintetizados e a persistência via LocalStorage. O desenho reduz os efeitos animados quando o navegador informa uma preferência por movimento reduzido.
4. **Validação e entrega.** Os sete testes de motor e armazenamento passaram com `node --test`. A validação no Chrome headless, com abertura direta do HTML, cobriu o teclado, o toque simultâneo, a pausa, o reinício, a atualização do placar e histórico, o início dos efeitos sonoros e a opção de silenciar. Foram inspecionadas as capturas de tela em 1440 e 390 pixels de largura. O README documenta a execução local e a publicação estática futura.

## Dois usos distintos de IA

| No desenvolvimento | Durante a partida |
| --- | --- |
| Um modelo de IA generativa transformou os requisitos em código, documentação e casos de teste, com revisão e execução local. | Um algoritmo escrito em JavaScript controla o adversário com regras de movimento, previsão geométrica e ajustes numéricos. |
| A assistência aconteceu na criação do software. | A adaptação usa exclusivamente o estado da partida. Não há modelo generativo, rede neural ou treinamento em execução. |
