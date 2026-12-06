# Frente: o visual, os menus e o plantão no celular (fases 315 e 316)

> **Esta nota não foi escrita pela conta que abriu a frente.** Desde a 317 os dois branches se
> juntaram e ela mora aqui, no branch do visual.

- **Branch:** `claude/acabamento-visual-fase-314`
- **Atualizado em:** 2026-12-06T03:10-03:00
- **Situação:** 350 a 354 publicadas; 355 (as revisões da 1760) em andamento.
- **Fase:** 355.
- **Pedido do dono:** em 12/11, à conta do visual, o plantão *mais intuitivo no uso*; e a esta conta, no fim do dia, *continue a fase 316*, quando o limite de lá acabou.

## O que está sendo feito agora

O relato pedido em 06/12 (*procure e pondere melhorias em todos os setores*) está em `docs/historico/melhorias-para-ponderar-06-12.md`, sem código, esperando o dono escolher. A 355, pedido do dono em 06/12 (*rode os ensaios que não rodaram e as revisões da 1760*): as duas revisões voltaram e o conserto está APLICADO e testado (people/1761, `portao-das-casas.service.ts`, `visitas.service.ts`, tela, protótipo; a suíte `a-portaria-das-oito-casas` com 13 de 13). Decidido pelo dono em 06/12 (não pergunte de novo): a portaria lê só a observação da portaria; a saída das crianças vale nas oito; o Líder Noturno Geral libera e é avisado; só a portaria registra o desfecho; o histórico fica como está; e o limite também é da coordenação (a sua casa) e do líder da portaria, com a exceção que a casa abre passando pela hora cheia e contando nela (minha leitura da resposta *a casa decide aceitar ou não... deixa o líder da portaria e o sub gestor, coordenadores decidir o limite*; dizer ao dono no relatório). O do celular rodou (420 telas, sem achado). `ensaio:cabe` (duas filas) e `ensaio:acolhe` rodando soltos, log em `/tmp/e355/`, fim em `/tmp/e355/estado`. A suíte inteira no relógio real: 1764 de 1766, as duas reprovações eram a guarda do cargo nulo (1717) em duas funções da 1761, consertadas (o arquivo da 1761 mudou depois de aplicado só neste ambiente; a soma foi refeita). A suíte inteira verde nas DUAS condições (1766 de 1766 nas duas). O `ensaio:uso` achou só a cobrança antiga (a portaria do protótipo é o líder, que agora define o limite), corrigida, e a segunda rodada passou. O `ensaio:acolhe` achou que a Acolhe+AI não abria o *Não liberar* da Subgerente (a palavra *não* saía da conta e ela não olhava as abas): consertado no `abrirOFormulario` (`acolhe.tsx`), conferindo de novo. Falta: o `ensaio:uso`, a simulação contra o servidor (`SIM_CASAS=AI3 bash scripts/simulacao-da-casa.sh 30`, recria o banco: só depois da suíte), o bloco FEITO da 355 no CLAUDE.md e o commit de fechamento.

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
