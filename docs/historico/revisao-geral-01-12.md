# A revisão geral de 01/12 (fase 329)

Pedido do dono: *faça uma revisão e procure melhorias em tudo, veja se algo está dando errado,
veja todo o sistema e veja se tudo funciona como deveria, e pondere o que podemos melhorar em
cada lugar.*

Feita sobre o código da fase 328, com cinco instrumentos: as varreduras do repositório, os
ensaios de navegador sobre o protótipo, a suíte nas duas condições de relógio, a revisão de
cuidado (a coordenadora de acolhimento e o psicólogo, abrindo as telas a 420 px como educador,
líder noturno, técnica, coordenação e Coordenação Geral) e a revisão dos documentos contra o
código.

## 1. O que as medidas disseram

| Medida | Resultado |
|---|---|
| `varredura-de-pontas.mjs` | nenhuma coluna gravada sem saída |
| `rotas-sem-teste.mjs` | três candidatas fortes (o vocabulário dos encontros e tirar a foto da criança e do familiar); hoje, nenhuma |
| `ensaio:uso` | todos os cargos completaram o percurso, sem reprovação |
| do celular | 410 telas, nenhum achado |
| de acessibilidade | uma violação numa rodada (o título *Pedidos de substituição* no tema azul, como Líder Diurno), que não voltou na seguinte: o axe media no meio da animação de entrada. O ensaio passou a rodar com Reduzir movimento |
| `ensaio:acolhe` | a Acolhe+AI recusava a Coordenação Geral que pedia o Ranking das casas, dizendo que o sistema não ordena casas nem pessoas |

## 2. O que estava errado, e foi consertado nesta fase

1. **O sistema dizia à equipe uma coisa que deixou de ser verdade.** Desde a fase 323 o Ranking
   das casas põe casas e pessoas em ordem, para o Gestor Geral e a Coordenação Geral; a página
   *O que cada setor enxerga*, a Acolhe+AI e as instruções do modelo continuavam dizendo que
   nenhuma lista sai ordenada por total. Hoje dizem onde o ranking existe e para quem, e a
   Acolhe+AI leva quem o tem até ele. O que continua proibido para todos é comparar crianças.
2. **A hora do Painel do plantão sem o fuso.** Era a única tela que escrevia a hora no fuso do
   aparelho: num aparelho em UTC, a janta das 18h30 aparecia às 21h30.
3. **O prazo de revisão da saída aparecia um dia antes.** A data (`date`) era lida como meia-noite
   de Greenwich e escrita no Brasil: *revisar até 05/12* aparecia *04/12*. O mesmo valia para o
   histórico das saídas, a data do texto conferido do papel e a fila sem sinal, que escreviam
   instantes no fuso do aparelho.
4. **O cartão *Para completar o cadastro* se contradizia.** Dizia que faltava o PIA logo acima de
   *PIA vale até…* (o que falta é o arquivo no dossiê) e falava duas vezes do cartão SUS (o papel e
   o número). Hoje diz *O arquivo no dossiê* e *O número do RG e do cartão SUS, na ficha*.
5. **Textos do protótipo que ensinavam o contrário do que o sistema pede.** O encontro de exemplo
   comparava a pessoa com os colegas (*a passagem dela é das mais completas*); a ATA dizia *não há
   nome a cobrar* (hoje, *não há a quem pedir a assinatura*); e a filiação pedia *a mãe e o pai*
   (hoje, *um nome por linha, como está na certidão*).
6. **O visitante ainda dentro, fora do combinado,** aparecia na Portaria com a mesma pílula azul de
   quem está no horário. Hoje aparece em atenção, com *fora do combinado agora*.

## 3. O que pede decisão da Fundação

Está no PARA-A-REUNIAO, item 51 do bloco F, e no C12. Em resumo:

- **O ranking.** A ocorrência aberta conta como trabalho, e abrir ocorrência sobre criança faz a
  pessoa e a casa subirem; o plantão (passagem, chamada, atividade) não conta, e no protótipo nove
  educadores aparecem com zero no mês em que a casa assinou 147 passagens. As visitas como
  *cuidado*, o gasto em ordem, a lista por pessoa e a finalidade que o *Abrir a equipe* não pede.
