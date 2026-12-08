# Frente: o visual, os menus e o plantão no celular (fases 315 e 316)

> **Esta nota não foi escrita pela conta que abriu a frente.** Desde a 317 os dois branches se
> juntaram e ela mora aqui, no branch do visual.

- **Branch:** `claude/acabamento-visual-fase-314`
- **Atualizado em:** 2026-12-08T12:45-03:00
- **Situação:** 350 a 363 fechadas e publicadas; 364 em andamento (o aviso da ocorrência não se perde).
- **Fase:** 364.
- **Pedido do dono:** em 12/11, à conta do visual, o plantão *mais intuitivo no uso*; e a esta conta, no fim do dia, *continue a fase 316*, quando o limite de lá acabou.

## O que está sendo feito agora

**A 364 está em andamento** (o aviso da ocorrência não se perde, a proposta da 363; *continue*): `incidents/1767` (`incident_notice_pending` e as três funções), o `incidents.service.ts` (a pendência na transação da abertura, `avisarDaOcorrencia`, `alvosDaOcorrencia` e a varredura `avisarOQueFicou`), a suíte `o-aviso-da-ocorrencia-nao-se-perde` (4 de 4; reprova sem a varredura), o `module.json`, o `der.md`, as Novidades e os documentos. Falta: a suíte nas duas condições, a revisão do `banco-de-dados`, preencher MEDIDO_364 e fechar.

**A 362 e a 363 fecharam juntas e foram publicadas.** A 362, as Métricas da Portaria no mesmo quadro: suíte 1799 de 1799 nas duas condições, `ensaio:uso` 1091 cobranças, celular 420 telas e acessibilidade 1491 telas, sem achado. A 363, os consertos da revisão de fora (a outra IA que o dono pediu para ler o código): a chave da gravação repetida na ATA e na ocorrência, a fila que só diz guardado no `oncomplete`, o aviso do PDF longo na prestação, o fechamento perguntado ao banco pelo período, o número da leitura no Financeiro, o turno da casa na Acolhe+AI, o texto do gasto no Ranking e o site pelo `workflow_run` da suíte. Medido: suíte 1800 de 1800 nas duas condições, `ensaio:uso` 1091 cobranças, `ensaio:fila` sem achado, o guardião sem achado. O que pede escolha está no item 57 da pauta; a próxima proposta é o aviso da ocorrência guardado no banco na mesma gravação, com o `banco-de-dados`. **Depois do push, conferir que o site publicou pelo `workflow_run`** (é a primeira vez).

**A 361 fechou e foi publicada** (o Financeiro no mesmo quadro do Painel e do Ranking, a pedido do dono em 08/12: *continue fazendo o sistema*): `screens/Financeiro.tsx` (o quadro, a ficha A conferir por nota distinta, os botões mais perto do alto, os seis períodos), as `Colunas` no `quadro.tsx`, o CSS no fim do `styles.css`, a cobrança no `ensaio-uso.mjs`, a linha das Novidades e os documentos. Medido: suíte 1799 de 1799 nas duas condições, `ensaio:uso` com 1087 cobranças sem reprovação, celular 420 telas e acessibilidade sem achado (uma violação passageira no Período da casa, que não se repetiu). Próxima: a escolher pelo dono; o mesmo quadro nas Métricas da portaria.

**A 360 foi assumida em 07/12, de manhã, a partir do `af0b0af2`**, pela conta que tinha parado no meio da 344 em 02/12, a pedido do dono (*alinhe onde você parou com o que estamos atualmente*). A 344 desta conta era uma cópia paralela da que a outra fechou, e ficou guardada no `git stash` (nada se apagou); dela só entrou no branch o item 56 da pauta (o que a Acolhe+AI faz sem placa de vídeo e o que ajuda cada setor, pedido de 02/12). O protótipo gerado de novo saiu igual ao do branch. Medido e fechado: a suíte 1799 de 1799 nas duas condições, o `ensaio:uso` (1081 cobranças, sem reprovação), o de acessibilidade (1491 telas) e o do celular (420 telas), sem achado. Próxima: o pedido novo do dono.

