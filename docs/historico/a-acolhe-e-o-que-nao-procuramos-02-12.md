# A Acolhe+AI, o que ela faz e o que falta, e o que ainda não procuramos (02/12, fase 332)

Pedido do dono em 01/12: *veja também o que não procuramos; olhe a IA Acolhe, veja o que ela faz e o
que pensamos que ela podia fazer e não faz, para construirmos o caminho; e pondere o que mais ela
pode fazer para ajudar e deixar o sistema melhor.*

Feito lendo o código da Acolhe+AI (`frontend/src/acolhe.tsx`, `acolhe-guia.ts`, `acolhe-tela.ts`,
`ditado.tsx`, `voz-da-leitura.ts` e o módulo `backend/src/modules/assistente/`), o §12.12 do
documento, a pauta, e medindo no protótipo e no servidor de verdade o que dava para medir.

## 1. O que a Acolhe+AI é hoje: duas assistentes com o mesmo nome

O ponto que mais importa é este: **o 1.0 começa sem o modelo** (plano de 06/11: *a Acolhe+AI do
1.0 começa em modo guia, custo zero*). Então a Acolhe+AI que a Casa 03 vai conhecer é a do modo
guia, e ela é bem diferente da que aparece nos documentos com a chave ligada.

| O que | No 1.0 (modo guia, sem modelo) | Com o modelo (o Claude ou o computador do Pão) |
|---|---|---|
| Explicar uma tela e levar até ela | sim | sim |
| Abrir o perfil da criança nomeada e o formulário marcado | sim | sim |
| Montar um rascunho do que a pessoa contou e levá-lo à linha da ATA, à ocorrência, ao acompanhamento e a outros campos | sim, pelo texto que a pessoa escreveu ou ditou | sim, organizando o relato |
| Responder ao que pede cuidado (fuga, falar em morrer, saúde, violência, choro, homem no portão) | sim, com frases fixas | sim |
| Recusar o que a Fundação não deixa (comparar crianças, rotular, apagar, WhatsApp, confirmar no lugar de outro) | sim, com o porquê | sim |
| Palavras da casa, palavra ensinada pela equipe, sugestão de melhoria | sim | sim |
| Ler a tela em voz alta, Conversa por voz, ditado | sim | sim |
| **Responder a uma pergunta sobre os dados** (*tem dose atrasada?*, *quem está na casa?*, *a Gabi tomou a insulina?*) | **não**: leva à tela | sim, lendo pela sessão de quem pergunta |
| Fazer conta e tabela com planilha | não | sim |
| Propor uma gravação para a pessoa confirmar | não | sim, de três tipos: linha na ATA, documento no dossiê e sugestão |
| Escrever nos campos de um formulário aberto | só o rascunho que a pessoa levou | sim, com licença, sem nunca salvar |

## 2. O que pensamos que ela faria, e ela não faz

1. **No 1.0, ela não lê dado nenhum.** Já estava anotado desde a fase 201 (*no modo guia ela não
   lê dado nenhum, então "tem dose atrasada?" leva à tela certa sem responder*), mas virou o
   centro da questão quando o 1.0 passou a começar sem modelo. Medido no código: o
   `acolhe-guia.ts` não faz nenhum pedido ao servidor.
2. **Ninguém vai saber o que a equipe perguntou e ela não entendeu.** No modo guia, a conversa
   inteira fica na tela: nada vai ao servidor nem à auditoria (a auditoria `assistente.conversa`
   só existe no caminho do modelo). O *Esse pedido eu não reconheci* acontece e desaparece. O
   piloto é justamente o momento de aprender o jeito de falar da Casa 03, e hoje esse aprendizado
   se perde.
3. **Ela propõe só três gravações** (linha na ATA, documento no dossiê, sugestão), anotado no
   §12.12 como *para ela crescer*.
4. **Quando o servidor recusa, ela não explica.** A tela mostra a frase da recusa; a Acolhe+AI não
   diz quem pode fazer aquilo, nem leva ao pedido que já existe (por exemplo, pedir para escrever
   na ATA de outro turno, fase 281).
5. **A TI não tem tela das sugestões de melhoria** (fase 192): o `admin_tecnico` lê pelo banco.
6. **O modelo de verdade nunca falou com a equipe.** A `prova-do-modelo` existe (fase 241), mas
   pede a máquina, e a máquina é decisão da Fundação e da TI.
7. **De fora, por decisão:** ler o remédio e a dose da foto da receita (recusado em 24/10, é
   decisão automática sobre medicação), guardar a conversa no aparelho (C9), os formulários de
   remédio, de relato próprio, de decisão sobre a criança e de contenção (F15), o conteúdo
   sigiloso indo ao modelo (A15.4), a voz natural pela internet (C10) e o ditado nas caixas
   restritas (C4).

## 3. O caminho proposto, em ordem

Cada passo é uma fase. **Os três primeiros valem no 1.0, sem modelo e sem custo.**

1. **As respostas que leem, sem modelo.** Umas dez perguntas de fato, respondidas pelas mesmas
   rotas que a tela já usa e com a sessão de quem pergunta, numa frase fixa e com o link da tela
   onde está o resto: quem está na casa e quem está fora (saída, família, internação); as doses da
   próxima hora e as que passaram sem confirmação; o que está pendente no meu turno; quem está de
   plantão agora; os próximos compromissos de uma criança; quem pode visitar uma criança hoje; as
   alergias e restrições de uma criança; o que mudou desde o meu plantão. Ela não interpreta nem
   conclui: diz o que o registro diz, com o nome da criança escrito, para quem pergunta conferir.
   É o passo que mais muda o plantão às 23h, e funciona sem internet para fora do prédio.
   **Feito na fase 333** (pedido do dono em 02/12), com sete perguntas: quem está na casa, quem
   está fora, as doses, o pendente do turno, quem está de plantão, as alergias e os compromissos
   de uma criança (`frontend/src/acolhe-que-le.ts`).
