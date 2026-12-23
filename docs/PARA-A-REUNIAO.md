# PARA A REUNIÃO — o que falta, e o que eu preciso perguntar

> Gerado em 13/09/2026 na fase 104, revisto em 15/09 na fase 120, em 19/09 na
> fase 126, em **20/09**, quando quatro perguntas foram respondidas de uma vez
> (§4.5 e §5), em **21/10**, depois da fase 232, com a pauta do §0, e em **10/11**, depois da fase 300, com a
> pauta refeita.

---

## 0. A pauta de 10/11, para a conversa com o Marcelo

> Refeita em 10/11, depois da fase 300, a partir da de 21/10, conferindo cada item contra o código
> e contra o que as fases 233 a 300 decidiram. **O código do piloto está pronto, e os consertos de
> segurança da análise de 08/11 também** (fases 288 a 298). O que separa o sistema da Casa 03 agora
> são as respostas abaixo, documentos de papel e pessoas. O resto deste arquivo é o histórico das
> perguntas; esta seção é a que se leva para a mesa. Os números A1 a A16, C1 a C6 e F1 a F30 são os de
> antes, para não quebrar quem os cita; A17 a A19, C7 a C10 e F31 a F47 são desta rodada. **Conferida contra o
> código em 10/11** (auditoria dos documentos): os parênteses dizem o que o código faz hoje.

### Primeiro: duas respostas que se contradizem

Cada uma tem duas respostas escritas em dias diferentes, e o resto da pauta depende de qual vale.
Não escolhi: as duas são defensáveis.

**1. Onde o 1.0 roda.**

| | Servidor próprio do Pão (decidido em 14/10) | Servidor alugado e domínio próprio (plano de 06/11) |
|---|---|---|
| Quem cuida | a TI do Pão | quem alugar, com o passo a passo da sessão |
| O que falta | a máquina, os dois discos espelhados, o endereço, o certificado (A1 a A4) | a conta no provedor, o domínio e quem paga |
| O e-mail | decidido em 14/11 para os dois: no piloto, a conta Google do dono do projeto no `paodospobres.com.br`, pela senha de app (fase 321) | o mesmo |
| O dado real | fica no prédio | fica no provedor, e o DPO confere o contrato |

As duas cabem no que está pronto (`scripts/instalar.sh`, §12.0), com um cuidado: a conta do relógio precisa de um e-mail do domínio `paodospobres.com.br` mesmo no servidor alugado, porque o instalador a confere. **A pergunta:** o 1.0 de um mês com a
Casa 03 vai para o servidor alugado e o definitivo para o do Pão, ou vai direto para o do Pão?

**2. Qual IA a Acolhe+AI usa.** Em 08/10 a Fundação aprovou o Claude pela chave da Anthropic (o A8 e
o C3 de antes); em 23/10, *só o computador do Pão, sem custo e sem limite por pessoa* (o código é a
fase 239, e falta a máquina com placa de vídeo); e o plano de 06/11 diz *o 1.0 em modo guia, sem
modelo, e o modelo no 2.0*. O modo guia funciona hoje, sem custo, e desde a fase 300 se apresenta,
oferece frases prontas e conversa por voz. **A pergunta:** o 1.0 começa em modo guia (proposta), e
para o 2.0 vale o computador do Pão (23/10) ou a chave? Se for a chave, quem abre a conta, quem paga
e qual o limite por mês.

### Se só der tempo para cinco

1. **As duas perguntas acima.** Sem elas nenhum passo da instalação começa.
2. **O e-mail de cada pessoa.** Quem manda os convites está decidido desde 14/11 (fase 321); falta
   saber se cada pessoa da Casa 03 tem e-mail próprio e quem administra o Google do Pão (A5). Sem
   e-mail não há primeiro acesso nem *esqueci minha senha* (§12.8).
3. **Quem é o encarregado da LGPD (o DPO).** Nove assuntos estão esperando por ele (bloco C), e a
   regra da casa é que dado real só entra depois disso.
4. **A folha real de administração de medicamentos**, a de papel que a Casa 03 usa hoje. É o único
   módulo desenhado pelo documento e não pelo papel, e é onde o erro custa mais.
5. **As datas e as pessoas**: quem da Casa 03 faz o roteiro, quando começa o treino e quando começa o
   piloto de quatro semanas.

### A. Para ir ao ar: perguntas para o Gestor Geral e a TI

Valem para o servidor que for escolhido na pergunta 1; no alugado, A3 e A4 viram *o que o provedor
garante*.

| # | Pergunta | Onde está |
|---|---|---|
| A1 | A máquina: sistema operacional, memória, disco, se fica ligada o tempo todo, e quem tem acesso a ela | §12.0, etapa 2 |
| A2 | O endereço na internet, o certificado (HTTPS) e se o servidor é alcançado de fora do prédio. **Sem HTTPS a câmera, o microfone e o aviso no celular não funcionam** | §12.9, §12.11 |
| A3 | Os **dois discos espelhados** (RAID 1) no servidor. Se não houver, é a compra mais importante | §12.4.1, §4.25 |
| A4 | **Onde fica a cópia fora do prédio** (outro prédio do Pão ou nuvem da Fundação), e quem roda o ensaio de restauração uma vez por mês | §12.4.1, §4.25 |
| A5 | O e-mail: ~~provedor~~ e ~~remetente~~ respondidos em 14/11 (o domínio é do Google, e no piloto sai da conta do dono do projeto, pela senha de app; fase 321); falta quem administra o Google do Pão (se permite senha de app, e o SPF, DKIM e DMARC do domínio), e se a equipe abre e-mail no celular ou só no computador | §12.8 |
| A6 | A **conta do relógio**: uma conta de serviço, e não de pessoa, para o que o sistema gera sozinho (as doses do dia às 5h, os avisos). E quem recebe o aviso quando ele falha | §12.7 |
| A7 | Um **lugar à parte para o treino**, com o banco de demonstração das oito casas fictícias, separado do de produção | §12.0, etapa 3 |
| A8 | **A IA:** é a pergunta 2 do alto | §12.12 |
| A9 | **O aviso no celular:** liga no piloto? Precisa de duas chaves, geradas por um comando na instalação, e da saída do servidor para os serviços de aviso do Google e da Apple | §12.11 |
| A10 | **O Drive:** para o piloto basta a pasta no servidor com a cópia de segurança, ou tem de ser o Google Drive compartilhado da Fundação? O critério *o documento chega ao Drive* do piloto depende disso | §9, §13.5 |
| A11 | **Quantas contas diferentes podem errar a senha a partir de um mesmo endereço** antes de a entrada daquele endereço esperar quinze minutos (fase 291). Cada casa sai para a internet por um endereço só: quem estiver na rede da casa, inclusive no Wi-Fi que os acolhidos usam, consegue fazer a casa inteira esperar errando de propósito em muitas contas. Deixei 20 contas diferentes em quinze minutos; a TI ajusta no `.env`, de 1 a 50. **Hoje ninguém destrava antes dos quinze minutos**: se a Fundação quiser que a coordenação ou a TI destrave, é código novo. Ajuda separar o Wi-Fi da equipe do dos acolhidos | §12.1 |
| A13 | **O limite de pedidos por volume** (fase 295). A senha errada já trava no banco; o que falta é segurar quem manda pedidos em quantidade só para ocupar o servidor. A TI escolhe: o fail2ban lendo o log do Caddy, o `hashlimit` do firewall na porta 443, ou um Caddy com o módulo de limite. Ligando o log do Caddy, o filtro de consulta precisa apagar o `convite` do endereço | §12.9 |

### A.2 O que os consertos de segurança deixaram para decidir (fases 291 a 298)

São escolhas de produto que o código deixou como estavam, cada uma de uma linha:

| # | Pergunta | Onde está |
|---|---|---|
| A12 | **O e-mail de quem muda de casa** (fase 292). Quem passa de uma casa para outra já perde a senha de antes, mas o e-mail que a casa de antes digitou continua recebendo o *esqueci minha senha*. Fica a confirmar pela coordenação da casa nova? Se a caixa é da pessoa, não muda nada; se é compartilhada, quem a lê recebe o acesso | §12.1 |
| A14 | **No máximo três e-mails de senha nova por pessoa por hora** (fase 296). Hoje o limite é por endereço e pela instituição, e quem sabe o e-mail de uma colega e usa vários endereços consegue cancelar o link dela a cada dois minutos. Proponho três por pessoa por hora; depois a coordenação reenvia o acesso | §12.1 |
| A15 | **O sigilo de saúde, cinco escolhas** (fase 297): (1) o relatório preenchido sozinho escreve *Registro sigiloso* no lugar do conteúdo, mesmo para quem lê o sigilo; (2) o Gestor Geral tria a evolução sigilosa sem ler o conteúdo, ou ela sai da triagem dele; (3) o tipo do atendimento (terapia, internação) continua à vista; (4) para quem lê o sigilo, a Acolhe+AI lê o conteúdo e o manda ao modelo; (5) o ditado continua ligado no formulário sigiloso. E um limite a dizer: a receita e a internação que nascem de uma consulta sigilosa ficam abertas na grade, e às vezes o nome do remédio diz o diagnóstico | §8 |
| A16 | **O acompanhante de internação de outra casa** (fase 298). Pela tela, a lista mostra a equipe que quem designa alcança; a cozinha e a portaria já são recusadas pelo banco (nursing/1725), a troca da pessoa por UPDATE também (1735), e a conta desativada deixa de ler (1735). Falta só: pode ser alguém de outra casa da instituição? Se não, o banco passa a recusar | §8 |
| A17 | **A senha inicial que vence** (sobra da fase 291). Hoje a senha que a coordenação entrega vale até a pessoa entrar e trocar, sem prazo. Proponho 72 horas, e depois a coordenação gera outra | §12.1 |
| A18 | **Quem fica sabendo quando a entrada trava** (sobra da fase 291). Hoje ninguém é avisado: fica uma linha na auditoria, sem casa, que só o Gestor Geral lê. O endereço não diz de qual casa é: para avisar a coordenação da casa é preciso cadastrar o endereço de cada casa, ou achar a casa pelas contas que erraram. O mais simples é avisar o Gestor Geral. Qual? | §12.1 |
| A19 | **O repositório do código, que é público até o 1.0** (decisão do dono em 08/11, para voltar à pauta antes do primeiro dado real). Ele mostra a instituição, as oito unidades, o nome e o e-mail do Marcelo e o mapa de permissões; nenhum dado de criança. Fecha antes do 1.0? | análise de 08/11 |
| A20 | **O que derruba o sistema e não é código** (revisão de 23/12, §12.13 do documento). Se a máquina, a luz ou a internet do Pão cair, o sistema cai junto e não avisa ninguém. Precisa de: um serviço de fora que abra o endereço de minuto em minuto e avise a TI no celular; o no-break; a cópia cifrada fora do prédio; uma máquina com 8 GB de memória ou mais; o limite de pedidos por endereço no proxy; e, antes de abrir para as oito casas, um teste de invasão feito por terceiro. Quem recebe o aviso de madrugada? |

### B. Os documentos e os dados que preciso receber

**Os formulários de papel que a casa usa hoje** (fotografados ou digitalizados, **com os nomes
tapados ou em branco**: só o modelo, nunca o preenchido):

1. A folha de administração de medicamentos (a prioridade).
2. A rotina real da casa, a do dia e a da semana.
3. O formulário de ingresso e o modelo do PIA.
4. O modelo de passagem de plantão individual, se existir (a do sistema é uma proposta).
5. Os formulários de ocorrência e de contenção.
6. Um exemplo de escala 12x36, com os horários da técnica e da Enfermagem.
7. **Os protocolos da casa** para fuga, emergência de saúde, violência, pessoa no portão dizendo ser
   da família e telefonema da família. A Acolhe+AI responde a essas situações com frases que eu
   escrevi (§4.17 e §4.19), e elas têm de dizer o que o protocolo diz.

**Os nomes das casas** (para trocar os provisórios AI1 a AI4 e ARM1 a ARM4): o código, o nome, o tipo,
o público (crianças, adolescentes ou jovens), o endereço e o número de vagas de cada uma (§4.29).

**Os dados de partida da Casa 03**, só para a implantação e só depois do bloco C:

- a equipe, com nome, cargo e e-mail de cada pessoa;
- a escala 12x36 vigente;
- **quanto do histórico em papel entra** (só o que está valendo, ou os últimos meses também). O
  cadastro das vinte crianças é feito pela equipe técnica, na tela, dois por dia (§13.2), e não por
  planilha.

### C. Para o DPO: o que ele precisa ver antes de o dado real entrar

| # | O assunto | Onde está |
|---|---|---|
| C1 | Quem responde formalmente pela LGPD, **por quanto tempo se guarda cada coisa** (o CPF e o RG de visitante, as tentativas de entrada com o endereço, as sessões, as fotos e os documentos: hoje nada se apaga) e o que se apaga quando alguém pede | §11, item 10 |
| C2 | **O documento de visitante na Portaria**: na tela, escondido na lista e inteiro ao toque, com cada abertura na auditoria (decidido em 05/11, fase 277); na **folha impressa da guarita**, o CPF inteiro e a foto 3×4 (o RG não sai na folha); quem gera a folha (técnica ou coordenação) fica na auditoria com a finalidade, e quem a lê na guarita não fica registrado | §4.41 |
| C3 | **A Acolhe+AI com modelo**, quando ligar: com a chave, o texto da conversa e os anexos vão à Anthropic; no computador do Pão, não saem do prédio | §12.12 |
| C4 | **O ditado**: no Chrome, o áudio vai ao Google, e a tela avisa no primeiro uso. Hoje ele está também nas caixas restritas (área restrita do Judiciário, relato, ocorrência, atendimento técnico, saúde sigilosa) e na Conversa por voz da Acolhe+AI (fase 300). Fica em todas, ou sai das restritas? | §12.12 |
| C5 | **O sistema no celular pessoal**: o que se registra sem sinal fica guardado no aparelho sem cifra até o sinal voltar. Precisa de uma política de uso do celular pessoal, ou de aparelhos da casa | §9 |
| C6 | O **reconhecimento de rosto nas fotos não foi feito** (é dado biométrico de criança). Se a Fundação quiser, a conversa começa por ele | §4.22 |
| C7 | **O plano de incidente**: se um dado vazar ou uma conta for tomada, quem é avisado, em quanto tempo, e o que se comunica às famílias e à ANPD | análise de 08/11 |
| C8 | **As folhas que saem da instituição com a criança** (fase 270): a de transição leva as condições de saúde, além das alergias, e nada da área restrita | §4.39 |
| C9 | **A conversa com a Acolhe+AI some quando a tela recarrega.** Guardar no aparelho ajuda quem foi interrompido no plantão, mas deixa a conversa num celular que pode ser pessoal | §4.28 |
| C10 | **A voz que lê as respostas em voz alta.** A Acolhe+AI usa as vozes do aparelho e, sem escolha, fica numa voz do próprio aparelho. As vozes mais naturais (no Chrome as do Google, no Edge as naturais da Microsoft) leem pela internet: o texto da resposta, que pode ter o nome e a situação da criança, vai ao serviço de voz. A pessoa pode escolher uma delas na folha Voz da leitura, que avisa. Fica liberado, ou só as vozes do aparelho? (liberado com o aviso; fase 311) | fase 311 |
| C11 | **Os dados novos do cadastro do acolhido** (fase 326): a raça/cor autodeclarada, o RG, o cartão SUS e a filiação aparecem inteiros a todo cargo que abre o perfil, o educador e os cargos que atendem todas as casas inclusive, e a Acolhe+AI os lê pelo perfil (com o Claude, vão para fora do país). Base legal e finalidade da raça/cor de criança, e quem precisa ler cada um | fase 328 |
| C12 | **A avaliação de quem trabalha** (fases 322 a 324): os encontros de alinhamento, o ranking por pessoa (quem não registrou aparece com zero) e o funcionário do mês. Os trabalhadores são informados? Pode ser usado em decisão de RH? Por quanto tempo se guarda, e como quem foi desligado pede o que foi registrado sobre ele, já que a conta desativada não lê? | fase 328 |
| C13 | **O que as revisões de 01/12 (fase 331) mostraram para o DPO:** o registro por pessoa do Ranking é monitoramento de empregado (a base legal, o prazo de guarda da finalidade na auditoria e se a pessoa sabe que o registro dela foi aberto); o motivo da troca do funcionário do mês é lido também por quem foi escolhida; o porquê do *não se aplica* no item família pode descrever a situação da família e não se apaga; o relatório de visitas leva nomes de familiares ao Judiciário (a base legal no RIPD), e qualquer cargo que alcança a criança o gera; as respostas e os adendos dos encontros ficam para sempre. Hoje o motivo da troca e o da substituição são escondidos só pelo servidor, sem a segunda camada no banco | F53 |
| C14 | **A folha da noite** (fase 357): os telefones e o que fazer, escritos pela casa e impressos para a parede. A folha avisa para não escrever nome de criança, diagnóstico nem remédio, mas o texto é livre. Cinco perguntas: a **portaria da noite** deve ler os telefones (hoje não lê, porque não alcança a casa)? O **suporte técnico** (`admin_tecnico`) deve ler? Por quanto tempo uma versão antiga guarda o **celular pessoal** de quem faz sobreaviso, mesmo depois que a pessoa sai? O texto vai ao **modelo da Acolhe+AI** quando ela lê a folha (com o Claude, para fora do país)? E **sem sinal às 3h** a folha não abre na tela: guardar uma cópia no aparelho, ou o papel na parede basta? | fase 357 |
| C15 | **O registro guardado no aparelho sem sinal** (fase 358): desde a 358 a linha da ATA, inclusive a restrita, e a ocorrência, inclusive a fala espontânea da criança, ficam guardadas no aparelho até o sinal voltar, sem cifra, como já ficavam a chamada e a passagem. O servidor não guarda mais a fala nem o texto restrito na cópia da fila. Três perguntas: **por quanto tempo** o aparelho guarda o que não subiu (a proposta da revisão é 72 horas, o mesmo limite da linha)? **Ao sair da conta** com registro guardado, o sistema avisa e oferece enviar, ou impede de sair? E a Fundação aceita a **fala espontânea** esperando sem cifra num celular pessoal, ou a ocorrência com fala não deve ir à fila e pede para ser escrita quando o sinal voltar? | fase 358 |