- **O funcionário do mês e os encontros.** A pessoa trocada não é avisada; o histórico fica à vista
  de toda a casa; nos encontros a pessoa fala uma vez só, e falta o aviso de não citar criança.
  Conferir com o RH e o jurídico.
- **O relatório de visitas em Word**, que vai à audiência, deixa de fora a convivência familiar.
- **A noite.** A dose de insulina diz *Só a Enfermagem administra* e não diz a quem ligar; o
  protocolo de fuga que a Acolhe+AI manda seguir não está no sistema.
- **O cadastro e as palavras.** Quem declara a raça/cor do bebê; o *não se aplica* com autor no
  cartão do cadastro; o vínculo no gênero da pessoa; *Genitora* onde a criança lê; o choro
  registrado como *Desorganização*; o motivo pessoal do colega nos pedidos de substituição.

## 4. Tela por tela, para o plantão das 23h

- **O Dia da Casa.** Bem cuidado: os aniversários, *O que mudou desde o seu último plantão*, o
  *Concluí* que nunca inclui remédio e mostra a lista antes. Atrapalha: às 23h49 a primeira tela
  mostra os aniversários, os cartões e *Foi à aula?*, e a dose atrasada fica abaixo da dobra.
  Melhoria possível: depois das 20h, o que está atrasado sobe.
- **A Chamada.** Boa. *Costumam ser 26 · 2 de 14 conferidos* ainda confunde (fase 326).
- **A Passagem.** Não mexer: cada um assina a sua, e receber não é concordar.
- **A Saúde.** Não mexer: a dose passada é *sem confirmação*, nunca *não administrada*; o botão
  some para quem não pode e diz por quê; a alergia vem junto da dose. Falta quem chamar à noite.
- **As Ocorrências.** Não mexer: primeiro a proteção, o fato objetivo, a hora do fato, a fala
  espontânea restrita, e *Não presenciei* como resposta.
- **A Portaria.** A resposta da Acolhe+AI para alguém no portão é a melhor do sistema. À noite, a
  tela é uma parede de *fora do combinado*: melhor dizer *nenhuma visita combinada agora* e deixar
  a busca (pede escolha).
- **A Cozinha.** Boa: a restrição em cima, sem o motivo na folha.
- **O Cadastro.** Não mexer: o CPF conferido antes, os motivos prontos, a casa cheia que não fecha
  a porta, *Chegou uma criança agora* com quatro campos.
- **O Perfil.** O cartão *Para completar o cadastro* fica acima de *Quem é*; a folha de transição
  e o livro da vida, bem cuidados.
- **Os Encontros, o Funcionário do mês e o Ranking.** Bem cuidado: os pontos positivos
  obrigatórios, a correção como adendo, o aviso de que o ranking mede o registro antes do número,
  a barra sem cor de estado. O resto está no item 3.

**Não revisados a fundo nesta rodada:** a Escala, o Cofre, as Transferências, a Internação, os
Acompanhamentos, o Período, as Métricas, o Dossiê, a Agenda e a Rotina. Foram revistos depois, na
seção 5.

## 5. As dez telas que faltavam, e a segurança das 329 e 330 (fase 331)

Pedido do dono depois da 330: *continue as revistas no que faltou*. A revisão de cuidado abriu as
dez telas acima no protótipo e leu o código delas; a de segurança e LGPD leu o que as fases 329 e
330 mudaram. As duas só leram: nenhuma tocou no banco.

### O que estava errado, e foi consertado na fase 331

1. **A transferência escolhia o destino às cegas.** A tela lia `code` e `name`, e o servidor e o
   protótipo devolvem `codigo` e `nome`: a lista de destino saía com oito linhas iguais, em branco,
   com a própria casa entre elas. Se o pedido caísse na casa errada, aquela coordenação passava a
   ler o nome, a idade e o motivo da criança. A recusa, gravada como `devolvida`, aparecia cinza
   porque a tela procurava `recusada` (o protótipo usava `recusada`, e escondia o erro); cancelar
   o pedido usava a caixa do navegador, muda abaixo de dez letras; e o aviso da recusa mandava a
   uma aba que não existe.