**Depois da 360, em 07/12 (arrumação, sem fase):** a suíte do GitHub reprovava desde a 358 (quatro testes, conforme a ordem do Jest): a `os-anexos-da-mensagem` escrevia na diurna da Casa 04 de seis dias atrás, que a `escala.e2e` fecha, e a `o-que-entra-volta-inteiro` na diurna de hoje da Casa 03; desde a 358 ATA fechada não recebe linha. As duas usam hoje um dia que nenhuma outra usa (13 e 14 dias atrás); reproduzido com a escala antes (`--testSequencer` por nome) e verde com o conserto. **E o site estava na 358**: o protótipo entra em commit `[skip ci]`, e o filtro por arquivo do `prototipo-no-ar.yml` não disparava no commit que fecha; publicado à mão (`gh workflow run`), e o filtro saiu. A ordem alfabética achou mais uma: a `perfil.e2e` esperava os dois documentos restritos da semente da Alice, e outras suítes anexam mais (hoje conta pelo banco). Medido com os consertos: a suíte inteira com o relógio adiantado (1799 de 1799), em ordem alfabética (1799 de 1799) e em ordem invertida (1799 de 1799). Próxima: o pedido novo do dono.

**A 360 está em andamento** (o Ranking das casas no mesmo quadro do Painel): `frontend/src/quadro.tsx` (Ficha e Medidor, lidos pelo Painel e pelo Ranking), o quadro no alto do `screens/Ranking.tsx` com a nota geral, as fichas por grupo que escolhem o recorte e o gasto da Fundação, o CSS no fim do `styles.css`, a cobrança no `ensaio-uso.mjs` e os documentos. Falta: a suíte nas duas condições, o `ensaio:uso`, o de acessibilidade e o fechamento.

**A 359 fechou e foi publicada** (o Painel das unidades com cara de painel): suíte 1799 de 1799 nas duas condições, `ensaio:uso` com 1074 cobranças sem reprovação, acessibilidade com 1491 telas sem violação. Não rodaram: celular, cabe, acolhe e a simulação. Sem trabalho em andamento; o dono escolhe se o mesmo desenho vai ao Ranking, ao Financeiro e às Métricas da portaria.

**A 358 fechou e foi publicada** (a linha da ATA e a ocorrência na fila sem sinal): suíte nova 10 de 10, suíte inteira 1798 de 1799 no relógio real (a arquitetura, consertada e verde sozinha) e 1799 de 1799 no adiantado, `ensaio:fila` sem achado, `ensaio:uso` de noite com 1069 cobranças sem reprovação (a folha da noite recolhida numa linha e o Passou da hora com três itens; a primeira tarefa a 1145 px). Não rodaram: celular, acessibilidade, cabe, acolhe e a simulação. Sem trabalho em andamento; esperar a escolha do dono (proposta: o visual em painel, primeiro no protótipo).

A 357 (a folha da noite) fechou e foi publicada, com os consertos das revisões do banco e de segurança, a marca d'água que saía do papel com folha aberta (de antes, desde a 345) e a Acolhe+AI que pedia licença para mexer na tela no relatório pelo chat. Medido: suíte 1788 de 1789 no relógio real (a reprovação era a conferência da marca d'água, reescrita e verde sozinha) e 1789 de 1789 no adiantado; `ensaio:uso` com 1069 cobranças sem reprovação. Depois, a pedido (*rode o que falta*), rodaram sem achado o do celular (420 telas), o de acessibilidade (1491 telas), o `ensaio:acolhe` (nove cargos), o `ensaio:cabe` (nove cargos, 360, 390 e 1366 px) e a Casa 03 em trinta dias contra o servidor (doze contas, 378 telas, só a recusa conhecida das vagas, a Acolhe+AI com o modelo toda verde). A próxima é a 358, a linha da ATA e a ocorrência na fila sem sinal.

## Onde parou, e o próximo passo