### D. Para assinar, antes do piloto

- **Os critérios do §13.5** do documento, todos: passagem assinada, ATA fechada no dia, dose confirmada
  na hora, o registro mais rápido que o WhatsApp, a equipe encontrando o que procura (cinco tarefas
  cronometradas), nada perdido sem internet, o documento chegando ao Drive (A10), e a equipe preferindo o
  sistema ao papel no fim das quatro semanas. Falta a Fundação dizer que são esses.
- **Os relatórios obrigatórios** do piloto: quais a casa precisa tirar do sistema desde a primeira
  semana (§11, item 7).

### E. As pessoas

- Quem da Casa 03 faz o **roteiro** (56 tarefas, `docs/roteiro-marcelo.docx`), uma pessoa de cada
  cargo, com alguém que pede a tarefa e anota sem explicar.
- **Duas pessoas para o teste cronometrado**: quanto tempo leva a passagem de plantão e as cinco
  tarefas do §13.5 (é a condição de sucesso do piloto).
- **Um Android e um iPhone de verdade** para as tarefas da §4.27 (ditado, câmera, documento, galeria,
  aviso) e, desde a fase 300, a **Conversa por voz** da Acolhe+AI, já no servidor com HTTPS.
- Quem da coordenação lê o **Guia do sistema** uma vez e diz o que ficou difícil (§4.31).

### F. As decisões de produto que continuam abertas

Nenhuma trava o piloto. Cada uma é uma linha de código, e o que está entre parênteses é o que vale
hoje. Os números 1 a 30 são os de 21/10; os que saíram estão no fim.

**Da rotina da casa:**

1. A grade de medicação para a parede: serve como está? (sem diagnóstico, com o aviso na folha; §10, item 5)
2. O pente-fino semanal: em que dia da semana? (ainda não existe; §4, item 3)
3. Fralda, mamadeira e chupeta como marcadores por criança na chamada: a casa quer? (não existe; nunca por idade)
4. O prazo de triagem da Enfermagem: 24 horas está bom? (24 horas)
5. Travar o acesso fora do horário do plantão? (não existe; seria código novo, e no piloto bloquearia trabalho legítimo; §11, item 2)
6. O diário da internação com campos fixos: quais campos e quais obrigatórios? (texto livre por tipo)
7. A lista de origens do remédio: compra, doação, farmácia pública, família, hospital e outro. Falta alguma? (§4.10)
31. A chamada da vez marcada com *agora*? (a lista sem destaque; §4.35, item 2)
32. O retorno médico desmarcado, com o motivo, pela Enfermagem? (só a consulta fecha o retorno; §4.36, item 2)
33. Juntar o Painel do plantão ao Dia da Casa? Muda a tela de entrada dos líderes (à parte; §4.41)

**De quem faz o quê:**

8. O Gestor Geral muda o horário dos turnos da casa? (não, só coordenação, técnica e Líder Diurno; §4.9)
9. Quem cria a conta da portaria? (coordenação, técnica e Gestor Geral; §4.9)
10. A Enfermagem corrige o cadastro da criança, ou só a saúde? (só a saúde; §4.5, pergunta 4)
11. O Gestor Geral decide a saída da criança? E a portaria vê para onde ela pode ir? (o gestor não decide; a portaria vê a situação, quem decidiu, desde quando e para onde pode ir, sem o motivo; §4.20)
12. Quem define as chamadas da casa? (coordenação, técnica e Líder Diurno; §4.23)
13. O educador fica sabendo que houve atendimento técnico, sem o conteúdo? (não; §4.24)
14. Algum compromisso da agenda deve ficar fora da vista do educador? (o educador já vê a Agenda da casa; marcar continua com líder, técnica e coordenação; §3, pergunta 7)
15. A Acolhe+AI abre algum dos formulários que ficaram de fora (remédio, relato da própria pessoa, decisão sobre a criança, contenção)? (não; §1)
34. O Gestor Geral cobre casa sem coordenação, montando a escala ou fechando a ATA? (não; quem cobre é a Coordenação Geral; §4.34)
35. Quem cadastra uma pessoa nova na Enfermagem é o Marcelo, como Coordenação Geral, ou o Gestor Geral? (os dois podem, desde a fase 289; a coordenação da casa não)
36. As sugestões de melhoria ganham resposta (*recebida*, *vai virar mudança*, *não vai, com o motivo*, *feita*), lida por quem sugeriu? (só a lista; §4.36, item 1)
43. O Gestor Geral continua triando a evolução de saúde que não é sigilosa? (tria, junto da Enfermagem; a sigilosa é a A15)
44. O atendimento coletivo é copiado no perfil de cada criança, com o mesmo relato e os mesmos arquivos. Quando uma delas é transferida, o registro dela vai junto para a casa nova, com o que foi falado das outras. Fica assim, ou o relato coletivo fica só na casa onde aconteceu? (fica assim; na casa de antes, o cartão diz quantas crianças do grupo saíram do alcance, sem o nome; fase 309)
45. Duas respostas novas da Acolhe+AI, escritas pensando como a psicóloga: quando a criança fala em morrer (*fique com a criança agora e não a deixe sozinha, tire de perto o que pode machucar, chame o líder do plantão e a equipe técnica, escute sem julgar e sem prometer segredo, e se o risco é agora o SAMU, no 192*) e quando faz xixi na cama (*sem castigo, com discrição, e a ATA se repetir*). Conferem com o protocolo da casa? (valem como estão até a resposta; fase 311)
46. O protótipo online não tem mais a faixa que dizia que é demonstração e que nada fica salvo (pedido de 11/11), e agora guarda neste navegador o que se registra. Alguém pode confundir o protótipo com o sistema e anotar o dia de uma criança de verdade nele: o dado fica no navegador de quem abriu, num endereço público. Fica assim, ou volta um selo discreto de demonstração na tela de entrada? (fica assim; fase 312. Em 12/11, a pedido, saiu também da entrada a frase *Protótipo, com dados fictícios*: hoje nenhuma tela do protótipo diz que ele é demonstração)
47. No alto do protótipo há um botão de teste que simula a falta de internet, para mostrar a fila que guarda a chamada e a passagem sem sinal. Não é função do sistema instalado. Fica, sai, ou vai para a Minha conta? (fica; fase 313)
48. O que a leitura visual de 11/11 (fase 314) deixou para escolher. **Nos relatórios, para ficar ABNT por inteiro:** o número da página no canto superior direito (hoje fica no rodapé, com quem gerou e *Página 1 de 2*, que serve bem a quem recebe o documento); a legenda *Quadro 1* em cima de cada quadro e a *Fonte* embaixo (a ABNT escreve a legenda com travessão, e a regra dos documentos da casa não usa travessão: uma das duas cede); as notas de procedência e a ressalva em preto no lugar do cinza; e baixar também em PDF, que é o formato que não se altera depois de assinado. **Nos menus:** nomes curtos para as telas (*Rotina*, *Escala*, *Período* no lugar de *A rotina da casa*, *A escala de plantão*, *O período da casa*) e um nome só onde hoje há *Painel do plantão*, *Painel das unidades*, *Unidades* e *O dia, em ordem*. **Nas telas:** um cabeçalho igual em toda tela (título, uma frase e a ação principal à direita; hoje Ocorrências, ATA, Saúde, Equipe e Cozinha abrem direto nas abas); a faixa *Você está na casa tal* dentro do topo, e não em cima de cada tela; uma ação principal por cartão na Equipe, com as outras em *Mais ações*; e a etiqueta neutra para categoria, vínculo e tipo, deixando a pílula colorida só para o estado (hoje *Violência ou suspeita de violação* em vermelho parece estado crítico). **Nas cores:** o azul da pílula de informação e o azul da marca são dois azuis diferentes na mesma tela, e os zeros cortados da letra do texto pesam nas horas e datas (nas doses eles ajudam a não confundir zero com a letra O). (vale hoje: nada disso mudou; o que mudou na 314 foi acabamento, os grupos que se recolhem e a busca do menu, e o texto preto com seções numeradas no papel. Respondido em 12/11 sobre os nomes das telas: ficam como estão, com o artigo, e os menus vão em ordem alfabética pelo nome escrito)