2. **O *Gerar relatório* dos Acompanhamentos não funcionava no sistema de verdade.** A lista das
   crianças era pedida sem a casa (o servidor recusa) e o relatório da casa ia sem a casa (o
   servidor recusa). O protótipo aceitava os dois, e por isso nenhum ensaio viu. O mesmo pedido
   sem a casa estava na folha de conquista do Trabalho social. Hoje o protótipo recusa o que o
   servidor recusa.
3. **O *Revisar e aprovar* aprovava num toque**, sem mostrar o texto; e o acompanhamento que
   esperava aprovação abria editável, com *Salvar* e *Enviar* que o servidor recusava. Hoje o
   botão abre a folha só para leitura, com *Aprovar* e *Devolver* no pé. A tela dizia que a
   técnica também aprova, e só a coordenação aprova.
4. **O *Mês passado* da Escala mostrava dois meses** depois de todo mês de 30 dias, e **de
   madrugada a escala abria em hoje**, com o noturno que só começa às 20h, sem a noite em curso.
5. **A internação registrada de manhã contava desde a hora do registro**, e a criança que foi ao
   hospital às 23h ficava na chamada e na grade de remédio a noite toda. O servidor aceitava a
   hora certa e a tela nunca a mandava; hoje a folha pergunta *desde quando* e *quando terminou*,
   e o servidor recusa o dia que ainda não chegou e a alta antes da entrada. As folhas de
   registrar e de designar quem acompanha começavam com a primeira criança e o primeiro colega
   já escolhidos.
6. **O Cofre escrevia no registro de acesso uma finalidade que ninguém escreveu** (*Conferência
   após alteração feita por mim.*), e dizia que trocar a senha não apaga a antiga, quando a nova
   toma o lugar dela.
7. **O histórico da Rotina prometia o molde antigo e trazia só as datas.** Hoje traz os itens de
   cada versão.
8. **A finalidade do Ranking por pessoa ia para o detalhe da auditoria**, que é só para metadado,
   e não para a coluna da finalidade, onde a auditoria a mostra; e não tinha tamanho máximo. A data
   que não existe (31 de fevereiro) dava 500.
9. **A nota de quem decidiu a substituição** costuma repetir o motivo pessoal, e continuava aberta
   a todo o plantão depois que a 330 fechou o motivo.
10. **A resposta da pessoa ao encontro de quem saiu ia à conta desativada**, e ninguém lia; e o
    aviso do próximo encontro era marcado como dado antes de ser entregue, e sumia se a entrega
    falhasse. Com a casa, a função do aviso conferia só o alcance, e qualquer conta da casa
    receberia os nomes (alignments/1750).
11. Textos e cores: o Painel dizia que casa não se compara com casa (o Ranking existe desde a
    323); *a conferir* no Dossiê, o
    *desmarcado* da Agenda e a fila do Arquivo só esperando saíam em vermelho; e a fila do Arquivo
    não dizia que é de todas as casas.

**Ficou como estava, de propósito:** as Métricas dizem duas vezes o aviso das notas sem valor (uma
colada ao total, outra entre as ressalvas do servidor). O `ensaio:uso` cobra o aviso colado ao
número, porque um total incompleto sem o aviso ao lado é pior que nenhum, e tirá-lo reprovou.

### O que pede decisão

Está no PARA-A-REUNIAO, item 53 do bloco F, e no C13.

### O que está bem cuidado, e não se mexe

A Escala (o turno vazio por extenso, quem foi retirado riscado e com autor, nenhum total por
pessoa), o Cofre (a senha de novo, a dica antes da senha, a finalidade antes do dado bancário), as
Transferências (quem recebe vê pouco antes do aceite, a recusa com motivo nas duas casas), a
Internação (os dias com relato, nunca os que faltam; o óbito entre os desfechos), os
Acompanhamentos (os eixos vazios, o *não observado* escrito, a versão devolvida legível), o Período
(a parte boa primeiro), as Métricas e o Painel (as casas na ordem do código), o Dossiê (anexar não
é conferir), a Agenda (desmarcar um dia não cancela a série) e a Rotina (a versão nova com motivo).