1. As 345 a 347 fechadas. Anotado sem conserto: a prestação lê em três transações.
2. Feitos depois da 347: acessibilidade, `ensaio:acolhe`, `ensaio:cabe` e a simulação das oito casas com o financeiro.
3. Feito (pedido de 03/12, *teste em todos os formatos*): o `ensaio:cabe` nos nove cargos em 360, 390 e 1366 px com a letra normal, Grande e Maior, nove combinações, sem achado. A Maior a 360 tinha achado o roteiro do turno partindo a palavra e o *Atendimento comportamental* vazando no perfil (`ed7e3f1`: as duas grades passam a uma coluna quando duas não cabem); as rodadas a 360 e a Maior a 390 foram repetidas depois do conserto. 
4. A 348 fechada e publicada (a letra Maior no celular pequeno): suíte 1742 de 1742 nas duas condições, `ensaio:uso` com 1036 cobranças sem reprovação. Sem trabalho em andamento; esperar o próximo pedido.
5. A 349 fechada e publicada (a etiqueta do cargo inteira na Equipe): suíte 1742 de 1742 nas duas condições, `ensaio:uso` com 1036 cobranças sem reprovação.
6. A simulação das oito casas em 35 dias (16/11 a 20/12) contra o servidor: 0 achados do sistema na API e nas contas; nas telas, 29 contas sem achado, e a Acolhe+AI com o modelo, tudo verde. O único achado era do ensaio: os educadores da AI1 estavam todos fora da escala na hora final, e o gravar pela Acolhe+AI não foi medido. O `ensaio-servidor` agora pergunta ao banco quem está na escala do turno e põe essa pessoa no lugar do primeiro educador; a repetição das telas ainda deu o achado, porque o educador de turno no dia 21/12 era o Bruno (edu2), e a lista de contas da simulação deixava o edu2 sempre de fora. Ele só sai da casa no dia 44, e esta rodada tem 35 dias. Agora o `simulacao-da-casa.ts` só o tira depois que a Elisa (edu5) entra. Com isso, a simulação inteira rodou de novo (10h45 a 11h28, log em `/tmp/sim349/simulacao2.log`): 0 achados na API; nas telas, 30 contas sem achado e o gravar pela Acolhe+AI medido com o Bruno (rascunho na linha da ATA e sugestão, gravados com o autor); a Acolhe+AI com o modelo, tudo verde.
7. Depois da simulação de 35 dias: o `ensaio:uso` (1041 cobranças, sem reprovação) e o `ensaio:uso-celular` (1041, sem reprovação); e a simulação de prestação das oito casas em 95 dias (16/11 a 18/02, 12h56 a 13h45, log em `/tmp/sim-fin2/simulacao.log`): 0 achados, 19 prestações em PDF e Word conferidas, nas telas nenhum achado, a Acolhe+AI com o modelo toda verde.
8. O `ensaio:acolhe` (17h12 a 17h59, log em `/tmp/acolhe350/acolhe.log`): a Acolhe+AI alcança todas as telas dos nove cargos, por texto e por voz, explica cada uma e abre todos os formulários (coordenação 31 telas e 50 formulários, Coordenação Geral 33 e 51); o relatório pela voz de ponta a ponta sem reprovação.
9. O pedido de 05/12, em quatro fases: **350** a Coordenação Geral passa a se chamar Subgerente (`3a12f33`, só o nome; os códigos ficam); **351** Registrar medicamento na aba Saúde do perfil (`6f5033c`); **352** encontros e visitas familiares e visitas institucionais na aba Família (`aba8086`, people/1758); **353** o líder da portaria, conta da portaria com a marca `lider_da_portaria`, escolhido pelo Gestor Geral ou pela Subgerência, cadastra, desativa e reativa os porteiros das oito casas (identity/1759, `porteiros.tsx`, aba Porteiros na Portaria e seção na Equipe; no protótipo o líder é o Paulo, `portaria.ai3@paodospobres.dev`). Fechadas e publicadas: suíte 1753 de 1753 nas duas condições, `ensaio:uso` com 1037 cobranças sem reprovação. Não rodaram as revisões do banco e de segurança sobre a 1758 e a 1759.

10. **354** a portaria das oito casas (pedido de 05/12, com três decisões do dono no mesmo dia: com a hora cheia a pessoa aguarda e a casa decide; o limite é do Gestor Geral e da Subgerência; as métricas são da portaria, da coordenação e da gestão): people/1760 (`house_visit_limit`, `visit_wait`, a portaria registrando em toda casa), `portao-das-casas.service.ts` e a regra, oito rotas, a suíte `a-portaria-das-oito-casas` (9 de 9), a tela (`portao-das-casas.tsx`, `cores-das-unidades.ts`) e o protótipo (as somas no `mock.ts`, o limite e a espera de demonstração no `mock-casa.ts`). Não rodaram as revisões do banco e de segurança sobre a 1760. Na acessibilidade, a faixa das casas esmaecia depois de chegar (filha direta do conteúdo); a tela da Portaria passou a nascer num invólucro.