49. O que a revisão geral de 12/11 (fase 315) deixou para escolher; o relato está em `docs/historico/revisao-geral-12-11.md`. **No menu:** os nomes das seis famílias de telas (*Plantão*, *Saúde*, *Equipe*, *As casas*, *Arquivo e acessos*, *Sistema*) e onde fica *Transferências*, que hoje está em *Arquivo e acessos*; a folha *Mais* do celular também por família, como a coluna do computador; e tirar *Unidades* do menu de quem tem uma casa só. **No plantão:** a palavra *Coletivo* ao lado do nome de uma criança na linha do dia, que parece dizer que a dose é da casa toda (proposta: *Do plantão*). **No perfil:** as abas presas no alto enquanto se rola e o Dia a dia com os últimos sete dias em sequência, oferecidas em 12/11 e não escolhidas; o botão *Dossiê: documentos e vivências* no fim da Geral, que repete a aba Documentos. **Na rede:** os limites de espera dos pedidos, 45 segundos para ler e 2 minutos para gravar, para a TI conferir quando o servidor estiver no lugar. **Da fase 316, para conferir com a equipe:** nos Acolhidos, *Cadastrar acolhido*, *Registrar chegada* e o acervo ficaram depois da lista das crianças (a lista subiu); o motivo da saída de hoje abre com um toque, e não fica mais à vista; e a passagem do roteiro do turno diz quantas foram assinadas no plantão, sem dizer se a de quem olha foi (o servidor não manda isso na linha do dia). (vale hoje: o roteiro do turno, feito na 316; a coluna curta com as famílias, os atalhos por pessoa, a busca que acha tela, os cartões curtos do Dia, a ficha ao lado da foto no computador e as fotos dentro do Ver a foto; do item 48 saíram o cartão do que mudou recolhido e o que se abre raramente junto, que a 315 fez)
50. O que as revisões de 01/12 (fase 328) deixaram para escolher, sobre as fases 322 a 326: **(a)** o ranking numa casa com uma ou duas crianças mostra a situação delas (*receita em dia: 1 de 1*): esconder os números por criança abaixo de um mínimo de acolhidos, ou vale assim? (vale assim); **(b)** o porquê e o motivo da troca do funcionário do mês são lidos pela cozinha, pela portaria, pelas outras casas e pela TI, e a Acolhe+AI os lê: restringir o motivo da troca à coordenação e às duas pessoas, e tirar o funcionário do mês e o ranking por pessoa da Acolhe+AI? (a folha avisa para não citar criança nem saúde; o resto como está); **(c)** a escala pode levar gente de outra casa da mesma instituição, para cobrir plantão? (pode; de outra instituição, não); **(d)** o ex-acompanhante da internação continua lendo a internação depois do fim do acompanhamento: até quando? (para sempre, se a conta estiver ativa); **(e)** depois de uma transferência, a coordenação da casa antiga continua lendo os encontros de alinhamento da pessoa, e a da casa nova não: inverter? (como está)
51. O que a revisão de cuidado de 01/12 (fase 329) deixou para escolher, **depois das correções da fase 330** (pedido do dono em 01/12: *faça as correções*). **Feito na 330:** a ocorrência saiu da conta do ranking e entrou o trabalho do plantão; *Abrir a equipe* pede a finalidade; quem foi trocada no funcionário do mês é avisada e o histórico fica com quem escolhe; a pessoa responde depois ao encontro e a folha avisa para não citar criança; o relatório de visitas leva a convivência familiar; o motivo da substituição fica com quem decide; à noite o Dia mostra primeiro o que passou da hora e a Portaria diz que ninguém está combinado; o vínculo vai no gênero; e o cadastro aceita o que não se aplica, com o porquê. **O que continua aberto:** **(a)** no ranking, as visitas por acolhido como *cuidado* (dependem da família e da Vara), o gasto em ordem (numa casa em que todos sabem qual criança puxa o número) e a lista por pessoa (tirar, ou mostrar sem ordem e sem total)? (como o dono decidiu em 14/11); **(b)** a dose de insulina das 22h diz *Só a Enfermagem administra* e não diz a quem ligar: há Enfermagem de sobreaviso, e quem a tela e a Acolhe+AI mandam chamar? **(c)** na fuga, a Acolhe+AI diz *siga o protocolo da casa*, que não está no sistema: o texto da Fundação entra na ocorrência de saída não autorizada (comunicar o desaparecimento não tem prazo de espera)? **(d)** a raça/cor *autodeclarada* de um bebê: quem declara pela criança pequena, e o sistema guarda quem declarou e quando (C11)? **(e)** *Genitora* no portão e no perfil, onde a criança pode ler, ou *mãe*? **(f)** o choro de saudade ou de medo registrado como episódio de *Desorganização*, que marca o calendário e vai ao Período: separar o acolhimento do choro da desorganização com risco (decisão da psicóloga; o xixi na ATA aberta é o exemplo do próprio Marcelo, de 08/09, e fica); **(g)** os encontros podem pesar numa decisão de RH: conferir com o RH e o jurídico (C12). (vale tudo como está)
52. O que a revisão dos documentos de 01/12 (fase 329) achou decidido pela IA e nunca posto aqui: **(a)** a nota do Ranking: doze indicadores com o mesmo peso, a média dos três grupos, e 100 para a casa que mais fez nos indicadores por acolhido ou por pessoa (`reports/ranking.regra.ts`). É esse o jeito de compor, ou algum pesa mais? (como está); **(b)** feito na 330: a Chamada diz *a casa prevê 26 pessoas*; **(c)** feito na 330: o aviso do próximo encontro de quem saiu vai à coordenação da casa; **(d)** feito na 330: o Gestor Geral lê o funcionário do mês no Ranking
53. O que as revisões de cuidado (as dez telas que a 329 não olhou) e de segurança (as fases 329 e 330), de 01/12, deixaram para escolher, **depois dos consertos da fase 331**. **Feito na 331:** a lista de destino da transferência saía em branco e com a própria casa, a recusa aparecia cinza e o cancelamento ficava mudo; o *Gerar relatório* dos Acompanhamentos não funcionava no sistema de verdade, e o *Revisar e aprovar* aprovava sem mostrar o texto; o *Mês passado* da Escala mostrava dois meses, e de madrugada ela abria na noite que ainda vai começar; a internação ganhou *desde quando* e *quando terminou*, e as folhas começam sem criança escolhida; o Cofre deixou de escrever uma finalidade que ninguém escreveu; o histórico da Rotina traz o molde de cada versão; a finalidade do Ranking vai para a coluna dela na auditoria; a nota da decisão da substituição fica com quem lê o motivo; a resposta ao encontro de quem saiu chega à coordenação; o aviso do próximo encontro que não pôde ser entregue volta a esperar. **O que continua aberto:** **(a)** quem cuida da transferência: o servidor deixa a equipe técnica pedir e aceitar, a tela só aparece à coordenação e ao Gestor Geral: abrir a tela à técnica, ou tirar a permissão dela? E o pedido pergunta se a criança foi ouvida, se há irmãos e se a Vara foi comunicada (ECA art. 28 e art. 92)? (como está); **(b)** o hospital à noite: só a técnica e a coordenação registram a internação, e o Líder Noturno não registra nada. O líder abre uma internação provisória que a técnica confirma, ou fica um registro de ida ao hospital na ocorrência? (como está); **(c)** um item lançado errado na rotina não sai nunca, porque a versão nova copia tudo: na versão nova, escolher quais itens seguem, ou retirar um item com o motivo? (não sai); **(d)** o motivo de tirar alguém da escala fica à vista de toda a casa, e o exemplo da folha é *atestado médico*: o motivo só para quem monta a escala, ou motivos prontos sem dado de saúde? (à vista; o exemplo fica até a resposta); **(e)** *O trabalho da equipe* mostra cada ato com a hora e o nome, e um total por pessoa: na prática é controle de ponto. Mostrar só o dia, tirar o total, ou manter com a finalidade escrita no termo da equipe (C12)? (como está); **(f)** no Período da casa, as refeições com exceção saem por criança, até seis meses, na folha e na planilha: só a contagem da casa no papel? (como está); **(g)** *internada*, *por que foi internada* e *outros documentos dela* aparecem também para meninos: decidir junto com o vínculo no gênero (fase 330)? (como está); **(h)** os tipos da Rotina usam cores de estado (acordar em âmbar, refeição em verde): uma paleta só de categoria? (como está); **(i)** o relatório de visitas da criança transferida leva só as convivências registradas na casa de agora, sem dizer que as da casa anterior ficaram de fora: o relatório lê as das casas anteriores, ou diz que leva só as desta casa (como a F44 do relato)? (só as desta casa, sem dizer); **(j)** a resposta e o aviso do encontro de quem saiu, sem coordenação nenhuma ativa, ficam pendentes, e o Gestor Geral não recebe: sobe ao Gestor Geral? (fica pendente); **(k)** o Gestor Geral não lê o motivo da substituição: é a intenção? (não lê)
54. A Acolhe+AI e o que ainda não procuramos (fase 332, relato em `docs/historico/a-acolhe-e-o-que-nao-procuramos-02-12.md`). **O ponto principal:** o 1.0 começa sem o modelo, e sem ele a Acolhe+AI não lê dado nenhum; *tem dose atrasada?* ou *quem está na casa?* levam à tela, sem resposta. **(a)** Começar pelas respostas que leem, sem modelo e sem custo: umas dez perguntas de fato (quem está na casa e quem está fora, as doses da próxima hora e as que passaram, o pendente do turno, quem está de plantão, os compromissos e as visitas de uma criança, as alergias, o que mudou), pelas rotas que a tela já usa e com o acesso de quem pergunta? (é o primeiro passo que eu faria; **feito na 333**, a pedido do dono em 02/12, com sete das perguntas: as visitas de hoje e o que mudou ficam para depois, porque a leitura delas já tem tela própria e o cartão do que mudou); **(b)** quando ela não entende um pedido, oferecer mandá-lo como sugestão, e contar quantos pedidos não entendidos houve em cada tela, sem guardar o texto (o DPO; **a sugestão com o Confirmar, sem os nomes das crianças, feita na 334**; a contagem sem o texto continua esperando o DPO); **(c)** um aviso quando o texto no perfil de uma criança cita o nome de outra criança da casa? (**feito na 336**, só aviso, com o Entendi; a Fundação diz se fica); **(d)** o tablet da casa: depois de quantos minutos parado o sistema pede a senha de novo, sem perder o que estava escrito? (**feito na 335 com quinze minutos**, a confirmar: a tela se cobre e pede a senha de quem está entrado, sem perder o que estava escrito; o número mora num lugar só, `tempo-parado.regra.ts`); **(e)** a ordem do resto do caminho: o *por que não consigo* (quem pode e o pedido que existe; **feito na 334**), o passo a passo na tela (**feito na 337**: ela acende o botão de cada passo e espera a pessoa tocar, sem apertar), e no 2.0 as propostas novas e o resumo do turno (como está no relato)
55. A tela no papel (fase 340): quem imprime a tela pelo navegador (Ctrl+P) leva o que está nela, sem a finalidade e sem a linha na auditoria que o Word pede (§5). Hoje o papel sai limpo, com as cores do claro e sem a moldura, e com a tela travada sai só a trava. **(a)** Imprimir a tela fica como está, ou se avisa antes nas telas com dado restrito (a área restrita, a saúde sigilosa, o Judiciário)? (como está); **(b)** o papel leva no alto quem imprimiu e quando? (não leva; o topo mostra a data e a hora); **(c)** é do DPO: a impressão da tela entra no termo da equipe, como a cópia de tela? (C, sem número ainda)
56. O que a Acolhe+AI pode fazer sem placa de vídeo, e o que ajuda cada setor (pedido do dono em 02/12, sem código ainda; escolha da Fundação, uma por fase). **Sem modelo nenhum, só regras e o que o sistema já guarda:** **(a)** mais perguntas que leem, como as da 333: quem visita hoje e a que horas, quem falta na chamada aberta, as consultas e os retornos da semana, o que a cozinha não pode servir hoje, quem trabalha amanhã, as notas do mês sem papel ou sem valor; **(b)** ler a nota pela foto: a leitura do papel no aparelho (234) acha o CNPJ, o número, a data, o valor e a chave do DANFE e preenche a folha da nota (342), e a pessoa confere cada campo com o valor lido à vista; **(c)** o rascunho montado pelo que foi registrado (a ATA do turno com as linhas em ordem, a passagem com o pendente, a semana de uma criança para a técnica), sem inventar frase; **(d)** buscar nos registros (*quando foi a última consulta do Bruno no dentista?*), com o link do registro; **(e)** o que falta antes de eu sair, tirado do roteiro do turno (316); **(f)** um modelo pequeno de comparar frases (uns 100 MB, roda em qualquer computador) para entender mais jeitos de pedir, que precisa ser baixado uma vez e passar pela prova do modelo (241). **Com um modelo pequeno no processador do computador do Pão** (1 a 3 bilhões de parâmetros, alguns segundos por resposta): só tarefas curtas e conferidas, arrumar o texto ditado, separar o relato em fato e providência, sugerir o tipo da ocorrência e o tipo de gasto; nunca conversa longa nem resposta sobre dado sem regra por baixo. **Por setor, além da Acolhe+AI:** **(g)** Enfermagem: quanto dura o remédio no armário pela dose e o saldo, para pedir antes de faltar; **(h)** cozinha: a quantidade prevista de cada refeição pelos que estão em casa e os pedidos do dia (o plano de hoje da 286 já diz quem está em casa; falta o número por refeição); **(i)** portaria: quem está fora com hora de voltar, junto das visitas de hoje (354); **(j)** equipe técnica: os prazos dos próximos 30 dias (PIA, reavaliação, receita, vacina, vínculo escolar) numa lista por data, sem ordenar crianças; **(k)** plantão: o aviso de quem não voltou da saída na hora combinada; **(l)** Subgerência e Gestor Geral: o gasto de cada casa por tipo, mês a mês, as oito lado a lado (o Financeiro da 343 mostra a casa aberta). A proposta é começar pela **(b)** e pela **(a)**, que usam só o que já existe.
57. O que a revisão de fora de 08/12 (a outra IA que o dono pediu para ler o código) achou e que pede escolha, conferido no código pela fase 363: **(a)** ~~os compromissos futuros vão junto com a criança transferida?~~ respondido em 22/12, sim, feito na fase 398; **(b)** a prestação que passa do teto de páginas leva só parte dos papéis e diz *no registro*: avisar também no alto, na capa, que a cópia é parcial? (o aviso vai junto de cada papel que ficou de fora); **(c)** a autorização de visita do familiar continua valendo quando a criança volta ao acolhimento depois de um desligamento: pedir que a equipe confirme de novo cada familiar na volta? (continua valendo); **(d)** a política do que a Acolhe+AI e o ditado podem receber (fala da criança, saúde, nomes) por escrito, assinada pelo DPO, antes do modelo do 2.0; **(e)** o aviso da ocorrência que se perdia quando o servidor caía entre gravar e avisar: respondido em código na fase 364 (a pendência na mesma gravação e a varredura do servidor)
58. ~~(a), (b) e (c)~~ **Feitos na 367** (pedido do dono em 09/12: *faça os três itens do relatório*): o período da casa com as partes à escolha e o filtro de uma criança só (os números e a observação do turno, que são da casa, não saem na folha de uma criança); o Individual completo com os atendimentos técnicos (o dia, a área, onde e quem atendeu, sem o que foi trabalhado, porque a Enfermagem lê o relatório guardado; e só para quem lê os atendimentos), os encontros e visitas, a convivência e as internações; e as partes do Individual completo à escolha. Ficam (d) e (e). O perfil com muitos registros (fase 367, pedido do dono em 09/12: *se na hora de fazer um relatório desse período tem como escolher o que vai*). Com trinta registros de cada tipo no perfil de uma criança, os três caminhos de relatório montam certo depois dos consertos, mas **nenhum deixa escolher o que entra**, e dois deixam de fora o que a equipe técnica mais escreve: **(a)** o período da casa traz conquistas, memórias, evolução escolar, observações e intercorrências da ATA e ocorrências, sempre todas, da casa inteira: pôr caixas para escolher as seções e um filtro *só desta criança*? (sem escolha); **(b)** o Individual completo não traz os atendimentos da equipe técnica, os encontros e visitas, as convivências com a família nem as internações: trazer? Os atendimentos técnicos só para quem os lê (técnica, coordenação e gestão), e o relatório da Enfermagem sem eles; **(c)** o Individual completo com caixas para escolher as seções, como já faz a Audiência concentrada? (sem escolha); **(d)** o acompanhamento escolhe as fontes uma a uma entre a linha do tempo, as ocorrências, a saúde e os atendimentos técnicos: acrescentar os encontros, as convivências, a evolução escolar e as conquistas? (as quatro de hoje); **(e)** as ocorrências da criança no perfil continuam só no Dia a dia, um dia por vez (o item 16).
59. ~~Cinco anos de uma criança (fase 368)~~ ✅ **Respondido pelo dono em 09/12, feito na fase 369:** (a) não uma linha no perfil, e sim o relatório **História da criança em ordem de data**, com cada registro inteiro, e a escolha do que entra antes de montar; (b) o educador vê a internação (sem o diário, que continua com quem acompanha); (c) o de cinco anos vai inteiro, e quem gera tira o que quiser. **Respondido pelo dono em 11/12, feito na fase 372:** o educador lê o diário quando a técnica ou a coordenação o autorizam, por internação (só ler; tirar pede o motivo); e na transferência a casa nova vê tudo o que é da criança, inclusive as ocorrências inteiras, com os nomes de quem estava.
60. O que a revisão de design de 14/12 (fases 378 a 382, com a ferramenta de revisão de telas que o dono instalou) deixou para escolher, e que não virou código. **(a)** os favoritos, a terceira das propostas de 14/12 (as outras duas viraram as fases 380 e 385): a descrição dela ficou na conversa da outra conta e não está no repositório, e o dono diz o que imaginou antes de virar fase (não existe; os atalhos de cada pessoa na coluna do computador são da 315); **(b)** feito na fase 388 (escolhido pelo dono em 18/12): na Equipe, um botão principal à vista e o resto em *Mais ações*; **(c)** feito na fase 387 (escolhido pelo dono em 16/12): no computador largo, o Dia em duas colunas, a linha do dia na principal e os cartões de apoio do lado; **(d)** a letra e os cantos do `styles.css` passaram a uma escala só na fase 386 (escolhido pelo dono em 16/12), com teste que reprova o que sair dela; sobram os 651 estilos escritos direto nas telas, que mudam de tela em tela: juntar junto com a direção visual do item 42? (espera o item 42); **(e)** feito na fase 391 (escolhido pelo dono em 19/12): o Líder Diurno e o Líder Noturno Geral têm a aba *Esperando por você*, com a substituição, a ATA do turno deles e, o Líder Diurno, a leitura da linha restrita
61. O que a avaliação geral de 21/12 (fase 393) deixou para o dono escolher; o que era defeito já foi consertado. **(a)** ~~a tela desce inteira na primeira abertura de cada versão: separar por partes?~~ **feito na 395**, sem a perda que se temia: a entrada desce primeiro, as telas descem atrás sozinhas e continuam abrindo sem internet; **(b)** ~~o protótipo tem 10 MB e entra no histórico do repositório a cada fase: gerar o arquivo só na publicação do site?~~ **respondido em 22/12:** continua guardado no repositório; **(c)** ~~as três fotos da entrada antiga soltas na raiz do repositório: apagar?~~ **apagadas na 397**, com o sim do dono em 22/12; **(d)** ~~nos Combinados da equipe, o cartão *O último combinado* repete o primeiro da lista: tirar?~~ **feito na 397:** o mais novo vem uma vez, em cima, marcado; **(e)** a equipe técnica passou a ver *Passar para outra pessoa* no Dia: **respondido em 23/12:** fica; **(f)** o líder, a técnica e a coordenação podem decidir o próprio pedido de substituição (a aba *Esperando por você* não o mostra a quem pediu, e o Dia deixa): deve ser sempre outra pessoa? **Feito na 397** (respondido em 22/12): sempre outra pessoa; **(g)** quando alguém passa a atividade para outra pessoa, o pedido de substituição daquela atividade continua aberto, esperando decisão: ele deve se fechar sozinho, com quem passou e para quem? **Respondido em 22/12:** fica aberto, e alguém o decide
62. O que a fase 398 achou ao lado e deixou para o dono escolher. **(a)** quando a criança **sai do acolhimento**, os compromissos dela continuam na agenda da casa e no Dia, cobrados do plantão, até alguém encerrar um por um: encerrar sozinhos na saída, com o motivo da saída escrito? **Feito na 401** (respondido em 23/12): a folha da saída pergunta de cada um, encerrar ou manter; **(b)** o item da rotina que é só daquela criança (a rotina é da casa, e a casa nova tem a dela) não vai na transferência, e a linha de hoje que já tinha nascido fica na lista da casa de antes até o fim do dia: avisar a casa nova do que a criança tinha na rotina de antes? **Feito na 402** (respondido em 23/12): a casa nova vê e decide item por item, e a linha de hoje se encerra na casa de antes
63. O que a revisão de segurança da fase 404 deixou para o dono escolher. **(a)** o registro feito sem internet de atividade, passagem, chamada e saúde entra com a hora que o aparelho disser, mesmo de meses atrás; a linha da ATA e a ocorrência já recusam o que tem mais de 72 horas. Proponho o mesmo limite para todos, com o registro à vista no aparelho. **(b)** o compromisso que alguém escolheu *manter* na saída continua na agenda daquela casa; se a criança voltar por outra casa, a saída seguinte não pergunta dele. Proponho que, no retorno, ele vá para a casa em que ela entrou, como na transferência.