2. **Por que não consigo.** Quando a pessoa pergunta isso, ou quando a tela recebe uma recusa, ela
   diz quem pode fazer aquilo (pelo `alcance.ts`, a mesma regra do servidor) e o caminho que existe
   (pedir ao líder do turno, à técnica, à coordenação).
3. **O que ela não entendeu chega à equipe.** Ao *não reconheci*, ela oferece *Mandar como
   sugestão*, com o texto que a pessoa confere antes (a sugestão já existe). E, se o DPO deixar,
   conta quantos pedidos não reconhecidos houve em cada tela, sem guardar o texto. É assim que o
   piloto ensina a Acolhe+AI a falar como a Casa 03.
4. **O passo a passo na tela.** *Me mostra como registrar uma visita*: ela acende, um por um, os
   botões do caminho (o realce da fase 259), sem apertar nenhum. É o Guia do sistema na prática,
   para quem aprende fazendo.
5. **Conferir antes de salvar.** Junto do cuidado com as palavras (fase 243), um aviso quando o
   texto registrado no perfil de uma criança cita o nome de outra criança da casa: é dado de uma
   criança indo parar no registro de outra. Só aviso, nunca bloqueio.
6. **Com o modelo (o 2.0).** Mais propostas para a pessoa confirmar (o compromisso na Agenda, a
   visita), o resumo do turno lido das linhas da ATA, e o papel do hospital resumido para a
   Enfermagem conferir, sem decidir dose.

**O que eu não faria:** dar a ela acesso próprio aos dados (a regra 5: ela lê com o acesso de
quem conversa), deixá-la salvar sozinha, ou contar e comparar o que cada pessoa da equipe
pergunta.

## 4. O que ainda não procuramos no sistema

Medido em 01 e 02/12, cada um com o que se viu.

1. **O aparelho que várias pessoas usam não se bloqueia.** A sessão dura 14 horas
   (`SESSION_TTL_HOURS`) e não há bloqueio por tempo parado. O tablet da casa existe (as fases 186
   e 315 o levam em conta), e quem esquece de sair deixa o próximo plantonista registrar no nome
   dela. *Ninguém do sistema é anônimo* depende disso. Proposta: depois de alguns minutos parado,
   pedir a senha de novo, sem perder o que estava escrito. O tempo é decisão da Fundação.
2. **O teclado funciona, mas leva cinquenta Tabs até o conteúdo.** Medido no protótipo a 1366 px:
   a entrada e as telas se fazem só pelo teclado, o anel de foco aparece em todos os passos, e a
   ordem faz sentido; falta o atalho *Ir para o conteúdo* no alto (WCAG 2.4.1). Nenhum ensaio
   apertava Tab. Conserto sem escolha.
3. **O log do servidor no caminho do erro.** Na simulação contra o servidor de verdade, o log
   ficou limpo: nenhum nome de criança, nenhum CPF (o servidor não registra os pedidos). Mas a
   rodada só passou pelo caminho sem erro, e a regra *log nunca copia conteúdo sensível* só tem
   teste no envio de e-mail. Proposta: uma suíte que provoca as recusas e os erros e lê o log.
   **Feito na 338:** a suíte passou um nome e um CPF fictícios por todas as rotas de escrita e
   achou 24 que os deixavam no log, pelo endereço e pela mensagem do banco; hoje nenhuma.
4. **O fuso escrito à mão.** `-03:00` aparece em 84 lugares de 19 arquivos. Se o horário de verão
   voltar, as horas digitadas e mostradas erram uma hora. Não é urgente; a proposta é um lugar só
   para a conta do fuso, como a regra do turno.
   **Feito na 339:** a conta mora no `tempo.ts`, medida pelo fuso, e as doze caixas de data e
   hora leem e escrevem por ela; cinco liam pelo fuso do aparelho.
5. **O peso no celular.** Para abrir, a tela baixa 371 KB de código e 114 KB de estilo
   (comprimidos), e a instalação guarda o desenho de PDF (514 KB); a leitura do papel (1,5 MB) fica
   de fora até ser usada. Não foi medido numa rede lenta de verdade.
6. **Imprimir pela tela** (o Ctrl+P do navegador) nunca foi olhado: os documentos saem pelo Word,
   mas alguém vai imprimir a tela.
   **Feito na 340:** o papel sai sem a moldura e com as cores do claro; e com a tela travada, que
   até aqui imprimia tudo o que a trava esconde, sai só a trava. A finalidade e a auditoria da
   impressão da tela ficam para a Fundação e o DPO (PARA-A-REUNIAO F55).

## 5. O que foi medido junto, das fases 330 e 331

- A Casa 03 em trinta dias contra o servidor de verdade: tudo bate; onze contas e as telas sem
  achado; a Acolhe+AI com o modelo de mentira, verde. **O ensaio contra o servidor passou a gerar
  o relatório de uma criança e o da casa pelos Acompanhamentos, e conferir a lista de destino da
  Transferência**, o conserto da 331 que só tinha sido visto no protótipo; os dois relatórios
  estão no banco.
- O `ensaio:cabe` da coordenação e da técnica a 390 px: 585 estados e 374 voltas, sem achado.