## Arquivos desta frente

Nenhum reservado agora.

## O que rodou e o que não rodou

Sobre o `6d67a49`, numa cópia congelada do protótipo (que, gerado de novo, saiu igual ao do
repositório): os dois `tsc`; a suíte inteira nas duas condições de relógio (1581 de 1581 nas
duas); o `ensaio:uso` (900 cobranças); o básico, o das folhas e o do roteiro (56 tarefas); o
do celular (388 telas); o de acessibilidade (1379 telas, sete temas); o `por-cima` (6200
telas, catorze aparelhos); e o `cabe` do educador e da coordenação da casa, a 390 e a 1366 px.
Nenhum achado, e nenhum código mudou depois do `6d67a49`.

**Não rodou:** o `ensaio:acolhe`, o `vazio`, o `aparelhos`, o `uso-celular`, o `largo`, o
`cabe` dos outros sete cargos, a letra Maior e a simulação contra o servidor.

## Para quem chegar

- **A conferência da 322 foi assumida em 2026-11-14 às 18:50**, a partir do `227a02d`, pela conta da 317, a pedido do dono (*continue e veja se está em conformidade com a outra conta*). Medido sobre o `227a02d`: a suíte inteira nas duas condições de relógio (1623 de 1623 nas duas). **O `ensaio:uso` achou um defeito da 322**: a portaria, que ganhou os Encontros, passou a abrir neles e não no portão (o primeiro da lista em ordem alfabética); consertado no `App.tsx` (os encontros nunca são a tela de entrada) e a cobrança do ensaio reescrita (a portaria agora tem duas telas na barra, como a cozinha). **A revisão da 1721, feita à mão nesta conta e provada como o papel da aplicação**, achou a conta desativada lendo, dando ciência e escrevendo adendo, e o aviso do próximo encontro consumido sem ninguém receber quando quem registrou saiu: fechados na **alignments/1723**, com dois casos novos na `o-encontro-de-alinhamento` que reprovam sem ela. Anotado, sem mexer: qualquer conta da casa chama a função do relógio e consome o aviso do dia, como nas outras rotinas do relógio. **Os subagentes `banco-de-dados` e `auditor-seguranca-lgpd` não foram chamados sobre a 1723.** **E o pedido do dono no meio da conferência** (a cozinha e a portaria apareciam para levar criança a atividade): activities/1724 e nursing/1725, com a suíte `quem-acompanha-a-crianca`, entram na 322. **Decidido na 325:** a cozinha e a portaria saíram da Escala; o Trabalho da equipe continua com elas.

- **Desde 13/11 a equipe do Pão está usando o protótipo publicado** (o dono: *o sistema não pode mais ficar offline*). Publicar continua sendo empurrar para o `claude/work-system-code-ready-0e3hh2`, e só com a suíte verde nas duas condições e o `ensaio:uso` sem reprovação: o que for ao ar é o que eles abrem.

- **A 317 foi assumida em 12/11, às 23h37, a partir do `a8933e4`**, pela conta que escreveu a 315 e a 316, a pedido do dono (*pode continuar e finalizar, lá acabou o limite*). O código está todo escrito; falta a medida (a suíte nas duas condições, o `ensaio:uso` e o do celular sobre o protótipo de agora, que gerado de novo sai igual) e as revisões da 1717 pelo `banco-de-dados` e pelo `auditor-seguranca-lgpd`, que estão rodando. Depois, o `MEDIDO-317` no `CLAUDE.md`, o commit que fecha e a publicação da 316 e da 317 no site, que o dono autorizou.

- Dois `ensaio:cabe` ao mesmo tempo se atrapalham: um saiu com erro e sem registro, e sozinho
  passou. Um de cada vez.
- Nesta máquina o PostgreSQL cai entre uma etapa e outra da sessão: suba-o no mesmo comando
  que roda a suíte.