**Do perfil da criança:**

16. Uma lista corrida das ocorrências da criança no perfil, só para técnica e coordenação? (no Dia a dia do perfil, dia por dia, aparecem a categoria e a situação, sem o texto, para qualquer cargo que abre o perfil; §4.18)
17. As amizades na Vida na casa? (não existe; é registro sobre duas crianças; §4.21)
18. A foto de identificação continua sem botão de baixar? (sem baixar; §4.5, pergunta 3)
19. ~~Uma segunda lista na portaria, de quem não entra, só com nome e foto?~~ **Feito na 356** (escolhido pelo dono em 06/12): a técnica e a coordenação marcam no contato, a portaria vê nome, foto e até quando, sem a criança nem o motivo. **Falta o DPO ver** o nome e a foto de quem não é acolhido à vista da portaria, a base legal (art. 7º e 14), o prazo de guarda dos impedimentos encerrados e a resposta ao titular impedido que pede acesso sem expor a criança (§3, pergunta 6)
20. O estatuto da casa: existe assembleia das crianças? (o estatuto é escrito pela coordenação; §3, pergunta 8)
37. A referência familiar escrita no cadastro aparece também na Geral e na Família e visitas, enquanto não houver contato? (só no Judiciário; §4.37)
38. O prazo da reavaliação ao Juízo: três meses, aviso quinze dias antes, o prazo passado sem aviso, os dezoito meses como informação? (assim; §4.38)
39. A saída: o livro da vida só com fotos autorizadas e com as conquistas de todo o tempo, preparado pela técnica, pela coordenação e pela gestão? (assim; §4.39)
40. O tempo sem visita da família: sem cor nem limite, o serviço da rede fora da conta, sem lista entre crianças? Se a técnica quiser a lista, só em ordem de nome (assim; §4.40)

**Da tela, depois de a equipe usar:**

21. A portaria ganha o Guia do sistema? (sem o Guia; §4.31)
22. Se a tela ainda parecer cheia: o histórico recolhido, as ações num botão só, ou os avisos e ajustes juntos? (só a explicação recolhida; §4.30 e §4.35, item 3)
24. Quartos e camas no sistema: é útil no plantão? (não existe; §4.29)
25. Os anexos da mensagem: 15 MB por envio, o mesmo tipo para os anexos de uma ocorrência, o nome neutro na ATA? (como está; §4.32)
41. A Portaria em ordem de chegada, com *quem pode vir hoje* no alto e os outros recolhidos por criança? (a lista inteira aberta; §4.35, item 1)
42. A direção visual, os retratos com rosto ou em silhueta, e as cores novas dos cargos (fase 254)? (**a direção visual foi feita na fase 399**, a pedido do dono em 22/12, a partir do sistema dos atestados: o menu em painel na cor da Fundação, a capa em cada tela e os botões redesenhados; os retratos foram refeitos na 400, com rosto desenhado; as cores dos cargos foram afinadas na 403, respondido em 23/12)

**Do que veio da comparação com o andamento de outra IA (22 e 23/10, §4.33):**

26. O protótipo com a leitura do papel embutida pesa 7,6 MB: fica assim, ou a leitura fica só no sistema instalado? (fica embutida)
27. A planilha também nos outros relatórios (cozinha, remédios, visitas), com o DPO? (só no período da casa)
28. A árvore da família entre gerações, com irmãos em outras casas e retornos? (não existe; com o DPO)
30. O depósito e as finanças da casa no sistema? (não existem; o Pão tem financeiro próprio)

### O que já foi respondido e esta pauta ainda perguntava

Conferido em 10/11 contra o código, e nada disso volta à mesa:

- **decidido pelo dono em 14/11:** a proibição de ranking protege só as crianças e os adolescentes, e o
  ranking das casas e da equipe é permitido para a Coordenação Geral e o Gestor Geral (fase 323); os
  encontros de alinhamento com quem trabalha, registrados pela coordenação da casa e pela Coordenação Geral,
  lidos pela pessoa, por quem registrou, pela coordenação da casa e pela Coordenação Geral, com ciência e
  comentário e o aviso do próximo encontro (fase 322); e o funcionário do mês, um por casa pela coordenação
  e um da Fundação pela Coordenação Geral, com o porquê (fase 324). Ainda aberto: quem vê o funcionário do
  mês (por ora, quem trabalha na casa vê o da casa, a Enfermagem e o Líder Noturno Geral inclusive desde a
  fase 326, e todas as contas veem o da Fundação; o Gestor Geral lê pelo servidor e não tem a tela, item 52);
- o prazo do convite (24 horas, 08/10); a Coordenação Geral recebendo os graves (fase 178); o PIA, a
  receita e a vacinação avisando antes (fases 178 e 191); a barra no pé e o topo compacto no celular
  (fase 184); o painel do Gestor contando o conceito escolar (fase 137);
- **F23**, a resposta da Acolhe+AI aparecendo enquanto é escrita: feita na fase 240;
- **F29**, a IA no computador do Pão: respondida em 23/10, e virou parte da pergunta 2 do alto;
- **F30**, a parte do prazo de guarda das fotos e documentos: foi para o C1, que é do DPO (a parte do depósito e das finanças continua no F30);
- **o CPF na Portaria** (o C2 de antes): decidido em 05/11, feito na fase 277, e o DPO só confere;
- **quem cria conta que alcança as oito casas**: decidido pelo dono em 08/11, feito na fase 289;
- **a senha de 8 com maiúscula e símbolo e a troca obrigatória no primeiro acesso**: decididas pelo
  dono em 08/11, feitas na fase 291; **o e-mail a confirmar na promoção**: decidido em 09/11, fase 292;
- **o 4 e o 5 do pedido de 03/11** (o peso do turno e a prestação de contas): recusados pela pessoa
  da Fundação;
- **o botão de trocar de casa no alto, com as duas visões** (plano de 06/11, item 2): feito na fase
  299, e no protótipo o Marcelo já entra como Coordenação Geral das oito casas.

---

## 1. Onde o sistema está, em cinco linhas

> **19/09, fase 126 — o que mudou desde a última revisão deste documento.**
> Nenhuma decisão nova, nenhuma funcionalidade nova: as fases 105 a 125 voltaram
> de outra conversa como pacote sem histórico, e foram aceitas **rodando**. A
> suíte inteira reprovava, e cada suíte sozinha passava — três causas, todas em
> dado de teste. Duas **se cancelavam** (uma deixava uma criança a mais na Casa
> 03, a outra tirava o Theo do seed), e a terceira era o defeito de fuso de
> sempre num lugar novo: o seed das prescrições usava a data do SERVIDOR, e
> depois das 21h em Porto Alegre semeava o dia seguinte — o dia de hoje nascia
> sem dose nenhuma. **Nada no sistema; tudo no dado de partida.**

- **A Acolhe+AI** (fase 192, pedido de 08/10): a assistente em todas as telas,
  com a equipe virtual, que explica o sistema, leva às telas, lê os dados com o
  acesso de quem pergunta, lê anexos e propõe onde guardar, fala e ouve, e anota as
  sugestões de melhoria. Ela nunca grava sozinha: a pessoa confirma, e o registro
  sai no nome dela. **Depende da chave na instalação** (§12.12); sem ela, e no
  protótipo, funciona no modo guia. **Para o DPO:** o texto da conversa e os anexos
  vão à Anthropic, e o microfone do Chrome manda o áudio ao Google.
- **A Acolhe+AI preenchendo a tela** (fase 193, pedido de 08/10): com a licença da
  pessoa, uma vez por conversa, ela abre o formulário e escreve nos campos à vista, e
  quem salva é sempre a pessoa. Faz conta exata e monta tabela que baixa como planilha
  (notas, armário, remédios), e escreve como colega, sem travessão nem lista. E virou
  regra: **o que o sistema ganha, ela aprende na mesma fase**, e um teste cobra.
  **Para decidir:** ela abre hoje 36 formulários de criação (agenda, ocorrência, compra,
  pedido à cozinha, combinado, cadastro, alergia, diário da internação e outros). Ficaram
  de fora, por cautela, os de remédio (esquema, dose dada, medicação do hospital), os em
  que o texto tem de ser da própria pessoa (o meu relato, a ciência, a fala espontânea,
  registrar pelo colega), as decisões sobre a criança (saída, sair sozinho), a contenção,
  o cofre, os encerramentos, a correção de ATA fechada e a comunicação externa. Deixar
  algum deles com ela, ou manter assim?
- **A câmera do sistema** (fase 194, pedido de 10/10): todo lugar que recebe anexo tem
  Abrir a câmera e Digitalizar documento, com o visor ao vivo e o X e o certo de cada foto.
  O documento de várias páginas vira um PDF só, com a letra realçada. A Minha conta mostra
  se a câmera está permitida neste aparelho. E apareceu um defeito antigo, já consertado: o
  PDF escaneado do hospital não entrava desenhado no relatório da internação.
- **O relatório pela voz** (fase 195, pedido de 10/10): todo campo de texto longo tem um
  microfone, e a Acolhe+AI organiza o que a pessoa falou num rascunho, que ela confere,
  completa falando, ilustra com foto e leva para a tela certa antes de salvar. E a Acolhe+AI
  foi pedida em cada tela de cada cargo, por texto e por voz: alcança todas, e desde a fase
  196 também dentro do perfil da criança (*quero registrar a alergia do Bruno*), do dossiê, da
  internação aberta e do acervo: os 36 formulários do sistema. **Para o DPO:**
  o ditado usa o reconhecimento do navegador; no Chrome, o áudio vai ao Google.
- **404 fases.** 229 suítes e 1938 testes; a suíte inteira, verde em duas condições de
  relógio a cada fase desde a 290, antes e depois da virada do UTC, que em Porto Alegre é às 21h.
- **O aviso no celular** (fase 189, decidido em 06/10): quem liga na Minha conta
  recebe no celular todos os avisos do sino, mesmo com o sistema fechado. Na
  tela bloqueada aparece só *Rede Acolher: há um aviso para você na Casa 03*; o
  conteúdo, só entrando. Sair do sistema desliga naquele aparelho, por causa do
  tablet da casa. **Depende da implantação**: as chaves, o HTTPS e a saída para
  os serviços de push (§12.11 do documento). A primeira entrega num celular de
  verdade se confere lá, não daqui. Na fase 190 ele passou a tentar de novo o
  aviso que não saiu (servidor que caiu, serviço de push fora do ar).
- **Entrar e esqueci minha senha** (fase 188, pedido de 05/10): a tela de entrada
  abre vazia, com e-mail e senha juntos. Quem esqueceu pede um link que vai ao
  e-mail cadastrado, vale uma hora e serve uma vez; a tela responde igual para
  e-mail cadastrado ou não. As duas etapas (fase 187) saíram por completo, como
  pedido. **Depende do SMTP institucional (§12.8 do documento)**: sem ele, o
  e-mail não sai, e quem administra a conta continua redefinindo pela Equipe.
- **O que mudou desde o meu último plantão** (fase 186): o Dia abre com um cartão
  das ocorrências, da ATA anterior e dos remédios que começaram, foram suspensos
  ou mudaram desde o fim do plantão da pessoa (quem não está na escala vê as
  últimas 24 horas, e nunca mais de uma semana). Só o que o cargo já lê, sem o
  texto da ocorrência nem o motivo da suspensão. Ficaram de fora, como decidido,
  quem chegou ou saiu e os avisos; se a casa sentir falta, entram depois.
- **A saúde da implantação** (fase 185): o relógio das 5h, o aviso de meia hora,
  o backup, a restauração conferida, o e-mail e a fila do Drive numa tela só,
  para o Gestor Geral e a Coordenação Geral. Cada um aparece *em dia*, *atenção*
  ou *parado*, com o que fazer. A tela não avisa sozinha: mostra quando alguém
  abre. Se a Fundação quiser que o *parado* vire aviso no sino, é uma decisão.
- **O sistema foi aberto no celular, cargo por cargo** (fase 184): 300 telas a
  360 e 390 px, e o percurso inteiro de uso apertando os botões num celular.
  Abas de baixo com o nome cortado, botões encostados onde o dedo erra para o
  vizinho e abas internas que não cabiam foram consertados; hoje nenhuma tela
  tem achado. A barra das abas foi para o pé da tela e o topo virou uma linha
  (escolhas de 05/10, §4.16).
- **O pedido de 25/09 está fechado** (fase 166). Uma simulação de dois dias e
  do dia de hoje na Casa 03 conferiu os relatórios contra os fatos, e achou
  três coisas: **não havia como cadastrar alergia nem restrição alimentar**
  (agora há, no perfil, pela Enfermagem, técnica e coordenação), a regra dessas
  tabelas não conferia a casa da criança, e **a ATA em Word não trazia o que a
  equipe escreveu no turno** (agora traz, com nome e hora). O relatório final,
  com a matriz de tudo o que foi pedido e do que ficou para depois, está em
  `docs/historico/relatorio-final-da-auditoria-25-09.md`.
- **A internação tem relatório completo em Word** (fase 165): capa, os dias em
  ordem, e os anexos dentro do documento, inclusive as páginas dos PDFs do
  hospital. O anexo agora se tira pela câmera do celular, pela galeria ou pelo
  computador, com prévia antes de enviar. A escala do mês seguinte pode começar
  pela do mês anterior, como rascunho que só quem monta vê. E um registro antigo
  mostra o cargo que a pessoa tinha quando escreveu. A pergunta que tinha ficado
  (§10, item 12) foi respondida em 27/09: **a Enfermagem baixa o relatório da
  internação**, com finalidade e registro (fase 170).
- **Os documentos foram reescritos na voz da equipe** (fase 164, pedido de
  27/09). Toda folha, relatório e o **roteiro da Casa 03** saem agora em
  linguagem institucional de acolhimento, e há teste que cobra a regra. **O
  roteiro mudou de texto, não de tarefas:** a numeração é a mesma, e o Word
  (`docs/roteiro-marcelo.docx`) foi gerado de novo. Quem já imprimiu a versão
  anterior pode descartá-la.
- **A chamada fecha.** O único item de código que faltava ao piloto — a chamada
  que travava quando uma criança estava internada ou em casa com a família —
  saiu na fase 127, com suíte própria que guarda o defeito.
- **O perfil da criança passou a dizer o que se escreveu sobre ela** (fase 128),
  com o restrito aparecendo como CONTAGEM para quem não o alcança. Era a
  resposta de 20/09, e ela destravou uma ponta que estava fechada de propósito
  desde a varredura de 15/09.
- **A escala não se deduz mais** (fase 129). Sem escala lançada, o sistema deixou
  de nomear quem devia estar — e a tela diz em vermelho que ninguém a lançou.
  Assinar continua aberto a quem esteve. **E a fase 131 achou o mesmo
  defeito num segundo lugar:** a tela de marcar compromisso dizia *"(fora da
  escala deste horário)"* em todo nome, para sempre, porque lia a escala semanal
  que nenhuma casa nunca preencheu. Agora o aviso distingue quem está de quem
  não está.
- O sistema **sobe compilado num banco virgem**, o backup restaura e o cofre
  abre com a chave certa — e reprova com a errada.
- O **protótipo** é um arquivo só, abre sem internet, e percorre 157 telas nos
  cargos, em cada um dos oito temas (1256 ao todo, com as folhas da cor e da busca), sem violação de acessibilidade. O oitavo, desde 11/10, é o **Rio Grande do Sul**, com as cores da bandeira.
- O **roteiro do Marcelo** tem 56 tarefas, todas com porta conferida.
- **A fila de pedidos de 09/09 acabou:** os catorze estão entregues.

**O que ninguém ainda fez:** aplicar o roteiro com a equipe. Nenhuma das
entregas das últimas semanas foi vista por quem vai usar.

---

## 2. As três perguntas que mais destravavam — ✅ RESPONDIDAS EM 15/09

*Ficam aqui com as palavras dele, e não em paráfrase: é assim que a decisão não
se perde na próxima reunião.*

**1. O que o Gestor Geral precisa ver de cada casa.** *(aberta desde 09/09)*

**Duas visões.** A inicial é *"quantitativa, com métricas […] só gráficos,
dashboards, bem como aquele de pizza, bem bonitinho, colorido, profissional"* —
para ele **gerar relatórios de impacto** do Pão dos Pobres na vida das
crianças. As métricas que ele nomeou: crianças que passaram de ano, crianças
com boas notas, quais casas têm bom acompanhamento e bom desenvolvimento
educacional, crianças por casa, reuniões por casa, pessoas na escala,
internações, medicamentos saindo, **preço total das notas fiscais**, alimentos
e lanches por semana e por mês.

A segunda é o **acesso total**, casa por casa — rotina, ATAs, perfis,
educadores, coordenadores. E o motivo dele importa: *"caso algum coordenador
saia, o gestor tem que ter acesso completo para montar uma nova equipe. Ou se
ele quiser fazer uma casa nove."*

*Ele também respondeu à minha objeção, por escrito:* **não é competição.**
*"Ele precisa ter os dados reais. Qual é a casa que está dando mais resultado?
Tem um motivo? […] é uma forma de ele poder melhorar o acompanhamento das
outras casas para as outras crianças que não atingiram o tamanho dos
resultados."*

~~⚠️ **Uma das métricas não tem dado:** *"quantas crianças tiveram boas
notas"*.~~ ✅ **RESPONDIDA EM 20/09: um conceito geral por período**, por
bimestre, com espaço para o porquê — e não boletim com notas por disciplina, que
ninguém digitaria por 20 crianças em oito casas. Ver a pergunta 2 do §4.5. *A
aprovação de ano, essa sim, já era contável — é um marco de vida.*

**2. A escala 12x36.** *(travava o aviso de fim de plantão desde 08/09)*

Ele descreveu como quer: lançada com semanas ou meses de antecedência pela
equipe técnica, coordenação ou educador líder; **cada pessoa com a sua cor**;
quando alguém falta, tiram da escala e ela sai na hora; substituir ou deixar a
menos. E a frase que decide o desenho: **"a gente não vai deduzir a escala."**

**Quase tudo já existe.** Medido antes de construir: lançamento por data e
turno, repetição de padrão, até um ano à frente, retirada que some na hora,
nada apagado, folha para a parede. Três dos quatro ajustes saíram na fase 123.
✅ **O quarto foi respondido em 20/09: a dedução sai.** Ele reafirmou com a
rotina real pela frente — *"não cabe a nós deduzir"* —, e o desenho que sai
disso está na pergunta 1 do §4.5: escala vazia que diz em vermelho que ninguém
lançou, e a passagem assinada por quem está ali.

**3. LGPD.** *(travava o piloto inteiro)*

*"Como o sistema é interno para o Pão dos Pobres, a gente pode deixar os dados
bem tranquilos para o pessoal poder ler. Porque tanto os educadores, equipe
técnica, educador líder, coordenador ou gestor, eles estão ali para proteger as
crianças e têm a guarda delas."* **Fotos das crianças liberadas para a equipe**
— no acolhimento e no perfil.

O círculo estreito fica com o que ele nomeou: **judicial, acompanhamento
socioeducativo, internação, questões comportamentais de agressividade e
ocorrência grave** — educador líder, coordenação, equipe técnica e gestão.

⚠️ **Isto destrava o dado real, e não fecha a LGPD.** Continua sem resposta:
**quem responde formalmente**, **por quanto tempo se guarda cada coisa** e **o
que se apaga** quando alguém pede. Sem isso o sistema funciona; o que não
funciona é a resposta a um pedido de titular — e ela chega com nome e prazo.

---

## 3. As perguntas do roteiro (§8) — nascem de aplicar com a equipe

Estas têm de ser respondidas **depois** de a equipe usar o protótipo, não antes.

| # | Pergunta |
|---|---|
| ~~1~~ | ✅ **Relatórios obrigatórios.** *"Acompanhamento semanal […] tipo uma ata geral de toda semana, manhã e noite."* Conteúdo: ocorrências, desorganização, aumento de medicamentos, quem não está comendo, desenvolvimento, e as observações dos educadores *"ponderadas para trazer coisas boas e negativas"*. **Período livre** — de um dia a seis meses |
| ~~2~~ | ✅ **Convite de primeiro acesso.** *"Pode botar ilimitado."* **Já é assim:** não há limite de número em lugar nenhum, a senha inicial é trocada no primeiro acesso, e o convite vai por e-mail ou como link. *Continua de pé só o prazo de 24h do convite — ver §6, item 13* |
| ~~3~~ | ✅ **A volta da família.** *"Esses dados são extremamente sensíveis e têm que ser armazenados."* E o que muda o desenho: **o acompanhamento fica ABERTO** para ser preenchido depois — *"porque a criança pode não querer falar na hora"* — e fica registrado no perfil |
| ~~4~~ | ✅ **O que a equipe pediu a mais.** Várias fotos da criança no perfil; documentos digitalizados para ver **e baixar**; a Enfermagem anexando bula e receita direto no perfil. **Medido, e feito:** uma vivência passou a ter quantas fotos tiver (fase 124), o dossiê ganhou o botão de baixar por rota que registra (fase 124), e a receita e a bula chegam ao perfil da criança (fase 125). A nota fiscal **não** entra: é compra da casa, e não tem pessoa |
| 5 | O lembrete de prazo e o pente-fino semanal (ver §4 abaixo) |
| 6 | A folha da portaria **não lista quem não entra**. A casa quer uma segunda lista, só com nome e foto, sem motivo? Decisão dele **com o DPO** |
| 7 | A agenda de consulta não entrou no que a coordenação liga e desliga: o educador em plantão deve ver os compromissos da casa dele? Se sim, vale para as **oito**, decidido uma vez. *Conferido em 10/11: ele já vê a Agenda da casa pelo alcance do cargo; a pergunta virou o F14 do §0* |
| 8 | O estatuto é escrito só pela coordenação, e **as crianças não têm onde discordar**. Existe assembleia? Se não existe, o sistema não deve fingir que houve participação |
| ~~9~~ | ✅ **A visão de cima do Gestor Geral** — respondida em 15/09, ver §2 acima |

---

## 4. Travados esperando a casa — não é código *(§10.5)*

| # | O que falta saber | O que trava |
|---|---|---|
| ~~1~~ | ✅ **Respondida em 15/09.** Ele descreveu o funcionamento; quase tudo já existe. O que falta são quatro ajustes pequenos e **uma decisão** — ver a pergunta 1 do §5 |
| 2 | O lembrete de prazo: vencendo **o quê**, e com quantos dias? | ✅ **O PIA foi respondido em 28/09** (30 dias antes, fase 178), e **a receita e a vacinação em 08/10** (10 e 15 dias antes, à Enfermagem e à técnica e coordenação, fase 191). **Ficaram sem aviso, por decisão:** a declaração de matrícula e o curso |
| 3 | O pente-fino semanal: **em que dia**? | Ele o quer semanal; falta o dia |

---

## 4.5 As QUATRO perguntas novas que as respostas de 15/09 abriram

*São curtas, e cada uma muda uma linha de código. Todas nasceram de eu medir o
que já existe antes de construir o que ele pediu.*

**1. ~~Tirar a dedução da escala deixa o dia sem ninguém.~~** ✅ **RESPONDIDA
EM 20/09 — a dedução sai.**

Ele reafirmou, com a rotina real pela frente: *"na vida real as escalas já são
montadas com antecedência, apenas irão cadastrar aqui, caso alguém não possa vir
eles podem cancelar a pessoa da escala daquele plantão, podendo se quiser também
incluir outro funcionário a qualquer momento, tudo fica em registro, mas **não
cabe a nós deduzir**."*

Eu levantei a consequência — sem dedução e sem escala lançada, ninguém é
apontado para assinar a passagem — e ele decidiu de novo pelo mesmo caminho. O
desenho que sai disso está no §10 do `REDE-ACOLHER.md`: a escala do dia sem
lançamento fica **vazia e diz em vermelho que ninguém lançou**, e a passagem
passa a ser assinada por **quem está ali**, com o registro guardando que não
havia escala. *O sistema deixa de afirmar um nome que não foi escalado, e não
deixa a educadora das 23h sem poder assinar.*

**2. "Quantas crianças tiveram boas notas" não tem onde sair.** ⚠️

Não existe campo de nota, boletim ou conceito. O que existe é a **série** (`4º
ano`) e a evolução educacional em **texto livre** — que não se conta. A
**aprovação de ano**, essa sim, já é contável hoje.

✅ **RESPONDIDA EM 20/09: um conceito geral por período.** Por bimestre, um
conceito por criança, com espaço para o porquê. **Não** boletim com as notas por
disciplina — são 20 crianças, quatro vezes por ano, em oito casas, e a métrica
que ninguém consegue digitar não existe. **Não** aprovado/reprovado por
disciplina, que só fala uma vez por ano, tarde para a casa agir.

*O que isso desenha:* o conceito é contável, então a caixa *"crianças com bom
acompanhamento educacional"* do painel do Gestor passa a ter de onde sair. E ele
é curto de digitar, o que é a condição de existir. **O conceito não vira número
colado no nome da criança** — é estado do acompanhamento num período, com o
motivo escrito ao lado, pela mesma razão que a pontuação de comportamento foi
recusada (§7 do `REDE-ACOLHER.md`).

*Ainda meu, e vou perguntar quando construir:* quem digita — o educador, que
acompanha a tarefa de casa, ou a equipe técnica?

**3. A foto de identificação não baixa — decisão minha, a confirmar.**

Ele pediu documentos para *"visualizar a hora que quiserem e baixar"*, e eu vou
pôr o baixar no dossiê. Mas a **foto do rosto da criança** eu deixei sem baixar
de propósito, e está escrito na tela: *"a foto não é botão de download"*. Ela é
vista no perfil por quem cuida; baixar cria uma cópia que sai do sistema e
ninguém mais acompanha.

*Desfaz-se numa linha, se ele quiser.*

**4. A Enfermagem "gerenciar os dados" da criança — até onde?**

Hoje ela escreve **saúde**: condições, restrição alimentar, evolução, e pode
anexar no dossiê. Ela **não** edita cadastro, escola nem cuidados essenciais.

*O que eu preciso saber:* ele quis dizer só a parte de saúde — que já é assim
— ou a enfermeira deve poder corrigir cadastro também?

---

## 4.9 Duas coisas de 26/09 que o Marcelo precisa saber

- **Cada casa define o horário dos seus turnos** (fase 159), pela coordenação,
  pelo Líder Diurno ou pela equipe técnica; vale a partir do dia seguinte. **O
  Gestor Geral não foi incluído**, porque o pedido nomeou os três — se ele deve
  poder, é uma linha.
- **A portaria ganhou login mínimo** (fase 160, FEITA, decidido em 26/09): ela vê
  só quem pode visitar a casa dela e registra entrada e saída — não abre perfil,
  saúde, relato nem ATA. **Isto revê o pedido de 09/09**, em que a portaria
  ficava só com a folha em papel; a folha continua, para o dia sem sinal.
- **Fora do dia, do horário ou da validade combinados, a entrada é recusada.**
  A exceção é da coordenação, da técnica ou do líder, com motivo escrito, e fica
  na visita. A portaria não abre exceção.
- **As visitas de cada criança aparecem no perfil DELA, e só nele**, com os
  visitantes por nome e o número ao lado. A regra que era *"nenhuma contagem por
  criança"* passou a ser *"nenhuma comparação entre crianças"*. **O que o Marcelo
  precisa confirmar:** quem cria a conta da portaria hoje é a coordenação, a
  equipe técnica ou o Gestor Geral — e o **DPO** deve saber que o CPF e o RG do
  visitante aparecem mascarados para a portaria (do CPF, só os dígitos do meio; do RG, os três finais).
  *Desde a fase 277 (05/11), escondidos para todos na lista e inteiros ao toque, com auditoria: §0, C2.*

## 4.10 O armário e a nota fiscal (fase 161, decidido em 26/09)

- **O saldo do armário pode ficar negativo**, com o aviso *"conferir o
  armário"*: a dose nunca é bloqueada, e o número passa a contar a verdade.
- **A nota fiscal não dá entrada no armário** — ela presta contas; a entrada
  continua sendo lançada por quem guarda a caixa.
- **Nota repetida é recusada** (mesmo CNPJ e número, na mesma casa).
- *O que o Marcelo pode querer rever:* hoje a lista de origens do remédio é
  compra, doação, farmácia pública, família, hospital e outro.

## 4.11 A cozinha (fase 162, decidido em 26/09)

- **"Selecionar todos" grava um pedido por criança**, juntos: se uma das
  marcadas não está na casa, nada é gravado e a tela diz por quê.
- **O pedido se edita** por quem pediu, pela coordenação, pela técnica e pelo
  líder, **até o dia do pedido**; depois, só cancelar. O antes fica guardado.
- **As refeições da casa** aparecem por refeição, nunca por criança.
- *Defeito corrigido que ele pode ter visto:* o relatório do período deixava de
  fora as chamadas do ÚLTIMO dia escolhido.

## 4.12 A tela (fase 163, pedido de 27/09)

- **Três temas**: claro, escuro e **alto contraste** (o alto contraste saiu em 30/10, a pedido da Fundação), no botão redondo do alto
  (o de meia-lua). Vale no sistema de verdade, e cada aparelho lembra o seu.
- **A Portaria em cartões**, com a foto 3×4 de cada visitante à vista. A foto é
  anexada pela **técnica e pela coordenação**, ali mesmo no portão; a portaria
  só vê.
- **A coluna do monitor** com botões novos, e o "Período da casa" com desenho
  de calendário.

## 4.13 Noventa dias de uma casa (fase 173, decidido em 28/09)

A ARM1 foi simulada do primeiro acesso da coordenação até fevereiro de 2027,
com todos os setores, e cada relatório foi conferido contra o que aconteceu. O
que ela mostrou e a Fundação decidiu:

- **A ATA diurna do fim de semana** ficava aberta para sempre, porque quem a
  fecha não trabalha no sábado e no domingo. **Na segunda, o Líder Diurno vê
  no alto da ATA as que ficaram abertas e as fecha.**
- **A dose atrasada é avisada uma vez.** Continua aguardando confirmação na
  grade e na passagem, mas o aviso não se repete todo dia.
- **As visitas no perfil da criança começam no acolhimento**, e não mais em
  1º de janeiro.
- **A criança que chega de noite** é registrada pelo educador ou pelo líder do
  plantão com o nome, a idade aproximada e quem trouxe. Ela entra na chamada e
  na ATA na hora, e a técnica é avisada para completar de manhã (a data de
  nascimento nasce estimada e se corrige com motivo).

**Duas coisas para o Marcelo saber:**
- Na chegada de noite, se a criança **já esteve na Fundação**, o plantão não
  tem como saber, e ela entra como cadastro novo. De manhã, a técnica confere:
  se era um retorno, o caminho é o Acervo histórico, e o cadastro provisório
  fica para ser encerrado com o motivo. Juntar dois cadastros não existe.
- **O educador e os líderes passaram a ler na tela a lista das restrições
  alimentares** (o que evitar e o que servir no lugar, nunca o motivo), que
  eles já imprimiam na folha da cozinha. A Enfermagem continua fora dessa lista.

## 4.14 Um ano de casa, e as ATAs em sequência (fase 174, pedido de 28/09)

- **As ATAs do dia em sequência.** No Arquivo das ATAs, o filtro **Os dois
  turnos / Só diurno / Só noturno** vale para todos que folheiam o arquivo. A
  **coordenação, a equipe técnica e os líderes** têm também o botão **Ler o dia
  em sequência** (e ler a semana): as ATAs aparecem uma embaixo da outra, como
  saem no Word, a diurna e depois a noturna. A linha restrita continua fora;
  sai a contagem.
- **Um ano inteiro da ARM1**, simulado e conferido. Os relatórios batem com o
  que aconteceu, e nenhum levou mais que um quinto de segundo. O banco cresce
  cerca de 22 MB por casa por ano: oito casas, perto de 175 MB por ano.
- ~~**Reduzir o tamanho das fotos.**~~ ✅ **Respondido em 28/09: reduz** (fase
  175). A foto grande sai reduzida no próprio aparelho antes de enviar: até 2000
  pixels no lado maior, em JPEG de boa qualidade, perto de 500 KB. A prévia diz
  de quanto era. PDF e imagem que já é pequena vão como vieram.

## 4.15 A Coordenação Geral (fase 176, decidido em 28/09)

- **O cargo novo do Marcelo existe.** A Coordenação Geral faz tudo o que a
  coordenação de uma casa faz, nas oito: equipe, escala, ATA, visitas,
  acompanhamentos. O Gestor Geral continua olhando, pelo painel e pelos
  relatórios. **Quem marca é o Gestor Geral**, na tela da Equipe (*Tornar
  Coordenação Geral*, ou a caixa *Coordena as oito casas* no cadastro).
- **Para a conta do Marcelo virar Coordenação Geral**, o Gestor Geral aperta
  o botão na conta dele. O vínculo com a casa em que estava fecha com a data, e
  o histórico continua.
- **O que ela NÃO recebe, de propósito:** os avisos de escalonamento de cada
  casa (nas oito seria uma enxurrada), e ela não entra na escala nem na
  passagem de plantão de casa nenhuma. Se a Fundação quiser que algum aviso
  chegue a ela (por exemplo, ocorrência grave em qualquer casa), é uma decisão
  a tomar.
- **Nos documentos**, a assinatura dela sai como *Coordenação*, igual à da
  coordenação de uma casa.
- **Um ano das oito casas, simulado** (fase 177): tudo bateu, e nenhuma tela deu
  erro para o gestor, os líderes ou a Coordenação Geral. **Em um ano ela não
  recebeu nenhum aviso.** Pergunta: algum aviso deve chegar a ela? Por exemplo,
  ocorrência grave em qualquer casa, internação, ou ATA Geral assinada com
  pendência. Sem resposta, fica como está: ela sabe pelo dia das unidades e pela
  coordenação de cada casa.
  ✅ **Respondido em 28/09: só os graves.** Ocorrência grave, internação e ATA
  Geral assinada com pendência, de qualquer das oito casas (fase 178).

## 4.16 O celular (fase 184, pedido de 05/10)

O sistema foi aberto num celular de 360 e de 390 px, nos oito cargos, tela por
tela, e o percurso de uso foi feito apertando os botões como num celular. O que
era defeito foi consertado. Ficaram duas perguntas de desenho, que mudam a cara
de todas as telas e por isso são da Fundação:

1. **A barra das abas (Dia, Chamada, Acolhidos, Passagem, Mais) fica no alto e
   some quando a pessoa desce a tela.** O Dia tem cerca de oito telas de altura
   no celular; para trocar de aba é preciso voltar ao topo. Pergunta: a barra
   passa para o **pé da tela, sempre à vista**, onde o polegar alcança (como nos
   aplicativos de banco), ou fica no alto como hoje?
2. **O topo ocupa cerca de um terço da tela do celular** antes da primeira
   linha do dia: os botões (busca, cor, painel, avisos, senha), o Sair, o cargo,
   o nome, a casa e o e-mail. No Gestor Geral os botões já não cabem numa linha.
   Pergunta: no celular, o topo fica **compacto** (uma linha com a marca, a
   busca, os avisos e o círculo da pessoa; o resto vai para a folha que abre ao
   tocar no círculo), ou fica como está?

✅ **Respondido em 05/10: as duas como recomendado.** A barra vai para o pé, sempre
à vista, e o topo fica compacto; no monitor nada muda (fase 184).

## 4.17 A Acolhe+AI como colega de plantão (fase 201, pedido de 11/10)

Fiz o papel de um funcionário de cada setor e conversei com a Acolhe+AI do
protótipo como se fala no plantão. Dos 59 pedidos, uns 20 eram bem atendidos, e
os piores eram os mais sérios: *"o Kauã fugiu"* e *"a Lara tá com febre, o que eu
faço"* recebiam *"não achei essa tela"*. Consertado: a urgência vem antes da tela,
e o que fere as regras da Fundação (comparar crianças, rotular, WhatsApp,
apagar, confirmar a dose de outra pessoa) recebe um não com o porquê.

**Uma frase para a Fundação conferir**, porque é dita no pior momento do turno:

- Fuga: *"Primeiro a criança: avise agora o líder do plantão e siga o protocolo
  da casa para saída não autorizada. O registro nunca atrasa a proteção."*
- Emergência de saúde: *"Se é emergência, ligue agora para o SAMU, no 192, chame
  o líder do plantão e fique com a criança."*
- Violência: *"Primeiro a proteção: afaste a criança do risco e avise agora o
  líder do plantão e a coordenação. Se ela contar alguma coisa, acolha sem
  perguntar detalhes e escreva com as palavras dela."*
- Febre ou tombo: *"Não oriento sobre remédio nem diagnóstico: isso é da
  Enfermagem. Avise a Enfermagem ou o líder do plantão."*

Pergunta: **o protocolo da casa diz a mesma coisa?** Se a Casa 03 tem outro
primeiro passo (o telefone da Enfermagem de sobreaviso, a coordenação antes do
líder, o Conselho Tutelar na fuga), as frases mudam para dizer o da casa.

## 4.18 O perfil do acolhido (fase 202, pedido de 11/10)

A revisão do perfil achou a alergia da criança seis telas abaixo do nome (já
consertado: alergia, cuidados e remédio de hoje voltaram para o alto) e os
compromissos dela fora do perfil (já entram, com os próximos trinta dias).

Uma pergunta ficou, porque é sobre o que a casa inteira lê:

- **As ocorrências em que a criança está não aparecem no perfil dela.** A lista de
  Ocorrências mostra só *1 acolhido(s)*, sem nome, e quem está envolvido aparece
  só ao abrir o detalhe. A técnica que prepara uma audiência precisa procurar uma
  por uma. Pergunta: o perfil passa a mostrar, **só para a equipe técnica e a
  coordenação**, a lista das ocorrências da criança (tipo, data e situação, sem o
  texto), ou continua sem, como hoje?

## 4.19 Seis meses das oito casas com vinte pessoas, e a Acolhe+AI gravando (fase 205, pedido de 12/10)

As oito casas viveram seis meses juntas com vinte pessoas cada (duas técnicas, dois
líderes, onze educadores, duas na portaria, duas na cozinha e a coordenação), usando
o sistema e a Acolhe+AI. Tudo o que elas contaram bate com o banco e com os
relatórios: 4.686 doses, 37 mil refeições, 1.072 visitas, 5.816 linhas da ATA. Das
linhas, **2.904 foram escritas pela Acolhe+AI e registradas pela pessoa**, e o banco tem
todas com o nome de quem registrou. **38 contas e 1.142 telas abertas no navegador
contra o servidor de verdade, sem achado.** Duas telas da instituição passavam de um
segundo e foram consertadas (a equipe das oito e o dia das unidades, hoje entre 190 e
300 ms). O relatório inteiro está em `docs/historico/oito-casas-seis-meses-vinte-pessoas-12-10.md`.

**Mais frases da Acolhe+AI para a Fundação conferir**, como as da §4.17. Elas nasceram
fazendo o papel de cada setor outra vez, em pedidos que recebiam *"não achei essa tela"*:

- Alguém no portão dizendo ser da família: *"Não abra o portão nem entregue a
  criança. Só entra quem está na lista de quem pode visitar aquela criança, com
  documento conferido, e ninguém sai com ela sem a saída registrada pela equipe
  técnica. Chame agora o líder do plantão ou a coordenação."*
- Visitante sem documento: *"A entrada só se registra com o documento conferido. Não
  deixe entrar: chame a coordenação, a técnica ou o líder do plantão."*
- Criança chorando sem parar, pesadelo: *"Primeiro ela: fique perto, com calma e sem
  pressa, num canto mais tranquilo, e ofereça água ou colo se ela aceitar. Não precisa
  resolver agora nem perguntar o porquê."*
- A família ao telefone: *"Antes de passar o telefone, confira no perfil da criança se
  esse contato é permitido. Na dúvida, não passe e avise o líder do plantão."*
- A família que quer levar a criança no fim de semana: *"Passar dias com a família é
  convivência familiar, e quem decide é a equipe técnica."*
- O colega que não veio: *"Avise o líder do plantão e a coordenação, que resolvem a
  substituição. O sistema não conta faltas de ninguém."*

Pergunta: **é isso que a casa faz?** Se o protocolo da Casa 03 diz outra coisa (por
exemplo, a portaria chamar primeiro a coordenação de sobreaviso), a frase muda.

## 4.20 Quem decide a saída da criança, e o que a portaria vê (fase 207, pedido de 12/10)

O pedido de 12/10 mudou uma regra de 09/09. **Antes**, só a equipe técnica e a
coordenação (e o Gestor Geral) decidiam se a criança pode sair sozinha. **Agora**
decidem o educador, o líder, a equipe técnica e a coordenação, sempre com o motivo, e
quem perde a autorização tem o prazo escrito. O Gestor Geral saiu da lista, porque o
pedido não o nomeia. A portaria vê, na aba **Saídas das crianças**, o que vale para cada
criança, quem decidiu e desde quando, e para onde ela pode ir; **o motivo não aparece
para a portaria**. Quem ainda não tem decisão da equipe só sai com acompanhante.

Perguntas, só para confirmar: **o Gestor Geral fica mesmo de fora?** E **o "pode ir a"
(escola, curso) deve aparecer para a portaria**, ou só o que vale?

## 4.21 O perfil em abas (fase 208, pedido de 12/10)

O perfil da criança virou oito abas coloridas, com o que protege a criança sempre no
alto. Duas coisas para a Fundação olhar: **as amizades**, que o pedido cita na Vida na
casa, não têm lugar no sistema (escrever quem é amigo de quem é registro sobre duas
crianças, e pede cuidado); e **as ocorrências da criança** continuam fora do perfil,
esperando a resposta da §4.18.

## 4.22 As fotos: quem aparece, sem reconhecer rosto (fase 209, pedido de 12/10)

O pedido foi a IA reconhecer cada criança nas fotos e levar a foto à pasta dela. **Não
fiz, e não é por dificuldade:** reconhecimento facial é dado biométrico de criança, a LGPD
pede base legal, relatório de impacto e o DPO, e o erro de reconhecimento poria a foto de
uma criança na pasta de outra. Fiz a mesma coisa pela mão de quem guardou a foto: marcar
quem aparece. Se a Fundação quiser mesmo o reconhecimento, a conversa começa pelo DPO.

E o espaço: oito casas em dez anos dão uns 22 GB de fotos (§12.2 do documento). Cabe em
disco comum; o que precisa de atenção é o backup, que leva as fotos junto.

## 4.23 As chamadas da casa (fase 211, pedido de 12/10)

Cada casa monta as suas chamadas uma vez (nome, horário, quantas pessoas e a cor, numa
paleta de 48), e a equipe abre cada uma com um toque. **Quem define, escolhi eu:** a
coordenação, a equipe técnica e o Líder Diurno, as mesmas pessoas que definem o horário
dos turnos. Se a Fundação quiser que o educador também mude, ou só a coordenação, é uma
linha. E a cor diz só qual é a chamada: se ela foi feita quem diz é a etiqueta de sempre.

## 4.24 Os arquivos no perfil: Judiciário, saúde e atendimentos (fases 215 a 218, pedido de 14/10)

Os familiares agora se corrigem (215), a área restrita do Judiciário guarda os documentos
(216), o laudo e a receita ficam junto da alergia, da restrição e do remédio (217), e a
equipe técnica registra o atendimento com o desenho ou a folha da atividade (218). Três
escolhas foram minhas e cada uma é uma linha:

- **Quem lê o atendimento da equipe técnica:** a equipe técnica, a coordenação e a
  gestão. O plantão e a Enfermagem não leem. Se a Fundação quiser que o educador saiba
  ao menos que houve atendimento naquele dia, sem o conteúdo, dá para acrescentar.
- **Quem registra:** a equipe técnica e a coordenação. O atendimento não se edita
  depois; o que ficou errado se completa com outro registro, e os dois ficam.
- **O laudo da alergia é lido por quem abre a pasta da saúde**, o educador também,
  como os outros documentos de saúde. Quem anexa é a Enfermagem, a técnica e a
  coordenação.

## 4.25 Nada se perde, no servidor do Pão (fases 219 e 220)

**Respondido em 14/10:** nada pode se perder, e o sistema vai para o servidor próprio do Pão
quando estiver pronto. O kit está feito e provado (§12.4.1): o arquivo contínuo do banco (no
máximo um minuto entre o disco principal e o segundo), a base semanal, a cópia das fotos de
cinco em cinco minutos, e o ensaio que apaga o banco e o traz de volta até o minuto. Falta,
para quem cuidar do servidor:

- **Dois discos espelhados no servidor** (RAID 1). É o que faz um disco queimado não levar
  nada, nem o último minuto. Se o servidor ainda não tem, é a compra mais importante.
- **Onde fica a cópia fora do prédio.** Um incêndio ou um roubo leva o servidor e os dois
  discos juntos. Outro prédio do Pão ou a nuvem da Fundação, sempre cifrada e sem a chave do
  cofre junto.
- **Quem roda o ensaio uma vez por mês** (`npm run ensaio:ponto-no-tempo`), e olha a saúde da
  implantação, que agora mostra o arquivo contínuo, a base e a cópia.

## 4.26 O perfil como ferramenta de trabalho (fase 221, pedido de 14/10)

O perfil abre na **Geral**, com os dados da criança e a família; o dia de hoje saiu do
perfil e fica no Dia e na ATA; o **Dia a dia** consulta o que a casa registrou em cada dia;
os **Atendimentos** são o relatório da equipe técnica, o mais recente em cima; e cada aba
traz os números da criança. Cinco escolhas foram minhas, e cada uma é uma linha:

- **A alergia e a restrição alimentar continuam no alto, em todas as abas.** É o que
  machuca no mesmo dia se for esquecido (a lição da fase 202). Os cuidados essenciais
  foram para a Geral.
- **O remédio de hoje saiu do perfil.** Quem dá a dose usa a Saúde e o Dia, como antes; no
  perfil, a aba Saúde mostra os números dos últimos trinta dias.
- **A aba Atendimentos não aparece para o plantão e a Enfermagem**, porque eles não leem o
  atendimento técnico (pergunta 4.24). Se a Fundação decidir que o educador sabe que houve
  atendimento, a aba volta para ele só com a data e a área.
- **O PIA aparece na Geral para a equipe técnica, a coordenação e a gestão**, que é quem
  lê o PIA no dossiê.
- **O que se escreveu sobre a criança nas ocorrências** (os relatos, com a contagem do
  que é restrito) foi para o Dia a dia, junto do que a casa registrou.

## 4.27 O teste num celular de verdade (fase 222)

O `ensaio:aparelhos` simula oito aparelhos e achou quatro defeitos, já consertados. O que
ele não prova se confere com **um Android com Chrome e um iPhone com Safari**, no servidor
do Pão com HTTPS (sem HTTPS a câmera e o microfone não ligam). Cinco tarefas, dez minutos
por aparelho:

1. **Ditar um registro na ATA**, três frases com pausa entre elas. Observar: o texto sai
   inteiro, sem repetir? No iPhone, o microfone apita a cada frase?
2. **Pedir à Acolhe+AI pela voz** *abre a chamada*. Observar: ela entende com o barulho da
   casa?
3. **Digitalizar um papel de três páginas** pelo anexo, com o celular em pé. Observar: a
   folha sai inteira, sem cortar o alto e o pé? O PDF abre no computador?
4. **Anexar uma foto da galeria**. No iPhone, observar se a foto entra com a prévia (o
   iPhone costuma converter a HEIC; se não converter, ela entra sem prévia).
5. **Ligar o aviso no celular** na Minha conta, e pedir a alguém que abra uma ocorrência.

E uma escolha a confirmar: **a foto HEIC entra como veio**, sem prévia no Chrome. Converter
no aparelho pede uma biblioteca a mais no protótipo, e o iPhone quase sempre já converte.

## 4.28 A Acolhe+AI mais firme (fase 223, pedido de 16/10)

A fase consertou a conversa que quebraria com a chave ligada (as instruções mudavam no meio
dela) e deu à Acolhe+AI a hora, o turno e o primeiro nome de quem fala. Ficam quatro
escolhas, nenhuma urgente:

1. **Ler as respostas em voz alta** já existe, na caixa *Ler as respostas em voz alta* do
   painel, e começa desligado. Ligar por padrão ajuda quem está com as mãos ocupadas, e fala
   em voz alta, no meio da casa, o que a assistente respondeu sobre uma criança. Eu deixaria
   desligado.
2. **A conversa some ao recarregar a página.** Guardar no aparelho deixaria texto sobre as
   crianças no navegador do tablet da casa, que é de todos: é decisão do DPO. Eu deixaria
   como está.
3. **A resposta aparecer enquanto é escrita** (em vez de *Pensando…* até o fim). É a próxima
   melhoria que eu faria, e não muda nada do que vai à Anthropic.
4. **A primeira conferência com a chave** (§12.12 do documento) ganhou uma pergunta: *"a dose
   das 20h já passou?"*, feita depois das 20h, para ver se ela usa a hora certa.

## 4.29 As oito casas, seis meses de história e o caminho até o ar (fases 225 a 227, pedido de 19/10)

O protótipo agora tem as oito casas, cada uma com a sua equipe de dezoito pessoas, as suas
crianças e famílias, e seis meses de história em todas as telas. O caminho do protótipo ao
ar está escrito em ordem no §12.0 do documento. Ficam cinco escolhas:

1. **Os nomes e o tipo de cada casa.** Usei os da semente do sistema (Abrigo Institucional
   1 a 4 e Casa-Lar ARM1 a ARM4, vinte vagas em cada). O próprio protótipo dizia, no painel,
   "Acolhimento Republicano Masculino" com quinze vagas. Qual é o certo? E as casas ARM
   recebem crianças, adolescentes ou jovens adultos? Hoje as oito têm crianças de todas as
   idades.
2. **As outras sete casas nascem da Casa 03**, com outras pessoas e outra história, mas com as
   mesmas situações de partida (a criança com alergia, a com insulina). Se quiser que cada
   casa tenha o seu perfil próprio, é dizer como é cada uma.
3. **Quartos e camas.** O espaço da casa no sistema é endereço, vagas, turnos, chamadas e
   rotina. Saber quem dorme em que quarto é uma tela nova; ela entra se for útil no plantão.
4. **O servidor de treino.** O banco de demonstração (oito casas, seis meses) está pronto para
   a equipe treinar no sistema de verdade antes do dado real. Precisa de um lugar à parte do
   de produção, e de quem o instale (§12.0, etapa 3).
5. **A primeira decisão da lista do §12.0**: onde o sistema roda, o endereço e o certificado.
   Sem ela, nenhum passo da máquina começa.

## 4.30 O sistema menos poluído (fase 230, pedido de 19/10)

Abri todas as telas de todos os cargos, no celular e no computador, e medi: um terço do texto
era explicação de como a tela funciona. Das quatro saídas, a escolhida em 19/10 foi a primeira,
e ela está feita: a explicação fica recolhida, com a primeira frase à vista e o botão **Como
funciona** para ler o resto. Nenhuma ferramenta saiu. O alerta, o recado de que algo foi
registrado, o aviso com número e a frase que diz que o número não avalia a criança continuam à
vista. Ficam três saídas, se a equipe ainda achar a tela cheia depois de usar:

1. **O histórico recolhido.** As listas longas (visitas, combinados, acompanhamentos aprovados,
   linhas da ATA de dias passados) abririam com as cinco mais recentes e um *Ver todas*.
2. **As ações num botão só.** Nos cartões com quatro ou cinco botões (a Escala é a tela com
   mais, 165 no celular), as ações menos usadas iriam para um botão *Mais ações* em cada cartão.
   Ganha espaço, mas a ação passa a pedir dois toques.
3. **Os avisos e os ajustes juntos.** Os avisos azuis de uma tela virariam uma linha só, e os
   ajustes da casa (horário dos turnos, chamadas, rotina) iriam para uma aba própria de
   coordenação, longe da tela do turno.

**O que vale perguntar à equipe da Casa 03 no roteiro:** a explicação recolhida ajudou, ou
alguém deixou de achar o que precisava?

## 4.31 O Guia do sistema (fase 231, pedido de 19/10)

O Guia é o primeiro item do menu: cada tela explicada, com o botão que abre a tela, o que cada
cargo faz nela e o que a Acolhe+AI faz junto, as abas do perfil da criança e as novidades de
cada atualização. Daqui em diante, toda atualização põe a linha dela nas Novidades. Ficam duas
perguntas:

1. **A portaria fica sem o Guia.** Ela tem uma tela só, sem barra de menu, e o Guia seria a
   segunda porta dela. Se for útil para quem fica no portão, ele entra com um botão dentro da
   própria Portaria.
2. **O texto do Guia é para a equipe ler.** Vale a coordenação da Casa 03 ler uma vez com o
   roteiro na mão e dizer o que ficou difícil de entender.

## 4.32 Até 10 anexos por mensagem (fase 233, pedido de 22/10)

Decidido em 22/10 onde valem os dez: a linha da ATA, o diário da internação, a ocorrência, o
atendimento técnico e a conversa com a Acolhe+AI. Os outros lugares continuam com um arquivo cada,
porque cada um é um documento só. A câmera tira fotos em sequência, como no WhatsApp, e cada anexo
aparece em miniatura, com Ver e Tirar, antes de enviar. Quatro escolhas foram minhas, e cada uma
é uma linha:

1. **Quinze megabytes por mensagem, somando tudo.** É o que cabe num envio pelo celular. Dez fotos
   (perto de meio megabyte cada, depois de reduzidas) ou três documentos digitalizados cabem; um
   PDF grande do hospital vai numa mensagem própria.
2. **Na ocorrência, os anexos de uma vez têm o mesmo tipo e a mesma justificativa**, e o nome de
   exibição sai numerado (*Atendimento no posto (1 de 3)*). Tipos diferentes vão em envios
   diferentes, como antes.
3. **Na linha da ATA, o nome do arquivo não vem do aparelho**: cada um vira *foto-1.jpg* ou
   *documento-2.pdf*, porque a ATA é lida pela casa inteira e o nome do celular pode trazer CPF ou
   diagnóstico. A linha restrita esconde os anexos dela, e eles não vão ao Word da ATA.
4. **No Word da ATA, as fotos são reproduzidas no fim e o PDF fica citado** (*documento, disponível
   no registro eletrônico*). No relatório da internação, os PDFs continuam desenhados página por
   página, como antes.

E o que a mesma rodada consertou e o Marcelo pode ter visto: **o Exportar dos benefícios, no Cofre,
registrava a finalidade e não entregava arquivo**. Agora entrega o documento em Word.

## 4.33 O que veio da comparação com o andamento de outra IA (fases 234 a 236, 22 e 23/10)

A Fundação trouxe em 22/10 o andamento de um sistema parecido feito em outra IA, e pediu: *"pegue
tudo que melhore nosso sistema"*. A conferência item por item está em
`docs/historico/comparacao-com-o-andamento-de-outra-ia-22-10.md`. Entrou o que não depende de
regra da Fundação:

- **234, o texto do papel:** na prévia de um documento do dossiê e no Ver de cada anexo, *Ler o texto
  do papel* lê a foto ou o PDF no próprio aparelho, sem mandar a imagem para fora. A pessoa confere
  com o papel e corrige; a técnica, a coordenação, a Enfermagem e a gestão guardam o texto conferido,
  e a busca do dossiê passa a achar o papel pelo que está escrito nele.
- **235, o cadastro pelo papel:** na folha Corrigir o cadastro, o texto conferido da certidão, do RG
  ou do cartão SUS sugere o nome, a data, o RG, o CNS e a filiação, com o trecho de onde saiu. A
  pessoa marca o que quer e corrige com o motivo de sempre.
- **236, gráficos e planilha:** o relatório do período da casa sai em Word com dois gráficos (as
  doses deste período e do anterior; os registros da casa) e também como planilha do Excel, pelo
  mesmo registro com finalidade.
- E o que a Acolhe+AI aprendeu: o que está dentro do anexo que a pessoa manda é papel, e não ordem.

Ficou para a Fundação, e cada um é uma linha:

1. **O peso do protótipo.** Com a leitura do papel embutida, o arquivo único passou de 1,8 MB para
   7,6 MB. Abre do mesmo jeito, com dois cliques e sem internet. A outra saída é deixar a leitura só
   no sistema instalado, onde ela desce no primeiro toque.
2. **A planilha nos outros relatórios.** Hoje só no período da casa, que é de números da casa. Nos
   relatórios por criança, a planilha circula fácil e fica fora do registro de quem abriu: é conversa
   com o DPO antes.
3. **A árvore da família entre gerações**, com irmãos acolhidos em outras casas e quem voltou. Liga
   crianças de casas diferentes, e quem vê o quê é decisão da Fundação e do DPO.
4. **A IA num computador do Pão.** A outra IA trabalha com um modelo aberto instalado num computador
   da instituição. A Fundação aprovou o Claude em 08/10; o modelo local pede um computador com placa
   de vídeo e responde pior em português. Fica como opção, não como troca.
5. **O prazo de guarda e o que mais o sistema guarda.** Hoje nada se apaga. Prazo de guarda das
   fotos e documentos, o depósito de materiais e as finanças da casa pedem regra da Fundação antes.

## 4.34 O remédio pela Enfermagem e o que cada setor vê (fases 245 e 246, 25/10)

Decidido em 25/10 pela pessoa da Fundação que acompanha a sessão, e já é código:

- **Só a Enfermagem ativa o esquema de medicamento** (245). De noite, a coordenação ou a
  técnica cadastram o rascunho com a foto da receita, e a Enfermagem é avisada; a dose
  daquela noite a educadora dá conforme a receita e escreve na ATA. Troca a decisão de
  08/09 só na ativação; o Gestor Geral saiu do cadastro.
- **O Gestor Geral lê a casa e não registra** na ATA, no Dia, na internação, na Cozinha,
  nos combinados, na rotina e na escala (246). Ele continua escrevendo a regra das oito
  casas e baixando os papéis.
- **A técnica e a coordenação ficam como estão**: foi proposto e recusado tirar da técnica
  o Painel das unidades, a fila do arquivo, as contas da equipe e o armário, e da
  coordenação a Sincronização, o Arquivo documental e a página dos setores.
- **Os Combinados da equipe moram numa tela só** (a aba Alinhamentos saiu dos
  Acompanhamentos).

**Para o Marcelo conferir:** se o Gestor Geral precisa, em algum caso, cobrir uma casa sem
coordenação (montar a escala ou fechar a ATA). Hoje ele não consegue; quem cobre é a
Coordenação Geral, que é coordenadora e alcança as oito. A medição inteira está em
`docs/historico/o-que-cada-setor-ve-25-10.md`.

## 4.35 O dia a dia mais leve (fase 248, 27/10)

Fiz o papel de cada cargo num plantão, no celular, às 23h e às 14h, e consertei o que não
pedia decisão (está no §2 do documento, linha 248). O que mexe no jeito de a tela se
organizar fica aqui, para a Fundação escolher, com o que a medição mostrou:

1. **A Portaria em ordem de chegada.** A tela do portão é a única da portaria e tem 18
   telas de rolagem no celular, com uns quarenta cartões, um por visitante autorizado, quase
   todos fora do dia combinado. A proposta: no alto, **quem pode vir hoje**; abaixo, os
   demais por criança, recolhidos, com o nome da criança e quantos são, abrindo com um toque.
   A busca continua achando todos. Nada some; muda a ordem e o que abre de começo. (Hoje: a
   lista inteira, por criança, aberta.)
2. **A chamada da vez.** Às 23h, a tela das chamadas mostra as cinco do dia na ordem do
   horário, com a Ceia das 21h sem abrir e o almoço ainda aberto. A proposta: marcar a
   chamada da vez (a próxima pelo horário que ainda não foi confirmada) com a palavra
   *agora*, na pílula de estado. (Hoje: a lista sem destaque.)
3. **Os Acompanhamentos e o Trabalho social**, que passam de 19 telas de rolagem para a
   coordenação, a técnica e o gestor: é a saída 1 da §4.30 (o histórico recolhido, com as
   cinco mais recentes e um *Ver todas*), que ficou para depois de a equipe usar.

**O que vale perguntar à equipe da Casa 03 no roteiro:** na Portaria, quanto tempo leva
achar o visitante que chegou, e se a busca no alto basta.

## 4.36 Os caminhos sem fim (fase 249, 27/10)

Procurei o que começa e não termina: registro que nasce esperando alguém e ninguém é
avisado, estado que nasce e nada muda, aviso que não leva a lugar nenhum. Consertei três
que não pediam decisão (§2 do documento, linha 249): o **registro feito sem internet que
não pôde ser gravado** ficava esperando decisão sem avisar ninguém; o **sino** mostrava o
nome cru da tabela em metade dos avisos e não levava à tela; e o **retorno médico marcado**
nunca terminava, e passada a data a Saúde dizia *a reagendar* sobre a consulta que já tinha
acontecido. Ficam duas escolhas:

1. **As sugestões de melhoria não têm resposta.** A pessoa sugere pela Acolhe+AI, a
   coordenação, a Coordenação Geral e o gestor leem na tela *Sugestões de melhoria*, e a
   sugestão fica ali para sempre: não há como dizer *vamos fazer*, *não vamos, porque…* ou
   *feito*, e quem sugeriu nunca sabe o que aconteceu. Na palavra ensinada (fase 244) a
   resposta existe, com motivo. A proposta: o mesmo para a sugestão, com quatro situações
   (*recebida*, *vai virar mudança*, *não vai, com o motivo*, *feita*), e quem sugeriu lê a
   resposta na Minha conta. (Hoje: só a lista.)
2. **O retorno que não vai mais acontecer.** Hoje o retorno marcado fecha quando alguém
   registra a consulta dizendo que é aquele retorno. Quando o médico desmarca, a criança é
   desacolhida ou o retorno muda de data sem consulta, ele continua pendente. A proposta: a
   Enfermagem marca *retorno desmarcado*, com o motivo, e o atendimento continua guardado
   como estava. (Hoje: só a consulta fecha.)

## 4.37 O cadastro, o perfil e os menus conferidos (fase 253, 28/10)

Percorri o protótipo com os oito cargos (146 telas, 167 abas internas, 21 perfis com as oito abas
e o dossiê) e cadastrei uma criança pela tela, de ponta a ponta, com a coordenação e com a técnica:
os quatro passos, os sete formulários do perfil, um documento em cada um dos 25 itens do dossiê, a
conferência e a correção do cadastro. Os menus e as abas estão certos. Os defeitos eram do
protótipo e foram consertados (§2 do documento, linha 253). Fica uma escolha:

1. **A referência familiar escrita no cadastro aparece só na aba Judiciário**, no bloco *Como ela
   chegou*. Na aba Geral, a parte da família diz *Nenhum familiar cadastrado ainda* até alguém
   acrescentar um contato. Quem está de plantão à noite pode ler isso como criança sem referência
   nenhuma. A proposta: na aba Geral e na Família e visitas, enquanto não houver contato, mostrar
   *Referência escrita no cadastro: …*, com o que a técnica escreveu. (Hoje: só no Judiciário.)

## 4.38 O prazo da reavaliação ao Juízo (fase 269, 03/11)

O ECA manda reavaliar a situação de cada criança no máximo a cada três meses, com relatório da
equipe técnica (art. 19, § 1º). Agora a área restrita do perfil diz quando foi o último relatório
de reavaliação e até quando vai o próximo, e a técnica e a coordenação são avisadas antes. O
relatório enviado se anexa no dossiê como *Relatório de reavaliação*, com a data do envio; sem
nenhum, o prazo conta do ingresso. Escolhi, e cada uma se muda numa linha:

1. **Três meses**, o que a lei diz. Se a Vara de Porto Alegre pede em outro ritmo, ou marca o dia
   em cada audiência, o prazo passa a vir de lá. (Hoje: três meses do último relatório.)
2. **O aviso sai quinze dias antes**, à técnica e à coordenação da casa, uma vez por prazo. O PIA
   avisa com trinta. (Hoje: quinze.)
3. **Prazo que já passou não vira aviso**, só aparece no perfil: no dia da implantação, toda
   criança sem relatório anexado estaria vencida sem estar, porque o relatório foi no papel.
   (Hoje: só o perfil diz.)
4. **Os dezoito meses aparecem como informação**, junto do tempo de acolhimento, e nunca como
   alerta: quem decide o destino é o juiz. (Hoje: informação.)

## 4.39 A saída com a história (fase 270, 03/11)

Quando a criança sai, a equipe técnica e a coordenação preparam, na aba Documentos do perfil ou na
própria folha da saída, duas folhas em Word. A **folha de transição** vai com quem recebe a criança:
os cuidados do dia a dia, as alergias e as condições de saúde, a alimentação, os remédios em uso com
os horários, a escola e os documentos que acompanham, com a caixa de entregue e o recibo. O **livro da
vida** vai com ela: as conquistas e as vivências, na ordem em que aconteceram. Escolhi, e cada uma se
muda numa linha:

1. **A folha de transição leva as condições de saúde**, além das alergias, como estão registradas: a
   família que recebe uma criança com asma precisa saber. Nada da área restrita vai: nem o motivo do
   acolhimento, nem documento judicial, nem ocorrência, nem atendimento. **O DPO confere.**
2. **Os documentos listados são os do dossiê fora da área restrita**, o último de cada tipo. A folha
   não entrega o papel; ela lista, e quem entrega marca o que foi. (Hoje: a lista e a caixa.)
3. **O livro leva só as fotografias com autorização de imagem**, para todo cargo: ele sai da
   instituição. No relatório das vivências (fase 237), a técnica inclui todas. (Hoje: só as autorizadas.)
4. **O livro leva as conquistas de todo o tempo**, também de um acolhimento anterior, porque a história
   é dela. (Hoje: todas.)
5. **Quem prepara**: a equipe técnica, a coordenação e a gestão, os mesmos que registram a saída.

## 4.40 Há quanto tempo a família não visita (fase 271, 03/11)

No perfil da criança, na aba Família e visitas, a técnica, a coordenação e a gestão leem quando foi a
última visita da família e a última ida à casa dela, e há quantos dias. Escolhi, e cada uma se muda
numa linha:

1. **Sem cor e sem limite**: o número não julga a família, e quantos dias é muito depende da
   história de cada criança. (Hoje: só o texto.)
2. **O serviço da rede não conta como visita da família**; padrinho, madrinha e vínculo comunitário
   contam. (Hoje: assim.)
3. **Não há lista de crianças sem visita.** Ela ajudaria a técnica, mas é a primeira coisa que vira
   comparação entre crianças, e a regra de 26/09 a proíbe. Se a Fundação quiser, a lista pode existir
   só para a técnica, em ordem de nome e nunca de tempo. (Hoje: não existe.)
4. **O educador não vê o tempo**; ele continua vendo as visitas, como antes.

## 4.41 A primeira avaliação humana (05/11)

O documento da avaliação, o que já existia, o conserto do cadastro e o plano estão em
`docs/historico/primeira-avaliacao-humana-05-11.md`. **Decidido em 05/11 pela pessoa da Fundação:**
o CPF inteiro na Portaria só ao tocar em *Ver o CPF*, para a portaria, a técnica e a coordenação,
com cada abertura na auditoria; a demonstração com quinze acolhidos e sem *fictício* nos nomes; os
nomes *O Dia da Casa*, *Vivências*, *Registro Educacional* e *Atas do Mês*; e o funcionamento
primeiro. **Decidido depois, também em 05/11:** a folha impressa para a guarita continua com o CPF
inteiro (o RG não sai na folha), porque a guarita sem sistema confere pelo papel; o toque mostra o CPF e o RG juntos
(*Ver o documento*), porque a lista passou a esconder os dois para todos (fases 276 e 277). **Para o
DPO conferir:** a exibição do documento inteiro de visitante na Portaria, ao toque e auditada, e a
folha impressa com o documento inteiro, sem registro de quem a lê.
**Para decidir (fase 278):** juntar o Painel do plantão ao Dia da Casa, como a avaliação sugere. O Dia da Casa já
abre em Pendentes, com Toda a rotina, Você e Coletivo e Ver detalhes; o Painel continua à parte porque tem as
substituições e o quadro por pessoa. Juntar muda a tela de entrada dos líderes.

## 5. As decisões que são do Marcelo *(§10 — responda pelo número)*

Nenhuma é problema de código. **Sobra uma só, a 5** (a grade para a parede), que é escolha da casa.

| # | Decisão |
|---|---|
| ~~1~~ | ✅ **RESPONDIDA EM 30/09: quem aprova devolve, com motivo** (fase 181). O texto volta a rascunho para quem redigiu, e a versão devolvida fica guardada e legível |
| ~~2~~ | ✅ **RESPONDIDA EM 30/09: só a linha da casa** (fase 181). A folha inteira fica com o Líder Noturno Geral, o gestor e a Coordenação Geral; de dia, cada casa lê a linha dela pelo Arquivo |
| ~~3~~ | ✅ **RESPONDIDA EM 30/09: só as atividades coletivas** (fase 181), como ato declarado com o nome de quem marcou. Remédio, saúde, urgência e o que espera ciência continuam um por um |
| ~~4~~ | ✅ **RESPONDIDA EM 28/09: últimos 30 dias** (fase 178) |
| 5 | A grade de medicação para colar na parede saiu sem diagnóstico. A casa quer diferente? |
| ~~6~~ | ✅ **RESPONDIDA EM 20/09: só a contagem** — *"existem 2 relatos em área restrita"*, o mesmo precedente dos documentos. **Destrava duas telas:** a leitura excepcional, e a listagem de relatos por criança |
| ~~7~~ | ✅ **RESPONDIDA EM 20/09: as três numa lista só**, com filtro por tipo — é a única que não obriga a técnica a adivinhar em qual aba está o que ela lembra |
| ~~8~~ | ✅ **RESPONDIDA EM 28/09: descrever o fato** — *Dada às 20h40, prevista para as 20h00*, sem a palavra atraso (fase 178) |
| ~~9~~ | ✅ **RESPONDIDA EM 28/09: por criança, 30 dias antes** (fase 178). A data é a validade do último PIA anexado ao dossiê |
| ~~11~~ | ✅ **CONFIRMADA EM 30/09: a Enfermagem continua vendo a internação** |

*(O item 10, das fontes do protótipo, foi resolvido medindo — não precisa de
reunião.)*

---

## 6. O que depende da Fundação *(§11)*

| # | O que | Situação |
|---|---|---|
| 1 | A escala 12x36 vigente | Tela pronta, falta o conteúdo |
| 2 | Janela de acesso por plantão (T-10/T+10) | **Não implementada** — ligá-la é decidir que alguém fica sem abrir o sistema fora do horário |
| 3 | Códigos e nomes reais das oito unidades | AI1–AI4 / ARM1–ARM4 são preliminares e aparecem em tela e em nome de arquivo |
| 4 | **O SMTP institucional** | Sem ele não há convite, e sem convite não há primeiro acesso para 40 pessoas sem senha por mensagem |
| 5 | Prazo de triagem da Enfermagem | Já é parâmetro |
| ~~6~~ | Horário oficial do Líder Noturno Geral | ✅ **Respondida em 25/09**: ATA diurna 08:00–20:00, noturna 20:01–07:59 (fase 157) |
| 7 | Relatórios obrigatórios no piloto | Seleção com o Marcelo |
| ~~8~~ | Permissões de fotos em memórias | ✅ **Respondida em 15/09**: a equipe da casa vê as fotos, e o envio não espera confirmação |
| 9 | **Os dados de partida** | Equipe, acolhidos já na casa, e quanto do histórico em papel entra |
| 10 | **LGPD** | Quem responde, por quanto tempo se guarda, o que se apaga |
| 11 | Critérios de aceite do piloto | A proposta está no §13; falta assinar |
| 12 | **A folha da portaria com CPF e foto impressos** | Decisão dele de 09/09, já construída. **O DPO precisa ver antes do piloto** |
| ~~13~~ | ~~**O prazo do convite de primeiro acesso**~~ | ✅ **Respondida em 08/10: continua 24 horas.** Quem não abrir o e-mail no dia recebe convite novo |

### Os seis formulários de papel que faltam

1. **A folha real de administração de medicamentos** — a mais importante: é o
   único módulo desenhado a partir do documento e não do papel que a casa usa,
   e é onde o erro custa mais caro.
2. A agenda / rotina real, diária e semanal.
3. O formulário de ingresso / PIA.
4. O modelo de passagem individual — a nossa é uma **proposta**.
5. Os formulários de ocorrência e contenção.
6. Um exemplo de escala 12x36, com os horários da técnica e da Enfermagem.

### E três decisões novas, da fase 103 *(§12.7)*

O **relógio** — o que gera as doses do dia a partir das prescrições, as
atividades da rotina e os avisos — passou a existir. Antes dele, o dia
amanheceria vazio no piloto. Para ligá-lo:

| # | Pergunta | Por que importa |
|---|---|---|
| 1 | **Qual conta é a do relógio** | Tudo o que ele gerar fica na auditoria com esse nome. **Não deve ser a conta de uma pessoa:** quem ler seis meses depois precisa distinguir "o sistema gerou" de "a enfermeira gerou" |
| 2 | **Que horas** | A proposta é 05h. A virada do dia é o pior horário: equipe da noite trabalhando, backup rodando, ninguém acordado para ver um erro |
| 3 | **Quem olha quando falha** | Sem alguém para ler, o dia incompleto só aparece quando a casa disser que "o remédio sumiu da tela" |

---

## 7. O que eu recusei, e o que ofereci no lugar *(§10.5)*

Vale reler antes da reunião, porque pode voltar à mesa.

- **WhatsApp** para mandar o pedido de lanche. O documento é baixado e levado
  pelo canal que a instituição decidir — um botão de WhatsApp desfaz, no
  primeiro clique, a decisão de 28/08 de tirar a operação de lá.
- **Pontuação de comportamento.** O raciocínio dele é bom, e o número é que não
  serve: daqui a seis meses "40" continua na tela e o motivo não continua. No
  lugar, o combinado com motivo, autor e prazo de revisão.
- **Soma de pedidos por educador.** O "qual deles" existe — cada pedido tem
  nome. O que não fiz foi somar por pessoa, que num painel de oito casas vira
  comparação entre equipes.

---

## 8. As decisões que tomei sozinho — todas reversíveis

Estão no código com o motivo escrito. **Se a casa discordar, muda.**

| O quê | O que decidi | Onde |
|---|---|---|
| Portaria | Só entra na folha quem a técnica ou a coordenação **marcar**; estar no cadastro não basta | §8.9.2 |
| Portaria | A folha **não diz quem não entra** — numa guarita, "proibido de ver a criança" já conta uma história | §8.9.2 |
| Campos do plantão | Lista **fechada** de quatro campos; padrão ligado; desligar exige motivo, e o educador **vê que foi desligado** | §8.2.1 |
| Pauta da reunião | Recusar **e adiar** exigem resposta escrita; quem propôs é avisado | §8.2.2 |
| Estatuto | Dois alcances (casa e instituição); público por regra; **não guarda quem descumpriu** | §8.2.3 |
| Aniversários | Avisos a 7, 3 e 0 dias; **o sistema não pergunta se houve festa** | §8.2.4 |
| Relógio | Não é rota HTTP; uma casa que falha não derruba as outras; ele **não decide nada** | §12.7 |

---

## 9. O que eu faria a seguir — reescrito depois de 15/09

1. ~~**O painel de métricas do Gestor Geral** (fase 120)~~ ✅ **feito** — é a
   pergunta 1, e ele descreveu com detalhe suficiente para construir. Quase
   todo o dado existia; só "boas notas" não tinha onde sair, e essa pergunta
   foi para o §4.5.
2. ~~**O relatório de período livre** (fase 121)~~ ✅ **feito** — *"uma ata geral
   de toda semana"*, de um dia a seis meses, com a parte boa vindo primeiro e
   *"quem não está comendo o quê"* sem contar nada. O texto de acesso restrito
   sai só como contagem: esta folha circula, e a tela da ocorrência registra
   cada abertura.
3. ~~**O relato da volta da família** (fase 122)~~ ✅ **feito — e ele corrigiu o
   desenho.** Eu ia construir uma pendência com prazo de sete dias; ele voltou:
   *"acho mais fácil não dar um prazo, mas deixar em aberto para ser registrado
   quando de fato tivermos uma informação […] dessa forma não haverá uma pressão
   para arrancar a informação da criança. Mas isso pode ser registrado quantas
   vezes for necessário, por qualquer educador, tudo ficando no perfil do
   jovem."* A correção é melhor: uma pendência com prazo vira cobrança sobre o
   educador, e o educador só tem uma forma de baixá-la — perguntar de novo para
   a criança. Ficou sem prazo, sem estado, sem cobrança e sem limite de quantos.
4. ~~Os **quatro ajustes da escala**~~ ✅ **três feitos (fase 123)** — entram a
   equipe técnica e o Líder Diurno em quem monta, a cor de cada pessoa chega à
   escala, e substituir virou um gesto só, com quem entrou sabendo de quem é o
   lugar. O quarto — *"a gente não vai deduzir a escala"* — ✅ **foi respondido
   em 20/09: a dedução saiu** (fase 129), e a passagem é assinada por quem está
   ali (§4.5).
5. ~~Os **três ajustes dos anexos**~~ ✅ **dois feitos (fase 124)** — uma
   vivência passou a ter quantas fotos tiver, com prévia de todas antes de
   confirmar e a autorização por foto; e o documento do dossiê ganhou o botão
   de baixar, por rota própria que registra a saída.
6. ~~A **receita, a bula e o anexo do diário** chegando ao dossiê~~ ✅ **fase
   125** — cada uma vivia presa à tela que a criou, e o dossiê só lê `document`.
   Agora o espelho aponta para o **mesmo arquivo guardado**, chega conferido por
   quem anexou, e não se repete se a fila offline for reenviada. **Uma correção
   ao que eu escrevi aqui:** a **nota fiscal** do medicamento não entra.
   `medication_purchase` tem casa e **não tem pessoa** — a nota é uma compra da
   CASA, e pô-la no prontuário de uma criança seria inventar um vínculo que o
   dado não tem. **São duas vezes, não três**, e um teste guarda a diferença. A
   regra que ele tirou dali — *"todos os outros lugares onde a gente preenche […]
   têm que ir individual para cada um no seu registro"* — vale para o resto do
   sistema, e é por ela que existe uma função só para espelhar.
7. **Aplicar o roteiro com a equipe.** Continua sendo o único item que eu não
   posso fazer sozinho, e o que mais muda o sistema.
8. Levar a folha da portaria ao **DPO**, e fechar a outra metade da LGPD.
9. Resolver o **SMTP**, sem o qual não há primeiro acesso.
10. Pedir a **folha real de medicamentos** — o módulo mais arriscado, e o único
   desenhado a partir do documento em vez do papel que a casa usa.
