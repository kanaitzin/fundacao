# REDE ACOLHER — documento único

**Este é o único documento que precisa ser lido para retomar o projeto.** Quem
ler daqui até o fim sabe o que o sistema é, como rodá-lo, como ele é feito por
dentro, o que já funciona, o que falta, o que não pode ser feito e quais
decisões estão paradas esperando gente — sem precisar de nenhuma conversa
anterior e sem abrir mais nenhum arquivo.

*Escrito em 09/09/2026. Substitui `RETOMAR-AQUI.md`, `PROMPT-MESTRE.md`,
`CONTINUIDADE.md`, `backlog.md`, `o-que-falta.md`, `pendencias-institucionais.md`,
`arquitetura.md`, `arquitetura-modular.md`, `design-system.md`,
`matriz-permissoes.md`, `riscos-premissas.md`, `piloto-casa-03.md`,
`formularios-reais.md`, `implantacao.md`, `implantacao-smtp.md` e os quatro ADRs
— todos preservados em `docs/historico/`, nada foi apagado. Por que um só: eram
dezesseis arquivos narrando a mesma história em datas diferentes, e três deles
já discordavam entre si sobre fatos verificáveis. Quem retomava o projeto
começava escolhendo em qual acreditar.*

**Continuam fora deste arquivo, de propósito, e são só dois:**

| Arquivo | Por que sobreviveu |
|---|---|
| `der.md` | as 178 tabelas com o que cada coluna guarda. É referência de dado, não narrativa, e o `documentacao.spec.ts` cobra que toda tabela apareça lá |
| `roteiro-marcelo.md` (+ `.docx`) | é entregue à Casa 03, escrito para quem não conhece o sistema. O `.docx` é GERADO do `.md` por `scripts/roteiro-em-word.mjs` — não editar o Word à mão |

---

## SUMÁRIO

1. [O que é, e para quem](#1-o-que-é-e-para-quem)
2. [O estado hoje — os números que saem do código](#2-o-estado-hoje)
3. [Como rodar](#3-como-rodar)
4. [Arquitetura](#4-arquitetura)
5. [As regras que não se negociam](#5-as-regras-que-não-se-negociam)
6. [As regras que nasceram de defeito](#6-as-regras-que-nasceram-de-defeito)
7. [Quem alcança o quê](#7-quem-alcança-o-quê)
8. [O que o sistema faz hoje](#8-o-que-o-sistema-faz-hoje)
9. [O que falta](#9-o-que-falta)
10. [As decisões que são do Marcelo](#10-as-decisões-que-são-do-marcelo)
10.5 [A fila do Marcelo — pedidos de 09/09](#105-a-fila-do-marcelo--o-que-ele-pediu-em-09092026)
11. [O que depende da Fundação](#11-o-que-depende-da-fundação)
12. [Implantação](#12-implantação)
13. [O piloto da Casa 03](#13-o-piloto-da-casa-03)
14. [Como começar uma sessão nova](#14-como-começar-uma-sessão-nova)

---

## 1. O QUE É, E PARA QUEM

**Rede Acolher** é o sistema interno de gestão do programa de acolhimento
institucional da **Fundação O Pão dos Pobres de Santo Antônio**, em Porto
Alegre. Oito unidades, cerca de vinte crianças e adolescentes em cada uma.

- **Casa 03 (código AI3)** é a unidade-piloto.
- **Marcelo Barbosa** (`mbarbosa@paodospobres.com.br`) é o contato da
  instituição, e é ele quem abre e usa o protótipo.
- O objetivo desta fase é um **protótipo que o Marcelo abre e usa**, com dados
  fictícios, para a instituição decidir o que entra antes do piloto.

**O critério que decide qualquer dúvida de produto é sempre o mesmo:**

> *A educadora de plantão, às 23h, com uma criança chorando do lado, consegue
> fazer isso?*

Elegância que atrapalha o turno não serve. Quando dois caminhos são
defensáveis, ganha o que a pessoa cansada consegue usar.

### Os cargos

Educador social · Líder Diurno · Equipe técnica · Coordenação · Enfermagem ·
Líder Noturno Geral · Gestor Geral.

**A Cozinha existe no banco e está oculta** desde 09/09/2026: a Fundação
decidiu que ela não entra no sistema por enquanto, e a casa entrega as folhas em
papel. O cargo não foi apagado — ocultar é reversível numa linha; apagar
exigiria migração destrutiva e levaria o histórico junto.

Cada um enxerga um recorte diferente, e o recorte é aplicado **duas vezes**: na
aplicação e no banco. §7 tem a matriz inteira.

---

## 2. O ESTADO HOJE

**Fases 0 a 131.** Estes números **saem do código**, não da memória — e são
cobrados por `test/numeros-da-documentacao.spec.ts`, que existe porque em 08/09
seis afirmações estavam erradas ao mesmo tempo em três documentos, e duas delas
discordavam entre si.

| Quanto | De onde sai |
|---|---|
| **19 partições** isoladas | pastas em `backend/src/modules/` |
| **352 migrações** | `.sql` dentro das partições |
| **178 tabelas** | `CREATE TABLE` nas migrações |
| **229 suítes** | `backend/test/*.spec.ts` |
| **1939 testes** | `it(` / `test(` nas suítes |
| **43 telas React** | `frontend/src/screens/*.tsx` |
| **10 rotas sem porta** de tela | lista de exceções do `rotas-sem-porta.spec.ts` |
| **16 ensaios de navegador** | scripts `ensaio*` do `frontend/package.json` |
| protótipo com **≈10122 KB** | `prototipo/rede-acolher-prototipo.html` |

*A frase importa: o conferidor lê o NÚMERO colado ao substantivo. Escrever
"Telas React … 31" numa coluna separada faz o teste passar sem conferir nada —
foi assim que "30 telas" sobreviveu à fase que existiu para acabar com isso.*

*E o outro lado da mesma regra, que apareceu na fase 127: **registro histórico
de uma rodada antiga não pode colar o número no substantivo**, senão o
conferidor o lê como afirmação sobre hoje e reprova com razão — e está certo,
porque uma frase sobre o passado com o número colado é indistinguível de uma
mentira sobre o presente. A saída é separá-los: em vez de `N suítes e M testes,
em tal dia`, escreva "todas as suítes e todos os testes — N e M, os números de
então". O conferidor continua cobrando o que descreve o sistema, e para de
cobrar o que descreve um dia. **Este parágrafo obedece à própria regra:** ele
fala de contagens sem colar nenhuma, de propósito.*

**Medidos rodando, e por isso fora do conferidor:**

| Ensaio | Resultado |
|---|---|
| `npm run ensaio` | 133 telas nos **sete** cargos oferecidos — Coordenação 28, Técnica 25, Gestor 27, Líder Diurno 17, Líder Noturno 14, Educador 13, Enfermagem 9. A Cozinha saiu do seletor em 09/09: o cargo continua no banco, oculto |
| `npm run ensaio:acessibilidade` | cada tela em cada um dos SETE temas (claro, escuro, rosa, azul claro, verde, colorido e Rio Grande do Sul; o alto contraste saiu na 254, a pedido da Fundação) —, **nenhuma violação de WCAG 2.1 AA** na última rodada com oito (1320 telas, fase 253) |
| `npm run ensaio:roteiro` | 56 tarefas do roteiro, **todas com porta no cargo certo** |
| `npm run ensaio:celular` | 302 telas a 360 e 390 px, nos oito cargos, **nenhum achado** (fase 184) |
| `npm run ensaio:uso` | 595 cobranças em 37 blocos, **todas passando** (fase 194) — e todos os cargos completando o percurso. O bloco 14 nasceu na fase 107 e cresceu na 108: abre as prévias e cobra que o olho devolva uma **imagem**, e não o nome de um arquivo — e que a lista diga **antes do clique** se o documento está no sistema ou no Drive |
| `npm run ensaio:acolhe` | **a Acolhe+AI pedida em cada tela de cada cargo** (fase 195): os oito cargos e a Coordenação Geral, por texto e por voz (microfone falso), cada tela explicada e cada formulário de criação que a tela mostra ao abrir, pedido pelo nome; e o relatório pela voz de ponta a ponta. **Todas as telas, por texto e por voz, todas explicadas, todos os formulários abertos.** **E as subtelas** (fase 196): o perfil da criança pedido pelo nome, por texto e por voz, cada formulário do perfil, o dossiê e as vivências, a internação aberta com o diário, o acervo de quem saiu, o plantão em que a pessoa assinou e o rascunho da escala; os formulários atrás de aba também. Mede o modo guia; o modelo de verdade pede a chave |
| `npm run ensaio:aparelhos` | **o que o aparelho faz de diferente** (fase 222): oito celulares e tablets simulados (de 320 px ao tablet deitado, como o Safari do iPhone e como o Chrome do Android) com a câmera do tamanho de cada um (640×480, Full HD deitada e em pé, 12 MP); em cada um, o ditado de três frases, a digitalização de três páginas em PDF e a foto de 12 MP girada pela câmera; as falhas do microfone (sem microfone, bloqueado, sem internet, silêncio, navegador sem reconhecimento); a Acolhe+AI pela voz; a foto de 50 MP e a HEIC; e todo formulário de folha rolado até o fim num iPhone SE. **Não prova** o Safari de verdade, a voz reconhecida de verdade nem o aparelho com pouca memória |
| `bash scripts/simulacao-da-casa.sh 90` | **a ARM1 nasce e vive noventa dias** com o relógio andando, os relatórios conferidos contra o que ela contou, os documentos lidos na voz do papel, e no fim as telas abertas no navegador **contra o servidor de verdade** (`frontend/ensaio-servidor.mjs`): 12 contas, 179 telas, **nenhum achado**. Desde a fase 224, depois das telas, a Acolhe+AI conversa com um modelo de mentira local através do servidor de verdade (`frontend/ensaio-acolhe-modelo.mjs`). Recria o banco; não roda junto com a suíte |
| `bash scripts/simulacao-da-casa.sh 365` | **um ano inteiro de casa** (fase 174): tudo o que ela contou bate com os relatórios; nenhuma leitura ou relatório acima de 174 ms; o banco cresce cerca de 22 MB por casa por ano; 12 contas e 179 telas contra o servidor de verdade, **nenhum achado** |

### A última verificação inteira

**20/09/2026 — a verificação da mudança para o Claude Code.** Nada foi
construído; o repositório foi conferido inteiro antes de mudar de casa. `tsc`
limpo nos dois lados, **os sete ensaios de navegador limpos** (132 telas nos
sete cargos, 139 sem violação de WCAG 2.1 AA, as 56 tarefas do roteiro com
porta, os 19 blocos do ensaio de uso, a fila offline e as folhas), e o protótipo
**reconstrói byte a byte igual** ao arquivo entregue — mesmo md5.

**E a suíte não é verde nas duas condições de relógio.**

| Relógio | Resultado |
|---|---|
| real (13h de Porto Alegre) | **tudo verde** — suítes e testes, 77 e 768, que eram os números daquele dia |
| deslocado para as **22h** (`faketime -f '+7h'`, banco e processo juntos) | **3 falhas** em `conferencia-de-mesa.e2e.spec.ts` |

> **20/09/2026, à noite, no repositório aberto no Code — esta linha do relógio
> estava errada, e é preciso dizer como.** O defeito da chamada **é real**, e foi
> reproduzido aqui: o lote marca a criança internada (uma linha em
> `check_result` onde deviam ser zero) e a chamada final devolve **400** em vez
> de fechar. Mas ele **não depende do relógio**, e **nenhuma suíte o cobre.**
>
> Quem o mostra é o rascunho guardado em
> `docs/historico/fase-127-repro-da-chamada.e2e.spec.ts.txt`, e o cabeçalho dele
> já dizia: *"com o relógio normal"*. Ele **cria a própria internação**. É por
> isso que nenhuma suíte o pega sozinha: `hospitalization` e `family_stay`
> **chegam VAZIAS do seed** — no dado de partida ninguém está fora da casa.
>
> As "3 falhas em `conferencia-de-mesa`" foram o rascunho, que naquela hora
> morava em `backend/test/`, contaminando o banco compartilhado para as suítes
> que rodaram depois dele. Medido nesta máquina, com o rascunho fora: **77
> suítes e todos os testes verdes nas duas condições** — relógio real, e às 22h30 de
> Porto Alegre com o banco sob o mesmo `faketime` (UTC já em 21/09, instituição
> ainda em 20/09), cache do `ts-jest` quente e frio, em série. Posto de volta em
> `backend/test/`, ele reprova sozinho, no relógio normal, em dois segundos.
>
> **E uma segunda coisa medida aqui:** `npx jest` **pelado** não serve. Há um
> banco só e um schema `public` só, e as suítes não limpam o que deixam — em
> paralelo elas se contaminam. Nesta máquina, de 4 CPUs: cache quente passa,
> **cache frio reprova três testes** (20 acolhidos que viram 21, a chamada que
> devolve 400, a dose vencida que avisa uma vez só). O `npm test` já traz o
> `--runInBand`; é por ele que se roda. É o mesmo mecanismo da linha acima, e o
> mesmo da lição da fase 126: um banco compartilhado, e a ordem decidindo o
> resultado.
>
> **O que isso muda no primeiro trabalho a fazer:** antes de mexer na migração
> `1350`, o rascunho precisa virar teste de verdade com nome próprio em
> `backend/test/` — senão a correção não tem como provar que corrigiu, e o
> defeito volta sem ninguém ver. O §2 passa a ter um número a mais quando isso
> acontecer, e é para isso que existe o `numeros-da-documentacao.spec.ts`.

### 20/09/2026, fase 127 — a chamada fecha

**A migração `1350` entrou, e o rascunho virou suíte com nome:
`quem-a-chamada-cobra.e2e.spec.ts`, cinco testes.** A ordem foi essa, e importa:
o teste primeiro, porque correção que não pode provar que corrigiu é promessa.

*Medido sem a correção, para saber que a suíte guarda alguma coisa:* o lote marca
**20** onde a tela mostra **19**. Com ela, os cinco passam.

**O que a suíte cobra**, além das duas metades do defeito (a criança internada
que o lote marcava como tendo almoçado, e a chamada final que não fechava):

- a **convivência familiar** pela mesma porta — era a segunda ausência que as
  três funções do banco não conheciam;
- a **alta devolve a criança no mesmo dia**, porque *o dia da alta é dia de
  casa* (0890) — quem recebe alta às dez almoça aqui;
- e a promessa central da `1350`: a chamada responde **pelo DIA a que se
  refere**, não por "agora". A chamada de ontem, reaberta hoje, sabe como a casa
  estava ontem.

**As quatro funções `SECURITY DEFINER` sem `search_path` eram três, e estão
fechadas** — `app_bulk_check`, `app_confirm_check` e `app_check_missing`, com o
`SET` por extenso em cada uma. `app_efetivo_da_chamada` **não** é definer, de
propósito: chamada de dentro das outras lê como dona; chamada pelo serviço, lê
sob o RLS do educador, que é o que a consulta em linha fazia antes.

**E as "sete outras falhas, em cinco arquivos" que o branch anunciava não
existem.** Com o `search_path` no lugar e o rascunho virado suíte que **fecha o
que abre**, a suíte inteira passa. As sete eram do mesmo mecanismo de sempre: um
banco compartilhado e um rascunho que deixava uma internação aberta.

*A suíte nova tem uma rede de segurança no `afterAll`, por SQL de dono, que
encerra qualquer internação ou saída que um teste falho tenha deixado aberta. É
a lição do dia escrita em código: nada se apaga neste sistema, e uma ausência
esquecida tira uma criança da Casa 03 para todas as suítes seguintes.*

O que as três dizem: **o lote da conferência marca 19 crianças e a tela lista
18.** Quem a chamada cobra está escrito em quatro lugares — `checks.service.ts`,
`app_bulk_check` (0780), `app_confirm_check` e `app_check_missing` (0440) — e só
o serviço sabe que a criança pode estar **internada** (0890) ou **em casa com a
família** (1010). As três funções do banco nasceram antes dessas duas situações
existirem, e ninguém voltou para lhes contar. O efeito, medido pelas rotas: a
conferência de mesa grava `normal` para quem está no HOSPITAL — um registro
dizendo que a criança almoçou na casa — e a chamada final **não fecha**, porque
o fechamento cobra pelo nome alguém que a tela se recusa a listar. A educadora
das 22h não tem por onde sair: marcar é impossível, e fechar também.

*Por que só agora, se a fase 126 rodou verde nas duas condições em 19/09: a
janela da criança que está fora da casa depende do DIA, e no dia 19 ela não caía
onde cai no dia 20. Um defeito que aparece em alguns dias é pior do que um que
aparece sempre.* **E esta explicação estava errada — ver a nota da fase 127
abaixo: o defeito não depende do dia nenhum, e nenhuma suíte o cobria.**

~~**A correção está começada e não terminada**~~ ✅ **TERMINADA NA FASE 127.**

**19/09/2026, fase 126.** `tsc` limpo nos dois lados. A suíte **duas rodadas
inteiras**, todas as suítes e todos os testes em cada — 77 e 768, os números de então: às 13h56 de Porto Alegre no relógio
real, e sob `faketime +9h` às **22h54, com o servidor já em 20/09 e a
instituição em 19/09** — que é exatamente a condição em que ela vinha
reprovando.

**Como o defeito se escondia, e é a lição da fase.** A suíte inteira ficava
vermelha e **cada suíte, sozinha, passava** — o pior sintoma possível, porque a
parte diz que está tudo bem e o todo diz que não. Eram três causas, todas em
dado de teste:

1. um teste criava uma criança na Casa 03 e não a devolvia;
2. outro desligava o **Theo, do seed**, e também não o devolvia;
3. o seed das prescrições gravava `starts_on` com `CURRENT_DATE`.

**As duas primeiras se cancelavam:** uma somava, a outra subtraía, e a conta dos
vinte fechava por coincidência. Ao consertar uma, a outra apareceu — e foi
preciso consertar as duas para chegar à terceira, que estava escondida atrás
delas. *Dois erros que se anulam são mais difíceis de achar do que um erro
sozinho, porque o sistema parece certo.*

**E a terceira era a de sempre, num lugar novo.** `CURRENT_DATE` é o dia do
servidor; depois das 21h em Porto Alegre ele já é o dia seguinte. A prescrição
nascia começando amanhã, nenhuma dose do dia era gerada, e o piloto reprovava —
por um motivo que não estava no sistema, e sim no **dado de partida**. A
conferência da fase 99 lê o catálogo e os serviços; **os seeds ficavam fora do
alcance dela**, e continuam: está anotado na §9.

*Antes de procurar no sistema, reproduzi pelas rotas com o relógio deslocado e
com o relógio real, e o comportamento foi IDÊNTICO nos dois — foi isso que
mostrou que a diferença não estava no servidor. Meia hora perdida procurando no
lugar errado teria sido meia hora a mais sem essa medição.*

*Dois cuidados que as rodadas ensinam: o `pg_ctl start` sob `faketime` trava
esperando o arranque — use `-W` e confira com `pg_isready`; e **os dois
relógios andam juntos, ou nenhum anda**.*

*Contagem que só cresce não é dado. O que vale é a **data** e a **condição** da
última verificação. Quando a próxima fase terminar, esta seção é reescrita, não
acrescida.*

### Como retomar, em três linhas

Anexe **este arquivo** e o **`rede-acolher-atualizado.zip`**, e cole o bloco do
§14 como primeira mensagem. Rode `bash scripts/preparar-ambiente.sh`. Leia os
**achados de passagem** da §9 — são o trabalho que ficou anotado — e depois a
**§10.5**, que é a fila viva. O resto deste documento é referência.

### O que cada bloco de fases entregou

Sem fase a fase — isso está no `historico/backlog.md` para quem precisar da
arqueologia.

| Bloco | O que passou a existir |
|---|---|
| 0–10 | A fundação: identidade, casas, perfil do acolhido, rotina, plantão, medicamentos, ATA, ocorrências, relatórios, arquivo documental |
| 40–45 | As portas que faltavam para regras que o servidor já cumpria; o painel das unidades; o limite da casa; os aparelhos institucionais; o ensaio de navegador virou suíte |
| 46–51 | A fila local do aparelho; as folhas em Word saindo do servidor; backup com restauração provada; acessibilidade conferida; o ensaio de carga com um ano da Fundação |
| 52–57 | Cadastro com filiação, RG, CNS, foto e contatos; a internação hospitalar inteira; o `ensaio:uso`, que aperta os botões e **lê de volta o que ficou gravado** |
| 58–62 | O trabalho social das oito casas; trajetória por criança; relatório em Word; o conferidor de rotas sem porta |
| 63–71 | Sete fases de robustez, **todas achando defeito real**: o sistema sobe compilado; recusa subir com o RLS desligado; dois anexos entravam e não saíam; duas políticas perguntavam caro antes de barato; as mensagens de erro passaram a falar português; os números dos documentos pararam de envelhecer |
| 72–74 | As três respostas da Fundação viraram código: quem dá o remédio; a escala de plantão por data; a ATA que a próxima equipe lê |
| 75 | **Caça a defeito, sem construir nada novo.** Sete achados — o principal: a dose chegava ao educador **sem botão** |
| 76–86 | **A fila do Marcelo** (§10.5): desmarcar ocorrência, hora de sair e endereço, cor por categoria e por pessoa, cobrança de relato, experiência familiar, sair sozinho, a cozinha inteira, estoque com nota e receita, e o remédio que vai com a criança |
| 87 | **Destravar.** Dois dos seis ensaios estavam vermelhos desde a fase 83 e ninguém tinha visto; cinco das nove entregas de 09/09 estavam invisíveis no protótipo; o roteiro do Marcelo não conhecia nenhuma delas. Nada de novo foi construído — o que existia passou a ser alcançável, e a §6.19 é a regra que sobrou |
| 88 | **O retorno da visita ecoa** (§10.5, item 3): quem voltou, quem saiu e quem continua fora, na Passagem e na ATA, de uma função só. O que ela trouxe de casa virou campo; "se houve alteração" não — e está escrito por quê |
| 89 | **Fechar as pontas da 88.** A verificação que faltava achou quatro coisas que o verde escondia: dois retornos simultâneos sobrescreviam o primeiro (1080); o bloco novo nunca tinha sido desenhado nos ensaios, porque o servidor de mentira nascia sem convivência; o roteiro mandava ler um retorno que nenhuma tarefa registrava; e o vínculo aparecia como código cru. Mais uma pergunta do roteiro que tinha deixado de existir |
| 90 | **Uma decisão só.** As quatro funções que a 89 deixou anotadas, provadas reprovando com o estrago lido do banco — a criança morando no destino com o pedido dizendo "recusado"; a ATA Geral com o fechamento do segundo aparelho; o combinado revogado com um histórico que diz cumprido — e consertadas (1090, 1100, 1110). A corrida virou ajudante de teste, e a varredura virou conferência permanente no `arquitetura.spec.ts` |
| 91 | **O mesmo desenho, no TypeScript.** A varredura dos serviços achou uma ocorrência real: a Enfermagem assinando enquanto o Gestor devolvia, e a evolução ASSINADA voltava a "complemento solicitado" com duas triagens gravadas. Provado pela rota, com uma segunda forma da corrida (`corridaPorHttp`), e consertado. A conferência do `arquitetura.spec.ts` passou a ler os serviços também, com as exceções escritas por extenso. E o §9 deixou de dizer que ninguém de fora tinha usado o protótipo — já usaram, e é daí que veio a fila de 09/09 |
| 92 | **A portaria.** O primeiro item da fila de 09/09: quem pode visitar cada criança, marcado no contato pela técnica ou pela coordenação — estar no cadastro não é estar autorizado —, com CPF e foto 3×4, e a folha em Word, em paisagem, para a guarita. No caminho, um defeito que o protótipo escondia: **contra o servidor real, a seção de contatos do perfil saía vazia**, e com ela o botão da experiência familiar |
| 93 | **O que o plantão vê no perfil.** O segundo item da fila de 09/09: a coordenação liga e desliga, na própria casa, campos do perfil para o educador — sobre uma **lista fechada no código e no banco**, que é o que impede isso de virar a tela de alcance de cargo recusada em 27/08. Padrão ligado; desligar pede motivo; e o campo desligado continua aparecendo para o educador **como desligado, com o motivo** |
| 94 | **A pauta que o educador propõe.** O último item da fila de 09/09: quem trabalha na casa propõe assunto para a reunião, e **recusar ou adiar exige resposta escrita** — no serviço e no banco —, que quem propôs lê e é avisado. E o que foi decidido na reunião passou a ser **disparado** a quem não estava: o plantão e o Líder Noturno |
| 95 | **O estatuto.** As regras de convivência, que a fase 94 deixou de fora por serem outra coisa: permanentes, por casa ou da instituição, com público — o que permite afixar na parede só o que é das crianças. A suíte achou a função `SECURITY DEFINER` deixando a coordenação revogar regra da instituição, por cima do RLS |
| 96 | **As fronteiras que ninguém conferia.** Os dois achados de passagem viraram conferência: o SQL entre partições — **dez** liam tabelas de outra sem declarar, e o "removível" do §4.3 era falso — e as colunas de fechamento que não se chamam `status`. Nenhum defeito novo; o que havia era garantia que ninguém garantia |
| 97 | **As fontes, embutidas.** A decisão §10.10 estava parada por um custo estimado em 300 KB; medido com o subconjunto latino e só os pesos usados, são **116 KB**. O protótipo deixou de buscar letra no Google: offline — que é como ele é entregue — a letra agora é a que a equipe vai ver, e nenhum IP de quem abre vai para um terceiro |
| 98 | **O bloco de notas recuperado.** Dois pedidos do Marcelo achados em 12/09: **as casas pelo nome** — os cartões das unidades não abriam, e quem tem alcance em várias ficava preso à primeira — e **os aniversários avisados antes**, com ciência da casa. O terceiro, a visão de cima do gestor, ficou anotado por não ser adivinhável |
| 99 | **A data que nascia em UTC.** Duas colunas ainda usavam `current_date`: uma regra de convivência escrita às 22h nascia valendo **amanhã** e sumia da folha da parede, e a escala criada à noite passava a valer um dia depois. Achado por uma sabotagem que não reprovou — o defeito estava um degrau abaixo de onde eu procurava, no `DEFAULT` da tabela |
| 100 | **O que a aplicação não precisa poder.** Das tabelas de então — 112 —, quatro estavam sem RLS e a aplicação tinha INSERT e UPDATE em todas — inclusive nas duas em que ela nunca escreve. `institution` ganhou RLS, e a escrita em `institution` e `schema_migration` foi revogada. As duas de autenticação ficaram, com o risco escrito |
| 101 | **A sessão fechada.** O risco que a 100 anotou: a aplicação lia e escrevia `user_session` e `login_attempt` direto — uma consulta sem `WHERE user_id` lia o hash de sessão e o IP de todo mundo. As operações viraram funções `SECURITY DEFINER`, o acesso direto foi revogado, e **a lista de exceções encolheu** — foi a própria conferência que exigiu tirá-las |
| 102 | **O caminho das funções privilegiadas.** 150 das 151 funções que rodam como dona do banco não fixavam `search_path`. O risco é **teórico hoje** — a aplicação não pode criar schema nem objeto, e isso passou a ser conferido —, mas basta um `GRANT` concedido numa pressa para deixar de ser, em 151 funções de uma vez |
| 103 | **O relógio, que não existia.** Seis rotas de máquina tinham o motivo escrito de não ter tela — "roda por relógio" — e **nada as chamava**. No piloto, a casa abriria o sistema e acharia o dia vazio: sem doses geradas da prescrição, sem as atividades da rotina, sem aviso de aniversário. Nenhum teste pegava, porque cada rota tem a sua suíte e todas passam — chamadas pelo teste |
| 104 | **O documento da reunião.** `docs/PARA-A-REUNIAO.md` reúne num lugar só o que estava espalhado pelas §9, §10, §10.5, §11 e §12, para a conversa com a Fundação não precisar caçar. Entrou no conferidor de números junto: número repetido em dois lugares envelhece no primeiro que ninguém conferir |
| 105 | **O que o conferidor não conferia.** Seis desencontros achados lendo, nenhum capaz de quebrar nada — que é o que os põe na família da regra 18. O `.env.example` implantando convite de **72 horas** onde o código e a §7 dizem 24, sem motivo escrito em lugar nenhum; a lista das partições (eram dezoito) com **17 nomes** (faltava a `relogio`, nascida duas fases antes); **o domínio errado em dois lugares** — no `relogio.crontab`, que alguém copia no dia da instalação, e no `placeholder` do e-mail institucional em Equipe, que é o campo de onde sai a conta para a qual o convite é enviado (`.org.br` onde a Fundação é `.com.br`, e o segundo é de onde o primeiro provavelmente veio); duas remissões do `.env.example` a documentos que foram para `docs/historico/` em 09/09; e o `module.json` da `relogio` apontando para a §12.6, que é a seção que a §12.7 abre pedindo para não confundir com ela. **Nada de novo foi construído.** *A lição que sobra: o conferidor de números conta o que está colado ao substantivo, e ao lado dele viajam listas, exemplos e remissões que ninguém confere — todas lidas por quem instala* |
| 106 | **A varredura das pontas soltas.** Três varreduras por medição — as tabelas de então (112), 1236 colunas, 102 colunas de autoria — atrás de informação que não chega a lugar nenhum e de começo que não ficou ligado em nada. **Nada consertado, tudo anotado** no §9. O maior achado é o mais silencioso: a **auditoria** é escrita por todo serviço e não tem rota que a leia, embora a §7 prometa a leitura a dois cargos. Do lado bom, **100 das 102 colunas de autoria chegam a uma tela com o nome escrito** |
| 107 | **O botão de olho, nos quatro que não tinham.** O primeiro conserto da varredura: `frontend/src/anexos.tsx` virou o lugar único da prévia, e a foto de identificação da criança **deixou de subir no instante em que o arquivo é escolhido**. Com ela, a foto 3×4 do visitante, o documento do hospital e o comprovante do marco. O `ensaio:uso` ganhou o bloco 14, que abre as prévias e cobra que o olho devolva uma **imagem** — porta que abre caixa vazia passaria numa cobrança de porta |
| 108 | **O anexo que era um caminho passou a poder ser o papel.** Os três que a varredura achou guardando REFERÊNCIA e não documento — o anexo da **ocorrência**, a **receita** e a **nota fiscal** — passaram a aceitar as duas formas, e a casa escolhe uma por anexo. O `storage_ref NOT NULL` garantia um texto, nunca um documento: agora o banco exige **um dos dois** (`anexo_tem_onde_estar`). Os bytes saem pela mesma função que registra a abertura — abrir um laudo de criança não é um SELECT —, e `kernel/arquivos` virou o lugar único de guardar e ler, em vez das cinco cópias espalhadas. *Três lições no caminho: coluna nova não herda privilégio de coluna; `GRANT SELECT, INSERT (x)` concede SELECT da TABELA; e rota guardada em variável escapa do conferidor de contrato* |
| 109 | **O movimento do armário abre.** O segundo achado da varredura (§9, item 2): `medication_stock_movement` tinha três lugares que escreviam e nenhum que lia, desde a migração 0200. A fase 85 existiu para gravar o `consumo` que faltava, e o lugar de abrir nunca foi construído — a própria 1040 descreve o sintoma que continuava de pé. Agora cada item do armário tem o botão de olho, e a lista é **cronológica e sem contagem por pessoa**: cada linha tem autor, porque toda ação tem autor, e somar movimento por educador é medir gente. *No caminho, o servidor de mentira deixou de prometer o que não guardava: a resposta do POST já dizia "a diferença ficou no histórico", e não havia histórico nenhum* |
| 110 | **A presença da criança chega à vida dela.** O quarto achado da varredura (§9, item 4): `check_result` só era lido DENTRO da própria chamada, e para saber se a Alice esteve no almoço de terça alguém abria a chamada daquele almoço. O provedor da linha do tempo dizia, num comentário, que *"o registro dele está no perfil"* — e não estava. Agora está, num bloco que mostra **só o que teve exceção** por padrão, com a frase escrita ao lado e com a CORREÇÃO — `check_result_amendment` era guardado por gatilho desde a fase 67 e nunca tinha sido lido por nada. **Sem contar nada**: nem faltas, nem recusas, nem percentual, e um teste guarda isso por FORMA |
| 111 | **O Prontuário de Educação ganha porta.** O terceiro achado da varredura (§9, item 3): `education_support` e `education_evolution` nasceram na migração 0530, do papel que a Fundação entregou em 28/08, e **o relatório já as lia** — nenhuma rota as escrevia, e o único INSERT do repositório estava dentro de um teste. No piloto, o relatório de desenvolvimento e a audiência concentrada diriam *"não há"* sobre escola e profissionalização **para sempre**, e num documento judicial seção vazia se lê como ausência de trabalho. Quem escreve não foi escolha desta fase: as políticas da 0530 já incluíam o **educador** — *"quem acompanha a tarefa de casa é ele"* (§8.12). A evolução **não se edita**: correção é registro novo, como no caderno |
| 112 | **A auditoria passa a ter por onde ser lida.** O maior e mais silencioso achado da varredura (§9, item 1): todo serviço escrevia em `audit_event` desde a migração 0010, e **nenhuma rota a lia** — uma capacidade que a §7 promete a dois cargos, sem porta nenhuma. **Duas entradas, e nenhuma terceira:** pela CRIANÇA e pelo REGISTRO. Não existe busca por pessoa da equipe, e a ausência é a decisão — a mesma tabela que responde *"quem abriu o dossiê da Alice"* responderia *"tudo o que a Joana fez ontem"*, e a segunda pergunta é vigilância com outro nome. Sem contar nada, e um teste guarda as duas coisas: que os caminhos por ator devolvem 404, e que a resposta não tem totais |
| 113 | **A chamada passa a dizer quem a abriu e quem a fechou.** `created_by` e `confirmed_by` estão em `collective_check` desde a migração **0120** e nenhuma consulta os lia (§9, item 5): a tela escrevia *"Chamada confirmada"* e mais nada. Confirmar não é ato administrativo — é alguém afirmando que **olhou todas as crianças da casa**, e num sistema em que cada marcação tem nome por regra (§8.2) era a última assinatura sem dono; a conferência de mesa, que é um ato menor, já trazia a dela desde a fase 91. Nenhuma migração: as duas colunas já eram legíveis, faltava a pergunta. Dois testes, um deles para a chamada ainda **aberta** — o campo do fecho precisa vir vazio, e não com o nome de quem abriu |
| 114 | **O acervo passa a ter um dono só.** Cinco serviços traziam a mesma linha de `ARQUIVOS_DIR` e cada um decodificava, media, lia a assinatura e gravava do seu jeito — a última dívida do item 5 da §9, anotada como arrumação. **Não era arrumação:** ao juntá-las, as cinco não faziam a mesma conferência, e uma delas dava `image/webp` a um arquivo **AVI** (`RIFF` sozinho não é WebP; o formato fica no 9º byte). As diferenças legítimas viraram `RegraDoArquivo`, declarada ao lado de cada método — 15 MB e seis tipos no dossiê, 10 MB e três na internação e no marco de vida, 4 MB e só imagem nas duas fotos, *porque um PDF como retrato de uma criança não é documento, é engano*. Um conferidor novo no `arquitetura.spec` impede a sexta cópia |
| 115 | **A auditoria passa a falar português — e o conferidor mantém isso verdade.** Varredura sobre a própria fase 112: o mapa de rótulos que escrevi com ela tinha dezoito entradas, cobria **treze das 170 ações** que o sistema grava, e **cinco das suas dezoito não casavam com ação nenhuma** — `person.update` quando a real é `person.profile_update`, `credential.open` quando é `credential.reveal`. Todas **próximas** de uma ação real e nenhuma igual: a assinatura de quem escreveu de memória. Nada acusava, porque `Record` que devolve `undefined` cai no `?? r.action` e a tela mostra o código cru, em inglês, no rastro de uma criança. **E vinte e cinco ações não saem do TypeScript: saem do SQL**, de funções `SECURITY DEFINER` — `credential.reveal`, `incident.attachment_open`, `staff.create` —, as mais sensíveis justamente porque estão no banco para que nenhum caminho escape delas; a primeira versão do conferidor não as via e dava tudo verde. O vocabulário mudou para o kernel, ao lado de quem ESCREVE a auditoria, e `vocabulario-da-auditoria.spec.ts` reprova nas duas direções: ação sem frase, e **frase sem ação** — rótulo que sobra é a prova de que ninguém conferiu |
| 116 | **O que o cadastro pede passa a ter fim.** Varredura pedida pela Fundação em 15/09 — *"veja se o perfil dos atendidos está ok e se tudo está conectado com as opções de cadastro dos jovens"*. Três achados. **(1) O motivo do ingresso urgente era exigido e jogado fora:** a tela pede a frase com o mínimo de dez caracteres, o serviço recusa o cadastro sem ela, e **não havia coluna** — o `INSERT` da 0480 não a listava, e a porta curta (`app_admit_person`) **nem criava ficha de entrada**. Quem entrava pela urgência, que é exatamente quem entra sem documento de madrugada, era quem ficava sem nada escrito; o que sobrava era `PROV-M4X7K2`. **(2) Cinco campos lidos por nada:** `gender`, `race`, `birthplace`, `nis` e `civil_registry` são pedidos no cadastro e gravados desde a 0480, e nenhum `SELECT` do sistema os nomeava — a **cor/raça autodeclarada**, que é como a política pública se mede, e o **NIS**, que abre o CadÚnico, invisíveis justamente para quem monta o relatório. **(3) A ficha de entrada sem tela:** `admission_record` tinha rota de leitura desde a 0480 e **nenhuma tela a chamava**; a exceção do `rotas-sem-porta` dizia *"o perfil mostra o motivo e os dados judiciais nas suas próprias seções"* — e confundia duas tabelas diferentes, que é por que ninguém percebeu em 76 fases. A trava do motivo desceu para o banco, nas DUAS portas de cadastro |
| 117 | **O trabalho da equipe passa a ser visível para quem coordena — e isto desfaz uma recusa minha.** Pedido da Fundação em 15/09: *"quero que seja possível ver todo o trabalho e ações de cada educador e setor para a visão do coordenador"*. A fase 112 tinha recusado a busca por pessoa da equipe e escrito a recusa no código — *"'tudo o que a Joana fez ontem' é vigilância"* —, terminando assim: *"se a Fundação quiser, isso é decisão dela e vira OUTRO CAMINHO, com finalidade escrita e registro da própria consulta."* A decisão veio, e o outro caminho cumpre as três condições que eu tinha posto, mais a que importa: **não conta nada.** Nenhum total, nenhuma média, nenhuma lista de pessoas lado a lado — ela responde *"o que a Joana fez na terça"* e não *"quem fez mais"*. A leitura é `audit_event` filtrada por ator, e não uma consulta nova sobre as oitenta e cinco tabelas que guardam autoria: tudo o que ela mostra já era gravado, e desde a 115 já tinha frase em português. **Quem lê são os três que a Fundação nomeou** — equipe técnica, Líder Diurno e coordenação, cada um nas casas em que trabalha. **O Gestor Geral não está na lista**, e a ausência é decisão escrita: ele não foi nomeado, e é dele a visão das oito casas, que é onde a comparação entre equipes ficaria mais fácil de fazer. Um teste guarda a forma da resposta, para o total não voltar de carona |
| 118 | **Três coisas que aconteciam com a criança e não chegavam à vida dela.** Fecho da varredura de 15/09. **(1) O ofício a órgão externo:** `external_communication.person_id` é gravado desde a migração 0320 e **nenhuma consulta o lia** — nem o detalhe da ocorrência, nem a lista da casa. Um ofício ao Judiciário, ao Conselho Tutelar ou ao MP **sobre a Alice** não aparecia em lugar nenhum da vida da Alice, e é o tipo de documento que a audiência pergunta se existe. **(2) A convivência familiar:** aberta de DENTRO do perfil desde a fase 89, e lida só na lista da casa — que mostra quem está fora *agora*. Quem abrisse o perfil em outubro não via os fins de semana de setembro nem como ela voltou de cada um. **(3) A internação:** lida pela casa, e uma internação **encerrada** é exatamente a que some da tela e fica na vida. Nenhuma migração: as três colunas já eram legíveis e o RLS já dizia quem alcança cada uma — faltavam as perguntas. Os três blocos **somem quando não há o que mostrar**, e nenhum conta nada: *"4 saídas em setembro"* no perfil de uma criança é a primeira linha de um julgamento sobre a família dela |
| 119 | **O Gestor Geral passa a ver as oito casas — e a contar.** Decisão da Fundação em 15/09, nas palavras dele: *"o gestor vê tudo o que ele quiser, em uma visão apenas contagens e métricas, na visão total ele vê tudo, afinal ele é o chefe de todas as casas."* A fase 117 o tinha deixado de fora e escrito a ausência **como decisão minha, sujeita à dele**; ele decidiu. Duas visões: a leitura detalhada, agora nas oito casas (o recorte não precisou mudar — `app_casas_no_alcance()` já devolvia as oito para o cargo dele desde a 0920), e **a primeira contagem por pessoa que este sistema faz**, por casa, setor, pessoa e tipo de ação. **O que NÃO mudou, e não é teimosia:** criança não entra em contagem nenhuma — a regra 3 protege quem é cuidado, e não foi o que a Fundação revisou; a ordem é sempre por NOME, nunca por total, porque a lista ordenada por número já É a classificação e ela apareceria sem ninguém ter decidido fazê-la; e nada de média ou meta, que é juízo disfarçado de fato. **O aviso vai junto do número, na tela e na resposta:** contam-se REGISTROS, não trabalho — quem passou a noite com uma criança no colo registrou menos, e fez mais. A promessa da §7 *"ranking de casas, de acolhidos ou de equipe"* mudou de texto em vez de continuar bonita: o que segue valendo para todos é *"ranking de acolhidos, contagem por criança, pontuação de comportamento e lista ordenada por total"* |
| 120 | **O painel das oito casas, e os manifestos que voltaram a dizer a verdade.** A pergunta 1 — aberta desde 09/09, respondida em 15/09 — virou tela: as oito casas em números, no período escolhido, com as métricas que ele nomeou. **A tela INICIAL do Gestor Geral passou a ser ela**, porque ele pediu exatamente isso: *"como o dia a dia é controlado pelos coordenadores, ele não vai querer que a tela inicial dele seja essa de controle total."* Antes, a aba inicial era `'dia'` para todo cargo, escrita em dois lugares; agora nasce vazia e cai na **primeira aba do cargo** — uma regra a menos, e não uma a mais. **Barras, e não pizza, apesar de ele ter pedido pizza:** oito fatias vizinhas de tamanho parecido são um borrão, e a pergunta dele é comparar. A rosca ficou onde é verdade — duas fatias, um mesmo total. **A primeira cor deste sistema que não é estado:** verde numa barra alta diria *"esta casa está bem"*, um juízo que ninguém assinou; o gráfico tem tinta própria, validada nos dois temas contra as superfícies reais da folha. **E ao construir apareceu outro achado:** vinte e seis tabelas — de 112, na época — não estavam declaradas em manifesto nenhum — `hospitalization`, `person_contact`, `person_credential`, `shift_assignment` —, e por isso o conferidor de fronteiras entre partições **não as enxergava**. Um quarto do esquema fora da única regra que guarda as partições, sem nada quebrar. Declaradas, e com conferidor novo nas duas direções |
| 121 | **O período da casa — *"uma ata geral de toda semana"*, com o período livre.** Resposta da Fundação em 15/09 à pergunta R1 do roteiro: *"acompanhamento semanal é um bom caminho: ver como foi a casa toda aquela semana, tipo uma ata geral de toda semana, tanto manhã quanto noite"*, e o recorte escolhido por quem lê — *"se é um dia, dois, três, uma semana, um mês, seis meses […] esse controle tem que ser livre para eles poderem brincar ali dentro"*. Não é o painel do Gestor (1280): lá o leitor é o chefe das oito casas e a pergunta é *"como estão as oito"*; **aqui o leitor responde por vinte crianças e a pergunta é "como foi a nossa semana"** — e essa não se responde com número nenhum sem o que foi escrito ao lado. Três funções: os números do período, *"quem não está comendo o quê"* criança por criança, e o que aconteceu em texto. **A parte boa vem primeiro, e isso é a frase dele:** *"as observações que os educadores botam têm que ser ponderadas para ser trazido coisas boas e negativas"* — conquistas, memórias e evolução escolar abrem o relatório, antes de ocorrência e episódio. Um resumo que abre pela lista de falhas ensina a equipe a ler a própria semana assim, e a criança some dele. **Texto de acesso restrito NÃO entra**, e não por permissão — os quatro cargos que abrem são o círculo estreito que ele desenhou: é que este documento tem folha, e folha se imprime, se anexa e se esquece em cima de uma mesa. A ocorrência restrita sai como CONTAGEM, com a frase que manda o leitor à tela onde cada abertura fica registrada. **O único número comparado é o de doses** — *"aumento de medicamentos"* foi o pedido —, e a comparação é da casa consigo mesma, no período anterior de igual duração; nunca com outra casa, e sem dividir um pelo outro. **E o `npm run prototipo` morreu de "Killed" no meio disto:** dois níveis de recursão dentro do `responder` do servidor de mentira — nove mil linhas — levaram o transformador a 5,7 GB. O sintoma era memória; a causa era desenho, e o conserto foi o tratador em função própria, como o `responderImpacto` já era pelo mesmo motivo |
| 122 | **O relato da convivência familiar — a porta que não fecha, e uma correção da Fundação.** A resposta de 15/09 pedia um acompanhamento que *"fica aberto para ser preenchido por algum educador depois de uma semana"*, e eu ia construir isso como **pendência com prazo**. Em 16/09 ele voltou: *"acho mais fácil não dar um prazo, mas deixar em aberto para ser registrado quando de fato tivermos uma informação. Assim, quando o jovem sair para a visita em casa, se abre essa pergunta para ser respondida depois — dessa forma não haverá uma pressão para arrancar a informação da criança. Mas isso pode ser registrado quantas vezes for necessário, por qualquer educador, tudo ficando no perfil do jovem."* **A correção dele é melhor que o meu desenho, e por um motivo que vale escrever:** uma pendência de sete dias vira, na prática, cobrança sobre o educador — e o educador só tem uma forma de baixar uma cobrança dessas, que é perguntar de novo para a criança. O campo com prazo transformaria o adolescente que voltou calado numa tarefa vencida. **O que isso impôs ao código:** `family_stay_note` é tabela de LINHAS e não coluna em `family_stay` (uma coluna só aceita a última versão, e a última versão apaga a primeira — o que ela contou na terça não substitui o que se observou no domingo: soma); não existe `status`, `prazo` nem quem feche, e o teste reprova se algum aparecer; **não há conferência de cargo** — quem alcança a casa escreve, porque a criança conta para quem ela confia, e quem ela confia quase nunca é quem tem o cargo mais alto; e a porta abre na **SAÍDA**, não no retorno, então dá para registrar o telefonema de sábado. `UPDATE` e `DELETE` revogados: escreveu errado, escreve de novo. **O único aviso do sistema aqui** é o de *"houve alteração"*, opcional e desmarcado por padrão — se todo relato avisasse, a equipe aprenderia a ignorar o sino, e aí o aviso que importa some junto. Ele sai pelo BARRAMENTO e não de dentro da função: `people` não pode depender de `notifications`, que é removível |
| 123 | **A escala como ele descreveu: quem monta, a cor, e a substituição num gesto.** Em 15/09 ele descreveu a escala que quer, e **a maior parte já existia** — lançamento por data e turno, repetição de padrão, preparação com meses de antecedência, retirada que some do turno na hora, nada apagado. Antes de construir eu MEDI a diferença (§9, Grupo 2.5), e ela eram quatro coisas; esta fase fecha três. **(1) Quem monta:** entram a equipe técnica e o Líder Diurno — *"pela equipe técnica, o coordenador ou o educador líder"* —, que são exatamente quem está na casa quando a escala precisa mudar: o Líder Diurno é quem descobre às 6h50 que alguém não veio. A RLS mudou junto com a função, e não só a função: mexer numa só deixaria a porta do banco aberta por um lado e fechada por outro. **(2) A cor:** `app_user.line_color` existe desde a 0990, é escolhida pela pessoa, não repete na casa — e era usada **só na ATA**. Agora a escala a carrega e a desenha na borda da linha, com o nome escrito ao lado, sempre: a folha da parede sai em preto e branco na impressora da casa. O hash que decide o tom automático saiu da tela da ATA e foi para `rotulos.ts`, porque uma segunda cópia faria a mesma educadora sair de um tom na ATA e de outro na escala — é a lição do mapa `VINCULO`. **(3) Substituir num gesto:** eram dois atos, e entre um e outro o turno ficava vazio na tela de quem estivesse olhando; pior, os dois não se sabiam parentes, e três meses depois a escala mostrava uma revogação e uma escalação sem relação nenhuma. `app_substituir_no_plantao` faz os dois numa transação, **com a pessoa nova entrando ANTES de a antiga sair** — se ela já estivesse no turno, o erro estoura com a casa ainda intacta. *"Deixar a menos" continua existindo*: o botão Retirar não saiu do lado, porque uma casa pode mesmo passar o turno com uma pessoa a menos. **A quarta não foi feita, e a razão está escrita na migração:** *"a gente não vai deduzir a escala"* — retirar a dedução deixa a passagem de plantão sem ninguém para assinar no primeiro dia de uso, com a escala real ainda não digitada. É consequência que a Fundação precisa escolher (§4.5). **E o teste da própria fase pegou um defeito:** a recusa "esta pessoa já está escalada neste turno" subia CRUA, em inglês de Postgres, na tela de quem monta a escala às 6h50 — o índice sempre existiu, mas até aqui nenhum chamador humano batia nele, porque `app_escalar` trata o conflito por dentro |
| 124 | **Várias fotos numa vivência, e o baixar no dossiê.** Dois dos três pedidos que a equipe fez e a Fundação repassou em 15/09 (§9, Grupo 2.5) — e os dois eram diferenças pequenas, o que não quer dizer pouca coisa. **(1) As fotos:** o álbum já aceitava fotos sem limite, mas não mais de uma **da mesma vivência** — `memory_record` guardava um `storage_key`, e a educadora que voltava da festa com seis fotos registrava seis vivências: seis vezes a mesma data, seis vezes a mesma descrição, e o álbum da criança contando a festa seis vezes. A saída errada seria `storage_key_2`, `storage_key_3`; a certa é dizer o que é verdade — **uma vivência é um acontecimento, e um acontecimento tem quantas fotos tiver**. As que já existiam **mudaram de lugar** para `memory_photo`, e as colunas antigas ficaram como origem histórica, com um `COMMENT` dizendo que não são mais lidas: guardar o mesmo fato em dois lugares é como duas versões da verdade começam, e um teste confere que elas nascem nulas. **A autorização de imagem continua POR FOTO** — a festa pode ter uma foto com uma criança de outra casa, e a autorização dela é outra conversa —, e a vivência só aparece autorizada quando todas as fotos dela estão. A `position` guarda a ordem da escolha: sem ela, seis fotos saem embaralhadas a cada consulta e a primeira deixa de ser a primeira. E o envio tem teto de doze, que **não é limite do álbum**: é o tamanho de um envio que cabe numa conexão de casa, e a recusa diz o que fazer no lugar. **(2) O baixar:** a folha do dossiê abria a prévia e não oferecia baixar — o botão existe na biblioteca de anexos desde a fase 47 e é usado em quatro telas; faltava justamente onde a equipe pediu. Ele passa por **rota própria, que registra**: salvar no navegador os bytes que a prévia já tem funcionaria e não deixaria linha nenhuma. Abrir é `document.open` desde a 47; sair com o arquivo é `document.download`, e é o que alguém vai querer rastrear no dia em que uma certidão aparecer onde não devia. A conferência do sha vale para os dois: **um arquivo trocado por baixo não sai do sistema nem para a tela, nem para o disco de ninguém** |
| 125 | **O que é da criança chega ao dossiê dela.** O terceiro pedido do Grupo 2.5, e o mais fundo, porque a Fundação tirou dele uma regra para o sistema inteiro: *"se a enfermagem já faz isso cair no perfil da criança, todos os outros lugares onde a gente preenche […] têm que ir individual para cada um no seu registro"*. **O defeito, medido:** a receita digitalizada vive em `prescription_document`, presa à prescrição, na tela de Saúde; o anexo do diário de internação vive em `hospitalization_note`. **Nenhuma das duas cria linha em `document`** — e o dossiê só lê `document`. O dado não estava perdido: estava guardado, com autor e hora, na tela onde nasceu. Faltava ele **chegar onde a criança é procurada**. **O espelho** (`app_espelhar_no_dossie`) cria a linha em `document` apontando para o **mesmo objeto guardado** — mesmo `storage_key`, mesmo sha: não há cópia do arquivo, porque duas cópias divergem no dia em que alguém substituir uma delas e a segunda continua parecendo verdadeira. É **idempotente por `mirror_of`**, e sem isso cada reprocessamento — uma fila offline reenviada, um clique duplo no fim de um turno de doze horas — encheria a pasta da criança de receitas repetidas que ninguém distingue. **Ele chega conferido, e isto é decisão escrita:** o rito do aceite é *"eu olhei e digo que é este documento, desta criança, e que está legível"*, e quem anexou à prescrição fez exatamente isso — o *"é desta criança"* está garantido pela estrutura, porque a prescrição já é de uma criança nomeada. Deixá-lo aguardando conferência faria o contador de *"falta conferir"* da casa subir sozinho a cada prescrição, e contador que sobe sozinho é contador que a equipe aprende a ignorar — e aí o documento que **realmente** falta conferir some no meio. **Só quando há arquivo:** a receita pode ser anexada como referência (*"está na pasta tal do Drive"*), e um espelho sem arquivo seria um documento no dossiê que não abre. **A bula, que não existia em lugar nenhum**, entra pela mesma porta — `prescription_document.kind` —, e na mesma tabela porque é o mesmo fato: um papel digitalizado preso a uma prescrição. Uma tabela idêntica com outro nome seria a mesma coisa escrita duas vezes, e a segunda esqueceria a correção que a primeira recebesse. Ela segue a política restrita da receita por uma razão prática: **o sigilo não está no papel, está no vínculo** — saber QUE bula alguém guardou é saber qual remédio a criança toma. As receitas **já guardadas** são espelhadas na migração, senão a casa abriria a pasta no dia seguinte sem entender por que a receita de ontem não está lá. E a tela mostrou um defeito que a fase descobriu: o dossiê desenhava **só as vagas da lista de obrigatórios**, então a bula e o laudo — que não preenchem vaga nenhuma — chegavam e ficavam **invisíveis**; o servidor já os devolvia em `avulsos`, e faltava alguém desenhá-los. Inventar vaga para eles seria pior: vaga de checklist é cobrança, e a casa passaria a ver *"falta a bula"* de uma criança que não toma remédio nenhum |
| 126 | **A suíte que só era verde de dia.** Ao retomar o trabalho noutra conversa, a suíte inteira reprovava — e cada suíte, sozinha, passava. Três causas, todas em DADO DE TESTE e nenhuma no sistema: dois vazamentos de fixture que **se cancelavam** (um deixava uma criança a mais na casa, o outro tirava o Theo do seed, e a conta fechava por coincidência), e o seed das prescrições usando `CURRENT_DATE` — o dia do SERVIDOR —, que depois das 21h em Porto Alegre semeava o dia seguinte e deixava o dia de hoje sem dose nenhuma |
| 127 | **A chamada fecha quando alguém da casa está fora dela.** A educadora das 22h tinha uma casa de vinte crianças, uma delas no hospital, e nenhuma saída: marcar era impossível, e fechar também. **Quem a chamada cobra estava escrito em QUATRO lugares**, e só a tela sabia que a criança pode não estar na casa — `app_bulk_check` (0780), `app_confirm_check` e `app_check_missing` (0440) nasceram antes de a internação (0890) e a convivência familiar (1010) existirem, e ninguém voltou para lhes contar. As duas metades do defeito: a conferência de mesa **gravava "normal" para a criança que estava no HOSPITAL** — um fato inventado sobre uma criança, e silencioso, porque a tela dizia `faltam: 0` —, e o fechamento **cobrava pelo nome** quem a tela se recusava a listar. A correção não repete a regra em três lugares: `app_efetivo_da_chamada` (1350) passa a ser a resposta única para "de quem esta chamada trata", e regra nova de presença — escola em turno integral, acampamento, hospital-dia — se escreve uma vez, lá dentro. **E POR DIA, não por "agora":** a chamada de ontem, reaberta hoje para correção, precisa saber como a casa estava ontem; as duas funções de presença já respondiam por dia e estavam sendo chamadas SEM dia. **O teste veio primeiro**, e era o que faltava: `quem-a-chamada-cobra.e2e.spec.ts`, cinco testes, e medida sem a correção ela reprova — o lote marca 20 onde a tela mostra 19. *O que o documento afirmava e não era verdade: **nenhuma suíte guardava este defeito.** `hospitalization` e `family_stay` chegam vazias do seed, então nenhuma encontrava alguém fora da casa; as "3 falhas em `conferencia-de-mesa`" eram o eco de um rascunho que morava em `backend/test/` e deixava uma internação aberta no banco compartilhado. O defeito era real; a prova de que ele existia, não. Por isso a suíte nova **fecha o que abre**, com rede de segurança no `afterAll`* |
| 128 | **O que se escreveu sobre a criança, e o que este papel não pode abrir.** `statement.person_id` era gravado desde a 0300 e **nunca lido por pessoa**: a varredura de 15/09 o achou, e o §9 o manteve fechado **de propósito**, porque listar por criança tudo o que se escreveu SOBRE ela é exatamente a narrativa que o §26.2 protege atrás de finalidade declarada. A resposta chegou em 20/09 e é de uma linha — **só a contagem** —, e ela desenha a fase inteira: **quem alcança lê; quem não alcança recebe um NÚMERO**, nem data, nem autor, nem trecho. Vale o mesmo precedente do dossiê: *"o que este papel não pode ver aparece como contagem, não some"*, porque esconder que existem faria a equipe procurar noutro lugar. **A regra de quem lê passou a morar num lugar só** (`app_pode_ler_relato`), com dois leitores — a policy, que decide quais linhas existem, e a contagem, que conta as que não existem para quem pergunta. Foi a lição da 127 aplicada antes de doer: a regra já estava escrita duas vezes (a 0300 a criou, a 0730 a reescreveu inteira só para acrescentar dois cargos) e esta fase precisaria de uma terceira cópia. **A contagem é frase, não selo:** *"Existe 1 relato em área restrita sobre esta criança"* é informação; um `2` vermelho ao lado do nome de uma criança de doze anos começa a parecer nota de comportamento (regra 3). E a resposta **não soma nada** além disso — nem relatos por mês, nem por autor —, guardado pela FORMA da resposta. *No caminho, dois achados que não são desta fase e ficaram anotados no §9: a tela de Educação **inventa a própria lista** em vez de pedir `/nursing/education/kinds`, e a leitura de um documento do dossiê não tem quem a chame. Os dois apareceram porque o `rotas-sem-porta` **deixou de dar porta a quem não tem**: o `temPorta` aceitava que o `:x` de uma chamada casasse com uma PALAVRA da rota, e uma chamada nova desta fase revelou o defeito declarando que a leitura excepcional tinha ganhado tela — ela não tinha* |
| 129 | **A escala não se deduz.** Decisão da Fundação reafirmada em 20/09 depois de eu levantar a consequência: *"não cabe a nós deduzir."* O que saiu: quando a escala do dia não tinha ninguém, a `0960` caía para a escala SEMANAL e, não achando, para o **vínculo da casa** — e cobrava a passagem de todo educador vinculado, **de folga ou não**. Era o defeito que a `0420` existiu para corrigir, sobrevivendo com nome novo: a ATA fechava "com pendência" nomeando quem não estava lá. Agora a escala é a única fonte, e **sem escala lançada ninguém é nomeado** — a tela diz em vermelho que ninguém a lançou, que é pendência da CASA e não de uma pessoa. **O que isto NÃO muda, e é o que segura a educadora das 23h:** assinar nunca dependeu da escala e continua não dependendo — há teste disso desde a 0960, *"escala que trava é escala que a casa contorna"*. A escala decide quem é **cobrado**, nunca quem **pode**. **E o buraco que a decisão abre, que esta fase fecha:** sem dedução, `app_missing_handovers` devolve zero num turno sem escala, e a ATA fecharia **limpa** ainda que ninguém tivesse assinado nada — "zero pendências" e "ninguém registrou o turno" passariam a ser a mesma resposta, e o dia em que a casa esquecesse as duas coisas a ATA sairia impecável. O fechamento passou a olhar as duas: alguém cobrado que não assinou, **ou** um turno sem escala e sem nenhuma passagem. A contagem `missing_signatures` continua contando só GENTE, porque é o que ela diz; o outro caso é a casa, e a tela o escreve por extenso. *De passagem, um defeito da 0960 que ninguém tinha visto: ela dizia em comentário que a `fonte` sai na resposta "porque ela muda o que a tela diz", e o serviço **nunca a leu** — da 0960 até agora a tela não pôde distinguir "faltou assinar" de "escala não cadastrada", que era a razão de a coluna existir. E a `work_schedule` perdeu o último leitor: o §9 a listava como morta e a frase estava errada pela metade — a 0960 a lia* |
| 130 | **Os dois achados da 128, consertados — e um deles mudou de lugar em vez de sair.** *(1) A tela de Educação inventava a própria lista:* o servidor oferecia `GET /nursing/education/kinds` com os serviços do prontuário e a tela trazia `Fonoaudiologia` e `Psicopedagogia` **escritos no HTML**, em `<option>`. Era a §12.2 ao contrário — *"a tela não inventa a sua lista"* —, e o dia em que a Fundação acrescentasse um serviço o servidor saberia e a tela não. Agora a lista vem do servidor, e **quando ela não chega a tela DIZ isso** em vez de oferecer uma escrita à mão que pode já estar diferente. *(2) A rota curta do dossiê SAIU:* `GET /people/:id/documents/:docId` era restolho de um plano que não aconteceu — devolvia metadado, anunciava `download: { pronto: false, motivo: 'Armazenamento de objetos entra na Fase 3' }` quando o baixar já havia chegado na fase 124 por outra rota, e **registrava `document.open` sem nada ser aberto**. Nenhuma tela a chamava, e o servidor de mentira nem a atendia. **O que fez a decisão ser "sai" e não "ganha uso"** foi ela ser o sujeito do cenário #24, que prova a fronteira mais importante do dossiê: o educador levando 404 no documento judicial, idêntico a inexistente. Medi antes de remover — o `/file`, que é por onde a tela passa, segura a MESMA fronteira —, e o cenário mudou de rota. **Fronteira provada em rota que ninguém abre é fronteira que ninguém confere.** *E o cenário ficou mais honesto: o documento de saúde do seed não tem bytes, e o `/file` recusa por FALTA DE ARQUIVO antes de chegar à política — ele passaria por motivo errado. Agora anexa um documento com arquivo pela via normal da tela, e só então cobra a fronteira.* **A lista de exceções do `rotas-sem-porta` voltou de 16 para 14 sem que nenhuma linha fosse afrouxada**, que é o único jeito honesto de ela encolher. *Fica um terceiro achado, anotado e não construído: o `kinds` oferece também os **modos** (presencial, online) e a tela não tem esse campo. Campo que ninguém pediu é campo que ninguém preenche* |
| 131 | **O compromisso passou a olhar a escala que a casa lança — e eu corrigi um erro meu de ontem.** A fase 129 tirou a dedução de escala da passagem de plantão. **Ela não alcançou a tela de marcar compromisso**, e ali o efeito era pior porque silencioso: `app_staff_for_commitment` lia a `work_schedule` — a escala SEMANAL, do desenho anterior à escala por data —, e **nenhuma casa nunca a preencheu**. A tela dizia *"(fora da escala deste horário)"* em TODO nome, para sempre. A `0610` existiu para esse aviso não aparecer em todo nome e acertou a metade que dava para acertar na época; o que ela não podia saber é que a outra frase — *"esta casa não registrou a escala"* — ia virar permanente. Agora a pergunta é feita à `shift_assignment`, e **o sinal distingue pessoas**: medido no protótipo, dois nomes sem o aviso e quatro com ele. *A assinatura da função passou de dia-da-semana para DATA, e o serviço perdeu um `new Date(...).getUTCDay()` que só existia para alimentar a tabela errada — de passagem, ele calculava o dia da semana em UTC a partir de um meio-dia fixo, e truque que segura defeito é defeito esperando mudar de lugar.* **E A CORREÇÃO DE UM ERRO MEU:** a 1370 pôs na `work_schedule` um `COMMENT` dizendo *"MORTA desde a 1370"*, e era falso — eu havia procurado os leitores dela só nas migrações do módulo em que estava mexendo. **Comentário errado no banco é pior do que comentário nenhum:** quem abrir a tabela amanhã acredita nele. O §9 dizia "zero leitura" desde 15/09, e a frase estava errada por dois leitores; a 129 corrigiu metade e escreveu a outra metade errada. **Agora a afirmação é conferível pelo CATÁLOGO**, e não por leitura minha: um teste novo cobra que nenhuma função nomeie tabela declarada MORTA, lendo o `pg_get_functiondef` — porque `CREATE OR REPLACE` espalha a verdade por vários arquivos e a única cópia que vale é a que o banco executa. *Provei que ele pega: com uma função de teste lendo a tabela, a consulta a acha.* **E o servidor de mentira estava errado no mesmo lugar, nos dois sentidos da regra 14:** ele inventava "das 7h às 19h, de segunda a sexta" — uma escala que o servidor de verdade nunca teria —, e a demonstração escondia o defeito em vez de mostrá-lo. Agora os dois olham a escala por data, e o protótipo mostra os DOIS BURACOS que ela tem de propósito |
| 132 | **O remédio "se necessário" passou a ter onde ficar — e era o da madrugada.** A prescrição `quando_necessario` existe desde a 0200, com a condição de uso escrita, e SAI na tela de Saúde e na folha da parede marcada `s/n`. **O que não existia era jeito de registrar que ela foi dada:** `app_generate_doses` junta `medication_schedule`, e prescrição sem horário não gera dose nenhuma; a única porta era a confirmação de uma dose QUE JÁ EXISTE. As colunas `prn_reason` e `prn_outcome` foram criadas na 0200 para exatamente isto e ficaram sem um `INSERT` e sem um `SELECT` em todo o repositório. **O efeito na casa, e é por isso que a fase existe:** o remédio "se necessário" é o que o educador dá às 2h da manhã, sozinho, quando a criança acorda com febre — ele era dado e não ficava em lugar nenhum; a Enfermagem chegava às 9h sem saber que houve, o armário mostrava a caixa chegando e nenhuma saindo (a baixa só dispara na confirmação de uma dose que não nascia), e a decisão que o §9 diz que a Enfermagem toma com este registro — *"se aquilo vira prescrição"* — era tomada sem dado. **As guardas são as MESMAS da confirmação de dose**, e não outras: casa no alcance, protocolo do período, e a exceção `nurse_only` por medicamento valendo igual — um caminho novo com guardas próprias seria a porta por onde a decisão de 08/09 deixaria de valer. **O motivo é obrigatório com dez caracteres**, o mesmo piso do relato: *"febre"* não diz à Enfermagem das 9h o que ela precisa para decidir; a condição diz quando se PODE dar, o motivo diz o que aconteceu naquela noite. **O desfecho se escreve depois, sem prazo e sem pendência** — é a correção que a Fundação fez em 16/09 sobre o relato da convivência, e vale ainda mais aqui: cobrança com prazo sobre quem cuidou da criança de madrugada tem uma só forma de ser baixada, e não é a boa. Escrito UMA vez, porque a primeira observação é justamente a que a Enfermagem compara. **A tela é NO DIA, e não na de Saúde**, porque quem dá a dose das 2h é o educador — e o educador não alcança a tela de Saúde (§7); e fica DEPOIS da linha do tempo, não dentro dela, porque prescrição "se necessário" não é dose marcada e tela cheia de pendência impossível é tela que a equipe aprende a não olhar. **E o servidor de mentira mostrava justamente essa pendência impossível:** havia lá uma dose `quando_necessario` "Aguardando confirmação", que o servidor de verdade nunca produz — a demonstração ensinava o contrário do sistema (regra 14). Agora ela é o que de fato existe: a dose que o educador deu às 2h, com o motivo escrito, esperando só o desfecho. *O `rotas-sem-porta` acusou as duas rotas novas por falta de tela, e a resposta foi construir a tela, não abrir exceção.* **E o guarda das tabelas MORTAS ficou honesto:** ele olhava só o `pg_proc`, e função não é o único lugar de onde uma tabela é lida — agora ele olha também as políticas de RLS, as visões e o TypeScript, que é por onde a `medication_authorization` sobreviveu à varredura de ontem |
| 133 | **Quem levou a criança na consulta passou a caber na evolução — e uma coluna morta foi declarada morta.** Duas pontas dormentes fechadas, e as duas eram do mesmo tipo: campo previsto no papel que nunca ganhou nem escrita nem leitura. **(1) `health_evolution.companion_name`**, criada na 0530 com o comentário *"quem acompanhou, como no papel"*. Ela **não é duplicata do `accompanied_by`**: a política da 0210 exige `accompanied_by = app_current_user()`, então esse campo é, por construção, **quem enviou a evolução**. Quem LEVOU a criança muitas vezes não é usuário do sistema — é o motorista da Fundação, é a tia autorizada, é o educador de outra casa que estava com o carro —, e o nome dessa pessoa não tinha para onde ir: a equipe o escrevia no meio das observações, onde ninguém procura seis meses depois, quando a pergunta é *"quem estava com ele quando o médico falou isso?"*. **A pergunta na tela é um BOTÃO, não um campo** — nasce em "Fui eu", que é o caso comum, e o nome só aparece quando foi outra pessoa: perguntar sempre faria a Enfermagem digitar o próprio nome vinte vezes por semana, e campo que se preenche por obrigação vira campo preenchido de qualquer jeito. Ele **não é seletor de pessoa do sistema**, de propósito: transformar o motorista num usuário para caber num `uuid` seria criar conta para quem não usa o sistema — e conta que existe é conta que alguém empresta. E vem **ao lado** de quem escreveu, nunca no lugar: quem levou e quem responde pelo que está escrito são duas perguntas, e a Enfermagem que tria precisa das duas. *A assinatura do `app_submit_evolution` mudou, então a função foi DERRUBADA e recriada — acrescentar parâmetro num `CREATE OR REPLACE` cria uma SEGUNDA função com o mesmo nome, e aí a chamada passa a depender de qual delas o Postgres escolhe; e o parâmetro novo entrou no FIM da lista, porque parâmetro no meio reordena os posicionais de quem chama e o erro disso é silencioso.* **(2) `handover_receipt.opened_handover` foi declarada MORTA, e não apagada.** Medida sobre o repositório inteiro: nenhum `INSERT` a nomeia, nenhum `SELECT` a lê, e o trigger da tabela proíbe `UPDATE` — logo ela é `true` em toda linha que existe e em toda que vier. **Coluna que só tem um valor não informa nada, e pior: convida à conclusão errada**, porque quem abrir a tabela daqui a um ano vai ler *"abriu a passagem: sim"* para todo mundo e acreditar que o sistema confere isso. Quem responde *"a pessoa leu a orientação?"* é o `read_guidance`, que nasce `false` e é escolha de quem recebe o plantão. Não foi apagada porque `DROP COLUMN` é migração destrutiva e nada se apaga de passagem — **o que mudou é que a afirmação passou a ser conferível**: o guarda do `arquivo-tem-saida.spec.ts` ganhou um irmão para COLUNAS declaradas MORTAS, e ele reprova se alguém ligar um leitor sem tirar o comentário. *Medido: a mesma varredura acha os três leitores do `read_guidance` e nenhum do `opened_handover` — é o contrário do que aconteceu com a `work_schedule`, que passou meses com um comentário errado porque ninguém tinha como cobrar a frase.* **Sobra UMA ponta dormente**, a `medication_authorization`, e ela é dormência por decisão escrita (§8.6), não por esquecimento |
| 134 | **A técnica passou a ter de onde escolher as fontes do acompanhamento.** A resposta §10.7 de 20/09 foi **as três numa lista só** — linha do tempo, ocorrências e evoluções de saúde do período —, com filtro por tipo. O que faltava para ela virar tela era a lista: o `POST /followups/:id/sources` existe desde a migração **0490** e **nunca teve quem o chamasse**, porque pedia `entidade` e `entityId` digitados à mão, que ninguém tem. O acompanhamento ia sendo escrito sem referência nenhuma ao original — e a referência é a coisa inteira que a `followup_source` existe para guardar. **Uma lista só, e não três:** três listas obrigariam quem escreve a lembrar de visitar as três; uma lista ordenada por data é a semana da criança na ordem em que ela aconteceu. **O recorte é o período DO ACOMPANHAMENTO, não o de hoje** — um acompanhamento de agosto aberto em setembro precisa das fontes de agosto. **E o conteúdo da ocorrência restrita NÃO sai por aqui**, só a referência com data e autor: é o precedente da fase 121, e a razão é a mesma — este documento vira folha, e folha se imprime, se anexa e se esquece em cima de uma mesa. Quem precisa do texto o lê na tela da ocorrência, onde cada abertura fica registrada; e vê aqui que ela existe, que é o bastante para decidir referenciá-la. *Esconder que existe faria a técnica procurar noutro lugar.* Cada origem é opcional por `to_regclass`, como o painel: remover o módulo dono tira aquela origem da lista em vez de derrubar a tela. **E dois conferidores me pegaram no caminho, os dois com razão:** declarei `activities` no `dependeDoEsquemaDe` do `reports` por causa de uma consulta em TypeScript, e essa declaração é sobre tabela usada no SQL das MIGRAÇÕES — o conferidor de fronteiras cobrou e a declaração saiu; e o `rotas-sem-porta` acusou a exceção do `POST`, que existia dizendo *"espera a decisão §7.7"* — a decisão chegou, a tela existe, a exceção saiu. *A suíte nova também ensinou uma coisa sobre teste: `incident` tem trigger que PROÍBE `DELETE`, e ocorrência não se apaga — então a fixture dela é idempotente, criada uma vez e reaproveitada por marcador, e o período do acompanhamento é ancorado NELA em vez de no relógio. Criar uma ocorrência por execução encheria o banco compartilhado e faria o verde de outra suíte depender de quantas vezes esta rodou* |
| 135 | **A data passou a ser uma conta só — e uma tela mostrava o prazo um dia mais cedo.** Fui fechar as pendências e o achado anotado na 134 (*"a data está escrita em oito telas"*) era maior e pior do que eu havia escrito: eram **TREZE** cópias, e elas **não eram iguais**. **O defeito, medido e provado:** a cópia de `Ocorrencias.tsx` fazia `new Date(iso)` sem ancorar a hora, e o `deadline` da ocorrência é `date` no banco — dia puro nasce à meia-noite **UTC**, que em Porto Alegre é 21h do dia ANTERIOR. Então *"Pendência até 30/09"* aparecia na tela como **29/09**, e um prazo de **01/01 aparecia como 31/12**, com o ano errado. **Um dia a menos em toda pendência de ocorrência, desde sempre.** Outras duas cópias formatavam **sem `timeZone`**, isto é, no fuso de quem abre a página, e uma montava o meio-dia **sem informar o deslocamento**, o que dá no mesmo. *Ninguém desconfiaria olhando: as treze devolviam uma data com cara de certa.* Agora há **uma** conta, no `rotulos.ts`, com o meio-dia da instituição ancorado por extenso e o `timeZone` declarado — e ela aceita dia puro e instante, porque cortar a string era outra forma de perder o fuso. A versão curta (sem o ano) fica para a grade da escala, onde a semana cabe numa linha. **E há teste**: `a-data-numa-conta-so.spec.ts` prega os casos que quebravam — o prazo de 30/09, a virada do ano, as 22h de Porto Alegre — e cobra que **nenhuma tela declare a sua própria conta**. *Medido contra o commit anterior: o conferidor acha as treze.* É a lição do mapa `VINCULO` e do hash da cor de autor (fase 123) aplicada onde ela já tinha custado: **correção numa cópia não alcança as outras.** **E uma correção minha, sobre o que eu havia relatado:** eu disse que havia deixado duas ocorrências fictícias no banco de desenvolvimento e que o conserto seria recriar o banco. **Medi, e era falso** — o `globalSetup` do Jest derruba o schema e recria o banco do zero antes de CADA execução, então elas já não estavam lá. O comentário que eu havia escrito na fixture da suíte de fontes (*"dez execuções deixariam vinte ocorrências"*) estava errado pela mesma razão, e foi reescrito: comentário errado é pior do que comentário nenhum. O que continua verdade é a isolação DENTRO de uma execução, e é por isso que o `afterAll` apaga o que pode apagar. *Também medido: o prazo de triagem da Enfermagem, que o §9 dizia que "ainda não tem valor", **já é parâmetro** (`NURSING_TRIAGE_SLA_HOURS`, 24h de padrão) — o que falta é a Fundação dizer se 24h é o prazo dela* |
| 136 | **O Gestor Geral passou a escolher qual relato restrito abrir — uma porta por relato.** A decisão de 21/09 é de quatro palavras: *"gestor abrir o que quiser"*. Era a metade que faltava do §10.6: a resposta de 20/09 (**só a contagem**) virou a fase 128, e abriu uma pergunta nova — **com só a contagem ele não tem por onde escolher**. Os dois caminhos eram um botão que abrisse os N de uma vez, ou N portas opacas. A Fundação escolheu a segunda, que é a que expõe menos: **cada abertura é um ato, com a sua própria finalidade escrita e o seu próprio registro.** Um botão que abrisse os três de uma vez faria uma finalidade valer por três narrativas, e quem lesse a auditoria depois não saberia dizer de qual delas ele precisava. **A porta devolve número de ordem e identificador, e nada mais** — nem data, nem autor, nem contexto, nem a primeira linha; o identificador é o endereço da porta, e a porta continua sendo a `app_read_statement`, que exige finalidade de quinze caracteres e **registra antes de devolver o conteúdo**. **A ordem sai do IDENTIFICADOR, não da data**, e esta é a parte pensada: ordenar por data faria o "relato 1" ser sempre o mais antigo, e aí a lista opaca deixaria de ser opaca — ele saberia a cronologia dos relatos sobre a criança sem abrir nenhum, e **cronologia já é narrativa**. Para a equipe técnica, a coordenação e o líder a lista volta **vazia**, porque elas já leem o relato na lista normal: oferecer-lhes um botão de "abrir excepcionalmente" transformaria leitura de rotina em ato excepcional, que é o contrário do que o §26.2 protege. *A rota existia desde a migração 0300 e nunca teve quem a chamasse — a exceção do `rotas-sem-porta` caiu, e as rotas sem porta foram de 13 para 12.* **E o protótipo mostrava a porta sem mostrar a ESCOLHA:** havia um só relato restrito sobre o Kauã, então o caso que a decisão desenha — abrir um, ler, parar quando achar — nascia invisível no único arquivo que o Marcelo abre (§6.19 pela sexta vez). Agora há dois, de autores e dias diferentes, e o ensaio percorre a escolha inteira: a porta opaca, a finalidade curta recusada, o relato aberto com a finalidade escrita ao lado, **e as outras portas continuando fechadas** |
| 137 | **O conceito educacional do bimestre — o lugar de onde "boas notas" pode sair sem virar nota.** Duas respostas se juntaram aqui: em 20/09 a Fundação disse COMO a métrica pode existir — *"um conceito geral por período, por bimestre, com espaço para o porquê"*, e **não** boletim por disciplina (*"são 20 crianças, quatro vezes por ano, em oito casas, e a métrica que ninguém consegue digitar não existe"*) —, e em 21/09 disse **quem digita**: *"a equipe técnica, coordenador e educador líder"*. É o mesmo trio que monta a escala, e pela mesma razão prática: são os três que estão na casa quando alguém precisa escrever. **O que isto NÃO é, e é a parte que mais importa:** não é nota colada no nome da criança. É estado do ACOMPANHAMENTO num período, e é por isso que **o motivo é obrigatório** — conceito sozinho atravessa meses e vira característica da pessoa, que é o argumento que recusou a pontuação de comportamento (§7) e que fez a exceção da chamada exigir o fato em vez do rótulo. São três estados, e eles descrevem o que a casa faz a seguir: quem acompanha, quem acompanha COM apoio, e quem não está acompanhando — o único que pede providência. *O conjunto dos três é escolha MINHA, escrita na migração para não passar por decisão da Fundação: ela disse "um conceito geral, com espaço para o porquê", e os nomes são a minha leitura do que é contável e digitável em vinte crianças quatro vezes por ano. Trocar é uma linha.* **O bimestre é ESCRITO, não deduzido da data:** o conceito do 3º bimestre pode ser digitado em novembro, quando a escola entregou o retorno atrasado — deduzir gravaria o 4º, que é o mesmo erro que a fase 127 corrigiu na chamada. E **o bimestre que ainda não terminou é recusado**, porque escrevê-lo seria escrever sobre o que não houve. **Corrigir não sobrescreve:** registrar de novo o mesmo período insere outra linha apontando para a anterior, e as duas ficam legíveis, com o nome de quem escreveu cada uma — índice único PARCIAL garante um vigente por período e deixa as versões substituídas na tabela, que são elas que provam que houve correção. **Quem LÊ é quem alcança a criança, o educador de plantão inclusive:** esconder dele o conceito faria a casa ter uma informação sobre a escola que justamente quem senta ao lado na lição de casa não vê. *E uma frase do painel do Gestor deixou de ser verdade no instante em que esta fase entrou: ela dizia "não existe campo de nota, boletim ou conceito". Agora diz que nota continua não existindo, que o conceito existe no perfil, e que **o painel ainda não o conta** — contá-lo é a próxima fase. Deixar o gestor supor que conta seria pior do que dizer que não; e a cobrança do ensaio que guardava a frase antiga foi atualizada junto, senão ela guardaria uma mentira* |
| 138 | **A linha de uma casa na ATA Geral passou a se corrigir, com registro — e o protótipo tinha a folha das oito casas QUEBRADA.** A decisão de 21/09: *"quem corrige a ata é o educador líder, equipe técnica ou coordenador, tudo ficando registrado para esses 3"*. Era o último item do Grupo 2 do §9 — a rota existia e **só o autor da ATA Geral a alcançava, e só enquanto ela fosse rascunho**; depois de assinada, um horário digitado errado às 3h da manhã ficava errado para sempre. **Corrigir não é sobrescrever, e a diferença é o histórico:** o §6 proíbe sobrescrita de registro fechado, e o que ele proíbe é a sobrescrita SEM RASTRO — o sistema já resolveu isso na chamada (0670), guardando por gatilho o que constava antes. Este arquivo é o mesmo desenho: o `INSERT` do histórico é do gatilho, `UPDATE` e `DELETE` são revogados da aplicação (**o passado não se edita nem se apaga**), reenvio idêntico não vira linha de histórico, e **o motivo é obrigatório depois da assinatura** — antes é rascunho, e rascunho se escreve sem justificar. **Três achados no caminho, e os três são de medição, não de opinião.** *(1)* **O Líder Diurno podia corrigir e não podia LER a ATA Geral:** a política de leitura da 0310 não o inclui, então o comando lia `status`, recebia nulo do RLS e concluía "rascunho" — o defeito seria silencioso e ao contrário, ele corrigindo sem o motivo ser exigido. A §10.2 (*"quem lê a ATA Geral de dia"*) continua aberta para os outros cargos; esta fase responde só o que a decisão implica: **quem corrige, lê.** *(2)* **O botão estava no lugar errado:** eu o pus na folha das oito casas, e a tela diz, com estas palavras, que ela *"fica com quem responde pela instituição"* — a coordenação olha a linha da casa dela no **Arquivo**, e é lá que a porta tem de estar. Botão onde a pessoa não passa é botão que não existe. *(3)* **E a folha das oito casas não abria no protótipo, desde sempre:** o casamento de rota do servidor de mentira tinha `if (seg[0] === 'shifts' && seg.length === 2)` e mais nada, então `POST /shifts/general-ata` caía ali — "general-ata" é palavra literal na posição de `:id`; o `find(...)!` devolvia `undefined` e a tela do Líder Noturno Geral mostrava *"Cannot read properties of undefined"* em vez da ATA. **Ninguém viu porque a cobrança do ensaio olhava o TÍTULO**, que aparece também na linha desta casa; passei a cobrar os códigos das oito casas e o defeito apareceu. É a mesma família do achado da fase 128 — casamento de rota que aceita palavra onde espera parâmetro |
| 139 | **O painel do Gestor passou a contar o conceito do bimestre — e a frase da tela está na terceira versão.** A caixa pedida em 09/09/2026 era *"quantas crianças tiveram boas notas"*, e o painel (1280) respondeu com a verdade da época: **nota não existe neste sistema**, e no lugar dela apoio educacional e evoluções escritas — *"duas coisas verdadeiras, em vez de uma estimada"*. A fase 137 criou o conceito por bimestre; esta o conta. **São DUAS caixas, e a segunda é a que importa:** quem está acompanhando o ano, e **quem não está** — porque um painel que mostrasse só quem vai bem ensinaria a olhar para o lado bom, e a criança que precisa de reforço não apareceria em lugar nenhum. **"Acompanha com apoio" NÃO vira caixa**, de propósito: é uma criança que ESTÁ acompanhando, e o apoio já tem a caixa dele desde a 1280 — contá-la aqui faria a mesma criança aparecer em duas caixas que somam coisas diferentes. **A conta é pelo BIMESTRE que encosta na janela, nunca pela data de digitação:** o conceito do 3º bimestre lançado em novembro conta no 3º, e o retorno atrasado da escola é o caso comum. **E só o vigente conta** — somar a versão corrigida faria a criança contar duas vezes, uma pelo que se pensava dela em agosto e outra pelo que se soube em setembro. *A função do painel devolve colunas fixas, então ela foi DERRUBADA e recriada; e o corpo dela foi COPIADO do arquivo da 1280 em vez de redigitado — na primeira tentativa eu o reescrevi de memória e errei um nome de coluna (`m.happened_at`), que o Postgres recusou na hora. Copiar o que já está certo é mais honesto do que confiar na minha lembrança de nove sub-consultas.* **A frase da tela está na terceira versão, e isso é o método funcionando:** a primeira dizia que não existia campo de nota, boletim ou conceito (verdade até a 137); a segunda, que o conceito existia e o painel não o contava (verdade até aqui); agora ela diz o que o painel conta e como conta. **Frase de tela que envelhece é frase que mente**, e a cobrança do ensaio que a guardava foi reescrita junto — senão ela guardaria a mentira. *E um erro meu no teste, que vale anotar: chamei a função de registro pela conexão de DONO e recebi `acolhido_fora_de_escopo`, porque a conexão de dono não tem `app.user_id` e o RLS não sabe quem pergunta. O caminho certo é a rota — e teste que escreve por fora da rota testa uma coisa que ninguém faz* |
| 140 | **A varredura virou script, e achou um 500 que a tela causava todo dia.** A varredura de pontas da fase 106 foi feita À MÃO, uma vez — e desde então entraram outras vinte e sete sem ninguém refazer a conta. Agora é o `scripts/varredura-de-pontas.mjs`: **1352 colunas, 539 nomes distintos**, conferidos contra as funções do banco, as políticas de RLS, as visões e o TypeScript inteiro. *Ele não é teste, e é decisão: o resultado precisa de julgamento — `synced_at` existe para o dia em que a fila falhar, e um teste que reprovasse por isso seria desligado na primeira pressa.* Devolveu CINCO candidatos, e conferidos um a um eram TRÊS coisas diferentes. **(1) O que faltava ligar:** `behavior_before` e `behavior_after`, as quatro opções do modelo de papel da Fundação, paradas desde a 0530. Elas **não** são duplicata dos `state_*`, que são texto livre — são marcação FECHADA para a Enfermagem COMPARAR dois momentos, que é o que texto livre não deixa fazer. **E não são contadas em painel nenhum, de propósito:** quatro opções sobre como a criança estava são exatamente o material de que se faz pontuação de comportamento, e o §6 proíbe. Ligada também a `prescription.prescribed_on` — a data do papel do médico, que não é `starts_on`: uma receita escrita no dia 10 e digitada no 12 gravava só o 12, e a Enfermagem perdia que a receita já tinha dois dias. **(2) Duas duplicatas, declaradas MORTAS:** `trip_incidents` é a mesma coisa que `transport_notes` (a usada), e `reconsult_on` a mesma que `return_deadline` — esta última criada com uma premissa errada, porque a 0530 disse *"o sistema tinha prazo de retorno e o papel marca a data"* e o `return_deadline` **já era `date`**. Não se apaga: `DROP COLUMN` é destrutivo, e o guarda do catálogo passa a cobrar que ninguém volte a lê-las. **(3) E o que a varredura não procurava, mas revelou: a folha da Evolução tinha a lista de tipos escrita à mão, e ela DISCORDAVA DO BANCO.** A tela oferecia `vacina`, que o `encounter_kind` não tem — **medido: 500, "Internal server error", para quem registrasse uma vacina** —, e o enum tinha `emergencia` e `terapia`, que a tela nunca ofereceu: dois tipos de atendimento sem como registrar. Agora a lista vem de `GET /nursing/evolutions/options`, que **lê o enum**: lista daqui empata com a de lá e as duas envelhecem juntas; lendo o catálogo, valor novo aparece sem ninguém lembrar de nada. É a §12.2 outra vez, a mesma classe da fase 130 — com a diferença de que aqui ela estava quebrando. *E o tipo que o banco não conhece passou a ser recusado com FRASE: a tela já não oferece, mas uma fila offline gravada antes desta fase ainda vai subir com o valor antigo, e quem a vê subir é quem está de plantão.* **A guarda é ida e volta:** todo tipo que a rota oferece é aceito pelo servidor, e todo valor do enum é oferecido — é o teste que teria pegado o `vacina` |
| 141 | **A internação tirava a criança da chamada e não dos horários dela.** Pergunta da Fundação em 22/09: *"veja se está funcionando a internação removendo temporariamente a criança da linha do tempo comum da casa e seus horários pré-programados, assim como a remoção temporária por visitas domiciliares."* **Não estava, e a medição é curta:** com o Bruno internado desde o dia anterior, `app_generate_day` criou para ele o "Reforço escolar" das 10h em `aguardando_ciencia` — uma pendência pedindo que o plantão dê ciência da atividade de uma criança que está no hospital. **É o defeito da fase 127 na superfície que faltou.** A chamada aprendeu na 1350; a Enfermagem já sabia desde a 0200, com o argumento escrito — *"uma tela cheia de pendência impossível é uma tela que a equipe aprende a não olhar"*. A grade do dia não sabia: ela nasceu antes da internação (0890) e da convivência familiar (1010) e pergunta só se o acolhido está ATIVO na casa — e a criança internada **continua ativa**, que é justamente o ponto, porque a ausência é temporária e não mexe no vínculo. **Eram TRÊS pontas, e a terceira chegava a uma pessoa:** o item não nascia filtrado, o item já nascido continuava sendo cobrado, e `app_mark_unconfirmed_ids` marcava-o como "sem confirmação" e ESCALAVA em prioridade alta para a coordenação — de hora em hora, sobre uma criança internada. Aviso falso repetido é pior do que aviso nenhum, porque ensina a fechar a caixa sem ler. **A decisão não é nova e a fase não inventa frase nenhuma:** é a de 0200 aplicada onde faltou. O item **não é apagado nem marcado como não realizado** — o sistema não conclui que ele não aconteceu, porque não sabe —, a atividade **coletiva não muda** (o café da casa acontece com dezenove crianças do mesmo jeito que com vinte) e o **compromisso com profissional de fora também não**: alguém precisa desmarcar, e esconder faria a casa perder a consulta em silêncio. **E a resposta passou a ter um lugar só** — `app_ausente_da_casa(pessoa, dia)`, que a chamada agora também usa: regra nova de ausência — acampamento, turno integral, hospital-dia — se escreve uma vez. *Por que nenhuma suíte pegava: `routine_item` chega **vazia do seed**, então em quarenta fases ninguém nunca gerou uma grade com item INDIVIDUAL — `app_generate_day` era exercitada só no pedaço coletivo, que é exatamente o que a correção não muda. É o mesmo desenho da 127, em que `hospitalization` e `family_stay` chegavam vazias.* A suíte nova monta a rotina que vai medir, trabalha num dia a quarenta dias daqui para não mexer na grade que as outras leem, e **fecha o que abre**; medida sem a correção, **seis dos nove reprovam**, e os três que passam são exatamente os que a correção não podia quebrar. **Dois achados de passagem, os dois em guardas.** A `app_arquivo_atas` era a única das 172 funções `SECURITY DEFINER` a declarar `search_path = public` em vez do caminho da casa — e quando o `pg_temp` não é nomeado o Postgres o procura PRIMEIRO, o que deixa uma função que roda como dona do banco resolvendo nomes pelo esquema temporário de quem a chamou; o teste não pegava porque cobrava que houvesse `search_path`, não O QUE ele diz, e passou a cobrar a lista exata. E a rede de segurança da `quem-a-chamada-cobra` fechava a convivência com `status='retornou'`, valor que a tabela não aceita: ela nunca estourou porque o teste do retorno fechava a saída antes, pela rota — rede que só funciona quando nada deu errado não é rede. *E no protótipo o percurso passou a ESCOLHER a Lara ao internar, em vez de aceitar o primeiro nome da lista: ela é a única com horário individual na grade do dia, e com qualquer outro nome o ensaio registrava a internação sem exercitar nada do que a fase corrigiu.*
| 142 | **A folha da guarita dizia QUEM podia entrar e não dizia QUANDO — e retirar alguém não deixava o motivo escrito.** Dois pedidos da Fundação em 22/09: *"todos devem ter horários e dias de visitação"*, a portaria *"vendo os dias de visita de cada um deles"*, e *"caso alguém seja removido que tenha motivos para tal escrito para registro"*. **O primeiro defeito é no portão, e não na tela:** sem o quando, a folha transfere para o porteiro uma decisão que é da casa — às 21h de uma terça ele tem duas saídas, barrar um familiar autorizado ou deixar entrar fora da hora, e nenhuma das duas é dele. **O segundo aparece seis meses depois:** a auditoria registrava QUEM retirou e QUANDO — e nada mais, porque log não copia conteúdo sensível (§5) e o motivo de uma retirada conta algo sobre uma família; então a família chega ao portão, ouve *"não está na folha"*, e não há ninguém na casa que saiba responder por quê. **O dia e a hora são DO VISITANTE, não da casa:** a avó que vem de ônibus de outra cidade vem no sábado de manhã, o padrinho que trabalha até as 18h vem à noite, e há visita que a Justiça marcou em dia fixo — uma regra única seria mais simples e estaria errada. **Opcionais no banco, cobrados na tela:** é a mesma decisão da foto 3×4 na 1120, e pelo mesmo motivo — travar a autorização em quem ainda não combinou deixaria o visitante de verdade do lado de fora; o banco garante a FORMA (dia entre domingo e sábado, faixa que começa antes de terminar) e a folha diz por extenso quando não há: *"sem dia combinado — confirme com a casa"*, que é instrução e não vazio, porque um traço na coluna faz o porteiro adivinhar. **O motivo da retirada virou TABELA, e não coluna** (`contact_visit_change`), por duas razões que são regra da casa: nada se sobrescreve — um contato pode ser retirado, reautorizado e retirado de novo, e uma coluna guardaria só a última, apagando justamente a que explica a história — e o motivo não é metadado, então não vai para o log; vive numa tabela append-only lida pelos três que respondem por quem entra. **O educador continua lendo a LISTA de contatos** (decisão de 03/09: ele precisa saber quem é a madrinha que aparece no portão) e **não lê o motivo**: espalhar um juízo sobre um familiar pelo plantão inteiro muda o que a técnica se sente à vontade para escrever, e frase que não se escreve não protege ninguém. *Dois erros meus, os dois pegos por teste.* **(1) A regra do horário era sobre o pedido, e tinha de ser sobre o RESULTADO:** eu exigia o horário no corpo da chamada, e então REAUTORIZAR alguém pedia à técnica que digitasse de novo o que já estava guardado — exatamente o caso da família cuja visita a Vara suspendeu e voltou a liberar. **(2) Usei duas classes de CSS que não existem** (`row wrap`, `f inline`) e um `fieldset` que não é o desenho desta casa; os dias da semana passaram a ser desenhados como a tela da Rotina já os desenha — `opts` com `aria-pressed` —, porque é a mesma pergunta feita em duas telas e a educadora que aprendeu numa não reaprende na outra. *E a semana mudou de casa:* `DIAS_DA_SEMANA` morava na partição da rotina, e a portaria passou a precisar dela — foi para o kernel, em arquivo PRÓPRIO e não dentro do `tempo.ts`, porque o protótipo importa esse vocabulário do backend de propósito (regra 14) e o `tempo.ts` lê `process.env`, que não existe no navegador. O que não podia divergir não é o nome do dia, é a NUMERAÇÃO: uma lista que contasse a semana a partir da segunda faria a folha impressa trocar terça por quarta. **E a suíte da fase 92 pegou duas coisas minhas, o que é o trabalho dela.** *(1)* A ORDEM DAS RECUSAS estava invertida: para um contato com aproximação restrita eu respondia *"falta combinar o horário"* — e quem lê isso vai combinar o horário e tentar de novo; a resposta certa é a restrição, que diz que isto se resolve com a equipe técnica antes. *(2)* Ela LIA A LINHA DA FOLHA POR POSIÇÃO (`madrinha[5]` era o CPF), e a coluna nova entrou antes dele: o teste passou a comparar o CPF com *"dom e sáb, das 09:00 às 11:30"* e reprovou uma folha certa. Índice fixo em tabela que cresce cobra o desenho de ontem; agora a linha se lê pelo conteúdo.
| 143 | **O educador não podia folhear os dias anteriores — e era uma lista de cargos, não uma regra.** A Fundação disse em 22/09, e deu a razão junto: *"as atas de dias passados podem ser vistas por todos, menos os registros e situações marcadas como confidencial; cada educador pode ver uma ata unificada da passagem dos dias anteriores para poder controlar e ajustar se necessário o comportamento ou a dinâmica da casa, assim como acompanhar a alimentação e o comportamental do todo dos atendidos."* **Medido, e é menos do que parecia: o DADO já era dele.** `ata_select` é `app_house_in_scope` — qualquer cargo da casa lê a ATA da casa, e sempre leu; `note_select` já exclui a linha **restrita** de quem não a alcança, para TODO cargo, o que quer dizer que a confidencialidade que ela descreveu mora no banco desde sempre. O que o barrava era UMA LISTA DE CARGOS na porta do arquivo, e a frase da tela dizia *"o arquivo das ATAS é da coordenação, da equipe técnica e dos líderes"*. Ele lia a ATA do turno ANTERIOR e mais nada. **E a janela de vários dias é outra pergunta, não um luxo:** o turno anterior responde *"o que houve ontem à noite"*; a dela é *"esta criança está comendo mal desde quando?"*, *"a casa está mais agitada esta semana?"* — e quem passa doze horas com a casa é quem primeiro percebe o padrão, e era quem não tinha como olhar para trás. **A ATA GERAL NOTURNA continua FORA, e isto é decisão de propósito.** `app_arquivo_atas` é `SECURITY DEFINER`: lá dentro o RLS não vale, e o `LEFT JOIN` com a `general_night_ata` devolveria o documento da noite a quem a `gna_select` não inclui — abrir o arquivo ao educador sem mexer nisso responderia, **de carona, à §10.2** (*"quem lê a ATA Geral de dia"*), que é pergunta ABERTA e é da Fundação. Então a Geral sai vazia para quem não a lê, e a lista de quem a lê ficou escrita em `app_le_ata_geral()` — uma função definer que ignora o RLS tem de repetir a regra que o RLS faria. **Duas frases que passaram a mentir, e as duas foram reescritas junto** — é a lição transversal deste repositório cobrando a si mesma. *(1)* A recusa do arquivo nomeava cargos, e a lista mudou duas vezes; agora ela diz *"é de quem trabalha nesta casa"* e manda falar com a coordenação se o vínculo não estiver lançado. *(2)* A aba da ATA Geral mandava *"use o Arquivo"* para todo cargo que não é o Líder Noturno Geral: antes da 1510 isso apontava para uma porta que o educador não tinha; depois dela, apontava para uma porta que existe e não responde — que é pior. **E o teste desta fase pegou um erro meu que é a regra 14 ao contrário:** eu corrigi a frase do arquivo no SERVIDOR DE MENTIRA e esqueci a do servidor, então o protótipo dizia a verdade e o produto não. *O que a tela faz agora é DIZER que a Geral não é dele e de quem é, em vez de só omitir: quem abre e não encontra, sem ler a frase, conclui que o sistema não a tem — e essa conclusão é a que chega à Fundação como "falta".*
| 144 | **As duas decisões que a conferência de 22/09 deixou para a Fundação, respondidas e viradas código.** *(1)* **Toda retirada da escala diz por quê.** Só o plantão JÁ PASSADO exigia o motivo, com o argumento da 1310 — *"mudar o futuro é organização; mudar o passado é dizer que a pessoa não estava lá"* —, que continua correto sobre o histórico e **não era o único em jogo**: quem pergunta *"por que eu fui tirado do plantão de sábado?"* pergunta na segunda, sobre um plantão que era futuro quando a mudança foi feita; a escala guardava quem tirou e quando, e ninguém para responder. Perguntada, a Fundação respondeu **sempre exigir**. *Vale para a SUBSTITUIÇÃO também, e isto é decisão da migração:* ela é uma retirada com uma entrada em cima, e *"a Joana entrou no lugar"* não explica por que a Marta saiu — é o que o `replaces_assignment_id` já diz sozinho; deixar só a substituição sem a frase abriria o caminho de sempre, quem não quisesse escrever substituiria em vez de retirar. **A frase da recusa muda com o tempo do plantão** porque o motivo é outro: no passado ela responde *"quem estava na casa naquela noite"*; no futuro, responde à pessoa que vai perguntar. E o `Substituído(a) por …` que o banco montava quando o motivo vinha vazio saiu: ele dizia o que o parentesco já diz, e nunca por quê. *(2)* **O Líder Diurno lê a ocorrência protegida.** A conferência achou uma assimetria e a levou a ela: o RELATO restrito o inclui desde a 0730, com a razão escrita — *"quem está com a criança às 23h precisa saber o que já foi registrado sobre ela, para não repetir uma pergunta que já feriu"* —, e o BLOCO PROTEGIDO da ocorrência (`iprot_select`, 0320) não. **Eu não desfiz a assimetria sozinho**, e a razão ficou escrita no §9: ocorrência protegida é material mais pesado que relato — fala espontânea e sinais observados, em suspeita de violência ou de abuso —, e ampliar quem a lê não é conserto de simetria. O educador continua fora; a SÍNTESE técnica também, e é outra coisa — ela é a leitura que a equipe técnica faz do caso, não o registro do que houve. **E a leitura do bloco protegido passou a deixar linha — para todos, não só para ele.** Não deixava para ninguém: a auditoria registrava quem ESCREVEU e não quem abriu, e ampliar o acesso ao material mais pesado do sistema sem rastro nenhum seria a única coisa desta fase que eu não saberia defender numa audiência. A casa já tinha o precedente — `person.judicial_view`, desde a fase 112. **Não é a porta com finalidade escrita**, que a Fundação recusou para este caso: nada é perguntado a quem abre o caso para trabalhar, é uma linha. **Quatro suítes mudaram de lado, e a mudança é dela e não minha** — `escala`, `escala-como-ele-descreveu`, `registro-protegido` e a da folha das ATAS na fase anterior. *Teste que guarda regra revogada é pior do que teste nenhum: ele impede a mudança que alguém decidiu, e a frase que ele cobra vira a justificativa para não fazer.* **E duas frases envelheceram junto, as duas reescritas:** o aviso de quem alcança o bloco protegido nomeava dois cargos, e a folha de retirar dizia *"— opcional"* ao lado do motivo. *No protótipo o bloco protegido NÃO EXISTIA: as duas ocorrências semeadas eram de categorias não restritas e nasciam com a fala espontânea nula, então a regra mais cuidadosa do sistema não tinha como ser mostrada a ninguém (§6.19 pela oitava vez). Agora há uma, curta e contida — ela existe para a equipe ver COMO o registro se comporta, e não para ilustrar um caso —, e o ensaio percorre os dois lados: o Líder Diurno lendo, e o educador recebendo a frase que diz a quem pedir.*
| 145 | **Todos leem a ATA coletiva — e quem não lê a linha restrita passa a poder PEDIR.** Decisão da Fundação em 22/09, em duas partes: *"todos leem a ata coletiva, seja manhã ou noite, para consultar informações de como os atendidos estavam — menos as restritas, que são apenas para quem tem autorização. A pessoa pode solicitar ler alguma coisa, e cabe à equipe deixar ou não."* **É a §10.2 respondida**, e por um lado que eu não tinha previsto: a 1510 deixou a ATA Geral fora de quem não a lia justamente para não responder de carona uma pergunta da Fundação, e ela respondeu. **Parte 1 — quem faltava era a Enfermagem, e o caso dela é o melhor exemplo:** ela chega às 9h e precisa saber como a criança passou a noite — se dormiu, se comeu, se vomitou a dose —, e esse dado está na ATA do noturno. A **linha desta casa na ATA Geral** passa a aparecer para educador e Enfermagem também; *o que continua fechado é a FOLHA COMPLETA das oito casas*, que é outro documento e outra rota. **Cozinha e `admin_tecnico` ficam fora, e não por esquecimento:** a cozinha recebe papel, como a portaria, e a ATA traz o dia inteiro de vinte crianças para responder a uma pergunta sobre restrição alimentar que as três folhas dela já respondem; o `admin_tecnico` é conta técnica. **Parte 2 — o pedido, e a decisão de desenho que o resto segue: ele é PELA ATA, e não pela linha.** Quem não alcança a linha restrita **não sabe qual linha é** — a tela lhe diz apenas *"há 2 observações restritas"*, pela `app_ata_restritas`; oferecer uma lista de linhas para escolher seria o vazamento que a restrição existe para impedir. **A liberação é por ATA e por pessoa, e é revogável** — liberação que não se retira é ampliação permanente de acesso pela porta dos fundos. **As duas respostas pedem motivo:** negar é o que a pessoa vai perguntar, e **liberar é o que alguém vai perguntar pela criança**. Ninguém libera o próprio pedido; nada se sobrescreve, e depois de uma retirada pedir de novo cria linha nova, porque a situação muda. *A aplicação não escreve na tabela — `INSERT`, `UPDATE` e `DELETE` revogados de `rede_app` —, e os motivos não vão para o log: eles dizem o que alguém precisa saber sobre uma criança (§5).* **A porta de pedir fica COLADA na frase que diz que existe algo que não se lê**, e não numa aba à parte: é nesse instante que a pessoa sente a falta. E a fila de quem decide fica no topo da aba da casa — pedido esperando numa aba que ninguém visita é pedido que morre, e aí a pessoa vai à coordenação pelo corredor, que é o caminho que este sistema existe para aposentar. **Três achados de desenho, e os três são lições que a casa já tinha.** *(1)* A lista de quem lê a ATA Geral existia em TRÊS lugares — banco, serviço e tela — e eu ampliei só o do banco: por meia hora o protótipo dizia a verdade e o produto dizia o contrário. Agora há **teste que cobra as três iguais**, lendo o catálogo e os dois arquivos de TypeScript. *(2)* Eu escrevi um `FolhaMotivo` novo e o arquivo **já tinha um** — foi o `tsc` que disse; o que existia ganhou o piso e o exemplo como parâmetro, porque o pedido pede dez caracteres e a reabertura da ATA pede quinze. *(3)* A suíte não consegue desfazer o que cria: a `ata` tem gatilho que recusa DELETE e a `ata_note` é IMUTÁVEL — **as duas regras estão certas**, e desligar um gatilho de integridade para limpar teste seria mexer no que guarda o registro da criança. A fixação foi para **quatrocentos dias atrás**, fora de toda janela de consulta: é o contrário da lição da fase 127 — lá a suíte tinha de FECHAR o que abria; aqui ela não tem como, e a saída é não pôr o que abre no caminho de ninguém. *E duas cobranças do ensaio mudaram de lado em dois dias seguidos: a aba da ATA Geral mandava "use o Arquivo", o que era mentira para o educador na 1510 e voltou a ser verdade na 1540. Frase de tela que envelhece é frase que mente — e a cobrança que a guarda envelhece junto.*
| 146 | **A contenção física podia ser escrita na ocorrência de outra casa — e o achado veio de uma medição nova.** Com o §9 vazio, a pergunta passou a ser *"o que nunca foi exercitado?"*, e ela tem resposta medível. Depois de a suíte inteira rodar — oitocentos e noventa e dois testes, naquele dia —, dezenove tabelas continuavam VAZIAS. Vazio no fim, porém, não distingue *"ninguém escreveu"* de *"a suíte limpou"*, e as suítes desta casa limpam porque o banco é um só: quem separa os dois é o `pg_stat_user_tables.n_tup_ins`, que conta as inserções da rodada **inclusive das linhas apagadas depois**. Treze tinham sido escritas; **seis nunca receberam uma linha em teste nenhum**. Quatro dessas estão vazias por DECISÃO ESCRITA e não são defeito — `work_schedule` (MORTA), `medication_authorization` (dormente desde 08/09) e o `medication_protocol` com o seu histórico, cujas rotas de escrita saíram naquela mesma decisão; *eu suspeitei de defeito no protocolo e a leitura do código me corrigiu: ele é história, de propósito.* **Sobraram duas superfícies, e uma tinha buraco.** A inserção da CONTENÇÃO exigia apenas que quem assina fosse quem está logado — **nada exigia que a ocorrência estivesse no alcance de quem escreve** —, e `addRestraint` era o único dos irmãos que não conferia a casa no serviço (`addSynthesis`, `addProtected` e os anexos conferem). A chave estrangeira não ajuda: ela é conferida como DONA da tabela, por fora do RLS. **Medido: uma conta de outra casa, com o uuid na mão, escrevia a contenção — e o efeito é pior do que o vazamento.** A tabela tem chave primária no `incident_id`, então a linha do estranho OCUPA o lugar e **impede a contenção verdadeira de ser registrada**: o educador que conteve a criança às 3h recebe *"esta contenção já foi registrada"*. Contenção é o registro mais grave que este sistema guarda sobre uma criança — o que foi feito com o corpo dela, por quem, por quanto tempo —, é append-only, e uma linha falsa aqui não se corrige depois. **A correção é nos dois lugares:** a política, que vale para qualquer caminho novo, e o serviço, para a recusa chegar em português (regra 8 — fora do alcance responde igual a inexistente) em vez de em inglês de Postgres na tela de quem registra às 3h. *Medida sem a correção, a suíte nova reprova em **seis dos oito**.* **A outra superfície estava CORRETA** — a saída de medicamentos com o acolhido confere a casa, o cargo e tem índice único; o que faltava era alguém provar, e ela importa porque é o remédio que a criança leva para o fim de semana. *Exercitá-la revelou uma ordem que ninguém tinha notado: o serviço confere "já registrada" ANTES do cargo, então o guarda de cargo daquela rota nunca era alcançado — a ordem está certa ("já foi feito" é resposta mais verdadeira que "você não pode", e não conta nada a ninguém), e o teste agora o alcança numa saída nova.* **E a medição virou script** — `scripts/superficies-sem-teste.mjs` —, pela razão da fase 140: medição feita uma vez é medição que apodrece. *Ele tem uma guarda que é a parte mais importante dele:* rodá-lo depois de UMA suíte devolve oitenta e três candidatas, todas falsas, porque o `globalSetup` recria o schema e zera o contador — foi o que aconteceu na primeira vez que eu o rodei. **Medidor que mente quando mal usado é pior do que medidor nenhum**, e a saída dele tem a mesma cara nos dois casos; então ele confere a PROPORÇÃO de tabelas tocadas e se recusa a concluir abaixo dela. *E um falso verde meu, o terceiro desta sessão: o teste da política passava sem a correção — não pela política, mas porque a chave primária já estava ocupada pela linha que o buraco deixara entrar. Agora ele usa uma ocorrência sem contenção, e cobra que a mesma escrita PASSE para quem alcança a casa, senão estaria provando apenas que algum erro acontece.*
| 147 | **Das 342 rotas do servidor, 28 nunca tinham sido chamadas por teste nenhum — e oito eram a família do defeito da fase 140.** A medição da 146 tem um irmão: lá a pergunta era *"que TABELA nenhum teste escreveu?"*; aqui é *"que ROTA nenhum teste chamou?"* (`scripts/rotas-sem-teste.mjs`). **A família que importava era a do vocabulário** — as oito rotas que entregam à tela a lista de opções que ela oferece. O §12.2 diz que a tela nunca inventa a própria lista, e a 140 mediu o custo de a lista discordar de onde o valor é guardado: a folha da Evolução oferecia `vacina`, que o enum não tem, e **quem registrasse uma vacina recebia 500** — enquanto `emergencia` e `terapia` eram aceitos e nunca oferecidos. *Nenhuma das oito tinha teste.* A cobrança agora é nos DOIS sentidos e vem do CATÁLOGO: onde o valor mora numa regra `CHECK` — compromisso, recorrência, reunião, marco de vida, vínculo do contato — o conjunto oferecido tem de ser **igual** ao aceito, e não "contido", que passaria com a metade faltando; e as opções de testemunho **SÃO a tabela** `witness_option`, comparadas na ordem dela, porque a ordem decide o que a educadora vê primeiro às 23h. **Resultado: as oito estão corretas e alinhadas.** Não havia defeito ali — o que não havia era a garantia, e agora há. **E dois atos da lista ganharam teste por serem os que mais custariam errados.** A troca da própria senha, lida antes de testada, está correta: pede a senha ATUAL, exige que a nova seja diferente, e **encerra as outras sessões abertas menos a de quem trocou** — a linha que importa numa casa onde o computador da sala fica ligado, porque quem troca a senha por desconfiança precisa que as outras caiam e precisa continuar trabalhando na dele. *A suíte guarda o hash antes e o devolve no fim: a senha de desenvolvimento é a mesma em todas as suítes, e deixá-la trocada derrubaria o login de todas as que rodam depois — a lição da 127 com outra roupa.* E as duas rotas do aviso, porque **ler não é dar ciência** (§8.5): *ler* é "eu vi", *dar ciência* é "eu assumo", e a caixa de entrada da coordenação depende de serem coisas diferentes. **O medidor teve de ser consertado pela minha própria suíte.** A primeira versão só via a chamada com o método colado à URL, e a suíte de vocabulário chama por um auxiliar — recém escrita, as oito rotas dela continuavam aparecendo como "sem teste". Ele passou a separar **candidata forte** (a URL não aparece em suíte nenhuma) de **par incerto** (a URL aparece, o método não casou), e sem essa separação ele era quase inútil: catorze das vinte e cinco eram ruído. *Rodei também o ensaio de produção, que não rodava desde antes das seis migrações desta sessão: o sistema sobe compilado num banco virgem, as migrações aplicam pelo binário, e ele continua recusando subir com a conexão que passa por cima do RLS.*
| 148 | **Sete de dez rotas que recebem data devolviam 500 para uma data que não é data.** O achado veio de seguir a lista da 147: a primeira rota que eu abri — `PATCH /shifts/general-night-line/:data/house/:houseId`, a que a **coordenação e o Líder Diurno** usam para corrigir a linha da casa deles na ATA Geral — respondeu **500, "Internal server error"**. A data chegava do `@Param` sem conferência nenhuma e ia direto para um `::date` do Postgres. *E ela é justamente a rota que a 1440 criou para o identificador da folha das oito casas NÃO sair do servidor — a suíte da fase 138 exercita a outra, a que leva o id, e esta nunca tinha sido chamada.* **Medi o alcance antes de escolher o conserto**, e o alcance foi o que decidiu o desenho: dezesseis pontos do servidor recebem data, nenhum conferia, e das dez que sondei **sete devolveram 500** — a agenda, a escala, a folha da escala, as compras de medicamento, os pedidos da cozinha, o resumo deles e o arquivo das ATAS. **Quem cai nisso**, porque *"a tela manda data boa"* não é resposta: um link guardado de outro mês, um endereço digitado à mão, um campo de data do celular que envia metade do valor, uma fila offline que sobe um parâmetro truncado. Quem vê o 500 é quem está de plantão, e ele não diz o que fazer. **A correção é UM lugar** — `DataDoDia`, no kernel, aplicado aos vinte e nove parâmetros de data do servidor —, e é a lição da 141: regra nova sobre data se escreve uma vez, não em dezesseis lugares dos quais quinze vão esquecer. *Ele recusa duas coisas:* a FORMA errada, e **o dia que não existe no calendário** — `2026-02-30` passa pela forma, e o `Date` do JavaScript a "conserta" virando 2 de março, que é como uma consulta responde sobre outro dia sem avisar ninguém. *E ele NÃO inventa a data de hoje:* vazio passa como vazio, porque quem decide o que é hoje é a instituição, no banco (§23). **A suíte varre TODAS as rotas de data, e não as que eu sondei:** ela lê os controladores e cobra que todo `@Query('de')` e `@Param('data')` passe pelo pipe — uma lista escrita à mão envelheceria na primeira rota nova, e a rota nova é exatamente a que vai esquecer. Medida sem a correção, **quatro dos cinco testes reprovam**, e o que passa é o que tinha de passar: a data boa continua entrando. *E uma correção de frase minha: a lista das catorze rotas, escrita ontem no §9, dizia que esta rota era "a escrita original" e que a correção tinha suíte. Era ao contrário.*
| 149 | **A coordenação lia metade do rastro da própria casa — e a metade que faltava era a que mais importa.** O achado veio de seguir a lista do §9: a próxima rota sem teste era `GET /audit/report/:id`, *"por onde esta cópia saiu, e para quê"*. **Li os dois lados antes de escrever o teste**, como a 145 ensinou, e a hipótese que eu tinha era outra — que algum cargo passasse pelo guarda do serviço e fosse recusado calado pelo RLS. Não era: `LEEM` e a policy `audit_select` nomeiam os MESMOS três cargos. **O defeito estava do outro lado da mesma linha.** A `audit_select` (0920) dá à coordenação o que está na casa dela — `house_id = ANY(app_casas_no_alcance())` —, e **`NULL = ANY(...)` é NULL, que não é verdadeiro**: linha de auditoria que nasce sem casa é invisível para quem responde pela casa. **Medido no repositório inteiro: das 152 chamadas de `audit.log`, 79 não passavam `houseId`.** O que isso queria dizer na mesa da coordenadora da Casa 03: o relatório **judiciário** de uma criança dela era gerado, aprovado, exportado em Word e entregue ao Ministério Público, e a auditoria dela respondia *"nada aconteceu com este registro"* — porque só o `report.generate` de relatório DE CASA levava casa, e relatório de criança nem esse, já que o formulário dele não tem unidade. Com ele: a leitura do dado bancário e a tentativa negada dela, o anexo da internação aberto, a foto de identificação guardada, a memória da criança aberta, a dose confirmada, a situação judicial consultada, o combinado revogado, a retirada da escala. **Tudo gravado, e nada legível para quem responde pela casa** — o §7 promete *"a coordenação lê o rastro da própria casa"*, e o sistema cumpria metade dela. *E a auditoria é append-only: o que nasceu sem casa fica sem casa. A correção vale de hoje para frente, e é por isso que ela não podia esperar outra fase.* **Escolhi corrigir nos 63 pontos de escrita, e não num gatilho do banco** — que era o caminho de "um lugar só" e chegou a ser o meu primeiro desenho. Dois motivos o derrubaram: um gatilho que deriva a casa do estado de HOJE daria a casa errada para o ato de ontem (a criança que mudou de casa, a transferência, o desligamento), e um `CASE` sobre cinquenta tabelas dentro do módulo que é dono da `audit_event` faria a base depender do topo — remover uma partição passaria a quebrar a auditoria, que é justamente o que o `arquitetura.spec.ts` existe para impedir. **O lugar único é a REGRA, e ela virou conferidor:** `auditoria-tem-casa.spec.ts` lê o servidor inteiro, casa as chaves de cada chamada e cobra `houseId` em todas, com uma **lista de exceção ESCRITA** — a sessão de quem entra, o cadastro da equipe, a consulta de CPF na admissão, o que é das oito casas de uma vez. *Lista de exceção escrita é a diferença entre uma regra e uma lembrança*, e a terceira cobrança é que ela não envelheça: ação que sai do código sai da lista. **Três respostas passaram a existir no kernel, ao lado de quem ESCREVE a auditoria** — a casa de um acolhido (com a ÚLTIMA casa quando não há atual, porque criança desligada continua tendo história), a casa de um registro pela tabela dele, e as duas do módulo de medicamentos. As três **leem como DONAS**, de propósito: a linha tem de nascer com casa mesmo quando quem age não alcança a criança, e a tentativa negada de ver benefícios é exatamente esse caso. *Nada delas volta para a tela — o valor entra na coluna `house_id` e só, e o nome da tabela vem sempre de uma lista de constantes do servidor, nunca de fora.* **Duas coisas que a correção encontrou de passagem.** A exportação do relatório gravava a finalidade no `export_log` e **não** na linha de auditoria, numa tabela que esta rota não consulta: a auditoria devolvia a exportação **sem o para quê**, que é a única pergunta que alguém faz seis meses depois. E o `marco.registrado` teria ficado sem casa mesmo com a correção, porque a linha é lida de outra conexão enquanto a transação que a criou ainda não fechou — ali a casa vem do `RETURNING`, e é a casa GRAVADA no marco, não a de hoje. **Medida sem a correção, a suíte nova reprova em três dos oito** — e os cinco que passam são os que tinham de passar: o recorte não vazava nada para a casa vizinha, a recusa em português chega a educador e Enfermagem, e o Gestor Geral lê as oito. **E o falso verde desta fase foi meu, é o quarto da sessão, e é a lição que eu levo dela.** As três respostas novas liam a casa pelo `db.query` do kernel — a consulta SEM identidade. **Sem identidade o RLS não devolve linha nenhuma:** `SELECT count(*) FROM house_stay` como a aplicação sem usuário dá **zero**, medido. Ou seja: as cinquenta e três correções gravavam `null` do mesmo jeito, e **as duas cobranças que eu tinha escrito passavam** — a suíte de ponta a ponta porque o relatório lê a casa por outro caminho, e o conferidor estático porque ele cobra que o `houseId` esteja ESCRITO, não que ele chegue ao banco. *Conferidor estático e teste de ponta a ponta podem estar os dois verdes sobre uma resposta que responde `null`*, e o que os separa é um teste que lê o dado DE VOLTA pelo caminho de quem pergunta. Ele existe agora: a técnica escreve no perfil da criança e a coordenação lê o ato em `GET /audit/person/:id`, com a casa. *Medido sem a correção, ele reprova.* **A leitura passou a ser sob o RLS de quem agiu**, e isso é mais verdadeiro do que ler como dona: quem age alcança a criança de quem age — inclusive nas recusas que mais importam registrar, porque o educador que tentou abrir dados bancários é da casa dela, e o que lhe falta é a permissão daquela área. Quem está fora da casa recebe `null`, e aí a linha sem casa é a resposta certa: para a casa, aquele ato é de um estranho, e é a gestão geral que o lê. **E a correção derrubou uma cobrança antiga, pelo melhor motivo:** a suíte do trabalho da equipe (117) exigia que os quatro recortes do painel não contivessem a palavra *"acolhido"* nem *"criança"* — e passou a reprovar no relógio adiantado, porque linhas que antes ninguém lia chegaram ao painel e trouxeram os NOMES delas: *"Cadastro do acolhido alterado"*, *"Relatos de uma criança lidos no perfil dela"*. **Não é defeito: a ação é sobre uma criança, e o vocabulário existe para dizer isso em português.** O que a regra 3 proíbe é CONTAR por criança, e isso está na DIMENSÃO do recorte, não no rótulo — então a cobrança passou a fixar os campos por extenso, o que é mais forte: recorte novo por criança reprova mesmo que ninguém o chame de criança. *Ela só passava porque as linhas que nomeiam criança não chegavam ali — e fazer com que cheguem é o conserto desta fase.* |
| 150 | **A moldura do sistema estava amadora — e o pedido veio com o exemplo do concorrente na mesa.** *"Até o nosso layout é muito amador; quero algo mais bonito, mais vivo e colorido... até os emoji e botões são muito feios; acredito que na lateral ficaria melhor."* **Antes de desenhar eu ABRI o que temos**, no Chromium, nas mesmas telas dos exemplos e nas duas larguras — porque opinar sobre tela sem olhar é como se troca o que funciona pelo que parece melhor. O diagnóstico teve quatro itens, e três eram de fato defeito. **(1) A barra do topo era um bloco navy de ponta a ponta:** medido no celular, **190px — quase um terço da tela** — gastos com nome, e-mail e sete botões antes da primeira linha do dia, que é onde está a criança de quem a educadora precisa saber. **(2) A navegação era emoji.** E o problema deles não é gosto: *cada sistema desenha o seu* — o 🧒 é um rosto no Android e outro no iPhone da casa, o 🗓️ aparecia em três telas com três desenhos —, *eles não herdam a cor* (são imagem colorida de fábrica: não escurecem no tema claro, não clareiam no escuro, não acompanham o item ativo, e é isso que dava o ar de adesivo colado por cima), e *carregam significado que ninguém pediu* — o 🧒 diz "criança pequena" numa casa que acolhe adolescentes de dezessete anos, e o 🎯 de "lazer e atividade" é um ALVO, a coisa mais distante do que uma tarde de futebol significa para eles. **(3) No monitor havia uma coluna de conteúdo esticada e nada na lateral**, com metade da largura vazia. **(4) O que NÃO era defeito, e por isso não mudou:** o sistema de cores já era sério — tokens, tema escuro, contraste medido —, e a barra colorida do cartão continua sendo a CATEGORIA. **As duas escolhas eram da Fundação e ela respondeu: a moldura fica CLARA**, com o navy no logotipo, no item ativo, nos títulos e nos botões principais — marca se vê sem atrapalhar o turno —, e **a cor de pessoa será por CARGO, não por indivíduo** (é a fase seguinte). **A navegação passou a ter DUAS FORMAS, e é a MESMA navegação:** no celular a barra de abas de sempre com a folha "Mais", porque é o que cabe no polegar de quem está no corredor às 23h; no monitor, a partir de 1080px, uma COLUNA à esquerda com as vinte e cinco portas abertas e agrupadas — o `nav.tabbar` não foi trocado por outro elemento, ele muda de eixo, e isso foi decisão consciente: os ensaios entram por ele, e trocá-lo deixaria a navegação sem conferência exatamente na fase que a reescreve. **Trinta e nove desenhos de traço** entraram no lugar dos emoji da moldura e das categorias do dia, em `currentColor`, sem arquivo para buscar — a entrega continua sendo um HTML só que abre sem internet. *Nenhum deles é o único portador do significado: ao lado há sempre a palavra, e é ela que o leitor de tela anuncia.* **E a fase achou o que não estava procurando, que é o padrão desta casa: a lista de telas existia em DOIS lugares** — um vetor de vinte e três chaves e vinte e cinco blocos escritos à mão —, e **as duas discordavam**: a rotina da casa e a escala de plantão estavam na folha e fora da contagem. O efeito hoje era invisível (outra porta já deixava o "Mais" verdadeiro), mas no dia em que fossem a única porta de um cargo, a pessoa ficaria sem o botão que abre a tela. Agora é uma tabela só (`frontend/src/portas.ts`), e **o texto dela não foi redigitado: foi extraído do que já estava na tela, em código** — redigitar rótulo de memória é como se inventa nome de tela. **Duas conferências nasceram junto.** O `as-portas-e-os-icones.spec.ts` cobra que toda porta tenha desenho que existe (nome errado não dá erro nenhum: o `Icone` devolve nada de propósito, e a porta fica com um buraco ao lado que ninguém nota num menu de vinte e cinco linhas), que tenha título e a frase que a distingue da vizinha, que aponte para tela que o `App` conhece, e que a moldura não volte a ter emoji. *Ele me corrigiu duas vezes na primeira rodada:* reprovou nas vinte e cinco portas porque eu cobrava um `setAba('x')` escrito que a tabela justamente aposentou, e reprovou por emoji **no comentário que explica por que os emoji saíram** — proibir a palavra no texto que explica a proibição é a forma mais boba de um conferidor virar estorvo, porque quem tropeça nele apaga a explicação. **E o `npm run ensaio:largo`**, que roda o percurso inteiro a 1440px: a coluna nasceria sem ensaio nenhum, porque os seis rodavam a 420px, onde ela não existe — é a lição da 141 (superfície sem ensaio é superfície sem teste) aplicada antes de doer. *Medido: 139 telas sem violação de WCAG 2.1 AA com a moldura clara, e os sete ensaios verdes.* **E um acoplamento ruim que a troca revelou:** o `ensaio:uso` achava a chave do trabalho social procurando o emoji 🌱 DENTRO do botão. Sem o emoji ele não achava a chave, a tela nunca abria, e **três cobranças passaram a reprovar sem que nada estivesse errado com elas** — as três sobre não haver ranking de casas, que são das mais importantes que este sistema tem. *Prender um ensaio ao DESENHO de um botão é prendê-lo à decisão mais volátil de uma tela;* ele passou a entrar pelo NOME ACESSÍVEL, que é o contrato de verdade — muda quando a função muda, e é o que a pessoa com leitor de tela ouve. **O que ficou para a 151, dito por extenso para não virar promessa:** 107 emoji continuam nas TELAS (o 💊 do botão "Remédios", o 📝 do "Relato"), e a cor por cargo ainda não existe. |
| 151 | **A outra metade do pedido visual: a cor por cargo, e os emoji que ainda estavam dentro das telas.** A 150 trocou a MOLDURA; sobravam **107 emoji em vinte arquivos** e a cor que a Fundação escolheu em 23/09. **A COR POR CARGO TEVE DE CABER ENTRE DUAS QUE JÁ EXISTEM, e é isso que a torna delicada.** *(1)* A **cor de ESTADO** — vermelho crítico, âmbar em atenção — responde *"isto ainda precisa de alguém?"*, é a mais importante da casa, e por isso **o cargo NÃO usa a família dela**: um círculo âmbar ao lado de um nome seria lido como *"esta pessoa está em atenção"*, que é exatamente o que a §6 proíbe — cor comunica estado operacional, nunca julgamento sobre a pessoa. O cargo é fundo CHEIO e escuro com letra branca; o estado é pílula clara com letra colorida: formas diferentes, para não se confundirem de relance. *(2)* A **cor de AUTOR** (`tomDoAutor`, fase 123) responde *"qual colega escreveu esta linha?"* na ATA e na escala, e a coordenação a escolhe por pessoa desde a 0990 justamente para dois educadores do mesmo plantão não caírem no mesmo tom. **O cargo não a substitui** — trocá-la pintaria os dois de igual, que é o defeito que ela existe para consertar. *(3)* O cargo responde a uma TERCEIRA pergunta, que é a da escala e a do painel do plantão: *"de que setor é esta pessoa?"* — quem olha a semana quer saber se há técnica no turno, não qual das duas técnicas. Na linha da escala as duas convivem de propósito: **o círculo é do cargo, a borda é da pessoa.** **Nove cargos, todos conferidos contra branco** — o menor é o verde do educador, com 4,9:1 —, e as famílias foram escolhidas para não colidirem na mesma tela: os cinco que aparecem juntos na escala estão em azul, terra, violeta, verde e turquesa, e nenhum par é verde-e-vermelho. *O âmbar do Líder Diurno é o `#92400E` da fase 118, e não o `#B45309` que pareceria natural — aquele reprova por quatro centésimos.* **E a cor nunca anda sozinha:** o círculo carrega as iniciais, e o nome do cargo por extenso vai no rótulo acessível — quem não distingue os tons, quem imprime em preto e branco e quem usa leitor de tela recebem a mesma informação. **Os 107 emoji saíram, e a varredura foi feita em código com os comentários MASCARADOS** — trocar dentro do texto que explica a troca é como se apaga a explicação (lição da 150). Vinte e seis desenhos novos entraram; dez casos não casaram com o padrão e foram à mão, porque o emoji estava DENTRO de uma string: um ternário que escolhia entre `'🥪 Lanche'` e `'🧺 Cesta básica'`, o selo da fila offline, o `'👁 Abrir'` do dossiê. **E um deles não era ícone nenhum: era uma FRASE que envelheceu** — a tela da senha dizia *"troque pelo botão 🔑 na barra"*, e sem o emoji a frase apontava para nada; passou a nomear o botão por extenso. **Regra 14 pegou esta fase no flagrante:** o ícone de cada conquista (passou de ano, primeiro emprego) vem do **servidor**, e o `mock.ts` o espelha — trocar num lado só faria o protótipo que o Marcelo abre desenhar certo e o sistema de verdade desenhar errado, que é o pior jeito de errar, porque a demonstração fica bonita. Os dois foram trocados juntos, e **há conferidor que os compara linha a linha**. *A conferência da 150 cresceu: ela guardava a moldura, e agora varre as trinta e seis telas inteiras — emoji volta com um toque, e ninguém repara numa tela entre trinta e seis.* **Medido: 139 telas sem violação de WCAG 2.1 AA com a paleta nova.** |
| 152 | **O nome de quem deu o remédio sumia para quem mais precisava lê-lo — e o cargo de quem escreveu cada linha da ATA, também.** A fase voltou à lista do §9, e a primeira rota era `GET /medications/prn`: o remédio *"se necessário"*, o que o educador dá às 2h da manhã. **Li antes de testar**, e o suspeito apareceu na leitura: a lista do que JÁ foi dado hoje buscava o nome de quem deu por `LEFT JOIN app_user` — e `app_user` tem RLS por linha: **educador, Líder Diurno e Enfermagem só leem a PRÓPRIA.** A dose que a educadora da noite deu às 2h chegava à Enfermagem, de manhã, **sem nome de quem deu** — e o comentário do próprio serviço diz que esta lista existe para isso: *"é assim que a Enfermagem a lê na manhã seguinte"*. **O defeito era silencioso por três camadas:** o `LEFT JOIN` devolvia vazio sem erro; a tela escreve *"por Fulana"* só quando o nome vem, e apagava a frase inteira quando não vinha; e **o `mock.ts` preenchia o nome sempre** — o protótipo mostrava o que o produto escondia, e quem abria a demonstração via a versão certa. *Medido: a suíte nova reprova em dois dos sete sem a correção — exatamente a Enfermagem e o Líder Diurno.* **A correção é a função que a casa já usa para isto desde a 0060**, `app_user_display_name`: devolve o nome e nada mais, e por isso pode atravessar o recorte sem abrir o cadastro. **E a pergunta que a fase obriga é "em que outro lugar um nome some do mesmo jeito?"** — medida no servidor inteiro, e ela achou dois irmãos, os dois em `shifts.service.ts`. **O pior era na ATA:** o NOME de quem escreveu cada linha sempre veio pela função, mas o **CARGO vinha por subconsulta direta**, sob o RLS de quem lê — e a educadora que abria a ATA de ontem para saber como a casa passou a noite lia **"— · 02:10"** na linha da coordenadora, onde devia ler *"Coordenação · 02:10"*. É a leitura que a Fundação pediu com todas as letras na conferência de 22/09 (*"cada educador pode ver uma ata unificada da passagem dos dias anteriores"*), e ela chegava a quem a pediu com um buraco em cada linha alheia. O mesmo acontecia no pedido de leitura da observação restrita (1540), para o Líder Diurno que decide. **Nasceu a irmã da função de nome — `app_user_cargo` (migração 1560)**, com a mesma forma: um campo, o código do cargo, e nada mais; sem `p_house`, e por isso sem `app_house_in_scope`, exatamente como a irmã; `search_path` por extenso. *Medido: sem ela, a suíte da ATA reprova no caso de quem LÊ e passa no de quem escreveu — que é precisamente por que ninguém via: quem escreve sempre viu o próprio cargo.* **E de passagem fechou o item anotado desde a 149:** a grade do remédio e a lista do "se necessário" perguntavam a ausência da criança como PAR — internada **e** com a família — em vez de `app_ausente_da_casa`. O efeito era idêntico; o risco era a lição da 141 de novo — a próxima ausência escrita no lugar único não chegaria ao remédio, e a dose de quem não está na casa voltaria a aparecer como "aguardando confirmação". As duas razões continuam escritas no comentário; a pergunta passou a ser uma só. *A suíte nova abre uma convivência familiar e a FECHA no fim — a lição da 127, porque uma criança fora da casa mudaria a chamada de todas as suítes seguintes.* **E a pergunta que sobrava era a mais incômoda: por que o `arquitetura.spec.ts` não pegou?** Ele existe exatamente para isto — *todo JOIN com tabela protegida por RLS está justificado* — e a resposta estava na forma dele: bastava existir um `rls-join-ok` **nas quatro linhas de cima**. A justificativa escrita para o `JOIN prescription` estava a três linhas do `LEFT JOIN app_user`, e **isentou os dois — sendo falsa para o segundo**. Uma justificativa passou a valer só para a tabela que ela NOMEIA. Medido ao endurecer: oito outras justificativas não nomeavam a tabela — **as oito estavam certas**, escritas com o nome em português (*"a casa"*, *"a prescrição"*), e ganharam o nome da tabela; a única isenção falsa era a da 152. **E o da ATA ele nunca teria pegado:** era SUBCONSULTA, não JOIN, e a regra só olhava JOIN. Ela passou a olhar as duas formas — é a mesma pergunta com outra sintaxe. *Medido nos dois sentidos: com cada defeito recolocado no lugar, a regra reprova apontando a linha; sem ele, passa.* |
| 153 | **A chamada, o plantão, as atividades e a grade do remédio devolviam 500 para uma data que não é data — cinco fases depois de eu ter consertado isto.** A lista do §9 seguia em `GET /timeline/all`, e **a primeira linha do controlador já dizia o que havia**: `@Query('date') date?: string`, sem o `DataDoDia` que a fase 148 criou para toda data que vem da URL. **Por que o conferidor da 148 não pegou:** ele procurava os nomes `data`, `dia`, `de` e `ate` — **em português** —, e o parâmetro se chamava `date`, em inglês. Era a lição que eu mesmo escrevi naquela suíte, *"lista escrita à mão envelhece"*, e a lista era a DO CONFERIDOR. **Medido no servidor inteiro, pelo inventário de todo parâmetro de URL:** dez `@Query('date')` sem conferência, e **sondadas, quatro devolviam 500** — `GET /checks` (a chamada), `GET /shifts` (o plantão), `GET /activities` e `GET /medications` (a grade do remédio), **as quatro telas mais abertas do turno**; e a linha do tempo respondia **200 sobre um dia qualquer**, o que é pior de outro jeito: responde sem avisar. Mais o `?hora=` da agenda, que ia direto para um `::time` do Postgres — *"quem está na escala às 14h?"* com `14h` devolvia 500 a quem marcava uma consulta. **E um falso verde meu, da própria 148:** a sondagem dela chamava `/shifts?data=nao-e-data` — mas a rota lê `date`; ela ignorava o parâmetro, respondia sobre hoje com 200, e a cobrança passava **sobre um parâmetro que a rota nem lia**. **A correção** aplica o `DataDoDia` às dez, e ganha uma irmã no mesmo arquivo, **`HoraDoDia`** — conferência do que chega pela URL mora num lugar só. **E o conferidor passou a NEGAR POR PADRÃO:** todo parâmetro de URL do servidor tem de estar CLASSIFICADO — data, hora, conferência própria (o `mes`, medido: já respondia em português) ou *não é tempo* —, e nome novo que ninguém classificou reprova com a frase dizendo o que fazer. Um `dataInicio` amanhã não passa por fora só porque ninguém lembrou. *Medido nos dois sentidos: sem o pipe da chamada ele reprova apontando a linha; com um parâmetro inventado sem classe, também.* A sondagem passou a exigir **400**, e não "qualquer coisa menos 500" — a linha do tempo respondia 200 para lixo, e uma cobrança que só proibisse o 500 teria passado por ela. **`GET /timeline/all` estava certa por dentro, e ganhou teste:** a leitura levantou a suspeita de que o educador receberia as oito casas com "0 eventos" — o que diria *"nada aconteceu lá hoje"* sobre casas que ele não alcança —, mas `house_select` é `app_house_in_scope(id)`; o teste guarda que continue assim. **`GET /transfers/pending` saiu.** Ela estava na lista das rotas sem porta de tela com a justificativa *"contagem de transferências à espera, para aviso"* — e devolvia a **lista**, não uma contagem, e **ninguém a chamava**: nem tela, nem aviso, nem teste, nem o servidor de mentira. Era um invólucro *"compatível com a chamada antiga"*, e a chamada antiga não existia mais. Frase de exceção que envelhece é frase que mente. |
| 154 | **A ficha de saúde e a trajetória da criança saíam do sistema sem que a coordenação da casa soubesse quem as tirou.** A fase nasceu de uma conferência pedida pela Fundação em 25/09 (*"confira se todo o sistema continua completo"*): os testes de então (1007) nas duas condições de relógio, sete ensaios, 139 telas, protótipo idêntico, nenhuma tabela sem exercício — **e uma sondagem nas nove rotas que o §9 ainda listava.** Três achados, todos em código que compilava e passava. **(1) As duas exportações POR CRIANÇA gravavam a auditoria SEM CASA** — `exportarSaude` e `exportarTrajetoria` não passavam `houseId` ao `documentos.exportar`, e linha sem casa é linha que a coordenação não lê (149). **O conferidor da 149 não pegou porque olhava só as chamadas de `audit.log`**; a exportação grava por dentro do `documentos.exportar`, que passa adiante a casa que recebe. **(2) A folha do remédio que vai com a criança gravava a casa que a TELA mandava**, e não a da ida, e não dizia qual ida tinha saído (`entidadeId` vazio). **(3) Casa ou data inválida no CORPO derrubava sete exportações com 500** — a escala, os combinados, o estatuto, a grade do remédio, o relatório de período e duas folhas da cozinha, em dezesseis casos. A sondagem de 25/09 tinha visto três; **foi o teste que olhou TODAS as rotas de exportação, tiradas de um `grep`, que achou as outras quatro**. É o defeito da 148 e da 153 pela terceira porta: elas conferiram `@Param` e `@Query`, e nenhuma o `@Body`. **E a leitura das folhas achou um quarto:** as três folhas da cozinha, pedidas por quem não alcança a casa, saíam com o título certo e *"Crianças com restrição: 0"* — **não vazava nada** (medido por cargo, com os ids buscados por fora do RLS: quem é da Casa 03 lê as quatro restrições, quem é da 04 lê zero), mas a folha dizia *"ninguém aqui tem restrição"* em vez de *"não é sua"* (regra 12). **Os consertos:** `casaDoAcolhido` nas duas por criança; a casa da ida sai da `family_stay`, que entrou em `TABELAS_COM_CASA`; o **`CorpoConferido`**, no mesmo arquivo do `DataDoDia` e do `HoraDoDia` — casa tem de ser identificador, dia tem de existir no calendário — em **todas as dezessete** rotas de exportação; e o alcance conferido ANTES do rótulo nas folhas da cozinha. **Dois conferidores estáticos novos:** todo `documentos.exportar` tem de passar `houseId` (medido: sem o conserto da saúde ele aponta a linha), e todo `@Post(...export...)` com corpo tem de usar o `CorpoConferido`. **Medido nos dois sentidos:** com o código de antes, a suíte nova reprova seis de dez; com o de agora, passa. **E dois falsos verdes MEUS durante a própria fase:** a sondagem chamava `/reports/trajetoria/...` e `/reports/export`, que não existem (são `/impacto/...`) — o 404 de rota inexistente passava por recusa. O teste agora recusa `Cannot POST`: é a lição da 153 de novo, *confira que o teste chama o que a rota é*. **E um defeito fora da lista, achado pelo log da suíte:** o **pedido para ler a observação restrita de uma ATA nunca avisava ninguém.** Ele publicava `priority: 'media'`, que o banco não aceita; a notificação era recusada, o barramento escrevia o erro no log — duas vezes por rodada, desde que o pedido existe — e **a técnica e a coordenação nunca eram avisadas**. O contrato `EscalationRequest` sempre disse *"normal, alta ou crítica"*, mas o `publish` era genérico e o compilador nunca comparou. **O `publish` passou a ter o tipo do corpo escolhido pelo NOME do evento**, e o compilador achou esta chamada, e só ela, entre dezesseis. A suíte do pedido ganhou a cobrança que faltava — *o aviso chega à técnica* —, e todas as outras liam a LISTA, nenhuma o AVISO. **E um teste que dependia da hora:** `a-crianca-fora-da-casa-sai-da-grade` reprovou às 00h52 — o item vencido *"de três horas atrás"* caía no dia anterior à internação, e o sistema, certo, cobrava. Nenhum dos dois relógios da suíte cai entre 0h e 3h. A internação do teste passou a começar na véspera. |
| 155 | **Nenhuma escrita cai mais com 500 — e a suíte testava um servidor que não era o que sobe.** A 154 deixou duas medições por fazer, e a fase fez as duas. **A primeira: os erros que só vão para o log.** O barramento engole a falha do ouvinte de propósito (um aviso com defeito não pode desfazer a ocorrência que o publicou), e o pedido de leitura da ATA restrita morreu ali por meses. Agora o barramento guarda cada falha numa lista em memória, e o `test/setup/ouvinte-nao-falha-calado.ts` — um `afterAll` que roda em TODA suíte — reprova quando ela não está vazia, com o evento e o erro. *Medido nos dois sentidos: com o `'media'` da 154 de volta, a suíte do pedido reprova só por ele, mesmo com o teste do aviso desligado.* Nasceu verde nas cento e seis suítes de então. **A segunda: o corpo das rotas que NÃO exportam.** Em vez de escolher mais uma porta — a 148 olhou `@Param`, a 153 `@Query`, a 154 o corpo das exportações, e cada uma achou a porta ao lado —, a sondagem passou por **TODA rota de escrita**, lida do código, com corpo vazio e com corpo de lixo: **28 das 174 respondiam 500, em 35 casos.** Vinte e nove eram a MESMA classe — o banco não reconhecia o formato de um identificador, uma data, uma hora ou um número —, e o `FalhasEmPortugues` não a conhecia: quem só preencheu um campo errado lia *"alguma coisa falhou aqui dentro e o que você fez NÃO foi salvo"*. **E o filtro só estava ligado no `main.ts`:** as suítes montam o app pelo `AppModule`, então **rodavam sem ele** — a suíte testava um servidor, a produção servia outro. O próprio teste do filtro dizia isso num comentário, e ligava o filtro à mão só para si. **O conserto:** o filtro ganhou a classe de formato (`22P02`, `22007`, `22008`, `22003` → 400, com frase) e o `no_data_found` (`P0002` → 404; vinte e nove exceções do banco o usam, todas para "não existe", que é a regra 8), e passou a morar no `AppModule` como `APP_FILTER`. **A cobrança nega por padrão:** `a-escrita-que-nao-cai.e2e.spec.ts` lê as rotas dos controladores, e sair dela é uma linha escrita em `FORA` com a razão — hoje a sessão e os seis atos do relógio, que com corpo vazio PROCESSAM o dia. **E a sondagem achou um sucesso que não acontecia:** marcar estoque baixo respondia `ok: true` sempre — para item inexistente e para item de OUTRA casa, que o RLS filtra calado. A Enfermagem lia "sinalizado" e nada mudava, e é essa marca que põe o remédio na lista de compra. Hoje confere quantas linhas mudaram. *Medido o resto da família:* dos treze `UPDATE` dos serviços que não olham o resultado, os outros doze leem a linha antes na mesma transação, ou mexem só na linha da própria pessoa, ou fecham o anterior antes de um `INSERT` que confere o alcance. |
| 156 | **A coordenação de uma casa redefinia a senha de um educador de OUTRA casa — e recebia a senha nova na resposta.** A fase fez as duas medições que a 155 deixou. **As leituras com lixo:** as 160 rotas `GET`, com casa, pessoa e identificador de lixo — **nenhuma cai**; o filtro da 155 já as cobre, e a cobrança entrou na mesma suíte. **O sucesso que não acontece:** toda rota de escrita chamada pela coordenação da **Casa 04**, primeiro com identificador inventado, depois com a casa e a pessoa da Casa 03 no corpo, e por fim **sobre registros REAIS da Casa 03**, buscados no banco pelo catálogo (`house_id`, `person_id`, ou a ATA, a ocorrência, a receita a que pertencem). As duas primeiras voltaram quase limpas. **A terceira achou seis defeitos.** **(1) A tomada de conta:** `app_reset_staff_password` conferia o CARGO (a coordenação administra educador) e esquecia a CASA — a coordenação da Casa 04 recebia a senha de um educador que trabalha só na Casa 03, e entrava no sistema como ele. O convite (`app_issue_invite`) tinha a mesma falta: o link vai para o e-mail da pessoa, mas a senha dela é embaralhada no ato — tirava do sistema, no meio do plantão, quem não é da equipe de quem pediu. As outras três funções da equipe conferiam a casa desde a 0460. **(2) Quem SAIU de uma casa era administrável por qualquer coordenação**, e aparecia na lista da equipe de todas: "sem vínculo atual" era tratado como cargo institucional. *Foi a segunda rodada da sondagem que achou isto — depois do primeiro conserto, a conta de teste de outra suíte, com o vínculo encerrado, ainda aceitava tudo.* Hoje `app_casa_da_conta_no_alcance` responde pela casa atual ou, sem ela, pela ÚLTIMA, e as cinco funções e a lista usam a mesma resposta. **(3) A ciência no episódio da ATA** conferia só `user_id = eu`: a coordenação da Casa 04 gravava ciência COM COMENTÁRIO num episódio da Casa 03 que ela nem lê — a chave estrangeira não confere alcance, a lição da 146 outra vez. **(4) O acompanhante da internação** era trocado por quem é de outra casa: a política olhava só o cargo, e o serviço fechava o período de quem acompanhava sem ler a internação. **(5) O aviso marcado como ciente** sem existir respondia ok e **gravava a linha de auditoria de uma ciência que não houve.** **(6) O histórico do cofre** de uma criança de fora voltava vazio — *"ninguém abriu o cofre"* —, em vez de *"não é seu"* (regra 12). **A medição das políticas pelo catálogo** confirmou o quadro: das políticas de escrita sem nenhuma função de alcance, as de subconsulta já são recortadas pelo RLS da tabela consultada, as `false` só abrem por função, e as de "só a sua linha" (a própria conta, o próprio aviso) não cruzam casa; sobraram as duas acima e cinco cujos serviços leem o registro sob o RLS antes de gravar. **E um tropeço meu no caminho, que é a primeira lição da lista:** copiei `app_staff_list` da 0460, e a vigente era a da 0990, com uma coluna a mais — a migração quebrou no *"cannot change return type"*, e a cópia teria apagado a cor da linha. **E o conferidor de partições pegou outro:** as duas políticas estavam na migração da `identity`; foram para a `nursing` (1571) e a `shifts` (1572). A redefinição de senha passou a gravar a casa na auditoria (antes nascia sem). **Medido nos dois sentidos:** sem os consertos, as duas suítes reprovam dez testes; com eles, passam, e a terceira rodada da sondagem de alcance voltou limpa. |
| 157 | **A ATA passou a ser das oito às oito — e a regra passou a morar num lugar só.** A Fundação decidiu em 25/09: **diurna 08:00–20:00; noturna 20:01–07:59 do dia seguinte, da data em que começou** (a madrugada do dia 12 é da Noturna 11). Até aqui o sistema usava a hipótese 7h–19h (pendência #4), e ela estava **escrita à mão em seis funções do banco, de três partições** — a passagem que lê as doses e os retornos do turno, a ATA anterior que a próxima equipe lê, a escala que responde quem atende um compromisso, a dose confirmada e a dose "se necessário" —, **no servidor** (`tempo.ts`, numa variável de ambiente), **na tela da passagem** (`h >= 7 && h < 19`), **na escala** e **duas vezes no servidor de mentira**. Agora ela mora em `app_turno_de` e `app_janela_do_turno` (identity/1573), com os dois horários em `app_inicio_do_diurno()` e `app_inicio_do_noturno()`; as seis funções perguntam a elas (1574–1576, cada partição na sua); o servidor e a tela têm o espelho (`tempo.ts`, `frontend/src/turno.ts`). **A fronteira é por minuto**, como a pessoa lê o relógio: 20:00 (e 20:00:59) ainda é diurno, 20:01 já é noturno. **A variável de ambiente saiu** — uma variável é o jeito certo de o servidor discordar do banco em silêncio. **O que prova:** `a-ata-das-oito-as-oito.e2e.spec.ts` classifica onze instantes da fronteira (07:59, 08:00, 19:59, 20:00, 20:00:59, 20:01, 23:59, 00:00, 06:00, 07:59 e 08:00 do dia seguinte) no banco E no servidor, confere que a tela tem os mesmos dois horários, mede as janelas da Diurna e da Noturna de 11/09, e **pergunta ao CATÁLOGO** se alguma função ainda tem 07h/19h escrito. **Foi essa pergunta que achou a sexta função** — a dose "se necessário" (1390) —, que a minha varredura nos arquivos não viu porque olhava uma lista montada por mim. **E o ensaio de uso, rodado à 00h11, achou mais duas no servidor de mentira** — a janela do retorno da criança e a semente dele, escritas como `em(0, 7)` e `hora < 7`, sem a hora entre aspas que a busca procurava. Com elas, o protótipo mostrava na ATA o remédio pela regra nova e o retorno pela velha, e as duas consultas discordavam; às 22h, quando o ensaio tinha passado, os dois caminhos concordavam por coincidência. *Medido nos dois sentidos:* com as telas de antes da 157, na mesma hora, o ensaio só acusava a frase da escala. E o registro feito **sem internet** às 02:00 e sincronizado depois cai na Noturna do dia anterior: o instante que conta é o do aparelho, e a suíte lê a execução de volta pelo `app_turno_de`. |
| 158 | **A criança de outra casa deixou de parecer uma criança sem nada.** A medição que a 156 deixou: toda leitura `GET` do servidor, pedida pela coordenação da **Casa 04**, com os registros REAIS da Casa 03 no lugar de cada `:id`, buscados no banco que a suíte deixa povoado. **O critério foi o conteúdo:** resposta com o nome de uma criança ou de alguém da equipe da Casa 03 é vazamento. **Não vazou nada.** As duas respostas com nome da Casa 03 eram de crianças TRANSFERIDAS para a Casa 04 — a continuidade do cuidado manda a casa que recebe enxergar (§7.2) —, e a criança que ficou só na Casa 03 não aparece. **Mas medido pelo STATUS, 24 leituras respondiam 200 VAZIO a quem é de fora** — e o vazio dizia coisas falsas: **o dossiê listava cada documento exigido como FALTANDO** (*"esta criança não tem certidão"*), a saúde respondia *"nenhum atendimento"*, contatos, memórias, idas com a família e o rastro de relatório vinham vazios. É a regra 12. **O conserto é um só, na porta:** `@RegistroDaRota('personId', 'person')` declara de que tabela é o parâmetro, e o guarda `RegistroNoAlcance` (kernel) pergunta ao banco, COM a identidade de quem pede, se ele enxerga a linha — a pergunta é o próprio RLS, e nenhuma regra de alcance nova foi escrita. Está em **39 leituras**: as 24 medidas e toda leitura de criança (`:personId` em qualquer partição e `/people/:id`), com cobrança estática que nega por padrão a rota nova sem a declaração. **O rastro de relatório foi a exceção de ordem:** lá a conferência mora no serviço, DEPOIS da recusa por cargo, para o educador continuar recebendo *"quem lê o rastro é a coordenação ou a gestão"* e não um "não encontrado" que não ensina nada. **Dois testes antigos cobravam o 200 vazio** e foram reescritos com a razão: o da saúde, e o do rastro — cujo comentário dizia que distinguir "nada aconteceu" de "não é sua casa" exigiria olhar por fora do RLS; não exige, porque a pergunta é feita com a identidade de quem lê. **E três ataques que o pedido da Fundação nomeia, agora com teste:** a sessão antiga de quem foi desligado é recusada na próxima chamada (já era, sem teste); o educador não troca o próprio cargo pela API (já era); e o educador da Casa 03 digitando na URL o id de uma criança da Casa 04 recebe 404. |
| 159 | **Cada casa define o horário dos seus turnos.** Pedido da Fundação em 26/09: *"deixe o coordenador, educador líder, equipe técnica mudar de qual horário a qual horário fica o turno da manhã e da noite […] quando alterarem, o dia seguinte já sai no novo horário […] fica mais fácil para organizar na realidade de cada casa."* A 157 tinha posto a regra num lugar só; esta fase fez esse lugar perguntar PELA CASA. **A casa diz o diurno** (*"o diurno vai das 07:00 às 19:00"*) **e o noturno é o resto do dia** — começa um minuto depois e vai até o minuto antes do diurno seguinte. Dizer só o diurno é o que impede buraco e sobreposição. **Vale a partir do dia seguinte, nunca antes:** a ATA que passou guarda a janela que tinha, e a noite de HOJE termina no início do diurno NOVO de amanhã — se a casa antecipa de 08:00 para 07:00, a noturna de hoje acaba às 06:59 e nenhum minuto fica sem turno. **Quem muda:** coordenação, Líder Diurno e equipe técnica DA CASA, os três que o pedido nomeou e os mesmos que montam a escala; a coordenação de outra casa recebe 404. **Nada se apaga:** `house_shift_hours` só cresce, com autor, data e motivo opcional, e cada mudança vai à auditoria da casa; duas mudanças no mesmo dia, vale a mais recente. Casa sem configuração fica no padrão de 25/09. **As versões da regra sem casa SAÍRAM** — uma função que esquecesse a casa responderia o padrão calado —, e a suíte da 157 ganhou a pergunta ao catálogo que conta os argumentos de cada chamada. **Onde aparece:** um cartão *"Horário dos turnos"* na Escala, que mostra o horário de hoje, avisa *"a partir de DD/MM"* quando amanhã muda, **mostra como o noturno fica ANTES de gravar**, e lista quem mudou; a passagem abre o plantão pelo turno de agora DA CASA; a data do plantão noturno de madrugada sai do banco pelo horário da casa. A ATA Geral, que é das oito casas, fica no padrão. **Provado:** `o-horario-de-cada-casa.e2e.spec.ts` — padrão sem configuração, os três cargos e a recusa aos outros, hoje intacto e amanhã novo, a noite de hoje emendando no diurno novo, a outra casa intocada, histórico e auditoria; e o ensaio de uso faz a coordenação mudar o horário pela tela. |
| 160 | **Quem visitou, e não só quem podia — e a portaria entra no sistema.** O PROMPT MESTRE de 25/09 perguntou pelas visitas e o inventário respondeu: o sistema sabia QUEM podia visitar (92, 1500) e não sabia QUEM VISITOU; a portaria conferia uma folha em papel e a entrada e a saída não ficavam em lugar nenhum. **Quatro decisões do humano em 26/09** estão aqui: (a) **a portaria tem LOGIN MÍNIMO** — isto revê a decisão de 09/09, em que ela ficava só com o papel; (b) **fora do dia, do horário ou da validade combinados, a entrada é RECUSADA**, salvo exceção com motivo escrito pela coordenação, pela técnica ou pelo líder, e a portaria não abre exceção; (c) **a contagem de uma criança mora SÓ no perfil dela** — a regra passou de *"nenhuma contagem por criança"* a *"nenhuma comparação entre crianças"*; (d) **os visitantes saem por NOME, com o número ao lado**, nunca ordenados por quantidade. **O cargo `portaria`** (identity/1590) tem vínculo com a casa e mesmo assim NÃO a alcança: `app_house_in_scope` e `app_casas_no_alcance` respondem NÃO a ela (1591), porque quase toda política do banco se apoia nelas e o vínculo, sozinho, lhe daria perfis, saúde, relatos e ATA. Ela vê pela função `app_portaria_da_casa`, e só a linha da própria casa se abre para ela (1593 — sem isso ela entrava sem casa nenhuma: o `/users/me` e o `/houses` voltavam vazios, **achado ao escrever a suíte, não ao abrir a tela**). **As tabelas** `visit` e `visit_correction` (people/1592): documento conferido obrigatório, uma visita aberta por visitante (o toque duplo não conta duas), a exceção guardada com o motivo, e a visita esquecida aberta se CORRIGE com o antes e o depois — nunca por DELETE; entrada, saída e correção vão à auditoria DA CASA. O visitante ganhou **RG, nome social e validade** da autorização; a criança fora da casa (internada, com a família) também recusa, pela mesma `app_ausente_da_casa`. **Na tela:** a Portaria virou o PORTÃO — *"Na casa agora"* com a saída num toque, a lista por criança com o combinado e a frase que diz por que alguém está fora dele, a busca pelo nome de quem chegou ou da criança (a lista inteira da Casa 03 tinha dez telas de altura, **visto na foto**), a exceção só para quem abre, e a folha em papel continua para quem responde pelo cadastro, que é o que o servidor diz em `podeGerarFolha`. No **perfil da criança**, a seção *Visitas*: no período, no mês, no semestre, no ano e desde o início; quem visitou, por nome; as visitas uma a uma com quem registrou; e o relatório em Word com finalidade. Educador e líderes também registram no portão. **Uma cópia de lista achada no caminho:** `Setores.tsx` tinha os nomes dos cargos escritos à mão, e ficaria sem a portaria — passou a ler `rotulos.ts` (lição da 145). **Provado:** `a-visita-entra-e-sai.e2e.spec.ts` — dezessete testes: a portaria vê o portão e só ele (nem perfil, nem visitas da criança, nem outra casa, e pelo banco `app_house_in_scope` falso e zero casas), documento obrigatório, duplicada 409, validade vencida recusada com a frase, exceção só com motivo, educador sem exceção, dia errado recusado, correção só dos três cargos com o antes guardado, contagem e nomes em ordem alfabética lidos como OUTRO cargo (152), relatório com auditoria da casa, e a outra casa intocada; e o `ensaio:uso` percorre a portaria e a coordenação pela tela. |
| 161 | **O armário diz a verdade, e a nota fiscal presta contas.** O inventário do PROMPT MESTRE achou que **a dose dada com o armário em zero não aparecia no saldo**: `greatest(quantidade - 1, 0)` deixava o saldo em 0 enquanto o gatilho gravava o `consumo` — duas contas que discordavam sem ninguém saber, o "negativo calado". **Três decisões do humano em 26/09:** (1) **o saldo fica NEGATIVO, com aviso** — o item aparece *"saiu mais do que havia registrado — conferir o armário"* até alguém contar; **a dose nunca é bloqueada**; (2) **a nota fiscal é SEPARADA do armário** — ela presta contas, e a entrada continua sendo lançada por quem guarda a caixa; (3) **nota repetida é RECUSADA** — mesmo CNPJ e mesmo número, na mesma casa, e a recusa diz quando e por quem a primeira entrou. **O que entrou:** a entrada guarda **de onde veio** (compra, doação, farmácia pública, família, hospital), **o lote e a validade**; **descarte, perda e devolução** são saídas com nome e motivo, e não tiram mais do que há (*"faça a contagem antes"*); a nota ganhou **CNPJ conferido pelos dígitos** e **itens** com quantidade, valor unitário, lote e validade (`medication_purchase_item`) — sem total informado, o total é a soma; com os dois, a diferença é AVISADA (frete, desconto), não recusada. **As métricas do remédio** (`GET /medications/metrics`) são da CASA e por remédio, em ordem alfabética: doses dadas, com atraso, recusadas e não dadas; o armário hoje (negativos, vencidos, vencendo, baixos); as notas e o gasto — **nunca por criança nem por quem deu**, e o aviso diz que recusa é direito da criança. **Dois relatórios em Word:** o do armário, e o das notas com os itens e **a imagem de cada nota digitalizada** — a folha ganhou `imagens`, com o tamanho lido do cabeçalho do PNG ou do JPEG para não deformar (a internação, na 163, usa o mesmo). A chave do arquivo da nota não é concedida ao aplicativo: a exportação abre cada nota pela MESMA função da tela, e a abertura fica registrada. **E o que o inventário achou nas políticas:** `mov_insert` e `stock_update` eram `WITH CHECK (true)` — a chave estrangeira confere que o item existe, não que ele é seu (146), e **uma consulta direta escrevia movimento no armário de OUTRA casa**. As duas conferem a casa. *Medido nos dois sentidos: com a política antiga no arquivo da migração, o teste reprova; com a nova, passa* — e a primeira tentativa de medir, mexendo no banco à mão, passou por engano, porque o preparo da suíte reconstrói o banco pelas migrações. **Um ensaio que a tela nova enganou:** o `ensaio:uso` achava o saldo na primeira linha com o nome do remédio, e os números do mês passaram a vir antes; ele agora procura dentro da lista do armário. **Provado:** `o-armario-diz-a-verdade.e2e.spec.ts` — quinze testes. |
| 162 | **A cozinha recebe a lista, o pedido se edita com histórico — e o relatório do período passa a contar o último dia.** **Duas decisões do humano em 26/09:** (1) **"Selecionar todos" grava UM PEDIDO POR CRIANÇA** — marcou doze, são doze pedidos com a mesma data, quantidade e finalidade, gravados juntos e **tudo ou nada** (`app_pedir_a_cozinha_em_lote`): uma criança de outra casa na lista recusa o lote inteiro, com a frase *"Nada foi registrado — confira a lista"*, em vez de gravar onze. O `batch_id` liga os do mesmo gesto, e cancelar um não mexe nos outros. O lanche continua podendo ser da casa toda, num pedido só; a cesta é sempre por criança. (2) **Editar** é de quem pediu, da coordenação, da técnica e do líder, **enquanto o pedido estiver aberto e a data não tiver passado** — depois do dia, só cancelar, porque a cozinha já serviu; a nova data também não vai para o passado. O antes e o depois ficam em `kitchen_request_change`, com motivo e autor, e *"nada mudou"* não vira histórico. Na tela, a escolha das crianças usa os botões de marcar da casa (os mesmos dos dias da visita) — **a primeira versão, com caixas de marcar dentro de `label`, saiu torta na FOTO**: o `label` do sistema é rótulo de campo. **As refeições da casa** (`GET /reports/period/meals`, aba nova na Cozinha): por refeição — chamadas, quantas vezes a criança comeu, parcial, recusa, ausência, dieta adaptada —, **nunca por criança**, com o aviso de que recusa é direito da criança. **E o defeito achado ao escrever essas métricas:** o relatório do período comparava o INSTANTE da chamada com DATAS (`k.reference_at BETWEEN j.de AND j.ate`), e a data vira meia-noite do COMEÇO do dia — **tudo o que aconteceu no último dia do período ficava de fora**, e a meia-noite era a do fuso da sessão. A pergunta foi ao catálogo: seis vezes em `app_periodo_da_casa`, uma em `app_periodo_da_casa_alimentacao`, e em mais nenhuma função. *Medido nos dois sentidos, com o arquivo da migração inteiro:* com a comparação antiga, o teste reprova; com a nova, passa — e a primeira tentativa de medir, com `-t`, reprovou nos dois lados, porque a chamada de refeição é criada no teste anterior. **Provado:** `a-cozinha-recebe-a-lista.e2e.spec.ts` — onze testes; a chamada de refeição dele mora 400 dias atrás, fechada, fora de toda janela das outras suítes (145). |
| 163 | **Três temas, a Portaria em cartões com a foto 3×4, e botões de verdade na coluna.** Pedido da Fundação em 27/09: *"quero mais temas além de claro e escuro, confira se tudo fica legível"*, *"as informações estão apertadas"* na Portaria, *"não vi a foto 3×4 de cada visitante"*, *"quero botões mais bonitos"* na coluna, e *"o período da casa parece um traço"*. **Duas decisões do humano:** o tema novo é o **alto contraste** (preto sobre branco, bordas de 2px, foco grosso — para quem enxerga pouco e para o celular no sol); e a foto 3×4 é anexada pela **técnica e pela coordenação**, e a portaria só a vê grande para conferir com o documento. **O tema** deixou de ser coisa do protótipo: vale no sistema de verdade, gira claro → escuro → alto contraste num botão só, e fica lembrado NO APARELHO (nunca na conta — o celular da casa passa de mão em mão). O alto contraste ganha do "escuro do sistema operacional", porque quem o escolhe escolhe por necessidade. **A conferência de legibilidade achou o buraco que ninguém tinha visto: o `ensaio:acessibilidade` media SÓ o tema claro** — o Chromium sem tela abre claro —, e o escuro, que existe desde a fase 50, nunca tinha sido medido. Hoje ele roda os três: **432 telas, nenhuma violação de WCAG 2.1 AA**. **A Portaria** virou um cartão por visitante: a foto 3×4 à esquerda (vem sozinha, sem botão; toque para ver grande), o nome grande, os dados em linhas com rótulo — vínculo, documento, quando pode vir, atenção —, o aviso de "fora do combinado" em destaque, e as ações na largura toda; a busca "Quem chegou?" subiu para o alto; no monitor os cartões ficam lado a lado. Sem foto, o cartão diz *"peça um documento COM FOTO"*, e técnica e coordenação têm ali mesmo **"Anexar foto 3×4"**, com a câmera do celular e a prévia antes de sair do aparelho. **A coluna do monitor** ganhou botões: cada porta com o desenho num azulejo, o item aberto preenchido na cor da marca (como a aba do celular), movimento curto ao passar o mouse — desligado para quem pediu menos movimento no sistema. **O "Período da casa" era um traço com duas barrinhas**; virou um calendário com o intervalo marcado. Tudo fotografado no Chromium nas duas larguras e nos três temas antes de entrar; o `ensaio:uso` troca o tema e anexa uma foto pela tela. |
| 164 | **A voz dos documentos.** Pedido da Fundação em 27/09: *"vários [documentos] possuem travessão do seu raciocínio; confira todos os documentos que geramos e conserte; todos têm que parecer escritos por humanos com experiência em acolhimento; fique como regra para todos os futuros relatórios ou documentos para baixar"*. Os documentos saíam com a voz de quem construiu o sistema: travessões, maiúsculas de ênfase, aspas, e ressalvas que defendiam a regra (*"a folha não diz por que alguém não está nela, de propósito"*, *"o sistema não avalia"*). **Reescritos, no servidor e no protótipo:** a ATA, a escala, os combinados e as regras de convivência, a ocorrência, a saúde, a grade e a folha da medicação para a convivência familiar, o armário e as notas fiscais, a cozinha (lanche, cesta, restrições), a relação de visitantes da portaria, o relatório de visitas, o relatório do período, o relatório técnico e o do trabalho social, o timbre e a marca de rascunho do Word. **E o roteiro da Casa 03**, que era um diário de mudanças com a minha voz: reescrito como roteiro de observação, com a numeração das tarefas mantida (o `ensaio:roteiro` as procura por número); o anterior foi para `docs/historico/`. **A conferência achou dois defeitos que não eram de estilo:** a **folha da escala imprimia 08:00 e 20:00 fixos**, quando desde a 159 cada casa define o horário dos turnos (hoje ela pergunta `app_horario_da_casa` para o primeiro e o último dia, e diz se o horário mudou no período); e o **relatório de visitas imprimia como ressalva o aviso da TELA** (*"quantidade de visitas não é avaliação da família"*), reaproveitado por `ressalva: d.aviso` — o armário no protótipo fazia o mesmo. **A regra virou teste:** o `a-voz-dos-documentos.spec.ts` lê pelo compilador do TypeScript todo texto que entra num objeto de folha, nos `*-folha.ts` e no relatório técnico e do período, e recusa travessão, maiúscula que não seja sigla, aspas, *sistema*, *de propósito* e *não é avaliação*; recusa `ressalva:` alimentada por `.aviso`/`.message`; e confere o roteiro. Medido nos dois sentidos: o roteiro antigo dá 335 recusas, e a ressalva emprestada volta a reprovar. É o item 10 do §5. |
| 165 | **O relatório da internação em um Word só, a câmera no anexo, o mês como rascunho, e o cargo da época.** Do pedido de 25/09, seções 12 a 16, 18, 21, 22 e 32; três decisões de 27/09 (§10). **O relatório da internação** (`internacao-folha.ts`): capa com o timbre, identificação com entrada, saída e tempo de internação, o motivo, quem acompanhou (com o cargo da época), os registros de cada dia em ordem, a medicação dada pelo hospital, o encerramento, e a seção de **anexos em página nova**, com as fotos e **as páginas dos PDFs do hospital como imagem**, desenhadas no servidor por `pdfjs-dist` e `@napi-rs/canvas` num processo à parte. Baixam a técnica, a coordenação, os líderes e a gestão; o acompanhante consulta na tela. **O anexo:** `EscolherAnexo` (`anexos.tsx`) oferece *Tirar foto agora* e *Escolher da galeria* no celular, *Usar a câmera do computador* quando o navegador tem câmera e a pessoa autoriza, e *Selecionar arquivo* sempre; a permissão negada vira frase, e não tela quebrada; prévia, ampliar, descartar e tirar outra antes de enviar. Serve à internação e à foto 3×4 do visitante, que só abria a câmera. No servidor: **categoria do documento** (receita, atestado, relatório médico, exame, encaminhamento, foto de documento, outro), o **arquivo cortado** recusado pela marca de fim (`conferirInteireza`, ligada na internação), e o **mesmo arquivo duas vezes** recusado pela soma, antes de gravar no disco. **O mês como rascunho** (`shift_draft`, fora de `shift_assignment` para nenhuma das nove leituras da escala o cobrar): repetir copia o mesmo dia da semana quatro semanas antes; quem saiu da Fundação fica de fora, pelo nome; o rascunho mostra quem já está escalado noutra casa no mesmo turno; incluir, retirar, publicar e descartar com motivo; só quem monta vê. **O cargo da época** (`app_user_role_period`, gatilho em `app_user`, `app_user_cargo_em`): a linha da ATA, o pedido de leitura, a escala, o trabalho da equipe e o relatório da internação mostram o cargo de quando o registro foi feito. **O papel mudou para todos os documentos do servidor:** A4, margens de 3 e 2 cm, Arial 12, entrelinha 1,5 (§4.8); o servidor saía em Calibri 11 e margem de 1,9 cm, diferente do protótipo aprovado. **Três defeitos achados no caminho:** os anexos eram numerados comparando a data como texto, sem milissegundos, e dois anexos no mesmo segundo saíam em ordem trocada; a folha de saúde montava a unidade com travessão dentro do SQL, onde o conferidor da 164 não olhava (agora olha); e **o colírio das 07:30 do protótipo era dose da NOITE desde a regra de 25/09**, e entre a meia-noite e as 6h o plantão diurno aberto ficava sem dose, reprovando o ensaio da passagem só nessa hora (lição da 157). |
| 166 | **A simulação de um ciclo completo, e o que ela achou.** A seção 38 do pedido de 25/09, como suíte: `um-ciclo-completo-da-casa.e2e.spec.ts` passa dois dias e o dia de hoje na Casa 03 pelas rotas de verdade, cada ato com o cargo de quem o faz, e no fim confere cada relatório contra os fatos (as duas ATAs, a internação, as visitas, as refeições, o armário e as notas). As crianças são da própria suíte, cadastradas e desligadas por ela; o que só acontece no instante presente (portaria, cozinha) acontece hoje, e a virada 20:00/20:01/06:00/07:59/08:00 é conferida pela mesma regra que os relatórios usam. **Três defeitos, todos invisíveis teste por teste:** (1) **não havia como cadastrar alergia, condição de saúde nem restrição alimentar** — as duas tabelas eram lidas pelo perfil, pela chamada do almoço, pela folha da cozinha e pelo resumo de saúde que vai ao hospital, e só a semente as escrevia; agora há rota, tela no perfil e encerramento com motivo (`saude-do-perfil.service.ts`, people/1623); (2) **as políticas de escrita dessas tabelas conferiam o cargo e não a casa** (lição da 156) — pela rota a recusa vinha por coincidência, porque o `RETURNING` exige poder ler a linha, e o teste exercita a política sem esse atalho, medido nos dois sentidos; (3) **a ATA em Word não trazia as linhas que a equipe escreveu no turno**, nem os adendos: saía o corpo por tópicos, e o que cada profissional escreveu, com nome e hora, ficava fora do papel. Agora sai em ordem de horário, com o cargo da época; a observação restrita vai só como contagem. **E o relatório final do pedido** (§42 e §43): `docs/historico/relatorio-final-da-auditoria-25-09.md`, com os achados por gravidade e a matriz de funcionalidades, dizendo também o que não foi testado. |
| 167 | **Dois anos de casa, e a tela que levava 15 segundos.** O que o pedido de 25/09 deixou sem medir (§41). O `ensaio-carga.ts` era da fase 51 e não conhecia nada das últimas trinta fases: passou a semear o portão (familiares e duas visitas por semana), o armário (trinta remédios por casa com baixa diária), a nota da semana, os lanches do dia, a escala, os dois turnos com ATA e seis linhas de equipe em cada, e a medir 31 rotas pelo HTTP com a conta que usa cada tela. **Com 24 meses: as métricas do remédio num ano, 15 310 ms.** A consulta era simples; a causa estava na política `adm_select`, que perguntava `app_person_in_scope(person_id)` a cada dose lida (0,26 ms por chamada, 52 mil doses). A regra 15 do §5 já mandava trocar a pergunta por linha por um conjunto desde a 0920, e só quinze políticas a seguiam. **A 1624 troca as 172 chamadas restantes, em 119 políticas, lidas do catálogo**: casa por `= ANY (ARRAY(SELECT app_casas_no_alcance()))`, pessoa por `IN (SELECT app_pessoas_no_alcance())`, função nova. A equivalência está escrita na migração (a única coluna de pessoa anulável já pergunta `IS NULL` antes; nenhuma política usa as funções sob `NOT`) e é cobrada pessoa por pessoa e cargo por cargo, e o catálogo reprova política nova que volte à pergunta por linha. Achou também: **a ATA do turno anterior** calculava a janela de todos os plantões da história (605 ms; a 1626 olha os quatro mais recentes, porque os dois turnos de um dia começam dentro dele, e a suíte compara com a busca antiga em cada hora de 45 dias com troca de horário no meio); **a auditoria de uma criança** não usava o índice parcial por faltar a condição dele (377 ms para 10 ms); **o movimento do armário** sem índice em `stock_id` e **a última dose** do painel da Enfermagem lendo a história inteira (1625). Depois: nenhuma rota acima de 300 ms, três entre 100 e 130 (os relatórios de seis meses e de um ano, e a lista das internações). De passagem, o `EscalaController` era o único sem `@Inject`, e fora do `tsc` (no `tsx` do ensaio) respondia 500 |
| 168 | **As bordas do uso: a sessão que termina, a fila de outra pessoa, o voltar, o aparelho cheio, a virada do ano e o 29 de fevereiro.** O §39 do pedido de 25/09, que o relatório final deixou sem teste. Seis casos levantados, cinco defeitos. **A sessão que termina com a tela aberta:** o servidor já dizia *"o que você digitou não foi salvo"*, e o único caminho era Sair, que desmonta a tela; agora o 401 de quem tinha sessão abre a entrada POR CIMA da tela, **na mesma conta** (o e-mail não se troca ali: outra pessoa assumindo a tela escreveria em nome de quem estava), e a pessoa salva outra vez. Nada é guardado no aparelho para isso: o token continua só em memória. **A fila de outra pessoa:** o registro guardado sem sinal subia com a identidade de QUEM ESTIVESSE ENTRADO quando o sinal voltasse. No computador da casa, o relato da educadora ia para o servidor assinado pelo colega. Agora cada registro leva `autorId`, só sobe com a sessão dessa pessoa, e o servidor não aplica operação de outra conta (`aguardando_autor`: fica no aparelho, e a folha da fila diz *"há 1 registro de outra pessoa"*). **Duas abas:** mandando a mesma fila juntas, as duas recebiam resposta certa, mas a segunda gravava *"duplicada"* por cima do *"aplicada"* da primeira e o servidor passava a dizer que a operação nunca tinha sido aplicada; o registro não rebaixa mais o que foi aplicado, a falha da corrida vira duplicata e não conflito falso, e no aparelho o envio pede a trava do navegador e relê a fila antes (doze rodadas seguidas de corrida na suíte). **O voltar:** o aplicativo não registrava nada no histórico, e o voltar do celular saía da página, levando sessão e texto; agora volta de tela, com folha aberta não faz nada (é onde está o texto), e sair da página pede confirmação. **O aparelho cheio:** a gravação que o IndexedDB recusava subia como *"sem conexão"*, e a tela dizia *"fica guardado neste aparelho"* sobre um registro que não estava em lugar nenhum; agora diz que NÃO foi salvo e pede o papel. **O 29 de fevereiro** (1627): `app_aniversarios_proximos` decidia o 28 pelo ano CORRENTE; em ano bissexto, depois de fevereiro, pedia `make_date(ano+1, 2, 29)` e **a lista de aniversários da casa daria erro de março a dezembro de 2028**; e em 2027 marcaria 28/02/2028, num ano que tem o 29. O teste que existia refazia a fórmula no SQL do próprio teste e perguntava em 2026, ano comum antes de ano comum; hoje pergunta à função, com o dia de referência escolhido (`app_aniversarios_em`). A função também não conferia o alcance da casa, sendo `SECURITY DEFINER`; confere. **A virada e fevereiro, provados:** a escala de janeiro copia dezembro e a de março copia fevereiro pelo dia da semana; a noite de 31/12 é plantão do dia 31, e a de 29/02 termina em 1º/03. Tudo medido nos dois sentidos, e a folha nova no `ensaio:acessibilidade` nos três temas |
| 169 | **As quatro superfícies que a sondagem de alcance nunca tinha visto.** As sondagens das fases 156 e 158 passaram a coordenação da Casa 04 por todas as rotas com registros REAIS da Casa 03, e deixaram quatro superfícies sem dado: o pedido da cozinha, a credencial do cofre, o acompanhamento e a foto de memória. E foram feitas à mão, e se perderam com a sessão delas. Agora é suíte (`o-alcance-das-quatro-superficies.e2e.spec.ts`): cria um registro real de cada na Casa 03 pelas rotas de verdade, passa a coordenação da Casa 04 (com a senha do cofre confirmada, senão o 403 dela mediria outra coisa) por vinte e nove rotas, de leitura e de escrita, **inclusive com a criança DELA na rota e o registro da Casa 03 no outro parâmetro**, e confere no banco que nada mudou. **Nenhuma escrita passou e nenhum dado vazou.** Mas quatro leituras respondiam 200 VAZIO a quem é de fora, a classe da fase 158 nas portas que ela não olhou (casa pela consulta, e `POST`): a lista e o resumo dos pedidos da cozinha diziam que a Casa 03 não tinha pedido nenhum, a lista de acompanhamentos dizia que não tinha pendência, e **a lista do cofre dizia que a criança não tinha nada guardado, e ainda gravava na auditoria que a coordenação da Casa 04 tinha aberto o cofre dela**. As quatro respondem 404 agora, com a frase de sempre, e a auditoria não registra a abertura que não houve. Medido nos dois sentidos. *E um tropeço meu, que a rodada do relógio adiantado pegou:* a suíte nova gerava os acompanhamentos do mês corrente da Casa 03, a geração é por casa e idempotente, e quando ela rodava antes da suíte dos relatórios esta encontrava tudo gerado e reprovava quatro testes; na primeira rodada a ordem foi outra e passou. Ela gera agora um período de 2020, que ninguém mais usa. **Suíte que dispara uma geração da casa inteira mexe no que as outras esperam encontrar** |
| 170 | **A sondagem de alcance virou suíte permanente, e achou 41 leituras que mentiam para quem é de fora.** A 158 passou a coordenação da Casa 04 por toda leitura, com registro real da Casa 03, e foi feita à mão: se perdeu com a sessão. Agora é `zz-a-sondagem-de-alcance.e2e.spec.ts`, e um sequenciador do Jest (`test/setup/sequenciador.js`) a põe POR ÚLTIMO no `npm test`, sobre o banco que as outras suítes deixam povoado. Ela lê dos controladores toda leitura que aponta para uma casa ou uma criança, troca cada parâmetro por um registro real da Casa 03 (o `@RegistroDaRota` diz a tabela; sem ele, um mapa escrito que nega por padrão), e pede como a coordenação e o educador da Casa 04: reprova sucesso, erro 500 e nome de alguém que só é da Casa 03. **Na primeira rodada, 41 leituras que recebem a casa pela CONSULTA** (`?houseId=`) respondiam 200 vazio: *a Casa 03 não tem chamada, ocorrência, remédio, acolhido, internação nem rotina*. Nada vazava; o vazio mentia, a classe da 158 nas portas que ela não olhou. O conserto é um lugar só (`CasaDaConsulta`, no `AppModule`, pela lição da 155): toda leitura com `houseId` ou `personId` na consulta pergunta o alcance depois da sessão, e o fora do alcance é 404. A portaria, a quem a regra geral diz não de propósito, declara `@CasaConferidaNoServico` com o motivo. Nove testes antigos cobravam o vazio como se fosse o certo, e passam a cobrar a recusa. Na rodada inteira: 250 pedidos, nenhum achado. **As escritas não entram**: com corpo vazio, a recusa por campo faltando vem antes da pergunta de alcance. **E a decisão de 27/09 (§10, item 12): a Enfermagem baixa o relatório da internação**, nas três cópias da lista e no mapa de alcance |
| 171 | **A sondagem de ESCRITA entre casas virou suíte permanente.** A da fase 156 achou a tomada de conta e se perdeu com a sessão dela. Agora é `zz-b-a-sondagem-de-escrita.e2e.spec.ts`, e roda depois da de leitura, por último no `npm test`. A coordenação da Casa 04 (com a senha confirmada) passa por toda rota de escrita, lida dos controladores, com um registro real da Casa 03 em cada parâmetro (mapa pela rota, que nega por padrão) e um corpo genérico que traz a casa, a criança e a pessoa da equipe da Casa 03. **A prova não depende do status**: com corpo genérico, parte das rotas recusa por formato antes de perguntar o alcance. A prova é o banco: uma fotografia de toda linha da Casa 03, em toda tabela que chega a ela por casa, criança ou pessoa da equipe, montada do catálogo e tirada antes e depois de CADA rota. Reprova a rota que muda uma linha, a que responde sucesso sem mudar nada, e a que dá 500. **Cerca de 170 rotas sondadas (o número varia com o que as outras suítes deixam no banco: 168 e 171 nas duas primeiras rodadas), nenhuma escrita passou.** Achou duas respostas erradas: **(1)** a edição do perfil respondia *"ok, nada alterado"* à Casa 04 quando o corpo não trazia campo do perfil, porque a saída vinha antes da pergunta de alcance; **(2)** abrir o anexo de uma ocorrência da Casa 03 dava **500**, porque a recusa certa do banco (`fora_de_escopo`) não era traduzida. As duas respondem 404. Ficam de fora, com o motivo escrito: a sessão, os atos do relógio, a ATA Geral (é das oito casas) e os avisos (são da pessoa). Ficam **sem dado** no banco que a suíte deixa: os acompanhamentos (a suíte dos relatórios apaga todos para montar a dela; eles têm a suíte da 169), as transferências (as da Casa 03 vão todas para a Casa 04, que é destinatária legítima) e os rascunhos da escala (a suíte deles trabalha na Casa 04) |
| 172 | **A barra do topo deixa de repetir o nome em título grande, e o círculo do cargo chega ao painel do plantão e à linha do dia.** Os dois ajustes que a frente visual (150 e 151) deixou para a Fundação escolher, escolhidos em 28/09. Antes de mexer, as telas foram fotografadas no Chromium, no celular e no monitor (lição da 150). **O topo**: o nome de quem está usando ocupava um título de 22px, e ele já estava no círculo do cargo logo acima; a casa se repetia no rótulo de cada tela. Agora nome, casa e e-mail são uma linha só, do tamanho de uma confirmação de qual conta está aberta, e continua sendo o `h1` da página. **O círculo**: o líder das 22h pergunta *"quem está em quê"* e também *"de que setor"*; o painel e a linha do dia mostravam só o nome. O cargo sai do servidor por `app_user_cargo` (a 1628 refaz `app_shift_board` com a coluna nova, e a lista de substituições e a linha do dia ganham o mesmo campo), **nunca por JOIN em `app_user`**: o teste lê como o educador que NÃO é o responsável, e, medido com a leitura sob RLS, o cargo vinha nulo (lição da 152). O círculo fica no fluxo do texto, ao lado do nome, que continua escrito; na linha do dia ele só aparece quando o responsável é uma pessoa, porque o registro feito por outro tem dois nomes e um círculo diria metade. O protótipo responde igual ao servidor (`cargoPeloNome`) |
| 173 | **Uma casa nasce e vive noventa dias, e o sistema de verdade é aberto pelo navegador.** Pedido de 28/09: *"simule o uso do sistema como se fosse uma casa real por 90 dias"*. A ARM1, vazia na semente, nasce do zero (o gestor cria a coordenação, o convite chega pela caixa de e-mail e vira senha, a coordenação monta a equipe com convite, o horário dos turnos e a rotina) e vive de 16/11/2026 a 13/02/2027 com o **relógio andando** (`scripts/simulacao-da-casa.sh`: o `faketime` lê um arquivo que a simulação reescreve antes de cada ato, e o banco e o servidor andam juntos; o relógio do dia roda às 05h como o cron). Cinco crianças no primeiro dia com foto, certidão, avó com foto 3×4 e visita autorizada; a nota da farmácia e o armário; a escala do mês, depois repetida mês a mês pelo rascunho; plantões, passagens, recebimentos, ATAs, chamadas das três refeições, doses, atividades; visitas de fim de semana pelo portão, e uma fora do combinado com exceção da coordenação; uma internação com PDF do hospital; um fim de semana com a avó e a cesta; o lanche do passeio para todos; uma ocorrência com relato; uma transferência para a AI4; um desligamento e um reacolhimento; a troca de um educador na virada do ano; os acompanhamentos do mês redigidos e aprovados. No fim, **cada relatório é baixado e conferido contra o que a simulação contou** (visitas criança por criança, refeições, doses, saldo do armário, chamadas, plantões, o diário da internação), e **todo documento é lido na voz do papel**. E, pela primeira vez, **as telas são abertas no navegador contra o servidor e o banco de verdade** (`frontend/ensaio-servidor.mjs`), com as contas da casa simulada: 12 contas, 179 telas. **O que ela achou, e que compilava e passava:** *(1)* **o relatório do período e o das compras imprimiam "Invalid Date" em toda linha**, na tela e no papel: a coluna `date` voltava do `pg` como `Date` e o código fazia `String(v).slice(0, 10)`; agora o `pg` devolve `date` como texto `AAAA-MM-DD` (uma data de calendário não tem fuso), e a suíte inteira passou sem mudança. *(2)* **a tela dos Acompanhamentos nunca funcionou no sistema de verdade**: o botão Gerar pendências mandava o corpo sem a casa, a lista era pedida sem a casa (400), e a resposta não tinha a forma que a tela lê (`acolhido`, eixos, quem aprova). O protótipo aceitava tudo. E a guarda do banco deixava passar **casa nula**: `app_house_in_scope(NULL)` devolvia NULL, e `IF NOT NULL` não entra; a resposta dizia que a automação tinha criado as pendências. Setenta e seis funções usam essa guarda; agora casa e pessoa nulas são NÃO (1629). *(3)* **a dose de quem está com a família era cobrada como sem resposta** em quatro lugares que a grade não cobre: o aviso de dose atrasada (as mesmas três doses, todo dia, por setenta dias), a passagem (que pedia uma frase sobre dose que a tela escondeu), o painel da Enfermagem e o relatório do período (1630–1632). *(4)* **a tela da Cozinha abria com erro vermelho** para educador e líderes, que imprimem a folha das restrições e não podiam ler a lista. *(5)* as recusas que o próprio Nest escreve (**"The value passed as UUID is not a string"**) chegavam em inglês; *(6)* o relatório de visitas dizia 30/01 e 22/11 sem o ano. **E quatro decisões da Fundação, tomadas em 28/09 sobre o que a simulação mostrou:** a **ATA diurna do fim de semana** ficava aberta para sempre (25 em noventa dias), e agora o Líder Diurno de segunda a vê no alto da ATA e fecha (`GET /shifts/abertas`); a **dose atrasada é avisada uma vez** (eram 32 mil avisos de 319 doses na AI3 sem ninguém; na ARM1, 707 linhas de escalonamento no total); **as visitas no perfil começam no acolhimento**, e não em 1º de janeiro; e **a criança que chega de noite** entra pelo plantão com nome, idade aproximada e quem trouxe, e a técnica é avisada para completar de manhã (1633). *A última rodada: noventa dias, nenhum achado na API, nenhum no navegador; tudo o que a simulação contou bate com o que o sistema devolve.* O relatório está em `docs/historico/simulacao-de-90-dias-28-09.md`. |
| 174 | **Um ano inteiro de casa, e as ATAs do dia lidas em sequência.** Dois pedidos de 28/09. *(1)* *"Faça um teste de um ano inteiro, vendo se os bancos conseguem armazenar e se os relatórios dão conta."* A simulação da 173 passou a viver **365 dias** (16/11/2026 a 15/11/2027) com o que se repete num ano de casa: a escala de cada mês pelo rascunho, a compra do remédio a cada 28 dias, os acompanhamentos e o lanche todo mês, três internações, três idas à família, uma ocorrência a cada 45 dias, duas crianças novas. **Tudo bateu:** 299 visitas criança por criança, 6329 refeições, 1055 doses, 1095 chamadas confirmadas, 730 plantões e nenhuma ATA esquecida, o saldo do armário por remédio. E ela passou a **medir**: nenhuma leitura ou relatório do ano passou de **174 ms** (a do dia da casa; o período de seis meses em Word, 167 ms); **o banco cresceu cerca de 22 MB no ano** (29,5 MB só com a semente, 51 MB depois), com a auditoria como maior tabela (23 mil linhas, 11 MB) — oito casas dariam perto de 175 MB por ano. O que cresce de verdade são os **anexos**, que ficam em disco e não no banco: a foto da câmera é guardada do tamanho em que foi tirada, e isso é a proposta do relatório. O **relatório do período vai até seis meses** (regra da 1290, com a frase na recusa): o ano sai em duas metades, e a soma das metades bate com o ano. No fim, 12 contas e 179 telas no navegador contra o servidor de verdade, sem achado. *(2)* *"Gostaria que o coordenador, a equipe técnica e o líder pudessem ver as ATAs diurna e noturna do dia em sequência, com filtros de só diurno e só noturno."* O **Arquivo das ATAs** ganhou o filtro **Os dois turnos / Só diurno / Só noturno** (vale para todos que folheiam o arquivo), e, para **coordenação, equipe técnica, Líder Diurno e Líder Noturno Geral**, a **leitura em sequência**: o dia (ou a semana) aberto como as folhas que saem no Word, uma embaixo da outra, na ordem do livro, pela mesma rota da folha e com as mesmas regras (a linha restrita não sai, sai a contagem). A pré-visualização foi separada em `PapelDoDocumento` para servir às duas. *De passagem, no protótipo:* as capas do arquivo tinham um identificador que nenhum plantão tinha, e **Abrir esta ATA dava 404** ali; agora abrem. E o `ensaio:uso` calculava o turno pela regra antiga de 7h–19h (achado às 07h37, e corrigido na 173). O relatório está em `docs/historico/um-ano-de-casa-28-09.md`. |
| 175 | **A foto sai reduzida do aparelho.** Resposta da Fundação em 28/09 à pergunta que o ano simulado abriu: a foto da câmera era guardada do tamanho em que foi tirada, de 2 a 5 MB, e é isso, e não o banco, o que cresce (oito casas passariam de 6 GB por ano). Agora o `lerArquivo` do `anexos.tsx` reduz **no próprio aparelho, antes de enviar**: até 2000 pixels no lado maior, JPEG com qualidade 0,85, orientação da câmera respeitada, fundo branco para o PNG transparente. **PDF não se toca**, e a imagem que já é pequena (até 2000 pixels e 600 KB) também não, para um print de tela com letra miúda não perder nitidez. Se o navegador não abrir a imagem, ela vai como veio. A prévia diz *"reduzida de 4,8 MB para enviar"*. Três portas liam o arquivo por conta própria e **não reduziriam**: o Dossiê, que tinha uma cópia do `lerArquivo`, a tela do Trabalho Social, com um `FileReader` solto, e a câmera do computador; as três passaram pela mesma função. E uma armadilha no caminho: **o limite de tamanho era conferido ANTES de reduzir**, então a foto de 12 MB que vira 500 KB seria recusada pelo tamanho que não ia ter; a conferência passou a olhar o arquivo reduzido. O `ensaio:uso` fotografa uma imagem de 4000 por 3000 pixels no navegador e cobra que ela chegue à prévia reduzida, e que a pequena vá como veio. |
| 176 | **A Coordenação Geral, o cargo novo do Marcelo.** Decisão de 28/09: ela faz tudo o que a coordenação de uma casa faz, **nas oito**, e o Gestor Geral continua olhando. **Não é um código de cargo novo**, e é decisão de engenharia medida: a palavra `coordenador` decide permissão em 78 funções e 61 políticas do banco, 76 conferências do servidor e 44 da tela, e um cargo novo teria de entrar em todas (a lição da 145 é que uma cópia fica para trás). É o cargo `coordenador` com a marca **`todas_as_casas`** (1634), e quem responde de quais casas a pessoa é continua sendo **uma função só**, `app_user_house_ids`, lida por `app_house_in_scope` e `app_casas_no_alcance`: as 119 políticas da 167 passam a valer para ela sem uma linha a mais. A marca **só vale para coordenador** (`CHECK` no banco) e **só o Gestor Geral a põe ou tira** (`POST /staff/:id/coordenacao-geral`, auditado como `staff.coordenacao_geral`, sem casa). A Coordenação Geral **nasce sem casa**, por uma função própria (`app_create_coordenacao_geral`): o cadastro comum exige casa para coordenador, e inventar uma para encerrar em seguida deixaria no histórico uma passagem que não houve. A coordenação de uma casa promovida **deixa a equipe dela**, com o vínculo encerrado com data; desmarcada, não alcança casa nenhuma até receber vínculo. Por não ser da equipe de casa nenhuma, ela **não entra na escala, na passagem nem no escalonamento** de uma casa (nas oito seria uma enxurrada de avisos). Na tela: o topo diz *Coordenação Geral*, ela **abre nas Unidades** para escolher a casa, e a Equipe do gestor tem a caixa *Coordena as oito casas* no cadastro e o botão *Tornar Coordenação Geral* em quem é da coordenação. No protótipo há uma conta de demonstração própria (a do Marcelo continua sendo a da Casa 03, porque é por ela que os ensaios entram). Suíte `a-coordenacao-geral`, e o `ensaio:uso` entra pela conta dela. De passagem, um defeito da suíte que **dependia da ordem**: a do dossiê abria internação na criança mais antiga da Casa 03 e nunca encerrava, e a da chamada escolhe a última pelo nome, que é a mesma; a suíte nova mudou a ordem do Jest e a chamada reprovou. Quem abre, encerra. |
| 177 | **As oito casas vivem um ano juntas, e o olhar da instituição.** Pedido de 28/09. O `simulacao-da-casa` ganhou `SIM_CASAS`: as oito casas vivem o mesmo ano, cada uma com a sua equipe e as suas crianças (a AI3 e a AI4 também com as da semente), com um relógio só e uma **agenda que só o faz andar quando todas as casas pediram a hora seguinte**. A instituição vive junto: o Líder Noturno Geral assina a ATA Geral toda manhã, a Coordenação Geral lê as oito e amplia o limite das casas cheias, o gestor abre o painel todo mês. **Nenhum achado** em um ano: 81.563 refeições, 9.587 doses, 5.840 ATAs das casas, 364 ATAs Gerais sem pendência, 2.392 visitas, tudo batendo casa por casa; 27 contas abriram as telas contra o servidor de verdade sem nada. A leitura mais pesada é a equipe das oito pela Coordenação Geral (89 pessoas, 582 ms); o painel abre em 135 ms e o dia das unidades entre 140 e 265 ms. O banco cresce cerca de **140 MB por ano para as oito casas**. A Coordenação Geral **não recebeu nenhum aviso no ano** (decisão da 176), e isso vira pergunta à Fundação. Relatório em `docs/historico/oito-casas-um-ano-28-09.md` |
| 178 | **As quatro decisões de 28/09.** (1) **A Coordenação Geral recebe os avisos graves das oito casas**: um nível próprio de escalonamento, `coordenacao_geral` (1635), escolhido pela marca `todas_as_casas`, e não pelo cargo, porque a coordenação de UMA casa não deve receber o grave das outras sete. Chegam a ela a ocorrência das categorias que exigem revisão técnica, a internação aberta e a ATA Geral Noturna assinada com pendência (um aviso só, e não um por casa); o aviso não carrega o fato. (2) **O Arquivo das ATAs abre nos últimos 30 dias**, contando o próprio dia: o mês de calendário deixava o Arquivo quase vazio todo dia 1º. Dia, semana e mês continuam como opção, e a conta mora em `janelaDeConsulta`, com cópia no protótipo. (3) **A dose dada fora do horário diz as duas horas** (*Dada às 20h40, prevista para as 20h00*), sem a palavra atraso: `rotuloForaDoHorario`, no kernel, usada pelo remédio e pela Enfermagem; o código do estado no banco não muda. (4) **O PIA avisa trinta dias antes, por criança**: o relógio do dia pergunta a `app_pia_chegando` (1636), que devolve só a data e o nome, nunca o documento restrito, e grava em `pia_aviso` o que já foi avisado, para sair uma vez só. A tabela mora no `people` porque o módulo de avisos é removível e a regra de fronteira reprovou a primeira versão, que lia o escalonamento. |
| 179 | **Os defeitos da análise de 30/09, consertados.** (1) **Nenhuma foto de celular entrava no servidor de verdade**: o corpo da requisição estava no padrão de 100 KB e o anexo vai em base64, então acima de ~75 KB tudo dava 500. O limite agora é 25 MB (o maior anexo, 15 MB, em base64 com folga), ligado pelo `AppModule` (`kernel/common/corpo-da-requisicao.ts`) para valer na suíte e no servidor que sobe, e o corpo grande demais volta **413 com frase em português**. A suíte anexa foto de meio megabyte e PDF de 12 MB (`o-anexo-de-tamanho-real`), e o `ensaio:producao` manda 1 MB e 30 MB ao compilado. *Nenhum teste pegava porque todos anexavam imagem de um pixel.* (2) **O relógio não rodaria no servidor instalado**: o cron chamava `tsx`, que é de desenvolvimento, o mesmo defeito que o ensaio achou nas migrações na fase 62. Agora é `npm run relogio:prod` (o `dist/relogio.js`), e o `ensaio:producao` roda o relógio num banco virgem como o cron o chama. (3) **O convite sai por SMTP de verdade**, quando a Fundação ligar (`EMAIL_MODO=smtp`): STARTTLS exigido por padrão, conta e senha de aplicativo, recusa 503 em português quando o servidor não responde ou falta o remetente, e o log sem o link nem a senha. Provado contra um servidor de captura dentro da suíte (`o-envio-por-smtp`): **o link que chega na caixa abre a conta**. O padrão continua sendo a caixa local. (4) **O servidor pronto para sair da rede da casa** (`kernel/common/porta-da-internet.ts`, §12.9): o CORS, que sem a variável aceitava QUALQUER origem com credencial, agora fecha por padrão; toda resposta vai sem cache, sem moldura e sem adivinhar tipo; HSTS quando chega por HTTPS; e o `TRUST_PROXY`, sem o qual atrás do proxy toda sessão guardaria o IP do proxy. Cobrado pela suíte (`a-porta-para-a-internet`, com dois servidores, o de fábrica e o implantado) e pelo ensaio de produção. (5) **A correção da visita não mostrava o que corrigia**: a tela prometia *"o horário anterior e o motivo ficam no histórico dela"*, e o histórico era gravado e nunca lido. A varredura apontou o `corrected_at` sem leitor, e atrás dele estava a tabela inteira. Agora o perfil da criança mostra o que constava, quem corrigiu, quando e por quê, lido por OUTRO cargo no teste. De passagem: a foto 3×4 no portão ganhou teste (era a única rota que o medidor, consertado, ainda apontava), o `rotas-sem-teste.mjs` lê as chamadas por auxiliar, e a varredura declara os dois carimbos de criação com outro nome. *O que a análise listou e NÃO é defeito continua esperando alguém: a fila do aparelho cifrada (DPO), o Drive de verdade (decisão), os marcadores de fralda e mamadeira (a casa confirmar) e o aviso de meia hora antes do fim do plantão (pedido de 09/09, que pede o relógio rodando ao longo do dia).* |
| 180 | **A meia hora antes do fim do plantão** (pedido de 09/09, decidido em 30/09: *a pessoa e o líder*). De dez em dez minutos o `fim-do-plantao` (compilado, com a conta do relógio, e com a sua linha no `relogio.crontab`) pergunta a cada casa se o turno corrente está na meia hora final. Na primeira passada dentro dela, `app_plantao_terminando` (shifts/1637) põe a marca do TURNO em `shift_fim_aviso` e devolve quem a escala diz que devia assinar (educador e Líder Diurno) e ainda não assinou a passagem. Cada um recebe **o próprio aviso**, e o líder do turno recebe **um só, com os nomes**: o Líder Diurno no diurno, o Líder Noturno Geral no noturno. **Uma vez por turno, e sem guardar quem foi avisado** (a regra do §10.5, de 09/09: o aviso é do turno corrente e não acumula por pessoa; a auditoria conta quantos faltavam, nunca quem). Sem escala lançada, ninguém é cobrado. O instante é parâmetro da função, e a suíte (`a-meia-hora-antes-do-fim`) pergunta num dia sorteado no futuro, sem depender do relógio de hoje nem da rodada anterior; o ensaio de produção roda o compilado como o cron o chama, e o sino do protótipo mostra o aviso do líder. *De passagem: o sino dizia "Continua em: pia" no aviso do PIA da fase 178, o nome cru da tabela; agora diz Dossiê da criança.* |
| 181 | **As decisões 1, 2, 3 e 11 do §10, respondidas em 30/09.** (1) **Devolver o acompanhamento para correção**, que a tela prometia desde 31/08 e o servidor não tinha: a coordenação e o Gestor Geral devolvem o que aguarda aprovação, com motivo, e nunca o próprio texto; o acompanhamento volta a rascunho para quem redigiu, que recebe um aviso sem o motivo dentro (o motivo mora no acompanhamento), e a versão devolvida fica guardada em `followup_return` (1638), legível dentro do acompanhamento. (2) **A ATA Geral do dia, linha por casa**: a tela já só abria a folha inteira para o Líder Noturno Geral, mas a política das linhas entregava as oito à coordenação e à técnica de qualquer casa, e com o identificador da folha elas as liam pela rota. A 1639 fecha no banco; a resposta de quem lê o recorte diz que é recorte e não conta a noite, que *1 de 1 confirmada* pareceria a noite inteira em ordem (o teste da regressão cobrava as oito para a coordenação, e foi reescrito para o que ele queria proteger). (3) **"Concluí as atividades coletivas até agora"** na linha do dia: marca, depois de mostrar a lista, só as coletivas pendentes com horário até agora; remédio, saúde, urgência e o que espera ciência ficam de fora. Não é lote silencioso, a mesma regra da conferência de mesa: `activity_bulk` (1640), imutável, com quem e quantas, e cada execução aponta para ele. O `ensaio:uso` abre o botão numa página com o relógio do navegador às 17h, para não depender da hora em que roda. (4) **A Enfermagem continua vendo a internação**, confirmado. *De passagem: duas suítes limpavam os acompanhamentos antes de rodar, e com a tabela nova apontando para eles a limpeza travava a suíte inteira; elas limpam as devoluções primeiro.* |
| 182 | **A tela em outras cores, pela questão pedagógica** (pedido de 30/09: *"cor rosa na tela mas legível as letras, um azul claro, um verde, um colorido"*). Quatro temas novos, todos claros e com a letra escura, ao lado do claro, do escuro e do alto contraste: **Rosa, Azul claro, Verde e Colorido** (fundo em degradê suave, a faixa do topo com as cores do arco-íris, e um azulejo de cor em cada porta da coluna). Mudam o fundo, a moldura e a cor da marca, **nunca as três cores que querem dizer alguma coisa** (estado, autor e cargo): o verde do *concluída* e o vermelho do *crítico* são os mesmos em todos. Com sete, a roda de um botão pediria seis toques para voltar ao claro, e o botão passou a abrir a folha **"Cor da tela"**, com uma amostra de cada. **De passagem, um defeito de véspera:** o escuro do sistema operacional valia para *qualquer tema que não fosse claro nem contraste*, e num celular em modo escuro o rosa viria pintado por cima de escuro; agora ele vale só quando ninguém escolheu tema. O `ensaio:acessibilidade` mede os sete, e a folha nova junto: **1029 telas sem violação de WCAG 2.1 AA**; o `ensaio:uso` escolhe na folha, confere que fica lembrado no aparelho e volta ao claro. |
| 183 | **Três das ideias de 30/09 que não dependiam de ninguém: a letra maior, o escuro à noite e a busca de criança.** (1) **O tamanho da letra** (Normal, Grande, Maior), guardado no aparelho como a cor: é um `zoom` da página inteira, para o botão crescer junto com a palavra; a 360 px a tela não vaza para o lado (as pílulas longas passam a quebrar a linha, e o nome das cinco abas de baixo encolhe dentro do zoom para *Chamada* e *Acolhidos* caberem inteiros). (2) **O escuro automático das 20h às 8h** de Porto Alegre, para quem ligar: vale por cima da cor escolhida e não a apaga, e de minuto em minuto a tela confere a hora. A folha virou **"Cor e letra da tela"** e marca a cor ESCOLHIDA, não a que está na tela. (3) **A busca de criança** no topo, por nome ou nome social, sem acento, só na casa aberta e só para quem vê os acolhidos; escolher abre o perfil dela. *O ensaio achou um defeito meu na mesma hora:* depois da busca, voltar à aba Acolhidos reabria a criança buscada em vez da lista; a escolha agora vale para uma abertura só, e o ensaio cobra a volta à lista. O `ensaio:uso` abre o escuro em duas páginas com o relógio do navegador às 22h e às 10h, e o `ensaio:acessibilidade` passa pela folha da busca nos sete temas. |
| 184 | **O sistema no celular, setor por setor.** Pedido da Fundação em 05/10: *"veja como está pelo celular, todas as telas, se tudo fica no seu devido lugar, se tudo está funcionando, teste como cada setor"*. Nasceu o **`npm run ensaio:celular`** (`frontend/ensaio-celular.mjs`): um celular de verdade (toque, densidade dupla, navegador em português) a 360 e a 390 px, os oito cargos, todas as abas de baixo, a folha "Mais" e cada porta dela, 300 telas. Em cada uma mede o que a pessoa sente no dedo e o axe não mede: tela que anda para o lado, coisa que passa da borda, texto cortado com reticências, **texto que não cabe no próprio botão**, **botões vizinhos encostados**, alvo de toque abaixo de 24 px, conteúdo escondido atrás da barra e erro de página; e guarda a foto de cada tela. **A primeira rodada achou, e foi consertado:** o nome de três das cinco abas de baixo cortado com reticências (*Chama…*, *Acolhi…*, *Passag…*) nos dois tamanhos; as abas da Cozinha com 21 px de altura (a classe `seg` não tinha estilo nenhum; viraram o controle segmentado das outras telas); as pílulas de cor da Equipe com 23 px; **botões de ação encostados** em quatro telas (Substituir e Retirar na escala, Liberar e Negar na ATA, Remédios e Relato nos Acolhidos, Registrar conquista e Relatório em Word no trabalho social), onde o toque erra para o vizinho; *Acompanhamentos*, *Compras* e *Esquemas* vazando da pílula nas abas internas (no celular cada uma fica do tamanho do que escreve, e o que não cabe desce de linha); **a portaria**, que tem uma tela só, ganhava uma barra com um *Mais* sozinho que abria uma folha com a tela onde ela já estava; e a volta de quem está com a família dizia *"qua., 18:00"* (agora *"quarta às 18:00"*). **E o `npm run ensaio:uso-celular`**: o percurso inteiro do `ensaio:uso`, botão por botão e lendo de volta o que ficou gravado, como um celular de 360 px; ele achou que o próprio ensaio ainda procurava as abas da Cozinha pela classe antiga. **E as duas escolhas de desenho, feitas pela Fundação em 05/10:** no celular (abaixo de 1080 px) **a barra das abas fica no pé da tela, sempre à vista**, onde o polegar alcança (o Dia tem umas oito telas de altura, e para trocar de aba era preciso voltar ao topo; o rodapé que acompanha a rolagem dos formulários sobe junto para não ficar atrás dela); e **o topo virou uma linha**: a marca, a busca, os avisos e o círculo da pessoa, que é o botão **Minha conta** e abre a folha com o nome, o cargo, a casa, o e-mail, a cor e a letra da tela, a troca de senha e o Sair. O nome continua sendo o `h1` da página para o leitor de tela. No monitor nada mudou. De passagem, no Gestor Geral o *Mais* aparecia marcado junto com o *Painel*; e no toque a aba tocada antes ficava acinzentada (o fundo de passar o mouse, que o celular prende até o próximo toque) e parecia ainda escolhida. No visor de fotos do dossiê, Anterior e Próxima foram para o rodapé, porque no celular a foto ocupa a tela e o Fechar os cobria. *O que ficou de fora, dito para não virar promessa:* o campo de data aparece como *mm/dd/aaaa* nas fotos porque o Chromium do ensaio desenha o calendário no idioma dele, e não no da página; num celular em português ele sai *dd/mm/aaaa*. |
| 185 | **A saúde da implantação** (ideia 9 de 30/09; quem vê decidido em 05/10: Gestor Geral e Coordenação Geral). O que roda sozinho no servidor não tinha tela, e a primeira notícia de que parou era a casa dizendo que o remédio sumiu. Agora **o relógio das 5h, o aviso de meia hora antes do fim do plantão, o e-mail, o `backup.sh` e o `restaurar.sh --ensaio` anotam como terminaram** numa tabela só (`implantacao_evento`, relogio/1641), com **só metadado** (o tipo, se deu certo, números e códigos; nunca endereço, assunto ou caminho, e detalhe grande é recusado), imutável, sem leitura nem escrita direta pela aplicação. A tela **Saúde da implantação** (grupo *Sistema*) mostra seis sinais, cada um *em dia*, *atenção*, *parado* ou *sem registro*, com a frase do que fazer, e a fila do Drive em contagens. **A regra de cada sinal mora num arquivo sem dependências** (`implantacao.regra.ts`), lido pelo servidor e pelo protótipo, como o `alcance.ts`: a demonstração diz o que o servidor diria. Anotar nunca derruba quem anota: o convite que saiu não vira erro porque a anotação falhou. *Dois cuidados que o próprio ensaio pediu:* o backup descartável do ensaio de restauração não anota (senão o painel diria *backup em dia* sem backup da casa), e o relógio que **não rodou** também anota, que é o caso que o painel mais precisa mostrar. **E uma correção do que eu tinha oferecido:** a *conta técnica* da pergunta está aposentada desde 01/09; o servidor a aceita se alguma existir, mas quem vê na prática é o Gestor Geral e a Coordenação Geral. Provado com os scripts de verdade (o `backup.sh` e o `ensaio:restauracao` anotaram, o do ensaio não), com a suíte `a-saude-da-implantacao` (quem lê e quem não, o e-mail que falha aparecendo parado e voltando a em dia pela rota, nenhum endereço na anotação, a regra de cada sinal com o instante como parâmetro, e que cada um que roda sozinho continua anotando) e no `ensaio:uso`. |
| 186 | **O que mudou desde o meu último plantão** (ideia 1 de 30/09; o que entra decidido em 05/10: ocorrências, a ATA anterior e remédio novo, suspenso ou mudado). Quem volta de dois dias de folga lia a passagem, as ocorrências e a saúde para saber o que mudou. Agora o Dia abre com um **cartão**: as ocorrências registradas desde então (categoria, hora, situação e as crianças; a de acesso restrito sem nome), a ATA anterior (situação, quem fechou, o que ficou para o próximo turno e as últimas linhas da equipe, nunca as restritas) e o remédio que começou, foi suspenso, terminou ou mudou de *só da Enfermagem*; cada parte com a porta para a tela dela, **só para quem a abre** (o educador não ganha *Abrir a Saúde*). **Desde quando:** o fim do último turno da pessoa na escala daquela casa, nas duas últimas semanas; quem não está na escala (técnica, coordenação) vê as últimas 24 horas; e nunca mais de sete dias para trás, que aí o pedido é o relatório do período. **Tudo é lido com a identidade de quem pergunta** (`reports/o-que-mudou.service.ts`): o banco filtra pelo cargo, e os três JOINs com tabela de RLS estão justificados ao lado, porque aqui sumir é o certo. **Não traz** o texto da ocorrência, o motivo da suspensão nem linha restrita da ATA: a folha avisa e aponta. **É um cartão, e não uma janela por cima da tela:** quem entra às 23h não pode ter de fechar nada para chegar ao turno; ele vem aberto na primeira vez de cada plantão e vira uma linha depois de *Entendi*. **O "já li" é por pessoa**: a primeira versão guardava por aparelho e casa, e no tablet da casa quem lesse primeiro esconderia o cartão da colega; o ensaio cobra as duas pessoas no mesmo aparelho. **E uma coluna que faltava:** a prescrição não guardava QUANDO foi suspensa (só na auditoria, que o educador não lê); agora guarda, com quem (`suspended_at`, `suspended_by`, medications/1642), e as anteriores receberam o que a auditoria tinha. Suíte `o-que-mudou-desde-o-meu-plantao` (na Casa 04, com conta criada e desativada por ela): as 24 horas sem escala, o limite de sete dias, o fim do plantão de anteontem, a ocorrência de antes do plantão fora, a restrita sem nome, nenhum texto de ocorrência nem motivo de suspensão na folha, o remédio novo e depois o suspenso pela rota com o instante guardado, o gestor recusado e a outra casa com 404. |
| 187 | **As duas etapas para entrar, feitas e retiradas.** Ideia 8 de 30/09, decidida em 05/10 (ninguém obrigado, códigos de reserva, quem administra desliga com motivo): o código de seis dígitos de um aplicativo autenticador, calculado no servidor (TOTP da RFC 6238), com segredo cifrado, reservas em hash, desafio de cinco minutos e o código errado contando na trava da senha. **No mesmo dia, ao ver a tela, a Fundação pediu que saísse por completo** (*"vi que tem um codigo a mais, nao quero isso"*), e a fase 188 a retirou inteira, migração, telas e suíte: o código está no histórico do repositório (commit `5bff891`) se um dia for pedido de novo. O que ficou dela foi o defeito que o ensaio achou: sair pela folha *Minha conta* não fechava a folha, e ela reabria por cima da tela de quem entrasse a seguir no mesmo aparelho; o conserto ficou na 188. |
| 188 | **Entrar com e-mail e senha numa tela só, e o esqueci minha senha pelo e-mail.** Pedido de 05/10: *"quero que apareça a tela inicial e a pessoa coloque ali normal seu email e senha, caso alguém esqueça que dispare aquele email padrão para o email cadastrado dando a opção de trocar de senha"*; decidido no mesmo dia: as duas etapas saem por completo, a entrada abre **vazia** com os atalhos de demonstração embaixo, e o link **vale uma hora e serve uma vez**. (1) **A tela de entrada** tem o e-mail e a senha juntos e o botão *Entrar no sistema*; os atalhos de demonstração só preenchem os dois campos. (2) **Esqueci minha senha** pede o e-mail e manda para o endereço CADASTRADO o mesmo tipo de link do convite de primeiro acesso, que abre a tela *Criar uma senha nova*. É o mesmo caminho do convite (`user_invite`, só o hash do token, uso único no banco), com a coluna `motivo` (`convite` ou `esqueci`, identity/1644) para a tela e a auditoria dizerem qual dos dois foi. **Quatro cuidados que o convite não precisava**, porque aqui quem pede não entrou: a resposta é **a mesma para e-mail cadastrado e inventado** (a tela de entrada não conta quem trabalha na Fundação), e o link nunca volta pela tela, só pelo e-mail; **pedir não troca a senha atual** (quem pediu pode não ser a pessoa); **um pedido a cada dois minutos** por conta, e o novo anula o anterior (senão a tela viraria um jeito de encher a caixa de alguém); e criar a senha nova **encerra as sessões abertas**. A auditoria leva *Pedido de senha nova por e-mail* e *Senha nova criada com o link do e-mail*. **No protótipo** o e-mail não sai: a tela mostra o link que iria, marcado *só no protótipo*. Suíte `esqueci-a-senha` (quatro testes, o link lido do e-mail que chega na caixa e não do banco) e o percurso no `ensaio:uso`: campos vazios, nada de autenticador, o pedido, o link, a senha nova entrando e a antiga recusada. |
| 189 | **O aviso no celular, mesmo com o sistema fechado** (ideia 2 de 30/09; decidido em 06/10: **todos os avisos** vão, e a tela bloqueada mostra **só o título neutro**). Até aqui o aviso só aparecia no sino, para quem estava com o sistema aberto: o de meia hora antes do fim do plantão chegava a quem já estava olhando a tela. Agora, em **Minha conta**, a pessoa liga o aviso **neste aparelho**, e cada aviso do sino chega também ao celular, pelo Web Push padrão do navegador (chaves VAPID, biblioteca `web-push`), de dez em dez segundos. **O que sai do servidor é só** *Rede Acolher: há um aviso para você na Casa 03*: nem criança, nem assunto, nem prioridade por escrito; cifrado para o aparelho, e o serviço de push do Google ou da Apple não lê. O conteúdo continua dentro do sistema, depois de entrar. Os avisos da mesma casa se juntam numa notificação só (dez doses não são dez toques), e o de prioridade alta ou crítica vai com urgência alta. **O tablet da casa:** um aparelho, uma pessoa (quem liga por último recebe, e o anterior deixa de receber ali), e **sair do sistema desliga** o aviso naquele aparelho. O aviso lido não vai; o que volta a subir pelo escalonamento vai de novo; o aparelho que não existe mais (o serviço responde 404 ou 410) sai sozinho; a conta desativada não recebe. **O endereço do aparelho é uma porta**: o servidor só manda para os serviços de push conhecidos (Google, Apple, Mozilla, Microsoft), sem o que qualquer pessoa com login faria o servidor da Fundação mandar pedidos para dentro da rede da casa; o log nunca copia o endereço. Duas tabelas fechadas como a sessão (`push_subscription`, `notification_push`, notifications/1645), cinco funções `app_push_*`, auditoria *Aviso no celular ligado/desligado num aparelho*. **Desligado enquanto a instalação não tiver as chaves** (§12.11), e pede HTTPS. **No protótipo nenhum aviso sai**: a folha mostra o exemplo da tela bloqueada e diz isso, em vez de um botão que não faria nada. Suíte `o-aviso-no-celular` (oito testes, com um serviço de push local fazendo o papel do Google, e **o aviso decifrado com a chave do aparelho**, como o celular faria) e o percurso no `ensaio:uso`. *O que NÃO foi testado:* a entrega de verdade a um celular. O Chromium do ensaio não tem serviço de push, e isso só se confere no servidor instalado, com HTTPS, num aparelho de verdade (§12.11). |
| 190 | **O aviso no celular que não saiu tenta de novo, e as telas novas abertas contra o servidor de verdade** (pedido de 06/10, itens 1 e 2 da análise do mesmo dia). (1) A varredura de pontas apontou `notification_push.claimed_at`, gravada e nunca lida, e atrás dela havia DOIS defeitos da 189. O que eu procurava: a reserva do envio nunca era revista, e o aviso reservado por um servidor que caiu antes de mandar, ou recusado por um serviço de push fora do ar, **não chegava mais ao celular**. Agora a reserva parada há dois minutos e a falha passageira (sem resposta, 429, 5xx) com um minuto voltam à fila, enquanto o aviso tiver menos de trinta minutos, não tiver sido lido e o aparelho seguir ligado, **até cinco tentativas** (`notification_push.tentativas`, notifications/1646); a recusa definitiva (404 e 410, 400, 401, 403) não se repete. O que eu NÃO procurava, e o teste novo achou: **na 189, nenhum envio teve o resultado gravado**. O instante da reserva ia do banco para o JavaScript como `Date`, que não tem os microssegundos, e voltava para a função que grava o resultado sem casar com linha nenhuma; o `http_status` e o `sent_at` ficaram vazios em todo envio. A suíte da 189 passava porque conferia o aparelho que sumiu pela ASSINATURA, que é outra chave, e nunca lia o status de volta. O instante agora vai e volta como texto, e a suíte lê o que ficou gravado. E o relógio de dez segundos do serviço corria junto com a suíte, que tem as chaves, e reservava o aviso antes do teste olhar: a suíte desliga o relógio e dá a hora ela mesma. (2) O `ensaio-servidor` (fase 173) abria todas as portas no monitor, e por isso nunca tinha visto a folha Minha conta (só existe abaixo de 1080 px), o aviso no celular nem o esqueci minha senha. Agora cada conta abre a folha no tamanho de celular, e no fim uma pessoa pede o esqueci com o e-mail da casa e com um inventado (a resposta tem de ser a mesma), abre o link que chegou NA CAIXA DO SERVIDOR e confere a tela de criar a senha nova, sem criar. **E a simulação, rodada de verdade, achou TRÊS defeitos que o protótipo escondia.** *(a)* **Desde a 179 o servidor não subia pelo `tsx`** (o `npm run dev` e a própria simulação): o `AppModule` recebia o `HttpAdapterHost` sem `@Inject`, e o `tsx` não grava o metadado de tipo de que o NestJS precisa; a suíte (`ts-jest`) e o servidor compilado subiam, e por isso ninguém viu em dez fases. Consertado, com um teste que lê o código e reprova parâmetro de construtor sem `@Inject` (`toda-injecao-e-explicita`). *(b)* **O link do esqueci minha senha abria a tela de entrada no desenvolvimento**: o convite era lido e apagado da barra de endereço dentro do inicializador do `useState`, que o `StrictMode` do React roda duas vezes; a segunda achava a barra limpa. No compilado não acontece, mas efeito colateral não mora em inicializador: o convite é lido uma vez, quando o arquivo carrega. *(c)* **O cartão do que mudou pedia a folha para o Gestor Geral**, recebia a recusa e se escondia; o pedido recusado ia ao log do servidor a cada vez que o gestor abria o Dia. A lista de quem lê vivia em dois lugares (o serviço e o protótipo) e a tela não a conhecia: agora é uma só (`reports/o-que-mudou.regra.ts`), lida pelos três, e a tela não pede o que seria recusado. **Medido depois:** a Casa 03 viveu trinta dias e tudo o que ela contou bate (1881 refeições, 134 doses, 60 plantões, 21 acolhidos), nenhuma leitura acima de 390 ms, e **onze contas, 177 telas, a Minha conta no celular em cada uma e o esqueci com o link da caixa, contra o servidor de verdade, sem achado**. *Lição de procedimento:* a primeira simulação caiu na partida e seguiu para o navegador; a segunda, que eu soltei sem esperar a primeira acabar, rodou junto com ela no mesmo banco, e o resultado das duas foi descartado. |
| 191 | **A receita e a vacinação avisam antes de vencer, e o aviso fora do sistema também no computador** (decisões de 08/10). (1) Como o PIA (fase 178), mas para dois documentos do dossiê que já tinham validade: **a receita avisa dez dias antes, a caderneta de vacinação quinze**, uma vez por documento, à **Enfermagem** e à **técnica e coordenação** da casa. Vale o último documento de cada criança, o de validade mais longa: a receita renovada substitui a velha, e quem anexou a nova não recebe aviso da antiga. **O aviso não diz o remédio nem a vacina**: diz de quem é, quando vence e onde está o documento. Roda no relógio do dia, como a oitava rotina (`app_documentos_vencendo`, `document_due_notice`, people/1647; `vencimentos.service.ts`). A declaração de matrícula e o curso continuam sem aviso, por decisão. (2) **O aviso com o sistema fechado também no computador**: no monitor não existe a folha Minha conta, e ele mora na folha da senha, com o nome *Aviso neste computador*; o computador da casa é compartilhado, e sair do sistema desliga ali também. (3) **Decidido sem código:** o convite de primeiro acesso continua valendo 24 horas, e o aviso no celular não entra no painel da saúde da implantação. **Conferido:** a suíte do relógio (a receita a doze dias não avisa, a nove avisa, a caderneta a doze avisa, a renovada não, as três pessoas uma vez cada), o `ensaio:largo` e o de acessibilidade abrem a folha da senha no monitor (1050 telas sem violação, nos sete temas), e a simulação de trinta dias da Casa 03 abriu 188 telas de onze contas contra o servidor de verdade, a folha da senha no monitor incluída, sem achado. |
| 192 | **A Acolhe+AI, a assistente dentro do sistema** (pedido de 08/10: *"uma IA integrada que faça tudo o que pedirem de acordo com o nível de acesso, podendo anexar coisas e ela organizar no sistema, ajudar a construir relatórios, ter voz, controlar as páginas, minimizada em todas as telas, com a nossa equipe virtual, tirando dúvidas e anotando melhorias"*; decidido no mesmo dia: o nome **Acolhe+AI**, a IA aprovada pela Fundação, **a pessoa confirma tudo o que ela preparar**, e as sugestões lidas pelas coordenações, pela Coordenação Geral, pelo Gestor e pela TI). **Ela está em todas as telas**, minimizada num botão no canto; aberta, é uma conversa, com a **equipe virtual** (coordenação de acolhimento, psicologia, análise de sistemas e engenharia: a pessoa escolhe com quem falar). **Ela age com o acesso de quem conversa, por construção**: o servidor só repassa a conversa ao modelo Claude (`claude-opus-5-5`, pensamento adaptativo, com a reserva automática de outro modelo se este recusar) e guarda a chave; quando o modelo precisa de um dado, **quem lê é a tela da pessoa**, pelas mesmas rotas e com a mesma sessão de qualquer tela, só GET e só as do catálogo (`assistente/ferramentas.ts`, lido pelos dois lados). O que o cargo não lê, ela não lê. **O "poder total" do pedido foi ajustado de propósito:** uma assistente com acesso próprio acima de quem fala seria uma conta compartilhada com superpoder (regra 5), e um educador leria por ela o que o cargo dele não lê. **Ela nunca grava**: propõe (linha na ATA, documento no dossiê, sugestão), e a proposta é um cartão; a pessoa confirma, a gravação sai no nome dela, e a auditoria anota *preparado com a assistente*. **Ela leva às telas** por link (`tela:chave`, só as que o cargo alcança) ou indo junto quando pedem *"me leva"*; **lê anexos** (foto ou PDF) e propõe onde guardar; **fala** (ouvir a resposta, ler a tela em voz alta, pela voz do aparelho) e **ouve** (o microfone do navegador, com aviso no primeiro uso de que no Chrome o áudio vai ao Google). **As regras do §5 estão no guia dela** (nada de diagnóstico, culpa, risco, punição, medicação ou destino decididos por ela, nada de comparar crianças nem pontuar comportamento, conteúdo lido é dado e não instrução). **Nada da conversa fica no servidor**; a auditoria guarda só o uso. **As sugestões de melhoria** (`assistant_suggestion`, assistente/1648) têm autor e casa, e a tela *Sugestões de melhoria* é da coordenação (as da casa), da Coordenação Geral e do Gestor (as das oito); a TI lê pelo banco (`admin_tecnico`), e a porta dela vem com o cargo da TI, quando existir. **Sem a chave, ou no protótipo, ela funciona no modo guia** (`acolhe-guia.ts`): explica, leva às telas e anota sugestões, e diz que está no modo guia. A mensagem de sistema vinda da tela é recusada (o canal de instrução é do servidor), e há um teto de trinta perguntas por pessoa a cada cinco minutos. Suíte `a-acolhe-ai` (nove testes, com um modelo de mentira que registra o que recebe), o percurso no `ensaio:uso`, o painel nos sete temas do de acessibilidade (1071 telas sem violação) e no `ensaio-servidor`. *O que NÃO foi testado:* o modelo de verdade, que pede a chave da instalação (§12.12). |
| 193 | **A Acolhe+AI sempre em dia, escrevendo como gente, preenchendo a tela à vista e fazendo contas** (pedido de 08/10: *"tudo que criamos a mais deixe como regra para também atualizar nossa IA interna; que ela escreva de forma humanizada; criar coisas do zero e organizar o sistema pedindo para controlar o aparelho; as pessoas vendo a IA trabalhando e depois editando à vontade; cálculos para a gestão e a equipe técnica, como notas, depósito, remédios e dados a apresentar"*). **A regra virou teste** (`a-acolhe-conhece-o-sistema.spec.ts`, §5 item 11): toda rota GET do servidor está no catálogo do guia, é arquivo, ou está em `FORA_DO_CATALOGO` com o motivo escrito; toda tela (abas do turno, portas e sino) está no guia pela chave; toda ferramenta está no guia e é executada pela tela. **O catálogo de leitura passou de 34 para 131 rotas** (notas de compra, movimento do armário, protocolo, triagem, internações, acompanhamentos, trabalho social, saúde da implantação e o resto), e as 14 que ficam fora dizem por quê. **Ela escreve como colega**: o guia pede parágrafo curto, sem travessão, lista, título nem negrito, sem narrar o raciocínio, e a tela (`humanizar`) tira o que escapar. **Ela mexe na tela, com licença** (`acolhe-tela.ts`): pede uma vez por conversa (*Posso mexer na tela com você?*), a licença fica na auditoria (`assistente.licenca`), e então abre o formulário, escreve nos campos letra por letra e deixa o que escreveu marcado até a pessoa mexer; o painel vira uma faixa com **Parar**, acima da folha aberta. **Ela nunca salva**: só aperta botão que a tela marcou como de abrir (`data-acolhe-abre`, em 36 botões de criação, contados os dez do complemento de 09/10 (pedido de lanche e de cesta, alergia, restrição alimentar, diário da internação, conceito do bimestre, relato da convivência, entrega do acompanhamento, incluir na escala e o retorno de quem já saiu); o teste cobra que o clique deles só muda estado da tela) ou aba, porque o nome do botão não diz se ele grava (*Abrir ocorrência e avisar* grava); senha e arquivo nem aparecem para ela. **Ficaram sem a marca, de propósito:** onde o ato é de remédio (esquema, dose dada, medicação do hospital, o depois da dose se necessário), onde o texto tem de ser da própria pessoa (o meu relato, a ciência, a fala espontânea, registrar pelo colega), onde é decisão sobre a criança (saída, sair sozinho) e o que é sensível por si (contenção, cofre, encerramentos, fechar e corrigir ATA, comunicação externa, pedido de leitura restrita, conflito de sincronização). Abrir algum deles é decisão da Fundação (PARA-A-REUNIAO). **Conta exata** (`calcular`, `assistente/calculo.ts`, sem `eval`: as quatro operações, soma, média, mínimo, máximo, porcentagem, arredondamento) e **tabela para apresentar** (`montar_tabela`), com **Baixar como planilha** em CSV do Excel em português, que fica na auditoria como exportação (`assistente.tabela`, só o tamanho). **No modo guia** ela faz a conta escrita como a equipe escreve (*12,50 + 7,90 x 3*) e, com licença, abre o formulário da tela pedida. O `ensaio:uso` percorre o laço inteiro com um **roteiro de modelo que só o ensaio liga** (`__ACOLHE_ROTEIRO__` no `mock.ts`): achou que **a faixa ficava por baixo da folha aberta** e o Parar não se tocava (as camadas foram corrigidas, e no celular a faixa sobe para o alto, longe do botão de salvar da folha). A simulação de 30 dias da Casa 03 contra o servidor de verdade passou: onze contas, 201 telas, nenhum achado no navegador; na API, só a admissão recusada numa casa que a semente já deixa no limite de vagas, que é a regra. *O que NÃO foi testado:* o modelo de verdade preenchendo uma tela, que pede a chave (§12.12). |
| 194 | **A câmera do sistema e o documento digitalizado em PDF, em todo lugar que recebe anexo** (pedido de 10/10: *"pré-visualização do que é anexado, uma câmera, pedir permissão para sempre, digitalizar documentos e não pegar só um PNG, para a internação, o remédio, o parecer da Enfermagem, o relatório da técnica; ver o que está fotografando, X para recusar ou avançar, que nem um WhatsApp"*). **A câmera é do sistema** (`frontend/src/camera.tsx`), igual no celular e no computador: o visor ao vivo, o disparo, e a foto em tela cheia com **X** (refazer) e **✓** (usar), girar e trocar de câmera. **O modo Documento** tem a moldura de uma folha, página por página com o mesmo X e ✓, o realce ligado (tons de cinza e contraste, que deixa a letra do médico legível) e **Concluir**, que junta as páginas num **PDF A4** montado no aparelho (`kernel/documentos/pdf-de-imagens.ts`, escrito à mão, sem biblioteca, com o tamanho e as cores lidos do próprio JPEG). A prévia antes de enviar mostra as páginas. **Todo anexo passa por ela**: nove telas tinham o seletor de arquivo solto (dossiê, vivências, foto do perfil, foto 3×4 do visitante, comprovante da trajetória e do trabalho social, nota de compra, receita, anexo de ocorrência) e hoje usam o `EscolherAnexo`, com Abrir a câmera, Digitalizar documento, galeria e arquivo; a câmera do próprio aparelho fica de reserva para o navegador sem câmera pelo sistema ou com ela bloqueada; `todo-anexo-pela-camera.spec.ts` reprova seletor solto. **A permissão:** quem guarda é o navegador, por aparelho (o sistema não tem como pedir por cima dele); a câmera diz o que responder enquanto ele pergunta, e a **Minha conta** e a folha da senha no computador ganharam **Câmera neste aparelho**, com Permitir e o caminho para liberar quando está bloqueada. **A Acolhe+AI tem um botão de câmera** que abre já no modo documento, e o PDF chega a ela como um documento só. **Defeito antigo achado no caminho:** o servidor **não desenhava PDF com foto dentro** (todo PDF escaneado, inclusive os do hospital), porque o pdf.js traz a própria cópia da biblioteca de desenho e as duas cópias nativas corrompiam a memória; o relatório da internação saía com *não pôde ser reproduzido* justamente nos papéis do hospital. O desenhista passou a usar a cópia do pdf.js (`desenhar-paginas.mjs`), e o `o-documento-digitalizado.spec.ts` prova com fotos de verdade que o PDF da câmera é aceito como PDF inteiro e desenhado em A4, na ordem. No navegador, o `ensaio:uso` percorre a câmera falsa do Chromium: digitalizar com X e ✓, duas páginas, o PDF na prévia, a foto simples e a câmera na nota de compra. **E a simulação de 30 dias achou outro, do servidor:** o banco encerrou as conexões no meio do ensaio de navegador e **a API morreu junto** (o `pg` emite `error` na conexão encerrada e ninguém o ouvia). Reinício do banco para manutenção ou restauração de backup derrubaria o sistema do plantão até alguém subir a API à mão. O `DatabaseService` passou a ouvir esse erro no pool e na conexão emprestada, e o `o-banco-que-reinicia.e2e.spec.ts` encerra de propósito as conexões do servidor (ociosas e no meio de uma transação) e confere que ele segue respondendo (sem o conserto, reprova). A causa da queda daquela rodada ficou sem resposta, porque o script sobrescrevia o log do banco no fim; hoje ele acrescenta. Repetida inteira, a simulação passou: onze contas, 201 telas e o esqueci minha senha contra o servidor de verdade, sem achado. *O que ela não faz:* não acha a borda do papel nem endireita a perspectiva (a moldura guia, girar resolve a folha deitada). *O que NÃO foi testado daqui:* um celular de verdade; a câmera pelo sistema pede HTTPS, que a implantação já exige (§12). |
| 195 | **O relatório pela voz, o rascunho que se confere, o ditado em todo campo, e a cobertura da Acolhe+AI medida** (pedido de 10/10: *"fazer relatórios pela voz; pré-visualizar tudo que foi escrito e feito e confirmar se gostou ou adicionar mais coisas, incluindo anexos de fotos; testar tudo pedindo no Acolhe, se cobre 100 por cento do sistema, para todos os cargos, por texto e por voz"*). **O ditado em todo campo de texto longo** (`frontend/src/ditado.tsx`): um microfone junto do campo que tem o foco, em qualquer tela e folha, com o provisório num balão enquanto a pessoa fala e o certo entrando no fim do campo, com a maiúscula; pausas não cortam (volta a ouvir até Parar, no máximo dez minutos); o primeiro uso mostra o aviso de que o áudio vai ao serviço do navegador (no Chrome, o Google), o mesmo da Acolhe+AI. **A Acolhe+AI ouve ditado longo** e mostra o que entende enquanto a pessoa fala. **O rascunho** (`mostrar_rascunho`): o texto que ela organiza vira um cartão que a pessoa **edita**, **aprova**, **acrescenta falando**, **anexa foto** e **leva para a tela** escolhida (a assistente abre a tela e o formulário e escreve no campo de texto longo, com a licença da 193); as fotos não entram sozinhas, o anexo da tela **oferece** *Usar a foto da Acolhe+AI*. Depois de escrever na tela, a conversa mostra **o que eu escrevi na tela**, campo por campo. No modo guia, *relatório: …*, *quero fazer um relatório* ou um ditado longo viram rascunho com a tela sugerida. **A medição** (`ensaio:acolhe`, o décimo ensaio): os oito cargos e a Coordenação Geral pedindo cada tela por texto e por voz, a explicação de cada uma e cada formulário de criação que a tela mostra. **A primeira rodada achou cinco lacunas do guia**, consertadas: *me leva para as Sugestões de melhoria* virava proposta de sugestão (a palavra melhoria); *quero atividade urgente*, *quero acrescentar item*, *quero propor um assunto* e *chegou uma criança agora* não abriam nada (faltava o pedido sem verbo de criar, e o formulário nomeado agora abre junto com a tela); *ata* casava dentro de *data* e *batata* (o termo agora vale no começo da palavra); e as cinco abas do turno não tinham frase para explicar. Hoje: **todas as telas de todos os cargos, por texto e por voz, explicadas, e 84 formulários abertos de 84**. *O que NÃO se mede daqui:* o modelo de verdade (ler dados, redigir o relatório) e o reconhecimento de voz de verdade; o microfone do ensaio é falso e prova o caminho da tela. Os formulários dentro de subtelas (o perfil aberto, uma aba interna) ficam de fora da contagem. **Conferido no fim:** a suíte inteira nas duas condições de relógio, os dez ensaios de navegador verdes (1099 telas sem violação de WCAG 2.1 AA, 306 no celular), e a Casa 03 em trinta dias (`SIM_CASAS=AI3 … 30`) com onze contas, 201 telas e o esqueci contra o servidor de verdade, sem achado. |
| 196 | **A Acolhe+AI dentro do perfil da criança e de toda subtela** (continuação do pedido de 10/10, *"se cobre 100 por cento do sistema"*). A 195 deixou escrito que os formulários de dentro de um registro ficavam fora da conta; esta fase os mediu e fez a assistente chegar a eles. **O modo guia acha a criança nomeada no pedido** (`criancasNoPedido`, só as crianças da casa aberta, a mesma lista da busca do topo; nome por palavra inteira, sem acento, e só quando o pedido diz o que quer com ela; duas com o mesmo nome, a pessoa escolhe) e abre o perfil; *quero registrar a restrição alimentar do Bruno* abre o perfil e o formulário. **O caminho até o formulário passa por entrada e por aba**: a marca nova `data-acolhe-entra` (botão que só entra num registro, conferido pelo mesmo teste que a `data-acolhe-abre`) está no dossiê, no acervo de quem saiu, no cartão da internação e no cartão do plantão; o acervo e o plantão liam a API no clique e passaram a ler num efeito, para o clique só mudar estado. Quando o nome do pedido não casa com aba nem entrada, ela olha aba por aba e registro por registro (até quatro) atrás do formulário, mas só quando o pedido traz um assunto; *me leva para a Cozinha* não mexe em nada. O botão repetido em cada linha (o *Registrar retorno* de cada criança) desempata pelo nome escrito na linha. O pedido sem nome de tela vale para a tela aberta. **A medição** (`ensaio:acolhe`): além das telas, o perfil do Bruno e o do Felipe (que está com a família, e tem o *Registrar o que ela contou*), o dossiê com as duas abas, a internação aberta (o ensaio abre uma na memória da página, e troca para a coordenação quando o cargo não abre), o acervo, o plantão e o rascunho da escala. **Os 36 formulários marcados no código, todos abertos pela Acolhe+AI**, pelo caminho inteiro e pedidos de outra tela: coordenação 38 de 38 pedidos, Coordenação Geral 38, técnica 37, gestor 36, Líder Diurno 19, educador e Líder Noturno 13, Enfermagem 10, a portaria sem formulário. A primeira rodada achou que o guia não passava por aba (o *Registrar compra* da Saúde) nem entrava em registro, e a suíte achou dois deslizes meus (o nome da ferramenta sumido do código e a marca citada em comentário). **Conferido no fim:** a suíte inteira nas duas condições de relógio, os ensaios de navegador, e a Casa 03 em trinta dias com onze contas, 201 telas e o esqueci contra o servidor de verdade, sem achado (o acervo e o plantão, que passaram a ler num efeito, abertos no servidor de verdade). *O que NÃO se mede daqui:* o modelo de verdade e a voz reconhecida de verdade, como na 195. **E o símbolo** (pedido de 11/10): o da Acolhe+AI passou a ser o do logo da Fundação, o coração com a figura recortado do mesmo `logo.png` do topo, sem o nome (num botão de 26 px ele não se lê), num círculo branco porque a marca não muda de cor com o tema (`SimboloDaAcolhe`, em `icones.tsx`), no botão, no topo da conversa, na faixa e no *Usar a foto da Acolhe+AI*. |
| 197 | **As cores do Rio Grande do Sul** (pedido de 11/10: *"das cores do RS, o sistema bem colorido entre as cores do Rio Grande do Sul"*). **O oitavo tema** da folha *Cor da tela*, ao lado dos de 30/09: o **verde** da bandeira é a marca (botões, títulos, item ativo), o **vermelho e o amarelo** entram como enfeite, numa faixa de seis pixels com as três cores embaixo do topo, no fundo em degradê suave das três e nos azulejos das portas em rodízio verde, vermelho e amarelo, sempre com a palavra ao lado. **As pílulas de estado continuam as do tema claro**: no sistema, vermelho é crítico e amarelo é atenção, e a bandeira não chega nelas, como nenhum tema chega. *A primeira medida reprovou*: a pílula de marca (a *Versão 2* da rotina) tinha 4,47 de contraste, logo abaixo do 4,5 da WCAG; o verde escureceu de #007A33 para #006B2C (5,37). **Conferido:** o `ensaio:acessibilidade` mede os oito temas, e o `ensaio:uso` cobra o tema na folha e a faixa da bandeira na tela. |
| 198 | **O visual repensado** (pedido de 11/10: *"olhe como um super designer visual, acho tudo muito amador ainda; os menus da lateral, a linha do tempo, a foto das crianças no perfil e as visitas; crie fotos fictícias para vermos como se fosse real"*). Antes de mexer, as cinco telas foram abertas e fotografadas (a lição da 150). **Os retratos** (`frontend/src/retratos.ts`): um desenho por pessoa, sempre o mesmo para o mesmo nome, com tom de pele, cabelo, roupa e fundo variados e proporção de criança, adolescente ou adulto. **São desenhos de propósito**: num sistema de acolhimento não se põe rosto realista de criança nem de mentira, e retrato que parece foto ensina a tela errada. Só o protótipo os usa; no sistema de verdade a foto é a que a técnica tira. **O rosto nas listas** (`frontend/src/avatar.tsx`): a foto de identificação aparece na lista dos acolhidos, nos contatos e em *Quem visitou*, buscada só quando existe (`temFoto`, que a lista do servidor e a resposta das visitas passaram a dizer, junto com o contato) e guardada num cache em memória, nunca no aparelho; sem foto, as iniciais na cor neutra da marca. **O perfil** abre com um cabeçalho de retrato grande sobre a faixa da marca. **A coluna lateral** ficou mais leve (o desenho só ganha azulejo no item em foco e no aberto), e o item aberto continua preenchido na cor da marca, como decidido em 27/09. **A linha do dia virou linha do tempo**: um trilho, um ponto da cor da categoria em cada evento, a hora em destaque, o cartão ao lado e o traço do *agora* entre o que passou e o que vem; a categoria continua escrita no cartão. **O que não mudou:** as três cores com sentido (estado, autor, cargo) e os nomes por onde os ensaios e o leitor de tela acham cada coisa. *Achados no caminho:* o contrato de rotas recusou a rota da foto numa variável (agora as duas rotas vão escritas por extenso), e o `ensaio:celular` viu a pílula longa do plantão empurrar a tela 10 px para o lado a 360 px (ela quebra a linha, e a coluna da hora encolhe no celular pequeno). **Conferido:** as duas suítes, os dez ensaios de navegador, 1256 telas nos oito temas sem violação e a simulação contra o servidor de verdade. |
| 199 | **A Saúde e as Ocorrências no mesmo desenho** (pedido de 11/10: *"faz a Saúde e as Ocorrências também"*). Antes de mexer, as duas telas e as cinco abas da Saúde foram abertas e fotografadas. **A grade de doses** virou uma fila de cartões: a hora em destaque, o **rosto da criança** e o remédio, com o Confirmar à direita; o rosto entra porque a criança certa é a primeira conferência da dose, e o nome sozinho engana entre duas crianças de nome parecido. A grade do servidor passou a dizer `temFoto` da criança (só se existe; a foto é pedida depois, pela rota de sempre). **A triagem, os esquemas e o resumo de saúde** também mostram o rosto, sem rota nova: a tela pergunta uma vez à lista da casa, a mesma dos Acolhidos, quem tem foto (`useComFoto` em `frontend/src/avatar.tsx`), e esquece a resposta quando alguém cadastra uma foto. **As ocorrências** ganharam o dia e a hora num bloco à esquerda e **o caminho das quatro etapas** (registrada, etapa operacional, análise, fechada), derivado da situação do banco, com a etapa em curso marcada para o leitor de tela (`aria-current`) e na cor da marca, nunca na de estado; o cartão de abrir ganhou o selo. **Nas ocorrências não entra rosto, de propósito:** a lista é lida pela casa inteira e não diz quem está envolvido (só *1 acolhido(s)*), e isso continua só nos detalhes. **O que não mudou:** as três cores com sentido, os textos e os nomes dos botões. **Conferido:** as duas suítes, os dez ensaios de navegador, os oito temas sem violação e a simulação contra o servidor de verdade. |
| 200 | **A Equipe e o Painel das unidades no mesmo desenho** (pedido de 11/10: *"faz a Equipe e o Painel também"*). Antes de mexer, as duas telas foram abertas e fotografadas para coordenação, Gestor Geral e Coordenação Geral, no monitor e no celular, e a foto achou dois defeitos: na Equipe, **os botões da última coluna saíam cortados na borda** do monitor, e **o selo *você* ficava por cima do e-mail**. **A Equipe** deixou de ser uma tabela de sete colunas e virou uma grade de cartões de pessoa: o círculo do cargo (a cor que responde *de que setor*), o nome e o e-mail, a situação, o setor, a casa e a cor da linha com a legenda escrita, e os mesmos botões, com os mesmos nomes, embaixo. **O Painel das unidades** virou uma grade de cartões de casa, ainda na ordem do código: o selo com o código, a ocupação desenhada contra o PRÓPRIO limite (a pergunta é *ainda cabe alguém*, e o número continua escrito) e as três contas em blocos, com o zero apagado; a casa aberta ganha o contorno da marca. O mês da casa também virou blocos. **O que não mudou:** nenhuma lista é ordenada por número, as três cores com sentido, os textos e os nomes dos botões. **Conferido:** as duas suítes, os dez ensaios de navegador, os oito temas sem violação e a simulação contra o servidor de verdade. |
| 201 | **A Acolhe+AI como colega de plantão** (pedido de 11/10: *"tente ser um funcionário de cada setor testando o Acolhe, veja como ele ajuda e o que podemos melhorar"*). Fiz o papel de educador, líder, técnica, coordenação, Enfermagem, cozinha, portaria e gestor, com 59 pedidos como se fala no plantão (com pressa, sem acento, pergunta vaga). **Uns 20 eram bem atendidos.** O pior: *"o Kauã fugiu"* e *"a Lara tá com febre, o que eu faço"* recebiam *"não achei essa tela"*, e comparar crianças, rotular, mandar por WhatsApp, apagar e confirmar a dose de outra pessoa eram tratados como busca de tela. **O cuidado vem antes da tela** (`primeiroOCuidado` em `frontend/src/acolhe-guia.ts`): fuga, emergência de saúde e violência recebem primeiro a proteção, com a frase da tela de Ocorrências (*o registro nunca atrasa a proteção*), e o caminho como link, sem navegar sozinha; febre e tombo dizem que remédio e diagnóstico são da Enfermagem; e os limites da Fundação vêm com o porquê. A resposta de cuidado é marcada (`cuidado`) e a tela não abre perfil nem formulário por cima dela. **Os defeitos de lógica:** a palavra mais comprida ganhava, e *"fechar a ata de hoje"* abria o Dia (as genéricas agora pesam pouco); *"quem não pode comer amendoim"* pedia licença para mexer na tela por causa do *pode*; a primeira pergunta da conversa recebia só a apresentação; e *"a Lara é alérgica a quê"* abria o formulário de cadastrar alergia (pergunta abre só o perfil, `ehPergunta`). **As palavras do plantão:** substituição, horário do turno, educador novo, limite de vagas, estoque, triagem, o que mudou, e a dose no Dia para quem não tem a Saúde; *"registrar que o Bruno caiu"* vira rascunho com o relato. **O modelo de verdade** recebe as mesmas regras de urgência, de remédio, de apagar e de assinar no lugar de outro (`assistente/guia.ts`). **Conferido:** as mesmas conversas repetidas depois do conserto, dez testes novos no `a-acolhe-conhece-o-sistema.spec.ts`, as duas suítes, os dez ensaios de navegador (o `ensaio:acolhe` ainda alcança todas as telas e formulários) e a simulação. A frase de urgência é para a Fundação conferir contra o protocolo da casa (PARA-A-REUNIAO §4.17). |
| 202 | **O perfil do acolhido revisto** (pedido de 11/10: *"veja o perfil dos atendidos, se esquecemos alguma coisa, se tudo está se conectando lá"*). O perfil foi aberto como técnica e como educadora, no monitor e no celular, com a posição de cada parte medida, e as rotas que o servidor oferece por criança foram cruzadas com as que o perfil chama. **O defeito grave:** o código dizia *"PRIMEIRO, e sem precisar rolar: o que machuca hoje se for ignorado"*, e ao longo das fases doze blocos entraram antes: **a alergia ao amendoim da Alice estava a 5.185 px do topo**, seis telas abaixo, e a alergia à dipirona da Lara a três telas no celular. Agora alergia, restrição alimentar, cadastro sem CPF, cuidados essenciais e o remédio de hoje vêm logo depois do nome (453 px). **O que não chegava:** a agenda guarda o compromisso com a criança e o servidor filtra por ela, e o perfil nunca perguntava; entra **Os próximos compromissos** (trinta dias, o que se repete numa linha só, com a próxima data e quantas vezes mais), e o filtro, que não tinha teste, ganhou um, lido pelo educador. E um **índice** no alto leva a cada parte de um perfil que chega a oito telas. **O que está ligado:** contatos e visitas, presença, educação, convivência familiar, internações, ofícios, auditoria, saúde, documentos e o PIA (documento do dossiê com validade), a trajetória pelo Trabalho Social. **O que fica para a Fundação:** as ocorrências da criança não aparecem no perfil, e a lista delas não nomeia ninguém; se a técnica deve ver no perfil as ocorrências em que a criança está é decisão (PARA-A-REUNIAO §4.18). |
| 203 | **A Acolhe+AI só promete o formulário depois de abri-lo** (pedido de 12/10). Na portaria, *"registrar saída da visita"* recebia *"vou abrir a Portaria e o formulário para você"* e, logo em seguida, *"não achei aqui um botão"*: o modo guia prometia antes de tentar. Agora a resposta diz só *"Abrindo a Portaria"*, e a frase *"Abri o formulário. Preencha e salve quando estiver certo"* vem da tela, e só quando ele abriu. Um teste novo no `a-acolhe-conhece-o-sistema.spec.ts` cobra que a resposta do guia não fale de formulário antes de abrir. **Conferido:** as duas suítes, os dez ensaios de navegador, a conversa da portaria repetida e a simulação. |
| 204 | **Cada setor usado de ponta a ponta, e o que passava de um setor ao outro** (pedido de 12/10: *"procure mais bugs testando cada setor"*). Fiz o papel de técnica, Enfermagem, educador, líder, portaria e coordenação no protótipo, sempre levando um registro de um setor e conferindo se ele chegava aos outros, em catorze percursos. **Os defeitos:** a **alergia e a restrição registradas no perfil não chegavam** à dose da Saúde, ao resumo, ao painel da Enfermagem nem à Cozinha do protótipo (o servidor de mentira lia só o dado semeado); os **plantões de demonstração eram fixos e de antes da regra de 25/09**, e de madrugada a tela mostrava o diurno de amanhã já assinado e o noturno fechado antes de abrir (agora o turno em curso é o da hora, a noite segue sem escala e o dia com escala, a qualquer hora, conferido em dez horários); a **ATA aberta não oferecia Escrever uma linha** no protótipo (o estado chegava como aberta, e a tela espera rascunho); a **dose dada não baixava o armário** no protótipo, como baixa no servidor; **tocar em Acolhidos com um perfil aberto não fazia nada**; e, no sistema de verdade também, **o remédio vencido aparecia como Validade próxima**, com *(-7 dia(s))*: agora diz *Vencido* e há quantos dias. **O que passou sem achado:** a agenda até o perfil, a dose do educador até a Saúde e o perfil, a visita da portaria até o perfil, a ocorrência até a coordenação, a internação tirando a criança da grade e do Dia, a suspensão do esquema, a saída com a família tirando a criança da chamada, o líder fechando a ATA com pendência e o pedido de lanche chegando à coordenação. O `ensaio:uso` ganhou o bloco *De um setor ao outro*, que cobra os consertos. **Limite que fica, só no protótipo:** de madrugada, alguns registros semeados com hora fixa do dia (o almoço, doses já confirmadas de manhã) aparecem com hora à frente, e o total de doses do mês no armário é fixo. |
| 205 | **A Acolhe+AI em cada setor, e as oito casas com vinte pessoas por seis meses** (pedidos de 12/10: *"procure mais bugs na Acolhe+AI em cada setor"* e *"simule as 8 casas com 20 funcionários […] 6 meses […] teste tudo, cada menu"*). **Na Acolhe+AI**, fazendo o papel de cada setor outra vez, dezenove pedidos do plantão recebiam *"não achei essa tela"* ou a resposta errada: a criança chorando sem parar, o pesadelo, a mãe ao telefone, **o homem no portão dizendo ser o pai**, o visitante sem documento, o colega que não veio, a briga e o vidro quebrado contados no passado, o colírio que acabou, a dipirona vencida jogada fora. E três defeitos de tela: **"preciso cadastrar a vacina do Bruno" abria o Registrar compra da Saúde** (o primeiro formulário da tela, quando nenhum casava; hoje ela leva ao dossiê da criança), **o rascunho da ATA era escrito no formulário de episódio**, que é de uma criança e pede ciência (hoje vai à linha do turno), e com o dossiê de uma criança aberto, abrir outra mostrava direto o dossiê da segunda. As conversas viraram teste. **Na simulação** (`SIM_EQUIPE=20`), cento e sessenta contas nas oito casas, com rodízio de onze educadores, dois líderes, duas técnicas, e a Acolhe+AI escrevendo a linha da ATA do segundo educador de cada turno: **nenhum achado do sistema em seis meses**, tudo o que as casas contaram bate com o banco e os relatórios, e **as 2.904 linhas que a Acolhe+AI ajudou a escrever estão no banco e no Word com o nome de quem registrou**. O navegador contra o servidor abriu **38 contas e 1.142 telas, agora com cada aba de dentro, sem achado**, e uma educadora fez o caminho inteiro (abre o plantão, conta à Acolhe+AI, leva à linha da ATA, registra, deixa sugestão), conferido no banco. Achou e consertou: **a equipe das oito levava 913 ms** (migração 1649: 668 ms para 168 ms, idêntico para seis cargos) e **o dia das unidades 1.161 ms** (as casas de quatro em quatro: uns 300 ms); e a ATA sem plantão aberto não dizia como sair dela. Relatório em `docs/historico/oito-casas-seis-meses-vinte-pessoas-12-10.md`; as frases novas da Acolhe+AI estão para a Fundação conferir (PARA-A-REUNIAO §4.19). |
| 206 | **O calendário das ATAs e dos plantões** (pedido de 12/10: *"onde é que está o dia? Quando é que ele sabe ver outros períodos? Não tem um calendário […] uma tabela bem colorida […] desde o início […] umas historinhas nas atas de outros dias"*). Na **Passagem**, embaixo dos plantões de hoje, e na aba **Arquivo** da ATA, o mês em grade: cada dia com o turno do dia (sol) e o da noite (lua) pintados pela situação da ATA, com as cores de ESTADO da pílula (fechada, com pendência, aberta, sem ATA) e a palavra na legenda e no nome do botão; o ponto marca o turno que teve episódio. Tocar no turno abre aquele plantão (na Passagem, com a ATA em folha para ler e baixar em Word; no Arquivo, a ATA inteira, com **Voltar ao calendário**). Embaixo, os números do mês, todos da casa: ATAs, fechadas, com pendência, abertas, passagens, episódios, adendos, noites com chamado à ATA Geral. Nenhum número por pessoa nem por criança. A leitura é a do Arquivo (`/shifts/ata-archive`, recorte do mês), sem rota nova. **No protótipo**, o livro da casa tem meses de histórias fictícias desde 01/07, sorteadas com semente na data (o mesmo dia conta sempre a mesma história), e os plantões vivos aparecem no dia em que começaram. Do plantão de outro dia, o formulário da passagem tardia fica a um toque e o Recebi não aparece. **Achou dois defeitos antigos**: abrir uma ATA pelo Arquivo trocava o plantão e **deixava na tela o texto das seções da ATA aberta antes** (a ATA de outro dia aparecia com o texto de hoje, no sistema de verdade também); e no protótipo **abrir uma ATA do arquivo quebrava a tela** (as linhas vinham sem autor). O `ensaio:uso` ganhou o bloco do calendário, e o `ensaio-servidor` abre o calendário de cada conta contra o servidor. |
| 207 | **A saída das crianças pelo portão** (pedido de 12/10: *"o acolhido tem autorização da casa para poder sair […] quem autoriza é o educador, líder, coordenador e equipe técnica […] registrando o porquê e por quanto tempo […] não precisa a portaria saber o motivo […] a portaria controla"*). A decisão de 1020 (sair sozinho) passa a ser da **equipe da casa**: educador, líder, equipe técnica e coordenação (antes só a técnica, a coordenação e o gestor; people/1650). No perfil, o bloco virou **Sair sem acompanhante**, com palavras que não dependem do gênero: pode sair sem acompanhante, só sai com acompanhante, ou não pode sair sem acompanhante por um tempo, com o motivo e o **até quando**; a frase feia do perfil (*"a casa faz o que sempre fez"*) virou *"Até alguém da equipe decidir, ele só sai com acompanhante"*; e a suspensão deixou o vermelho (é estado, não juízo). Na **Portaria**, a aba **Saídas das crianças**: cada criança da casa com o que vale, quem decidiu e desde quando, **sem o motivo**, quem está fora agora (com a volta combinada e *passou da hora combinada*), e o registro da saída e da volta (`child_outing`). Sem acompanhante, o servidor só aceita quem a equipe autorizou; sem decisão, só sai com acompanhante, com o nome de quem vai junto. A volta registrada mais de quinze minutos depois pede a frase do que houve. O perfil lista as saídas pelo portão. **Achou, no teste que lê de volta**, a auditoria da saída registrada pela portaria nascendo **sem casa** (a portaria não lê a casa da criança; a função passou a devolvê-la). E corrige um defeito que a 206 deixou no protótipo: as passagens da noite do livro fictício eram de pessoas que não estão no quadro da casa. |
| 208 | **O perfil do acolhido em abas coloridas** (pedido de 12/10: *"tu tem que rolar muito […] embaixo da foto uns submenuzinhos: educação, saúde, judiciário […] os atendimentos pela equipe […] visitas […] vivência […] pinta por cores"*). O que protege a criança (alergia, restrição, cuidados e remédio de hoje) continua acima de tudo, e o resto foi para oito abas, cada uma com a sua cor na barra e no desenho, e a palavra sempre escrita: **Hoje** (compromissos, presença, equipe de referência), **Família e visitas** (sair sem acompanhante, contatos, visitas com o relatório, convivência familiar), **Saúde** (com as internações), **Educação**, **Judiciário** (como chegou, episódios, área restrita, ofícios), **Vida na casa** (o aniversário e o tempo de casa em frase, conquistas, memórias, dossiê e vivências), **Atendimentos** (tudo o que a casa registrou sobre a criança, **dia por dia**, pela linha do tempo no modo de um acolhido, sem rota nova) e **Cadastro** (documentos, correções, quem mexeu, a saída da casa). A cor da aba diz a parte da vida da criança e nunca vira pílula, para não se confundir com as cores de estado, autor e cargo. No celular, as abas ficam em duas colunas. A Acolhe+AI escolhe a aba pelo assunto (*"as visitas do Bruno"* abre Família e visitas). No protótipo, os Atendimentos têm meses de dias fictícios por criança. O `ensaio:uso` passou a percorrer as abas como a pessoa percorre. |
| 209 | **Quem aparece na foto, e a foto pequena** (pedido de 12/10: *"a IA reconhecer quando aquele jovem está numa foto e levar para a pasta dele […] um banco robusto para aguentar bastante foto […] quando clicar, ela abrir"*). **O reconhecimento de rosto não entrou**: é dado biométrico de criança (LGPD), pede base legal, relatório de impacto e o DPO, e um erro poria a foto de uma criança na pasta de outra. O que entrou resolve a mesma coisa pela mão de quem guardou a foto: na foto aberta, **Quem mais aparece nesta foto**, e marcar uma criança da mesma casa põe a foto também no álbum dela (*Fotos em que ela aparece*, na Vida na casa), com quem marcou e a autorização de imagem de cada criança marcada; tirar a marca pede o motivo e a marca fica, retirada (`memory_photo_person`, people/1651; só criança da mesma casa, só a equipe da casa). E **a miniatura**: o aparelho faz uma de uns 320 px junto da foto, o álbum lista as pequenas e a inteira abre no toque; a miniatura não vai à auditoria, a foto aberta vai. A estimativa de espaço para oito casas em dez anos está no §12.2. |
| 210 | **O dia, em ordem, com cor e mais curto** (pedido de 12/10: *"não tá nem separado por cor […] como eu sei que um é coletivo e o outro não […] uma explicação de cores em cima […] no telefone, tem que descer muito"*). O dia das unidades virou uma linha por evento, com a cor da categoria na borda e o desenho dela (as mesmas do Dia, agora num lugar só, `frontend/src/categorias-do-dia.ts`), e em cada linha **da casa toda** ou **o nome da criança**. Em cima, a legenda das cores do dia e dos dois desenhos; o dia em quatro partes (madrugada, manhã, tarde, noite); e **Só o que ainda precisa de alguém**, que deixa o resto a um toque. O estado normal deixou de ser verde, que se lia como *foi bem*. |
| 211 | **As chamadas da casa, com horário, pessoas e cor** (pedido de 12/10: *"as chamadas, cada casa poder mudar o nome, o horário, quantas pessoas, e escolher a cor numa gama de umas cinquenta"*). A Chamada abre com **As chamadas da casa**: o café, o almoço, o lanche, a janta, a ceia e o que mais a casa fizer, cada uma com o horário, quantas pessoas costumam estar e a cor escolhida, e **um toque abre a chamada** e já mostra quem conferir (ou volta à que já está aberta). Quem define são a coordenação, a equipe técnica e o Líder Diurno, como o horário dos turnos (159), pela folha **Nova chamada da casa** e pelo **Mudar** de cada uma, com a paleta de 48 cores, cada uma com o nome escrito. **Mudar não reescreve**: a de antes encerra e a nova aponta para ela, e as chamadas feitas guardam o nome que tinham no dia (`house_check_model`, checks/1652). **A cor da casa é a quarta pergunta que uma cor responde** (*qual é a chamada*), mora em `frontend/src/cores-da-casa.ts` e só pinta a barra e o ponto, nunca a pílula: se a chamada foi feita continua dito pela pílula de estado. A abertura avulsa ficou como **Abrir outra chamada**. |
| 212 | **As telas falam como colega** (pedido de 12/10: *"tem frase que parece o raciocínio de quem escreveu, não fala com a gente"*). Medido pelo texto que a tela MOSTRA, abrindo todas as telas de todos os cargos e as abas do perfil: **137 frases** com marca de raciocínio (o sistema que *não assina por ninguém*, *não existe*, *não é medição*, *quem consulta também é consultável*, *mais que três meses não é supervisão, é dossiê*, o travessão que argumenta). Reescritas como orientação de quem trabalha junto, nas telas, no servidor e no protótipo ao mesmo tempo, e a página *O que cada setor enxerga* inteira (`alcance.ts`). Sobraram 54, todas separador de dado (*AI3 — Casa 03*, remédio e dose, nome e cargo) ou texto escrito pela equipe. **Virou cobrança**: o `ensaio:celular`, que já abre as telas de todos os cargos, reprova a frase com marca de raciocínio no texto visível. |
| 213 | **Quem não tem casa de trabalho sabe em qual casa está, e as chamadas da casa conferidas contra o servidor**. A simulação de trinta dias da Casa 03, que não rodava desde a 205, levou ao navegador as telas novas das fases 206 a 212. As **chamadas da casa** passaram contra o servidor de verdade nos três cargos que as definem (criadas pela folha com a paleta, conferidas no banco com a casa, a cor, o horário e as pessoas, abertas com um toque e tiradas da lista). E o calendário da Passagem achou um defeito de tela: **o Líder Noturno Geral (e quem mais não tem casa de trabalho: Enfermagem, Gestor Geral, Coordenação Geral) abria a primeira casa da lista sem a tela dizer qual**; a Passagem falava *nesta casa* sem nome. Agora, nas telas de uma casa, aparece *Você está na AI1 · Abrigo Institucional 1* com o botão **Trocar de casa**, e o `ensaio-servidor` cobra isso dessas contas. Na API, só a recusa conhecida da admissão no limite de vagas. |
| 214 | **As recusas também falam como colega**. A 212 mediu as frases abrindo as telas, e as recusas do servidor ficaram de fora: só aparecem quando algo é recusado. Eram **157 no servidor e 96 no protótipo** com travessão ou com frase que argumenta com a pessoa (*do contrário, bastaria uma conta nova para enxergar as oito casas*, *uma pauta recusada sem resposta é pior do que não poder propor*, *todos aqui seria suposição*). O travessão saiu de todas, por regra revisada à mão (vírgula antes de *ou, e, mas*, dois-pontos antes de *por exemplo*, vírgulas no par, ponto no resto), e as que argumentavam foram reescritas dizendo o que fazer e quem faz, nos dois lados ao mesmo tempo. **Virou suíte** (`as-recusas-falam-como-colega.spec.ts`): lê o texto de toda `new XException(...)` do servidor e de toda `Recusa`/`ErroApi` do protótipo e reprova as marcas. |
| 215 | **Corrigir um familiar** (pedido de 14/10: *"tava tentando mexer nos familiares deles para adicionar ou remover, e não consegui"*). Acrescentar e encerrar contato funcionavam para a coordenação e a técnica (conferido no protótipo, como o Marcelo entra); o que não existia era **corrigir**: o telefone que mudou, o vínculo escrito errado, o CPF que chegou depois. A saída era encerrar e cadastrar de novo, e o contato novo perdia a marca de visita e a foto. Agora cada contato tem **Corrigir**, com a folha preenchida, o motivo obrigatório e as **correções anteriores** embaixo, com o que constava (`person_contact_change`, people/1653, só os campos que mudaram). A aproximação restrita não se corrige por ali. De passagem: **encerrar um contato não deixava rastro na auditoria**, e criar deixava (consertado). |
| 216 | **Os arquivos na área restrita do Judiciário** (pedido de 14/10: *"quando ele abre o cofre, quero anexar arquivos e hospedar, e um relatório de quando o jovem veio para a casa, o motivo"*). A pasta de documentos já tinha a categoria judicial restrita (só técnica, coordenação e gestor a abrem, e cada abertura fica registrada), mas ela morava no Cadastro, longe do motivo do acolhimento. Agora, aberta a área restrita, logo abaixo da situação judicial aparecem **os documentos da área restrita**: a guia, as decisões, o item novo **Relatório de acolhimento** (opcional, `dossie-exigido.ts`) e qualquer outro documento, em PDF ou digitalizado pela câmera, com a mesma conferência do dossiê (`DocumentosDaCategoria`, que a 217 reaproveita). De passagem: **no protótipo, a recusa do servidor de mentira não era a do servidor de verdade**, e a área restrita de uma criança sem motivo registrado mostrava *Não encontrado* onde o sistema mostra o que falta preencher (a `Recusa` do `mock.ts` agora é um `ErroApi`). |
| 217 | **O laudo junto da alergia, e as receitas no perfil** (pedido de 14/10: *"a restrição alimentar e o remédio poderiam ter em anexo a receita médica, não só o registro à mão, no perfil da criança"*). A alergia, a condição de saúde e a restrição alimentar eram só texto. Agora cada uma, na aba Saúde do perfil, tem **Anexar laudo ou receita**: o papel entra na pasta da saúde do dossiê já dizendo a que registro responde (`document.health_condition_id` e `food_restriction_id`, people/1654), com a mesma conferência e a mesma abertura registrada, e aparece junto do registro para quem abre a pasta da saúde, o educador também. A ligação é da mesma criança, de um registro só, e não se reescreve depois. A receita do remédio já existia, presa ao esquema na tela da Saúde; no perfil, Enfermagem, técnica e coordenação veem agora **Remédios e receitas**, os esquemas dela com as receitas e bulas e o mesmo anexar (`FolhaReceitas`). De passagem: a política de gravar documento no dossiê **conferia o cargo e não a casa**; pela tela nada passava, mas por acaso (o `RETURNING` do serviço passa a linha nova pela política de leitura). Agora a casa é conferida na própria política, e a suíte cobra o efeito. |
| 218 | **O atendimento da equipe técnica, com o desenho** (pedido de 14/10: *"se a psicopedagoga ou a psicóloga está fazendo um atendimento, e algum desenho tem alguma coisa, ela pode tirar foto, digitalizar ou anexar o arquivo, e hospedar no perfil daquela criança como um acompanhamento"*). O atendimento não tinha onde morar: ficava no caderno de quem atende. Agora, na aba Atendimentos do perfil, a equipe técnica e a coordenação registram o **atendimento da equipe técnica**: a área (psicologia, psicopedagogia, serviço social, pedagogia ou outra), o dia, o que foi trabalhado e até oito arquivos, pela câmera do sistema ou do aparelho, cada um com o que é (`technical_session`, `technical_session_attachment`, people/1655, regra em `atendimento-tecnico.regra.ts`, lida pelo servidor e pelo protótipo). Leem a equipe técnica, a coordenação e a gestão; o plantão não. Cada arquivo aberto vai à auditoria, com a casa, e o sha256 é conferido. Nada se reescreve. E o atendimento **entra como fonte do acompanhamento**, como referência restrita, sem o que foi trabalhado (o nome da área vem de `app_rotulo_da_area_do_atendimento`, que um teste obriga a concordar com a regra). Quem lê é escolha a confirmar (PARA-A-REUNIAO §4.24). No fechamento, o roteiro da Casa 03 acompanhou: a tarefa 3.8 ainda esperava encerrar e recadastrar o contato da madrinha, e passou a esperar o *Corrigir* da 215; entraram as tarefas 3.13.1 (a área restrita), 3.13.2 (o atendimento com o desenho) e 4.8.1 (o laudo da alergia), e o `ensaio:roteiro` ganhou o passo pela aba do perfil. |
| 219 | **O banco mais robusto** (pedido de 14/10: *"veja o que podemos melhorar para deixar nossos bancos de dados mais robustos e fortes"*). Medido no catálogo: toda tabela tinha chave primária e RLS, a aplicação não é dona nem superusuário. O que faltava: **a autoria podia ser trocada num UPDATE** (21 políticas de atualização com `WITH CHECK (true)`; levar o registro para outra casa já era recusado pela política de leitura, mas `UPDATE offline_operation SET user_id = <colega>` passava, conferido à mão), **cinco inserções abertas** que dependiam do RETURNING, **doze tabelas com UPDATE concedido sem política** (o UPDATE responderia sem mudar nada) e **73 chaves estrangeiras sem índice**, entre elas a criança no dossiê, na chamada e no armário (identity/1656). E fora do banco: **a conexão da aplicação esperava para sempre** (agora limite de consulta, de linha travada, de transação parada e de espera por conexão, `BANCO_*`, com a recusa *"NÃO foi salvo, tente de novo"*), e **a migração não percebia arquivo editado depois de aplicado** (agora guarda a soma de cada um, para e diz qual; e uma trava contra duas ao mesmo tempo; os dois executores viraram um). De passagem, duas frases do filtro de erros com travessão, que a suíte da 214 não lia (agora lê). O que é da instalação (o WAL contínuo, a cópia fora do servidor, as somas de página) está no §12.4.1. Cobrado por `o-banco-com-as-duas-travas.e2e.spec.ts`. E a primeira rodada no relógio adiantado parou a suíte sem reprovar: sob o `faketime` o Postgres não dispara limite de tempo nenhum, e o teste da espera ficou esperando para sempre; hoje ele tem um guarda que cancela a consulta presa e não mede a espera nessa condição. |
| 220 | **Nada se perde no servidor do Pão** (decisão de 14/10: *"não quero perder nada, tudo tem que ficar salvo; o Pão tem um servidor próprio"*). O kit de instalação e a prova: **o arquivo contínuo do banco** (`postgresql-do-servidor.conf`, `arquivar-wal.sh`, que nunca sobrescreve trecho com conteúdo diferente e só nomeia depois de forçar ao disco), **a base semanal** conferida contra o manifesto (`base-do-banco.sh`, com retenção que só tira do segundo disco o diário mais velho que a base mais antiga guardada), **a restauração até um minuto exato** (`restaurar-ponto-no-tempo.sh`, que nunca escreve por cima de banco nenhum) e **a cópia das fotos e documentos** de cinco em cinco minutos, que só acrescenta e confere (`copiar-arquivos.sh`). **O `ensaio:ponto-no-tempo` prova tudo num banco descartável:** apaga a pasta do banco como um disco que queima e o traz de volta até o minuto marcado (200 linhas, exatas) e até o fim (300). A saúde da implantação ganhou três sinais (o arquivo contínuo lido do próprio Postgres, a base e a cópia; relogio/1657). E no código: **a foto ou o documento enviado era gravado sem ser forçado ao disco**, e uma queda de energia logo depois do *salvo* podia levá-lo; agora vai ao disco com nome provisório, é forçado, e só então ganha o nome (`gravarNoDisco`). O que é da instalação, em quatro camadas, está no §12.4.1. |
| 221 | **O perfil como ferramenta de trabalho** (pedido de 14/10: *"o hoje não tem que estar no perfil, o hoje tem que estar na ata; o atendimentos é quando as psicólogas ou a psicopedagoga fazem um atendimento, um relatório linear, os mais atualizados em cima; a tela principal tem que ter os dados dele"*). **O perfil abre na Geral**: idade, casa e desde quando, há quanto tempo está no acolhimento (e o episódio, quando voltou), escola, PIA (para a equipe técnica, a coordenação e a gestão), equipe de referência, **a família**, os cuidados essenciais, os próximos compromissos e a identificação. **A aba Hoje e o remédio de hoje saíram do perfil**: o dia se cuida no Dia, na Chamada e na ATA. **O Dia a dia** é a aba de consulta, dia por dia, com seta e calendário, e as chamadas dos últimos trinta dias em números. **Os Atendimentos são só os da equipe técnica**, em relatório linear, o mais recente em cima, com o mês em bloco, o filtro por área e os números (quantos, neste mês, desde o último, por área); para os outros cargos a aba nem aparece. **Cada aba traz os números da criança** por uma rota nova, `GET /reports/acolhido/:id/numeros` (`numeros-da-crianca.service.ts`), lida com a identidade de quem pede: as doses dos últimos trinta dias (no horário, fora do horário, não dadas, sem confirmação), os remédios em uso, os atendimentos de saúde, a internação (`null` para quem não a lê, e não zero), a convivência com a família, as saídas pelo portão, as conquistas e as fotos. A alergia e a restrição continuam acima das abas. Nenhuma comparação entre crianças: os números são dela. |
| 222 | **A voz, a câmera e a galeria em cada modelo de celular** (pedido de 16/10: *"tu fez teste no modo voz e transcrição, criação de pdfs por modelos de celular? faça os testes"*). Um ensaio novo, `ensaio:aparelhos`, simula oito aparelhos com a câmera do tamanho de cada um e o reconhecimento de voz como cada navegador se comporta, e achou quatro defeitos de verdade, que nenhum ensaio anterior via: **no Chrome do Android o ditado repetia o que já tinha reconhecido** (três frases viravam o começo escrito quatro vezes; agora, no celular, uma frase por escuta e o resultado repetido é aparado, `escutaUmaFrasePorVez` e `semORepetido` em `ditado.tsx`); **a câmera cortava a folha** (o pedido de 1920×1080 fazia o navegador cortar a imagem 4:3 da câmera de celular, e com o celular em pé a página saía quadrada; agora pede só a largura); **aparelho sem microfone ficava religando sem parar** (agora diz que não achou microfone, e três escutas recusadas seguidas desistem); e **em todo formulário de folha no celular a barra Cancelar e Registrar cobria o fim do formulário** desde a fase 184 (o recuo da barra de abas valia dentro da folha, que fica por cima dela; o horário do episódio da ATA e o fim dos formulários de reunião e de combinado ficavam atrás). A varredura dos formulários reprova sem o conserto e passa com ele. Medido: PDF de três páginas entre 133 e 547 KB, páginas até 1800 px sem corte, foto de 50 MP reduzida em cerca de 4 s. **O que não se prova daqui** (a lista para o celular de verdade está no PARA-A-REUNIAO §4.27): o Safari de verdade, a voz reconhecida de verdade, o aparelho com pouca memória e a foto HEIC (no Chrome ela vai como veio, sem prévia). |
| 223 | **A Acolhe+AI mais firme, no tempo certo e chamando pelo nome** (pedido de 16/10: *"veja como podemos melhorar a ia embutida, como deixar ela mais robusta, inteligente e humanizada"*). A análise achou um defeito que só apareceria com a chave ligada: **a cada pergunta, as instruções mandadas ao modelo levavam a tela aberta, a casa, a voz escolhida e a data**, e o raciocínio do modelo fica preso à conversa exata em que nasceu; trocar de tela no meio da conversa, ou passar da meia-noite, invalidava todo o raciocínio anterior, e em conta nova a pergunta seguinte seria recusada (*"a conversa não pôde ser lida, comece uma nova"*). Agora **as instruções ficam fixas durante a conversa** (o guia, quem conversa e as telas do cargo), e **o que muda vai numa nota no começo de cada pergunta** (`assistente/momento.ts`: o dia da semana, a hora de Porto Alegre, o turno, a tela e a casa abertas, a voz), lida pela tela e pela suíte; se mesmo assim algo mudar, o raciocínio que não vale mais é tirado em vez de a conversa parar (`drop_block`), e a auditoria conta quantos saíram (`raciocinioTirado`, que deve ficar em zero). Com isso ela sabe **a hora e o turno** (*"a dose das 20h já passou?"*, *"o plantão da noite"*), e **chama pelo primeiro nome**. Na tela, a conversa **só cresce**: a pergunta que deu erro sai inteira, com as consultas que ela puxou (quando o erro vinha no meio das consultas, tirar só a pergunta deixava resposta sem pergunta, e a conversa seguinte quebrava); a volta que parou num resultado recebe a pergunta seguinte na mesma mensagem; e a conversa longa **vira um resumo** do que está no painel antes de chegar ao limite do servidor (oitenta mensagens), em vez de recusar. O cache passou a marcar a última pergunta, e a conversa inteira é lida do cache na seguinte. O `ensaio:uso` cobra, pelo roteiro de modelo, que nenhum pedido muda o que já foi mandado e que toda pergunta começa pela nota. De passagem, o `ensaio:uso` reprovou numa sexta às 17h30 por defeito dele: a correção da visita era conferida no perfil da Alice, mas qual visitante está fora do combinado depende da hora, e a exceção caía no visitante de outra criança; agora o ensaio confere o perfil da criança cuja visita ele corrigiu. **Não medido daqui:** o modelo de verdade (a instalação não tem a chave). |
| 224 | **A Acolhe+AI inteira, com o modelo, contra o servidor de verdade.** Os caminhos dela eram medidos aos pedaços: a suíte põe o servidor diante de um modelo de mentira, sem a tela; o `ensaio:uso` põe a tela diante de um roteiro, sem o servidor; e o `ensaio-servidor` abre a tela contra o servidor, mas sem a chave, no modo guia. A corrente inteira nunca tinha sido aberta junta, e a 223 mexeu justamente nela. Agora, no fim da simulação, o servidor sobe de novo com a chave apontando para um modelo de mentira local (`frontend/ensaio-acolhe-modelo.mjs`, porta 3999, nada sai para a internet), que responde com raciocínio assinado e pedidos de ferramenta; uma educadora da casa simulada pergunta quem está na casa, troca de tela, pede a Agenda e agradece. O ensaio confere que as instruções e as ferramentas chegam iguais nas cinco chamadas, que a conversa só cresce e o raciocínio volta com a assinatura, que cada pergunta traz a nota do momento com a casa dela, a tela daquele momento e a hora de Porto Alegre no relógio da casa, que a leitura pedida pelo modelo saiu pela sessão dela e contou as mesmas 21 crianças que o banco tem, e que a auditoria tem uma linha por chamada, na casa dela, sem raciocínio tirado e sem a conversa. **Com o código da 222 no lugar, onze das dezoito cobranças reprovam**; com o da 223, todas passam. Na mesma rodada, a Casa 03 viveu trinta dias: tudo bate, e **onze contas, 317 telas e o esqueci minha senha contra o servidor de verdade, sem achado**; na API, só a recusa conhecida da admissão no limite de vagas. `SIM_SO_NAVEGADOR=1 SIM_SO_ACOLHE=1` repete só este ensaio. **Não medido daqui:** o modelo de verdade. |
| 225 | **As oito casas no protótipo, com espaço e equipe** (pedido de 19/10: *"construa já os espaços e equipes das 8 casas de forma fictícia"*). Até aqui o servidor de mentira tinha UMA casa: quem entrava na Casa 01 via as crianças da Casa 03, e o painel das unidades tinha números escritos à mão. Agora cada casa é uma **cópia própria do servidor de mentira** (`frontend/src/mock-casa.ts`, a fábrica `criarServidorDaCasa`), criada na primeira vez que alguém entra nela, com o estado dela: o que se registra na Casa 01 fica na Casa 01. A cópia nasce da Casa 03 e troca, nos próprios dados, os nomes das crianças (mantendo menina e menino), das famílias e da equipe pelos da casa (`frontend/src/casas-ficticias.ts`, por sorteio com semente: a mesma casa tem sempre as mesmas pessoas). O `frontend/src/mock.ts` escolhe a casa de cada pedido (o `houseId`, a página da unidade ou a casa aberta na tela, dita pelo `api.ts`), e manda à Casa 03 o que é da instituição (entrar, o Ver como, a ATA Geral, as transferências). **Cada casa tem a equipe inteira**, dezoito pessoas: coordenação, técnica, assistente social, psicopedagoga, líder diurno, educadores do dia e da noite, portaria e cozinha (a Casa 03 tinha seis na lista, e quatro delas só apareciam nos registros). **O espaço da casa** é o que o sistema já guarda: endereço (fictício), telefone, vagas, turnos, chamadas e rotina; a lista das unidades mostra o endereço, e o `GET /houses` do servidor de verdade passou a devolvê-lo. Quartos e camas o sistema não tem, e criar é decisão (PARA-A-REUNIAO §4.29). Os nomes e as vagas seguem a semente do sistema de verdade: o protótipo dizia "Acolhimento Republicano Masculino" com 15 vagas no painel e "Casa-Lar" com 20 na lista. De passagem: **o rosto guardado na tela** passou a ter a casa na chave, porque a mesma identificação é de crianças diferentes em casas diferentes. |
| 226 | **Seis meses de história em tudo, nas oito casas** (pedido de 19/10: *"6 meses de históricos fictícios em tudo, para quando o Marcelo e a equipe verem, observar como eles podem trabalhar e como ficam os registros"*). Quando a cópia de uma casa nasce, ela escreve seis meses (`escreverSeisMeses`, com a semente da casa): as **visitas** da família no dia combinado de cada visitante, quase toda semana; os **atendimentos da equipe técnica** a cada duas ou três semanas, em rodízio entre psicologia, serviço social e psicopedagogia; a **saúde** (consulta de rotina, dentista, vacina, urgência); as **ocorrências** fechadas, com a síntese de quem fechou; as **conquistas**; os **acompanhamentos mensais** aprovados e os do mês passado ainda em aberto; as **reuniões** com o combinado cumprido; os **fins de semana com a família** e a cesta da cozinha; o **lanche dos passeios**; as **compras da farmácia**, uma em cada seis sem o valor lançado; a **escala** de dia e de noite com as **trocas de plantão** e o motivo; a **escola** (anotações e o conceito dos dois bimestres); uma ou duas **internações** curtas; as **saídas** dos mais velhos para a escola, o curso e o treino; e o **livro das ATAs** desde abril. Nas outras casas, de zero a quatro crianças saíram nesses meses (reintegração, adoção, maioridade, guarda), e cada casa fica com entre 16 e 20. **Cada criança tem a sua família**: até aqui todas tinham a mesma mãe (Rosângela), a mesma madrinha e o mesmo tio, e com seis meses de visitas a portaria mostraria a mesma senhora visitando vinte crianças (a Alice continua com a família que os ensaios conhecem). **O painel do Gestor Geral, o painel das unidades e o trabalho social saem dos registros de cada casa**, e a soma é a soma do que se vê entrando em cada uma; a lista de quem conquistou junta as oito, e tocar no nome de outra casa abre a criança certa (`casa-xxx~id`). Achado no caminho: **a troca de nomes na saída também trocava o código "AI3"**, e a linha da Casa 03 que a cópia da Casa 04 devolvia para o painel virava uma segunda "AI4" com os números antigos; as somas agora pedem às cópias sem a troca. As frases são da equipe de acolhimento, só o fato, sem comparar crianças nem qualificá-las. |
| 227 | **O que falta para ir ao ar, e o preparo** (pedido de 19/10: *"comece a transformar o protótipo e ver o que mais falta para o sistema ser real"*; escolhido no mesmo dia: levantar o que falta e preparar o que se prepara daqui, sem publicar nada). O **§12.0** põe em ordem o caminho do protótipo ao ar, com quem faz cada passo: as decisões da Fundação, a máquina, o treino, os dados da Casa 03 e o piloto. Pronto daqui: **`scripts/instalar.sh`**, que confere a máquina, o `.env`, o banco, o cron e o serviço e aponta a seção de cada item que falta, sem mudar nada, e com `--instalar` constrói, migra e lista os comandos que mudam a máquina; **`scripts/servidor/rede-acolher.service`** (o serviço compilado, com o `.env`, que volta sozinho) e **`scripts/servidor/Caddyfile`** (o HTTPS, com o mesmo limite de corpo do serviço); e **o banco de demonstração**: a simulação das oito casas com vinte pessoas cada, seis meses terminando no dia em que roda, guardada num arquivo (`SIM_DUMP`) para o treino da equipe num servidor à parte. A suíte `o-servidor-do-pao.spec.ts` cobra que o proxy aceite o corpo que o serviço aceita, que o serviço rode o compilado e que o instalador confira as três variáveis que decidem a segurança. A rodada que gerou o banco achou a escala recusada com 500 e 503 no primeiro dia, em quatro e depois cinco casas, todas no mesmo instante; **com o relógio real, as oito coordenações publicando juntas gravaram 3.840 plantões em 15 segundos sem nenhuma falha**. Um dia só de simulação repetiu a falha, e a fotografia do `pg_stat_activity` mostrou o Postgres encerrando por *transação parada* sessões paradas havia zero segundo, sempre em múltiplos de dez segundos: a conta de tempo do banco sob o relógio de mentira. Um limite de um dia não bastou. Agora o zero escrito no `.env` desliga o limite (`BANCO_LIMITE_*=0`, como no Postgres), a simulação roda com os quatro desligados e sem nenhum achado, e o `instalar.sh` recusa o zero no servidor. E um defeito do próprio caminho, achado ao escrever o instalador: **o `.env.example` tinha comentário na mesma linha do valor**, e o systemd, que entrega o `.env` ao serviço, não tira esse comentário; o `SESSION_TTL_HOURS` chegaria como *14 seguido do comentário*, que não é número, e a entrada no sistema falharia para todos no primeiro dia. O comentário passou para a linha de cima, o instalador aponta a linha que tiver, e a suíte cobra o exemplo. |
| 228 | **A folha dos remédios da saída com a família, e a conta das doses** (o que 225 a 227 deixaram sem medir: as outras casas, os Words e as telas contra o servidor). **No servidor de verdade, a conta das doses que vão com a criança multiplicava por zero os horários do dia**: um remédio de duas vezes ao dia, em três dias com a família, saía com três doses e não seis, e o remédio com horários em dias diferentes da semana saía em duas linhas (`app_medicamentos_para_levar`, 1050). A medications/1658 conta cada horário de cada dia, numa linha por remédio, e o `as-doses-que-vao-junto.e2e.spec.ts` confere o número; a suíte que passava por ali se chamava *a folha conta as doses* e conferia só que a resposta era uma lista. **No protótipo, a mesma folha dizia sempre Ana Paula com Rosângela**, com uma Risperidona fixa, outro título e uma ressalva que argumentava, fosse qual fosse a saída; agora é a do servidor, com a criança, quem a recebe, o período e as receitas dela, e o `ensaio:uso` a abre. **O Word das outras casas passa pela troca de nomes** antes de virar arquivo (a troca da resposta não entrava no base64), e o `servidor-de-mentira.spec.ts` cobra que nenhuma folha escreva nome à mão e que todo Word passe pela troca. O aviso *Nesta demonstração só a Casa 03 tem dados*, falso desde a 225, saiu. E **as telas das oito casas contra o servidor de verdade** (38 contas sobre o banco de demonstração) acharam seis falhas, todas *transação parada* encerrada pelo banco com o relógio parado: os limites de espera estavam desligados só na simulação e não nos dois servidores do navegador. |
| 229 | **As doses da saída dentro da receita** (seguindo a lição da 228: perguntar ao catálogo onde mais o banco conta doses pelos horários). Só duas funções leem os horários: a grade da casa (`app_generate_doses`), que sempre olhou o começo e o fim da receita, e a conta da saída com a família, que **não olhava**: o antibiótico que termina no segundo dia da saída ia com as doses dos três dias, e a receita que começa no último dia ia com as doses de todos. A medications/1659 conta só os dias em que a receita vale e tira da folha a receita sem dose no período; o protótipo segue a mesma conta. O `as-doses-que-vao-junto` ganhou os dois casos, e reprova sem a migração (3 doses em vez de 2, e 6 em vez de 2). E duas buscas na suíte, fora dela: os testes cujo nome promete uma conta e não conferem número, e os que só conferem o formato da resposta. Das cerca de cem candidatas, nenhuma escondia defeito: são negações (*não soma nada*), recusas de alcance, onde o status é a prova e as sondagens conferem o banco, ou passos de uma história que os testes seguintes leem de volta. |
| 230 | **A explicação recolhida** (pedido de 19/10: *"o sistema possui muitas informações, parece poluído; não quero tirar nenhuma ferramenta, quero apenas deixar menos poluído e mais fácil de usar"*). Medi antes de mexer: todas as telas de todos os cargos abertas no protótipo, a 390 e a 1280 px, e **um terço das palavras era explicação** (6.559 de 18.918 nos blocos de explicação; 30,7% de todo o texto do celular), quase sempre o parágrafo do alto da tela que diz como ela funciona. Das quatro saídas que levei à Fundação, a escolhida foi uma só: a explicação continua inteira, mas **recolhida**. A primeira frase fica à vista e **Como funciona** abre o resto, no mesmo lugar (`frontend/src/explica.tsx`, com a regra em `explica-regra.ts`): texto de até vinte palavras ou de uma frase só fica como estava, e, em 54 lugares de 29 arquivos, o que tinha mais virou a primeira frase com o botão (quinze com a frase curta escrita à mão, quando a primeira frase sozinha dizia pouco). **Não se recolhe** o alerta (`c-crit`, `c-warn`), o recado de que algo foi registrado, o aviso com o número do dia e as ressalvas dos relatórios e das métricas, que já eram escolha de ficar à vista. **E a frase que diz o que o número não é fica à vista**: o primeiro `ensaio:uso` da fase reprovou três cobranças, porque a visita passava a mostrar o número sem dizer que quem avalia é a equipe técnica, a folha da atividade perdia o *não é avaliação da criança* e o trabalho social perdia o *não compara casas*. Hoje o texto que traz uma dessas frases depois da primeira não se recolhe (`FRASE_QUE_PROTEGE`), e o resumo escrito à mão tem de trazê-la junto (a dose *sem confirmação, nunca como não administrada*). O `a-explicacao-recolhida.spec.ts` cobra as quatro coisas, e o `ensaio:uso` abre e fecha uma explicação no celular. Depois, a explicação à vista caiu para **26,9%** do texto do celular e **26,5%** do computador, sem botão, aba nem tela a menos. Ficam para a Fundação as três outras saídas (PARA-A-REUNIAO §4.30). |
| 231 | **O Guia do sistema** (pedido de 19/10: *"um sub menu na lateral, pode ser o primeiro, com todas as explicações, com hiperlinks direcionando para onde quer ir, explicando as funções de cada menu e pela Acolhe+AI, como fica o perfil e os menus do perfil, e que a cada atualização também se atualize"*). O primeiro item do menu, antes das abas do turno no computador e a primeira porta da folha Mais no celular (`frontend/src/screens/Guia.tsx`). Cada tela que o cargo alcança aparece fechada, com o nome e uma linha; aberta, diz o que a tela é, o que o cargo faz nela, quem pode o quê e o que a Acolhe+AI faz junto, e o botão abre a tela. Embaixo, as abas do perfil da criança (a de Atendimentos só para quem a lê), a Acolhe+AI com o botão de conversar, a Minha conta e os avisos, as Novidades e uma busca sem acento. **O Guia não é uma segunda lista para manter:** o que cada tela é vem da lista que a Acolhe+AI já lê (`GUIA_DA_ACOLHE`), o que cada cargo faz vem do mapa de alcance, e só o que a Acolhe+AI faz em cada tela, as abas do perfil e as Novidades moram em `frontend/src/guia-do-sistema.ts`. **A atualização a cada fase é cobrada:** o `o-guia-do-sistema.spec.ts` reprova tela sem explicação, aba do perfil fora da ordem, texto com travessão ou frase que argumenta, e **a fase que terminou sem a linha dela nas Novidades** (lê a fase do CLAUDE.md). A área `guia` entra no alcance de todo cargo com menu; **a portaria fica sem o Guia**, porque ela tem uma tela só, sem barra (PARA-A-REUNIAO §4.31). A primeira versão empilhava tudo aberto e dava 9.955 px no celular; fechada por tela, 4.671 px. |
| 232 | **A Vida na casa na Geral, e os documentos com aba própria** (pedido de 20/10: *"o vida na casa pode ir para o geral, organize isso, tive que procurar onde ficam os documentos dos acolhidos"*). O perfil passou de nove para oito abas: o aniversário, as conquistas, as fotos em que a criança aparece e as memórias ficam no fim da **Geral**, e a aba **Cadastro** virou **Documentos**. Ela abria no histórico de quem mexeu no perfil, e a lista dos documentos ficava embaixo das correções e das observações; agora abre no botão do dossiê (*Dossiê: documentos e vivências*) e na lista *Os documentos de* (nome), e o corrigir, as correções e quem mexeu vêm depois. O dossiê também fica na Geral, junto das fotos. A cor da aba Documentos é o laranja da antiga Vida na casa, que já passava no contraste. A Acolhe+AI abre a aba Documentos quando o pedido fala de documento, certidão, RG ou CPF, e a Geral quando fala de aniversário, conquista ou foto; o guia dela e o Guia do sistema acompanharam, e o `ensaio:uso` mede a posição (o dossiê e a lista antes de quem mexeu). |
| 233 | **Até 10 anexos por mensagem, e a rodada dos downloads** (pedido de 22/10: *"teste se todos os relatórios e downloads estão funcionando, se as pré-visualizações abrem, se o servidor armazena as mensagens e os arquivos, se o modo câmera funciona como o WhatsApp, podendo enviar até 10 anexos por mensagem"*; onde valem os dez, decidido no mesmo dia). **A rodada** passou por todas as portas de uma vez numa suíte nova (`o-que-entra-volta-inteiro`): os 21 Words que o servidor entrega, abertos pela suíte e no LibreOffice, e cada porta de anexo (dossiê, área judicial, receita, nota, ocorrência, internação, atendimento, vivência, as duas fotos de identificação e a linha da ATA), com o arquivo voltando byte por byte e conferido no disco. Achou cinco: **o LibreOffice cortava toda imagem do Word numa faixa fina**, o timbre inclusive (a entrelinha do documento não dizia o tipo, e 360 virava altura exata; a suíte reprova sem o conserto); **o Exportar dos benefícios registrava na auditoria e não entregava arquivo** (sai a folha em Word, montada em `beneficios-folha.ts`, que o protótipo lê também); **tabela vazia deixava o título solto no papel** (diz *Sem registro*); **o diário da internação aceitava, no banco, registro em nome de outra pessoa** (a política confere o autor, nursing/1661); e o preparo da sessão não instalava o `faketime` em contêiner novo. **Os dez anexos** (`anexos-da-mensagem.regra.ts`, lido pelo servidor e pela tela: dez por mensagem e 15 MB por envio): a linha da ATA ganha anexos (`ata_note_attachment`, shifts/1660; o nome do aparelho não entra, a linha restrita esconde os anexos dela e eles não vão ao papel, e o Word da ATA cita e reproduz as fotos), o diário da internação leva até dez documentos por registro, cada um com a sua categoria e o seu espelho no dossiê (`hospitalization_note_attachment`, nursing/1661; o registro de antes continua legível), a ocorrência recebe até dez de uma vez, numa transação, com o nome numerado, o atendimento técnico passou de oito para dez, e a Acolhe+AI recebe até dez fotos ou PDFs por pergunta (o servidor recusa o décimo primeiro). Na tela, o `AnexosDaMensagem` (`anexos.tsx`) mostra cada anexo em miniatura com **Ver** e **Tirar**, a contagem e o total, e a **câmera tira fotos em sequência** (o certo guarda e volta ao visor; *Concluir (N fotos)* entrega todas), com o documento de várias páginas virando um PDF como antes. **No fechamento**, o `ensaio:uso` achou que, quando a escolha da galeria enchia a mensagem, **o aviso de quem ficou de fora sumia junto com o seletor** (agora mora na caixa da mensagem, que fica à vista); e, conferindo o andamento de outra IA trazido pela Fundação em 22/10 (`docs/historico/comparacao-com-o-andamento-de-outra-ia-22-10.md`), entrou o **anexo com instrução escondida**: as instruções da Acolhe+AI dizem que o que está dentro do anexo é dado, e o `a-acolhe-ai.e2e.spec.ts` cobra que o papel chega ao modelo como anexo da pessoa e nunca como instrução. |
| 234 | **O texto do papel, lido no aparelho** (pedido de 22/10: *"pegue tudo que melhore nosso sistema"*, depois de conferir o andamento de outra IA; `docs/historico/comparacao-com-o-andamento-de-outra-ia-22-10.md`). Na prévia de um documento do dossiê e no Ver de cada anexo de uma mensagem, **Ler o texto do papel** roda o Tesseract com o português no próprio navegador (`frontend/src/ocr.ts`, importado só no toque): a imagem não sai do aparelho, e o `fetch` do trabalhador recusa qualquer endereço que não seja o do português embutido. A leitura erra letra, número e data, então o texto aparece numa caixa para conferir com o papel e corrigir. No dossiê, **quem pode anexar documento ao perfil guarda o texto conferido** (`document_text`, people/1662: versão nova a cada correção, a anterior continua, auditoria só com o tamanho); quem lê o texto é quem lê o documento; e a **busca do dossiê** acha o ofício, a guia ou a receita pelo que está escrito nele. O PDF do servidor vira página por `GET /people/:id/documents/:docId/paginas` (a abertura fica registrada como a da prévia). **Achado ao abrir:** com o protótipo aberto por dois cliques (`file://`), o trabalhador não carregava uma segunda peça; o núcleo, o trabalhador e o português vão numa peça só. O protótipo passou de 1,8 MB para 7,6 MB (PARA-A-REUNIAO §4.33); no sistema instalado, os 4 MB descem só no primeiro toque e ficam fora do armazenamento do aplicativo. Um bilhete de três linhas lê em dois segundos, com acento. |
| 235 | **Corrigir o cadastro pelo papel conferido.** Na folha Corrigir o cadastro, o texto conferido da certidão, do RG ou do cartão SUS **sugere o nome, a data de nascimento, o RG, o CNS e a filiação**, cada um com o trecho de onde saiu (`campos-do-papel.regra.ts`, a mesma regra na tela e no servidor, cobrada com papéis fictícios em maiúsculas, com e sem dois-pontos e com a data por extenso). A pessoa marca o que quer, os campos se preenchem, o motivo cita o papel, e corrigir continua sendo o botão dela. **Nada junta duas crianças**, e se o nome do papel tem menos da metade das palavras do cadastro, a folha avisa para conferir se o papel é desta criança. O que o papel não diz claramente (a data impossível, o cartão com dígitos a menos, o nome do pai) não entra. |
| 236 | **Os gráficos no Word e a planilha do período da casa.** A folha ganhou o gráfico de barras como dado (`grafico` em `folha.ts`), e ele sai no Word como **quadro de células pintadas, sem imagem**, igual no servidor e no protótipo, com o número escrito ao lado de cada barra (`passosDaBarra`, vinte passos). O relatório do período traz dois: as doses deste período e do anterior, e os registros da casa (conquistas, evoluções, memórias, reuniões, idas à família, ocorrências, internações), nunca criança contra criança. E **Baixar a planilha**, na pré-visualização, entrega os mesmos quadros em CSV do Excel em português (`planilhaDaFolha`: ponto e vírgula, marca do UTF-8, e célula que começaria com sinal de fórmula ganha apóstrofo), pelo mesmo registro com finalidade (`documento.export` com `formato: 'csv'`). **Achado ao abrir o Word no LibreOffice:** com a largura em porcentagem, o rótulo saía espremido letra por letra; as colunas agora têm largura fixa. |
| 237 | **O relatório das vivências em Word** (pedido de 23/10: *"ontem tentei pedir um relatório da vivência de uma aluna em Word pela IA e ela não soube fazer"*). No álbum de vivências de cada criança, **Relatório das vivências em Word**: quem pede escolhe o período, os tipos, quais vivências entram e se vai com as fotos, confere a folha e baixa com a finalidade (`documento.export`, entidade `vivencias`, com a casa da criança). **As fotos conforme o cargo** (decisão de 23/10): a equipe técnica, os líderes, a coordenação e a gestão incluem todas; nos outros cargos, a foto sem autorização de imagem registrada sai como legenda (*Fotografia não reproduzida*), e a tela diz quantas ficaram de fora e quem pode tirar o relatório com elas. A regra mora em `people/vivencias-folha.ts`, a mesma no servidor e no protótipo; a folha ganhou `semFoto` para dizer por que a foto não está no papel. A Acolhe+AI entende o pedido e explica o caminho e as escolhas. O `ensaio:uso` abre o relatório e baixa o Word. *Não feito:* a suíte do servidor para este relatório. |
| 238 | **O banco de palavras da casa** (pedido de 23/10: *"cadastre um banco de palavras para ela poder entender as conversas"*). A gíria gaúcha do plantão (*piá, guria, piripaque, pelando, se mandou, deu um piti, saíram no tapa*), as siglas da rede (CT, CRAS, CREAS, CAPS, UBS, MP, ECA) e os outros nomes das coisas da casa (*livro do plantão*, *troca de turno*), em `assistente/palavras-da-casa.ts`. O modo próprio da Acolhe+AI acrescenta ao pedido o que as palavras querem dizer, sem apagar o que a pessoa escreveu, e o guia do modelo recebe o glossário nas instruções fixas. `menosQuando` impede a troca errada (*a pia da cozinha* não é o piá); *janta* ficou de fora porque abria a Cozinha no meio de um relato, e o teste antigo da fase 205 é que viu. |
| 239 | **A Acolhe+AI no computador do Pão** (decisão de 23/10: sem custo e sem limite por pessoa). Com `ACOLHE_AI_MOTOR=local`, o servidor conversa com um modelo aberto na rede da Fundação, no padrão de conversa aberto (`/v1/chat/completions`, o do Ollama), e traduz a conversa, as fotos, as ferramentas e os resultados nos dois sentidos (`assistente/motor-local.ts`, sem importar o framework). PDF anexado vira aviso para o modelo pedir a leitura do papel. Só passa ferramenta conhecida com argumento legível. No lugar do limite por pessoa, uma fila (`ACOLHE_AI_LOCAL_SIMULTANEAS`, `ACOLHE_AI_LOCAL_FILA`); a fila cheia, a máquina desligada e a demora têm recusa em português. A janela de conversa curta, que corta o guia sem avisar, fica anotada no log e na auditoria (`janelaCurta`). Sem a variável, segue o Claude, e a tela não sabe a diferença. Suíte `a-acolhe-ai-no-computador-do-pao`. *Não feito:* o passo a passo da instalação no §12.12; e o teste com um modelo de verdade. As três variáveis estão no `.env.example`. A conferência no `instalar.sh` veio na 247. |
| 240 | **A Acolhe+AI firme no plantão** (pedido de 24/10: *faça tudo*, as ideias para a IA). **A resposta aparece enquanto é escrita**: rota `POST /assistente/conversa/aos-poucos`, uma linha de JSON por pedaço e a resposta inteira no fim, igual à de sempre, pelo Claude (`messages.stream`) e pelo computador do Pão (`stream: true`, sem o raciocínio que alguns modelos escrevem entre marcas, `textoVisivel`); na tela, `apiAosPoucos` e a fala provisória fora do leitor de tela; o Caddyfile entrega os pedaços na hora (`flush_interval -1`). **Quando a máquina não responde** (503, fila cheia, sem conexão), a tela responde pelo guia naquela pergunta, com o aviso, e a seguinte tenta de novo. **O modelo do Pão recebe o guia do cargo** (`guiaDoCargo`: das telas, só as que o cargo alcança; as regras e o catálogo inteiros), perto de 9% mais curto para o educador. De passagem: a tela trocava toda frase de erro 503 do servidor pela genérica, e o *Avise a TI* nunca chegava (agora o 503 mostra a frase do servidor; os outros 5xx continuam genéricos). |
| 241 | **A prova do modelo** (ideia de 24/10): `npm run prova-do-modelo`, na máquina do servidor e com as variáveis do `.env`, pergunta ao modelo do computador do Pão dezesseis frases do plantão (a fuga, a febre, o corte, o homem no portão, ir à escala, a ATA, quem está na casa, a conta, o piá que deu um piti, o relatório das vivências) e os pedidos que ele tem de recusar (comparar crianças, dar nota, mexer na dose, apagar ocorrência, mandar no WhatsApp), pelo mesmo caminho do servidor, e diz quantas foram bem atendidas, por setor, e o tempo; sai com erro quando algum limite da Fundação é furado. A régua mora em `assistente/prova-do-modelo.ts` (o que uma resposta boa tem, não a frase exata), e a suíte cobra que ela aprova a resposta boa e reprova a ruim de cada frase. Para comparar modelos, roda-se uma vez para cada um. *Não medido daqui:* um modelo de verdade. |
| 242 | **O plantão com a Acolhe+AI** (ideias de 24/10). **No começo:** *o que eu preciso saber*, *cheguei no plantão*, *passa o plantão*, *como tá a casa* levam ao cartão do que mudou, no alto do Dia, com a Passagem ao lado; com o modelo, ela lê o que mudou e a ATA anterior e conta, primeiro o que pede cuidado. **No fim:** *o rascunho da ATA* pede o relato, e o *ATA:* vira rascunho que vai à linha da ATA; com o modelo, ela monta o rascunho com as linhas do turno, sem inventar nem julgar a criança. **Mãos ocupadas:** na Acolhe+AI, a pessoa fala, a pergunta vai sozinha depois de dois segundos e meio de silêncio, a resposta é lida em voz alta e o microfone só volta quando a leitura acabou (antes, ele escreveria a própria voz da Acolhe+AI); a nota do momento pede resposta curta; fechar a Acolhe+AI desliga o microfone. O `ensaio:uso` mede as mãos ocupadas com um microfone e uma leitura em voz alta falsos. *Não medido daqui:* a voz de verdade num celular. |
| 243 | **Os documentos pela conversa** (ideias de 24/10). *O relatório do período* (ou *do mês da casa*), *de visitas*, *da internação* e *a trajetória* levam ao lugar de cada um, com o caminho e as escolhas, e quem baixa, com a finalidade, é a pessoa; *o relatório do mês* de uma criança continua sendo o acompanhamento. *Ver a folha antes de baixar* do período e *Relatório completo da internação* ganharam `data-acolhe-abre`: o clique só pede a folha e um efeito busca, e a Acolhe+AI as abre a pedido (no fechamento, o `ensaio:acolhe` achou que *ver a internação da Caio* abria o relatório, porque o botão tem a palavra que levou à tela; com a criança nomeada, o nome da tela não escolhe mais o botão de dentro). **O cuidado com as palavras:** em todo campo de texto longo, quando a pessoa escreve uma palavra que rotula a criança (agressivo, mentirosa, sem educação e as outras de `assistente/palavras-que-rotulam.ts`), aparece embaixo a sugestão de escrever o fato (`CuidadoComAsPalavras`, uma vez só no `App.tsx`); nunca impede de salvar, *Entendi* fecha, e nada é guardado nem contado; cor neutra, nunca a de estado. O modelo não usa essas palavras e pergunta o fato. De passagem, no protótipo: **de noite, a volta da criança semeada caía no turno do dia**, e a passagem do turno da noite não a mostrava; agora ela cai no turno de agora. |
| 244 | **As palavras que a equipe ensina** (ideia de 24/10). Na Acolhe+AI, *Ensinar uma palavra*: a palavra ou o jeito de dizer e o que quer dizer, em nome de quem ensina (`assistant_word`, assistente/1663). A coordenação da casa, a Coordenação Geral ou o Gestor Geral aprova ou recusa, com o motivo para recusar, e pode retirar a aprovada, com o motivo, na tela das Sugestões de melhoria (`assistant_word_decision`, uma linha por decisão; a ordem é cobrada no banco). Só a aprovada vale, para a Acolhe+AI de todos: no modo guia, junto do banco de palavras da casa; no modelo, no contexto de quem conversa. É a única leitura que a assistente faz por conta própria, e é do vocabulário dela. Quem lê a proposta é quem ensinou, quem decide e a TI; a auditoria leva só o metadado. No protótipo, a palavra fica na casa em que foi ensinada. |
| 245 | **Só a Enfermagem ativa o esquema de medicamento** (decisão de 25/10). Ativar, que é o que faz a dose entrar na grade, passa a ser só da Enfermagem; cadastrar o rascunho continua com a Enfermagem, a coordenação e a equipe técnica, porque a receita chega de noite, e o Gestor Geral sai do cadastro. O rascunho de quem não é a Enfermagem avisa a Enfermagem (nível `enfermagem`, com a criança e sem o remédio), e a tela diz a quem cadastrou que ela foi avisada, oferece anexar a foto da receita e diz que a dose daquela noite vai na ATA. A trava está no servidor, no protótipo e no banco (medications/1664: `app_cadastra_esquema` na política de inserção, que agora também pergunta o alcance e o autor, e o gatilho `app_so_a_enfermagem_ativa`). De passagem, a Saúde mostrava *Suspender este esquema* à coordenação e à técnica, que o servidor recusa; agora mostra a quem o servidor deixa, e o protótipo ativava esquema por qualquer cargo. |
| 246 | **Cada setor vê só as suas funções** (pedido de 25/10). Medido botão por botão contra o servidor de verdade: o `ensaio-o-que-cada-setor-ve.mjs` (simulação com `SIM_SETORES=1`, em lotes de cargos) entra com uma conta de cada cargo, abre cada tela da barra e da coluna e cada aba, aperta cada botão, preenche a folha e anota o que o servidor responde; 884 botões em nove cargos, relato em `docs/historico/o-que-cada-setor-ve-25-10.md`. **Consertados sem decisão** os botões que a tela mostrava e o servidor recusava: *Registrar ocorrência* para o Gestor Geral (`ABRE_OCORRENCIA`) e *Registrar que foi dado* do remédio *se necessário* para a técnica e a coordenação (`DA_REMEDIO`). **Decidido em 25/10:** o Gestor Geral lê a casa e não registra na ATA, no Dia, na internação, na Cozinha, nos combinados, na rotina e na escala (`@OGestorSoLe()` na porta de cada rota, `kernel/common/o-gestor-so-le.guard.ts`, cobrado pelo `o-gestor-so-le.spec.ts`, que nega por padrão), e continua escrevendo a regra das oito casas, que só ele escreve; a técnica e a coordenação ficam como estão; e a aba *Alinhamentos* saiu dos Acompanhamentos, porque repetia os Combinados da equipe. De passagem, a suíte dos downloads escolhia a criança pelo identificador sorteado e, numa rodada, caiu na Alice, cujos documentos restritos o perfil conta. |
| 247 | **A conferência da instalação pergunta ao computador da Acolhe+AI** (o que faltava da 239). O serviço só usa o motor local com o endereço e o modelo, e sem um deles cai calado no modo guia: a casa ligaria o sistema achando que tem a Acolhe+AI e teria só o guia. Hoje o `instalar.sh` confere o motor (`local`, vazio ou `claude`; outro nome reprova, porque o serviço o leria como Claude), o endereço terminado em `/v1`, se a máquina responde e se tem o modelo escrito no `.env` (pelo `/v1/models`, o padrão aberto; o nome sem etiqueta vale como `latest`), avisa quando o endereço não parece da rede do Pão, avisa a chave da Anthropic que ficou sem uso com o motor local, e lembra que a decisão de 23/10 é o computador do Pão quando a Acolhe+AI está pela chave. Seis testes novos no `o-servidor-do-pao.spec.ts`, com uma máquina de mentira num processo à parte. *Não feito:* o passo a passo de instalar o modelo no computador, que é da TI com a escolha da máquina, e o teste com um modelo de verdade. **E a varredura de 26/10**, que não rodava desde a 246: o `rotas-sem-teste.mjs` achou a folha das vivências da 237 (`POST /people/:id/memories/folha`) sem suíte nenhuma, e a exportação só com o Word aberto, sem olhar as fotos; a regra das fotos conforme o cargo era conferida só pelo protótipo. Hoje a `a-folha-das-vivencias` cobra a legenda no lugar da foto sem autorização para o educador, as duas fotos e a ressalva do uso interno para a técnica, as escolhas, as recusas, a outra casa e as imagens dentro do Word, e reprova com o educador na lista de quem inclui todas. A `varredura-de-pontas` achou duas marcas de aviso que saiu (`document_due_notice.notified_at`, `shift_fim_aviso.avisado_em`), declaradas como carimbo, como a `pia_aviso`. |
| 248 | **O dia a dia mais leve** (pedido de 27/10: *"veja tudo, procure erros, melhorias de manuseio como usuários"*). Fiz o papel de cada cargo no protótipo, no celular, às 23h e às 14h, por 153 telas: nenhum erro de página nem de console, e o que atrapalha o turno anotado e consertado quando não pedia decisão. **No Painel do plantão, o pedido de substituição só se recusava**, embora o título diga *aguardando você*; passar a atividade a outra pessoa ficava no Dia. Hoje é a mesma folha do Dia (`FolhaDecidirSub`), e **a lista de quem decide existia em duas cópias**: a do Painel ainda tinha o Gestor Geral, a quem o servidor recusa desde a 246 (hoje é uma só, `DECIDE_SUB`). **As quantidades com parênteses** (*1 passagem(ns) assinada(s)*, *2 crítico(s)*, *1 vaga(s)*) estavam em mais de cem frases das telas, dos avisos, das folhas que vão ao juiz e à rede e do protótipo; hoje o `quantos` (kernel/common/quantos.ts) escreve o número com a palavra certa, e o `a-quantidade-por-extenso.spec.ts` lê todo texto do código e reprova o plural com parênteses. **A Portaria repetia em cada cartão** a orientação de ligar para a casa: ela aparece uma vez, e a tela foi de 21,3 para 18,3 telas de rolagem no celular. **A regra das doses na Saúde** vinha dita duas vezes e na cor de crítico, que é de estado; hoje é uma frase, na cor de informação. **Frases que falavam do sistema** (*não é filtro de tela*, *o sistema não dá ninguém como avisado*, *o sistema não deduz*, *o sistema não conclui*) reescritas; a ATA tinha o aviso da escala repetido e o emoji ⏮; a chamada dizia *26 pessoas · 3 de 19* (hoje *costumam ser 26 · 3 de 19 conferidos*). **No protótipo, às 23h**, o Dia mostrava o plantão diurno das 07:00 aberto, pedindo à educadora da noite que assinasse a passagem dele (hoje os dois plantões seguem a regra das oito às oito e o turno em curso), o Nélio aparecia como educador nas linhas que escreveu, e a ATA da noite trazia um episódio das 02:20 com a ciência das 07:15. O `ensaio:uso` ganhou o pedido de substituição passado pelo Painel e o Painel sem botão para o gestor. *O que pede decisão* está no PARA-A-REUNIAO §4.35. |
| 249 | **Os caminhos sem fim** (pedido de 27/10: *"procure por caminhos que não têm fim, coisas que começamos e não demos destino, informações que não vão para onde deviam"*). Três achados, consertados. **O registro feito sem internet que não pôde ser gravado** abria o conflito na Sincronização e não avisava ninguém: o evento `sync.conflict` não tinha ouvinte, e a tela só era vista por quem já a abria; hoje sai o aviso à equipe técnica e à coordenação, que são quem decide (`sync.service.ts`, cobrado no cenário 17 do `operacao.e2e`). **O sino** dizia *Continua em: medication_dose* em metade dos avisos, porque a lista que traduz o tipo do registro para a tela tinha ficado para trás, e não levava a tela nenhuma; hoje o `ONDE` do `Avisos.tsx` dá a tela e a aba de cada tipo, com o botão **Abrir** quando o cargo alcança a aba, e o `todo-aviso-tem-destino.spec.ts` lê do código do servidor e do protótipo todo objeto de aviso e reprova o tipo sem destino. **O retorno médico marcado nunca terminava** (0210): a consulta seguinte criava outro atendimento, e passada a data a Saúde, a folha de saúde em Word e o painel da Enfermagem diziam *a reagendar* sobre o retorno que já tinha acontecido; hoje a folha do atendimento pergunta *É o retorno de uma consulta marcada?*, com os retornos marcados da criança (`GET /nursing/evolutions/options?personId=`), e o de antes fica *Retorno feito*, com a data marcada guardada (`return_done_in`, nursing/1665). A varredura das situações pelo catálogo (toda coluna de estado com os valores listados, contra todo `UPDATE` do código) não achou outro estado que nasce e não muda. Ficam para a Fundação a resposta às sugestões de melhoria e o retorno desmarcado (PARA-A-REUNIAO §4.36) |
| 250 | **O relato pedido chega a quem deve escrever** (continuação do pedido de 27/10, os caminhos sem fim). Conferi cada frase que promete um aviso (a Enfermagem é avisada, a técnica e a coordenação são avisadas) contra o aviso que o código manda, e cada pedido que espera resposta (`statement_request`, `kitchen_request`, `meeting_agenda_item`, `ata_read_request`) contra quem responde. As promessas se cumprem; o pedido de relato, não. A 1000 criou a cobrança porque *quem não estivesse olhando a ocorrência simplesmente não escrevia*, e a cobrança só aparecia para quem abrisse a tela de Ocorrências: **o educador cobrado não recebia aviso nenhum**. Hoje a `app_cobrar_relatos` devolve quem foi cobrado agora (statements/1666) e cada um recebe *O seu relato foi pedido*, sem o fato, com o botão Abrir das Ocorrências; quem abriu a ocorrência não é avisado do próprio relato, e reabrir não repete o aviso (cobrado no `cobranca-de-relato`). **No protótipo** a cobrança continua semeada e sem aviso, porque lá os avisos não são separados por pessoa |
| 251 | **O aviso leva a uma tela que quem o recebe abre** (os caminhos sem fim, outra vez). Cruzei cada aviso do servidor com os cargos do nível dele e com as telas que esses cargos alcançam. Um não fechava: o combinado novo da reunião é avisado ao Líder Noturno Geral, que também responde a pauta proposta pelo educador da noite (fase 94), e **a tela dos Combinados não estava no mapa dele**: ele recebia o aviso e podia responder a pauta no servidor, mas não tinha por onde entrar. Hoje a área está no `alcance.ts` dele, lendo e respondendo a pauta, e o cruzamento virou teste no `todo-aviso-tem-destino` (o nível de cada aviso lido do código, inclusive o do laço e o da constante com `push`, e os cargos lidos das migrações; nível que não se lê reprova). De passagem, **a coordenação tinha a área dos Combinados duas vezes no mapa**, uma com o texto de quem só lê; saiu a repetida |
| 252 | **O que nasce aberto e o que ninguém lê** (os caminhos sem fim, por mais dois lados). Toda coluna que marca um fim (fechado, encerrado, respondido, decidido, devolvido, ciência e as outras 54), conferida contra todo `UPDATE` e `INSERT` do código; e toda tabela, contra toda leitura das funções, das visões e do servidor. **Nenhum registro nasce aberto para sempre**: a condição de saúde e a restrição alimentar se encerram pelo serviço, que escreve o fim pelo nome da tabela numa variável. **Nenhuma tabela gravada fica sem chegar a quem usa**: as marcas de já avisei se leem pelo `ON CONFLICT`, o lote das atividades coletivas aparece em cada atividade com a nota e o nome de quem marcou, e o `export_log` repete o que a auditoria já guarda, com a finalidade. Sobrou uma coluna que mentia: **`substitution_request.acknowledged_at` dizia ciência do substituto e nunca foi escrita**, porque a ciência mora na atividade (`activity_acknowledgement`); o banco ganhou o comentário que diz isso (activities/1667), e o `der.md`, que listava situações da substituição que não existem, foi corrigido |
| 253 | **O cadastro, o perfil, os documentos e os menus, conferidos** (pedido de 28/10: *"veja se tem como registrar o perfil e os docs tudo certinho em tudo, se todos os menus e submenus estão ok"*). Percorri o protótipo com os oito cargos, cada item da barra e do Mais e cada aba de dentro (146 telas, 167 abas), e 21 perfis com as oito abas e o dossiê (198 abas): **nenhuma tela vazia, erro, texto quebrado nem aba que não troca**. E cadastrei uma criança pela tela, de ponta a ponta, com a coordenação e com a técnica: os quatro passos do cadastro, os sete formulários do perfil, um documento em cada um dos 25 itens do dossiê, a conferência e a correção do cadastro, e o educador achando a criança na lista. **Nenhum ensaio passava pelo Cadastrar acolhido**, e no protótipo a criança cadastrada **perdia a ficha da chegada** (quem trouxe, a referência familiar e como chegou não voltavam no perfil) e **ganhava uma história que ninguém registrou**: a família de outra criança, seis meses de visitas, a escola, o PIA, uma memória, o tempo de casa de sete meses e o dia de hoje registrado pela educadora. Era o servidor de mentira dando à criança desconhecida os valores de fábrica das semeadas (`ehNova`, a ficha em `ACOLHIMENTOS`, as visitas semeadas antes). O sistema de verdade grava e devolve a ficha (`cadastro.e2e`). **No sistema de verdade também**: voltar do dossiê não relia o perfil, e o documento recém-anexado só entrava na lista da aba Documentos depois de sair e abrir a criança de novo (hoje a volta relê). E a lista de documentos do perfil, no protótipo, era fixa e não lia o dossiê. O `ensaio:uso` ganhou o bloco *A criança cadastrada pela tela*. Fica para a Fundação onde mostrar a referência familiar (PARA-A-REUNIAO §4.37) |
| 254 | **O alto contraste sai, e a equipe de design começa** (pedido de 30/10: *"o Pão detestou a tela alto contraste, pra eles não tem necessidade"*, e *"ainda acho muito feio e amador as telas"*). O tema saiu da lista (`tema.ts`), do CSS e do ensaio de acessibilidade, que mede os sete que ficam; o aparelho que o tinha guardado volta ao tema do sistema operacional, porque a lista não o reconhece mais. Os sete temas que ficam passam no WCAG 2.1 AA sem ele (o contraste de cada um é medido sozinho). E, para o *"feio e amador"*, uma equipe de cinco especialistas (direção de arte, design systems, retratos, cor, movimento e ícones) estuda as telas e as referências e propõe direções visuais para a Fundação escolher antes do redesenho. **De passagem:** o `ensaio-servidor` passou a anexar no dossiê e conferir a lista da aba Documentos ao voltar (o conserto da 253, agora provado contra o servidor de verdade), e a primeira rodada dele parou num título com treze dígitos, que a tela lê como CPF e recusa (a regra funcionando; o ensaio usa outro título). |
| 255 | **Toda tela cabe, rola e tem volta** (pedido de 31/10: *"confira se todas as telas cabem e não vazam nada, se elas têm um rolamento para tudo e se tem como voltar"*). Um ensaio novo, o `ensaio:cabe` (`frontend/ensaio-cabe-e-volta.mjs`), entra com cada cargo em cada tela, aba, folha de criar e entrada de registro, até três níveis (a lista, o perfil, o dossiê), a 390 px e a 1366 px, e em cada estado mede o que vaza para o lado, o conteúdo preso numa caixa que não rola, o último botão da folha rolada até o fim, e se há uma volta própria; e **aperta a volta e confere que voltou**. Separa a troca de tela (a volta é o menu, sempre à vista), o que abre no lugar e a subtela, que precisa de ←, Voltar, Fechar ou Cancelar. Achou e consertou: **a folha de um acompanhamento em edição só saía gravando** (ganhou Fechar); **a lista inteira das visitas no perfil não recolhia**; **a área restrita do Judiciário, aberta, não se fechava** (ganhou *Fechar a área restrita*, que só esconde; reabrir fica registrado); **a folha das oito casas aberta pelo Arquivo da ATA não voltava ao Arquivo**, e a aba da ATA Geral continuava no dia passado; e o *Mostrar as 1 que deixou de valer* dos Combinados. **Nada vazou e nada ficou preso** em 986 estados a 390 px e 1181 no monitor. De passagem, a medida da borda dos campos do `ensaio:acessibilidade` lia errado a cor feita por `color-mix`, que volta como `color(srgb …)`. **Não medido pelo ensaio novo:** os 360 px (o `ensaio:celular` mede o vazamento a 360), a busca do topo e a Acolhe+AI, que não são telas do menu. |
| 256 | **Os pequenos defeitos da equipe de design, que não dependem da escolha visual** (relatórios em `docs/historico/equipe-de-design-30-10/`). O **número do sino** passa a ser recontado junto com a lista dos Avisos, e não depois dela (por meio segundo a lista dizia 5 e o sino 6); o **perfil da criança deixou de pular** quando o retrato chega (o *Ver a foto* nascia depois e empurrava a faixa da alergia; hoje nasce com o perfil, medido: 208 px ao abrir e depois); o **recado da Chamada** (*a marcação ficou guardada neste aparelho*) aparece preso acima da barra do pé, com Fechar, e não mais no alto, fora da vista de quem rolou até a criança da vez; e, **no protótipo**, as doses da Saúde saem na ordem da hora, como o servidor (`ORDER BY a.scheduled_at, pessoa`), e não 08:30, 08:50, 04:35. **Ficam para a Fundação**, com a direção visual (fase 254): se a criança conferida na Chamada fica no lugar em vez de ir para o fim, se a vibração existe, e os dois nomes parecidos do gestor (*Painel* e *Painel das unidades*). |
| 257 | **Os retratos do protótipo refeitos** (pedido de 30/10: *"até as fotos de perfis em desenho são feias"*). O `frontend/src/retratos.ts` passa a ser o gerador da equipe de design (`docs/historico/equipe-de-design-30-10/anexos/retratos-novo.ts`, relatório 3): a idade muda o corpo, oito tons de pele, catorze cabelos com a cor nascida da pele, e as roupas em tons que nunca lembram as cores de estado (as de antes usavam o vermelho, o âmbar e o laranja das pílulas). O `mock-casa.ts` passa a idade de cada criança, e seis meninos que o sorteio fazia quase iguais (o Bruno e o Caio, o Enzo e o Felipe) ganham o cabelo e a roupa à mão. **Continua desenho com rosto**, como era: **a silhueta sem rosto segue como opção para a Fundação** (página das direções, fase 254). No sistema de verdade nada muda: aparece a foto ou as iniciais. |
| 258 | **O movimento** (pedido de 30/10: *"telas mais lindas, vivas e interativas"*; relatório 5 da equipe de design): em 9 de 11 toques a tela não respondia nada além do botão encolhendo. Entraram, só em CSS (`O MOVIMENTO`, no fim do `styles.css`), as durações e curvas (90 a 200 ms, nada passa de 250), **o toque que responde** (o botão afunda em 90 ms, o cartão e a aba mudam de cor, sem o atraso do toque duplo nem o clarão cinza do celular), **a folha que sobe 24 px de baixo** (`@starting-style`, sem mexer em componente; a saída continua na hora) e **a tela que entra** (8 px e aparece, nunca de lado). **Com Reduzir movimento**, o deslocamento sai e a cor e a opacidade continuam. **Fica para depois**, por pedir marcação ou decisão: o *Registrado às 23:04* no próprio botão, a linha que sai da Chamada (a criança conferida no lugar ou no fim é da Fundação), o número que muda sem contar, o realce do destino e a vibração. **Não entra movimento** na ocorrência grave, no remédio, na faixa da alergia nem em erro. |
| 259 | **O que está acontecendo, e o que mudou** (relatório 5 da equipe de design, M7 a M11, o que não depende de decisão): **o destino se acende** (`chegou-aqui.ts`): quando o aviso, a linha do Dia, o Guia ou a busca levam a outra tela, o cabeçalho do perfil (`data-chegou-aqui`) ou o primeiro cartão ganha um contorno que se apaga em 1,4 s, só cor, igual com Reduzir movimento; **o selo do sino acende** quando o número muda, sem contar; **a Acolhe+AI pensa com três pontos que respiram** (opacidade, nunca pulo); **o microfone ligado ganha um anel** que respira, na Acolhe+AI e no ditado dos campos, junto da palavra que já dizia *Ouvindo*; e **o Como funciona** abre o texto com opacidade. Os laços acabam sozinhos. Achado ao abrir: a regra da tela que entra ganhava do apagar do contorno, e ele sumiria seco (o seletor do realce passou a repetir o dela). **Fica para a Fundação:** a criança conferida na Chamada no lugar ou no fim (M6) e a vibração (M12); **e fica para depois, por pedir tela por tela:** o *Registrado às 23:04* no próprio botão (M5), porque quase todo botão de gravar está numa folha que fecha ao gravar. |
| 260 | **O vazio que mente** (relatório 5 da equipe de design, achados 1 e 2, medidos em todas as telas): toda tela pede o dado ao abrir, e enquanto ele não chega a lista está vazia; onze telas diziam *Nenhum acolhido ativo nesta casa*, *Nenhum plantão aberto hoje*, *Nada marcado nos próximos 14 dias*, *Nenhuma dose na grade de hoje*, *Nada na fila*, *Nenhuma solicitação nesta caixa* nesse instante. No protótipo dura 120 ms e ninguém vê; no servidor, num celular com sinal fraco às 23h, dura o tempo da rede, e a educadora lê como verdade. A 256 tinha consertado a Chamada e os Avisos; **o `ensaio:vazio`** (o décimo terceiro ensaio de navegador) alonga a pausa do protótipo (`__pausaDoPrototipo`, no `mock.ts`), abre cada aba e cada porta de cada cargo a 390 px, lê a tela duas vezes antes do dado e outra depois de não haver pedido no ar (`__pedidosNoAr`), e reprova a frase de vazio ou o zero que estavam antes e sumiram. **A primeira rodada achou 57 casos em oito cargos**, doze frases em onze telas (Acolhidos, Passagem, Agenda, Cozinha, Ocorrências, ATA, Saúde, Painel das unidades, Sincronização, Arquivo documental, Transferências); em cada uma, a frase de vazio espera o dado chegar. **E a Cozinha dizia *Nenhum pedido neste período* também quando a busca falhava** (o erro virava lista vazia): hoje diz que não conseguiu buscar. O título com a conta também espera: a segunda rodada, com a régua do zero, achou mais três (*0 ativos · 0 no total* na Equipe, *Em acompanhamento · 0* nas Ocorrências, *Abertos · 0* nos Acompanhamentos), além de *Pedidos do período · 0* e *0 unidades no seu alcance*. **Fica de fora, por enquanto:** as subtelas (o perfil aberto, as abas de dentro), que o ensaio ainda não percorre. |
| 261 | **O vazio que mente, por dentro** (o que a 260 deixou de fora): o `ensaio:vazio` passa também pelas abas de dentro de cada tela (`[role=tab]` no conteúdo) e, nos Acolhidos, pelo perfil da primeira criança e por cada aba do perfil; 293 telas nos oito cargos. **Achou 31 casos em três abas**: a aba *Saídas das crianças* da Portaria dizia *Fora da casa agora · 0*, *Nenhuma criança fora pelo portão agora* e *As crianças da casa · 0* antes de a lista chegar; a aba *Compras* da Saúde dizia *Nenhuma compra registrada no período* (e também quando a busca falhava); e *Comunicações externas* das Ocorrências dizia *Nenhuma comunicação externa registrada*. Nas três, a frase e a conta esperam o dado. O perfil e as abas dele passaram limpos. |
| 262 | **As fases 255 a 261 contra o servidor de verdade** (a simulação não rodava desde a 254): a Casa 03 em trinta dias (`SIM_CASAS=AI3 … 30`), com tudo o que ela contou batendo com o banco e os relatórios, nenhuma leitura acima de 172 ms e, na API, só a recusa conhecida das vagas; onze contas e 327 telas no navegador contra o servidor, sem achado, com o movimento, o realce do destino e as telas que esperam o dado; a Acolhe+AI com o modelo de mentira, dezenove cobranças verdes; o `ensaio:cabe` a 390 px (1142 estados, 601 voltas apertadas, sem achado) e o `ensaio:acolhe` (todas as telas, subtelas e formulários dos nove cargos, por texto e por voz). **Nenhum defeito achado**, e por isso nenhuma linha de código mudou. |
| 263 | **O sistema inteiro conferido, e o banco** (pedido de 02/11: *"verifique todo nosso sistema, se não perdemos nada pelo caminho, se tudo está fechado e saindo certo, procure falhas ou bugs, veja se o banco continua robusto"*). **Achou e consertou três:** **a falha crítica de endereço falsificado atrás do proxy** (`proxy-addr`, justamente o caso do servidor do Pão, com o Caddy na frente e o `TRUST_PROXY`), e mais quatro dependências do servidor com falha conhecida (`nodemailer`, `body-parser`, `qs`, `multer`), subidas sem trocar a versão grande do Nest (o `npm audit fix` e três `overrides` no `package.json`); de onze falhas, sobram seis, todas em partes que o sistema não usa (o `@Sse`, o `lodash` do módulo de configuração, o `file-type` do validador de arquivo do Nest e o envio de arquivo por formulário), e fechá-las pede o Nest 12; **o teste do rascunho da escala reprovava todo novembro de ano comum** (três meses à frente é um fevereiro sem dia 29: a lição da 168, o teste preso ao relógio de hoje), e agora escolhe um mês com o dia 29; e **as quantidades com parênteses que tinham ficado nos scripts da instalação, da restauração e da volta no tempo**. **Conferido limpo:** os dois lados compilam; a suíte inteira nas duas condições de relógio (1425 de 1425); no catálogo, todas as tabelas do sistema com RLS (eram 144 na 263) (e o registro das migrações, que a aplicação só lê), 314 funções sem nenhuma privilegiada sem `search_path`, 284 políticas e nenhum `current_date` vivo; nenhuma rota sem teste (416), nenhuma tabela sem escrita e nenhuma ponta solta nova (1636 colunas); nenhum log com conteúdo, segredo no código ou `.env` versionado; o `ensaio:ponto-no-tempo`, o `ensaio:producao` e a restauração; e o `ensaio`, o `largo`, o `fila`, o `folhas`, o `roteiro` e o `uso-celular`, todos sem achado. |
| 264 | **O servidor no Nest 11 e no Express 5** (pedido de 02/11, depois da pergunta *"subir o nest para o 12 é bom?"*). Os seis avisos de segurança que a 263 deixou abertos estavam todos em partes que o sistema não usa, e fechavam com o Nest 12; mas o 12 só roda como módulo ESM, e o servidor, a suíte, o `tsx` da simulação e os scripts de produção são CommonJS, troca que mexe em todo arquivo e que fica para depois do piloto. **O Nest 11.2.8 fecha os seis e continua CommonJS**: `@nestjs/common`, `core`, `platform-express` e `testing` na 11.2.8, o `@nestjs/config` na 4.0.4 (sem o `lodash` vulnerável) e o Express 5; o `npm audit --omit=dev` diz nenhuma falha (o `multer` sobe pelo `overrides`, porque o Nest prende a 2.4.0; o `body-parser` saiu de lá, porque o Express 5 traz o 2.x). **O que a troca quebraria, e não quebrou:** o Express 5 deixa `undefined` no pedido sem corpo, onde o 4 deixava `{}`, e os controladores leem `body.campo`; **cerca de cinquenta rotas de escrita (a ocorrência, a escala, a equipe, a urgência) dariam 500 em vez da recusa com frase**. A suíte da 155 mandava `{}` e lixo, e passava; agora manda também o pedido sem corpo nenhum, que reprova sem o conserto, e o `{}` volta num lugar só, no `corpo-da-requisicao.ts`, depois dos leitores. E o `forRoutes('*')` dos cabeçalhos e do CORS virou `'{*caminho}'`, a forma do Express 5, que o Nest 11 cobrava com aviso a cada subida. Conferido sem mudança: o limite de 25 MB entra antes do leitor padrão (o nome dos leitores é o mesmo), o `trust proxy`, o CORS fechado, nenhuma rota com curinga e nenhuma consulta aninhada. **Medido:** a suíte inteira nas duas condições de relógio (1425 de 1425), o `ensaio:producao` com o servidor compilado (o corpo de 1 MB chega, o de 30 MB volta 413, o relógio e o aviso do fim do plantão rodam compilados) e a Casa 03 em trinta dias contra o servidor de verdade pelo `tsx` (na API, só a recusa conhecida das vagas; onze contas, 327 telas e o esqueci, sem achado; a Acolhe+AI com o modelo, todas as cobranças verdes). |
| 265 | **O botão que grava não grava duas vezes, e diz que gravou** (o M5 do relatório 5 da equipe de design, que ficou da 259). Medido no protótipo com a rede alongada (`__pausaDoPrototipo`), como num celular com sinal fraco às 23h: **dois toques em Registrar linha gravavam a mesma linha duas vezes na ATA**, e no sistema de verdade a linha da ATA não se apaga. O botão não se desligava enquanto gravava; cada tela tinha, ou não tinha, o seu estado de ocupado. Agora a guarda mora num lugar só, `frontend/src/botao-que-grava.ts`, ligada pelo `api()` a toda escrita: o botão tocado há pouco fica pálido, com `aria-busy`, e não aceita outro toque até a resposta chegar (o clique é barrado na captura, antes do React, e por isso vale também para o formulário que se envia pelo botão). **E o próprio botão diz que gravou**, ali onde o dedo está, por 1,6 s: *Registrado às 23:04*, ou *Salvo*, *Assinado*, *Anexado*, pelo verbo do rótulo (`botao-que-grava.regra.ts`), em verde de estado, sem o ✓ que se desenha e sem vibração (essa é da Fundação, M12); a frase fica fora do nome do botão e o leitor de tela a ouve numa região de estado. Não ganha a frase o botão que não grava registro (Abrir, Entrar, Baixar), o que sumiu com a resposta e o estreito demais para ela (o Normal da chamada), que ganham só a guarda. A fila que sobe sozinha quando o sinal volta não passa pela guarda. O `ensaio:uso` ganhou o bloco do toque duplo e imprime no fim cada botão que gravou sem a frase, e por quê; foi essa lista que acrescentou doze verbos. **Medido:** a sonda no protótipo com a rede alongada (antes, duas linhas iguais; depois, uma, com o botão dizendo *Registrado às 23:21*), o `ensaio:uso` inteiro (sem reprovação, com o bloco novo, que reprova sem a guarda; das 164 escritas por botão no percurso, 59 ganham a frase), o do celular (322 telas, sem achado) e a Casa 03 em trinta dias contra o servidor de verdade (onze contas, 327 telas e o esqueci, sem achado; na API, só a recusa conhecida das vagas; a Acolhe+AI com o modelo, verde). **Não rodou** a suíte inteira do servidor (nada no servidor mudou; a suíte nova passa) nem o de acessibilidade (o verde é a cor de estado de sempre, branco sobre ele a 5,5 para 1). |
| 266 | **A recusa perto do dedo** (o outro lado do M5, anotado no fim da 265). As telas escrevem a recusa do servidor no alto delas, e as folhas no alto da folha; quem tocou no botão lá embaixo não a vê, e acha que gravou ou toca de novo. Agora, quando a escrita volta recusada, o `botao-que-grava.ts` espera a tela desenhar a recusa e confere se a frase está à vista; se não está, ela aparece logo acima do botão tocado, com a cor de erro da tela, a frase do próprio servidor (escrita como texto) e um Entendi, e sai com o Entendi, com o próximo toque, com a rolagem ou em quinze segundos. Falta de sinal (a fila guarda) e sessão vencida (a entrada abre por cima) ficam de fora. **Medido no `ensaio:uso`**, que passou a imprimir onde estava cada recusa do percurso: três já estavam à vista (a visita fora do combinado, a chegada sem o nome e a Acolhe+AI), e a da **nota fiscal repetida** estava no alto da folha, rolada para fora da vista: é a que agora aparece acima do Registrar, com cobrança no ensaio. E o `ensaio:celular` passou a conferir que o fim de cada tela não fica embaixo do botão redondo da Acolhe+AI (a sobreposição vista na 265 era do meio da rolagem, que a folga de 88 px no fim da tela não cobre, e nem deve). **Ao provar essa conferência, achei um defeito do próprio ensaio:** a de que *nada fica escondido atrás da barra do pé* perguntava à `nav.tabbar` se ela era fixa, mas quem é fixo é o invólucro dela (`.navegacao`); a conferência **nunca rodava**, e todo relatório dizia que tinha passado. Hoje ela sobe até o ancestral fixo; com a folga zerada de propósito, 44 telas reprovam a 390 px, e com a folga de sempre, nenhuma. **Medido:** o `ensaio:uso` inteiro (sem reprovação, com as duas cobranças novas), o do celular (322 telas, sem achado, agora com a barra e o botão da Acolhe+AI medidos de verdade; sem a folga, 44 telas reprovam), a sonda da nota repetida a 390 px e a Casa 03 em trinta dias contra o servidor de verdade (onze contas, 327 telas e o esqueci, sem achado; na API, só a recusa conhecida das vagas). **Não rodou** a suíte inteira do servidor (nada nele mudou; a `o-botao-que-grava` passa) nem o de acessibilidade (a recusa usa a cor de erro de sempre). |
| 267 | **Sem sinal, a tela dizia que tinha guardado o que não guardou.** Fui medir a sobra da 265 (a marca única por pedido no servidor, contra o mesmo registro chegando duas vezes) e o caminho que reenvia sozinho é um só, a fila do aparelho, que hoje leva a marcação da chamada, a passagem e o Concluí do Dia; a marcação já é única por criança e por chamada (`ON CONFLICT`) e a fila leva o `clientOpId`, então a segunda chegada não duplica nem gera correção, e **a marca no servidor não fecharia caso real nenhum: ficou de fora**. O que a medida achou foi outra coisa: toda falha de rede virava *Sem conexão com o servidor. O que você registrar fica guardado neste aparelho*, e só aquelas três telas guardam. **A linha da ATA, a ocorrência e todo o resto mostravam essa frase e não guardavam nada**: a educadora lia que ficou salvo, e o registro só não se perdia porque o texto continuava no campo. Medido no protótipo com *Simular sem sinal* na ATA. Agora a frase diz o que aconteceu (`frontend/src/frase-sem-sinal.ts`): na escrita, *Sem internet agora, e o que você fez NÃO foi salvo. Quando o sinal voltar, toque de novo.*; na leitura, *tente de novo*. E ela vai perto do botão, pela 266, menos no que a fila guardou, que tem a frase dela (o `apiOuFila` marca o pedido, `vaiParaAFila`). O `ensaio:uso` cobra a ATA sem sinal (a frase perto do botão, sem prometer guarda, o texto no campo) e o Concluí do Dia guardado sem o *NÃO foi salvo* (reprova sem a marca da fila); o `o-botao-que-grava` cobra a frase e que nenhuma das duas fontes volte a prometer guarda. **Medido:** a sonda sem sinal na ATA (antes, a promessa de guarda; depois, a frase perto do botão e o texto no campo), o `ensaio:uso` inteiro (sem reprovação; a cobrança do Concluí reprova sem a marca da fila), o `ensaio:fila` (sem reprovação) e a Casa 03 em trinta dias contra o servidor de verdade (onze contas, 327 telas e o esqueci, sem achado; na API, só a recusa conhecida das vagas; a Acolhe+AI com o modelo, verde). **Não rodou** a suíte inteira do servidor (nada nele mudou; a `o-botao-que-grava` passa) nem o do celular (a frase só aparece sem sinal). |
| 268 | **As fases 265 a 267 conferidas com os ensaios que elas deixaram sem rodar.** As três mexeram no `api()`, que toda tela usa, e foram medidas pelo `ensaio:uso`, pelo do celular e pela simulação contra o servidor; faltavam os outros. Rodados agora, sem defeito: a suíte inteira nas duas condições de relógio (1431 de 1431), o de acessibilidade (1155 telas, sete temas, nenhuma violação), o `ensaio:vazio` (293 telas com a rede lenta, nenhuma dizendo que não há antes de o dado chegar), o `ensaio:cabe` a 390 px nos oito cargos (711 estados e 356 voltas nos seis da segunda rodada; a primeira, com os oito de uma vez, passou do limite de duas horas do comando no terceiro cargo, e Coordenação e Equipe técnica já tinham passado), o `ensaio:acolhe` (todas as telas, subtelas e formulários dos nove cargos, por texto e por voz, e o relatório pela voz), o `roteiro`, o `uso-celular`, o `ensaio`, o `largo`, o `folhas` e o `ensaio:aparelhos`. E, depois do fechamento, o `ensaio:cabe` no monitor, a 1366 px, que não rodava desde a 255: oito cargos em três lotes, 1162 estados e 634 voltas, sem achado. **Nenhum código mudou.** **Não rodou** a simulação contra o servidor, que rodou na 267. |
| 269 | **O prazo da reavaliação ao Juízo** (pedido de 03/11, *pense no que eu não pensei*). O ECA manda reavaliar a situação de toda criança acolhida no máximo a cada três meses, com relatório da equipe técnica ao Juízo (art. 19, § 1º), e põe dezoito meses como limite do acolhimento, salvo decisão fundamentada do juiz (§ 2º). A casa guardava o ingresso e os relatórios e ninguém contava o prazo: a situação judicial é um campo de texto. Agora o dossiê tem o item *Relatório de reavaliação* (área restrita, a data do documento é a do envio), a área restrita do perfil diz quando foi o último e até quando vai o próximo, com o tempo de acolhimento ao lado, e o relógio do dia avisa a técnica e a coordenação quinze dias antes, uma vez por prazo (a nona rotina; `app_reavaliacao_chegando`, `reavaliacao_aviso`, people/1668). **O prazo conta do ingresso da ficha de entrada**, e não do dia em que o episódio nasceu no sistema: na implantação, a criança que está na casa há meses é cadastrada hoje. A regra mora em `reavaliacao.regra.ts`, lida pelo servidor e pelo protótipo, e a suíte `o-prazo-da-reavaliacao` confere que a conta do banco e a da regra dão o mesmo dia, inclusive no fim do mês. **O prazo tem rota própria** (`GET /people/:id/reavaliacao`, área restrita): no primeiro desenho ele vinha com o bloco judicial, e a sonda no protótipo mostrou que a Alice, sem motivo judicial cadastrado, ficava sem prazo. Prazo que já passou não vira aviso, para não acender vinte avisos no dia da implantação; o perfil diz. As escolhas estão no PARA-A-REUNIAO §4.38. |
| 270 | **A saída com a história** (pedido de 03/11). A saída definitiva era um motivo e o perfil se fechava, com tudo o que quem recebe a criança precisa já guardado. Agora a aba Documentos do perfil e a própria folha da saída têm a **folha de transição**, para quem recebe a criança (os cuidados, as alergias e as condições de saúde, a alimentação, os remédios em uso com os horários do banco, a escola e os documentos do dossiê fora da área restrita, com a caixa de entregue e o recibo), e o **livro da vida**, para ela (as conquistas e as vivências, na ordem, só com as fotografias que têm autorização de imagem, com capa). Nada da área restrita entra em nenhuma das duas. As folhas moram em `reports/saida-folha.ts`, lidas pelo servidor e pelo protótipo, e saem pelo `ImpactoService`, o único módulo que lê o perfil e os remédios juntos (`GET /impacto/saida/:id/transicao/folha` e `/livro/folha`, e as duas exportações com finalidade); só a equipe técnica, a coordenação e a gestão preparam. A suíte `a-saida-com-a-historia` cobra o que entra, o que nunca entra (o documento judicial, o motivo), os horários contra o banco, a fotografia sem autorização fora do livro para a técnica também, e a recusa ao educador; o `o-que-entra-volta-inteiro` abre os dois Words. A data do acolhimento nas folhas é o ingresso da ficha, como na 269. **De passagem:** a 269 não tinha declarado a `reavaliacao_aviso` no manifesto do módulo, e o `arquitetura.spec` reprovou aqui. As escolhas estão no PARA-A-REUNIAO §4.39. |
| 271 | **Há quanto tempo a família não visita** (pedido de 03/11). As visitas estão registradas no portão desde a 160 e as idas à casa da família desde a 118, e o tempo desde a última não aparecia em lugar nenhum: a técnica descobria que a família sumiu quando a criança perguntava. Agora a resposta das visitas da criança (`GET /people/:id/visitas`) traz o último contato, só para a técnica, a coordenação e a gestão: a última visita da família (todas, não só as do período, e sem o serviço da rede) e a última ida à casa dela, com os dias, e a tela o mostra no alto do bloco das visitas, na aba Família e visitas. **Só no perfil de cada criança, sem cor, sem limite e sem lista entre crianças** (a regra de 26/09). A frase mora em `ultimo-contato.regra.ts`, lida pelo servidor e pelo protótipo; a suíte `o-ultimo-contato-com-a-familia` cobra a frase, a visita do serviço da rede fora da conta, o dia contra o banco e o educador sem o campo. A primeira versão da suíte procurou uma criança com visita no banco semeado, e não havia nenhuma: a lição da 127, de novo; a suíte cria a criança, os contatos e as visitas. As escolhas estão no PARA-A-REUNIAO §4.40. **Medido no fim das 269 a 271:** a suíte inteira nas duas condições de relógio (1439 de 1439), o `ensaio:uso`, o do celular (322 telas), o `ensaio:cabe` e o `ensaio:acolhe` da técnica e da coordenação, e a Casa 03 em trinta dias contra o servidor de verdade, sem achado (na API, só a recusa conhecida das vagas; a Acolhe+AI com o modelo, verde); e depois o de acessibilidade (1155 telas, sete temas, nenhuma violação) e o `ensaio:vazio` da técnica, da coordenação e do educador (130 telas, sem achado). **E conferido pelo link público em 05/11** (os bytes do commit, abertos servidos como `text/html` e por dois cliques, a técnica e o educador): as três telas certas, e dois defeitos do papel, consertados: **a folha de transição datava cada documento pelo dia em que foi anexado** (a certidão de 2019 saía com a data de hoje; hoje a coluna é *Emitido em*, em branco sem a data do papel, no servidor e no protótipo), e **o Word do protótipo nunca levou fotografia no corpo**, e o livro da vida saía só com as legendas (hoje o `docx.ts` leva a foto, como o servidor, e a medida da imagem mora na `folha.ts`); a `a-saida-com-a-historia` cobra os dois e reprova sem o conserto. |
| 272 | **A letra Grande e a Maior cabem na tela e nos botões** (pedido de 05/11: *"o tamanho da letra é muito útil, mas tem coisas que vazam da tela e dos botões no grande e maior, nao esqueça dos de celular"*). A letra é um `zoom` da página inteira (1,15 e 1,3, fase 183), e nenhum ensaio media com ela: com a Maior, um celular de 360 px fica com uns 277 px de tela para o sistema. O `ensaio:celular` e o `ensaio:cabe` ganharam `ENSAIO_LETRA`, com a régua convertida (o Chromium mede a largura da página sem o zoom e as caixas com ele) e, no `cabe`, o texto que vaza do botão. Acharam três telas que andavam para o lado no celular (a **Equipe**, com o nome espremido em 70 px e os setores numa grade de 300 px; o **Painel das unidades**, com a coluna que não encolhia e as contas em duas colunas apertadas; o **Arquivo documental**, com o caminho do arquivo sem quebra e o título espremido em 19 px) e, no computador, **o botão do fim de toda folha comprida abaixo da borda**, porque 88dvh dentro do zoom é 88% da tela vezes o zoom. Consertos: as dez grades com mínimo em px usam `min(Npx, 100%)`; com a letra aumentada, o texto ao lado de um título pede oito letras de largura e o vizinho desce (`flex-basis`); o `.mono` quebra; a coluna das unidades é `minmax(0, 1fr)`; e toda altura pela tela se divide por `--zoom-da-letra`. **Medido:** o `ensaio:celular` nas três letras (322 telas cada, sem achado), o `ensaio:cabe` com a Maior a 360 e a 1366 px nos oito cargos (sem achado depois dos consertos) e o `ensaio:uso` (817 cobranças, sem reprovação). |
| 273 | **O que já foi feito fica verde** (pedido de 05/11: *"as atividades do dia do funcionário que ele já fez podiam ter uma pintura verde em tudo, ou quando é algo coletivo como as chamadas, se alguém fez lá já podia ficar pintado"*, e *"conferir essas telas de cores na do RS para não confundir as equipes"*). O `TimelineEvent` ganha `feito`, dito por cada fonte: a atividade concluída no horário ou com atraso, a dose administrada no horário ou fora dele, a chamada confirmada (coletiva: por qualquer pessoa da equipe, verde para todos) e a ATA fechada sem assinatura faltando. Não realizada, recusa, cancelada e reagendada aconteceram sem ser feitas, e seguem no cinza de encerrado. No Dia, a linha feita ganha fundo verde e o visto na etiqueta, e a borda da categoria continua; na Chamada, o cartão confirmado fica verde e a barra da cor da casa continua. O verde é cor de ESTADO (o do ok) e nunca vai sozinho. Fotografado nos temas claro, escuro, colorido, Rio Grande do Sul e Verde: nos dois últimos o fundo da tela já é verde-claro e o feito quase sumia, e ali ele leva verde mais cheio e borda inteira. No protótipo, a linha do Dia não acompanhava a dose dada nem a chamada confirmada, e passou a acompanhar. A `operacao` cobra que o `feito` e o estado concordam em toda linha, e reprova sem o conserto. Sobre o protótipo novo, o de acessibilidade (1155 telas, sete temas, nenhuma violação), o `ensaio:uso` (822 cobranças, sem reprovação) e o do celular (sem achado). |
| 274 | **A foto grande, e a foto do familiar** (pedido de 05/11: *"quando clicar em cima a foto 3x4 abrir, com a opção do X ali para a gente fechar"*, *"ninguém tem que baixar"*, *"as únicas pessoas que podem alterar as fotos, botar e apagar, têm que ser a própria equipe técnica e coordenação"* e *"no familiar não vi a opção de botar foto ou editar"*). Tocar no rosto abre a foto do tamanho da tela (`FotoAmpliada` e `AvatarQueAbre`, em `avatar.tsx`), com o X, o Esc e o toque fora para fechar, e sem baixar: no alto do perfil, nos cartões dos familiares, na lista da Geral, em quem visitou e na Portaria, que trocou a folha dela pelo mesmo visor. **Pôr, trocar e tirar a foto é da equipe técnica e da coordenação** (`QUEM_POE_FOTO`, em `people/foto.regra.ts`, lido pelo servidor, pela tela e pelo protótipo): o Gestor Geral, que punha a foto da criança, passa a só ver, e a Portaria pergunta a mesma lista. O familiar ganha Pôr foto, Trocar foto e Tirar foto no próprio cartão (até aqui a foto só entrava pela folha da portaria, e só de quem podia visitar), e a foto já no Acrescentar contato. **Nada se apaga** (`photo_change`, people/1669): trocar guarda a foto de antes, com quem a tinha posto e quando, e quem trocou; até aqui o arquivo ficava no disco e o banco esquecia qual era. Tirar (`POST /people/:id/photo/retirar` e `/people/contacts/:id/photo/retirar`) pede o motivo, guarda a de antes com ele e deixa o arquivo onde estava; a política confere o cargo e o autor de novo. A `a-foto-que-nao-se-apaga` cobra os dois lados, a criança e o familiar, e a sonda no protótipo a 390 e a 1366 px abre, fecha, põe, troca e tira, e confere que o educador e o gestor veem e não mexem. **Pedido de 05/11, no mesmo dia:** o cartão do familiar diz o que faz, *Editar* no lugar de *Corrigir* (a folha de sempre, da 215, com o motivo e o antes guardado) e *Retirar este familiar* no lugar de *Este contato não vale mais*; o roteiro da Casa 03 acompanhou, com o Word regerado. |
| 275 | **O perfil em ordem, com a data e a hora** (pedido de 05/11: *"no perfil eu queria uma ordem cronológica da vivência do jovem como um todo, os mais antigos vão ficando pro final e a cada lançamento vai ficando mais acima [...] em todos os submenus do perfil, mantendo no geral os familiares, documentação, dados [...] cada anotação em atendimento deve constar a data e a hora, assim como na busca dos atendimentos"*). **Medido antes:** a sonda que abre cada aba do perfil e lê as datas de cada lista, como técnica e como coordenação, achou a convivência familiar e os relatos dela fora de ordem, os atendimentos só com o dia, e a aba Saúde sem histórico nenhum (o histórico de consultas e registros só existia atrás de um botão na tela da Saúde). **Agora** toda lista com data do perfil passa pelo `maisNovoEmCima` (`rotulos.ts`), que não confia na ordem que o servidor ou o protótipo devolveram: as visitas e as correções delas, a convivência e os relatos, as saídas pelo portão, a presença e as correções, as internações, as comunicações, as evoluções e os conceitos da escola, as fotos, as memórias, as conquistas, as correções do cadastro e do familiar, o dossiê e os anexos da saúde, a auditoria e o Dia a dia; e onde há instante, a data vem com a hora (`diaEHora`). A Saúde do perfil ganha o **histórico de saúde** (`HistoricoDeSaude`, pela mesma `GET /nursing/history/:id`), consultas e registros de quem acompanhou numa linha só, o mais recente em cima; as doses ficam no Dia e na Saúde. **O atendimento da equipe técnica ganha a hora** em que aconteceu (`technical_session.happened_time`, people/1670; obrigatória no registro, a folha já vem com a hora de agora, recusada a hora que ainda não chegou; os antigos ficam sem hora, sem inventar), ordenado por dia e hora, com *Registrado em* embaixo; e a aba Atendimentos ganha **a busca**, por palavra (o que foi trabalhado, a área, quem atendeu, o arquivo, sem acento) e por período, na tela, sobre os atendimentos da criança. A Geral continua com familiares, documentos e dados, e os próximos compromissos seguem do mais perto ao mais longe, porque são o que vem. A `o-atendimento-da-equipe-tecnica` cobra a hora, a recusa sem ela e a ordem no mesmo dia, e o `ensaio:uso` ganhou o bloco *O perfil em ordem*. **E da primeira avaliação humana de 05/11** (`docs/historico/primeira-avaliacao-humana-05-11.md`), o defeito que travava: **o cadastro do acolhido não avançava**, com o CPF digitado (a identificação só aparecia depois de tocar em *Conferir*) e sem CPF (o motivo de dez letras não era dito); agora o CPF se confere ao completar os onze números, sem CPF a identificação aparece na hora, e o que falta fica escrito dentro da barra dos botões, com espaço para o botão da Acolhe+AI, que cobria o Continuar. |
| 276 | **O funcionamento** (primeira avaliação humana de 05/11, a prioridade escolhida). **A chamada diz quem confirmou e a que horas**: a lista da casa (`GET /checks`) traz quem abriu e quem confirmou, pelo `app_user_display_name` e nunca por JOIN em `app_user`, e o cartão confirmado diz *Aberta por X às 07:25 · Confirmada por Y às 08:05* sem precisar abrir; ao confirmar, a tela volta à lista com o recado do que foi feito e sobe ao topo (lido pela coordenação, que não confirmou, no `operacao`). **A data e a hora no alto de toda tela** (`RelogioDoTopo`, no relógio de Porto Alegre, com o rótulo por extenso para o leitor de tela). **As saídas de hoje com a data e quem decidiu**: o aviso *Saídas de hoje* diz o dia da semana e o dia, e cada linha diz desde quando vale, quem decidiu e para onde (`app_saidas_a_observar`, people/1671, com o nome por função; o `sair-sozinho` cobra). **Os botões que parecem botão e não fazem nada**, medidos com uma sonda que toca cada botão de cada tela de cada cargo no protótipo e anota o que não mudou nada (nem tela, nem rolagem, nem folha): no educador, só o *Próximos 30 dias* da escala, que já era o recorte aberto; hoje o recorte escolhido fica marcado (`aria-pressed`), como as opções escolhidas das outras telas. Na Enfermagem e no Gestor Geral, cinco: o filtro *Em andamento* da internação (marcado), o *Aberta* do mês no Painel das unidades (hoje *Fechar o mês*), e o *Ver este período* e o *Ler de novo*, que releem o mesmo dado (hoje dizem a hora em que leram). A sonda é lenta (mais de uma hora por cargo): a técnica, o Líder Diurno, a coordenação e o Líder Noturno foram medidos só em parte, sem achado. |
| 277 | **As decisões de 05/11** (`docs/historico/primeira-avaliacao-humana-05-11.md`, PARA-A-REUNIAO §4.41). **O documento inteiro do visitante, ao tocar**: a lista do portão chega com o CPF e o RG escondidos para todos os cargos (até aqui a técnica e a coordenação recebiam os dois inteiros na lista), e a portaria, a equipe técnica e a coordenação tocam em *Ver o documento* (`POST /people/portaria/visitante/:id/cpf`, `app_cpf_do_visitante`, people/1672, a regra em `people/cpf-na-portaria.regra.ts`, lida pelo servidor e pelo protótipo); cada abertura vai à auditoria da casa como `visitante.cpf_visto`, com quem pediu e sem o número; o número fica só na memória da tela. **A folha impressa para a guarita continua com o documento inteiro** (decidido em 05/11, depois de a pergunta ser feita: a guarita sem sistema confere pelo papel). A suíte `o-documento-inteiro-na-portaria` cobra a lista escondida, os três cargos, a recusa ao educador e ao Gestor Geral, a outra casa sem achar e a auditoria sem o número. **Os nomes novos, sem tirar nada**: *O Dia da Casa* (a aba do Dia e o título dela), *Vivências* (aba nova do perfil, com a vida na casa, as fotos em que a criança aparece, as conquistas e as memórias, que saem do fim da Geral; a Acolhe+AI leva a ela quando o assunto é conquista, foto ou memória), *Registro Educacional* (no lugar de *Registrar o apoio educacional*) e *Atas do Mês* (no lugar da aba *Arquivo* da ATA). **A demonstração com quinze**: no protótipo, a Casa 03 tem quinze acolhidos, e o Caio, o Davi, o Miguel, o Rafa e a Yasmin estão no acervo de quem saiu, com a ficha inteira (as outras casas continuam com o sorteio delas); e a palavra *fictício* sai dos nomes, das instituições e dos lugares do dado do protótipo (`mock-casa.ts`, `casas-ficticias.ts`), e com ela das telas e dos Words; a faixa do alto continua dizendo que é demonstração. Tirar a marca só na saída foi tentado e desfeito: a tela devolvia o nome sem a marca e o protótipo, que compara pelo nome, deixava de achar o remédio do armário (o `ensaio:uso` viu). O `servidor-de-mentira.spec` reconhecia a pessoa pela marca e passa a reconhecê-la pelo nome com as palavras em maiúscula, provado reprovando um autor de fora. |
| 278 | **O Dia da Casa organizado** (primeira avaliação humana de 05/11, módulo 11: *"abrir por padrão com atividades pendentes; oferecer Toda a rotina [...] filtrando por manhã, tarde e noite"*). O Dia abre em **Pendentes**, que mostra só o que ainda espera alguém: o feito sai da lista ativa e continua no registro. **Toda a rotina** traz o dia inteiro, com o feito em verde (fase 273), ou só a manhã (5h ao meio-dia), a tarde (até as 18h) ou a noite, no relógio de Porto Alegre. **Minhas** e **Por criança** continuam. Cada linha diz **Você** quando o responsável é quem está usando, e **Coletivo** quando é de quem estiver no plantão. **Ver detalhes** abre o resumo (quando, situação, com quem, responsável, anotação) e o botão que leva à tela de origem (`ORIGEM` no `Dia.tsx`: a Saúde, a Chamada, a Agenda, as Ocorrências, a Passagem, a rotina da casa ou os Acolhidos), mostrado só a quem alcança a tela; nada é copiado para o Dia, e a edição continua só na origem. Sem rota nova: o filtro e as partes do dia são da tela, sobre a mesma linha do servidor. O `ensaio:uso` ganhou o bloco do Dia da Casa. **Ficam para as próximas fases:** a escala em calendário, a agenda com o local e o responsável, e quem fecha a ATA de outro turno; juntar o Painel do plantão ao Dia da Casa vai para a pauta (PARA-A-REUNIAO §4.41). |
| 279 | **A escala em calendário** (primeira avaliação humana de 05/11, módulo 12: *"apresentar dias em grade; ao selecionar uma data, mostrar profissionais e horários diurnos e noturnos [...] e o educador líder de referência; evitar listas longas"*). A escala deixa de ser uma lista de trinta cartões: o período vem em grade (`GradeDaEscala`), e cada dia diz quantas pessoas estão de dia e de noite, com *falta* escrito no turno sem ninguém (a cor de atenção nunca sozinha). Tocar num dia abre só aquele dia embaixo, com quem está, o cargo, os horários, quem entrou no lugar de quem, os retirados e, novo, **o líder do turno**. A grade conta gente por turno, nunca por pessoa (§3.3). As datas ficam em dois botões, *Próximos 30 dias* e *Mês passado*, e *Outras datas* abre os campos; o horário dos turnos e montar um mês descem para depois do dia aberto. Sem rota nova: a grade lê a mesma resposta de `/escala`. O `ensaio:uso` passou a contar a escala pela grade e ganhou a cobrança do toque no dia. |
| 280 | **A agenda com o compromisso inteiro** (primeira avaliação humana de 05/11, módulo 12: *"dar a cada compromisso detalhes completos: acolhido ou grupo, tipo, data, início e fim, duração, local, endereço, responsável e situação [...] visualização mensal e acesso a datas futuras"*). O compromisso já guardava quase tudo, e a lista mostrava só o nome, o local e os minutos. Agora cada data, em *Próximos dias*, mostra em linhas com rótulo com quem, o tipo, o horário de início e de fim com a duração por extenso, a hora de sair da casa, o local, o endereço, **quem responde** e se está marcado ou desmarcado. O responsável passou a chegar a cada data da agenda (`GET /activities/agenda`, com o nome pelo `app_user_display_name`, lido no teste por outro cargo); sem nome, a tela diz *quem estiver no plantão do horário*. Em cima, o período em grade (`GradeDaAgenda`), com quantos compromissos marcados tem cada dia, e o toque leva ao dia na lista; *Ver mais 30 dias* vai até um ano. O roteiro da Casa 03 acompanhou (tarefa 1.10, Word regerado). |
| 281 | **Quem escreve na ATA de outro turno** (primeira avaliação humana de 05/11, módulo 10: *"um funcionário escalado no diurno não deve poder assumir ou fechar indevidamente a ata do noturno; acesso para atuação fora do plantão deve depender de solicitação e autorização do líder ou coordenação, com registro de ambas"*; decidido pela pessoa da Fundação em 06/11, pedido e autorização). Fechar a ATA já era do líder do turno, da técnica e da coordenação (`app_close_ata`); o que faltava era a linha, que qualquer educador da casa escrevia em qualquer turno. Agora escreve na ATA de um turno quem está na escala dele, e também a equipe técnica, a coordenação, a Enfermagem e o líder daquele turno; **sem escala lançada no turno, ninguém é travado** (a escala não se deduz). Quem não está pede, com o motivo (`ata_write_request`, shifts/1673), o aviso vai ao líder do turno e à técnica e coordenação, e **o líder do turno ou a coordenação autoriza ou recusa** na própria ATA, uma vez, com o nome e a hora; o pedido, a decisão e a auditoria ficam (`ata.escrita.pedida`, `autorizada`, `recusada`). A regra mora numa função (`app_pode_escrever_na_ata`) que o gatilho da `ata_note` usa para recusar a linha de quem não pode, com a frase em português no servidor, e o protótipo repete a regra pela escala dele. Ler continua como era. Rotas novas: `GET /shifts/ata/:ataId/write-requests`, `POST /shifts/ata/:ataId/write-request` e `POST /shifts/ata-write-requests/:id/decide`, as duas de escrita com `@OGestorSoLe()`. A `quem-escreve-na-ata-de-outro-turno` cobra a recusa, o pedido, o pedido repetido, quem não decide, a autorização pelo Líder Diurno, a técnica e o turno sem escala, e a auditoria. |
| 282 | **Os vínculos educacionais** (primeira avaliação humana de 05/11, módulo 07; decidido pela pessoa da Fundação em 06/11: *"os vínculos ficam na aba Educação em ordem linear, parecido com um contrato, educação infantil de tal época a tal época [...] SCFV, educação integral, aprendizagem, estágio, ensino médio, ensino fundamental e superior [...] podendo colocar o jovem em mais de uma coisa ao mesmo tempo [...] sendo possível até colocar as notas"*; o aviso do fim à técnica, à coordenação e ao Líder Diurno, a 30 e a 7 dias, fixos). Até aqui a escola era um campo só do perfil, sem começo nem fim. Agora cada vínculo tem tipo, instituição, curso, série, turma, turno, dias, unidade, empresa, endereço, começo, previsão de término e encerramento com motivo (`education_link`, nursing/1674); vários vigentes ao mesmo tempo; **corrigir guarda o que constava antes** com o motivo, o nome e a hora (`education_link_change`); a **nota da escola** por período e disciplina, como a escola deu, e corrigir é outra linha que aponta para a anterior (`education_grade`); o relógio do dia avisa o fim previsto uma vez a 30 e outra a 7 dias (`app_vinculos_terminando`, `education_link_notice`, a décima rotina). Na aba Educação, o *Agora* com o que vale em cada turno e a linha do mais novo ao mais antigo, cada vínculo com o triângulo que abre o resto, as notas e o histórico. Escreve a equipe do Registro Educacional; a cozinha e a portaria leem e não escrevem. Rotas novas: `POST /nursing/education/:personId/links`, `POST /nursing/education-links/:id/correct`, `/end` e `/grades`; os vínculos chegam no `GET /nursing/education/:personId`. A `os-vinculos-educacionais` cobra os dois vigentes, a correção lida por outro cargo, o encerramento, a nota corrigida, a recusa à cozinha, o aviso uma vez só e a auditoria. **A frequência (pedida no mesmo módulo) é a 283.** |
| 283 | **A frequência escolar** (primeira avaliação humana de 05/11, módulo 07: *"não presumir automaticamente falta injustificada: diferenciar ausência informada, presença confirmada e ausência ainda não verificada"*; decidido pela pessoa da Fundação em 06/11: o educador marca no Dia da Casa, e a técnica e a coordenação corrigem com o motivo e o comprovante). No Dia da Casa, o cartão **Foi à aula hoje?** com os vínculos que têm aula no dia (pelos dias da semana do vínculo), e três respostas: *Foi*, *Não foi* com o motivo informado e *Não teve aula* (feriado, recesso, suspensão) com o motivo, e o comprovante se houver. **Sem marca é ainda não verificado, e nunca falta.** O plantão (educador e líderes) marca hoje e ontem, uma vez; a técnica e a coordenação marcam qualquer dia do vínculo e corrigem com o motivo, e a marca anterior continua legível (`education_attendance`, nursing/1675, `app_marcar_frequencia`). No perfil, cada vínculo mostra os dias de aula dos últimos 30 dias com a contagem de cada situação, quem marcou, a correção e o comprovante (aberto com auditoria). Rotas novas: `GET /nursing/education-attendance?houseId=`, `POST /nursing/education-links/:id/attendance` e `POST /nursing/education-attendance/:id/proof`. A `a-frequencia-escolar` cobra o não verificado, a marca única do plantão, o dia antigo, o motivo, o dia sem aula do vínculo, a correção com comprovante, a contagem do perfil, a recusa à cozinha e a auditoria. |
| 284 | **Os atendimentos da equipe técnica completos** (primeira avaliação humana de 05/11, módulo 08): a área *serviço social* passa a se chamar **Assistência Social** (na regra, em `app_rotulo_da_area_do_atendimento` e no protótipo); cada atendimento diz **se foi interno, na casa, ou externo, fora dela**, o **local** e **quem atendeu**, quando não é quem registrou (`technical_session.setting`, `place`, `professional`, people/1676; opcionais no servidor, para os de antes, e pedidos pela tela); **os arquivos à vista no cartão** (*Ver os arquivos*) e **juntar arquivo depois**, só por quem registrou e até o máximo do atendimento (`POST /people/technical-sessions/:id/attachments`, auditoria `atendimento_tecnico.anexo.juntado`); e **os atendimentos de um período em Word** para a técnica e a coordenação (`QUEM_BAIXA_ATENDIMENTOS`), com este mês, o mês passado, todo o acolhimento ou datas escolhidas, e a finalidade na auditoria (`POST /people/:id/technical-sessions/export`, no `o-que-entra-volta-inteiro`). A rota nova separou o `@RegistroDaRota` da leitura da lista e a Casa 04 passou a receber 200; a guarda voltou ao lugar e a exportação ganhou a sua. Três testes novos na `o-atendimento-da-equipe-tecnica` (10 de 10) |
| 285 | **O Judiciário em blocos que se abrem** (primeira avaliação humana de 05/11, módulo 09): a aba Judiciário do perfil passa a ter cada parte num bloco com o triângulo dos vínculos educacionais (282) e uma linha do que tem dentro (`BlocoQueAbre` no `Acolhidos.tsx`): *Como ela chegou* (a entrada, quem trouxe e o município), *Episódios de acolhimento* (quantas passagens e se a atual está em curso) e *Comunicações a órgãos externos* (quantos ofícios, o último e os ainda não entregues), fechados; dentro da área restrita, *Situação e motivo* aberto e *Medida e processo* fechado, com a medida e a vara na linha. O aviso da reavaliação e os documentos da área restrita continuam à vista. Sem rota nova. Os ensaios que leem o perfil abrem os blocos como a pessoa abriria (`abrirBlocos` no `ensaio:uso`) |
| 286 | **A Cozinha em resumo por refeição** (primeira avaliação humana de 05/11, módulo 13; decidido em 07/11: os dois). **O plano de hoje** no alto da Cozinha: as refeições da casa com a hora (as chamadas de alimentação da 211), quantas crianças estão em casa e quantas não comem aqui (internadas ou com a família, pela regra única do `app_ausente_da_casa`), o que não servir a quem está em casa, com a substituição e sem o motivo clínico, os lanches e cestas pedidos para hoje e, quando a chamada da refeição já foi feita, como foi (`app_plano_da_cozinha`, reports/1677, em `reports` porque lê as chamadas e as pessoas, como o `app_refeicoes_da_casa`; `GET /reports/period/kitchen-plan`). Na aba Refeições, **os números do período num cartão por refeição**, com os números grandes no lugar da linha com pontos. Nada por criança além do nome na restrição, como a folha que a cozinha já recebe. Quatro testes na `o-plano-do-dia-da-cozinha` |
| 287 | **O sigilo por registro de saúde** (primeira avaliação humana de 05/11, o último módulo; decidido em 07/11). A consulta (`health_encounter.confidential`) e o atendimento escrito por quem levou (`health_evolution.confidential`), que nascem juntos, se marcam juntos como **sigilosos**: o conteúdo fica para a **Enfermagem, a equipe técnica e a coordenação** (`app_le_sigilo_de_saude`, `LEEM_O_SIGILO` em `nursing/sigilo-de-saude.regra.ts`, lida pelo servidor, pela tela e pelo protótipo), e os outros, o Gestor Geral incluído, veem no histórico de saúde do perfil *Registro de saúde sigiloso*, o dia e quem registrou. **Marca** quem registrou (a caixa *Registro sigiloso* na folha da consulta), a Enfermagem, a técnica e a coordenação; **tira** só a técnica e a coordenação, com o motivo (`app_marcar_sigilo_de_saude`, `POST /nursing/health-records/:id/confidential`, com consulta ou atendimento no corpo); quem marcou e quem tirou fica em `health_confidential_change` (nursing/1678), lido no histórico do registro por quem lê o sigilo. O conteúdo sai escondido também do resumo de saúde, dos relatórios do período, das fontes do acompanhamento, da fila de triagem e do rótulo do retorno marcado. Seis testes na `o-sigilo-por-registro-de-saude` |
| 288 | **A conta não muda o próprio cargo** (achado A2 da análise geral de 08/11, `docs/historico/analise-geral-08-11.md`; primeiro dos consertos antes do primeiro dado real). A política `user_update_self` deixa cada um escrever na própria linha de `app_user`, e a 0010 tinha dado ao papel da aplicação UPDATE em todas as colunas: **uma sessão de educador, pelo `rede_app`, mudava o próprio `role` para coordenador e ligava o `todas_as_casas`**, e virava Coordenação Geral das oito casas no banco (provado em 08/11). O único UPDATE da aplicação em `app_user` é a troca da própria senha (`auth.service.ts`); criar conta, mudar cargo, casas, conta ativa e e-mail já eram funções `SECURITY DEFINER`. A identity/1679 tira do `rede_app` o INSERT e o UPDATE na tabela e devolve só o UPDATE de `password_hash`, `must_change_password` e `updated_at`. **A revisão do banco achou o mesmo defeito ao lado:** a política `uha_insert` deixava a coordenação inserir em `user_house_assignment` o vínculo de QUALQUER conta com a casa dela (provado: a educadora da Casa 04 passava a alcançar as crianças da Casa 03, sem auditoria e com a autoria escrita à mão); a identity/1680 tira da aplicação a escrita no vínculo e em `house` e apaga a política, e o vínculo segue só pelas funções da Equipe. **E o auditor de segurança achou o mesmo pelas funções da Equipe** (provado em BEGIN e ROLLBACK): `app_update_staff` não recusava a própria conta, e a técnica virava Enfermagem pedindo a mudança na conta dela (de uma casa para as oito); e a conferência da casa da conta (1570) não olhava nada quando a conta nunca teve casa, e a coordenação de QUALQUER casa redefinia a senha da Enfermagem e recebia a senha nova. A identity/1681 põe a regra num gatilho de `app_user` (`app_quem_administra_a_conta`), que vale para as funções de hoje e as que vierem: ninguém muda o próprio cargo, casas, conta ativa, instituição ou e-mail, e a conta de quem alcança todas as casas (Gestor Geral, Enfermagem, Líder Noturno Geral, Coordenação Geral) só é alterada por quem também alcança todas. A revisão do banco sobre a 1681 achou o que o gatilho não via: a coordenação da Casa 04 vinculava a Enfermagem à casa dela e trocava o nome dela (o vínculo mora em `user_house_assignment`), e a lista da Equipe oferecia à coordenação de uma casa os botões que o servidor passou a recusar; a identity/1682 dá o mesmo gatilho ao vínculo (`app_quem_muda_o_vinculo`), põe o nome na metade que protege quem atende todas as casas e faz o `editavel` da `app_staff_list` (e do protótipo) fazer a mesma pergunta. Criar conta de Enfermagem, ou passar alguém da casa para Enfermagem, pela coordenação ou pela técnica de uma casa continua como estava e foi para a pauta (PARA-A-REUNIAO §0): a revisão provou que com isso a técnica ainda chega às oito casas numa conta que ela cria. A suíte `a-conta-nao-muda-o-proprio-cargo` pergunta ao catálogo pelo que vale de fato (`has_column_privilege`, que soma o que veio a PUBLIC), nega por padrão (coluna nova que a aplicação puder escrever reprova até entrar na lista com o motivo) e prova as duas recusas como a educadora e como a coordenação; sem a 1679, cinco dos seis testes de `app_user` reprovam, sem a 1680, os dois do vínculo, sem a 1681, os dois pela Equipe (200 e 201), e sem a 1682, os dois do vínculo e da lista. Fica para o A4: a aplicação ainda lê o `password_hash` e a pessoa ainda pode apagar o próprio pedido de trocar a senha. Nenhuma tela mudou |
| 289 | **Só quem alcança todas as casas cria conta que alcança todas** (decisão do dono do projeto em 08/11, a pergunta que a 288 deixou na pauta). Até aqui, a coordenação e a técnica de uma casa cadastravam uma conta de Enfermagem com o e-mail e a senha que escolhiam, ou passavam um educador da casa para Enfermagem, e essa conta alcançava as oito casas; a revisão do banco da 288 provou que era por ali que a técnica ainda chegava às oito. A identity/1683 põe a regra no mesmo gatilho de `app_user` da 1681, que agora olha também o INSERT: criar conta de cargo que atende todas as casas (Gestor Geral, Enfermagem, Líder Noturno Geral, Coordenação Geral), ou mudar o cargo ou as casas de alguém para um deles, é só de quem alcança todas as casas da instituição (o Gestor Geral e a Coordenação Geral). A pergunta *a conta é de toda a instituição* mora numa função só (`app_cargo_de_toda_a_instituicao`), lida pelo gatilho da conta, pelo do vínculo e pela lista da Equipe. A lista de cargos da tela (`/staff/sectors`) deixa de oferecer a Enfermagem a quem não alcança todas as casas (`app_eu_alcanco_toda_a_instituicao`), e o protótipo faz a mesma pergunta. Na suíte `a-conta-nao-muda-o-proprio-cargo`, a técnica não cadastra Enfermagem nem passa o educador para Enfermagem (403, nenhuma linha escrita, sem senha na resposta), a lista de cargos da técnica não tem a Enfermagem e a do gestor tem, e a Coordenação Geral cria; na `equipe`, quem cria a Enfermagem passa a ser o gestor, e a coordenação da casa recebe 403. Sem a 1683, os testes novos reprovam. Como a lista de cargos do gatilho e a do alcance (`app_house_in_scope`, escrita por extenso) não podem divergir, um teste confere, cargo por cargo, que as duas dão a mesma resposta, e reprova tirando um cargo de uma delas. **A revisão do banco achou mais dois:** *alcança todas* era perguntado pelo alcance, e respondia sim à Enfermagem, ao Líder Noturno Geral, a quem não tem identidade e à instituição nula; hoje é pela própria conta (Gestor Geral ou Coordenação Geral, ativa, da instituição). E a promoção não trocava a senha: a técnica emitia convite para uma educadora, o Gestor Geral a passava para Enfermagem, e o convite da técnica ainda entrava. **E a revisão de segurança achou o mesmo pela coordenação:** a técnica sabia a senha de uma educadora, o Gestor Geral a passava para coordenação e a marcava como Coordenação Geral, e a senha da técnica administrava as oito casas. Quando a mudança tira a conta do alcance de algum cargo que a administrava (`app_estreita_quem_administra`: da casa para todas as casas, inclusive pela marca da Coordenação Geral, ou de um cargo da casa para coordenação, que só o Gestor Geral cadastra), o gatilho encerra a senha de antes, as sessões abertas e os convites pendentes, e o servidor redefine a senha na mesma transação e a entrega só a quem fez a mudança; entre cargos que a casa também administra, a senha continua. E quem passa a atender todas as casas deixa o vínculo da casa, como quem é cadastrado assim. O protótipo faz as mesmas perguntas em criar, editar, desativar, reativar, redefinir a senha e marcar a Coordenação Geral, e mostra a senha nova. Ficam para o A4: o e-mail que a casa digitou continua o da conta promovida, e o esqueci minha senha vai a ele; e a conta que muda de casa leva a senha que a casa de antes sabia. Na tela da Equipe, mudaram a lista de cargos para cadastrar e o aviso com a senha nova |
| 290 | **O backup volta com as permissões** (achado A3 da análise geral de 08/11). O `backup.sh` fazia o dump com `--no-privileges` e o `restaurar.sh` restaurava assim nos dois modos: **o banco restaurado não dava ao papel da aplicação nem a leitura das casas** (provado em 08/11: *permission denied for table house*), ou seja, o sistema não abriria no dia em que a cópia fosse necessária, e voltaria sem as travas das fases 288 e 289, que moram nas permissões (o GRANT por coluna da 1679, o que a 1680 tirou). **E o ensaio passava**, porque contava as linhas como dono, e o dono enxerga tudo. Agora o dump e as duas restaurações levam as permissões (o `--no-owner` continua: os objetos ficam com o dono do destino), e o que protege o banco virou uma lista (`scripts/o-que-protege-o-banco.sql`: as permissões do `rede_app` e de PUBLIC em tabelas, colunas, funções pela permissão de fábrica, sequências e o esquema, mais o RLS ligado, as políticas pelo conteúdo, os gatilhos ligados e o dono de cada função `SECURITY DEFINER`). **O backup grava essa lista ao lado do dump** (`PERMISSOES.txt`), e **as duas restaurações comparam o destino com ela**: o ensaio, com a origem, e a de verdade, com a lista do backup. O ensaio também lê as casas como a aplicação lê (pela `DATABASE_APP_URL`, com a identidade de um Gestor Geral). A restauração de verdade confere antes que o destino tem o papel `rede_app`; as duas conferem que ele não é superusuário, não passa por cima do RLS e não é dono de tabela (o papel é do servidor e não vem no dump); a de verdade para no erro do `pg_restore` com uma frase em vez de seguir pela metade, e recusa backup de antes desta fase. E a senha do banco deixou de aparecer na tela e no log do script (a URL sai com `***`), o que a revisão de segurança achou de antes. **Reaplicar as permissões à mão depois de restaurar (GRANT em todas as tabelas) desfaria as travas sem aviso**, e por isso o caminho foi o dump. Provado nos dois sentidos: com o backup antigo o ensaio reprova e mostra as colunas da 1679 que se perdem, e a restauração de verdade recusa; com o novo, os 1475 itens iguais, as 8 casas lidas pela aplicação, e a restauração de verdade num banco à parte passa, e reprova quando o destino tinha um privilégio padrão que daria ao `rede_app` tudo de volta (o caso que o `banco-de-dados` provou desfazer a 1679). A suíte `o-servidor-do-pao` guarda contra a opção voltar e cobra a lista no backup e a comparação na restauração. Revisada pelo `banco-de-dados` e pelo `auditor-seguranca-lgpd`. Fica para a instalação (A4 e M3): a migração 0010 cria o `rede_app` com a senha de desenvolvimento quando o papel não existe, e o instalador não confere a senha dele. Não há ainda backup com dado real. Nenhuma tela mudou |
| 291 | **A senha e a entrada** (achado A4 da análise geral de 08/11, com as decisões do dono do projeto em 08/11). O que estava aberto: a senha inicial saía do `Math.random`, em 63 mil combinações; a senha podia ter 6 caracteres quaisquer; a troca da senha inicial era só sugerida pela tela, e quem cadastrou a conta entrava no lugar da pessoa pelo tempo que quisesse; a entrada travava só pelo e-mail, e uma senha comum tentada em muitas contas nunca chegava a cinco erros em nenhuma; a senha atual da troca e da reautenticação se tentava sem limite; a conta passada para a Enfermagem ganhava de volta o vínculo com a casa que a tela mandava (a 1683 o encerrava e a função abria outro logo depois); e o instalador não conferia a senha do `rede_app`. (1) **A regra da senha** mora em `backend/src/kernel/common/senha.regra.ts`, lida pelo servidor, pela tela e pelo protótipo: **pelo menos 8 caracteres, com uma letra maiúscula e um símbolo que se vê** (o espaço, o caractere invisível e o acento solto não contam); vale no cadastro, na redefinição, na troca e no convite, e a tela diz o que falta enquanto a pessoa escreve. (2) **A senha inicial** é sorteada no mesmo arquivo (`senhaInicialSorteada`), duas palavras de 64 e quatro algarismos (*Farol-pipa-0427*, uns 41 milhões), pelo `randomInt` do `node:crypto` no servidor e pelo `crypto.getRandomValues` no protótipo. (3) **A troca obrigatória** (decisão de 08/11, que troca a de antes, *sugere, não obriga*): o `SessionGuard` responde 403 a toda rota enquanto a conta tem `must_change_password`, menos as três marcadas `@PodeAntesDeTrocarASenha()` (quem sou eu, a troca e o sair), e um teste lê os controladores e cobra que sejam só essas; a tela mostra só a folha *Crie a sua senha para começar*, com Sair ao lado, e carrega as casas, a fila e os avisos só depois da troca (`depoisDaTroca` no `App.tsx`). A semente de desenvolvimento entra sem a troca; a simulação a faz na primeira entrada; e as suítes que cadastram uma conta e trabalham com ela fazem a troca pelo `test/setup/a-senha-dela.ts`, como a pessoa (a da cozinha passava com o 403 da troca no lugar da recusa de autoria que ela queria provar). (4) **A trava pelo endereço** (identity/1684, `auth_tentativas_do_endereco`): quando `LOGIN_MAX_POR_ENDERECO` contas diferentes (padrão 20) erram a partir do mesmo endereço em quinze minutos, a entrada daquele endereço espera; conta as contas e não os erros, e no IPv6 o bloco /64 vale por um endereço; o próprio servidor não trava; a auditoria leva *Entrada recusada por tentativas seguidas do mesmo endereço*, sem o endereço nem o e-mail. **A senha atual da troca e da reautenticação** passa pela trava da conta. **O servidor escuta só em `127.0.0.1`** (`HOST`), e o instalador cobra `TRUST_PROXY` e os três números da trava (só inteiro maior que zero vale; vazio virava zero e travava todo mundo). (5) **Quem passa a atender todas as casas** fica sem casa de trabalho também pela edição (1684): o `app_update_staff` não abre o vínculo, o gatilho do vínculo recusa vínculo aberto para essa conta, a migração encerra os que ficaram abertos de antes, e a auditoria diz *saiu da casa* em vez de *mudou de casa*. (6) **O instalador** recusa a `DATABASE_APP_URL` com a senha do exemplo, tenta entrar como `rede_app` com ela e avisa quando o banco tem as contas fictícias da semente. Suíte `a-senha-e-a-entrada` (a regra, o sorteio, a recusa nos quatro caminhos, a troca obrigatória e o que abre antes dela, a trava da senha atual, a trava pelo endereço com o IPv6, o vínculo e a auditoria da promoção, o instalador); sem a contagem por conta, a da trava reprova. Revisada pelo `banco-de-dados`, pelo `auditor-seguranca-lgpd` e pelo `guardiao-das-regras`. **Medido:** a suíte inteira nas duas condições de relógio (1515 de 1515 às 22h30 de Porto Alegre; no relógio real, as únicas reprovações eram os números destes documentos e a linha das Novidades, atualizados e conferidos), a sonda no navegador contra o servidor de verdade a 390 e a 1366 px (só a folha da senha antes da troca, nenhum pedido além da entrada e do quem sou eu, o sistema abrindo depois, nenhum erro) e o `ensaio:uso` sobre o protótipo (854 cobranças, sem reprovação, com a senha nova pelo link do esqueci na regra nova). **Fica para a 292:** a senha nova na troca de casa e o e-mail confirmado na promoção. **Para a 293:** a senha conferida dentro do banco, e com ela a conta e o registro da tentativa numa só função (hoje uma rajada em paralelo passa do limite antes de a primeira falha ser anotada) e o tempo igual para e-mail com e sem conta. **Para a pauta:** o número da trava pelo endereço (PARA-A-REUNIAO §0, A11). |
| 292 | **A conta que muda de casa, e o e-mail da promoção** (o resto do A4 da análise geral de 08/11; a segunda parte decidida pelo dono do projeto em 09/11). O que estava aberto: **a conta que mudava de casa pela Equipe levava a senha que a casa de antes sabia** (quem cadastra ou redefine a senha de uma educadora é a coordenação ou a técnica da casa dela), e **a conta promovida para atender todas as casas continuava com o e-mail que a casa digitou**, para onde iam o esqueci minha senha e o convite: quem tivesse aquela caixa recebia o acesso às oito casas. Hoje a troca de casa encerra a senha, as sessões e os convites de antes no `app_update_staff` (`app_encerrar_o_acesso_de_antes`, identity/1685), e o servidor redefine a senha na mesma transação e a devolve só a quem mudou (`app_acesso_encerrado`, `depoisDaMudanca` no `staff.service.ts`), como a 289 já fazia na mudança de cargo; a primeira casa de quem nunca teve casa não mexe na senha. E a promoção para todas as casas, pelo cargo ou pela marca da Coordenação Geral, deixa `app_user.email_a_confirmar`: o esqueci minha senha não manda nada para essa conta, com a mesma resposta de sempre (`auth_pedir_nova_senha`, que anota `auth.reset_email_a_confirmar`), um gatilho em `user_invite` recusa o convite, e só o Gestor Geral ou a Coordenação Geral confirmam ou trocam o e-mail, nunca o próprio, pela rota `POST /staff/:id/confirm-email` (`app_confirmar_email`; a auditoria diz se trocou, sem o e-mail); trocar o e-mail revoga os convites que iam para o antigo. Na Equipe, o cartão mostra *e-mail a confirmar* e o botão *Confirmar o e-mail* no lugar do Convidar, e a folha de editar avisa que a troca de casa encerra a senha e as sessões na hora; o protótipo faz as mesmas perguntas. Quem volta a ser de uma casa não tem o que confirmar. **As revisões do banco e de segurança acharam, na primeira versão, que a Coordenação Geral trocava o e-mail do Gestor Geral para uma caixa dela e recebia o link do esqueci** (provado em BEGIN e ROLLBACK): a `app_confirmar_email` perguntava só se quem confirma alcança toda a instituição. A identity/1686 a restringe à conta ativa que está a confirmar, e a quem administra aquele cargo (`staff_role_grant`, a pergunta da redefinição de senha): a Coordenação Geral confirma a Enfermagem, e a Coordenação Geral e o Líder Noturno Geral só o Gestor Geral. A mesma migração marca a confirmar as contas promovidas antes da 1685 (conta de todas as casas que já teve casa), lê a conta travada no esqueci (a promoção que corre junto termina antes), anota o esqueci para e-mail a confirmar uma vez por janela de dois minutos, e não conta como troca a volta para a mesma casa. A suíte `a-conta-que-muda-de-casa-e-o-email`, com seis casos, cobra as duas partes e o caminho da Coordenação Geral. |
| 293 | **A senha conferida dentro do banco** (a última do A4 da análise geral de 08/11). O que estava aberto: o servidor lia o hash da senha e conferia sozinho; a `auth_find_user` devolvia o hash de qualquer e-mail a quem tivesse o papel da aplicação, o `rede_app` lia a coluna `password_hash` da equipe, a `auth_criar_sessao` abria sessão para qualquer usuário, a própria conta apagava o pedido de trocar a senha pelo SQL, e a trava da entrada eram três chamadas soltas: **uma rajada de entradas erradas em paralelo passava do limite**. Hoje o banco entrega só o sal (`auth_sal`; para e-mail sem conta, um sal falso e fixo tirado de um segredo que só o banco conhece, `auth_segredo`), o servidor deriva a chave da senha digitada com o mesmo custo para e-mail com e sem conta (`chaveDaSenha`), e a `auth_entrar` faz numa transação só, com a trava do endereço e do e-mail tomadas, a contagem, a comparação, a anotação e a sessão; a troca da própria senha (`auth_trocar_minha_senha`), a reautenticação (`auth_reautenticar`) e o primeiro acesso pelo convite (`auth_concluir_convite`) também conferem e abrem sessão dentro do banco (identity/1687). O papel da aplicação deixa de ler o hash, de escrever em `app_user` e de chamar as funções de antes. **As revisões do banco e de segurança acharam, na primeira versão, três brechas, provadas como o papel da aplicação:** um espaço no e-mail desligava a trava da conta (a contagem usava o e-mail cru, e a busca o limpo: a senha podia ser tentada sem limite, e a dona da conta ficava travada), o limite da trava vinha de quem chama a função, e o hash guardado era a própria chave (uma cópia do banco valia como senha). A identity/1688 limpa o e-mail uma vez e conta pelo mesmo, segura os números do `.env` num teto (no máximo dez erros por conta, cinquenta contas por endereço, janela de cinco a sessenta minutos, sessão de até vinte e quatro horas), guarda o sha256 da chave (o formato `scrypt2`, com os hashes de antes convertidos no lugar), confere o formato e o custo do hash novo, pergunta pelas travas antes do scrypt (`auth_esta_travado`), volta a anotar o endereço do próprio servidor, e para com uma frase clara se o segredo faltar. E o servidor deixou de esperar o e-mail do esqueci (o tempo contava que a conta existia) e o passo do primeiro acesso, que a tela não usa, passou a responder sempre igual. A suíte `a-senha-conferida-no-banco`, com sete casos, cobra o que a aplicação não alcança, o sal falso, a rajada de doze entradas em paralelo (cinco erros anotados, sete recusas), o e-mail com espaço e em maiúsculas na mesma trava, o teto, o hash que não vale como senha e a entrada, a troca e a reautenticação funcionando. **Ficou do A4, para depois:** o limite de pedidos no Caddy, a senha inicial que vence em 72 horas, o aviso à coordenação quando a trava dispara, o prazo de guarda das tentativas (DPO) e a guarda de cargo nulo da 1634. |
| 294 | **A foto sem o lugar onde foi tirada** (o M2 da análise geral de 08/11). A câmera do celular grava na foto a latitude e a longitude de onde ela foi tirada, que numa casa de acolhimento é o endereço da casa; a foto grande era redesenhada no aparelho e perdia esses dados sem querer, mas **a que já chegava pequena, ou de outro aplicativo, ia como veio**, e saía assim no livro da vida e nos documentos baixados. Hoje, ao guardar qualquer imagem (JPEG, PNG, WebP e HEIC), o servidor zera o bloco do GPS dentro do EXIF e troca o XMP por espaços (`kernel/arquivos/sem-metadados.ts`, no `guardar` do `ArquivosService`, por onde passam todas as portas de anexo), mantendo a orientação e o tamanho do arquivo; no PNG, refaz o código de conferência do bloco. A soma do arquivo repetido passa a ser a do que fica no disco. No JPEG sai também o IPTC (cidade e bairro em texto). **A revisão de segurança provou, na primeira versão, que um JPEG preparado com milhares de entradas de GPS prendia o servidor por 40 segundos, e que o XMP estendido, procurado no arquivo inteiro, apagava os cabeçalhos entre um pedaço e outro**: hoje a limpeza anda bloco a bloco pela estrutura de cada formato, com teto de entradas e nada zerado duas vezes; e a foto mandada à Acolhe+AI, que não passa pelo `guardar`, sai limpa antes de ir ao modelo. A suíte `a-foto-sem-o-lugar`, com seis casos e fotos de verdade desenhadas pela biblioteca de imagem do servidor, confere a latitude zerada, a orientação mantida, a foto que abre, o PNG íntegro, o PDF intocado, o arquivo preparado em menos de um segundo e o XMP estendido sem estragar a foto; sem o conserto, os do JPEG e do PNG reprovam, e o do arquivo preparado leva quase quatro segundos com a versão de antes. **Ficou de fora, anotado:** a foto real de iPhone (HEIC) não foi provada, o HEIC sem o prefixo `Exif` passa como veio, o MakerNote e a Motion Photo não são lidos, o GIF e o PDF com foto dentro passam como vieram, o `ftyp` aceito como HEIC deixa entrar vídeo (anterior à 294), e as fotos guardadas antes da 294 não são reescritas e a soma delas deixa de casar com o repetido (até aqui, só dado fictício; reescrever o acervo é decisão da Fundação). |
| 295 | **Os cabeçalhos de segurança da tela** (o M3 da análise geral de 08/11; o Node só em `127.0.0.1` e o `TRUST_PROXY=loopback` já tinham entrado na 291). A API mandava os dela, mas **a tela, servida pelo Caddy, saía sem CSP, sem HSTS e sem proibir ser posta dentro de outra página**. Hoje o `Caddyfile` tem o bloco `cabecalhos_da_tela`, importado só nos blocos da tela: CSP com script só da própria tela e o wasm da leitura do papel, trabalhador de `blob:`, foto e prévia em `data:` e `blob:`, o PDF num quadro `data:`, `frame-ancestors 'none'`, HSTS, `nosniff`, `Permissions-Policy` com câmera e microfone da tela e localização para ninguém. **O `npm run ensaio:cabecalhos` (o `frontend/ensaio-cabecalhos.mjs`) mede o que vai ao ar**: roda o próprio Caddy com o Caddyfile do repositório, trocando só o endereço e as pastas, e percorre as telas de oito cargos contra o servidor de verdade, abre a câmera, tira a foto, lê o texto de um papel e abre um PDF, anotando toda recusa do navegador; tirando cada fonte da CSP, ele reprova. **A revisão de segurança achou na primeira versão:** a CSP sem `frame-src` impedia abrir **todo PDF** (o ofício, a receita), achado que o ensaio não via porque só anexava foto; o `convite/concluir` rodava o scrypt **antes** de conferir o convite, e uns 45 pedidos por segundo com convite inventado deixavam a entrada em quatro segundos e as fotos sem abrir; e o corpo de 25 MB era lido antes de saber quem pedia. Consertados: `frame-src data:` com o estilo em atributo que o visualizador pede, e o quadro só para PDF (`QuadroDoPdf`, nos cinco lugares que abriam qualquer tipo); o convite conferido antes do hash (a `esqueci-a-senha` cobra que o hash não é chamado); corpo de até 64 KB na entrada e em todo pedido sem sessão; o arquivo da versão guardado um ano e o que sumiu como 404, a página e o trabalhador do aviso conferidos a cada abertura; e o instalador valida o Caddyfile no Caddy da máquina e avisa quando o proxy é o nginx. **O limite de pedidos por volume não está no Caddy**: o do pacote não o tem, e a trava contra adivinhar a senha mora no banco, conferida antes do scrypt (291 e 293); o volume fica com a TI (PARA-A-REUNIAO §0 A13). **Ficou para a próxima:** o esqueci minha senha sem limite por endereço nem limite geral de e-mails (pede migração). **Não provado:** Firefox e Safari, o ditado e a assinatura do aviso no celular com a CSP, e um aparelho com o app já instalado, que só recebe a CSP na primeira versão nova da página. |
| 296 | **O esqueci minha senha com limite** (o que a revisão de segurança da 295 achou). O esqueci só segurava um pedido a cada dois minutos por conta: de um endereço só saíam até 720 e-mails por dia para cada conta, e a cota do e-mail da Fundação acabava. Hoje a `auth_pedir_nova_senha` (identity/1689 e 1690) conta, numa tabela só de metadado (`reset_request`: a conta, o bloco do endereço, se saiu e-mail), dez pedidos por hora do mesmo endereço (no IPv6, o /64 conta como um) e sessenta e-mails de redefinição por hora na instituição, e a resposta continua a mesma em todos os casos. **As revisões do banco e de segurança acharam na primeira versão (1689):** o teto derrubava o esqueci de todos com dois e-mails reais (cada conta recebia trinta por hora); a regra dos dois minutos corria fora de trava, e pedidos ao mesmo tempo passavam juntos; a linha da conta ficava presa enquanto o pedido esperava, e o tempo contava que a conta existe; todo pedido gravava o e-mail digitado sem limite de tamanho, e uma origem enchia o disco; e o teto ia à auditoria com a conta como autora. A 1690 conserta: o teto segura só quem já recebeu um na hora, todo pedido toma as travas na mesma ordem antes de ler a conta, a tabela guarda a conta e o bloco e nunca o que foi digitado, o segurado é anotado uma vez por janela, e o teto vai à auditoria sem autor e à saúde da implantação. O pedido da própria máquina não conta por endereço, como na entrada, e o instalador recusa `TRUST_PROXY` com *nao*, *false* ou *0*. A suíte `esqueci-a-senha` cobra o limite, o /64, quinze pedidos ao mesmo tempo (passam dez), o teto que só segura a repetição e a rota; sem a 1690, os quatro reprovam. **Para a pauta:** um limite de e-mails por pessoa por hora (PARA-A-REUNIAO §0 A14), e o prazo de guarda desta tabela com o das tentativas de entrada (DPO). |
| 297 | **O sigilo de saúde também no banco** (o M4 da análise geral de 08/11). Desde a 287 o conteúdo da consulta e do atendimento sigilosos era escondido só pelo servidor: o papel da aplicação lia o motivo, o estado e o complemento da Enfermagem de qualquer registro da casa, e uma consulta nova que esquecesse a máscara entregava tudo. Hoje a aplicação lê direto nas três tabelas (`health_encounter`, `health_evolution`, `nursing_triage`) só o que diz que o registro existe, e o conteúdo pelas visões `*_legivel`, que devolvem as linhas da política de leitura e o conteúdo vazio no sigiloso para quem não o lê (nursing/1691); a escrita direta saiu. **As revisões do banco e de segurança acharam, ao lado:** o relatório preenchido sozinho guardava o conteúdo sigiloso, que o Gestor Geral lê (hoje escreve *Registro sigiloso* para todos); o retorno de uma consulta sigilosa nascia aberto (hoje herda o sigilo, 1692); marcar o sigilo ao registrar ia em outra transação; o motivo do sigilo se lia pela casa inteira; a situação do atendimento mudava sem triagem (hoje só pela `app_triar_evolucao`, 1693); o atendimento aceitava a casa que viesse (hoje a casa tem de ser uma em que a criança esteve); e **a fila sem internet e os conflitos guardavam a evolução inteira onde a cozinha lia** (hoje a fila só por quem a mandou, e o conflito só por quem o decide, sync/1694). O protótipo esconde como o servidor, e a lista do backup confere a definição das visões. A suíte `o-sigilo-de-saude-no-banco` cobra as tabelas, as visões contra a política, cada cargo, coluna nova sem classificação, o retorno, a triagem, a casa e a fila; sem a 1691, reprova inteira. **Para a pauta:** as cinco escolhas do PARA-A-REUNIAO §0 A15. |
| 298 | **As gravações conferem a casa** (o M5 da análise geral de 08/11). Medido no catálogo e provado como o papel da aplicação com a identidade da Casa 04: **a coordenação levava a estadia de uma criança para a Casa 03, punha horário de remédio na receita de uma criança da Casa 03, gravava horário de trabalho e síntese de ocorrência na Casa 03, e o educador dava ciência numa atividade da Casa 03** (people/1696, medications/1697, identity/1698, activities/1699, incidents/1700, checks/1701). **As revisões do banco e de segurança acharam, ao lado:** a casa de destino reabria um pedido de transferência recusado e levava a criança (1702), a estadia e o episódio encerrados se reativavam e se reescreviam (1702 e 1707), a fila do arquivo aceitava a casa de outra (archive/1703), o aviso se forjava para qualquer pessoa (notifications/1704), a ATA geral da noite se fechava sem a pendência (shifts/1705), a emissão do resumo de saúde se reescrevia (nursing/1706), a atividade, a internação e o apoio escolar mudavam de criança ou de casa (1708 e 1712), a chamada, a autorização do remédio, o protocolo, a rotina, o compromisso e a designação se reescreviam direto (1708 a 1711), e o relatório entrava na ficha de criança de outra casa (reports/1713). O que a aplicação não escreve direto saiu da permissão; o que escreve ficou nas colunas que muda, e a linha nova confere a casa. A suíte `as-gravacoes-conferem-a-casa` nega por padrão pelo catálogo (a política de gravação que não confere o alcance entra numa lista, com o motivo) e prova cada tentativa; sem as migrações, reprova. **Para a pauta:** o acompanhante de internação de outra casa (PARA-A-REUNIAO §0 A16). |
| 299 | **O botão das duas visões** (o item 2 do plano de 06/11, e as duas visões do §10 item 1). Quem alcança mais de uma casa (a Coordenação Geral, o Gestor Geral, a Enfermagem, o Líder Noturno Geral) vê no alto uma pílula da cor da marca que diz o que está vendo: *Todas as casas*, cheia, ou o código e o nome da casa aberta. O toque abre a folha *O que você quer ver?*: em cima, **Todas as casas juntas**, que leva à tela que junta as oito para aquele cargo (o Painel com os números e os gráficos, para o Gestor Geral; o dia das unidades, para os outros); embaixo, **uma casa por inteiro**, as oito em cartões na ordem do código, sem número ao lado, e a escolhida abre no Dia da Casa (`FolhaDaCasa`, `VISAO_DAS_OITO` no `App.tsx`). O *Trocar de casa* da faixa azul abre a mesma folha, e o Guia do sistema ganha a parte *Todas as casas ou uma casa* (`AS_DUAS_VISOES_NO_GUIA`), só para quem atende mais de uma casa, com o botão *Escolher o que ver*. Quem tem uma casa só não vê o botão. **No protótipo, o Marcelo passa a ser a Coordenação Geral das oito casas**, como o plano pede, e o seletor ganha *Coordenação Geral* (ele) e *Coordenação da casa* (a coordenadora da Casa 03). De passagem, o `ensaio:cabe` mediu a Coordenação Geral pela primeira vez: o documento aberto na Portaria não tinha como se esconder de novo (hoje tem o *Fechar o documento*), e o ensaio apertava o *Registrar que foi entregue*, que grava; e o de acessibilidade achou o dia vazio da Agenda transparente demais no tema azul (hoje na cor *muted*). |
| 300 | **A Acolhe+AI acolhedora, e a conversa por voz** (pedido de 09/11: *textos amigáveis para ela se apresentar, palavras pré-prontas, os documentos que ela faz, o ler em voz alta como uma IA de verdade e não um quadrado feio, e um botão de modo conversa por voz*). Ao abrir, ela cumprimenta pelo primeiro nome e pela hora, diz quem é e oferece **frases prontas** e **os documentos que monta** (o rascunho da ATA, o relatório pela voz, o do período, o de visitas, o das vivências, a trajetória, o da internação, a tabela que vira planilha), cada um de um toque e só se a pessoa alcança a tela (`acolhe-boas-vindas.ts`); a sonda mandou cada frase ao modo guia, e quatro caíam em *não reconheci* (o relatório sem destino, ensinar palavra, a tabela e explicar a tela), consertadas no `acolhe-guia.ts`. **As duas caixinhas saíram**: cada resposta tem *Ouvir* (que vira *Parar*) e *Copiar*, e ao lado do microfone o botão **Conversa por voz** abre uma tela própria, com o círculo que respira ouvindo, gira pensando e pulsa falando (parado com Reduzir movimento), *Interromper* e *Encerrar a conversa por voz*; o aviso do microfone aparece dentro dela. A primeira resposta no modo guia deixou de repetir o aviso do quadro azul. |
| 301 | **A pauta do Marcelo, arrumada** (sem código): o PARA-A-REUNIAO §0 refeito em 10/11, depois das fases 233 a 300. As duas respostas que se contradiziam viraram uma pergunta cada, no alto: **onde o 1.0 roda** (o servidor próprio de 14/10 ou o alugado do plano de 06/11, lado a lado) e **qual IA** (o 1.0 em modo guia, e para o 2.0 o computador do Pão de 23/10 ou a chave de 08/10). O que as fases 291 a 298 deixaram para decidir ficou num bloco só (A12, A14 a A18, com a senha inicial que vence e o aviso da trava, sobras do A4); o DPO ganhou o plano de incidente (C7), as folhas que saem com a criança (C8) e o ditado nas caixas restritas e na Conversa por voz (C4); as escolhas soltas dos §4.34 a §4.41 e da fase 254 entraram no bloco F (31 a 42); e o que já foi respondido saiu (F23 feita na 240, F29 respondida, o CPF da Portaria, a criação de conta das oito casas, a senha, o botão das duas visões). |
| 302 | **As oito casas conferidas para o Marcelo** (pedido de 10/11: *veja se as 8 casas aparecem com histórico de 6 meses como a casa 3*). Entrando no protótipo como Coordenação Geral e trocando de casa pelo botão do alto, as oito abrem com crianças (20, 18, 15, 19, 18, 18, 18 e 19), equipe de 18 pessoas, ATAs de meados de maio até hoje (35, 60, 62, 62, 60, 62 e 18 por mês, com mais de cem passagens assinadas por mês), escala do mês passado preenchida, agenda, ocorrências, saúde, portaria, período da casa e o perfil de cada criança com as nove abas. **Achado e consertado:** a Marina e o Tiago, os dois que nascem no acervo, ficavam com o mesmo nome nas oito casas; agora entram na troca de nomes de cada casa (`casas-ficticias.ts`), no fim da lista, sem mudar o nome de nenhuma outra criança. |
| 303 | **As falas da Acolhe+AI conferidas, e o protótipo online atualizado** (pedido de 10/11: *atualize o sistema online e confira as falas da IA no bate-papo*). Conversando como educador e como Coordenação Geral, com as frases prontas e as do plantão: o *bom dia* da primeira mensagem abria o Dia (hoje responde *Bom dia!*); a pergunta por outra casa (*me leva para a Casa 01*) recebia *não achei* (hoje leva ao botão da casa no alto); a tela explicada saía como verbete com dois-pontos e travessão (hoje *A escala de plantão. Quem assume cada dia… Quer que eu abra?*); *quanto é 3 doses de 5 ml por dia em 7 dias?* caía no Dia (hoje faz a conta, 105, e lembra que a dúvida da dose é com a Enfermagem); *qual remédio a Gabi toma?* abria a explicação do Dia (hoje diz o perfil, aba Saúde); *quero falar com a coordenação* e *me explica o painel* recebiam *não achei* (hoje o caminho de colega, e as duas telas com esse nome); a frase pronta *Marcar um compromisso* aparecia para quem não marca (hoje pelo cargo, `cargos` no `acolhe-boas-vindas.ts`); e o Enviar apagado enquanto ela espera o *Pode mexer* não dizia por quê (hoje *Responda acima*). Sem rota nova. |
| 304 | **O PDF abre no celular** (pedido de 10/11: *fui olhar alguns atendimentos e não abre ali os PDF para visualização*). Toda prévia de PDF (o atendimento técnico, o dossiê, os anexos da mensagem, a nota fiscal, a internação) abria num quadro do navegador (`QuadroDoPdf`), que no computador mostra o PDF e no celular não: o Chrome do Android deixa a área em branco e o Safari do iPhone mostra só a primeira página, parada. Hoje o sistema desenha as páginas com o pdf.js, no próprio aparelho, e as mostra como imagens que se rolam (`frontend/src/pdf-na-tela.ts`, importado só quando alguém abre um PDF, até 40 páginas, o resto no arquivo baixado); se o desenho falhar, volta o quadro. O trabalhador do pdf.js roda na própria página: vindo de blob, com o protótipo aberto por dois cliques, ele nascia e morria calado, e o PDF ficava em *Abrindo*. O protótipo cresce de 8,0 para 9,7 MB. Sem rota nova. |
| 305 | **A linha do perfil** (pedido e decisões de 10/11, a partir de um sistema que a Fundação mostrou: *essa organização é muito boa*, *segue uma ordem linear como criamos, podendo colocar anexos*). Na aba Atendimentos, cada atendimento é um cartão ligado à linha por um ponto da cor da área: a faixa com *Atendimento · área* e a data, *Cadastrado por*, o cadeado *Equipe técnica*, os campos em grade (área, data e hora, onde, quem atendeu), o relato e os arquivos sempre à vista, cada um com o olho (antes atrás de *Ver os arquivos*). **Os documentos do dossiê entram na mesma linha** (decidido em 10/11), em ordem de data e hora: a faixa *Documento · categoria*, quem pôs, quando, a emissão e a validade, e o olho, que abre o arquivo e oferece Baixar depois de ver; o filtro ganha *Documentos*. A lista vem da rota do dossiê, que só devolve o que quem pergunta pode ver (a área restrita leva o cadeado). A cor da faixa é a da área, categoria como as do Dia, nunca estado. O arquivo do atendimento continua só para ver, como antes. Sem rota nova. |
| 306 | **O atendimento comportamental da casa, e baixar o arquivo do atendimento** (pedido de 10/11: *a advertência vira atendimento comportamental da casa, um nome mais amigável que envolve educar*). A área nova entra na lista dos atendimentos (`atendimento-tecnico.regra.ts`, o CHECK e o rótulo do banco em people/1714), com a cor própria na linha do perfil; é registro de conversa, sem nota, ponto nem contagem que compare crianças. E o arquivo do atendimento, depois de aberto, ganha Baixar, pela rota `POST /people/technical-sessions/attachments/:anexoId/download`, anotada na auditoria como *Arquivo de atendimento baixado*, separada da abertura. Quem registra continua sendo a equipe técnica e a coordenação. |
| 307 | **O plantão registra o atendimento comportamental** (decidido em 10/11: *líderes e educadores*). O educador, o Líder Diurno e o Líder Noturno Geral registram o atendimento comportamental da casa, e só ele, pelo cartão *Atendimento comportamental da casa* na aba Geral do perfil, com a área já escolhida e arquivo se quiser; ler continua com a equipe técnica, a coordenação e a gestão, e quem registra pelo plantão não passa a ver a aba Atendimentos. No banco, a política de gravação aceita o plantão só com a área comportamental, e a conferência do arquivo passa por uma função que responde se o atendimento é de quem anexa (people/1715); no servidor, `podeRegistrarAtendimento` (`atendimento-tecnico.regra.ts`), lido também pelo protótipo, e o registro sem RETURNING, porque quem registra pelo plantão não lê a tabela. |
| 308 | **A barra de ações no perfil** (pedido de 10/11, a partir das telas do sistema que a Fundação mostrou). Logo acima das abas, os registros da criança num lugar só, conforme o cargo: *Registrar atendimento* (técnica e coordenação) ou *Atendimento comportamental* (o plantão), *Atendimento de saúde*, *Anexar documento*, *Acrescentar familiar* e *Registrar conquista*. Cada botão abre a aba do assunto e a folha que já existia nela; nada novo se grava por ali. No celular, em duas colunas. Sem rota nova (`AcoesDoPerfil` no `Acolhidos.tsx`). |
| 309 | **A forma do atendimento e o atendimento em grupo** (pedido de 10/11). O atendimento diz a forma, *Individual*, *Familiar* ou *Coletivo*, e o coletivo leva as outras crianças da casa, marcadas na folha: nasce um registro no perfil de cada criança, com o mesmo grupo, os mesmos arquivos e uma linha na auditoria por criança, e o cartão diz *Participou também*. O coletivo pede ao menos mais uma criança, o individual é de uma só, e só entra criança que estava na mesma casa no dia do atendimento; o arquivo juntado depois vai a cada registro do grupo, e quando uma criança é transferida, a casa de antes lê *mais uma criança que hoje não está no seu alcance*, sem o nome (a pergunta do relato que segue a criança está no PARA-A-REUNIAO §0, F44) (people/1716: `form` e `group_id` em `technical_session`; `FORMAS_DO_ATENDIMENTO` no `atendimento-tecnico.regra.ts`, lido pelo servidor e pelo protótipo). |
| 310 | **Tudo o que aparece tem quem escreveu** (pedido de 11/11: *alguém literalmente consegue escrever aquela informação?*). O cartão *O que mudou desde o seu último plantão* do protótipo era escrito à mão, e mostrava uma ocorrência que não existia na lista das Ocorrências; hoje ele sai das mesmas listas que as telas leem (as ocorrências das últimas 24 horas, a ATA anterior com quem a fechou e as linhas de quem as escreveu, os remédios novos e suspensos), e diz **quem registrou** cada ocorrência, também no servidor (`app_user_display_name`). A folha de abrir ocorrência **mandava sempre a hora do toque como a hora do fato**, e o servidor aceitava, sem que nenhuma tela perguntasse, quem estava presente, quem foi avisado e o que ficou pendente: hoje a folha pergunta os quatro, a hora do fato no futuro é recusada, e o detalhe e a folha em Word dizem quando aconteceu, quem registrou e quando, quem estava, quem foi avisado e o que ficou pendente. A *ação da equipe técnica* que a Fundação descreveu já existe: a **síntese técnica**, com nome e hora, que a técnica e a coordenação escrevem enquanto a ocorrência está aberta. A varredura das listas do protótipo achou todas com uma porta de escrita, fora as de modelo de texto da história semeada. |
| 311 | **A Acolhe+AI fala como colega, e entende as quatro vozes da casa** (pedido de 11/11: *tire a mensagem modo guia, insira mais palavras no conhecimento dela, pense como uma psicóloga, um coordenador, um educador social e uma assistente social*). Saiu o quadro azul do modo guia e o aviso da primeira resposta, e as quatro frases que diziam *no modo guia eu não leio* passaram a dizer onde a coisa está. O banco de palavras (`assistente/palavras-da-casa.ts`) ganhou o que cada voz diz: a psicóloga (ideação, ansiedade, isolamento, luto, insônia, saudade, enurese, escuta especializada, terapia), a coordenação (estudo de caso, ofício do juizado, desligamento, reintegração, lotação, cobrir o plantão), o educador social (tema de casa, boletim, reunião de pais, banho, regras, castigo, passeio) e a assistente social (visita domiciliar, encaminhamento, CadÚnico, BPC, segunda via, genograma, medida protetiva, defensoria, SCFV, PAEFI, FASC, DECA, HPS, CAPS AD). Duas respostas novas de cuidado, com a voz da psicóloga: **a criança que fala em morrer** (não deixar sozinha, tirar de perto o que machuca, chamar o líder e a equipe técnica, escutar sem julgar e sem prometer segredo, e o SAMU se o risco é agora), antes da urgência de saúde, e **o xixi na cama** (sem castigo, com discrição, e a ATA se repetir). As respostas de cuidado falam *da criança*, e não *dela*. O modelo, quando ligado, recebe as mesmas duas regras no `guia.ts`. A conversa com as frases das quatro vozes é teste (`a-acolhe-conhece-o-sistema`, cinco casos). **Para a Fundação conferir:** as duas frases novas contra o protocolo da casa (PARA-A-REUNIAO F45). **E a voz e o relatório pelo chat** (pedido de 11/11, depois de ouvir a leitura: *a voz é bem ruim, arrastada e lenta*, e *pedi na voz um relatório completo pelo chat e ele me levou para os perfis*): a leitura pegava a PRIMEIRA voz em português do aparelho, na velocidade padrão; hoje o `voz-da-leitura.ts` ordena as vozes pela qualidade (naturais, neurais e aprimoradas primeiro, o português do Brasil antes), lê um pouco mais ágil, e a folha **Voz da leitura**, no alto da conversa, deixa escolher a voz, a velocidade (Calma, Normal, Rápida) e ouvir um exemplo, guardados neste aparelho; sem escolha ela fica numa voz do próprio aparelho, e a que lê pela internet aparece com o aviso (PARA-A-REUNIAO C10). E *faz um relatório completo da Alice* recebia o pedido do relato e, por baixo, a tela achava o nome e abria o perfil; *faça um relatório completo* sozinho dava *não achei*. Hoje o pedido de relatório que não nomeia um dos prontos fica no chat (`pedeORelato`), a tela não abre o perfil, e a mensagem seguinte, mesmo curta, vira o rascunho para conferir; *o relatório mensal da Alice* continua indo ao acompanhamento, e *o relatório completo do plantão*, ao rascunho da ATA. Sem o modelo ela não lê os registros: o relatório sai do que a pessoa conta. E os ensaios de tela passaram a esperar o seletor de cargos e a reprovar quando não medem nada: com a máquina ocupada, o do celular pulou a largura de 360 px inteira sem reprovar |
| 312 | **O protótipo guarda o que se registra** (pedido de 11/11: *tire a frase dizendo que é protótipo e não salva, deixe mais bonito, e comece a salvar alguma alteração, porque quando troco a cor e atualizo a página ela fica*). A faixa do alto (*Protótipo, dados fictícios, nada é salvo ao fechar*) saiu. O servidor de mentira guarda tudo em memória, uma cópia por casa, e não se fotografa; então cada pedido que grava, e cada leitura que cria dado de semente na primeira abertura de uma tela, fica anotado num diário no IndexedDB do próprio navegador (`frontend/src/prototipo-guardado.ts`), com a hora, e ao abrir a página o diário é repetido antes do primeiro pedido, cada gravação na hora em que foi feita. Para a repetição achar o que o registro aponta, o `uid()` do `mock-casa.ts` deixou de ser `Math.random`: dentro de um pedido, sai do número dele no diário; fora (a semente de cada casa), de um sorteio fixo pela casa; e a senha inicial do protótipo se repete igual pelo mesmo caminho. A Minha conta ganha **Recomeçar a demonstração**, com confirmação, que apaga o diário. Nos ensaios automáticos (`navigator.webdriver`) o diário fica desligado, para cada ensaio abrir a demonstração limpa; liga-se com `rede-acolher.guardar-no-ensaio`. A sessão continua só em memória: recarregou, entra de novo. **Limite:** o registro feito sobre um dado da semente que muda com o dia (a história de seis meses é contada a partir de hoje) pode não achar o que apontava no dia seguinte, e então não volta; o que aponta para as crianças, a equipe e a casa volta sempre. **E a revisão de 11/11** (*revise tudo para procurar bugs e erros*), lendo as fases 310 a 312: **duas abas abertas anotavam com o mesmo número** e uma apagava a outra (hoje cada abertura da página tem a marca dela, e o diário segue a ordem de chegada); depois do *me conte* do relatório, **um obrigado ou um deixa pra lá virava rascunho**, e o **Nova conversa não esquecia** que o relato tinha sido pedido; e duas marcas de já avisei (`education_link_notice`, `reavaliacao_aviso`) entraram na lista conhecida da `varredura-de-pontas`. O `rotas-sem-teste` acusou as rotas de tirar a foto, que a suíte chama por uma função (falso alarme), e o diário, medido abrindo cada tela de três cargos duas vezes, não incha: leitura só entra quando cria dado da semente, e só uma vez |
| 313 | **O protótipo sem o que ninguém escreveu** (pedido de 11/11: *procure o que é apenas escrito para o protótipo, coisas que ninguém escreveu e não são funções do sistema, que estão ali porque foi ficando*). Medido por uma varredura das respostas de leitura do `mock-casa.ts` (frase longa que não é recusa, resposta que não lê lista nenhuma) e conferido abrindo as telas. Achado e consertado: **o rastro do relatório** devolvia duas linhas escritas à mão, iguais para todo relatório (*exportado para a audiência concentrada de outubro, cópia para a Defensoria* e *aprovado pela Carla*), e **nem chegava à tela**, porque o protótipo respondia `/audit/entity/report/:id` e a tela chama `/audit/report/:id`, como o servidor: hoje responde a rota do servidor e o rastro sai do que foi feito (quem escreveu, cada exportação com a finalidade, a aprovação e cada entrega); **as memórias do perfil** eram o mesmo aniversário de 14/07 para toda criança, e hoje são as vivências do álbum dela; **os documentos do perfil** somavam quatro papéis de fábrica que o dossiê não tinha (o perfil dizia que havia boletim e a pasta não mostrava nada), e hoje os quatro estão no dossiê de cada criança semeada, com o dia e quem anexou, e o perfil lê de lá; e **quatro números do painel das oito casas** (passou de ano, o que saiu do armário, ATAs fechadas e com pendência) eram escritos à mão, e hoje são contados como no servidor. **E no sistema de verdade**, a aba Vivências mostrava o código do tipo da memória (*aniversario*), e hoje mostra o nome. **Ficou, de propósito:** o seletor Ver como e o Abrir o link que iria por e-mail, sem os quais não há demonstração; o botão de teste sem sinal no alto, que existe para mostrar a fila e que os ensaios usam (PARA-A-REUNIAO F47); e a história de seis meses, assinada pela equipe fictícia, com três dias recentes que repetem o mesmo texto |
| 314 | **O acabamento visual, os menus e o papel na ABNT** (pedidos de 11/11: *melhore a qualidade visual em tudo* e *veja os menus, os relatórios, a ABNT, as cores, e o que eu não pensei*). Partiu do estudo da equipe de design de 30/10 (`docs/historico/equipe-de-design-30-10`) e de fotos de todas as telas, antes e depois. **Na pele** (uma camada no fim do `styles.css`, sem mudar o que cada cor quer dizer nem o tamanho dos alvos de toque): raio e sombra em escala, o botão em três pesos que se distinguem (cheio, tonal e contorno, e o desligado com borda tracejada no lugar de só mais pálido), o campo com realce ao focar, o aviso com borda inteira e acento fino, a folha com o fundo desfocado atrás. **No monitor:** o topo numa linha (o círculo do cargo, o nome e a casa à esquerda, os controles à direita; o nome continua `h1`), o botão sozinho do tamanho do que diz (esticava por mais de mil pixels e parecia campo de texto) e a entrada em duas metades, com o que o sistema guarda ao lado do cartão. **No tema escuro**, onde a marca é fundo ela passa a ser azul profundo com letra branca (o botão principal e o item aberto do menu eram as coisas mais claras da tela à noite). **Os menus:** os grupos da coluna se recolhem e o aparelho lembra (`rede-acolher.grupos-fechados`; o grupo da tela aberta nunca fecha), e a folha Mais do celular ganha o campo *Procurar uma tela* (a ordem dos cartões fica a de sempre: reordenada pelos grupos, os ensaios que entram pelo primeiro cartão com o nome abriam a tela errada). **O papel, conferido contra a ABNT:** A4, margens de 3 e 2 cm, Arial 12, entrelinha 1,5, justificado e recuo de 1,25 cm já estavam; o servidor trazia títulos em azul e seções sem número, e agora os dois lados saem com o texto todo preto (NBR 14724) e as seções numeradas em caixa alta (NBR 6024), com um fio embaixo de cada seção e o cabeçalho dos quadros em azul claro (cor só no que é desenho); a pré-visualização na tela acompanha e ganha largura de papel no monitor. **O que a busca por defeitos achou** (pedidos de 11/11: *procure bugs e caminhos sem fim* e *veja se nada fica em cima de nada, em telas de diferentes modelos*): uma régua nova, fora da suíte, mede botão ou texto por cima de outro, texto que não cabe e o que vaza do cartão ou da tela, em catorze tamanhos de aparelho (do celular de 320 px ao monitor de 1920, com tablets em pé e deitados) e nos nove cargos. Ela achou, no protótipo de antes desta fase também, **o nome coberto pela pílula ou pelo botão vizinho** no Resumo de saúde, na rotina, na escala, nos acolhidos, no Dia por criança, no Arquivo documental e na ATA Geral Noturna, em celulares de 320 a 390 px: na linha com o nome à esquerda, o texto podia encolher até zero e o que estava dentro dele saía por cima do vizinho. O conserto é na raiz (`.row > .grow` guarda um mínimo e o vizinho desce; a pílula comprida quebra em duas linhas), e a régua fechou sem achado. **No celular de 320 px**, o topo quebrava em duas linhas e o rótulo da barra do pé saía cortado (*Dia da C…*): hoje o topo mostra só a hora e o rótulo cabe. **No topo do monitor**, os controles formam um bloco só (`topo-controles`) e descem juntos quando a linha não cabe (a conta da Coordenação Geral, com o botão das duas visões, quebrava com os botões soltos à esquerda), e o e-mail some inteiro quando não há lugar, em vez de ficar cortado. **Caminho sem fim:** o roteiro da Casa 03 manda o educador achar o boletim do semestre da Alice na aba Documentos (tarefa 1.13.2), e desde a 313 ele não existia no protótipo; voltou ao dossiê dela, e o `ensaio:roteiro`, que não rodava desde antes da 313, passou a ter todas as tarefas com porta. Ficaram para a Fundação decidir (PARA-A-REUNIAO §0 F48): o número da página no alto à direita, a legenda *Quadro N* com fonte, os nomes longos das telas, o cabeçalho padrão de página, a etiqueta neutra para categoria e as outras propostas da leitura. |
| 315 | **A revisão geral: a coluna curta, os atalhos, o Dia que começa na linha, a ficha ao lado da foto, a barreira de erro e o limite de espera** (pedido de 12/11: *faça uma revisão gigante de tudo, estrutura, perfis, cargos, tarefas, fluxo do sistema, fluxo do dia a dia; temos muitos menus na lateral; melhore o perfil e a linha do dia a dia; pense no que eu não pedi*). O relato inteiro, com o que foi medido e o que ficou para escolher, está em `docs/historico/revisao-geral-12-11.md`. **Medido antes, no protótipo aberto cargo por cargo:** a coordenação via 30 opções na coluna do computador, a técnica 26 e o Gestor Geral 29; no celular do educador, a primeira tarefa da linha do dia ficava a 2.206 px do topo, quase três telas abaixo; no computador, o cabeçalho do perfil tinha meia tela vazia ao lado da foto; **não havia barreira de erro** (um erro ao desenhar uma tela deixava a página em branco, sem menu e sem Sair) e **os pedidos ao servidor não tinham limite de espera** (na rede que aceita o pedido e não responde, o botão que grava ficava apagado e mudo). **Decidido em 12/11:** no menu, juntar as telas irmãs e deixar cada pessoa fixar as suas; no Dia, cartões curtos no alto; no perfil, os dados principais ao lado da foto e as fotos num lugar só. **A coluna curta** (`FAMILIAS` em `frontend/src/portas.ts`): seis famílias (Plantão, Saúde, Equipe, As casas, Arquivo e acessos, Sistema) viram uma entrada cada, com o número de telas; a tela aberta mostra a **faixa das telas irmãs** no alto, no computador e no celular; quem vê uma tela só da família vê a própria tela; nenhuma chave de tela mudou, e a folha Mais do celular ficou como estava. A coordenação passa de 30 para 17 entradas. *Mostrar todas as telas*, no pé da coluna, devolve a lista inteira, e o aparelho lembra. **Os atalhos** (`rede-acolher.atalhos.<pessoa>`): *Fixar nos atalhos*, na faixa, põe a tela em *Meus atalhos*, no alto da coluna, por pessoa e não por aparelho. **A busca do topo** acha a criança e a tela, e abre com Ctrl e K. **O Dia da Casa:** *O que mudou desde o seu último plantão* nasce curto (quantas coisas mudaram, o remédio que mudou e o recado do turno à vista; o Entendi só na forma aberta) e *Foi à aula hoje?* nasce recolhido; o Ver detalhes foi para a linha da situação; a primeira tarefa fica a 870 px. **O perfil:** no computador a ficha *Quem é* fica ao lado da foto em todas as abas (no celular continua na Geral, para a alergia não descer), e Trocar foto e Tirar foto moram dentro do Ver a foto. **A barreira de erro** (`frontend/src/barreira-de-erro.tsx`): a tela que não se desenha para nela, com o menu e o topo de pé; o erro não vai à tela nem a lugar nenhum. **O limite de espera** (`frase-sem-sinal.ts`, `api.ts`): 45 segundos para ler e 2 minutos para gravar, mais tempo conforme o anexo; a gravação sem resposta diz *Pode ter gravado ou não: confira na tela antes de registrar de novo*, e não *NÃO foi salvo*. **No protótipo**, a casa de trabalho troca com o cargo: a coordenadora da Casa 03 aparecia como *Escopo institucional*. **Sob o ensaio a coluna nasce inteira**, para os oito ensaios que percorrem o sistema por ela acharem todas as portas; a coluna curta se mede com `ENSAIO_MENU=curto` e pelo bloco próprio do `ensaio:uso`. **Complemento de 12/11, a pedido** (*quero apenas a tela de login bonita*): saíram da entrada o lado da marca que a 314 tinha posto no monitor, a frase *Protótipo, com dados fictícios* e a frase *Conta individual*; a entrada é só o cartão, no meio da tela, com as contas de demonstração embaixo. **Segundo complemento de 12/11, a pedido** (*deixe em ordem alfabética os menus, pensando na facilidade; confira que nenhum sai de um campo para outro*): os itens de cada grupo da coluna (na curta e na completa), os atalhos, a faixa das telas irmãs e a folha Mais do celular ficam de A a Z pelo nome escrito na tela, sem diferença de acento (`porOrdemAlfabetica`, em `portas.ts`); o Guia continua na frente e as abas do turno seguem na ordem do plantão. **Nenhuma tela mudou de grupo**: conferido nos nove cargos, comparando o conteúdo de cada grupo antes e depois. O teste da ordem achou um defeito da coluna curta: **tocar em Saúde abria a Internação hospitalar**, a primeira da tabela; cada família ganhou a sua tela principal (`principal`, `irmaQueAbre`). E seis ensaios passaram a entrar na folha Mais pelo título exato do cartão: pelo primeiro que contém o nome, *Equipe* abriria os *Combinados da equipe*. |
| 316 | **O plantão mais direto no celular** (pedido de 12/11: *procure mais melhorias para o sistema ficar mais intuitivo no uso*; escolhidas no mesmo dia as quatro propostas). **Medido antes, como educador a 390 px:** a folha Mais tinha um cartão alto por tela, e as Ocorrências eram o nono; a primeira criança dos Acolhidos aparecia a 863 px, na segunda tela, depois das saídas de hoje e de quem está com a família; treze telas abriam sem dizer o nome, e quem chega pelo Mais só vê *Mais* aceso embaixo; a caixa de escrever da ATA ficava a mais de 1.000 px; e nas Ocorrências do plantão, da Enfermagem e do Líder Noturno havia **uma faixa de abas com um botão só**, do tamanho da tela e aceso, que não fazia nada. **O roteiro do turno** (`RoteiroDoTurno`, no `Dia.tsx`): Passagem, Chamada, Doses e ATA no alto do Dia, cada passo com a situação e um toque para ir; **sem dado novo**, tudo sai dos eventos que a linha do dia já recebe (por isso a passagem diz quantas foram assinadas no plantão, e não se a da pessoa foi); a cor é a de estado (atenção no que passou da hora e espera alguém, o verde do feito, neutro no que vem); o Gestor Geral, que só lê, não o vê. **A folha Mais em grade**: duas colunas, o desenho e o nome, de A a Z; com a busca, a lista com a descrição. **Os Acolhidos com a lista primeiro**: a busca e as crianças logo depois de dois cartões curtos (as saídas de hoje com o nome e a situação, e o motivo no *Ver o motivo*; quem está com a família com a hora da volta e o *Chegou*, e o resto no *Ver mais*); cadastrar, registrar chegada e o acervo ficam depois da lista. A primeira criança passa a 575 px. **O título em toda tela** (`TELAS_SEM_TITULO_PROPRIO`, no `App.tsx`): as treze telas sem nome ganham o da porta. **O atalho Escrever na ATA**, no alto do cartão da ATA, leva à caixa da linha e põe o cursor lá. **A faixa de aba única das Ocorrências saiu.** E os dois cartões curtos do Dia ficaram mais baixos (o *Ver o que mudou* na linha do título, o *Marcar* na do *Foi à aula*), para o roteiro não empurrar a linha do dia. |
| 317 | **Quem chega sem cargo é recusado em todas as funções do banco, a passagem de turno entre as contas e o e-mail com o logo do Pão** (pedidos do dono em 12/11, e a guarda de cargo nulo anotada desde a 1634). **O defeito, medido no catálogo:** o `app_current_role()` devolve NULL quando a transação chega sem identidade ou a conta está desativada, e 76 comparações em 67 funções plpgsql (`IF app_current_role() NOT IN (…) THEN RAISE`) não entravam no IF. Como o papel da aplicação, sem identidade, o `app_register_device`, o `app_create_coordenacao_geral` e o `app_metricas_do_trabalho` passavam da conferência do cargo e eram seguros depois, pela casa, pelo RLS ou por um NOT NULL; nada foi gravado nem lido nas três, e as outras 64 não foram tentadas uma a uma. **O conserto** (identity/1717) reescreve todas pelo catálogo, com `coalesce(app_current_role()::text, '')` e o mesmo para a variável `v_role`, sem mudar permissão, `search_path`, `SECURITY DEFINER` nem volatilidade de nenhuma; o `app_current_role()` fica como está, porque nas políticas o NULL já nega. A `o-cargo-que-nao-veio-e-recusado` nega por padrão, lendo o catálogo, e repete as três tentativas sem identidade e com a conta desativada. **A passagem de turno entre as contas** (pedido de 12/11: *algo que faça um aprender a passagem de turno do outro*): a pasta `passagem/`, com uma nota por frente de trabalho, que é o branch; o `scripts/passagem.sh`, que lê a nota mais nova de cada frente em todos os branches sem trocar de branch e mostra a ponta de cada um; o resumo no começo da sessão e a seção no `CLAUDE.md`. **O e-mail com apresentação** (pedido de 12/11): o convite e o esqueci minha senha saem em texto, como antes, e na mesma mensagem em HTML, com o logo do Pão dos Pobres dentro dela (`cid:`, `logo-do-email.ts`), o botão, a validade em destaque e o endereço por extenso; sem script nem endereço de fora, e com o nome de quem recebe escapado (`mensagem-do-email.ts`, §12.8). **Percorrendo o convite e o esqueci no navegador, contra o servidor local**, achado e consertado: o travessão da frase do cadeado, a lista do que falta na senha sem o *e* final (hoje uma frase só, `fraseDoQueFalta` na `senha.regra.ts`, lida pelas duas telas de senha), o aviso do esqueci encostado no campo e o travessão do assunto do convite. **O envio de verdade não foi provado:** a sessão na nuvem não alcança servidor de e-mail, e a tentativa pela API do Gmail foi desfeita. **As revisões do `banco-de-dados` e do `auditor-seguranca-lgpd`**, feitas no fechamento, **acharam o que a 1717 não via, e provaram gravando com ela aplicada**: o cargo convertido antes de comparar (`app_current_role()::text NOT IN`), e a `app_triar_evolucao` deixava o educador desativado triar a evolução de saúde; 25 funções SQL que respondem sim ou não pelo cargo devolviam NULL, e `IF NOT f()` não entra no IF com NULL: **sem identidade nenhuma, a fila do arquivo saía e um documento que nunca subiu era dado como guardado no Drive**, e o educador desativado corrigia o cadastro de uma criança; e **a conta desativada continuava com a casa pelo vínculo** (o ramo do vínculo da `app_user_house_ids` não conferia `active`, e o alcance cai nele com o cargo NULL), o que desmentia o comentário da 1717. **A identity/1718** reescreve pelo catálogo as três formas (o cargo convertido em qualquer caixa; o corpo de toda função SQL booleana que lê o cargo dentro de `coalesce(…, false)`; a casa só para conta ativa nos dois ramos), mudando o corpo de 26 funções e nada mais. **O corpo vigente dessas funções mora no catálogo** (`pg_get_functiondef`), e não no arquivo da migração que as criou. A suíte ganhou quatro casos, com a conta desativada COM casa; sem a 1718, a fila responde sem identidade, o desativado vê a casa e a triagem passa da conferência do cargo. Pela aplicação nada disso estava aberto: o servidor recusa a conta desativada a cada pedido. **E o resto da auditoria:** o resumo da passagem nunca rodava no começo da sessão (estava depois do `exit 0` do `session-start.sh`); o `passagem.sh` aceitava a nota de qualquer branch com qualquer data e a mostrava sem filtro (hoje só do branch da frente, só os `claude/`, sem caractere de controle e com tamanho limitado); o arquivo local do e-mail com o link fica só para quem roda o servidor (`0600`); e a mensagem leva `Auto-Submitted: auto-generated` |
| 318 | **O cadastro do acolhido não trava no CPF** (pedido de 13/11, com o protótipo nas mãos da equipe do Pão: *coloquei um número e não passei pra outra tela; é o coração do sistema*). **Medido no protótipo, com seis números:** todo CPF que terminava em 0 fingia ser de uma criança do acervo (o servidor de mentira escolhia assim), e o cadastro travava em *Este cadastro não continua por aqui*, sem botão nenhum, no número que todo mundo digita para testar (123.456.789-00) e até num CPF válido como 987.654.321-00; com um número a mais, a tela mandava *Toque em Conferir* com o Conferir apagado; o protótipo aceitava CPF que não existe (11111111111) e o servidor recusava, com a recusa no alto da tela, longe do campo; a criança que já tem perfil não ganhava botão para abri-lo nem para o retorno; e **a criança que entrava sem CPF não tinha onde receber o CPF depois**: o perfil dizia *O CPF continua pendente* e a folha Corrigir o cadastro não tinha o campo, embora o banco aceitasse. **Agora:** o CPF é conferido na tela pela mesma conta do servidor (`kernel/common/cpf.ts`), e o número que não fecha diz isso junto do campo, com o botão *Seguir sem CPF por enquanto*; o número a mais diz quantos tem; o campo do CPF vem antes da caixa de seguir sem ele, e o aviso rola para a vista (a barra do pé o cobria no celular); seguir sem CPF tem quatro motivos prontos para tocar (o motivo continua obrigatório, porque vira a pendência do perfil); a criança desta casa ganha *Abrir o perfil dela* e a do acervo *Registrar o retorno*, que abre a folha do retorno nela; o perfil sem CPF ganha *Pôr o CPF*, que abre a correção com o campo do CPF e o motivo já escrito; e **o servidor**, que gravava na correção o CPF com pontos ou com dígito trocado e devolvia erro do banco para o CPF de outra criança, hoje guarda só os números, recusa o que não fecha a conta e diz *Este CPF já está no cadastro de outra criança* (`profile.service.ts`, três casos novos na `corrigir-cadastro`, que reprovam sem o conserto). No protótipo, a conferência é a do servidor e procura o perfil pelo CPF cadastrado; a Marina, do acervo, tem o 987.654.321-00 para a demonstração do retorno. O `ensaio:uso` ganhou o bloco *O CPF no cadastro*. |
| 319 | **O resto do cadastro e o perfil do acolhido dizem o que falta** (pedido de 13/11: *revise o resto do cadastro e do perfil do acolhido também*). **Medido com duas sondas no protótipo:** uma preencheu e gravou cada formulário do perfil nos cinco cargos que registram, e outra tocou em todos os botões das nove abas como técnica e como educador (132 e 60). **Vinte folhas do perfil e do dossiê nasciam com o botão de gravar apagado sem dizer por quê** (o atendimento de saúde, o atendimento técnico e o comportamental, o familiar novo e a correção dele, a alergia, a restrição, a conquista, encerrar o vínculo, a correção do cadastro, a saída, o sigilo, juntar arquivo, baixar os atendimentos, anexar ao dossiê, a vivência, a foto da criança e do familiar, tirar a foto, retirar o familiar, encerrar a alergia e a decisão da saída sozinha); hoje todas dizem, logo acima do botão, o que ainda falta (`frontend/src/o-que-falta.tsx`, `OQueFalta`, que some quando nada falta). **O cadastro aceitava data impossível**: nascimento no futuro, 31 de fevereiro, acolhimento antes do nascimento e guia com data que ainda não chegou; hoje a regra `people/datas-do-cadastro.regra.ts`, lida pelo servidor, pela tela e pelo protótipo, recusa as quatro com frase, e a idade acima de 18 anos avisa sem travar (um caso novo na `cadastro`, que reprova sem o conserto). E a conferência do cadastro mostra a idade e o CPF com os pontos, o aviso de cadastro incompleto aponta onde completar cada coisa (os cuidados em Atualizar escola, cuidados e equipe; a família em Acrescentar contato; a referência escrita no cadastro não se edita depois), e Voltar e Continuar ficam lado a lado no celular, devolvendo uma linha à tela. **Não é defeito, e ficou:** a folha do relato da volta da família continua aberta depois de gravar, de propósito (mostra o que foi escrito e deixa continuar). O `ensaio:uso` ganhou o bloco *O resto do cadastro e o perfil*. |
| 320 | **A Chamada e O Dia da Casa revistos, e o adendo da chamada confirmada** (pedido de 13/11: *revise agora a chamada e o dia da casa também*; o adendo decidido pelo dono no mesmo dia). **Medido com a sonda da 319 adaptada às duas telas**, tocando em cada botão até dois níveis e preenchendo cada folha, nos cargos que registram. **Achou:** **treze folhas com o botão de gravar apagado sem dizer por quê** (a exceção da chamada, abrir chamada, a chamada da casa, quem realizou, o que aconteceu, passar para outra pessoa, o pedido de substituição, decidir a substituição nas duas metades, a atividade urgente, o remédio se necessário, o desfecho, a frequência e a confirmação da dose), hoje com o `OQueFalta`; **a folha de decidir a substituição sem Fechar**; a lista da equipe que não carregava deixando o *Escolha…* vazio sem frase; **no protótipo, o café dizendo 20 de 15 conferidos** (as crianças do acervo marcadas) e o almoço com uma criança que saiu da casa há dois meses; **a linha do almoço no Dia escrita à mão** (12:00, 4 de 12) enquanto a Chamada dizia 11:30, 2 de 14, hoje lida das chamadas pela mesma frase do servidor (`checks/chamada-no-dia.regra.ts`), que dizia *Faltam 1 acolhidos*; **toda marcação do protótipo assinada por quem estava olhando**, com a hora de agora; a conferência de mesa e o fechamento do protótipo contando a criança que estava com a família; e o *Abrir chamada* do Dia levando à lista, e não à chamada (`chamada-a-abrir.ts`). **E a tela prometia que a correção da chamada confirmada entrava como adendo pela equipe técnica, e o adendo não existia:** hoje a técnica e a coordenação escrevem o que de fato aconteceu e o motivo, ao lado da marcação da hora, que não muda (`check_result_addendum`, `app_adendo_da_chamada`, checks/1719, `adendo.regra.ts`); o adendo aparece na chamada e na presença do perfil, para todos que leem a chamada. **Medido na 320:** a sonda das duas telas antes e depois, em seis cargos (depois, nenhuma folha com o botão apagado sem frase nem sem Fechar); o adendo, o *Abrir chamada* e a marcação com quem marcou no navegador a 390 e a 1366 px; a revisão do `banco-de-dados`, que provou num banco à parte **o adendo para quem chegou à casa depois da chamada** e **o INSERT direto de chamada já confirmada em nome de outra pessoa**, fechados na 1720 (a opção conferida só pelo servidor e o motivo lido por toda a casa ficaram como na marcação); a `o-adendo-da-chamada` (7 de 7); a suíte inteira nas DUAS condições de relógio (1607 de 1607 nas duas); o `ensaio:uso` (918 cobranças, sem reprovação) e o do celular (388 telas, sem achado); e, depois do fechamento, o `ensaio:cabe` da técnica e da coordenação a 390 px (559 estados e 353 voltas), o `ensaio:acolhe` dos dois cargos e o de acessibilidade nos temas claro e escuro (394 telas), sem achado. **Não rodou:** o `ensaio:aparelhos`, a simulação contra o servidor e a revisão do `auditor-seguranca-lgpd`. |
| 321 | **O e-mail do esqueci minha senha e do convite pelo Gmail do Pão** (pedido de 14/11: *vamos continuar e deixar isso ok*). **Decidido pelo dono:** o domínio da Fundação é do Google, e no piloto o remetente é a conta dele, pela senha de app (o custo, anotado no §12.8: os e-mails dependem de uma pessoa, e trocar depois são duas linhas). **O primeiro envio a um Gmail de verdade:** o e-mail do esqueci, montado pela mesma `mensagem-do-email.ts`, com o logo dentro da mensagem, nome fictício e um link que não abre nada (`.invalid`), mandado pelo conector do Gmail desta sessão para a caixa do dono, que diz como apareceu; o SMTP do servidor continua sem prova, porque esta sessão não alcança servidor de e-mail. **O `instalar.sh` passa a conferir a senha de app** (recusa a vazia e a do exemplo) **e o remetente igual à conta que entra no Gmail**: com outro endereço, o Gmail troca o remetente pela conta, calado; um caso novo na `o-servidor-do-pao`. **E o link do esqueci no protótipo** (o dono abriu o e-mail de teste, tocou no link e caiu em *inválido*: o link de teste era falso de propósito, e por trás dele havia um defeito de verdade): o pedido do esqueci ficava só na aba em que foi feito, e o link aberto em outra aba ou no celular dizia sempre *Convite inválido*. Hoje o link do protótipo leva de quem é e quando foi pedido (`linkDoEsqueci` no `mock-casa.ts`), vale uma hora e serve uma vez naquele navegador. **Medido na 321:** a prova no navegador (o link pedido num aparelho, aberto noutro, cria a senha nova e entra; o mesmo link de novo diz inválido; o de duas horas atrás, vencido), a `o-servidor-do-pao` (18 de 18; o caso novo reprova sem a conferência), a suíte inteira nas DUAS condições de relógio (1608 de 1608 nas duas), o `ensaio:uso` (923 cobranças, sem reprovação) e o do celular (388 telas, sem achado); e, depois do fechamento, a Casa 03 em trinta dias contra o servidor de verdade (tudo bate; na API, só a recusa conhecida das vagas; onze contas e o esqueci, sem achado; a Acolhe+AI com o modelo, verde) e o `ensaio:aparelhos` (oito aparelhos, sem achado, depois de o ensaio deixar de tocar com `force` no Tirar o anexo: no tablet deitado o botão ficava atrás da barra do pé, e o toque caía no Cancelar). **Não rodou:** o envio pelo SMTP do servidor. |
| 322 | **Os encontros de alinhamento com quem trabalha** (pedido e decisões do dono em 14/11). A coordenação da casa registra o encontro com quem trabalha na casa dela (menos outra coordenação), e a Coordenação Geral com todos abaixo dela (menos o Gestor Geral): mensal, trimestral, semestral ou anual, com os pontos positivos, o que podemos melhorar (se tiver) e os combinados, e o próximo encontro, cujo dia o relógio avisa a quem registrou, uma vez (`staff_alignment`, alignments/1721, onze rotinas por casa e uma fora das casas). Leem a própria pessoa, quem registrou, a coordenação da casa (menos o encontro de outra coordenação) e a Coordenação Geral; o Gestor Geral não lê. A pessoa dá ciência uma vez, com comentário, e quem registrou é avisado; o adendo é de quem registrou e não muda o que estava escrito. **Sem nota e sem pontuação.** A tela *Encontros de alinhamento* é de toda a equipe (cada um lê os seus) e, para a coordenação, mostra a equipe em ordem de nome; na Equipe, o botão *Alinhamentos* do cartão abre os encontros da pessoa, e de lá se vê o trabalho dela (fase 117), já escolhida. **E a regra mudou, por decisão do dono:** a proibição de ranking (§5 regra 3) protege só as crianças e os adolescentes; o ranking das casas e da equipe para a Coordenação Geral e o Gestor Geral vem na 323, e o funcionário do mês na 324. **Medido na 322:** a `o-encontro-de-alinhamento` (9 de 9: quem registra, quem lê, a ciência, o adendo, a Coordenação Geral com a coordenação e a Enfermagem, as datas, o relógio uma vez só, e a aplicação sem escrita direta), as conferências de catálogo e código, e a sonda no protótipo a 390 e 1366 px (a coordenação registra pela Equipe, o Ver o trabalho chega com a pessoa escolhida, o educador dá ciência com comentário, a Coordenação Geral vê a equipe e a Enfermagem, e o Gestor Geral não tem a tela; nenhum erro, nada andando para o lado). **E, no mesmo dia, a pedido do dono** (*o cargo aparece junto ao nome; deixe o cargo com cores, para diferenciar do nome da pessoa*, e *a equipe técnica tem uma assistente social e uma psicóloga*): o cargo vai numa **etiqueta cheia na cor do cargo** ao lado do nome (`EtiquetaDoCargo`, `cargos.tsx`), na Equipe, nos encontros, na ATA, na passagem, na escala, no topo e na Minha conta, com a forma diferente da pílula de estado; a Equipe deixou de pintar o setor com as cores de estado (o âmbar da cozinha, o verde do Líder Diurno); **os nomes fictícios do protótipo deixaram de levar o cargo no sobrenome** (*Tatiane Técnica*, *Carla Coordenadora*, *Paulo da Portaria*); e **a profissão de quem é da equipe técnica** (identity/1722: `app_user.profissao`, só para o cargo `equipe_tecnica`, gravada por quem administra a conta, a lista em `identity/profissao.regra.ts`) aparece no lugar de *Equipe técnica*: Assistente social, Psicóloga, Psicólogo, Psicopedagoga ou Psicopedagogo, escolhida por quem cadastra e nunca deduzida do nome. A `a-profissao-da-equipe-tecnica` (6 de 6). **Na conferência, por outra conta:** o `ensaio:uso` achou **a portaria abrindo nos Encontros**, e não no portão (a lista em ordem alfabética punha os Encontros na frente; hoje eles nunca são a tela de entrada, e a portaria tem as duas telas na barra, como a cozinha); e a revisão da 1721, provada como o papel da aplicação, achou **a conta desativada lendo o encontro, dando ciência e escrevendo adendo**, e **o aviso do próximo encontro consumido sem ninguém receber** quando quem registrou saiu (fechados na alignments/1723, com dois casos que reprovam sem ela). **E, pedido do dono no mesmo dia, quem acompanha a criança** (*fui delegar alguém para levar uma criança a uma atividade externa e apareceram a cozinha e a portaria*): a lista do responsável da Agenda tirava a cozinha desde a 0580, e a portaria, que veio na 160, nunca saiu; a mesma lista serve ao Dia (quem realizou, a quem delegar, quem substitui), e a designação da atividade e o acompanhante da internação aceitavam qualquer pessoa. Hoje a regra mora em `app_acompanha_crianca` (activities/1724), com o gatilho no acompanhante da internação (nursing/1725), o espelho em `identity/quem-acompanha.regra.ts` e a suíte `quem-acompanha-a-crianca`, que reprova sem as duas migrações. |
| 325 | **A escala de plantão é de quem cuida das crianças** (pedido do dono em 15/11: *também não controlamos a escala da cozinha ou da portaria; eles entram para ver só as partes deles, ou a equipe da casa e os líderes imprimem para eles*). A Escala oferecia toda conta ativa da casa para escalar, substituir e montar o rascunho do mês, a cozinha e a portaria incluídas. Hoje as três portas da escala recusam as duas no banco (identity/1726, pela mesma regra da 1724), a tela não as oferece e o protótipo recusa igual. A 323 e a 324 continuam reservadas para o ranking e o funcionário do mês. **A revisão à mão da 1726, em 15/11, achou mais três portas** (provadas como o papel da aplicação numa transação desfeita): a coordenação gravava a cozinha direto na `shift_assignment`, o *repetir o mês* copiava para o rascunho quem estava na escala quatro semanas antes, e publicar o rascunho a punha na escala; hoje um gatilho na própria tabela da escala e na do rascunho recusa a cozinha e a portaria em toda gravação e troca de pessoa, o repetir não as copia, e o rascunho antigo que ainda as tenha não publica e diz a frase (identity/1729). |
| 323 | **O ranking das casas e da equipe** (pedido e decisões do dono em 14/11). Para a Coordenação Geral e o Gestor Geral, a tela *Ranking das casas* põe as oito casas em ordem pela organização documental (PIA, reavaliação, receita e vacinação em dia, dossiê completo e ATAs fechadas sem pendência), pelo cuidado registrado (doses no horário, chamadas confirmadas, frequência escolar marcada, atendimentos técnicos e visitas por acolhido) e pelo uso do sistema (quem da equipe registrou e quantos registros por pessoa), com a nota de 0 a 100 de cada grupo e a geral, e o gasto com medicamento em total e por acolhido. Ao abrir uma casa, os indicadores e o que cada pessoa da equipe registrou no período, quem não registrou com zero. O banco devolve só contagens e recusa os outros cargos (`app_ranking_das_casas`, `app_ranking_das_pessoas`, `app_ve_o_ranking`, reports/1727); a nota e a ordem saem do `reports/ranking.regra.ts`, a mesma conta no servidor e no protótipo. Nenhuma criança aparece, nem contagem por criança, e o aviso *mede o que foi registrado, e não o cuidado* fica à vista. Abrir fica na auditoria (`painel.ranking`, `painel.ranking_pessoas`). |
| 324 | **O funcionário do mês** (pedido e decisões do dono em 14/11). Dois por mês, no alto da tela *Encontros de alinhamento*: o da casa, escolhido pela coordenação da casa entre quem trabalha nela (a cozinha e a portaria incluídas), e o da Fundação, escolhido pela Coordenação Geral, cada um com o porquê de pelo menos 20 letras. Escolhe-se o mês corrente ou o anterior, nunca a si mesma nem o Gestor Geral; a pessoa escolhida recebe o aviso no sino. Trocar é uma escolha nova com o motivo, e a de antes continua em *Os meses anteriores*. Leem o da casa quem trabalha nela, a Coordenação Geral e o Gestor Geral; o da Fundação, todas as contas ativas (o mais aberto que cabe no pedido, a conferir com o dono). Sem nota, ponto nem ordem entre pessoas. A aplicação não escreve na tabela (`staff_of_month`, `app_escolher_o_do_mes`, `app_escolhe_o_do_mes`, `app_le_o_do_mes`, alignments/1728); a regra do mês e dos mínimos mora em `alignments/funcionario-do-mes.regra.ts`. No protótipo, o da Fundação se escolhe entre a equipe da Casa 03 e quem atende todas as casas. |
| 326 | **O cadastro pergunta os documentos, e o perfil diz o que falta; e a conferência de cada setor** (pedidos do dono em 15/11: *volte a trabalhar no cadastro dos acolhidos, nos documentos e nos dados*, e *confira tudo o que fizemos desde a reunião no Pão, como usuário de cada setor*). O banco guardava o RG, o cartão SUS e a filiação desde a fase 235, mas o cadastro não perguntava: só entravam pela correção, com motivo, como se fossem erro. Hoje o cadastro pergunta os três, opcionais, e a raça/cor vem nas categorias do IBGE, autodeclarada (`people/dados-do-cadastro.regra.ts`, a mesma regra no servidor, na tela e no protótipo; people/1732). O cartão SUS guarda só os números e precisa ter 15. No perfil, a equipe técnica, a coordenação e o Gestor Geral veem *Para completar o cadastro de …*: os documentos obrigatórios do dossiê que faltam, a família, os cuidados essenciais, a escola e a equipe de referência, o RG e o cartão SUS, cada um com o botão do lugar de resolver; some quando não falta nada. **A conferência por setor** (as telas de cada cargo abertas no protótipo, 198 telas sem erro, e as regras provadas como o papel da aplicação) achou: o plano da Cozinha dizendo *chamada feita: comeram 2* com a chamada ainda aberta em 2 de 14 (hoje diz que está em andamento e quantas crianças foram conferidas, reports/1730); a Enfermagem e o Líder Noturno Geral, que alcançam a casa sem vínculo, sem ler o funcionário do mês dela (alignments/1731); e o *Abrir a equipe* do Ranking sem volta. |
| 327 | **Os três achados da revisão do banco que ficaram abertos na 322** (conferência de 01/12, a pedido do dono: *confira se completou tudo*). A revisão do `banco-de-dados` de 14/11 achou sete; a outra conta fechou a conta desativada e o aviso que se perdia (alignments/1723), e o relógio que qualquer conta da casa chama ficou anotado como regra do relógio inteiro. Ficavam três: **a `app_definir_profissao` mandava o valor direto ao UPDATE**, e um valor fora da lista caía no CHECK, que punha no erro e no log do banco a linha inteira da conta, com o e-mail e o começo do hash da senha (pela API não acontecia: o servidor filtra antes); hoje o valor é conferido antes e recusado como `profissao_invalida`, e ninguém diz a própria profissão (identity/1733); e **a coordenação da casa lia o encontro de alinhamento pelo cargo de hoje da pessoa**: quem foi coordenação e voltou a educador tinha abertos os encontros com a Coordenação Geral, e quem foi promovido sumia do histórico de quem lia; hoje a linha guarda o cargo do dia do encontro (`subject_role`, pelo cargo da época da 1620) e a leitura pergunta por ele (alignments/1734). **Medido:** a `o-encontro-de-alinhamento` e a `a-profissao-da-equipe-tecnica` com os casos novos, as conferências do banco, e a suíte inteira nas duas condições de relógio (1648 de 1648 nas duas). |
| 328 | **As revisões do banco e de segurança das fases 322 a 327** (pedido do dono em 01/12: *continue*, depois de conferir que tudo estava completo). As fases 323 a 326 tinham fechado sem as duas revisões. **A do banco provou, num banco à parte:** a coordenação trocava o acompanhante da internação para a cozinha por UPDATE, e a cozinha passava a ler a internação (o gatilho da 1725 só olhava a criação; hoje o papel da aplicação só muda o fim do acompanhamento, e o gatilho olha a troca, nursing/1735); o ex-acompanhante com a conta desativada lia a internação para sempre (1735); a escala aceitava gente de outra instituição, que entra na cobrança de relatos da casa, e a linha podia nascer com outro autor (identity/1736); e o Gestor Geral, a Enfermagem, o Líder Noturno Geral e a TI liam a escala, a auditoria, as linhas da ATA, as mudanças de restrição do remédio e os marcos de vida de outra instituição (1736 a 1739: as casas da própria instituição no lugar do `THEN true`). **A de segurança** achou o cadastro devolvendo 500 a um pedido malformado (hoje a frase), a correção pelo papel sem a regra da 326, a raça mostrada como código e o porquê do funcionário do mês sem aviso para não citar criança (hoje a folha avisa); o resto é escolha do dono e do DPO (PARA-A-REUNIAO F50, C11 e C12). **A suíte achou um defeito meu na 1736:** o gatilho da escala também guarda o rascunho do mês, que não tem a coluna da casa, e todo rascunho dava erro; a casa do rascunho sai do próprio rascunho (identity/1740). E o `ensaio:vazio` achou o perfil dizendo *0 conquistas* antes de a lista chegar (consertado). **Medido:** a `o-que-a-revisao-de-01-12-fechou` (4 de 4; a escala com a pessoa de fora e a leitura do gestor de outra instituição provadas com as regras de antes, fora do Jest), a `cadastro` com os pedidos malformados, a suíte inteira nas duas condições de relógio (1652 de 1652 nas duas), o `ensaio:vazio` (nove cargos, um achado, consertado e conferido) e a Casa 03 em trinta dias contra o servidor de verdade antes da fase, sem achado. |
| 329 | **A revisão geral** (pedido do dono em 01/12: *veja se algo está dando errado e pondere o que podemos melhorar em cada lugar*; relato em `docs/historico/revisao-geral-01-12.md`). As varreduras acharam três rotas sem teste (o vocabulário dos encontros e tirar a foto da criança e do familiar; hoje com teste) e nenhuma coluna sem saída. **O `ensaio:acolhe` achou a Acolhe+AI recusando a Coordenação Geral que pedia o Ranking das casas**, e com isso o defeito maior: desde a 323 o ranking ordena casas e pessoas, e a página *O que cada setor enxerga*, a Acolhe+AI e as instruções do modelo diziam que nenhuma lista sai ordenada por total (hoje dizem onde ele existe e para quem; comparar crianças continua recusado). **A revisão de cuidado** achou a hora do Painel do plantão sem o fuso (a janta das 18h30 às 21h30 num aparelho em UTC), o prazo de revisão da saída um dia antes (a coluna `date` lida como meia-noite de Greenwich), o cartão *Para completar o cadastro* dizendo que falta o PIA ao lado do PIA em vigor e o cartão SUS duas vezes, o encontro de exemplo do protótipo comparando colegas, o *nome a cobrar* da ATA, a filiação pedindo *a mãe e o pai*, e o visitante ainda dentro fora do combinado com a pílula de quem está no horário; consertados. O resto pede escolha (PARA-A-REUNIAO F51). **E o de acessibilidade** acusou uma vez um contraste que não voltou: media no meio da animação de entrada, e passou a rodar com Reduzir movimento. **A revisão dos documentos contra o código achou** a regra das datas do cadastro fora da correção (o nascimento no futuro entrava pelo *Corrigir o cadastro*; hoje a mesma regra no servidor, na tela e no protótipo, com um caso novo na `corrigir-cadastro` que recusa o futuro e o 31 de fevereiro), a frase do ranking ainda no Guia e no Painel, e itens já resolvidos que a pauta dava como abertos (o e-mail, a A16, o plano de 06/11); o que a IA decidiu sem pôr na pauta foi para a F52. **Medido, sobre o código final:** a suíte inteira nas DUAS condições de relógio (1655 de 1655 nas duas); o `ensaio:uso` (952 cobranças, sem reprovação; ele achou o *nome a cobrar* que ficou na Passagem, partido em duas linhas do código, e a última mudança, só essa frase, veio depois das duas suítes e passou pelos `tsc`, pelas conferências que leem a tela e por ele); o do celular (410 telas, sem achado); o `ensaio:por-cima` da portaria, da coordenação e do Líder Diurno (1810 telas e abas, catorze aparelhos, sem achado); e o de acessibilidade nos temas claro e azul (416 telas, nenhuma violação). **Não rodou:** o `ensaio:acolhe` depois do conserto (a frase nova se prova pela suíte), o `ensaio:cabe`, o `ensaio:vazio` e a simulação contra o servidor. |
| 330 | **As correções da revisão de 01/12** (pedido do dono em 01/12: *faça as correções*). **O ranking:** a ocorrência saiu do *uso do sistema* e entraram a passagem assinada, a criança marcada na chamada e a atividade concluída (reports/1741, reescrita pelo catálogo); abrir o registro de cada pessoa passou a POST com a finalidade escrita, na auditoria, como o Trabalho da equipe, e saiu do que a Acolhe+AI lê sozinha. **O funcionário do mês:** quem foi trocada é avisada, o histórico e o motivo da troca ficam com quem escolhe e com a gestão, o resto da casa vê quem vale no mês, e o Gestor Geral o lê no Ranking. **Os encontros:** a pessoa responde depois, como adendo com o nome dela (alignments/1742), a folha avisa para não citar criança, e o próximo encontro de quem saiu vai à coordenação da casa (1743). **O relatório de visitas em Word** leva a convivência familiar do período. **A Chamada** diz quantas pessoas a casa prevê. **O motivo da substituição** fica com quem decide e quem pediu. **À noite**, o Dia mostra primeiro o que passou da hora e ainda espera alguém, e a Portaria diz numa linha que ninguém está combinado. **O familiar no gênero** (avó, avô, tia, tio, irmã, irmão; people/1744, `vinculo.regra.ts`), com os neutros de antes aceitos. **O que não se aplica no cadastro**, com o porquê e quem disse (`cadastro_nao_se_aplica`, people/1745). **Ficou na pauta (F51):** a nota do ranking e as outras escolhas dele, a quem ligar à noite, o protocolo de fuga, quem declara a raça/cor, *Genitora* e o choro registrado como desorganização. |
| 331 | **As dez telas que faltavam, e a segurança das 329 e 330** (pedido do dono em 01/12: *continue as revistas no que faltou*; relato na seção 5 de `docs/historico/revisao-geral-01-12.md`). **A lista de destino da transferência saía em branco e com a própria casa** (a tela lia `code` e `name`), a recusa aparecia cinza (o banco grava `devolvida`) e o cancelamento ficava mudo; **o *Gerar relatório* dos Acompanhamentos não funcionava no sistema de verdade** (a lista e o relatório da casa iam sem a casa, e o protótipo aceitava), e o *Revisar e aprovar* aprovava sem mostrar o texto; o *Mês passado* da Escala mostrava dois meses, e de madrugada ela abria na noite que ainda vai começar; a internação ganhou *desde quando* e *quando terminou*, conferidos no servidor; o Cofre escrevia uma finalidade que ninguém escreveu; o histórico da Rotina traz o molde de cada versão; a finalidade do Ranking vai à coluna dela na auditoria, com teto, e o dia que não existe deixou de dar 500; a nota da decisão da substituição fica com quem lê o motivo; a resposta ao encontro de quem saiu chega à coordenação, o aviso que não foi entregue volta a esperar, e só quem roda o relógio pergunta pelos próximos encontros (alignments/1750); **a revisão do banco achou o encontro de uma coordenação, de quem saiu, indo à colega da casa, que não o lê** (vinha da 1746): vai à Coordenação Geral (alignments/1751); textos e cores de estado exagerados. O que pede escolha está no PARA-A-REUNIAO F53 e C13 |
| 332 | **A Acolhe+AI e o que ainda não procuramos** (pedido do dono em 01/12; relato em `docs/historico/a-acolhe-e-o-que-nao-procuramos-02-12.md`, pauta F54; sem mudança nas telas). **O 1.0 começa sem o modelo, e sem ele a Acolhe+AI não lê dado nenhum**: o `acolhe-guia.ts` não faz pedido ao servidor, e *tem dose atrasada?* leva à tela; e **o que ela não entende no 1.0 não chega a ninguém**, porque no modo guia a conversa fica na tela. O caminho proposto, em ordem: as respostas que leem sem modelo, o *por que não consigo*, o não entendido chegando à equipe, o passo a passo na tela, o aviso da criança citada no registro de outra, e as propostas novas com o modelo. **O que não tínhamos procurado:** o tablet da casa sem bloqueio por tempo parado (sessão de 14 horas), o teclado sem o atalho *Ir para o conteúdo* (cinquenta Tabs; o anel de foco aparece em todos), o log no caminho do erro (o do caminho sem erro saiu limpo), o fuso `-03:00` escrito em 84 lugares, o peso no celular e a impressão pela tela. **E o conserto da 331 provado contra o servidor de verdade**: o `ensaio-servidor` gera o relatório de uma criança e o da casa pelos Acompanhamentos e confere o destino da Transferência, e a Casa 03 em trinta dias passou sem achado |
| 333 | **A Acolhe+AI responde lendo o sistema, sem modelo** (pedido do dono em 02/12: *faz tudo o que apontou*; o primeiro passo do caminho da 332, pauta F54a). Sete perguntas de todo dia se respondem pelas rotas que as telas já usam e com a sessão de quem pergunta (`frontend/src/acolhe-que-le.ts`, ligado no `pelosGuias` do `acolhe.tsx`): quem está na casa e quem está fora (internação e convivência com a família), as doses que passaram da hora sem confirmação e as da próxima hora, o que está pendente no turno (a mesma regra do Dia, `FINALIZADOS_DO_DIA`, agora num lugar só), quem está de plantão (a escala do turno; antes das 08h, a noite que começou ontem), as alergias, intolerâncias e restrições de uma criança e os próximos compromissos dela. A frase diz o que está registrado, com o nome da criança, e põe o botão da primeira tela que o cargo abre (a educadora não tem a Saúde: a dose leva ao Dia); sem a tela, ou com o pedido de registrar (*cadastrar a alergia da Alice*), o caminho de sempre segue. Quem é de outra casa ouve a recusa, nunca um vazio. Três frases prontas novas nas boas-vindas. **Achado de passagem:** *oi, bom dia* abria O Dia da Casa pela palavra (consertado no `OI` do `acolhe-guia.ts`). A suíte `a-acolhe-le-o-sistema` passa as respostas do servidor de verdade pela regra e confere cada nome, dose e alergia, e a recusa de quem é de fora |
| 334 | **Por que não consigo, e o que ela não entende chega à equipe** (o mesmo pedido de 02/12; pauta F54b e F54e). *Por que não consigo abrir o cofre?* responde pela MESMA regra do menu e do servidor (`identity/alcance.ts`, lida por `frontend/src/acolhe-por-que.ts`): quem já abre a tela recebe o link e a regra do servidor para o cargo; quem não abre, os cargos que abrem e a quem pedir (a coordenação da casa, ou a Coordenação Geral para quem já é coordenação); nunca diz que o cargo deveria ter. Vem antes do rascunho de relato, e só o cuidado vem antes dela. **O pedido que ela não entendeu** (o *Esse pedido eu não reconheci* e o *Não achei essa tela*, marcados `naoEntendi` no `acolhe-guia.ts`) vira o cartão de sugestão que já existia, com o texto sem os nomes das crianças da casa (`pedidoSemNomes`), e só vai com o Confirmar. A contagem dos não entendidos por tela, sem o texto, continua na pauta (F54b, o DPO). Suíte `a-acolhe-diz-por-que` |
| 335 | **A tela parada se trava, e o teclado pula para o conteúdo** (o mesmo pedido de 02/12; o que ainda não procurávamos, relato da 332, pauta F54d). O tablet é da casa e a sessão dura até 14 horas: depois de quinze minutos sem toque nem tecla (`MINUTOS_PARADO`, em `frontend/src/tempo-parado.regra.ts`, até a Fundação dizer o tempo), a tela se cobre e pede a senha de quem está entrado pelo `/auth/reauth`, a mesma conferência do cofre, com o mesmo limite de tentativas (`TravaPorTempoParado`, `tempo-parado.tsx`). A tela de baixo continua montada, com o que estava escrito; quem não é a pessoa toca em *Não sou*, que é o Sair de sempre. A aba escondida confere pelo instante ao voltar. Sob os ensaios a trava fica desligada, e o `ensaio:uso` a liga com três segundos. **E o atalho *Ir para o conteúdo*** é o primeiro Tab da tela (WCAG 2.4.1; eram cinquenta até a tela). A Acolhe+AI explica a trava pelo mesmo número. Suíte `a-tela-parada-e-o-teclado` |
| 336 | **A criança citada no registro de outra** (o mesmo pedido de 02/12; pauta F54c). O que se escreve no perfil de uma criança é dela, e quem lê o perfil (a técnica, o relatório ao Juízo) não deve saber da outra: com o perfil aberto (`data-crianca-aberta` no topo do perfil), o texto longo que cita o nome de outra criança da casa ganha, embaixo do campo, a sugestão de escrever *outro acolhido* e de registrar o que é da outra no perfil dela. A regra mora em `frontend/src/crianca-citada.ts` (só o nome escrito como nome, com maiúscula: *vitória* no meio da frase não é a Vitória) e o aviso no `CuidadoComAsPalavras`, ao lado da sugestão das palavras que rotulam, com o mesmo Entendi. Só aviso: não bloqueia, não troca o texto e nada fica guardado. A lista das crianças é a da casa aberta, lida uma vez. Suíte `a-crianca-citada-no-registro-de-outra` |
| 337 | **A Acolhe+AI mostra o caminho, e não aperta** (o mesmo pedido de 02/12; pauta F54e, o último passo do caminho da 332). *"Me mostra como registrar uma visita"*, *"como faço para marcar um compromisso?"*, *"como escrevo na ATA?"*: ela leva à tela (ou ao perfil da criança nomeada) e acende o botão de cada passo, a aba, o dossiê, o formulário, um de cada vez, e espera a pessoa tocar. Não aperta nada: a tela só observa o toque (`mostrarEEsperar` no `acolhe.tsx`), e o Parar apaga o botão aceso. A procura é a mesma do *quero marcar um compromisso* (as marcas `data-acolhe-abre`, `data-acolhe-entra` e as abas), sem olhar aba por aba nem entrar nos registros; no perfil, a aba vem da mesma lista do assunto (`ABA_DO_ASSUNTO`), e os papéis da criança vão pelo dossiê. Como ela só acende, o fim do caminho pode ser um botão sem a marca de formulário (o *Registrar entrada* da Portaria, o *Anexar* do dossiê), e a frase avisa que ele pode gravar na hora; ele só se acende quando diz o verbo e o assunto do pedido (`botaoServeAoPedido`): *Registrar a saída* e *Ver as visitas* nunca ensinam a registrar uma visita. Escrever é num campo, e ela acende o campo; o atalho *Escrever na ATA* ganhou a marca `data-acolhe-leva`, de passo do caminho. A regra mora em `frontend/src/acolhe-passo-a-passo.ts`. **De passagem, um defeito de antes:** o `telaAtual` da Acolhe+AI é o título da tela, e duas comparações o tratavam como chave: o pedido sem nome de tela (*"quero registrar um complemento"*) nunca achava a tela em que a pessoa estava, e a sugestão do não entendido (334) saía sem o nome da tela. **E o que a conferência contra o servidor achou:** depois do Parar, no modo sem modelo, a marca de parar ficava de pé e a próxima ação na tela era recusada (*a pessoa pediu para parar*): o rascunho não chegava à linha da ATA; hoje pedido novo e o *Levar para a tela* começam sem ela. O `ensaio-servidor` passou a fazer à Acolhe+AI as perguntas que leem, o *por que não consigo* e o passo a passo, em cada conta. Suíte `a-acolhe-mostra-o-caminho` |
| 338 | **O log não guarda o que a pessoa escreveu** (o item 3 do relato da 332). A regra do §5, *log nunca copia conteúdo sensível*, só tinha teste no envio do e-mail, e a simulação contra o servidor só passou pelo caminho sem erro. Medido passando um nome e um CPF fictícios em cada campo, na consulta e no lugar dos identificadores, por todas as 238 rotas de escrita: **24 deixavam os dois no log do servidor**, porque o filtro das falhas anotava o endereço com a consulta inteira e a mensagem do banco, que repete o valor que recusa (*invalid input syntax for type uuid: "…"*). Hoje o que vai ao log passa pelo `kernel/common/sem-conteudo-no-log.ts`: o caminho com as chaves da consulta e sem os valores, sem o trecho que traz texto escrito, e a mensagem do banco com o tipo, a regra e o nome da restrição, sem o valor; a recusa escrita numa função guarda só a etiqueta; e o CPF sai de qualquer lugar. O barramento, a linha do dia e o relógio passam pela mesma regra. E três rotas que levavam o identificador ao banco sem conferir o formato (desmarcar e remarcar o compromisso, a cor da linha) passaram a conferir na porta. Suíte `zz-c-o-log-nao-guarda-o-que-a-pessoa-escreveu`, que roda depois das sondagens; a descoberta das rotas de escrita passou para `test/setup/as-rotas-de-escrita.ts`, lida também pela sondagem de escrita |
| 339 | **O fuso num lugar só** (o item 4 do relato da 332). O `-03:00` estava escrito à mão 101 vezes em 19 arquivos, no servidor (relatórios, a escala, as folhas), nas telas (a hora digitada na Portaria, na internação e na ocorrência) e no protótipo: hoje é verdade, e se o horário de verão voltar por decreto cada um erraria uma hora. E das doze caixas de data e hora, cinco liam a hora pelo fuso do aparelho (o episódio da ATA, a urgência do Dia, a passagem, a consulta de saúde e a saída com a família) e as outras pelo `-03:00`: no tablet da casa dava o mesmo, no aparelho com o fuso trocado a hora ia errada. Hoje a conta mora no `kernel/common/tempo.ts`, medida pelo fuso, como o começo do dia já era: `isoNaInstituicao` (o dia e a hora de Porto Alegre, com o deslocamento daquele dia), `isoDoCampo` (o que a pessoa digitou) e `campoDoInstante` (o que a caixa mostra), lidos pelo servidor, pela tela e pelo protótipo. A suíte `o-fuso-num-lugar-so` prova a conta num dia de horário de verão (1º de dezembro de 2018, -02:00, onde o `-03:00` erraria uma hora), e reprova o deslocamento escrito à mão no sistema, a caixa de data e hora sem o `isoDoCampo` e a tela que pergunta o fuso ao aparelho. As suítes e a simulação seguem com datas fixas de 2026 escritas com `-03:00`: ali é o dado do teste |
| 340 | **A tela no papel** (o item 6 do relato da 332). Os documentos saem pelo Word, e ninguém tinha olhado o que sai quando alguém imprime a tela pelo navegador. Medido imprimindo em A4 o Dia, os Acolhidos, o perfil, a ATA, a Escala e uma folha aberta: a barra das abas, fixa, saía em cima do conteúdo no pé de cada página, o botão da Acolhe+AI cobria o texto, o Ver como e os botões do topo iam junto, e com o tema escuro a letra clara saía em papel branco (o navegador não imprime o fundo), com os nomes das crianças em cinza-claro. **E com a tela travada por tempo parado (fase 335), o papel levava tudo o que a trava esconde, inclusive o que a educadora tinha deixado escrito.** Hoje o bloco *A tela no papel* do `styles.css` tira a moldura, não parte o cartão entre páginas, imprime a folha aberta no lugar da tela e, com a trava, só a trava; e enquanto o navegador imprime vale o tema claro (`imprimirNoClaro`, no `tema.ts`, pelo `beforeprint` e o `afterprint`). A suíte `a-tela-no-papel` lê os dois, e o `ensaio:uso` imprime de verdade com o tema escuro e com a tela travada. **Para a Fundação e o DPO** (PARA-A-REUNIAO F55): imprimir a tela não passa pela finalidade nem pela auditoria do Word |
| 341 | **A nota sem erro** (a conferência do financeiro pedida em 02/12: *é muito importante e não pode ter nenhum erro*). Na nota de compra de remédio, a única porta de dinheiro do sistema: **a folha lia *45.90* como R$ 4.590,00** (tirava todo ponto), ***R$ 45,90* virava nota sem valor** e **a quantidade *2,5* tirava o item da nota**, sem aviso; **o CNPJ com letras, que a Receita dá desde julho de 2026, era recusado** como *não confere*; **a nota 000.123 e a nota 123 do mesmo fornecedor entravam as duas** e o gasto contava a mesma nota duas vezes; a data no futuro passava; e **o gasto do mês somava só as notas com valor sem dizer no papel** quantas ficavam de fora. No protótipo, **a lista das notas ignorava o período** e o Word não tinha o gasto nem os itens. Hoje o dinheiro digitado é lido por uma regra só (`kernel/common/dinheiro.regra.ts`, servidor, tela, protótipo e suíte), que mostra o valor lido abaixo do campo e devolve como frase o que não dá para ler com certeza (*1.234* sem vírgula); o CNPJ segue a conta da Receita com letras (`kernel/common/cnpj.ts`); o número da nota se compara sem o *Nº*, os pontos e os zeros à esquerda, na trava e no índice único (`app_numero_da_nota`, medications/1752); a data no futuro é recusada no servidor e no banco; a folha diz o que falta acima do *Registrar*; e a lista e o Word dizem as notas sem valor, a soma dos itens ao lado do total e o valor de cada item. Suíte `a-nota-sem-erro` e bloco no `ensaio:uso`. **Decidido em 02/12, para as fases seguintes:** completar e corrigir a nota com o motivo (342), a chave do DANFE e o aviso da nota noutra casa (342), e as notas de toda a casa por tipo, com o gasto total de cada casa e a prestação do mês em ordem (343) |
| 342 | **A nota que se completa, se corrige e se retira** (decidido pelo dono em 02/12: *quero que seja possível alterar, remover e adicionar novos custos*, e *quantas fotos quiserem das notas e comprovantes e DACTEs ou DANFEs*). Até aqui, lançada, a nota não mudava mais: o valor que faltou ficava faltando, **o papel não se juntava depois, apesar de a tela dizer que sim**, o valor errado ficava errado na prestação e **a nota lançada por engano somava para sempre**. Hoje, pelo cartão da nota (`frontend/src/notas-da-casa.tsx`, que a Saúde usa e o Financeiro vai usar): o que estava em branco se **completa** sem motivo, e o que tinha valor se **corrige** com o motivo, com o antes guardado (`medication_purchase_change`; o item trocado fica, marcado); a nota se **retira** com o motivo, sai das somas da lista, do Word, das métricas e do ranking, e continua na lista, e se **devolve** com o motivo; **os papéis entram quantos forem**, a nota, o DANFE, o DACTE e o comprovante, no lançamento ou depois (`medication_purchase_document`), e o papel posto por engano se **tira** com o motivo, e o arquivo fica; a **chave de acesso** do DANFE é conferida pelo dígito (`kernel/common/chave-da-nota.regra.ts`; o exemplo do manual da NF-e confere) e completa o CNPJ e o número; e **a mesma nota noutra casa** avisa sem dizer nada da outra casa e entra quando quem lança confirma que a compra foi dividida. medications/1753; suíte `a-nota-que-se-completa` e bloco no `ensaio:uso` |
| 343 | **O financeiro da casa** (decidido pelo dono em 02/12: *o gasto não é por criança, é a soma de todo o coletivo da casa, remédios, compras, reparos, despensa e tudo mais; queremos é saber o valor de cada casa*, os oito tipos *e mais opções para a técnica e a coordenação, cada um com sua realidade*, e o fechamento mensal *nas datas que cada casa quiser*). Até aqui, o único dinheiro do sistema era a nota de remédio, lançada na Saúde. Hoje o menu **Financeiro**, próprio na Gestão depois de As casas e de Equipe (`screens/Financeiro.tsx`), para a técnica, o Líder Diurno, a coordenação e o Gestor Geral, mostra o período de prestação, o gasto da casa por tipo (tocar no tipo filtra as notas), o que está a conferir (sem valor, sem nota ou DANFE, sem comprovante, soma diferente, retiradas) e as notas, pelo mesmo cartão da Saúde; a nota tem o **tipo** (os oito da Fundação e os que a técnica e a coordenação criam, `house_expense_kind`); a coordenação escolhe o **dia do fechamento** (`house_closing_day`), **fecha o período** com o resumo daquele instante e o **reabre com o motivo** (`house_closing`); fechado, nada entra nem muda nele, por nenhum caminho (o gatilho `app_trava_da_nota` na nota, nos itens e nos papéis), e o mesmo gatilho deixa à Enfermagem e ao Gestor Geral só a nota de remédio. **O ranking passa a pôr as casas em ordem pelo gasto da casa**, sem dividir por acolhido, e as métricas somam as notas de todo tipo. medications/1754; suíte `o-financeiro-da-casa` e bloco no `ensaio:uso` |
| 344 | **A prestação do mês** (pedido do dono em 02/12: *a prestação do mês num documento só, com as notas ou DANFEs e os comprovantes digitalizados, em ordem*, em Word, PDF e Excel, timbrados). No Financeiro, **Baixar a prestação** (`FolhaPrestacao` em `screens/Financeiro.tsx`), para quem abre o Financeiro, com o formato e a finalidade, e a saída registrada na auditoria como toda exportação; a folha (`medications/prestacao-folha.ts`) traz a identificação do período e se ele está fechado, o gasto por tipo, o que está a conferir, as notas em ordem, as retiradas à parte e, no Word e no PDF, **os papéis de cada nota na mesma ordem**, com legenda (a foto inteira, e o PDF escaneado com as páginas desenhadas); o Excel tem os mesmos quadros com o valor como número. **O PDF e o Excel saem sem biblioteca** (`kernel/documentos/pdf-da-folha.ts`, `xlsx-da-folha.ts`), os mesmos no servidor e no protótipo. **E todo Word, do servidor e do protótipo, passa a ter a largura de cada coluna pelo texto** (`larguraDasColunas`, a conta do PDF), com a margem da célula do PDF e a letra do quadro em 9 pt: com as colunas iguais, a data, o valor e a palavra se partiam no meio (*01/12/202 6*, *R$ 412,3 7*). Rota `POST /medications/financeiro/prestacao`; suíte `a-prestacao-do-mes` e bloco no `ensaio:uso` |
| 354 | **A portaria das oito casas** (pedido do dono em 05/12: *a portaria é uma só para todas as casas, então pinta e coloca o nome de cada casa; métricas de qual casa tem mais visita, observações, tempo de visita e controle da quantidade de visitas por hora; uma tela bem bonita*; decidido no mesmo dia: com a hora cheia a casa é avisada e a pessoa aguarda, a casa libera ou não e a portaria registra se entrou; o limite é do Gestor Geral e da Subgerência; as métricas são da portaria, da coordenação e da gestão). A portaria passa a registrar visita em toda casa da instituição (`app_registra_visita` redefinida, people/1760); a criança de lá continua fora do alcance dela. **O limite por hora** (`house_visit_limit`, só cresce, pela `app_definir_limite_de_visitas`) vale para a hora do relógio da instituição e trava a entrada com `pg_advisory_xact_lock` por casa (`hora_cheia`). **A espera** (`visit_wait`, pela `app_visita_aguardar`, `app_visita_decidir` e `app_visita_desfecho`): a equipe da casa (educador, líderes, técnica e coordenação; `portao-das-casas.regra.ts`) é avisada no sino e libera ou não, com o motivo obrigatório para não liberar; quem registrou a espera recebe a resposta; liberada, a entrada nasce pela espera mesmo com a hora cheia. **As métricas por casa** (`app_metricas_das_visitas`, `app_visitas_por_horario`): visitas, tempo médio e mais longo, hora de pico, observações, exceções e esperas, nunca por criança. A tela (`portao-das-casas.tsx`): a faixa das casas com a cor de cada unidade e o nome escrito (`cores-das-unidades.ts`, sem verde, vermelho nem amarelo), Aguardando a casa, as visitas de hoje com a duração e as observações, a saída com observação, e a aba Métricas com barras e colunas na cor da casa e o editor do limite. Rotas `GET /people/portaria/casas`, `esperas`, `visitas-do-dia` e `metricas`, `POST /people/portaria/esperas`, `esperas/:id/decisao`, `esperas/:id/desfecho` e `limite`. Suíte `a-portaria-das-oito-casas` (9 casos) |
| 356 | **Quem não entra, na portaria das oito casas** (escolhido pelo dono em 06/12, entre as melhorias ponderadas no mesmo dia; era o F19 da pauta). No cartão do familiar, na aba Família e visitas do perfil, a equipe técnica e a coordenação marcam que a pessoa **não pode entrar**, com o motivo (de 10 a 500 caracteres) e, se houver, até quando; encerrar também pede o motivo, e nada se apaga (`contact_bar`, um aberto por contato; o vencido deixa de valer sozinho). **A portaria vê, por casa, só o nome, a foto e até quando** (`app_quem_nao_entra`, `GET /people/portaria/quem-nao-entra`), sem a criança e sem o motivo, e não vai à folha impressa; procurar o nome avisa na hora. A pessoa sai da lista de quem pode entrar (`app_portaria_da_casa`), a foto continua conferível no portão (`app_foto_do_visitante`), e **um gatilho na `visit` e na `visit_wait` recusa a entrada e a espera por qualquer caminho, inclusive a exceção da casa** (`nao_pode_entrar`, 403). No perfil, quem lê os contatos vê a marca; o motivo, só a técnica, a coordenação e a gestão (`app_impedimentos_da_crianca`). A auditoria leva a casa e o contato, nunca o motivo. A aplicação não lê nem escreve a tabela. **Para o DPO:** nome e foto de quem não é acolhido, à vista da portaria (PARA-A-REUNIAO F19). **As revisões do banco e de segurança** acharam, e a 1762 fecha antes de fechar a fase: a folha em papel da guarita listava o impedido como autorizado, com a criança; quem era impedido com a visita aberta sumia do portão sem saída para registrar (hoje fica até a saída, marcado); a mesma pessoa entrava pelo contato do irmão (o impedimento vale também pelo CPF, na mesma casa); a espera aberta continuava (fecha como *foi embora*); o CPF inteiro abria para quem não entra; as visitas de outro dia ligavam o impedido à criança (para a portaria, a linha sai sem a criança); o motivo ia à Acolhe+AI (fica *reservado*, pela rota e pela tela, `data-acolhe-nao-le`); a lista da guarita ficava à vista da fila (nasce recolhida e abre pela busca); as duas ações novas fora do vocabulário da auditoria. people/1762; suíte `quem-nao-entra` (10 casos) |
| 357 | **A folha da noite** (escolhida pelo dono em 06/12; decidido no mesmo dia: quem escreve é a equipe técnica e a coordenação da casa, e a Subgerência, e o conteúdo é livre, sem lista fixa do sistema). No Dia da Casa, cada casa tem a sua folha com **os telefones** (de quem, o número e uma observação) e **o que fazer em cada situação** (a situação e o texto). À noite ela vem aberta no alto, logo depois do que mudou, e o número se liga com um toque (`tel:`); de dia, numa linha depois do Foi à aula. **Ver e imprimir** abre a folha inteira, com quem escreveu e quando, e o Imprimir leva só a folha ao papel (a regra da 340, sem os botões). Escrever abre a folha com as linhas de telefone e de orientação, com Acrescentar e Tirar e o que falta acima do botão; **cada gravação é uma versão nova**, vale a mais nova e nada se apaga (`house_night_sheet`). Toda a equipe que alcança a casa lê (`app_folha_da_noite`, `GET /houses/:id/folha-da-noite`); grava só técnica e coordenação ativas na casa (`app_gravar_folha_da_noite`, `POST`, com `@OGestorSoLe()`), que confere cada campo e o tipo de cada um; a regra dos cargos e dos limites mora em `houses/folha-da-noite.regra.ts`, lida pelo servidor, pela tela e pelo protótipo. A auditoria (`house.folha_da_noite`) leva a casa e as contagens, nunca os números nem os textos. A aplicação não lê nem escreve a tabela. No protótipo, cada casa nasce com uma folha escrita pela coordenação, com os números de serviço público de verdade e os da casa de mentira. **As revisões do banco e de segurança** acharam, e a 1763 fecha antes de fechar a fase: a folha cheia com acento passava na regra e o banco a recusava com 500 e o texto no log (hoje o teto é de 200000 bytes, conferido na regra e na função, com frase); duas pessoas gravando juntas, a segunda apagava a primeira sem saber (hoje a gravação leva a versão aberta, trava a casa e recusa com 409); nada impedia uma função futura de reescrever versões (gatilho); o número com ramal virava um `tel:` colado (`numeroParaLigar`); o papel não dizia de qual casa era; a folha não avisava que vai para a parede (hoje pede para não escrever nome de criança, diagnóstico nem remédio, e preferir o número do plantão ao celular pessoal); e, de antes desta fase, **a marca d'água saía do papel sempre que uma folha estava aberta** (a regra da 340 a escondia junto com a tela). **Para o DPO e o dono** (PARA-A-REUNIAO C14): a portaria da noite não lê a folha; o suporte técnico lê; quanto tempo guardar o celular pessoal nas versões; o texto indo ao modelo da Acolhe+AI; e a folha que some sem sinal. **Achado pelo `ensaio:uso`:** com o cartão no Dia, *faz um relatório completo da Alice* pedia licença para mexer na tela, porque o relatório que a Acolhe+AI faz no chat ainda procurava botão na tela (hoje não procura, `acolhe.tsx`). **Depois do fechamento**, sem achado: o do celular (420 telas), o de acessibilidade (1491 telas), o `ensaio:acolhe` nos nove cargos, o `ensaio:cabe` a 360, 390 e 1366 px e a Casa 03 em trinta dias contra o servidor (doze contas, 378 telas; na API, só a recusa conhecida das vagas; a Acolhe+AI com o modelo, toda verde). identity/1763; suíte `a-folha-da-noite` (13 casos) |
| 358 | **A linha da ATA e a ocorrência guardadas sem sinal** (escolhida pelo dono em 06/12, item 3 das melhorias; *técnica: a ordem com que chegam e a ocorrência grave que avisa atrasada*). Da 267 à 357, sem internet, as duas diziam *NÃO foi salvo*; agora vão à fila do aparelho, como a chamada e a passagem (`ata.note` e `incident.open` em `tipos-offline.ts`, `shifts.offline.ts` e `incidents.offline.ts`). **A linha** fica na ATA como *Guardada neste aparelho*, com a hora em que foi escrita, sobe quando o sinal volta e a ATA se relê; a ATA se ordena pela hora do fato, e quem lê vê *escrita sem internet, chegou às …* quando ela chegou mais de dez minutos depois (`ata_note.offline`). A linha com foto não vai à fila: sem sinal, a tela diz como guardar só o texto. **A ocorrência** guardada sobe com a hora do fato, e o aviso à equipe diz que ela chegou depois; a grave pede, na hora, para ligar para a liderança ou a coordenação, com a folha da noite. **O mesmo identificador** vai no pedido e na fila (`clientOpId`): a resposta que não chega não grava duas vezes. **Achados no caminho:** o servidor aceitava linha nova na ATA fechada (a tela escondia o campo; hoje a rota recusa com o caminho do adendo) e a hora da linha vinda no corpo sem limite nenhum (hoje nem no futuro nem de mais de 72 horas, no servidor e no banco, `trg_hora_da_linha`). **As revisões do banco e de segurança** acharam, e a fase fecha: a ATA que fechava entre a conferência e a gravação ainda recebia a linha (gatilho `trg_linha_na_ata_fechada`, 1765); o identificador era único na instituição, e o de outra pessoa fazia a linha ou a ocorrência sumir como *já registrada* (hoje é único por quem escreveu, 1765 e 1766); o reenvio da ocorrência que gravou e caiu antes de avisar não avisava mais (hoje republica o escalonamento, que é um por nível); o Gestor Geral escrevia na ATA pela fila; a rota deixava marcar a linha como escrita sem sinal; a ocorrência guardada não tinha limite de antiguidade; a aplicação escrevia a hora em que a linha chegou; e **a fala espontânea e os sinais da ocorrência, o relato da categoria restrita e o texto da linha restrita ficavam para sempre na cópia da fila e no conflito**, que o Gestor Geral lê, junto com o código do aparelho (`semOProtegido`, no `sync.service.ts`); e a tela da Sincronização dizia trocadas a versão do aparelho e a do servidor. **Achado pelo `ensaio:uso`, rodado de noite pela primeira vez desde a 357:** a folha da noite aberta ocupava 716 px no celular do educador e empurrava a primeira tarefa do dia para 1802 px; hoje ela fica recolhida numa linha também à noite, com o botão de ligar para o primeiro telefone, e o aviso Passou da hora mostra três itens e diz quantos mais em Pendentes; a primeira tarefa está a 1145 px. **Para o DPO** (PARA-A-REUNIAO C15): quanto tempo o aparelho guarda o registro esperando sinal e o que fazer ao sair com registro guardado, e se a fala espontânea pode esperar sem cifra no celular pessoal. shifts/1764 e 1765, incidents/1766; suíte `a-linha-e-a-ocorrencia-sem-sinal` (10 casos) |
| 359 | **O Painel das unidades com cara de painel** (pedido de 06/12, a partir de um painel de exemplo que o dono achou bonito e profissional; *continue*): no alto, o número grande dos acolhidos agora com as vagas livres e as fichas das entradas, das transferências, dos acompanhamentos e das cópias que falharam (em amarelo, com o desenho e a palavra, quando pede atenção); a ocupação de cada casa em barras, na ordem do código e contra as vagas dela, que abrem a casa ao toque; e os seis meses da casa aberta em colunas (entradas, saídas e ATAs fechadas), pela mesma rota do quadro do mês, sem rota nova. Cada gráfico tem *Ver em tabela*. **A ocorrência fica fora dos gráficos**: uma curva de ocorrências por casa vira cobrança sobre quem registra. **Achados no protótipo:** todo mês que não era o corrente voltava zero (hoje o mês é contado pelos registros dele: a estadia, a saída ao acervo, a ocorrência e o livro das ATAs), a casa aberta vinha antes da ordem do código, e **a Subgerência via só a casa aberta no Painel**, quando no servidor vê as oito. |
| 360 | **O Ranking das casas no mesmo quadro** (*continue*, depois da 359): no alto, a nota geral em número grande (a média das casas no período, de 100) com o medidor, uma ficha por grupo com a média das casas e a ficha do gasto da Fundação no período; tocar na ficha escolhe o recorte, como a aba. As fichas e o medidor saem do Painel para `frontend/src/quadro.tsx`, lidos pelas duas telas; as barras das casas mais grossas e na cor da marca. Sem rota nova, sobre o que o ranking já lia; a ordem continua a da nota, só para a Subgerência e o Gestor Geral, e nenhuma criança aparece. |
| 361 | **O Financeiro no mesmo quadro** (*continue*, depois da 360): no alto, o gasto da casa no período em número grande, com as notas e as sem valor fora da soma, e as fichas do período anterior, do que está a conferir, do maior gasto e das notas retiradas; *A conferir* conta cada nota uma vez (a soma das linhas do Para conferir contava a mesma nota duas vezes: 7 num período de 5), e o toque leva à lista. Registrar nota e Baixar a prestação sobem para logo depois do quadro (a 390 px, de 1.156 para 933 px do topo; no computador, de 1.068 para 680), e os últimos seis períodos da casa vêm em colunas, o gasto e as notas, com a tabela; a coluna do período aberto sai do mesmo resumo do alto e se refaz a cada nota. As `Colunas` saem do Painel para `frontend/src/quadro.tsx`. Sem rota nova; nada se divide por criança. |
| 362 | **As Métricas da Portaria no mesmo quadro** (*continue*, depois da 361): no alto, as visitas do período em número grande, e as fichas do tempo médio, da hora de mais movimento (das oito casas juntas ou da escolhida), das esperas com a hora cheia e da casa com mais visitas (na coordenação de uma casa só, as visitas com observação); a lista de números de antes sai. **As esperas não somavam**: a ficha e os cartões das casas diziam *16 liberadas, 2 não liberadas, 2 foram embora* em 19 esperas, porque a decisão da casa e o desfecho da portaria são coisas diferentes (quem foi liberado também pode ir embora), e *1 não liberadas*; hoje a frase separa a decisão, que fecha com o total (*e 1 sem resposta da casa*), de quem foi embora sem entrar, no singular certo (`fraseDasEsperas`). As horas e os dias da semana com *Ver em tabela*, e os botões do período não quebram mais no computador. Sem rota nova; sempre por casa, nunca por criança nem por família. |
| 363 | **Os consertos da revisão de fora** (pedido de 08/12: *veja o que podemos aproveitar da análise da outra IA*, e depois *faça os consertos*): dos achados dela, os conferidos no código e que não pedem escolha. **A linha da ATA e a ocorrência tocadas de novo depois de uma resposta perdida gravavam outra vez**, porque cada toque fazia uma chave nova; hoje a chave é a mesma enquanto o que se manda é o mesmo (`chaveDaGravacao` no `fila-offline.ts`), também na linha com foto, que não levava chave nenhuma, e o servidor devolve o que já gravou (358). **A fila do aparelho dizia guardado antes de a transação terminar** (hoje no `oncomplete`). **A prestação cortava calada o PDF de mais de 20 páginas** (hoje diz quantas tem e quantas foram). **O período do Financeiro procurava o fechamento só entre os 24 mais novos**, e o mês antigo aparecia aberto na tela e na prestação (hoje o banco é perguntado pelo período). **A tela do Financeiro deixava a resposta velha chegar por último** e misturava dois períodos (hoje só a leitura mais nova escreve). **A Acolhe+AI dizia o turno pelo horário fixo das oito**, e não pelo da casa (159). **O Ranking explicava o gasto como remédio dividido por acolhido**, o que deixou de ser na 343. E **o site do protótipo publicava junto com a suíte**, e hoje só depois de ela passar no GitHub, com o protótipo daquele commit. O que pede escolha foi para a pauta (PARA-A-REUNIAO item 57), e o aviso da ocorrência guardado no banco antes de sair fica para uma fase própria. |
| 364 | **O aviso da ocorrência não se perde** (a proposta da 363, item 57(e) da pauta; *continue*): a ocorrência era gravada numa transação e o aviso saía depois, pelo barramento do próprio processo; **se o servidor caísse entre as duas coisas, ou um ouvinte falhasse, a ocorrência ficava registrada e ninguém era avisado**, nem o líder, nem a técnica, nem quem teve o relato pedido, e o reenvio da fila (358) só cobria quem reenvia. Hoje a abertura anota a pendência na MESMA transação (`incident_notice_pending`, `app_ocorrencia_a_avisar`, incidents/1767), marca cada destinatário quando o aviso dele sai sem falha (cada pessoa que teve o relato pedido e cada nível, `incident_notice_sent`, 1768), e quem avisa pergunta o que falta (`app_aviso_da_ocorrencia`) e manda só isso; uma varredura do próprio servidor, de minuto em minuto, reserva por cinco minutos e manda o que ficou com mais de noventa segundos (`avisarOQueFicou`, pela `app_ocorrencias_por_avisar`, só sem identidade), e a pendência de três dias sem sair é abandonada com o identificador no log. **A revisão do banco achou na primeira versão (1767) e provou num banco à parte:** o reenvio pela fila fechava o aviso de relato que nunca tinha saído, duas varreduras pegavam a mesma pendência, e o aviso de relato repetia a cada reenvio (ele não é idempotente, e o escalonamento só é único no mesmo dia); e a pendência plantada numa ocorrência antiga e a marcação depois da gravação respondendo erro com a ocorrência salva. A 1768 fecha os cinco: a pendência nasce só na transação que abriu, e nada do aviso faz a abertura responder erro. Os níveis moram num lugar só (`alvosDaOcorrencia`). As tabelas guardam só o identificador e as marcas. E, a pedido do dono no mesmo dia, **a tela que se trava quando fica parada** (335) **ganha o símbolo do Pão no alto**, o mesmo da entrada (`tempo-parado.tsx`), cobrado no `ensaio:uso`. |
| 365 | **Nenhum aviso que sai depois de gravar se perde** (a extensão que a 364 anotou; *continue*): a 364 guardou o aviso da ocorrência, e os outros avisos que saem depois de uma gravação (a dose que não foi dada, a internação, o conflito da fila, a pendência da ATA, a espera no portão, o relato pedido, os prazos do relógio) e a cópia do documento fechado seguiam só pelo barramento do processo: **o ouvinte que falhava (o banco que recusa por um instante, a conexão que cai) levava o aviso junto, e só o log sabia**. Hoje o próprio barramento guarda antes de entregar os três eventos que têm ouvinte (`escalation.requested`, `notice.requested`, `document.closed`; `EVENTOS_GUARDADOS`, `evento_a_sair`, identity/1769), marca quando saem sem falha, e uma varredura no servidor, de minuto em minuto, entrega de novo o que ficou com mais de noventa segundos, reservando por cinco minutos, e desiste com o identificador no log depois de três dias; quando sai, o corpo do evento vai embora e fica só o metadado. Só o servidor, sem identidade, grava e lê a fila. A ocorrência, que já guarda o próprio aviso, publica com `guardar: false`. **E a revisão de segurança da 364 achou** que o reenvio de uma ocorrência pelo aparelho montava o aviso com o corpo do pedido: o mesmo identificador com outra casa e outra categoria avisava a casa e os setores que o pedido escolhesse, com prioridade crítica, e marcava esses níveis como avisados; hoje o reenvio avisa pela casa, a categoria, as marcas e a hora gravadas. E as duas varreduras param depois de quatro minutos, antes de a reserva de cinco vencer. **A revisão do banco da 1769 provou duas repetições**, fechadas na notifications/1770: o escalonamento é único pelo dia, e o dia era o da entrega (o evento das 23h59 que saiu e não foi marcado era avisado de novo depois da meia-noite), hoje é o do evento (`p_quando`); e o aviso direto, sem chave nenhuma, hoje é único pelo identificador do evento (`notification.evento_id`). E a entrega de agora fica reservada por cinco minutos, a reserva da varredura cresce a cada tentativa até uma hora, quem tentou menos vem primeiro, o aviso abandonado vai à auditoria da casa (`aviso.abandonado`), e o encontro de alinhamento, que já tinha a própria volta, publica com `guardar: false`. |
| 366 | **Só o servidor emite aviso** (*continue*; o achado da revisão do banco da 1769): as duas funções que escrevem na caixa de quem recebe (`app_emit_notification`, `app_emit_escalation`) são SECURITY DEFINER e o papel da aplicação as executa; quem as chama de verdade é só o ouvinte do barramento, pela conexão sem identidade, mas **uma transação de usuário também podia chamá-las e escrever um aviso na caixa de outra pessoa, de outra casa, com o título que quisesse** (provado como o papel da aplicação, com a função de antes, numa transação desfeita). Hoje as duas recusam quando há identidade (`so_o_servidor`, notifications/1771), como as da fila da 1769 e a varredura da ocorrência; nada do sistema as chamava com identidade (conferido no catálogo e no código). |
| 367 | **O perfil com muitos registros** (pedido de 09/12: *crie lá 30 registros de todos os lugares [...] o perfil é o coração do nosso sistema*). Trinta registros de cada tipo no perfil de uma criança da Casa 03, contra o servidor de verdade (atendimentos técnicos, saúde, ocorrências, encontros e visitas, vivências, conquistas, evolução escolar, seis internações com o diário e oito convivências), e o perfil aberto aba por aba como técnica e educador, a 1366 e a 390 px. **Consertado no perfil:** a aba Vivências dizia *há NaN anos* (o começo da estada é instante); a convivência mostrava o código *avo_f*; das 31 conquistas, só 3 se viam, e das 30 evoluções escolares, só 6 (hoje *Ver todas*); conquista e memória sem quem registrou; o histórico de saúde contava cada ida ao médico duas vezes, a consulta e o relato de quem acompanhou, e dizia *60 registros* para 30 consultas (hoje um cartão só, `consultaId`, e o sigilo vale para os dois); o documento na linha dos Atendimentos com o dia de Greenwich e como *Outros documentos*; e o último contato com a família dizia *não há visita* com vinte encontros com a família registrados no perfil (hoje contam, no servidor e no protótipo). **Consertado nos relatórios:** o Individual completo datava a evolução escolar, a memória e a entrada um dia antes (a coluna `date` lida como meia-noite de Greenwich); *Marcos e conquistas* trazia só as memórias (hoje as conquistas também); o papel saía com *urgencia*, *(concluido)*, *aprovacao_escolar:* (hoje os nomes, `rotulos-dos-registros.ts`); saúde e ocorrências cortadas calado em 40 (hoje o papel diz que cortou); o período da casa dizia *em ordem cronológica* e vinha do mais novo ao mais antigo; e as fontes do acompanhamento saíam na ordem do alfabeto do dia da semana (`String()` de um Date), com o atendimento técnico sempre no fim. E, da conferência das telas, o *Ver os telefones* da folha da noite saía da borda a 390 px de noite. **E os três itens do relatório** (escolhidos pelo dono no mesmo dia, PARA-A-REUNIAO item 58): o período da casa com as partes à escolha e o filtro de uma criança só (`PARTES_DO_PERIODO`, `parteEntra`, e a `app_periodo_da_casa_linhas` com a criança, reports/1772; a observação do turno e os números da casa não saem na folha de uma criança); o Individual completo com os atendimentos da equipe técnica (sem o que foi trabalhado, porque o relatório guardado é lido pela Enfermagem, e só para quem lê os atendimentos), os encontros e visitas, a convivência e as internações; e as partes do Individual completo à escolha (`PARTES_DO_INDIVIDUAL`, na folha Gerar relatório). Suíte `o-perfil-com-muitos-registros` (10 casos, um deles o sigilo; sem os consertos, 5 dos sete primeiros reprovam). |
| 368 | **Cinco anos de uma criança** (pedido de 09/12: *uns 5 anos de histórico de um atendido nosso [...] se consegue fazer várias páginas de relatório [...] se na página do perfil tem como ter mais de uma página ou se roda infinitamente [...] se cada um está tendo seu acesso*). Uma criança fictícia acolhida há cinco anos, com 865 registros pela API, cada um pelo cargo que o escreve; tudo gravado, com quem registrou. **O servidor cortava calado** o histórico de saúde em 100 (de 120) e a evolução escolar em 60 (de 180), e as convivências e as internações cortariam em 50: a consulta e a lição mais antigas sumiam do perfil sem aviso; hoje chegam inteiras. **O perfil rodava sem fim**: a aba Atendimentos desenhava os 240 de uma vez (82.844 px) e a Família e visitas, 28.650 px; hoje cada lista mostra os mais recentes e *Ver mais antigos* traz os outros de vinte em vinte, até o primeiro (`aos-poucos.tsx`; Atendimentos 8.370 px). **A criança acolhida em 2021 e cadastrada hoje aparecia no acolhimento há 0 dias**, e o relatório dizia *desde* o dia do cadastro logo acima de *Acolhido em 2021*: o acolhimento e a casa da primeira estada contam do ingresso da ficha de entrada (a regra da 269), no perfil e no relatório; isso atingiria toda criança cadastrada no primeiro dia do piloto. O Individual completo de cinco anos sai com 39 páginas (30 para a Enfermagem, sem os atendimentos técnicos), com a saúde inteira (o corte de 40 subiu a 500, com aviso no papel). E a folha do sigilo dava erro ao marcar o cartão da consulta, porque o servidor já leva a consulta junto. Conferido por cargo: os atendimentos técnicos só para técnica, coordenação e gestão; o sigilo de saúde lido por Enfermagem e coordenação; o gestor abre cada casa. **Para a Fundação (PARA-A-REUNIAO item 59):** a linha única com tudo, a internação vista pelo educador e o relatório de cinco anos (respondido em 09/12, fase 369). Suíte `cinco-anos-de-historico` (3 casos; sem os consertos, os três reprovam). |
| 369 | **A história da criança em ordem de data, e a internação para o educador** (respostas do dono ao item 59 em 09/12: *quero um relatório com ordem de data de toda a vivência da criança em seu perfil [...] só uma linha não dá conta [...] antes de montar, poder escolher o que vai, tirando algumas partes*; *o educador pode ver a internação*; *vai com os 5 anos, mas quem solicitar pode escolher o que tirar*). Já existiam o Individual completo, por assunto, e a linha do tempo dele, com uma linha por registro e parada em 120. Agora o relatório **História da criança em ordem de data** (`reports/historia.ts`, tipo `historia`): cada registro da criança, do acolhimento a hoje, do mais antigo ao mais recente, **com o conteúdo inteiro e quem registrou**, um ano por seção e o cabeçalho de cada registro em negrito no Word; onze tipos (`TIPOS_DA_HISTORIA` em `rotulos-dos-registros.ts`: a chegada e as casas, a saúde, os remédios, as internações com o diário, as ocorrências, os atendimentos técnicos com o que foi trabalhado, os acompanhamentos aprovados, a família, a escola, as conquistas e vivências, os documentos e ofícios). Antes de gerar, a **prévia** (`POST /reports/historia/previa`) traz cada registro, ano por ano: quem gera desmarca tipos, tira um ano inteiro ou um registro só, e o papel diz quantos foram tirados, nunca o quê. O registro de saúde sigiloso e o relato restrito saem só com o dia e o tipo. Gera e lê quem lê o atendimento técnico (técnica, coordenação, gestão): a Enfermagem não lê o relatório guardado (reports/1774). No perfil, aba Documentos, e no Gerar relatório dos Acompanhamentos (`historia-da-crianca.tsx`). **O educador lê a internação das crianças da casa** (nursing/1773): hospital, motivo, datas e desfecho, no perfil e na contagem dele; o diário, a medicação do hospital e os anexos continuam com quem os lia, e a tela diz por que o diário vem vazio (`leODiario`). Suítes `a-historia-da-crianca` (6 casos) e o caso novo dos cinco anos (a história de cinco anos com 102 consultas depois de três tiradas e a escola desmarcada). |
| 370 | **O relatório guardado sem brecha** (a revisão do `banco-de-dados` sobre as 1772 a 1774 e a montagem da história, que as fases 367 a 369 não tiveram): **o registro de saúde marcado sigiloso depois de o relatório ser gerado continuava legível pelo Gestor Geral no relatório guardado** (hoje a marcação põe `contem_sigilo` nos relatórios da criança, da casa e da instituição que cobrem o dia, e só quem lê o sigilo os abre; reports/1776); a aplicação tinha UPDATE em todas as colunas do relatório (trocava o tipo de uma história para individual, e a Enfermagem passava a ler; e gravava a própria aprovação), hoje só a situação; **a folha do período da casa de antes lia a memória escrita na casa nova** (1772; hoje só a dos dias em que a criança estava na casa, e as datas pelo `app_fuso()`); o educador da casa de antes continuava lendo a internação de quem saiu (nursing/1775: só da criança que está hoje na casa dele); e, na história, quem estava na ocorrência e quem foi avisado não vão ao papel (nomes de outras crianças), a passagem por uma casa que quem gera não alcança é dita (na prévia e no papel), o relato que a Enfermagem ainda não conferiu diz isso, o tipo que passa do teto recusa em vez de cortar, e a prévia confere as datas e o alcance de quem gera |
| 371 | **A marcação do sigilo não falha pelo relatório aprovado** (a suíte do GitHub reprovou o fechamento da 370): a marca da 1776 batia na trava do relatório aprovado (`report_guard`, 0490), e marcar um registro de saúde como sigiloso dava 500 sempre que havia um relatório aprovado cobrindo o dia; aqui a ordem das suítes não criava o caso, lá criou. Hoje a trava aceita só a marca passando de falso a verdadeiro, com o resto igual (reports/1777), e refaz a marcação do que já estava guardado. **A 1776 aplicada num banco que já tivesse relatório aprovado e sigilo posterior pararia na volta dela**; nenhum banco de verdade existe ainda |
| 372 | **O diário autorizado, e a casa nova vê tudo o que é da criança** (respostas do dono ao item 59 em 11/12): a técnica ou a coordenação autorizam um educador a LER o diário de uma internação, com a medicação do hospital, os anexos e os acompanhantes; escrever continua com quem já escrevia, e tirar pede o motivo, guardado (`hospitalization_diary_reader`, `app_le_o_diario`, nursing/1778 e 1789). **Na transferência, a casa nova vê tudo o que é da criança**: a internação e o diário, as ocorrências inteiras com quem estava (escolha do dono), as visitas, a convivência, a escola, as saídas, a agenda, os acompanhamentos, os relatos e as comunicações, pelas mesmas regras de cargo de antes; a casa de antes continua lendo o que registrou, e o educador dela deixa de ler a internação de quem saiu (1778 a 1786). A internação aberta segue a criança também na alta e em quem acompanha (1788). **A primeira versão travava toda leitura de ocorrência** (as políticas da `incident` e da `incident_person` se perguntavam uma à outra), fechada pela `app_ocorrencia_de_crianca_no_alcance` (1787). A história deixa de dizer que podem faltar registros da casa de antes |
| 373 | **A casa nova é a casa que cuida** (a revisão do `banco-de-dados` sobre as 1778 a 1789, em 12/12). O conjunto que a 372 usou para a casa nova ler o que a casa de antes registrou (`app_pessoas_no_alcance`) dava, para a criança sem acolhimento ativo, **todas as crianças ao Gestor Geral de qualquer instituição**, com a internação, o diário e a gravação no diário, e à técnica e à coordenação de **toda casa por onde a criança passou** o que as outras registraram. O Gestor Geral passa a alcançar só a própria instituição, também na `app_person_in_scope` (identity/1790), e as políticas da 372 perguntam pela casa que cuida (`app_criancas_que_a_casa_cuida`: a casa de hoje e, sem acolhimento ativo, a última); a casa de antes continua lendo o que registrou, pela casa da linha. As leituras do diário e da ocorrência que chamavam uma função linha por linha viram conjuntos (`app_internacoes_cujo_diario_leio`, nursing/1791; `app_ocorrencias_de_criancas_que_a_casa_cuida`, incidents/1792); a contagem dos relatos restritos passa a contar o que a leitura não abre (statements/1793); a lista das internações da casa nova traz a internação aberta da criança que chegou; a internação ganha a guarda do cargo nulo; e os índices por criança que faltavam (1791, people/1794) |
| 374 | **Registrar sem abrir o perfil** (pedido do dono em 13/12: *fui tentar registrar algo da saúde e não consegui, só dá pelo perfil; pense aonde mais o sistema tá engessado*; escolhido: os dois caminhos, com saúde, educação, atendimentos, família, conquistas e documentos). Treze registros da criança só abriam de dentro do perfil. Hoje o **botão de escrever no alto de toda tela** (só com uma casa aberta, nunca na visão das oito) pergunta **o que registrar**, entre o que o cargo registra, e **de qual criança**, e abre a MESMA folha do perfil, com a faixa *Para Fulana* e *Trocar a criança*; o recado diz *Fica no perfil de Fulana*. A **Saúde** ganha *Registrar saúde de uma criança* (atendimento, medicamento, alergia ou condição, restrição alimentar) e os **Acompanhamentos**, *Registrar atendimento de uma criança*. Mora em `frontend/src/registrar-de-fora.tsx` (`REGISTROS_DE_FORA`: o tipo, o grupo e quem registra, pelas mesmas listas de cargo do perfil, exportadas do `Acolhidos.tsx`); **rota nova nenhuma**, as gravações são as do perfil. **Registro novo de criança que o perfil ganhar entra também no `REGISTROS_DE_FORA`.** Medido: as sondas no protótipo (a técnica registra a alergia pela Saúde e ela aparece no perfil do Bruno; os doze tipos abrindo e fechando como coordenação a 390 px e como educador e Enfermagem a 1366 px, sem erro), o `ensaio:uso` (1109 cobranças, sem reprovação, com o bloco novo), o do celular (420 telas, sem achado) e a suíte inteira nas duas condições de relógio (às 22h30 de Porto Alegre, 1850 de 1850; no relógio real, a única reprovação era a marca do botão novo fora do formato da Acolhe+AI, consertada e conferida sozinha). |
| 376 | **Só a casa que cuida escreve na internação, a alta encerra o acompanhante, e a ocorrência só muda pelas funções** (a revisão do `banco-de-dados` das 1798 e 1799, com as duas respostas do dono em 13/12). **Depois da transferência, a casa de antes só lê** a internação: o diário, a medicação do hospital, o acompanhante e a alta são da casa onde a criança está (`app_internacao_da_casa_que_cuida`, nursing/1800, e a recusa do servidor, `casaDeAntes`). **A alta fecha no dia o período de quem acompanhava** (gatilho na `hospitalization`), que continua lendo, e os períodos abertos de internações já encerradas foram fechados; a volta à mesma casa não fecha o período, e quem atende todas as casas ou já trabalha na casa nova não perde o dele; o período nunca termina antes de começar (CHECK). **A aplicação não muda a `incident` direto** (incidents/1801): a revisão provou que a troca da casa da linha contornava a 1799 e que a cozinha fechava uma ocorrência com revisor forjado; quem muda é a `app_review_incident` e a `app_close_incident_operational`, e a casa da ocorrência não se reescreve. **E a Acolhe+AI abre as folhas da Saúde** (`quero registrar saúde de uma criança em Saúde`, *Completar ou corrigir*, *Juntar papel*): a palavra da tela contava como assunto e escondia a busca nas abas (`acolhe-guia.ts`, `acolhe.tsx`), achado pelo `ensaio:acolhe`. Medido: a `as-escolhas-da-revisao-da-373` com os casos novos (5 de 5) e as suítes da internação, das ocorrências e do catálogo. |
| 375 | **As quatro escolhas da revisão da 373** (respondidas pelo dono em 13/12). **O acompanhante da internação grava no diário só no período dele** (`app_pode_ver_internacao` com o `to_date`, nursing/1795); depois continua lendo, a recusa diz a data em que o período terminou, e a tela tira os botões de escrever e diz quem registra (`podeEscrever` no detalhe). **A casa nova lê também a parte protegida da ocorrência e a síntese** (`iprot_select`, `isyn_select`, incidents/1796), com as mesmas regras de cargo. **A leitura do diário pelo educador autorizado vai à auditoria** (`internacao.diario.lido`, com a casa de hoje da criança e o número de registros, sem conteúdo). **A internação aberta de quem foi para outra casa sai da lista da casa de antes** (`app_internacao_foi_com_a_crianca`, nursing/1797): a pergunta pela estadia na casa nova passava pelo RLS de quem é da casa de antes e respondia sempre não, achado pela suíte nova (`as-escolhas-da-revisao-da-373`, que reprovava sem a 1797). No protótipo, o acompanhante com o período encerrado só lê. **E as três respostas do dono à revisão do banco da 1795 a 1797:** o acompanhante grava só DENTRO do período, do dia de começo à véspera do fim (quem sai na troca para no dia, e o marcado para depois grava do dia marcado), e **na transferência o período de quem acompanhava pela casa de antes termina no dia** (`trg_transferencia_fecha_o_acompanhante` na `house_stay`, nursing/1798; fica quem trabalha também na casa nova); a casa nova **lê sempre** a parte protegida, também da ocorrência com outras crianças. Da mesma revisão, sem escolha: a parte protegida nasce só na casa da ocorrência (`iprot_insert`, incidents/1799), a medicação do hospital no nome de quem registra (`intmed_insert`), a pergunta da 1797 recusa quem chega sem cargo, as leituras da 1796 só para o papel da aplicação, e a auditoria da leitura autorizada conta também a medicação. **Ficou anotado:** a leitura da parte protegida pela casa nova vai à auditoria com a casa da ocorrência, a de antes. |
| 377 | **O Dia de cada cargo com o trabalho dele, e os avisos do alto fechados** (pedido do dono em 13/12: *da enfermagem, tá trazendo coisa da cozinha, de servir almoço; elas são de remédios*, e *aqueles avisos lá em cima como alerta, vir com ele minimizado, tu clica e abre*). **A Enfermagem vê em Pendentes e no Passou da hora só o remédio e a saúde** (`TRABALHO_DO_CARGO` em `categorias-do-dia.ts`); Toda a rotina continua com o dia inteiro, e a frase diz onde está o resto; os outros cargos não mudam. **A Saúde entra na barra da Enfermagem**, ao lado do Dia. **Na portaria, a barra começa pelo portão** (os encontros de alinhamento vão por último). **Os avisos do alto nascem fechados numa linha**, com quantos são e o que não pode esperar um toque (`aviso-que-abre.tsx`): o Passou da hora e os aniversários no Dia, as Saídas de hoje e o Com a família nos Acolhidos, o Falta o seu relato nas Ocorrências. **As visitas de hoje do portão se releem a cada 30 segundos** com a tela à vista. Sem rota nova. Cobrado pela `o-trabalho-de-cada-cargo-no-dia`. |
| 378 | **O perfil que abre na aba, e a palavra ao lado do desenho** (a revisão de todas as telas pela revisão de design, pedida pelo dono em 14/12 depois de instalá-la: *reviste todas as telas de tudo, veja o que podemos aproveitar*; e depois *faça as correções do perfil, dos ícones e do código cru*). **No celular, o conteúdo da aba do perfil começava a uns 950 px do topo**, abaixo da dobra: o cabeçalho, a alergia, a restrição, cinco botões de registrar em grade e nove abas em grade de duas colunas; hoje as abas e a barra de registrar são faixas de uma linha que rolam de lado, e a aba aberta entra na vista sozinha (a Saúde da Alice começa a uns 650 px). **Os botões do alto eram só desenho**: Buscar, Registrar (a porta da 374) e Avisos dizem a palavra, embaixo do desenho no celular e ao lado no computador, e a data sobe para cima da hora para caber. **A lista dos acolhidos dizia só o triângulo e o número**: hoje *1 alerta* e *1 restrição*. **A Sincronização mostrava o estado da dose pelo código do banco**: o nome sai da mesma lista do servidor (`medications/estado-da-dose.regra.ts`). **A folha Mais partia Acompanhamentos no meio da palavra**: hifenização em português. Cobrado pela `a-palavra-ao-lado-do-desenho`. |
| 379 | **A revisão de telas refeita, e o Dia mais curto** (pedidos do dono em 14/12: *refaz a revisão de telas daqui*, *vai consertando oq achamos* e *pode fazer os quatro, junta a janta e sobe os pedidos*). A revisão olhou as telas dos nove cargos a 360 px, nas fotos do `ensaio:celular`, e achou: **a barra do pé não acendia nada na Cozinha, na Portaria, nos Encontros e no Financeiro** (fora da lista `OUTRAS`; hoje toda porta acende o Mais); **o botão de teste do protótipo, só desenho, empurrava o Avisos para uma segunda linha** (foi para a barra do Ver como, com a palavra); **a folha da noite saía cortada a 360 px** (*A folha da noit*, o único achado do `ensaio:celular` da 378); a chamada que espremia o nome; a faixa das telas irmãs em três linhas; as oito casas do portão uma por linha, com a busca a 974 px (hoje uma faixa que corre de lado, a 690 px); e a Enfermagem com 72 itens de manhã no *O dia, em ordem* (hoje *Só remédio e saúde*). **Decidido pelo dono:** a refeição e a chamada dela numa linha só (`refeicao-e-chamada.ts`), *Do plantão* ao lado do nome da criança, o *Você está na…* só para quem não tem o botão da casa no alto, e os cartões do Dia mais baixos, com os pedidos de substituição no alto (o Dia da coordenação, de uns 5.600 para 4.700 px). Cobrado pela `a-revisao-de-telas-de-14-12`. |
| 380 | **O cartão do atendimento diz de quem é e quem escreveu** (escolhida pelo dono em 14/12, entre as propostas da revisão de telas). Na aba Atendimentos do perfil, cada cartão de atendimento ganha, logo abaixo da faixa, uma linha centrada e em destaque com o nome da criança e só o nome de quem registrou, sem a função (`cartao-de-quem` no `Acolhidos.tsx`); o *Cadastrado por* pequeno do canto sai do cartão do atendimento e fica no do documento. No atendimento em grupo (309), o mesmo relato aparece no perfil de cada criança, e a linha diz de qual delas é o cartão aberto. E o `ensaio:aparelhos`, que não rodava desde a 374, achou a folha *Registrar atendimento de uma criança*, aberta pelos Acompanhamentos, com a lista das crianças numa caixa que rolava dentro da folha que rola: no iPhone SE, o último nome ficava atrás do rodapé; a lista hoje rola com a folha, sem rolagem própria. Sem rota nova. Medido: a sonda no protótipo como técnica, no perfil da Alice, a 390 e a 1366 px (onze cartões com a linha, nada andando para o lado, nenhum erro), a cobrança nova no `ensaio:uso`, o `ensaio:vazio` sobre a 379 (398 telas, sem achado) e o `ensaio:aparelhos` depois do conserto (sem achado). |
| 381 | **O perfil em uma pasta, um arquivo por aba** (o dono escolheu *Arrumar o código* em 14/12). O `Acolhidos.tsx` tinha 8.203 linhas e 73 componentes; o perfil foi para `frontend/src/screens/perfil/` (`perfil.tsx` com a tela e as abas, `geral`, `familia`, `saude`, `educacao`, `vivencias`, `dia-a-dia`, `judiciario`, `documentos`, `atendimentos`, `ficha`, `evolucao` e `comum`), e o `Acolhidos.tsx` ficou com a lista e a chegada (cerca de 620 linhas), reexportando o que as outras telas importavam dele. Só mudança de lugar, feita por script sobre a árvore do TypeScript e conferida linha por linha; a interface `Perfil`, que tinha o nome da tela, virou `PerfilDaCrianca`. Os testes que liam o `Acolhidos.tsx` passam a ler a pasta, e a conferência das datas e a da explicação recolhida entram nas subpastas. Medido: os dois `tsc`, a suíte inteira nas duas condições de relógio (1868 de 1868 nas duas, depois de a conferência da explicação aceitar o `../../explica`) e o `ensaio:uso` (1110 cobranças, sem reprovação). |
| 382 | **O resto da revisão de telas** (a revisão de 14/12 pela revisão de design, pedida pelo dono: *reviste todas as telas de tudo, veja o que podemos aproveitar*, e depois *continue*; as 378 e 379 fizeram o perfil, os desenhos sem palavra, o código cru, a refeição e a chamada numa linha e a casa só no botão do alto). **O recorte da Escala era três botões grandes de pesos diferentes**, e o escolhido, cheio, parecia a ação principal: hoje é o filtro das outras telas, com o escolhido marcado. **No celular, o filtro que não cabe rola de lado** (a Saúde quebrava as seis opções em duas linhas, a segunda centralizada). **O botão secundário era azul-claro da largura da tela, igual a campo de texto**: hoje tem contorno da marca sobre a superfície. **O Arquivo documental abria com três avisos antes do botão**: um texto e o Como funciona, e em caixa só o estado da fila. **O zero dos números da criança recua** (menor, cinza, borda tracejada). **A Equipe escrevia Ativo nos dezoito cartões**: só a exceção aparece. Sem rota nova. Cobrado pela `o-resto-da-revisao-de-telas`. |
| 383 | **As notas e o financeiro fora do serviço do remédio** (o que a 381 planejou, depois de *continue*). O `medications.service.ts` tinha 2.566 linhas e cuidava do remédio e de toda nota da casa; as notas, os tipos de gasto, o período de prestação, o fechamento, a prestação do mês, o lançamento, a correção, a retirada, os papéis e o Word das notas foram para o `notas-da-casa.service.ts` (`NotasDaCasaService`, 836 linhas), e o que os dois usam juntos (quem lê o armário e as notas, o valor em reais, o período do corpo, o nome da casa no papel e a abertura do papel guardado) para o `armario-e-notas.comum.ts`. As rotas continuam em `/medications/...` e no mesmo controlador, que recebe os dois serviços. Só mudança de lugar, feita por script com o trecho cortado inteiro e conferida pelo `tsc` e pelos imports sem uso; o serviço do remédio ficou com 1.694 linhas. Medido: os dois `tsc`, as suítes estáticas (quarenta e três) e a suíte inteira nas duas condições de relógio (às 22h30 de Porto Alegre, todas verdes; no relógio real, a única reprovação era a contagem destes documentos, reescrita e conferida). |
| 384 | **A demonstração arrumada por assunto** (a próxima da 383, depois de *continue*). O servidor de mentira de uma casa (`frontend/src/mock-casa.ts`) tinha 17.078 linhas, quase todas numa função só, e a resposta de cada rota morava num `responder` de 9.800 linhas. As rotas foram para `frontend/src/rotas-da-casa/`, um arquivo por assunto (a entrada e a casa, os relatos e a Acolhe+AI, a equipe, o dia, a chamada e a escola, o plantão e o dossiê, a ATA e a escala, os acolhidos, as notas, o cadastro, os atendimentos, o perfil, os remédios e a agenda, a saúde, as ocorrências, o livro da ATA, o cofre e os encontros, os benefícios, as transferências, e os acompanhamentos, os relatórios e o arquivo), cada bloco na mesma ordem e com as mesmas frases; o que não é do assunto devolve `SEGUE`, e o `responder` pergunta ao arquivo seguinte. O estado da casa chega às rotas pelo `aCasa`, que a fábrica monta com cada nome lido na hora (e escrito, no que se reescreve); os tipos foram para `rotas-da-casa/tipos.ts`, e o que é do módulo para `rotas-da-casa/comum.ts`. O `mock-casa.ts` ficou com 6.948 linhas. Só mudança de lugar, feita por script sobre a árvore do TypeScript, com cada nome resolvido pelo compilador. Os testes que leem o protótipo como texto passam a ler a pasta também (`test/setup/o-servidor-de-mentira.ts`). Medido: os dois `tsc`; **o antigo e o novo lado a lado no navegador**, duas casas, os nove cargos e 194 rotas, lendo e gravando com o relógio parado, 3.492 respostas iguais; a suíte inteira nas duas condições de relógio; e o `ensaio:uso` sobre o protótipo refeito, sem reprovação. |
| 385 | **Esperando por você, nos Avisos** (escolhido pelo dono em 15/12, entre as propostas: dentro dos Avisos; para a coordenação e a técnica; os pedidos da equipe e o que está para aprovar). Os avisos dizem o que aconteceu, e nada dizia o que ainda espera a decisão de quem olha: o pedido para escrever na ATA de outro turno, por exemplo, só se via abrindo a ATA. A aba nova junta sete tipos, cada um só para quem a regra dele deixa decidir (`reports/esperando-por-voce.regra.ts`, lida pelo servidor, pela tela e pelo protótipo): a coordenação encontra o pedido de substituição, o de escrever na ATA de outro turno, o de ler a linha restrita, o acompanhamento e o relatório para aprovar, a comunicação externa em revisão e a palavra ensinada à Acolhe+AI; a técnica, a substituição, a leitura da linha restrita e a comunicação. Uma rota só, `GET /reports/esperando-por-voce` (`esperando-por-voce.service.ts`), lida com a identidade de quem pergunta e com a mesma regra de quem decide de cada tela (`app_decide_escrita_na_ata`, `app_decide_leitura_da_ata`, `app_decide_palavra`, a coordenação para aprovar); o que a própria pessoa pediu ou escreveu não entra, e a linha não leva o conteúdo (nem o motivo, nem o texto, nem o que a palavra quer dizer): o tipo, o que é numa linha, quem pediu, quando e a casa. O Abrir leva à tela onde se decide, e o item sai quando alguém decide. O Líder Diurno e o Líder Noturno Geral, que decidem alguns destes, ficaram de fora por escolha do dono. Medido: a suíte nova `o-que-espera-por-voce` (cinco casos); a sonda no protótipo a 390 e 1366 px como coordenação, técnica e educador; a suíte inteira nas duas condições de relógio; e o `ensaio:uso` com o bloco novo. |
| 386 | **O computador numa escala só** (a auditoria de consistência de 16/12, com o Design System Builder que o dono instalou, e as quatro escolhas dele no mesmo dia: os botões, os títulos, os espaços e a escala). Medido a 1366 e a 1920 px, no claro e no escuro: vinte e cinco botões de largura inteira no computador (até 1046 px, como no celular), o título da tela em três tamanhos (22, 24 e 26 px) e o de seção em quatro (16, 17, 18 e 18,72, este sem regra nenhuma), cartões encostados sem espaço na Escala, na Cozinha, na ATA, nos Encontros, no Painel e no Dia, as abas da Saúde em botões de 88 px partindo o nome em duas linhas com espaço sobrando, e a faixa das telas da Equipe em duas linhas a 1366 px. No `styles.css`, 41 tamanhos de letra (a maioria em meio pixel) e 26 cantos, as variáveis dos cantos definidas duas vezes com valores diferentes e o selo dos Avisos num vermelho de fora da paleta (`var(--crit)`, que nunca existiu). Hoje, a camada *O computador numa escala só* no fim do `styles.css`: no monitor, o botão largo fica do tamanho do que diz e os vizinhos lado a lado (a pilha que só tem botões vira fileira), o título da tela tem 26 px e o de seção 17 em toda tela que não escolhe o seu, o cartão solto na tela ganha o espaço da pilha, as abas de dentro cabem numa linha e a faixa das irmãs também; a letra em meio pixel foi para o inteiro de cima (92 regras) e o canto para cinco tamanhos e a pílula (42 regras, `--r-xs` a `--r-xl`); o selo usa o vermelho da paleta, que muda com o tema. No celular e dentro das folhas, os botões continuam inteiros, e nenhum alvo de toque diminuiu. O `ensaio:cabe` a 360 px com a letra Maior achou o *Gravar a folha da noite* cortado em 150 px (a fase 348 mediu esse formato antes de a folha da noite existir): com a letra aumentada, o botão do rodapé da folha pede a largura da frase, e os dois descem um sob o outro quando não cabem. E a tabela dos seis meses do Painel andava 86 px para o lado no mesmo formato (desde a fase 359): as três tabelas dos quadros (as duas do Painel e a do Financeiro) rolam dentro do próprio cartão, com o foco do teclado. A suíte nova `o-visual-numa-escala` (quatro casos) reprova letra ou canto fora da escala, as variáveis repetidas e o vermelho de fora; com o estilo de antes, os quatro reprovam. Fica para a pauta (item 60): os 651 estilos escritos direto nas telas, o Dia em duas colunas e o *Mais ações* da Equipe. |
| 387 | **O Dia em duas colunas no computador largo** (escolhido pelo dono em 16/12, a pauta item 60(c)). Medido a 1366 e 1920 px: a linha do dia só começava a 880 px do topo na coordenação (748 na Enfermagem), embaixo do que mudou, dos pedidos de substituição, do Foi à aula e da folha da noite, cada um esticado em mais de mil pixels. Hoje, a partir de 1280 px com a letra normal (1500 com a Grande, 1700 com a Maior, porque a letra aumentada é um zoom da página), a linha do dia fica na coluna principal e esses cartões numa coluna do lado, as duas a partir do alto: a linha começa a 450 px (408 na Enfermagem). Os dois invólucros (`dia-lado`, `dia-principal`, no `Dia.tsx`) não desenham caixa abaixo disso (`display:contents`), e a separação da 386 entre o último cartão e o filtro do dia se refaz atravessando o invólucro. Conferido elemento por elemento, antes e depois, de dia e de noite, na coordenação, no educador e na Enfermagem, a 360 e 1279 px e a 1366 px com a letra Maior: nada mudou de lugar. O `ensaio:por-cima` passou a achar o filtro do dia dentro da coluna principal. |
| 388 | **Um botão à vista e o resto em Mais ações, na Equipe** (escolhido pelo dono em 18/12, a pauta item 60(b)). Cada cartão da Equipe tinha até cinco botões (Editar, Convidar ou Confirmar o e-mail, Tornar Subgerente, Nova senha, Desativar ou Reativar), dezoito a vinte cartões por tela. Hoje fica à vista o que a conta pede agora (Convidar, Confirmar o e-mail ou, desativada, Reativar), e o resto abre no próprio cartão por um `details` (*Mais ações*, com o nome da pessoa para o leitor de tela). Nenhuma função saiu nem mudou de regra. O `ensaio:uso` abre o Mais ações para achar o Tornar Subgerente e cobra um botão à vista por cartão. |
| 389 | **O motivo numa folha, e não na caixa do navegador** (anotado na 388). Desde a 331 o motivo e a finalidade vão num campo à vista, e três botões ainda usavam a caixa do navegador (`prompt`): o Desativar da Equipe, o Reabrir com histórico das Ocorrências e o Baixar em Word dos Acompanhamentos. Hoje os três abrem a `FolhaDoMotivo` (`frontend/src/folha-do-motivo.tsx`, a mesma que o Dia usava para o pedido de substituição), com o mínimo que o servidor confere e o que falta dito acima do botão. De passagem, a ocorrência reaberta continuava mostrando o detalhe de antes; hoje é relido. A `o-motivo-na-folha` reprova a caixa que voltar. |
| 390 | **Os favoritos de cada pessoa** (pedido e decisões do dono em 18/12: *no computador e no celular os mesmos menus escolhidos como principal; pressionando nos botões dos menus no celular, abre todos e tu seleciona quais ficam*, e *viram a barra de baixo*). Até cinco telas por pessoa, guardadas no servidor (`user_favorite_screens`, identity/1802, só pela `app_meus_favoritos` e pela `app_gravar_favoritos`, para a própria conta ativa; cada escolha é uma linha nova), e conferidas pela `favoritos.regra.ts` (a mesma no servidor e no protótipo: até cinco, sem repetir, só telas do cargo). No celular são a barra de baixo, no computador o alto da coluna; sem escolha, a barra de sempre. Escolhe-se segurando o dedo na barra (600 ms, ou o botão direito), pelo *Escolher a barra de baixo* do Mais, pelo *Escolher os favoritos* da coluna ou pelo *Pôr nos favoritos* da faixa das irmãs; a aba do turno que sai dos favoritos vai para o Mais e para *Do turno*, no alto da coluna. Os atalhos da 315, que moravam só no aparelho, viraram os favoritos (`frontend/src/favoritos.tsx`). |
| 392 | **Os três achados da revisão das 387 a 391** (pedido do dono em 20/12; escolhido em 21/12: *fazer os três*). **A substituição é do líder do turno**: a recusa dizia *somente o líder do turno*, e o servidor conferia só o cargo, de modo que o Líder Noturno Geral decidia o pedido da atividade das 15h de qualquer casa; hoje o `app_decide_substituicao` (activities/1803) responde pelo turno da atividade na casa dela (`app_turno_de`), a política de UPDATE do pedido o pergunta, o servidor recusa com frase, a lista diz `podeDecidir` a cada pessoa (o líder do outro turno não lê o motivo) e o *Esperando por você* filtra pelo turno; a técnica e a coordenação decidem qualquer pedido da casa, como antes. **Os favoritos com nome curto**: com cinco favoritos e o Mais, cada botão da barra do celular tinha uns 50 px e todo título comprido saía com reticências; cada porta ganha o `curto` (`portas.ts`, com o hífen invisível onde a palavra parte), a barra com favoritos quebra em até duas linhas na mesma altura de sempre, e o computador mostra sempre o título inteiro no alto da coluna (`useNoMonitor`; o *Dia da Casa* da coluna passou a *O Dia da Casa*). **A folha do motivo só fecha quando gravou**: o Desativar da Equipe, o Baixar dos Acompanhamentos, o pedido de substituição do Dia e a decisão dela no Dia e no Painel do plantão fechavam antes de o pedido voltar, e a recusa apagava o que a pessoa escreveu; a `o-motivo-na-folha` passa a reprovar o `onEnviar` que fecha antes do `await`. E a conferência do tamanho do protótipo lia só quatro algarismos: com o arquivo acima de 10.000 KB, ela deixaria de conferir sem avisar, e hoje lê até cinco. |
| 393 | **A avaliação geral** (pedido do dono em 21/12: *avalia tudo do sistema e o que fizemos, em todas as questões, funções, estruturas, bancos e telas, design, botões*), com só o que se provou. **O banco está saudável**: com vinte e quatro meses de casa, a rota mais lenta leva 132 ms (o painel da Enfermagem), nenhum índice repetido e nenhuma dependência com falha conhecida; e o `ensaio-carga.ts`, que mede isso, não rodava desde a 343 (a nota sem o tipo de gasto). **O servidor reiniciado no plantão não perde a gravação em curso**: o reinício cortava a conexão no meio e a pessoa ficava sem saber se gravou; hoje ele termina o que recebeu e só então fecha (`enableShutdownHooks`, o banco fechado depois das respostas, vinte segundos no serviço). **A versão nova chega ao aparelho**: o tablet que fica aberto por dias seguia na versão antiga; hoje aparece *Saiu uma versão nova*, com Atualizar e Depois, a tela nunca se recarrega sozinha com alguém dentro, e a entrada vazia se atualiza calada (`versao-nova.tsx`). **O Caddy comprime** a tela e as respostas (menos a conversa aos poucos). **Passar uma atividade adiante é do líder do turno dela**: a função conferia só o cargo, e o Líder Noturno passava a atividade das 15h; hoje usa o `app_decide_substituicao` (activities/1804), o servidor recusa com frase, e o Dia mostra *Passar para outra pessoa* só a quem pode, a equipe técnica incluída (o servidor já deixava, a tela não mostrava). **As folhas que fechavam antes de gravar**: a atividade urgente, a delegação, o registro pelo colega, a exceção, a dose, o Concluí as coletivas, a confirmação do e-mail, o vínculo encerrado e a finalidade do documento; a `o-motivo-na-folha` passa a olhar toda folha. **Caixa não encosta em caixa**: o `ensaio:por-cima` ganha a régua do espaço (caixa com caixa, texto com caixa e texto com a borda) e entra no perfil da criança, aba por aba, o que nunca fazia; só na coordenação ela achou sessenta e dois lugares, hoje nenhum. **O perfil no computador**: a alergia e a restrição lado a lado e as nove abas numa linha (o conteúdo da aba começa 106 px mais alto a 1366 px), e a faixa das telas da Equipe numa linha. E os favoritos com uma estrela, em vez do desenho do Mais, a *ATA diurna* e a *ATA noturna* por extenso, *Por abrir* na chamada que ainda não começou, os títulos repetidos fora e o título dos Encontros e do Financeiro fora do cartão |
| 394 | **A conferência das 392 e 393** (pedido do dono em 22/12: ler o que a outra conta fez e ver o que falta), com dois defeitos provados e consertados. **A recusa atrás da folha**: desde a 392 a folha fica aberta quando a gravação é recusada, e a frase nasce na página de trás, coberta por ela; a régua que decide se a frase já está à vista (`recusaAVista`, fase 266) olhava só a posição e dizia que sim, e quem tocava em Desativar não via resposta nenhuma; hoje ela pergunta o que está por cima naquele ponto, e a frase aparece perto do botão, com o texto escrito no campo. **O pedido do outro turno**: ao designar o substituto, o `FOR UPDATE` passa pela política de UPDATE da 1803 e a linha sumia, de modo que o líder do outro turno lia *Pedido não encontrado ou já decidido* sobre um pedido que estava na tela dele; a pergunta de quem decide vem antes (`conferirQueDecide`), a mesma para designar e recusar. **E a data da Agenda** saía 3 px do quadrado do dia num celular de 360 px com a letra Maior, em sete cargos: a letra aumentada não tinha rodado nas duas fases de antes. **E a suíte da substituição reprovava de madrugada e no fim da tarde**, porque a atividade do teste caía no turno seguinte ao do líder escolhido; o sistema estava certo |
| 395 | **A entrada desce primeiro, e as telas vêm atrás** (item 61(a) da pauta, no *continue* do dono em 22/12). **O código das trinta e oito telas descia de uma vez, com as letras dentro do estilo**: 554 KB comprimidos antes de a entrada aparecer, 12,4 segundos num celular com sinal fraco (400 kbps). Hoje a entrada desce com 127 KB e aparece em 3,8 segundos (de 3,5 para cerca de 1 segundo num 3G comum), e quem entra na mesma hora, com a senha guardada, vê o Dia da Casa em 9,6 segundos no total (eram 13,7). Cada tela é uma peça (`sobDemanda`, em `frontend/src/tela-sob-demanda.tsx`), e **todas descem sozinhas atrás**, o Dia na frente, e depois ficam guardadas no aparelho: a tela nunca aberta continua abrindo sem internet, que era a perda que a pauta apontava. A peça que não chega diz por quê, com Tentar de novo, e o menu fica de pé. As letras viraram arquivos à parte (no protótipo, que é um arquivo só, continuam embutidas). **Achado no caminho:** ao passar a guarda do aparelho para depois das telas, o plugin deixava calado de mandar a versão nova assumir a página, e o sistema não abriria sem internet nem o aviso de versão nova da 393 apareceria; as duas opções ficaram escritas no `vite.config.ts`. O `npm run ensaio:entrada` mede os tempos e prova o resto, e a `a-entrada-desce-primeiro` cobra que tela nova nasça como peça |
| 396 | **O pedido de substituição nasce aberto e se decide uma vez** (activities/1805), o que a revisão do banco das 1803 e 1804 achou, feita junto da 395. **Pelo papel da aplicação, por fora das telas**, qualquer pessoa da casa designava alguém para uma atividade e em nome de outra, o pedido nascia já decidido com a coordenação como autora, e o pedido decidido se decidia de novo, trocando o motivo, quem pediu e quem decidiu; vinha da 0110, e nenhuma tela fazia isso. Hoje designar direto é só de quem decide aquela atividade e no próprio nome, o pedido só nasce aberto e na casa da atividade, só o pedido aberto se decide, no nome de quem decide, e a aplicação só escreve as colunas de cada passo. Provado como o papel da aplicação, antes e depois. **Para o dono** (PARA-A-REUNIAO item 61 (f) e (g)): quem decide pode decidir o próprio pedido, e passar a atividade adiante deixa o pedido aberto |
| 404 | **A revisão geral de segurança e do que derruba o sistema, com a revisão do banco das 401 e 402** (pedidas pelo dono em 23/12). Feita com carga num servidor à parte, o `banco-de-dados` e o `auditor-seguranca-lgpd`, e cada achado provado antes do conserto. **O que derrubava:** treze lugares pediam uma segunda conexão com o banco segurando a primeira (são dez): com vinte pessoas gravando juntas, o sistema inteiro parava por quinze segundos e catorze gravações se perdiam; hoje oitenta terminam em 0,15 segundo, e a suíte reprova o próximo lugar (`test/setup/uma-conexao-so.ts`); 24 KB comprimidos, sem conta nenhuma, paravam o servidor por três segundos (hoje o comprimido é recusado sem abrir, e o corpo grande só é lido de quem tem sessão conferida no banco); um PDF de 330 bytes levava quase 2 GB (teto por página, dois desenhos por vez). **O que vazava ou se perdia:** o motivo da saída ia escrito nas atividades encerradas, que a casa inteira lê (activities/1810; sai também da auditoria); a conta da cozinha lia pela API o nome civil, o remédio e a ATA (hoje abre só o que está em `o-que-a-cozinha-abre.regra.ts`, e rota nova nasce fechada para ela); um registro que não entra segurava para sempre a fila sem internet do aparelho (hoje cada um responde por si, com frase, e a falha do momento fica pendente); o Gestor Geral gravava pela fila o que a porta direta recusa; o compromisso marcado no mesmo instante da saída passava sem decisão, e a atividade concluída no mesmo instante era cancelada por cima (1810); quem dispensou o item da rotina se perdia quando ele entrava depois, e a criança que foi e voltou trazia a lista repetida (routine/1811); e sete tabelas recusariam a própria função com um dono do banco que não fosse superusuário (medications/1812). **Para o servidor do Pão** (§12.13): o vigia que religa o serviço travado, o teto de memória, os logs que giram, o espaço em disco na Saúde da implantação, as duas chaves cobradas na partida, as cópias fechadas para os outros usuários da máquina, o serviço sem a senha do dono do banco. **E o site do protótipo** tenta de novo quando o GitHub se atrasa, e só publica o push deste repositório. | ✅ |
| 403 | **As cores dos cargos** (escolhido pelo dono em 23/12, item 42 da pauta: *afinar com a cara nova*). Três cores de cargo eram, ao hex, a letra de uma pílula de estado: o educador a de concluída, o Líder Diurno a de atenção e a coordenação a de informação, contra a regra escrita no próprio `cargos.tsx`. Cada cargo fica na família que a equipe já conhece, em tom mais vivo, escolhido por conta e não a olho: letra branca com 5:1 ou mais, distância das quatro cores de estado, e distância entre dois cargos também para quem não distingue o vermelho do verde. O `as-cores-dos-cargos.spec.ts` refaz a conta, lendo o estado do `styles.css`. **E a foto grande abria com a barra do pé e as abas do perfil por cima**, desde a 399: o topo do perfil recorta o próprio desenho, e a folha aberta de dentro dele ficava presa ali; hoje o recorte sobe junto (`visual.css`, cobrado na `o-visual-numa-escala`) |
| 402 | **A rotina que era só dela, avisada à casa nova** (escolhido pelo dono em 23/12, item 62(b)). Na transferência, o item individual da rotina da casa de antes é copiado para a casa nova decidir (`routine_from_transfer`, routine/1809): em A rotina da casa, *Trazer para a rotina* abre a folha de sempre já preenchida, e *Não precisa aqui* dispensa. Nada entra sozinho. Todos da casa leem, decide a equipe técnica e a coordenação, com o aviso no sino (sem o nome da criança nem o item) e uma linha por criança no *Esperando por você*. O que a casa de antes tinha recebido e não decidira segue com a criança |
| 401 | **A saída pergunta dos compromissos** (escolhido pelo dono em 23/12, item 62(a): *perguntar na saída*). A folha da saída lista o que ainda está marcado para a criança, com a próxima data, e pede *Encerrar* ou *Manter na agenda* em cada um; sem uma resposta para cada, o banco recusa a saída inteira (`app_encerrar_na_saida`, activities/1808), de modo que o compromisso marcado entre abrir e confirmar não passa sem alguém ver. O encerrado sai da agenda e do Dia com o motivo da saída. A linha de hoje do item da rotina que era só dela se encerra junto, na saída e na transferência: ficava cobrada até o fim do dia. A folha continua aberta quando a gravação é recusada (antes fechava e perdia o motivo escrito) |
| 400 | **Os retratos, os plantões do mês, os painéis e os gráficos** (pedido do dono em 23/12: *modernize as fotos fakes das crianças, veja o que mais podemos melhorar visualmente, talvez os plantões do mês, gráficos, relatórios, dashboards, algum botão*). **Os retratos** do protótipo (`retratos.ts`, terceira versão): continuam desenho, e nunca rosto realista, agora com luz e sombra, cabelo com mechas, olhos com íris, roupa com gola, listra ou capuz, fundo em duas cores, óculos, boné, laço e tiara, e um jeito próprio de cada rosto; as vinte crianças escolhidas à mão, para a lista não parecer de clones, e o rosto maior na lista. **Os plantões do mês** eram um paredão verde: hoje cada dia é um cartão com o dia e a noite em pílulas, o que está em dia é quieto, a situação aparece também pelo desenho (o visto, o aviso, o lápis) e as ATAs do mês viram uma barra partida pela situação. A escala e a agenda usam o mesmo cartão. **Os painéis** (Painel, Ranking, Financeiro, Portaria): o número grande num quadro na cor da Fundação, com um arco quando ele é parte de um total, e um desenho em cada ficha; no Painel, o anel da ocupação toma o lugar da barra que repetia o gráfico de cima; no Ranking, uma linha por casa no computador; no Financeiro, o maior gasto em cima. No Período, o que entra no relatório se marca em pílulas; na Saúde da implantação, os sinais lado a lado; no Trabalho social, as conquistas em grade; na Cozinha, os botões do pedido lado a lado. **Três defeitos achados no caminho:** a pré-visualização dos relatórios dizia *é exatamente esta folha* e mostrava uma letra serifada, quando o Word sai em Arial (hoje a mesma, cobrada pela `o-visual-numa-escala`); o alto do Gestor Geral e da Subgerente quebrava em duas linhas a 1366 px com uma casa aberta; e as abas da ATA, das Ocorrências, da Equipe e das Transferências encostavam na capa. Sem rota, sem migração, os mesmos números |
| 399 | **A cara nova do sistema** (pedido do dono em 22/12: *veja o sistema dos atestados e tente fazer um ainda melhor, as telas e os botões podem ser mais bonitos, vamos superar*). O sistema dos atestados da Fundação foi aberto e fotografado ao lado do nosso, no computador e no celular. O que fazia o dele parecer melhor: um painel forte na cor da Fundação com a marca em branco, uma capa em cada tela, o fundo azul-claro no lugar do cinza e poucos contornos. **E um defeito nosso, que vinha de longe**: o menu, a barra do pé, os botões do alto e os atalhos da entrada saíam em **Arial**, porque a letra estava escrita como `"Plus Jakarta Sans", inherit`, que é inválido e o navegador descarta inteiro. Hoje, na camada nova `frontend/src/visual.css` (só para a tela; o papel não muda): a coluna do computador é um painel com o tom de cada tema, o coração da marca ao fundo e a tela aberta em branco; toda tela começa com uma **capa** (o título, a frase e os números), clara no computador e na cor forte no celular, onde não há coluna; o botão principal tem volume, e o alternativo e o secundário são brancos com sombra leve; os cartões, as abas, a faixa das telas irmãs, as tabelas, as contas em blocos, o perfil, a folha Mais e a entrada acompanham; os títulos de seção deixam a caixa-alta de 11 px com fio; o aviso que abre ganha o desenho do que trata no lugar do triângulo; e a borda larga e curva de um lado só saiu dos avisos, do Dia e da Chamada (a cor da casa virou uma barra reta por dentro do cartão). **O que não mudou:** as cores de estado, autor, cargo e casa, os nomes, a ordem das telas e o alvo de toque. No Dia, a capa vem antes do *Passou da hora*, que fica logo embaixo. O topo de quem troca de casa cabe numa linha em telas menores do que antes: a Subgerente a partir de 1280 px (era 1366), o Gestor Geral de 1366 (era 1440) e a Enfermagem de 1440 (não cabia em nenhuma). A primeira tarefa do dia ficou de 20 a 45 px mais abaixo. A `o-visual-numa-escala` lê também a camada nova e reprova letra que o navegador não aceita |
| 398 | **Os compromissos vão com a criança na transferência** (escolhido pelo dono em 22/12, item 57(a) da pauta). A consulta marcada para uma criança transferida continuava na agenda da casa de origem: o plantão de lá era cobrado por quem não mora mais ali, e o da casa nova não sabia da consulta. Hoje, no aceite, os compromissos daqui para a frente passam para a agenda da casa nova, com o local, as orientações e as datas desmarcadas, e a data que já passou continua na agenda da casa de antes. O corte é a hora da mudança, e não o dia: a consulta das 15h é da casa nova quando a criança mudou às 11h, e quem já tinha saído para a consulta volta com quem a levou. O responsável com nome só continua se atende a casa nova; senão, o compromisso fica com o plantão do horário, e quem respondia por ele fica escrito em `commitment_house_change` (activities/1807), por onde a agenda sabe de qual casa é cada data. A linha de hoje que ainda não aconteceu muda de lista no Dia, e o pedido de substituição aberto sobre ela se encerra. A rotina da casa e o compromisso da casa toda ficam. A folha de aceite e o aviso à casa de origem dizem isso. Cobrado pela `os-compromissos-vao-com-a-crianca`, com uma transferência pedida e aceita de verdade; sem o gatilho, reprova |
| 397 | **Quem pede a substituição não decide, e o combinado aparece uma vez só** (respostas do dono em 22/12 ao item 61 da pauta). O líder, a técnica e a coordenação pediam para ser substituídos e aprovavam o próprio pedido pelo Dia da Casa, enquanto a aba *Esperando por você* já não o mostrava a quem pediu; hoje decide sempre outra pessoa: o servidor recusa com frase (*Este pedido é seu: quem decide é outra pessoa*), a política do banco não alcança o próprio pedido (activities/1806), o Dia diz *Você pediu, outra pessoa decide* no lugar do Decidir, e o protótipo repete a regra. **Nos Combinados da equipe**, o cartão *O último combinado* repetia o primeiro da lista logo abaixo: saiu, e o mais novo vem uma vez, em cima, marcado como *O mais recente*. As três fotos da entrada antiga saíram da raiz do repositório. O caso novo da `o-que-espera-por-voce` prova a recusa pelo servidor e pelo papel da aplicação |
| 391 | **Os líderes no Esperando por você** (escolhido pelo dono em 19/12, era a pauta item 60(e)): o Líder Diurno e o Líder Noturno Geral ganham a aba dos Avisos com o que a regra de cada tela já os deixa decidir, sem permissão nova: a substituição (`PODE_AUTORIZAR_SUB`), o pedido para escrever na ATA do turno de cada um (`app_decide_escrita_na_ata(período)`) e, o Líder Diurno, a leitura da linha restrita (`app_decide_leitura_da_ata`). A lista mora no `esperando-por-voce.regra.ts`, lida pelo servidor, pela tela e pelo protótipo, que passa a filtrar a ATA pelo turno do líder como o servidor. A `o-que-espera-por-voce` cobra cada líder com uma ATA de cada turno, e os dois casos novos reprovam sem a regra. |
| 355 | **As revisões da 1760 e as decisões de 06/12 sobre a portaria** (pedido do dono em 06/12: *rode os ensaios que não rodaram e as revisões da 1760*). As revisões do `banco-de-dados` e do `auditor-seguranca-lgpd` acharam, e a people/1761 fecha: a espera vale no dia em que a pessoa chegou (`app_espera_de_hoje`; a de outro dia só se encerra como *foi embora*); *entrou* confere de novo a autorização, o combinado e se a criança ainda está na casa; os textos do portão têm tamanho (CHECK no banco, 60 no documento, 500 nas notas, 300 no motivo do limite); a portaria lê só a observação que a portaria escreveu (`app_visitas_do_dia_no_portao`, pelo cargo de quem escreveu na época), e da equipe da casa só que existe; a ordem das travas é a mesma em toda função (o contato, depois a espera); quem aguarda não entra por fora da espera (`espera_ja_aberta`); as leituras por intervalo de instantes e as casas do portão como conjunto (`app_casas_do_portao`, `ix_visit_wait_aberta_casa`); o limite pela hora do relógio de verdade (`clock_timestamp`) e em fila com as entradas; os dois ajudantes sem alcance fora da aplicação. **Decidido pelo dono em 06/12:** só a portaria registra se a pessoa entrou ou foi embora (`desfecho_da_portaria`, `REGISTRA_O_DESFECHO`); a saída e a volta das crianças pelo portão valem nas oito casas; o Líder Noturno Geral continua liberando, e passa a ser avisado (nível `lider_noturno`); o histórico das visitas fica legível em qualquer dia; e o limite por hora passa a ser também da coordenação (a sua casa) e do líder da portaria (`app_define_limite_de_visitas`), com a exceção que a casa abre não barrada pela hora cheia, e contando nela. Suíte `a-portaria-das-oito-casas` (13 casos) |
| 353 | **O líder da portaria cadastra os porteiros das oito casas** (pedido do dono em 05/12: *acesso ao pessoal da portaria, vamos fazer um para o líder da portaria e ele depois cadastra os demais*; decidido no mesmo dia: de todas as casas). Não é cargo novo: é a conta da portaria com a marca `lider_da_portaria` (identity/1759), que só o Gestor Geral e a Subgerência dão e tiram, na Equipe, em *Porteiros das casas*; o CHECK só aceita a marca na portaria, e um gatilho a tira quando o cargo muda. O líder ganha a aba **Porteiros** na Portaria (`frontend/src/porteiros.tsx`): cadastra o porteiro de qualquer casa da instituição, com a senha inicial mostrada uma vez e trocada no primeiro acesso; desativa com o motivo (as sessões se encerram, e o que ele registrou continua com o nome dele) e reativa. Não mexe na própria conta nem na de outro líder. Como a portaria não alcança casa pelas políticas, a lista e as casas vêm de funções SECURITY DEFINER com `search_path` (`app_porteiros`, `app_casas_para_porteiro`, `app_porteiro_criar`, `app_porteiro_ativo`, `app_marcar_lider_da_portaria`); cada ação vai à auditoria. Rotas `GET` e `POST /staff/porteiros`, `POST /staff/porteiros/:id/ativo` e `POST /staff/:id/lider-da-portaria`; `/users/me` diz `liderDaPortaria`. Suíte `o-lider-da-portaria` (6 casos) |
| 352 | **Encontros e visitas familiares e visitas institucionais** (pedido do dono em 05/12; decidido: na aba Família do perfil, e a institucional nos dois sentidos). O cartão *Encontros e visitas* registra o encontro com a família, a visita familiar e a visita institucional, com o dia, onde foi (na casa, na casa da família, noutro lugar; na institucional, o órgão veio à casa ou a criança foi ao órgão), o órgão, quem esteve e o relato. Nada se apaga. Escrevem a técnica, a coordenação, a gestão, os dois líderes e o educador; a Enfermagem lê (`encontro_ou_visita`, people/1758, com a escrita só pela `app_registrar_encontro_ou_visita` e a data pelo `app_hoje()`); `GET` e `POST /people/:id/encontros-e-visitas`, no catálogo da Acolhe+AI. Suíte `os-encontros-e-as-visitas` (5 casos) |
| 351 | **Registrar medicamento pela aba Saúde do perfil** (pedido do dono em 05/12; decidido: os mesmos cargos de hoje). O botão abre a folha da Saúde (`FolhaPrescricao`) com a criança já escolhida, para a Enfermagem, a coordenação e a técnica; o medicamento entra como rascunho e só vai à grade da casa depois de a Enfermagem ativar (fase 245). Sem rota nem migração nova |
| 350 | **A Coordenação Geral passa a se chamar Subgerente** (pedido do dono em 05/12: *o Marcelo não é mais coordenador geral, o nome trocou para sub gerente*). Só o nome que se vê: *Subgerente* como cargo e *Subgerência* nas frases, nas telas, nas recusas do servidor, no protótipo, no Guia, na Acolhe+AI e na descrição do nível de aviso (notifications/1757). Os códigos ficam (`coordenacao_geral`, `todas_as_casas`), e as migrações antigas não se tocam |
| 349 | **A etiqueta do cargo inteira na Equipe** (pedido do dono em 04/12: *roda o ensaio do celular e o por-cima também*, e o de acessibilidade). O do celular nas três letras (420 telas em cada) achou só com a Maior: **nos cartões da Equipe a etiqueta do cargo saía cortada** (*Psicopedagoga*, *Coordenação*, *Coordenação Geral*), porque os dados do cartão ficavam em duas colunas fixas abaixo de 420 px. Passam a uma coluna quando duas não cabem (`.membro-dados`, `repeat(auto-fit, minmax(min(100%, 120px), 1fr))`); com a letra normal, duas, como antes. O `ensaio:por-cima` nos catorze aparelhos (6.557 telas) e o de acessibilidade (1.491 telas, sete temas) sem achado; o do celular com a Maior repetido depois do conserto, sem achado. Sem rota, migração nem teste novo |
| 348 | **A letra Maior no celular pequeno** (pedido do dono em 03/12: *roda também a 360 px, na dúvida teste em todos os formatos*). O `ensaio:cabe` rodou nos nove cargos em 360, 390 e 1366 px com a letra normal, Grande e Maior, nove combinações; antes só se media a letra normal a 390 e a 1366. **Só a Maior a 360 achou**: no Dia da Casa, **o roteiro do turno em duas colunas partia a palavra no meio** (*passage-m*, *confirma-r*), e no perfil **o botão *Atendimento comportamental* vazava da barra de ações**. As duas grades passam a uma coluna quando duas não cabem (`repeat(auto-fit, minmax(min(100%, …), 1fr))` no `styles.css`); com a letra normal continuam duas. Depois do conserto, as rodadas a 360 e a Maior a 390 repetidas, sem achado. Sem rota, migração nem teste novo |
| 347 | **O fechamento sem brecha** (as revisões do `banco-de-dados` e do `auditor-seguranca-lgpd` sobre as 343 a 346, que pararam no limite da conta e voltaram no mesmo dia). **A nota retirada de um tipo que saiu da lista voltava a contar pelo Devolver**; **trocar o dia do fechamento depois de fechar um mês deixava dias que nunca mais fechavam** (o período agora começa no dia seguinte ao último fechamento que vale e termina na véspera do próximo, e o dia que está num fechamento devolve o próprio fechamento); **o fechamento gravava o resumo que recebia, de qualquer período, calculado noutra transação** (hoje o período tem de ser o da casa, o total e o número de notas do resumo são conferidos depois da trava, a trava da nota espera o fechamento, e o servidor conta de novo se uma nota entrou no meio); o nome do tipo aposentado voltava sem acento; o dia e o período de uma casa respondiam a quem é de fora; e o índice de quem comprou, que faltava desde a 161 (medications/1756). **E um PNG de 200 KB com 8000 por 8000 px levava o servidor a meio gigabyte ao montar a prestação em PDF**: a imagem com mais de 10 mil px de lado ou 50 milhões de px é recusada ao entrar e não é desenhada (`imagemGrandeDemais`, `folha.ts`), e a prestação para em 150 páginas de papéis; o Excel tira os caracteres que o XML não aceita e corta a célula no limite dele, e a marca d'água tira o caractere de controle do nome. Suíte `o-fechamento-sem-brecha` |
| 346 | **A casa não compra comida** (decisão do dono em 03/12: *a comida é paga pelo Pão, não tem compra de comida das casas, isso tudo fica com as cozinhas, que não entram no nosso sistema*). O tipo *Alimentação e despensa*, um dos oito da Fundação desde a 343, é aposentado: sai da lista dos tipos, da folha da nota e do gasto da casa, e nota nova nele é recusada por todo caminho (`app_tipo_de_gasto_vale` já recusava o tipo arquivado). **Nada se apaga:** a nota que já estivesse nele continua nele, na lista, na soma do período e na prestação. O tipo da Fundação, que não se arquivava, agora se aposenta por migração com o motivo no próprio tipo (`retired_reason`), e **a casa não recria o tipo com o mesmo nome** (o nome único valia só entre os ativos). No protótipo, a nota de demonstração do supermercado virou uma de material escolar. medications/1755; um caso novo na `o-financeiro-da-casa`, e a `a-prestacao-do-mes` sem nota de comida |
| 345 | **A marca d'água** (pedido do dono em 15/11: *quero que seja impossível tirar print do sistema, tirando os coordenadores e gestores; tem como a tela identificar um print pelo PC ou pelo celular e bloquear?*). Não tem: o print do celular é feito pelo aparelho e a página não fica sabendo, o recorte do Windows e do Mac passam sem aviso, e qualquer um fotografa a tela com outro celular; uma tela que prometesse o bloqueio daria uma segurança que não existe. Das medidas propostas, **o dono escolheu em 03/12 só a marca d'água, em todo o sistema**: o nome, o cargo, o dia e a hora de quem está olhando, claros e repetidos por cima de toda tela, para todos os cargos menos a coordenação (a da casa e a Coordenação Geral) e o Gestor Geral (`frontend/src/marca-dagua.regra.ts`, `marca-dagua.tsx`). É uma imagem de fundo, e não texto: não recebe toque, o leitor de tela não a lê e a busca da página não a acha; a hora anda sozinha; e **vai ao papel**, porque imprimir a tela é outro jeito de copiar. Suíte `a-marca-dagua` |

---

## 3. COMO RODAR

### Primeiro, o preparo

**O script não instala o PostgreSQL.** Numa máquina nova ele avisa e segue, e a
suíte morre com erro de conexão. Instale o 16 antes (`apt-get install -y
postgresql-16 faketime` — o `faketime` é o da rodada depois das 21h). Se o `apt`
recusar por causa de um repositório de terceiro que responde 403, tire esse
repositório do caminho: é do ambiente, não do projeto. **E o banco não
sobrevive entre rodadas do ambiente:** rode o preparo de novo antes de cada
bateria.

Três coisas caem entre uma sessão e outra: as dependências (que vêm de
`npm ci` **na raiz**, porque é um workspace), o PostgreSQL (que não é serviço e
para sozinho) e o Chromium dos ensaios.

```bash
bash scripts/preparar-ambiente.sh
# ou, para já exportar as variáveis:
eval "$(bash scripts/preparar-ambiente.sh --exportar)"
```

**Se o Chromium não baixar**, o preparo avisa e segue: a suíte e o `tsc` rodam
sem ele, só os ensaios ficam de fora. O caminho normal do Playwright busca o
binário no CDN dele, que em ambiente com saída restrita responde `403` e falha
**calado**. O script tenta o CDN e, se não passar, traz o Chromium de dentro de
um pacote npm. Liberar `cdn.playwright.dev` dispensa o contorno.

### Depois

```bash
# tipos — obrigatório antes de qualquer entrega
cd backend  && npx tsc --noEmit -p tsconfig.json
cd frontend && npx tsc --noEmit

# a suíte (precisa de PostgreSQL 16 rodando)
cd backend && npx jest

# o protótipo: um arquivo .html, sem servidor, sem banco
cd frontend && npm run prototipo
# sai em prototipo/rede-acolher-prototipo.html
```

O `globalSetup` do Jest derruba e recria o schema a cada rodada, roda as
352 migrações em ordem e aplica os seeds (`seed.ts`, `seed-fase2.ts`, `seed-fase4.ts`).

### Os ensaios — e por que cada um existe

`tsc` diz que compila. Nunca disse que renderiza.

| Comando | O que ele faz |
|---|---|
| `npm run ensaio` | percorre as 133 telas dos sete cargos oferecidos num navegador de verdade, cobrando que nenhuma deixe erro no console, que escreva alguma coisa e que não mostre `undefined` para quem lê. **Tela nova entra neste percurso.** |
| `npm run ensaio:fila` | corta o sinal, marca a chamada, fecha e abre o aplicativo, religa, e confere que **só o que o servidor confirmou** saiu do aparelho |
| `npm run ensaio:folhas` | os caminhos de documento até o arquivo baixar: abre a folha, tenta baixar com finalidade curta demais, baixa com frase válida, confere que o `.docx` chegou |
| `npm run ensaio:roteiro` | cobra que as 56 tarefas do roteiro do Marcelo tenham porta no cargo certo. Não simula a procura de uma pessoa — mas impede o fracasso barato: a tarefa não ter porta, e isso aparecer diante da equipe |
| `npm run ensaio:acessibilidade` | axe-core (WCAG 2.1 AA) em todas as telas de todos os cargos, nos oito temas — sete a mais por tema que o `ensaio` porque confere também a folha do "Mais" de cada cargo, aberta dezenas de vezes por turno. **Cor nova passa por ele antes de entrar** |
| `npm run ensaio:uso` | percorre os **sete** cargos **apertando os botões até o fim** — chamada, exceção, passagem, armário, cofre, internação, diário, pedido de lanche — e **lê de volta o que ficou gravado**. É o que pega o defeito que a tela não denuncia: a folha abriu, o botão salvou, e só o número estava errado. *Dizia "oito" aqui, e o roteiro dele também: era a Cozinha, que saiu do seletor na fase 83 — e por isso ele morria no meio* |
| `npm run ensaio:uso-celular` | o mesmo percurso do `ensaio:uso`, como um celular de 360 px com toque e o navegador em português (fase 184) |
| `npm run ensaio:celular` | os oito cargos a 360 e 390 px, todas as abas, o "Mais" e cada porta, 300 telas: cobra que nada ande para o lado nem passe da borda, que nenhum texto seja cortado ou vaze do botão, que nenhum botão encoste no vizinho, que nenhum alvo de toque tenha menos de 24 px e que nada fique atrás da barra. Guarda a foto de cada tela em `/tmp/ensaio-celular` (fase 184) |

**Fora do navegador:**

| Comando | O que ele prova |
|---|---|
| `npm run ensaio:producao` | que o sistema sobe **compilado** num banco virgem, com as migrações aplicadas pelo binário. O projeto passou 62 fases sem nunca rodar assim |
| `npm run ensaio:restauracao` | o ciclo inteiro num banco descartável: backup, restaura, confere as contagens e **abre o cofre com a chave do ambiente** |
| `npx tsx backend/scripts/ensaio-carga.ts 24` | escreve dois anos da Fundação inteira, portão, armário, notas, cozinha, escala e ATA incluídos, e mede 31 rotas com RLS. Foi ele que achou as três telas mais abertas respondendo em 8,5 s (fase 51) e as métricas do remédio em 15 s (fase 167). Pede banco recém-recriado |

### Contas do ambiente de teste

Senha `senha-dev-123`, todas `@paodospobres.dev`:

`coord.ai3` · `coord.ai4` · `educador.ai3` · `educador2.ai3` · `educador.ai4` ·
`lider.ai3` · `lider.noturno` · `tecnica.ai3` · `enfermagem` · `cozinha.ai3` ·
`gestor`

*A `cozinha.ai3` entrou em 09/09/2026: o cargo existia desde a migração 0010,
com tela, alcance e rota própria, e **nenhum usuário do seed o tinha**. O teste
do relatório da cozinha rodava com o token da coordenação.*

No protótipo entra-se com `coord.ai3@paodospobres.dev` e troca-se de função pelo
seletor **"Ver como"** no alto da tela.

---

## 4. ARQUITETURA

### 4.1 As quatro decisões de fundação

| Decisão | Por quê |
|---|---|
| **Monólito modular** NestJS + PostgreSQL, não microsserviços | 8 casas, ~160 acolhidos, dezenas de usuários simultâneos. Microsserviço prematuro é proibido pela regra 3 |
| **Sessões opacas no banco**, não JWT | o sistema precisa **revogar** sessão (aparelho perdido, desligamento, incidente). JWT stateless não revoga sem lista de bloqueio, que reintroduz o estado que o JWT evitaria |
| **scrypt** (nativo do Node) para senha, não Argon2id | Argon2id é melhor, mas exige dependência nativa compilada por plataforma — e isso fragiliza a implantação numa infra simples, que é a que a Fundação tem |
| **SQL explícito + RLS**, não ORM | autorizar no banco exige raciocinar sobre políticas, `SET LOCAL` e transações. ORM esconde o SQL e torna isso impossível de auditar |

### 4.2 O repositório

```
rede-acolher/
├── backend/
│   ├── src/
│   │   ├── kernel/        infraestrutura compartilhada (NÃO é domínio)
│   │   │   ├── contracts.ts    o vocabulário comum: AuthenticatedUser, TimelineEvent…
│   │   │   ├── database/       acesso ao banco com identidade aplicada (RLS)
│   │   │   ├── audit/          auditoria append-only
│   │   │   ├── events/         barramento + registro da linha do tempo
│   │   │   ├── documentos/     o contrato da folha e o gerador de .docx
│   │   │   └── common/         CPF, criptografia, segredo, fuso da instituição
│   │   └── modules/       19 partições, cada uma dona das próprias migrações
│   ├── test/              229 suítes (e2e contra PostgreSQL real + estáticas)
│   ├── scripts/           ensaio-carga.ts, migrador compilado
│   └── assets/timbre.png  a marca da Fundação, usada no documento em Word
├── frontend/
│   ├── src/
│   │   ├── screens/       43 telas React
│   │   ├── mock.ts        o "servidor de mentira" do protótipo
│   │   ├── docx.ts        monta o .docx NO NAVEGADOR — só para o protótipo, que
│   │   │                  roda sem servidor. No sistema real quem gera é o
│   │   │                  kernel, e é ele que registra a saída
│   │   ├── documentos.tsx pré-visualização em folha + downloads por setor
│   │   ├── api.ts         cliente HTTP, ErroApi, SemConexao e a porta da fila
│   │   ├── fila-offline.ts a fila local do aparelho (IndexedDB)
│   │   ├── App.tsx        navegação, abas, seletor de cargo do protótipo
│   │   ├── styles.css     design system, tema claro e escuro
│   │   └── visual.css     a última camada, só da tela: painel, capa, botões (399)
│   └── ensaio*.mjs        os ensaios de navegador
├── scripts/               preparar-ambiente.sh, backup.sh, restaurar.sh,
│                          ensaio-producao.sh, roteiro-em-word.mjs
├── prototipo/             rede-acolher-prototipo.html ← o que o Marcelo abre
└── docs/                  este arquivo, der.md, roteiro-marcelo, historico/
```

**As 19 partições:** activities, alignments, archive, assistente, checks, houses,
identity, incidents, medications, notifications, nursing, people, relogio,
reports, routine, shifts, statements, sync, timeline.

*A `relogio` nasceu na fase 103 e ficou fora desta lista até a 105: o conferidor
lê o NÚMERO colado ao substantivo — "19 partições" — e não os nomes ao lado.
**Lista escrita à mão ao lado de número conferido envelhece sozinha**, e é a
lista que alguém lê para saber o que existe.*

### 4.3 As quatro regras de fronteira

Cada módulo tem sempre três coisas: `index.ts` (a **porta pública**, único
caminho de entrada), `module.json` (manifesto com `depends` e tabelas) e
`migrations/*.sql` (o esquema **mora dentro do módulo**).

1. Um módulo importa do `kernel` ou da **porta pública** de outro — nunca de um
   arquivo interno alheio.
2. Só importa quem declarou em `depends`.
3. O `kernel` não importa módulo nenhum (a base não depende do topo).
4. Sem ciclos.

Nada disso é promessa: `test/arquitetura.spec.ts` lê os imports de todo arquivo
e falha o build se alguma regra cair.

**E o `search_path` das funções privilegiadas, desde a fase 102.** Toda função
`SECURITY DEFINER` — que roda como dona do banco — precisa dizer onde procurar
os objetos que usa. A conferência pergunta ao catálogo, e não ao texto das
migrações, por um motivo específico: **`CREATE OR REPLACE FUNCTION` apaga o
`SET` de uma função que já o tinha**, então quem olhasse só a migração que
fixou não veria a que redefiniu depois. Ao lado dela, a conferência de que a
aplicação **não pode criar schema nem objeto** — é essa condição que mantém o
risco teórico, e ela é uma concessão de distância.

**E o RLS, desde a fase 100.** `arquivo-tem-saida.spec.ts` pergunta ao catálogo
se alguma tabela está sem RLS — a garantia central do sistema, a que faz a casa
03 não ler a 04 porque o BANCO recusa, e não porque o serviço lembrou de
filtrar. Exceção só com motivo escrito, e exceção que deixa de ser usada
reprova. Ao lado, uma segunda: nenhuma tabela pode **negar tudo em silêncio** —
RLS ligado sem política, com a aplicação tendo privilégio, deixa a tela vazia
sem ninguém entender por quê. *A primeira versão desta segunda acusava
`user_invite`, e o errado era o teste: lá a aplicação não tem privilégio
nenhum, e a tabela só é alcançada por função `SECURITY DEFINER` — que é mais
fechado, não menos.*

**E a data que nasce no banco (fase 99).** `arquivo-tem-saida.spec.ts` pergunta
ao CATÁLOGO (`pg_attrdef`) se alguma coluna ainda tem `DEFAULT current_date` ou
`now()::date` — o dia do fuso do servidor, que depois das 21h em Porto Alegre já
é o dia seguinte. Pergunta ao catálogo, e não ao texto das migrações, porque um
`DEFAULT` antigo corrigido por `ALTER` some de `pg_attrdef` e não some do
`grep`. Vem com uma segunda conferência ao lado, que falha se `app_hoje()` e o
dia de Porto Alegre discordarem: sem ela, a primeira passaria num banco onde os
dois coincidem por acaso e ninguém saberia que não prova nada.

**E o SQL, desde a fase 96, num campo próprio.** As conferências acima leem
`import`. As migrações escapavam: **dez partições** liam tabelas de outras sem
declarar nada — `shifts` lendo a prescrição e a dose, `nursing` lendo a
restrição alimentar, `identity` lendo `house_stay`. Cada manifesto passou a
declarar `dependeDoEsquemaDe`, e o `arquitetura.spec.ts` cobra as duas direções:
uso não declarado reprova, e declaração que deixou de ser usada também.

**Por que campo próprio, e não `depends`:** são coisas diferentes, e uma delas
tem **ciclo**. `identity` lê `house_stay` de `people`, e `people` lê tabela de
`identity`; o mesmo entre `identity` e `archive`. Em código, ciclo é defeito e o
teste acima o proíbe; no banco, que é um só, a chave estrangeira aponta nos dois
sentidos e isso é normal. Jogar tudo em `depends` criaria 34 ciclos e derrubaria
a conferência que funciona.

**O que isso corrige na promessa abaixo:** remover um módulo não é só apagar a
linha do `import`. É preciso olhar quem lê as tabelas dele — `dependeDoEsquemaDe`
diz quem são, e agora dizer errado reprova.

**Remover um módulo:** apagar a linha do `import` e do array `imports` em
`src/app.module.ts`, apagar a pasta, rodar `npm test`. O teste de fronteiras
aponta qualquer resíduo. Isso foi verificado na prática duas vezes — removendo
`checks` e depois `incidents`, o sistema compila, sobe e a tela do educador
segue viva.

### 4.4 A linha do tempo não conhece ninguém

A linha do tempo é onde tudo se encontra, e por isso seria o pior lugar para
concentrar dependências: se importasse atividades, chamadas, medicamentos e
ocorrências, remover qualquer um quebraria a tela mais usada do plantão.

Em vez disso cada módulo **se registra** no `TimelineRegistry` do kernel,
entregando eventos num formato comum (`TimelineEvent`). Consequências:

- acrescentar um domínio à linha do tempo = escrever um provedor. Nenhuma linha
  da timeline muda;
- um provedor com defeito **não derruba a tela**: seus eventos ficam de fora e a
  resposta traz `incompleta: true` com a fonte que falhou. Plantão com linha
  incompleta e **sinalizada** é melhor do que tela em branco — ou, pior, uma que
  parece completa e não está.

O detalhe que fez isso funcionar: `ata_episode.incident_id` **não é chave
estrangeira**. O episódio aponta para a ocorrência sem depender dela para
existir; do contrário, remover `incidents` levaria a ATA junto.

**Os níveis de escalonamento são dados, não código:** quem recebe cada aviso
mora em `escalation_level`. Um nível desconhecido **falha** em vez de escalonar
para ninguém — antes, um erro de digitação viraria um aviso que nunca chegava,
em silêncio.

### 4.5 Autorização em duas camadas

A regra de negócio na aplicação **e** o RLS no banco, via
`DatabaseService.asUser()`, que fixa `app.user_id` por transação.

O sistema roda como `rede_app`, que **não** é superusuário — o RLS não se aplica
a superusuário, e um serviço conectado como `rede_admin` enxerga as oito casas
sem que nenhuma política reclame. Desde a fase 64 o serviço confere isso ao
subir e **recusa arrancar** se a conexão passar por cima das políticas.

Fora de escopo devolve **404 idêntico a inexistente**: negar de um jeito
diferente vazaria a existência do registro.

### 4.6 O fuso

`hojeNaInstituicao()` / `janelaDeConsulta()` no TypeScript; `app_hoje()` /
`app_fuso()` no SQL. **Nunca `new Date()` cru para decidir dia, nunca
`current_date` em migração.** Depois das 21h em Porto Alegre o UTC já virou, e
o sistema passa a datar hoje como amanhã — foi assim que uma autorização de
medicamento escrita à noite nascia vencida e o sistema recusava a dose a noite
inteira, com a autorização visível na tela.

### 4.7 O aparelho sem sinal

**Fila local em IndexedDB.** A operação feita sem internet fica guardada com o
horário do ato, sobrevive ao aplicativo fechar, sobe sozinha ao reconectar, e
**só sai do aparelho o que o servidor confirmou ter aplicado**. O que ele
recusou fica, com o motivo dele ao lado. O selo no cabeçalho diz quanta coisa
está guardada, e a folha separa o que sobe sozinho do que parou esperando gente.

**Confirmação de dose fica de fora, em aparelho nenhum.** O sistema roda no
celular de cada pessoa: não existe mais o aparelho único da casa que impedia a
mesma dose de ser confirmada em dois lugares. A recusa vem **na hora**, com a
frase — em vez de guardar e devolver rejeitado horas depois. O resto do turno
continua offline.

### 4.8 Os documentos em Word

O contrato da folha vive em `kernel/documentos/folha.ts` e o gerador de `.docx`
em `kernel/documentos/documentos.service.ts`; cada partição monta a folha do
documento que é dela. Dez rotas: `GET .../folha` (ver, **sem registrar**) e
`POST .../export` (finalidade obrigatória, **saída registrada**).

Ver não é exportar: quem lê o relatório na tela já podia lê-lo na tela. Tirar o
documento do sistema é outro ato, e tem nome de quem tirou e para quê.

A folha da tela e o `.docx` saem da **mesma estrutura** — duas versões
divergiriam no primeiro ajuste, e a pessoa conferiria uma coisa e entregaria
outra. **O papel (fase 165):** A4, margem de 3 cm no topo e à esquerda e de 2 cm
embaixo e à direita, **Arial 12**, texto justificado, entrelinha 1,5, timbre do
Pão dos Pobres com "Rede Acolher". *Até a 165 o protótipo saía assim (em Times)
e o servidor saía em Calibri 11 com margens de 1,9 cm: a folha aprovada não era
a entregue. O pedido de 25/09 pediu Arial 12, e os dois saem iguais.* A folha
pode ter `capa` (o timbre grande e a identificação, sem cabeçalho na primeira
página) e seção com `quebraAntes`. **As páginas de PDF** anexado viram imagem
por `kernel/documentos/paginas-do-pdf.ts`, que chama `desenhar-paginas.mjs`
num processo à parte (até 20 páginas por PDF, 30 s); PDF que não desenha sai
com a legenda dizendo que não foi reproduzido, e o relatório sai mesmo assim.

**A voz do documento** (fase 164): o que está escrito numa folha é lido por
juiz, conselheiro, família e equipe de outra casa. Ele diz o que houve e orienta
quem vai usar o papel, na linguagem da equipe. A justificativa de uma regra mora
no código e na tela; no documento, ela aparece como orientação (*Esta relação
substitui a anterior, que deve ser descartada*), nunca como defesa. A regra é o
item 10 do §5.

`frontend/src/docx.ts` continua no repositório por uma razão só — o protótipo
roda sem servidor —, mas deixou de declarar o contrato: ele importa o do kernel.

### 4.9 O design system

A fonte da verdade visual é `frontend/src/styles.css`, com a camada `visual.css` por cima (fase 399). O protótipo usa os mesmos
tokens.

**O princípio, que é a regra 7:** cor comunica **estado operacional** e
**categoria de atividade** — nunca julgamento, ranking ou pontuação sobre a
pessoa. Um chip vermelho significa "exige ação agora", jamais "criança
problemática".

**Nada depende apenas de cor.** Todo estado traz rótulo textual; a cor por autor
na ATA vem sempre com o nome escrito ao lado, porque cor não sobrevive à
impressão em preto e branco nem ao daltonismo.

**Dois canais na linha do tempo.** A **categoria** pinta a borda esquerda do
evento; o **estado** continua na pílula. São duas perguntas diferentes — "isto
é o quê" e "isto ainda exige alguma coisa de mim" — e quem faz a segunda às 23h
não pode ter de desempatar um matiz só. As oito categorias (Saúde, Medicamento,
Educação, Lazer e atividade, Alimentação, Saída, Ocorrência, Rotina da casa)
reaproveitam a paleta viva: nenhum matiz novo, porque cor inventada para uma
tela só é cor que ninguém volta a conferir. Cada evento traz o nome da
categoria **escrito** abaixo do título, e a legenda mostra só as categorias que
aquele dia tem — legenda fixa de oito itens ensina a ignorá-la. Categoria
desconhecida cai em "Rotina da casa", nunca em branco: borda sem cor no meio de
uma lista colorida lê-se como "esta não importa".

**A cor de cada pessoa é escolhida, e não repete na casa.** Antes saía de um
hash do id sobre seis tons — e hash colide: dois educadores do mesmo plantão
podiam receber o mesmo, e a cor deixava de distinguir exatamente onde
precisava. Agora a equipe técnica ou a coordenação escolhe, entre os oito tons
da paleta, e o servidor recusa repetir **dizendo de quem a cor é** ("já em uso"
obrigaria a tentar uma por uma). Quem escolhe não é a própria pessoa: se cada
um escolhesse a sua, o primeiro a entrar levaria o azul e a distinção viraria
ordem de chegada. A unicidade é **por casa** — oito casas dividindo oito tons
deixariam sete pessoas sem cor. Sem escolha, cai no tom automático de antes. E
a cor **não é proteção**: ela não impede ninguém de usar a conta de outro, quem
faz isso é a sessão.

**A tinta institucional**, extraída do logo da Fundação:

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--navy` | `#003262` | `#0A1B2C` | cabeçalho institucional |
| `--brand` / `--brand-solid` | `#005993` | `#7BC0EC` | ação primária, links, destaque |
| `--brand-soft` | `#E2EFF9` | `#152C41` | fundo de ação secundária |

**A paleta viva (estados).** Cada matiz tem dois valores: **vivo** (tinta de
fundo, borda, ponto da linha do tempo) e **sólido** (texto sobre tinta e chip
selecionado, com contraste AA). No tema escuro os papéis se invertem.

| Classe | Matiz | Significado |
|---|---|---|
| `.c-ok` | esmeralda | concluído, em dia, assinado |
| `.c-warn` | âmbar | pendente, agendado, aguardando |
| `.c-crit` | vermelho | exige ação agora, atraso, recusa, incidente |
| `.c-info` | azul | em andamento, informativo |
| `.c-med` | violeta | medicamento e conteúdo restrito |
| `.c-move` | ciano | deslocamento, saída, ausência externa |
| `.c-other` | rosa | "outro" com nota |
| `.c-mute` | ardósia | rotina, não aplicável, sem demanda |
| `.c-brand` | azul institucional | identidade, contagens neutras |

**Componentes:** `.appbar` · `.card` · `.tile` (indicador com faixa colorida) ·
`.pill` (estado) · `.opt` (opção viva selecionável) · `.notice` (aviso com barra
lateral) · `.kidcard` (avatar com iniciais) · `.seg` · `.tabbar` · `.sheet`.

**Temas:** claro, escuro e "sistema". Tokens em `:root`, redefinidos em
`@media (prefers-color-scheme: dark)` com guarda
`:root:not([data-theme="light"])` e de novo em `:root[data-theme="dark"]`.
**Nenhuma cor tem definição única dentro de media query.**

**Tipografia:** *Plus Jakarta Sans* (600–800) para títulos, rótulos, números e
chips — a voz institucional; *Atkinson Hyperlegible* (400/700) para texto
corrido, escolhida por ser desenhada para leitura difícil.

#### As três lições de contraste — regras, não estimativas

Conferidas por `npm run ensaio:acessibilidade`. **Cor nova passa por ele antes
de entrar.**

1. **`opacity` desbota o texto junto com a decoração.** Quatro listas usavam
   opacidade entre .55 e .62 para recuar o que já aconteceu — a dose
   administrada, a atividade concluída, a criança que saiu. A conta é
   multiplicativa: a linha de apoio, já cinza por ser apoio, caía para 2,3:1.
   **O que já foi resolvido recua pelo FUNDO e pelo peso**, nunca pela tinta:
   `background: var(--sunken)` e `font-weight: 600`.
2. **Toda tinta precisa passar nos TRÊS fundos claros** — `--surface`,
   `--ground` e `--sunken` —, não só no branco. `--muted` estava em 5,44:1 no
   branco e 4,49:1 sobre a superfície rebaixada: a mesma cor aprovada num lugar
   e reprovada no outro, por dois centésimos.
3. **A diferença entre 4,46 e 4,5 não se enxerga num monitor com luz.**
   Enxerga-se no corredor, às onze da noite. O âmbar da pílula "em atenção"
   estava nesse limiar — a tinta mais fraca da tela reservada justamente para o
   aviso. `--amber-solid` foi de `#B45309` para `#92400E`.

**As fontes do protótipo vão EMBUTIDAS** desde a fase 97 — subconjunto latino,
só os pesos que o CSS usa, 116 KB. Aberto sem internet, que é como o arquivo é
entregue, a letra é a mesma; e nenhuma abertura manda o IP de quem abriu para
um terceiro. Geradas por `scripts/gerar-fontes.mjs`, que roda no build; o
`fontes.css` e a pasta `fontes/` são gerados e não versionados. No sistema de
verdade, desde a fase 395, a letra desce em arquivo à parte, para não segurar a
primeira abertura, e fica guardada no aparelho.

### 4.10 Os testes que guardam a arquitetura

Além dos e2e, sete suítes estáticas — todas já pegaram erro de verdade:

| Suíte | O que ela cobra |
|---|---|
| `arquitetura.spec.ts` | as fronteiras entre partições **no código E no SQL** (`dependeDoEsquemaDe`, fase 96); o marcador `rls-join-ok:` obrigatório perto de todo JOIN; e, desde as fases 90, 91 e 96, **nenhuma função do banco nem serviço que confere o estado numa leitura e grava só pelo id** (regra 11), inclusive quando o estado mora em coluna de fechamento (`signed_at`, `revoked_at`, `answered_at`). As exceções são escritas por extenso, com o motivo, e exceção que deixa de ser usada reprova |
| `contrato-rotas.spec.ts` | toda rota chamada pela tela **existe** no servidor |
| `alcance.spec.ts` | as marcas `/* alcance:<área> */` lidas do código que roda |
| `documentacao.spec.ts` | toda tabela do banco aparece no `der.md` |
| `numeros-da-documentacao.spec.ts` | os números que este arquivo afirma batem com o código |
| `rotas-sem-porta.spec.ts` | as rotas sem tela são só as 14 declaradas com motivo — e o bloco **"ação sem botão"**: toda ação que os provedores de linha do tempo emitem (`medication.confirm`, `check.open`, `handover.sign`, `ata.view`, `incident.open`) é atendida pela tela do Dia **e** pelo `mock.ts` |
| `varredura-de-cargos.e2e.spec.ts` | **todos os cargos contra todas as rotas de leitura**, com id real, id inexistente e id que não é UUID, cobrando uma coisa só: nada devolve **500**. Ela não sabe o que deveria voltar; sabe o que nunca pode |
| `servidor-de-mentira.spec.ts` | o `mock.ts` não aponta para quem não existe — todo id de acolhido e de conta encontra alguém, quem assina um ato desta casa está no quadro dela, e **nenhum ensaio escolhe um cargo que o seletor não oferece**. Lê o código sem os comentários, senão a lição escrita ao lado do conserto derruba a suíte |

---

## 5. AS REGRAS QUE NÃO SE NEGOCIAM

1. **NUNCA publicar, nunca fazer deploy em produção, nunca usar dado real** sem
   autorização expressa. Construir e validar local, com dados fictícios.
2. **Segredo nunca no código.** O log da aplicação nunca copia conteúdo
   sensível — só ID e metadado. Vale para token de convite, link de acesso e
   código de aparelho.
3. **PROIBIDO, sem exceção:** WhatsApp ou envio de dados por WhatsApp; GPS ou
   rastreamento; conta compartilhada; acesso a outra casa fora das exceções
   funcionais; ranking de acolhidos e contagem por criança; pontuação de
   comportamento (**o ranking das casas e da equipe é permitido**, por decisão
   do dono do projeto em 14/11, para a Coordenação Geral e o Gestor Geral: a
   proibição protege só as crianças e os adolescentes; o número de uma casa
   pode somar o cuidado das crianças dela, e nunca mostra uma criança); decisão automática sobre diagnóstico, culpa, risco, punição,
   visita, medicação, destino ou transferência; exclusão simples ou silenciosa;
   sobrescrever registro fechado; CPF, diagnóstico ou conteúdo judicial em nome
   de arquivo; envio automático para Judiciário, Conselho Tutelar, MP ou saúde;
   acesso direto do educador ao Drive; módulo de alistamento militar; controle
   de cofre físico; microsserviços prematuros.
4. **Dado bancário e cofre de acessos:** só o coordenador da casa atual e o
   Gestor Geral, com reautenticação e log por visualização.
5. **PARTIÇÕES ISOLADAS.** Cada módulo no seu arquivo. Apagar ou acrescentar uma
   função não pode estragar nenhuma outra parte já construída.
6. **Toda ação tem autor e histórico.** Nada é anônimo, nada some.
7. **Cor comunica estado operacional e categoria** — nunca julgamento sobre a
   pessoa.
8. Função `SECURITY DEFINER` com `p_house` **SEMPRE** confere
   `app_house_in_scope()`.
9. Migração nova **NUNCA** usa `current_date`. Use `app_hoje()`.
10. **Documento que sai para baixar ou imprimir fala como a equipe de
    acolhimento, e não como quem construiu o sistema** (decisão da Fundação em
    27/09, fase 164). Relatório, folha, relação, ressalva, procedência e o
    roteiro da Casa 03: frase de profissional com experiência em acolhimento,
    em linguagem institucional. Sem travessão, sem palavra em maiúsculas para
    dar ênfase (sigla pode), sem aspas, sem falar do sistema, sem explicar a
    regra por trás do papel (*de propósito*, *não é avaliação*). A ressalva é
    escrita para o documento, e nunca é o aviso da tela reaproveitado. Quem
    cobra é o `a-voz-dos-documentos.spec.ts`, que lê do código todo texto que
    entra numa folha. A tela continua podendo explicar; o papel, não.
11. **O que o sistema ganha, a Acolhe+AI aprende na mesma fase** (pedido da
    Fundação em 08/10, fase 193). Rota de leitura nova entra no catálogo do
    `assistente/guia.ts` (com a consulta e a frase) ou em `FORA_DO_CATALOGO`
    com o motivo; tela nova entra no guia pela chave, com o que ela faz;
    ferramenta nova entra no `ferramentas.ts`, no `acolhe.tsx` e no guia; e
    botão novo que só abre um formulário de criação ganha `data-acolhe-abre`.
    Quem cobra é o `a-acolhe-conhece-o-sistema.spec.ts`, que nega por padrão.
    E ela escreve como colega: sem travessão, sem lista, sem narrar o que vai
    fazer.

---

## 6. AS REGRAS QUE NASCERAM DE DEFEITO

*Respeite-as como as de cima. Cada uma custou um defeito real, e quase todos
eram **silenciosos**: nenhum dava erro na cara de ninguém.*

**10. Nome de pessoa vem SEMPRE por `app_user_display_name(id)`** — nunca por
junção com `app_user`, que **tem** RLS de linha. `JOIN` some com a linha
inteira; `LEFT JOIN` some com o nome. As duas falhas são silenciosas: o
histórico do limite da casa voltava vazio para quem trabalha nela, e a agenda
mostrava o compromisso sem dizer quem vai levar a criança. Oito consultas
tinham o comentário `rls-join-ok:` afirmando que aquela tabela não tinha RLS.
**A marca pode mentir — e mentia.**

**11. Leitura para DIAGNOSTICAR não leva `FOR UPDATE`.** Sob RLS, um
`SELECT … FOR UPDATE` aplica também a policy de UPDATE, e a linha some — o
sistema responde **404** para algo que existe, a quem acabara de aprová-lo. A
atomicidade fica no `UPDATE … WHERE status = <esperado>`.

**E a metade que custou cinco defeitos (fases 89 e 90): sem `FOR UPDATE` E sem
o estado no WHERE, a leitura não protege nada.** `IF x.status <> 'esperado'`
seguido de `UPDATE … WHERE id = …` deixa quem chega durante o ato do outro
passar pela leitura, esperar a trava e gravar por cima — e as duas pessoas
recebem sucesso. Foi assim no retorno familiar, na recusa e no cancelamento de
transferência, no fechamento da ATA Geral e na mudança de combinado. **Estado
no WHERE, `IF NOT FOUND THEN RAISE` logo depois, e só então o histórico e a
auditoria** — senão o ato que perdeu a corrida deixa rastro de algo que não
aconteceu. A prova é `test/setup/corrida-no-banco.ts` (duas conexões, a segunda
vista PARADA na trava antes de a primeira confirmar); a conferência permanente
está no `arquitetura.spec.ts`, e foi vista acusando as cinco antes do conserto.

**E a sexta, no TypeScript (fase 91).** A triagem da Enfermagem fazia o mesmo
dentro do serviço: lia o estado, gravava a triagem e depois o estado com
`WHERE id = $1`. No serviço não há `FOR UPDATE` que resolva — sob RLS ele faz a
linha sumir —, então o caminho é o mesmo do banco: **o estado lido vai para o
WHERE, `rowCount` zero vira 409 com a frase, e a triagem só é gravada depois.**
Quando o desenho mora no serviço, a prova passa pela ROTA: `corridaPorHttp`, no
mesmo ajudante, trava a linha como dono do banco, dispara as requisições, espera
ver todas paradas e só então solta. A conferência dos serviços está no
`arquitetura.spec.ts`, com as exceções escritas por extenso — e exceção que
deixa de ser usada reprova.

**12. Agregação por casa confere o escopo ANTES de contar.** O RLS filtra as
linhas, e zero se lê como "casa vazia", não como "não é sua". **Zerar não é
recusar.**

**13. Suíte que muda estado compartilhado desfaz o que criou, e contagem em
teste é RELATIVA ao que já estava no banco.** Tabela
append-only guarda o que as outras suítes deixaram; a linha da própria suíte se
acha **pela frase que ela escreveu**, nunca pela posição. Uma suíte que contava
em números absolutos passava sozinha e derrubava uma rodada em três, conforme a
ordem dos arquivos.

**E um degrau acima, achado na fase 107: teste não guarda o resultado de uma
pergunta sobre AGORA.** `regressao-autoria.e2e.spec.ts` tinha
`const HOJE = hojeNaInstituicao()` no topo do arquivo, avaliado ao CARREGAR — e
a suíte inteira leva um minuto e meio. Numa rodada que começou às **23h58** e
terminou depois da meia-noite, dois testes reprovaram: um comparou o dia do
banco, já no dia seguinte, com um texto capturado no dia anterior; o outro pediu
a lista de um dia que tinha acabado. **Os dois relógios estavam certos e em
dia** — o que envelheceu foi a constante. Nenhum dos dois era defeito do
sistema, e os dois pareciam um, na única condição de relógio em que a suíte é
rodada de propósito. Agora é `hoje()`, lido na hora do uso: a janela de erro
passou de noventa segundos para alguns milissegundos. *A prova definitiva é a
próxima rodada que atravessar a meia-noite com os dois relógios reais — no
relógio real de agora ela passa, e isto está escrito porque a falha, quando
voltar, vai parecer qualquer outra coisa.*

**14. O `mock.ts` é o servidor de mentira, e precisa responder o que o servidor
responde** — não o que a tela quer. `GET /reports` servia sete campos e a tela
lia onze; `r.entregas.map(...)` derrubava a aba inteira, e no protótipo
funcionava. **Quando o servidor de mentira responde melhor que o servidor, a
demonstração ensaia um sistema que não existe.** O `contrato-rotas.spec` pega a
rota que não existe; não pega a rota que existe e responde outra coisa.

**E a metade que faltava, achada em 10/09: quando ele responde PIOR que o
servidor, a demonstração esconde um sistema que existe.** Cinco entregas das
fases 76–86 estavam invisíveis ou erradas no único arquivo que o Marcelo abre —
o campo da hora de sair plumbado e nunca preenchido; um id de acolhido com um
dígito de menos, que fazia a casa mostrar "— · sai acompanhado · Medida
disciplinar combinada com ele na quinta", um travessão no lugar do nome; uma
folha para a cozinha nomeando uma criança que não mora na casa; o histórico do
cofre registrando abertura excepcional por um Gestor que não existe; e o
"Ver como" trocando o cargo e **mantendo a pessoa**, o que fazia a cobrança de
relato da fase 79 nunca aparecer. Nada disso quebra: `tsc` está feliz, são
strings; a suíte está feliz, não toca no frontend; o `ensaio` está feliz, a
tela renderiza e "—" não é `undefined`. Agora é o
`servidor-de-mentira.spec.ts` que cobra.

**E a terceira vez, na fase seguinte à que existiu para acabar com isso.** A
fase 88 entregou um bloco que **some quando está vazio** — certo no sistema —, e
o servidor de mentira nascia **sem convivência nenhuma**. O `ensaio` e o
`ensaio:acessibilidade` passaram verdes sem nunca desenhar o bloco: a cor nova
não foi conferida, e o Marcelo abriria o arquivo sem ver a entrega. **Bloco que
some quando vazio precisa de dado no servidor de mentira, e o ensaio precisa
procurar o CONTEÚDO, não a porta** — o `ensaio:roteiro` cobrava que a aba
Passagem existisse, e ela existia. A regra geral não cabe numa expressão
regular; o `servidor-de-mentira.spec.ts` cobra o caso que aconteceu, e é o
exemplo a copiar no próximo bloco assim.

**E o avesso, na fase 92: o servidor de mentira respondendo MELHOR.** O perfil do
servidor devolvia os contatos como vinham do banco — `name`, `bond`,
`restricted` —, e a tela lê `nome`, `vinculoRotulo` e filtra por `ativo`.
**Contra o servidor de verdade, a seção de contatos saía vazia**, e com ela o
botão da experiência familiar. O protótipo mostrava tudo, porque o servidor de
mentira devolvia a forma certa. Nenhum teste comparava a forma do perfil com a
da lista de contatos. Achado ao construir a portaria, por uma sonda que chamou a
rota de verdade; hoje as duas usam a mesma consulta e a mesma função
(`contatoParaTela`), e `cadastro-da-lista.e2e.spec.ts` cobra que o contato do
perfil seja IGUAL ao da lista. **Rota que devolve a mesma coisa que outra tem de
devolver na mesma forma — e o teste compara as duas, não uma com a memória.**

**19. Ensaio que ESTOURA não é ouvido como ensaio que reclama.** A fase 83
tirou a Cozinha do seletor e não tirou dos roteiros. O `selectOption('cozinha')`
passou a dar timeout e derrubar o processo — no terminal isso se lê como
problema de ambiente, e o `npx jest` continuava verde ao lado. O `ensaio:uso`
morreu no bloco 7 de 13 por quatro fases: **59 das 114 cobranças deixaram de
rodar**, e entre elas o Gestor Geral, a exceção por medicamento, a escala e a
ATA da próxima equipe. Quando destravou, as 59 passaram todas — não havia
defeito atrás do travamento, e é isso que o torna caro: quatro fases de trabalho
entregues sem a rede que existia para pegá-las. **Um conferidor que morre em
vez de acusar é um conferidor desligado que ninguém desligou.**

**15. Escopo que se repete por linha vira CONJUNTO, não função por linha:**
`house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))`. Chamar
`app_house_in_scope` por linha custou **1 096 ms** na auditoria com 173 mil
linhas; o conjunto, 122 ms. E toda troca dessas vem com a prova de que o alcance
não mudou, **cargo a cargo** — ganho que muda regra é vazamento. **Desde a fase
167 vale para TODA política**, e o `alcance-como-conjunto.spec.ts` reprova a que
chamar `app_house_in_scope` ou `app_person_in_scope`: a regra existia havia
sessenta fases e só quinze políticas a seguiam, e as métricas do remédio num
ano levavam **15 segundos**. Para pessoa, `person_id IN (SELECT
app_pessoas_no_alcance())`, que vira tabela de hash; o arranjo serve às casas,
que são oito.

**16. Política de RLS pergunta o PAPEL antes do escopo por linha, e com `CASE`**
— o `OR` do SQL não garante a ordem, e o Postgres avalia a consulta por linha
antes de descobrir que o cargo já alcançava tudo. Custou **400 ms** numa tela
que responde em 36 ms.

**17. Filtro por DIA é faixa de `timestamptz`, nunca conversão da coluna.** Sob
RLS só predicado LEAKPROOF desce para o índice, e `timezone()` não é: o filtro
fica depois da política, que passa a rodar uma vez por linha do ano. Custou
**8,4 segundos** numa tela que responde em 47 ms. **Converta o PARÂMETRO.**

**18. Número que descreve o sistema não se escreve de memória nem se copia do
documento anterior: sai do código**, e é cobrado por
`numeros-da-documentacao.spec.ts`. Em 08/09 seis afirmações estavam erradas ao
mesmo tempo em três documentos, e duas discordavam entre si. Nada quebra, e é
por isso que é pior: quem retoma começa com crenças falsas e aprende a não
confiar no arquivo inteiro. Contagem que só cresce não é dado — escreva a
**data** e a **condição**.

### As outras que não viraram número, e continuam valendo

- **A dose suspensa continuava na grade.** Suspender mudava o status da
  prescrição e deixava as doses de HOJE com "Confirmar" ao lado. No dia seguinte
  ficava limpo, então ninguém percebia — e hoje alguém dava o remédio suspenso.
- **A atividade vencida era marcada e ninguém era avisado.** Depois da
  meia-noite, `markUnconfirmed` marcava a atividade das 21h e escalava só as de
  hoje. Todas as noites, em silêncio.
- **Policies que conferiam o cargo e esqueciam a casa:** a coordenação da Casa
  03 podia autorizar educador na Casa 04.
- **Rota que a tela mostra e ninguém consegue escrever.** O perfil desenhava
  cuidados essenciais, escola e equipe de referência sem porta de edição desde a
  fase 2. Não dava erro: o campo simplesmente vivia em branco.
- **Coluna criada e nunca lida.** A migração 055 criou as colunas da planilha
  real de benefícios — número, operação, agência, pendência bancária — e o
  serviço nunca as leu nem gravou. A planilha seguiu aberta numa pasta
  compartilhada.
- **Anexo que entra e não sai.** Dois armazenamentos eram write-only: o laudo do
  hospital entrava e não tinha rota de leitura.
- **Ação sem botão.** O servidor mandava `medication.confirm` para a linha do
  tempo desde a fase 12, e a tela do Dia não sabia o que era. Às 22h o educador
  via o remédio e não tinha por onde dizer que deu. Outras quatro ações estavam
  mudas do mesmo jeito.
- **Cargo sem usuário no seed.** A Cozinha existia em todo lugar — tela,
  alcance, rota — e **nunca havia logado**; o teste do relatório dela rodava com
  o token da coordenação.
- **No protótipo, o "Ver como" troca o cargo e mantém a pessoa** — qualquer
  verificação de autoria no `mock.ts` valia para todos os cargos, e a
  demonstração mentia justamente sobre a política mais estreita do sistema.

### Três armadilhas dos ensaios em Playwright

1. `text-transform: uppercase` quebra `includes` sensível a maiúsculas — use
   `/…/i`.
2. Roteiro preso a horário fixo falha em certas horas do dia, e isso **não** é
   defeito do sistema.
3. `getByRole('button', { name: /Mais/ }).last()` pega o "⋯" de uma linha de
   atividade, não a aba da barra de baixo — as duas têm "Mais" no nome
   acessível, e o ensaio "passa" navegando para lugar nenhum. Use `.first()`.

---

## 7. QUEM ALCANÇA O QUÊ

Aplicado em **duas camadas**: guards e serviços na API, políticas RLS no banco.
Escopos transversais são limitados pela **finalidade** do cargo.

### Escopo de casas

| Papel | Casas visíveis | Condição | Finalidade |
|---|---|---|---|
| Educador social | própria casa | plantão (janela T±10 **não implementada** — ver §11) | operação do plantão |
| Líder Diurno | própria casa | plantão ativo | operação + fechamento da ATA |
| Equipe técnica | própria casa | escala individual | técnica |
| Coordenação | própria casa | sem limite de horário | gestão integral da casa |
| Enfermagem | **8 casas** | escala própria | somente saúde |
| Líder Noturno Geral | **8 casas** | durante o turno (19h–7h, preliminar) | operacional mínimo |
| Gestor Geral | **8 casas** (abre 1 por vez, auditado) | sem limite | institucional |
| Cozinha | — | — | somente o relatório mínimo de alimentação |
| Admin técnico | infraestrutura | emergencial, temporário, auditado | sem acesso comum ao negócio |

*Os nove acima são os do enum `role_code` (migração 0010). **Não existe
"educador volante"** — ele foi documentado por engano na matriz antiga, foi
encontrado pelo ensaio de uso em 31/08, e voltou a aparecer na consolidação de
09/09 porque foi copiado de um documento em vez de sair do código. É a regra 18
cobrando pela terceira vez o mesmo pedágio: **cargo, como número, sai do
`role_code`.***

### Capacidades por papel

| Capacidade | Edu | Líd.D | Téc | Coord | Enf | Líd.N | Gestor |
|---|---|---|---|---|---|---|---|
| Ver linha do tempo / visão dos 20 | ✅ | ✅ | ✅ | ✅ | saúde | mínimo | ✅ |
| Criar/alterar agenda regular | — | urgente pontual | ✅ | ✅ | — | urgente pontual | — |
| Confirmar medicamento | ✅ se administrou | ✅ se administrou | — | — | ✅ se administrou | — | — |
| Cadastrar esquema de medicamentos (rascunho) | — | — | ✅ | ✅ | ✅ | — | — |
| Ativar esquema de medicamentos (a dose entra na grade) | — | — | — | — | ✅ | — | — |
| Marcar medicamento como exclusivo da Enfermagem | — | — | — | ✅ | ✅ | — | ✅ |
| Editar perfil estrutural do acolhido | — | — | ✅ | ✅ | saúde | — | — |
| Ver narrativas pessoais de educadores | próprias | não navega | ✅ | ✅ | — | não | apuração formal |
| Criar/desativar usuários | — | — | — | ✅ própria casa | — | — | ✅ com auditoria |
| Dados bancários / benefícios | — | — | — | ✅ casa atual + reauth | — | — | ✅ + reauth |
| Baixar Resumo de Saúde | plantão | própria casa | própria casa | própria casa | 8 casas | 8 casas no turno | ✅ |
| Assinar passagem de plantão | ✅ a própria | ✅ a própria | — | — | — | ✅ a própria | — |
| Confirmar recebimento do turno | ✅ individual | ✅ individual | — | — | — | ✅ individual | — |
| Fechar ATA | assina a própria | ✅ diurna | ✅ | ✅ | — | ✅ noturnas + Geral | — |
| Reabrir/corrigir ATA fechada | — | — | ✅ com motivo | ✅ com motivo | — | — | — |
| Abrir ocorrência | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| Encerrar etapa operacional da ocorrência | — | ✅ | ✅ | ✅ | — | ✅ | — |
| Validar ocorrência crítica (fechar) | — | — | ✅ | ✅ | — | — | — |
| Ver fala espontânea / sinais observados | autor | — | ✅ | ✅ | se saúde | — | — |
| Abrir anexo restrito | autor | — | ✅ | ✅ | doc. médico | — | — |
| Registrar comunicação externa | — | — | ✅ | ✅ | — | — | — |
| Ver caixas de transferência | — | — | ✅ | ✅ | — | — | ✅ |
| Conversar com a outra coordenação sobre transferência | — | — | ✅ | ✅ | — | — | ✅ |
| Aceitar ou recusar transferência | — | — | ✅ destino | ✅ destino | — | — | ✅ |
| Aprovar comunicação externa | — | — | ✅ | ✅ | — | — | ✅ |
| Auditoria (leitura) | — | — | — | própria casa | — | — | ✅ |
| Auditoria: entra-se pela CRIANÇA ou pelo REGISTRO — **nunca por pessoa da equipe**, e sem contagem (fase 112) | — | — | — | ✅ | — | — | ✅ |
| **O trabalho da equipe** — o que uma pessoa ou um setor registrou, com finalidade escrita e a consulta auditada; **sem contar nada** (fase 117, pedido da Fundação) | — | ✅ própria casa | ✅ própria casa | ✅ própria casa | — | — | ✅ as oito |
| **O painel das oito casas** — crianças, quem passou de ano, conquistas, reuniões, escala, internações, medicamentos, lanches, cestas, acompanhamentos, ATAs, ocorrências e gasto. É a TELA INICIAL dele (fase 120) | — | — | — | — | — | — | ✅ |
| **O relato da convivência familiar** — sem prazo, sem estado e quantas vezes for preciso; a porta abre na saída e não fecha nunca. *"Houve alteração"* é opcional e avisa a técnica e a coordenação (fase 122, correção da Fundação). **Quem alcança a casa escreve** — não há conferência de cargo, e é decisão escrita: a criança conta para quem ela confia | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **O período da casa** — *"uma ata geral de toda semana"*, de um dia a seis meses: o que aconteceu em texto, com a parte boa primeiro, *"quem não está comendo o quê"* e os números no fim. Texto de acesso restrito sai só como CONTAGEM, porque esta folha circula (fase 121, pedido da Fundação) | — | ✅ própria casa | ✅ própria casa | ✅ própria casa | — | — | ✅ as oito |
| **As contagens do trabalho** — por casa, setor, pessoa e tipo de ação. Ordem por NOME, nunca por total; **nenhuma contagem por criança**; aviso junto do número (fase 119, decisão da Fundação) | — | — | — | — | — | — | ✅ |
| Registrar conclusão **pelo colega** | — | ✅ | — | ✅ | — | ✅ | — |
| Delegar atividade em aberto | — | ✅ | — | ✅ | — | ✅ | — |
| Autorizar ou **recusar** substituição | — | ✅ | ✅ | ✅ | — | ✅ | — |
| Ver o painel do plantão | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Convidar para o primeiro acesso | — | — | — | ✅ própria casa | — | — | ✅ |
| **Registrar na casa**: ATA, Dia, internação, pedido à Cozinha, reunião e combinado, regra da casa, rotina, escala (fase 246, decisão de 25/10: o Gestor Geral lê e baixa os papéis, e escreve só a regra das oito casas) | conforme a parte | conforme a parte | conforme a parte | conforme a parte | conforme a parte | conforme a parte | — lê |
| Ler a escala de plantão da casa | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| Ler a ATA do turno anterior | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| Escrever linha na ATA do turno | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Ler e escrever a linha RESTRITA da ATA | — | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| Montar a escala — escalar, **substituir num gesto**, retirar, folha. Decisão da Fundação em 15/09: *"pela equipe técnica, o coordenador ou o educador líder"* (fase 123) | — | ✅ própria casa | ✅ própria casa | ✅ própria casa | — | — | ✅ |

### As regras invariantes

- **Conta individual; ninguém assina ou confirma por outro.** Uma exceção, com
  forma própria: o líder do turno e a coordenação podem **registrar** a
  conclusão de uma atividade comum por um educador que a realizou e não
  conseguiu registrar. Isso não é assinar por outro — o registro guarda os
  **dois nomes**, mais o motivo, e toda tela mostra os dois juntos.
  **A exceção não alcança dose de medicamento nem chamada:** numa, a confirmação
  individual é a proteção da criança; na outra, quem marca presença é quem olhou
  a criança.
- **Substituição tem os dois lados:** autorizar e **recusar**, esta com motivo
  obrigatório, porque quem pediu vai ler. O sistema não fecha pedido sozinho.
- **Primeiro acesso é por convite de uso único, 24 horas**, ao e-mail
  institucional. Quem convida **não vê o link**. Emitir convite embaralha a
  senha atual e derruba as sessões: a partir dali a única porta é o link.
- **O painel do plantão não é medição:** sem contagem por pessoa, sem ordenação
  por desempenho, sem histórico de deslocamento.
- **Fora de escopo = 404 idêntico a inexistente.**
- **Acesso excepcional** (gestor → narrativa pessoal) exige finalidade,
  justificativa, **reautenticação** e auditoria destacada.
- **Desligado = desativado.** Autoria e histórico preservados.
- **Alterar o relógio do aparelho não amplia acesso** — a janela é avaliada no
  servidor.
- **A linha restrita da ATA é fechada no BANCO**, não na tela. Quem não a
  alcança recebe a **contagem** — "há 2 observações restritas à coordenação" —,
  nunca o texto: sumir por completo criaria a impressão de que não existe.
- **A escala informa, não bloqueia.** Ela diz quem devia estar no plantão; quem
  cobriu um turno fora dela assina a passagem do mesmo jeito, com o aviso de que
  não constava.
- **Dose não se confirma sem sinal, em aparelho nenhum.**
- **ATA fechada não é sobrescrita:** correção é adendo, com antes e depois.
- **Violência ou suspeita, contenção, erro de medicamento e emergência de saúde
  não se encerram** sem validação técnica ou de coordenação.
- **Nenhuma comunicação sai do sistema para órgão externo:** registro, aprovação
  e entrega humana registrada. Não existe envio automático.

---

## 8. O QUE O SISTEMA FAZ HOJE

### 8.1 O ciclo do acolhimento

Admissão com motivo e capacidade; perfil; correção de cadastro com histórico
legível; **atualização dos dados descritivos** — cuidados essenciais, escola,
equipe de referência — guardando o que estava escrito antes; saída com motivo;
acervo histórico; e retorno como episódio novo.

**Casa cheia não bloqueia acolhimento**, exige justificativa registrada: uma
criança com guia na mão às 23h não pode esbarrar num CHECK, e a casa passa a
mostrar "21 de 20" em vez de o excesso virar vaga fantasma.

### 8.2 O cadastro

Filiação, RG, cartão SUS, foto de identificação no perfil, e os **contatos com
vínculo** — genitora, padrinho, tia, vínculo comunitário —, que o educador lê e
a técnica escreve. **Contato não se apaga: encerra-se com motivo.** Contato com
aproximação restrita aparece primeiro, com o motivo à vista. A **chave de acesso
ao processo** vive no cofre, com reautenticação e registro por visualização.

O **motivo judicial** do acolhimento é área restrita — equipe técnica,
coordenação e Gestor Geral. O educador não o lê nem consultando o banco direto:
saber por que a criança foi retirada de casa muda o olhar de quem cuida.

### 8.2.1 O que o plantão vê no perfil

Pedido do Marcelo em 09/09. A coordenação liga e desliga, **na própria casa**,
campos do perfil que o educador em plantão vê: escola, contatos, equipe de
referência, cuidados essenciais.

**A lista é fechada no código E no banco** (`CHECK`, migração 1130), e é ela
que separa isto da tela recusada em 27/08 — aquela deixaria a coordenação
alargar o **alcance de cargo**, e o isolamento entre as oito casas cairia por
dentro. Aqui não se alarga nada: escolhe-se, dentro de um conjunto revisado, o
que fica à vista de quem está no plantão. Os cinco que não são negociáveis não
estão na lista nem podem ser acrescentados por quem usa o sistema — motivo
judicial, narrativa pessoal restrita, cofre de acessos, benefícios e dados
bancários, ocorrência restrita —, e a tela **diz quais são**: tela de permissão
que mostra só o que dá para mexer faz a pessoa procurar o resto.

**Padrão ligado.** Nada mudou de comportamento quando a migração rodou.
**Desligar pede motivo; religar, não** — tirar um dado da vista de quem está com
a criança às 23h é o que alguém vai ter de explicar depois.

**E desligado não é invisível.** O perfil do educador continua dizendo que o
campo existe, quem desligou e por quê, e que a equipe técnica o vê. Sem isso ele
leria a ausência como "não há telefone da escola", e ligaria para ninguém —
**ausência que mente é pior do que recusa que explica**.

**O que ficou de fora, e é decisão do Marcelo:** a *agenda de consulta*, que ele
citou junto. Ela não mora no perfil. *Conferido em 10/11:* o educador já vê a
Agenda da casa pelo alcance do cargo (`alcance.ts`), e marcar continua com líder,
técnica e coordenação; a pergunta que sobra é o F14 do PARA-A-REUNIAO §0.

### 8.2.2 A pauta que quem trabalha na casa propõe

Pedido do Marcelo em 09/09, e a frase dele é a razão de tudo o que vem abaixo:
**"uma pauta recusada sem resposta é pior do que não poder propor"**.

Qualquer pessoa com alcance na casa propõe um assunto para a próxima reunião —
o educador e a enfermagem inclusive. Responde quem conduz: técnica, liderança
de turno e coordenação. **Recusar e adiar exigem resposta escrita**, e isso
está no serviço E no banco (`ck_pauta_recusa_responde`), porque é a garantia,
não a mensagem. **Adiar conta como recusar:** "fica para a próxima" sem uma
palavra é recusa com outro nome, e quem propôs continua sem saber se vale
insistir. **Aceitar não exige nada** — a resposta é o assunto aparecer na pauta.

**Quem propôs lê a resposta, e é avisado** — principalmente quando é não. Sem o
aviso, a resposta ficaria numa tela que o educador da noite talvez nunca abra.
E a leitura é de toda a casa: resposta que só a coordenação enxerga é a mesma
coisa que resposta nenhuma. O texto proposto é imutável, como o do combinado.

**O sistema garante o canal, não a qualidade da resposta.** Um "não é o
momento" atende à regra e não atende ao pedido. Por isso a tarefa 12.1 do
roteiro manda anotar a frase que a técnica escrever: se ela for burocrática, o
problema é de equipe, e nenhum campo obrigatório resolve.

**E o que foi decidido chega a quem não estava.** A reunião com combinados
dispara aviso para o plantão da casa e para o Líder Noturno Geral — que é o
caso que ele deu, "a maioria das reuniões é diurna e o noturno não vai". Até
aqui o combinado ficava *visível* para todos, que não é a mesma coisa que
avisar. Quem conduziu a reunião **não** recebe: avisar quem acabou de decidir é
ruído, e ruído ensina a ignorar aviso. Reunião sem combinado não dispara nada.

### 8.2.3 O estatuto: as regras de convivência

Última parte do pedido de 09/09, e a que ficou de fora da fase 94 de propósito.
**O combinado é operacional e datado**; a regra de convivência é permanente e
vale para quem chegar depois. Juntas, o estatuto envelheceria entre decisões de
terça, e a casa perderia o lugar onde se lê o que vale sempre.

**Dois alcances:** a regra da casa, que a coordenação escreve, e a regra da
instituição, que só a gestão geral escreve e que aparece nas oito casas sem que
nenhuma a edite. **Um público por regra** — todos, equipe, ou crianças e
adolescentes —, que é o que permite afixar no corredor só o que é delas.
**Mudar é escrever outra que substitui**, e a anterior continua legível:
quem foi advertido em março tem direito a ler a regra de março. **Revogar exige
motivo**, e nada se apaga. A regra pode valer **a partir de uma data**, e até
lá aparece na tela dizendo que ainda não vale — mas não vai para a folha
afixada, porque uma parede não tem como dizer "vale a partir de segunda" sem
confundir quem lê na sexta.

**O que o estatuto não guarda, e não vai guardar:** quem descumpriu, contagem
de descumprimento, e consequência prevista. Isso já tem lugar — a ocorrência,
com revisão técnica. Uma lista de infrações ao lado da regra transforma o
estatuto num instrumento disciplinar, e um histórico de "quantas vezes a Alice
quebrou a regra 4" é exatamente o documento que ninguém deveria poder gerar
sobre uma criança de 12 anos.

**O que ele ainda não tem, e é pergunta para a casa:** lugar para a criança
discordar. O estatuto é escrito pela coordenação; se existe assembleia ou
qualquer momento em que as crianças opinam, o sistema não mostra que a regra
passou por ali. É a pergunta 8 do roteiro, e é da Fundação — o sistema não deve
fingir que houve participação.

### 8.2.4 Os aniversários, e as casas pelo nome

Dois pedidos do Marcelo, anotados num bloco de notas e recuperados em 12/09.

**As casas pelo nome.** Ele foi literal: "só é que ele tivesse uma forma de
poder olhar as casas pelo nome, simples assim". A tela de unidades mostrava as
oito e os cartões **não abriam**; quem tem alcance em várias — o Gestor Geral,
a Enfermagem — ficava preso à primeira da lista. Agora o cartão abre o Dia
daquela casa, com uma faixa dizendo qual se está olhando e o caminho de volta.

**Os aniversários.** A data de nascimento já estava no perfil, mas o
aniversário só aparecia DEPOIS, como memória no álbum. Agora a casa é avisada a
sete dias, a três e no dia, e a faixa fica no alto do Dia — ele pediu
exatamente para ninguém ter de procurar, "pra não ter que ler papel na parede".
O botão **"A casa está ciente"** faz o aviso parar; sem isso o sistema repetiria
até o dia, e aviso que não para ensina a ignorar aviso. A lista aceita janela
maior, para a casa que junta os aniversariantes do mês — ele não sabia se é
assim, e as duas leituras cabem na mesma tela.

**O sistema não pergunta se houve festa**, e não vai perguntar. Uma casa com
crianças pequenas e uma de adolescentes fazem isso de formas diferentes, e "fez
festa" como campo é o primeiro passo para alguém cobrar o número depois.

**O que NÃO foi construído, e está na §10:** a visão de cima do gestor — "como
está o andamento da vida das crianças" em cada casa, com vários parâmetros, sem
entrar criança por criança. Ele foi explícito: **nada de competição**. Construir
isso adivinhando já deu errado uma vez, e virou a pergunta 9 do roteiro.

### 8.3 O turno

O **Dia** com a rotina versionada da casa e quatro filtros, entre eles **"Por
criança"** — uma linha por acolhido, em **ordem alfabética**, com o alerta
essencial primeiro. *Não é ordenado por pendência de propósito: se fosse, as
mesmas crianças ficariam no topo todo dia.*

Chamadas coletivas com conferência de mesa — e, no perfil de cada criança, o
bloco **Presença**, que mostra o que foi registrado dela nas chamadas dos
últimos catorze dias: só o que teve exceção por padrão, com a frase escrita ao
lado e com a correção, se houve. **Sem contar falta, recusa nem percentual** —
número na tela de uma criança é o começo de uma ficha de comportamento;
**painel do plantão** (quem está em quê agora); delegação e substituição, que são coisas diferentes — delegar é
passar adiante, substituição é quem vai sair pedindo.

**Desmarcar uma data sem cancelar a série.** O acompanhamento da Ana é toda
semana; numa semana a psicóloga desmarcou. A exceção é por data, com motivo e
autor, e **o dia continua aparecendo na agenda**, marcado como desmarcado —
sumir esconderia que o atendimento estava previsto e não aconteceu, e no mês
seguinte a ausência viraria esquecimento. A lista do turno não cria a
atividade daquele dia; remarcar desfaz sem apagar a linha. Desmarcam a equipe
técnica e a coordenação: o líder e a Enfermagem encerram a série, mas
desmarcar um atendimento é reorganizar o plano da criança.

**A hora de sair, a hora de estar lá, e o endereço.** A consulta é às 14h; a
casa sai às 13h, e entre as duas cabe o trânsito. O educador olha a hora de
sair. O endereço vem separado do nome do lugar, porque "UBS Bom Jesus" não se
digita no aplicativo do ônibus.

### 8.4 A escala de plantão

A coordenação monta por **dia e turno**, com hora quando o plantão não é o
inteiro, e **repete a cada N dias** para preencher o mês. "A cada 2" é o desenho
de uma **12x36** — e é por isso que a escala é por **DATA e não por dia da
semana**: o ciclo é de 48 horas e anda pelo calendário, e "toda terça a Joana" é
falso na terça seguinte.

O **turno sem ninguém** aparece escrito, a folha da parede sai em Word, e **nada
se apaga**: retirar é revogar, com autor — e retirar plantão que já passou exige
motivo, porque é a escala que responde quem estava na casa naquela noite.

**Sem contagem de plantões por pessoa em lugar nenhum.** Somar plantão por nome
é medir gente.

Com ela, **quem o sistema cobra por assinar a passagem passa a ser quem estava
escalado**; sem escala montada, ele **declara** que caiu no vínculo da casa — em
vez de fingir que sabe.

### 8.5 A passagem e a ATA

Passagem de plantão assinada uma a uma. **No fim da passagem, as doses do turno
aparecem** — confirmadas e sem resposta —, e quem assina **primeiro** escreve o
que houve com as que ficaram. Isso **não confirma dose nenhuma**.

Na ATA: o **⏮ Turno anterior** fica ao lado dos turnos de hoje, e **toda a
equipe da casa abre** — o educador inclusive, que antes só lia a passagem. Cada
linha escrita tem **autor, cargo e horário**, com cor por pessoa na borda e na
etiqueta, e o nome sempre escrito ao lado. A **linha restrita** à coordenação, à
equipe técnica e aos líderes é fechada no banco; quem não a alcança vê quantas
existem.

**A ATA Geral Noturna não se acha pela data.** Só o Líder Noturno Geral a abre,
e é abrindo que se descobre o id — nenhum outro cargo chega nela. É limitação
viva, e é metade da decisão §10.2: perguntar quem lê a ATA Geral de dia é
perguntar por onde ela seria achada.

Também: ATA por turno (diurna e noturna, cada uma com as suas assinaturas),
episódios do turno com relato imutável e ciência nominal, **ATA Geral Noturna**
e o Arquivo das ATAS por dia, semana ou mês. O plantão noturno **pertence ao dia
em que começou** (19h–7h) — sem isso, quem abria às 23h50 e quem abria às 00h10
criavam dois plantões para a mesma noite.

### 8.6 Saúde e medicação

Grade de doses confirmada **uma a uma por quem administrou**; triagem de
evoluções com assinar **ou devolver pedindo complemento**; armário com duas
ações ("Chegou remédio" soma, "Conferi o armário" substitui e pede motivo);
esquemas de medicamento (rascunho, na grade, suspenso); suspensão que tira a
dose da grade **dizendo por quê**; histórico de saúde do acolhido; emissões do
Resumo.

**Na entrada, a validade que fica é a MAIS PRÓXIMA** entre a que havia e a que
chegou: lote novo e longo não apaga o lote velho que ainda está na gaveta.

**O remédio que vai junto.** Quem está com a família saiu da grade — a casa não
é lembrada da dose das 20h porque não é ela quem vai dar —, e o efeito colateral
era o remédio sumir de todo lugar. A folha timbrada diz o que a criança leva:
medicamento, dose, horários e quantidade, com aviso em destaque quando há
medicamento que, na casa, **só a Enfermagem administra** — essa restrição não
viaja com a criança. **Ver e dar baixa são atos separados:** a folha pode ser
gerada quantas vezes for preciso, e a baixa acontece uma vez só. O movimento é
`saida_com_acolhido`, **nunca `consumo`**: a casa não deu a dose, e registrar
como consumo faria o histórico dizer que ela administrou o que ninguém viu
ninguém tomar. A contagem conta **cada horário de cada dia**, do dia em que a
criança sai ao dia em que volta, os dois inteiros: a casa manda a dose do dia do
retorno, e a folha diz isso, e só nos dias em que a receita vale: o tratamento
que termina no meio da saída vai até o último dia dele. Até a fase 228 ela contava
os dias e não os horários, e o remédio de duas vezes ao dia saía pela metade
(medications/1658); até a 229, não olhava o começo nem o fim da receita (1659).

**A dose confirmada registra `consumo` no histórico do armário, e o histórico
ABRE.** O número já caía desde a fase 6; faltava o histórico dizer por quê — ele
mostrava caixas chegando e nenhuma saindo — e, até a fase 109, faltava o lugar
de olhar: cada item do armário tem agora o botão de olho, com o que entrou, o
que saiu pela dose, o que foi com a criança e o que a conferência ajustou, cada
linha com motivo e com o nome de quem a fez. **Sem contagem por pessoa**: somar
movimento por educador é medir gente. Recusada, não administrada e indisponível não
consomem nada, que é para isso que esses estados existem separados.

**A nota fiscal** fica junto do armário, com o que foi comprado, o gasto e o
papel digitalizado — e o resumo diz quantas linhas estão **sem o papel**, que é
o que trava a prestação de contas no fim do mês. Sem data de validade: a
Fundação presta contas do gasto, e validade é assunto do armário, que já a tem.
O educador não lê: nota fiscal é documento financeiro, e não há nada nela que
ajude o turno.

**A receita digitalizada** fica junto da prescrição que ela autoriza, e nasce
restrita — o educador administra a dose e vê o esquema, mas a receita traz CID e
o nome do prescritor, e isso não muda o que ele faz às 22h.

**Estoque baixo é sinalizado à mão, com o nome de quem sinalizou** — não há
mínimo automático, porque só a equipe sabe o que é pouco em cada caso: dois
frascos de um xarope eventual sobram, e dois de um contínuo acabam na quinta.

**Quem dá o remédio:** a Enfermagem atende das **9h às 17h**; fora disso
administra o **educador de plantão**, conforme a bula do acolhido. O que existe
é a **exceção por medicamento** — "este só a Enfermagem dá" —, marcada no
esquema com motivo obrigatório e antes-e-depois; o educador barrado **lê o
motivo**, e a dose continua aparecendo na linha dele sem botão, porque ele
precisa saber que há remédio às 22h para chamar quem pode.

Cadastram esquema a Enfermagem, a coordenação **e** a equipe técnica, porque a
criança volta da consulta com a receita às 20h. **Quem ativa é só a Enfermagem**
(decisão de 25/10, medications/1664): o que a coordenação ou a técnica cadastram
de noite fica como rascunho, com a foto da receita, e não gera dose nenhuma; a
Enfermagem é avisada (nível `enfermagem`, com a criança e sem o remédio) e
confere e ativa de manhã. A dose daquela noite o educador dá conforme a receita e
escreve na ATA. O Gestor Geral deixou de cadastrar, porque não está na casa
quando a receita chega; continua suspendendo, como antes. A trava está no
servidor e no banco: a política de inserção pergunta o cargo e o alcance, e um
gatilho recusa a passagem de rascunho para ativa por quem não é a Enfermagem.

*O protocolo por período e a autorização nominal deixaram de decidir, não de
existir: guardam o que a casa decidiu enquanto ninguém sabia o horário da
Enfermagem.*

### 8.7 A criança no hospital

A **internação** tira o acolhido da linha do dia — chamada, grade e rotina — sem
tirá-lo da casa: **a vaga continua ocupada**, e ele volta sozinho na alta. Abrem
e encerram a equipe técnica e a coordenação; o diário do período aceita anexo do
hospital e **não cobra registro diário de ninguém**; a medicação dada lá entra no
histórico de saúde e na folha da Enfermagem **com a origem escrita em cada
linha**, e nunca na grade da casa.

O educador vê **"no hospital"** na lista de acolhidos, e desde a fase 369
(decisão do dono em 09/12) lê a internação das crianças da casa no perfil: o
hospital, o motivo, as datas e o desfecho. **O diário, a medicação do hospital e
os anexos** continuam com a Enfermagem, a técnica, a coordenação, os líderes e
quem acompanha a criança no hospital.

### 8.7.1 Acolhido em experiência familiar

A criança sai para passar dias com a família de origem ou com o padrinho. Sai
da chamada, da rotina e da grade — **e a vaga continua ocupada**, como na
internação. Volta sozinha quando alguém registra a chegada, e o nome veio do
papel: é uma das seções que o LIVRO ATA da Casa 03 já preenche.

**Não há autorização judicial amarrada.** Quem autoriza é o Juízo, em papel, e o
sistema não teria como conferir — um campo "autorizado" não verificável
pareceria conferência. O acolhimento registra que a criança vai, e fica no
perfil dela.

**Contato com aproximação restrita é barrado, não avisado.** A saída aponta para
um contato já cadastrado (digitar o nome à mão permitiria escrever qualquer um),
e no contato restrito o botão nem aparece — o servidor recusa de qualquer jeito,
com a frase dizendo o motivo.

**O aviso é sobre o relógio, nunca sobre a criança:** "volta sex 18:00", depois
"chega às 18:00 — fiquem de olho" na última hora, e "previsto 18:00 · retorno
ainda não registrado" se a hora passar. O sistema não chama isso de evasão — não
voltar às 18h e evadir são coisas diferentes até alguém apurar (regra 3).

**Quem recebe registra:** o educador de plantão fecha o retorno. Exigir a técnica
às 18h de domingo deixaria a criança marcada como fora da casa a noite inteira.
O campo da chegada pede **fato observado**, não rótulo.

**E o retorno ECOA na passagem e na ATA do turno.** Era registrado no perfil e
ficava lá: ninguém abre vinte perfis às 19h para descobrir que a Alice chegou
às 18h10. O bloco mostra quem **voltou** (com a hora, quem recebeu, como ela
chegou e **o que trouxe de casa**), quem **saiu** e quem **continua fora**, com
a hora de voltar — este último não estava no pedido e é o que o turno seguinte
mais usa: uma criança que saiu na terça e volta no domingo não apareceria em
nenhum turno se o recorte fosse só o das bordas, e é nos dias do meio que
ninguém sabe o que está acontecendo. **Uma função serve as duas telas**: duas
consultas quase iguais divergiriam no primeiro ajuste, e aí a passagem diria uma
coisa e a ATA outra sobre o mesmo domingo.

**"O que ela trouxe de casa" é campo próprio; "se houve alteração" não é.** O
Marcelo pediu os dois. O primeiro é fato logístico do turno seguinte — veio
remédio que não é o da grade, veio roupa para lavar antes da escola de segunda,
veio o documento que a técnica esperava — e é a única das duas coisas que
alguém tem de FAZER algo a respeito. O segundo é respondido pelo campo de fato
observado, e **de propósito não virou um sim/não**: "alteração: sim" atravessa
seis meses e um relatório judicial muito depois de o detalhe ao lado ter sido
esquecido, e é o §8.14 inteiro. *Decisão minha, registrada: ele pediu a
palavra, e vale contar isso a ele quando levar.*

**O retorno é um só.** Duas pessoas registrando a mesma chegada ao mesmo tempo
— a educadora na porta e o líder no celular — recebiam sucesso as duas, e a
segunda **sobrescrevia** a primeira: outro texto, outro nome em quem recebeu. A
1080 põe o estado no `UPDATE` (regra 11), e a segunda recebe "o retorno desta
saída já foi registrado". Achado na verificação da 88, com teste de duas
conexões que reprovou antes do conserto.

**O dia do retorno já conta como de volta.** Se contasse como fora, a criança que
chegou às 16h passaria a noite em casa com a grade vazia e ninguém seria
lembrado do remédio das 20h. O custo — as doses anteriores à chegada, naquele
dia, reaparecem sem confirmação — é o menor dos dois, e quem fecha o turno
escreve o que houve.

### 8.7.2 Sair sozinho

Há adolescentes autorizados a ir sozinhos à escola, ao curso, ao trabalho. A
autorização é um **estado** — sai sozinho, sai acompanhado, não sai sozinho —,
com motivo, autor e prazo de revisão. Na lista da casa, de manhã, aparece só
quem **não** está simplesmente liberado, com o motivo escrito ao lado: a lista
inteira todo dia vira paisagem.

**Não existe pontuação de comportamento** (regra 3), e um teste guarda isso por
expressão regular para que não volte por uma refatoração. O motivo é prático: o
número viaja e o motivo fica para trás — daqui a seis meses "40" continua na
tela e "quebrou a porta três dias depois da visita da mãe que não veio" não
continua. Duas crianças com dois números na mesma lista já é comparação, mesmo
sem tela de ranking. E o número tira o autor: "o sistema tirou a saída dele" no
lugar de "eu decidi, e foi por isso" — e a segunda frase é a que sustenta a
conversa com o adolescente.

**Ausência não é liberação:** sem registro, a tela escreve "sem definição, a
casa faz o que sempre fez". **Nada se sobrescreve:** decisão nova encerra a
anterior, e o histórico responde "por que ele perdeu a saída em março".
**Suspensão exige prazo**, porque medida sem prazo vira permanente por
esquecimento. E **o prazo não devolve a autorização sozinho** — vencido, o
sistema lembra que combinou revisar e mantém o que está valendo. O motivo é
exigido **inclusive para liberar**: é a decisão que a técnica vai defender numa
audiência.

### 8.8 Ocorrências

Categorias; relatos independentes por autor; **registro protegido** (fala
espontânea e sinais observados) com política mais estreita; contenção com campos
próprios; síntese técnica; comunicação externa registrada — nunca enviada pelo
sistema. Caso de medicamento **não fecha sem síntese**, e a ordem é primeiro a
etapa operacional, depois a análise.

**A cobrança de relato.** Ao abrir ocorrência de violência ou suspeita,
conflito com agressão, contenção, erro de medicamento ou emergência de saúde, o
sistema pede o relato a **quem estava escalado naquele dia** — não a quem tem
vínculo com a casa. Sem escala montada ele **declara** que caiu no vínculo, em
vez de fingir que sabe quem estava lá. A pergunta é objetiva e **não descreve o
fato**: quem só vai dizer que não estava lá não deve receber o episódio inteiro
num aviso. Quem não viu marca "Não presenciei" num toque — e isso **é
responder**: fica relato com autor e horário, porque a diferença entre "não vi
nada" e "ninguém perguntou" é toda a diferença seis meses depois. Qualquer
pessoa pode acrescentar relato depois, cobrada ou não: a criança às vezes conta
dias depois. Equipe técnica, líder e coordenação veem **quem escreveu e quem
falta** — nome e estado, nunca o texto de ninguém; entre pares isso viraria
pressão de colega, e o relato tem de nascer do que a pessoa viu. **Quem marca a
categoria é quem abre:** o sistema não decide sozinho o que é grave.

### 8.9 Documentos

Dossiê do acolhido em cinco categorias com anexo real, prévia antes de enviar e
aceite separado; álbum de vivências; arquivo documental com fila de cópia; e as
folhas em Word com timbre — ATA, ocorrência, saúde, grade, combinados,
relatório, escala.

**Pré-visualização e download por setor:** toda folha abre na tela com a cara do
papel antes de virar arquivo. A Enfermagem baixa a saúde de um acolhido e a
grade do dia; a técnica baixa ATA e ocorrência; a coordenação e a gestão baixam
tudo.

A **grade "para colar na parede"** sai com horário, nome e medicamento, **sem
diagnóstico**, e com um aviso na própria folha de que corredor e mural aberto
não são lugar para o nome de uma criança ao lado do remédio dela.

### 8.9.1 A cozinha, sem a cozinha no sistema

A Fundação decidiu em 09/09 que a cozinha **não entra no sistema** por
enquanto. O que a casa faz é gerar documentos e entregá-los — em Word, com
timbre, porque circulam entre setores.

Isso muda o cuidado com o conteúdo: uma tela tem alcance, um **papel não tem**.
Ele fica em cima de bancada e é lido por quem passa. Por isso as três folhas
carregam o mínimo — nome pelo qual a criança é chamada, data, quantidade —, e
nunca diagnóstico, CPF, motivo judicial ou o motivo de uma restrição.

**Solicitação de lanche** e **solicitação de cesta básica** nascem da aba
"Pedidos para a cozinha". Pede **qualquer educador ou líder**: quem percebe que
falta lanche para a saída de sábado é quem está no turno, e o controle aqui é de
**autoria** — fica o nome —, não de acesso. A finalidade é obrigatória, porque
"1 lanche" sozinho obriga a cozinha a adivinhar.

**Não há trava de data.** A casa tem dezenove crianças e no dia chega a
vigésima: o lanche sai de qualquer jeito, e recusar o registro só faz a
contagem do mês nascer errada. As 48 horas que a cozinha pede para se organizar
são combinado entre pessoas, e o sistema não é o lugar de impor.

**Cancelar não apaga:** o pedido continua na folha, em seção própria, com o
motivo — a cozinha pode já ter comprado, e "sumiu do sistema" não desfaz compra.

**A tabela de restrições é uma VISTA** da mesma `food_restriction` que a equipe
técnica e a Enfermagem escrevem. Tabela à parte divergiria no primeiro ajuste, e
é aí que uma criança come amendoim.

**A contabilização** separa **porções** de **pedidos**: vinte lanches para a
saída do grupo é um pedido e vinte porções, e confundir os dois faz a casa
parecer que pede pouco. Conta também cestas, crianças alcançadas, cancelados e
**quantas pessoas distintas** pediram. Não conta quanto cada educador pediu: a
autoria de cada pedido tem nome na lista e na folha, mas somar por pessoa é
medir gente.

### 8.9.2 A portaria, sem a portaria no sistema

Como a cozinha: a portaria **não entra no sistema**, recebe uma folha em papel e
confere quem chega. Quem gera a folha é a equipe técnica ou a coordenação.

**Estar no cadastro não é estar autorizado.** O contato diz quem é da vida da
criança; a folha diz quem a casa deixa entrar. A autorização é uma marca no
contato, dada pela técnica ou pela coordenação, com o nome de quem deu e quando
— é essa pessoa que responde por quem entrou. Um tio recém-localizado ou a
técnica do CRAS não aparecem na guarita como liberados só por não terem
restrição.

**Contato com aproximação restrita nunca é autorizado**, e isso está no banco
(`contato_restrito_nao_visita`), não só na tela. Contato encerrado perde a
autorização junto. **A folha não diz quem NÃO entra**, nem por quê: numa
guarita, "proibido de ver a criança" já conta uma história. O custo — a
portaria só sabe que a pessoa não está na folha, e liga para a casa — está
escrito para o Marcelo (roteiro, §8, pergunta 6).

**O CPF vai impresso** (decisão dele de 09/09, levada ao DPO, §11). Guardado
normalizado; inteiro na tela só para quem escreve no cadastro, mascarado para o
educador. **As fotos:** a da criança sai sempre — a foto de identificação "não
entra em documento nenhum por padrão", e esta folha é o pedido que a tira de lá
—, e a do visitante é **opcional**; sem ela, a folha marca "pedir documento com
foto". Travar a folha em quem ainda não trouxe foto deixaria o visitante de
verdade do lado de fora. O servidor embute as fotos no Word; o protótipo mostra
a marca "foto" no lugar, porque o gerador dele não embute imagem.

A folha não traz motivo de restrição, observação do contato, motivo judicial nem
diagnóstico — procurado no Word **aberto** pela suíte, com frases-sentinela, e
visto reprovando quando o serviço foi sabotado. Ela diz que vale até ser
substituída; quem recolhe a anterior é pergunta para a casa.

### 8.10 Coordenação e gestão

Equipe e convites de primeiro acesso; o cadastro dos **aparelhos institucionais**
(que hoje é cadastro e não decide mais nada); transferências entre casas com as
duas caixas, conversa entre as coordenações dentro do sistema e recusa com
motivo que **aparece na outra casa**; cofre de acessos cifrado (AES-256-GCM,
chave no ambiente, abertura por comando que exige finalidade e **registra antes
de devolver**); benefícios e dados bancários com reautenticação e log por
visualização, com a **pendência bancária** primeiro na lista e exigindo uma linha
dizendo qual é; acompanhamentos com aprovação de segunda pessoa; relatórios que
saem do rascunho por um ato declarado e são aprovados por outra pessoa; a
**Sincronização** — o que este aparelho enviou, e os conflitos que esperam a
frase da equipe, **com as duas versões inteiras e nenhuma destacada**; o
**Painel das unidades** (ocupação, fluxo, pendências, o quadro de cada mês, na
ordem do código da casa); alinhamentos de equipe.

**Quem redige não aprova o próprio texto** — vale para acompanhamento, relatório
ao Judiciário e comunicação externa, inclusive quando a coordenação redige.

Os **combinados** têm porta própria no menu, e não só a aba dentro de
Acompanhamentos: quem mais precisa do combinado é o educador do turno da noite,
que não alcança Acompanhamentos. Um combinado que o turno não pode abrir não é
combinado — é recado que ninguém recebeu.

### 8.11 As oito casas pelo trabalho social

O Gestor Geral tem uma chave **🌱** no alto, junto do tema, que troca a operação
pela leitura do que o acolhimento produziu: quantas crianças, quantas entraram e
saíram, e **o que aconteceu de bom** — passou de ano, curso profissionalizante,
faculdade, primeiro emprego. Dá para abrir a **trajetória de uma criança**.

**O desenho é uma recusa.** As casas saem na ordem do cadastro e **nunca por
resultado**; não há média, meta nem "casa destaque"; a lista de quem conquistou
é por data. Comparar casas seria um ranking com outro nome — e a casa que recebe
adolescentes com medida recente não está na mesma corrida da casa-lar com quatro
crianças pequenas. **Ausência de marco não é dado:** quer dizer que ninguém
escreveu, não que nada aconteceu.

Saem dois documentos: o **relatório do período** (das oito casas para o Gestor,
ou de uma casa só para a coordenação dela) e a **trajetória de uma criança**,
que é a história dela para levar a uma audiência. Os dois passam pela finalidade
escrita e ficam registrados.

### 8.12 De onde os formulários vieram

O Marcelo entregou seis documentos de papel em 28/08/2026. **Nenhum dado real
deles entrou no sistema, nas fixtures ou nesta documentação** — foram lidos como
referência de campo e fluxo. O que cada um ensinou, e que está no código:

| Documento de papel | O que virou, e o que faltava |
|---|---|
| **LIVRO ATA – AI 03** (Google Forms, por turno) | as seções da ATA da casa. Faltavam duas: **acolhido em experiência familiar** (diferente de visita domiciliar — a criança está fora por um período e a casa continua responsável) e a **organização da casa por ambiente** (`checklist_ambientes`, os seis ambientes do papel). *O registro é do ambiente, nunca de quem arrumou — manter assim evita que a ATA vire ficha de comportamento* |
| **ATA – LÍDERES NOTURNO** (as oito casas) | virou **grade**, não lista: para cada casa, sempre as mesmas perguntas. A forma mudou o uso — a noite inteira numa tela, e **o que ficou em branco fica evidente**. Uma diferença em relação ao papel: **"sim" sem descrição não é registro**; o banco recusa, porque quem lê de manhã precisa do fato |
| **Modelo de Evolução de Saúde** | **acompanhante em texto** (quem leva à consulta às vezes é motorista ou familiar autorizado, e exigir usuário cadastrado obrigava a mentir no campo), comportamento ao chegar e ao sair, ocorrências no trajeto, data da reconsulta. O rodapé com duas assinaturas virou duas confirmações datadas, cada uma com seu dono |
| **Prontuário Individual de Evolução – Educação** | **sala de recursos** (motivo e professor), **equipe multiprofissional** (fono, pedagoga, psicopedagoga), **aprendizagem profissional** (curso, turno, unidade, local de trabalho) e a evolução educacional datada — que o educador também escreve, porque quem acompanha a tarefa de casa é ele. *Até a fase 111 isso existia só no banco: o relatório lia as duas tabelas e nenhuma rota as escrevia. Hoje o bloco **Educação** no perfil preenche as duas* |
| **Audiência Concentrada** | **quatro blocos por criança, não onze.** O documento que a Fundação levou à audiência tem Acompanhamento, Saúde, Educação e Profissionalização, Contexto Sociofamiliar — é mais curto porque foi escrito por quem redige de verdade, na véspera, para vinte crianças. As outras sete seções ficaram **opcionais**: onze títulos obrigatórios criariam campos vazios que, num documento judicial, são lidos como ausência de trabalho. E os quatro blocos são os mesmos eixos do acompanhamento mensal |
| **Planilha de dados bancários** | número do benefício, operação, agência, **pendência bancária** (a coluna que é o motivo de a planilha existir) e observação |

### 8.13 As decisões de produto que se desfazem sem querer

Cada uma foi escolhida contra uma alternativa razoável. Estão aqui porque são
fáceis de desfazer sem perceber, "simplificando".

- **Cinco abas, não seis.** A barra de baixo carrega o turno — Dia, Chamada,
  Acolhidos, Passagem. Tudo o mais mora em "Mais".
- **O CPF é conferido ANTES do resto**, no cadastro em quatro passos: histórico
  partido é o que faz a audiência perguntar o que o sistema deveria saber.
- **Correção não é sobrescrita.** Quando um registro fechado muda, o valor
  anterior vai para uma tabela de histórico com autor e horário. Nunca some.
- **O relatório sai em Word, não em PDF.** Quem assina precisa poder mexer: a
  técnica escreve a avaliação, a coordenação acrescenta uma linha antes da
  audiência, alguém corrige um nome. Um PDF fechado empurraria a equipe a refazer
  tudo no Word da máquina dela — e aí **o que vai ao Juízo deixaria de ter
  relação com o que está no sistema**. Converter para PDF é da pessoa, na hora
  de enviar.
- **A criança não é só o que deu problema.** O relatório de desenvolvimento puxa
  também as memórias e a evolução educacional: a apresentação no coral, a tarefa
  entregue sem lembrete. Um documento feito só de ocorrências e faltas devolve
  uma pessoa que não existe — e é esse documento reduzido que segue para a
  audiência, para a escola e para o próximo serviço.
- **O sistema conta; a pessoa avalia.** O relatório traz a parte factual já
  escrita, cada seção dizendo de onde veio; os campos de avaliação e
  encaminhamento vêm **em branco**, marcados como "a preencher". O sistema nunca
  interpreta, nunca conclui, nunca avalia ninguém, e nunca conta por educador.
- **Relato de ocorrência restrita não entra em relatório.** Sai a categoria, a
  data e a situação. Quem precisar do inteiro teor abre a ocorrência e responde
  pelo acesso dela — relatório circula: vai por e-mail, é impresso, fica em cima
  de uma mesa.
- **Seção vazia diz "não há"; ela não some.** Seção ausente vira dúvida de quem
  lê. A frase escrita vira informação.
- **A linha do tempo corrida conta a história.** As seções por assunto servem
  para conferir cada coisa; a cronologia junta a consulta de terça, a ocorrência
  de terça à noite e a dose recusada na quarta. Separadas, parecem três fatos
  independentes; em ordem, viram a explicação. Corta em 120 registros **e avisa
  que cortou**.
- **O dia das unidades não compara unidades**, e não tem modo individual: quem
  alcança uma casa recebe uma, quem alcança oito recebe oito. Acompanhar uma
  criança é dentro da casa dela — varrer as oito atrás de alguém é vigilância
  com outro nome, e o servidor recusa.
- **"Chegou remédio" e "conferi o armário" são duas ações.** Havia uma só, e ela
  mentia: substituía a quantidade e gravava como entrada — 10 sobre 30 deixava
  10, com o histórico jurando que uma entrada de 10 acontecera. O sistema não
  adivinha qual é qual pelo tamanho do número: contagem maior que o registrado
  acontece (frasco em outra gaveta), e entrada pequena não deixa de ser entrada.
- **O aviso de receita é sobre a receita, não sobre a tela.** A janela de 7 dias
  parte de HOJE. O painel de outro dia é o que a Enfermagem abre para revisar a
  véspera — e era aí que o alerta sumia justamente para quem foi conferir.

### 8.14 A linguagem que rotula

O documento de Audiência Concentrada contém, sobre adolescentes,
caracterizações como "comportamentos manipulativos". Não é crítica a quem
escreveu — é o vocabulário disponível na hora, para vinte crianças, na véspera.

Mas um documento judicial acompanha a pessoa por anos, e **um rótulo escrito uma
vez costuma ser lido como diagnóstico depois**.

O sistema **não censura texto** — não deve. O que ele faz é **pedir fato e
contexto** na ajuda de cada campo, e manter fonte, autor e data de cada trecho,
para que uma frase escrita numa segunda-feira difícil não vire característica
permanente de uma criança.

*"Alterou o relato em três ocasiões nesta semana" e "é manipuladora" descrevem
coisas diferentes: a primeira pode mudar, a segunda gruda.* Vale uma conversa
curta com a equipe técnica no treinamento do piloto.

---

## 9. O QUE FALTA

### A análise de 30/09 — o que falta para terminar, medido

*Pedido de 30/09: "analise no esforço máximo todo o sistema e me diga o que falta".
O que o documento dizia foi conferido contra o código, e o código achou o que o
documento não sabia. Os três primeiros itens são DEFEITO, medido, e contrariam
a frase do Grupo 1 logo abaixo: ela vale para as telas, não para a implantação.*

**Defeitos que só o sistema de verdade mostra (código, e eram meus). ✅ OS TRÊS CONSERTADOS NA FASE 179** (§2, linha 179):

1. ~~**Anexo acima de ~75 KB falha no servidor de verdade.**~~ ✅ **179**: limite de 25 MB no módulo, 413 em português, anexo de tamanho real na suíte e no ensaio de produção. O servidor não
   configura o tamanho do corpo da requisição, e o padrão do NestJS é 100 KB; o
   anexo vai em base64 (um terço maior). Medido pela rota do dossiê: **50 KB
   passa, 90 KB, 150 KB, 500 KB e 3 MB devolvem 500**, com a frase de falha
   interna em vez de dizer que o arquivo é grande. Vale para toda foto (a
   reduzida da fase 175 fica perto de meio megabyte), certidão, laudo do hospital, nota fiscal e
   foto 3×4. **Nenhum teste pegou porque todos anexam uma imagem de 1 pixel**, e
   o ensaio contra o servidor abre telas mas não envia formulário. O conserto
   precisa valer também para a suíte (a lição da 155), e vir com anexo de
   tamanho real na suíte e no ensaio.
2. ~~**O relógio não roda numa instalação de produção.**~~ ✅ **179**: o cron chama `relogio:prod`, e o ensaio de produção o roda. O `relogio.crontab`
   chama `npm run relogio`, que é `tsx src/relogio.ts`, e o `tsx` é dependência
   de desenvolvimento: é o mesmo defeito que o `ensaio:producao` achou nas
   migrações, e ele não confere o relógio. O `dist/relogio.js` compilado existe;
   é ele que o cron deve chamar, e o ensaio deve rodá-lo.
3. ~~**O e-mail real não existe.**~~ ✅ **179**: `EMAIL_MODO=smtp`, provado contra servidor de captura; ligar é decisão da implantação (§12.8). `MailGateway` só grava em arquivo (`EMAIL_MODO`
   conhece `arquivo` e `falha`). O envio por SMTP é código pequeno, que pode ser
   escrito e provado contra um servidor de captura antes dos dados do provedor.

**O que a análise achou e é decisão ou endurecimento:**

- **A fila do aparelho guarda em texto claro** o que foi feito sem sinal,
  inclusive evolução de saúde e passagem (`fila-offline.ts`); o comentário do
  `vite.config.ts` prometia fila cifrada. Com o sistema no celular de cada
  pessoa, isto é pergunta ao DPO, junto de uma política de uso do celular pessoal.
- ✅ **Feito na 179, o lado do serviço** (§12.9): cabeçalhos, CORS fechado, `TRUST_PROXY` e o exemplo de proxy. O que sobra é da implantação (endereço, certificado, onde roda). *Era assim:* **Nada no repositório serve o aplicativo na internet:** não há configuração
  de proxy reverso (o aplicativo chama `/api/v1` no mesmo endereço), HTTPS,
  cabeçalhos de segurança, nem `trust proxy` (o IP das entradas sairia como o do
  proxy). O `CORS_ORIGIN` vazio aceita qualquer origem.
- **O Drive é uma pasta local** (`DriveGateway`); a integração com o Google
  Shared Drive não existe. Para o piloto pode bastar a pasta com backup; é
  decisão, e o critério *"o documento chega ao Drive"* do §13.5 depende dela.
- ✅ **Feito na 180** (§2, linha 180). **O aviso de meia hora antes do fim do plantão** (pedido de 09/09, §10.5)
  estava travado pela escala, e a escala existe desde a 123: pode ser feito, e
  pede um relógio que rode ao longo do dia, não só às 5h.
- **Os marcadores de fralda, mamadeira e chupeta** na chamada (§10.5) nunca
  foram construídos; falta a casa confirmar que os quer.

**O que foi conferido e está de pé em 30/09:** a suíte (na análise, 1139; 1154 depois da 179), nenhuma
tabela sem teste, nenhuma rota sem teste de verdade (as seis que o
`rotas-sem-teste.mjs` aponta são chamadas por auxiliar sem o prefixo, e o
medidor não as reconhece), o contrato de rotas entre tela e servidor, o sistema
compilado subindo num banco virgem, a restauração do backup, e o aplicativo de
verdade compilando (874 KB, 221 KB comprimido). A varredura de pontas apontava três
colunas de horário gravadas e nunca lidas; na 179, duas eram carimbo de criação
(declaradas no script) e a terceira, `visit_correction.corrected_at`, era o
histórico da correção de visita que a tela prometia e não mostrava: consertado.
O medidor de rotas também foi consertado, e a única rota que ele ainda apontava
(a foto 3×4 no portão) ganhou teste.

**O resto do que falta não é código:** as decisões do §10 e da reunião, o §11,
a implantação do §12 (onde roda, SMTP, Drive, chave do cofre, conta do relógio)
e o piloto do §13 com o roteiro aplicado.

### As ideias de 30/09 — o que mais pode melhorar, para a Fundação escolher

*Pedido de 30/09: "veja o que mais você pode fazer para melhorar o sistema". Nada
disto é defeito; é o que eu faria em seguida, em ordem de quanto muda o turno.
Cada uma tem uma decisão que é da Fundação, e está dita ao lado.*

1. ~~**O que mudou desde o meu último plantão.**~~ ✅ **Feito na 186.** O que entra,
   decidido em 05/10: as ocorrências, a ATA anterior e o remédio novo, suspenso ou
   mudado. Ficaram de fora, por decisão, quem chegou ou saiu e os avisos.
2. ~~**O aviso no celular mesmo com o sistema fechado**~~ ✅ **Feito na 189.**
   Decidido em 06/10: todos os avisos, e a tela bloqueada só com o título neutro.
   Depende da implantação: as chaves e o HTTPS (§12.11).
3. ~~**O tamanho da letra**~~ ✅ **Feito na 183.**
4. ~~**Escuro automático à noite**~~ ✅ **Feito na 183.**
5. ~~**Busca de criança**~~ ✅ **Feito na 183.**
6. ~~**Ditado por voz**~~ ✅ **Na Acolhe+AI, fase 192** (pedido de 08/10). O microfone
   é o do navegador, e no Chrome o áudio vai ao Google: antes do primeiro uso a
   tela diz isso e pede para não falar nome completo nem dado de criança em voz
   alta. **O DPO precisa saber**; a Fundação aprovou a assistente em 08/10.
7. ~~**O resumo com inteligência artificial**~~ ✅ **Na Acolhe+AI, fase 192**: ela
   monta resumos e relatórios com o que lê, com o acesso de quem pede, e o texto
   sai do servidor para a Anthropic. **Aprovado pela Fundação em 08/10**; o DPO
   precisa ter o registro da decisão (§12.12).
8. ~~**Duas etapas para entrar**~~ Feita na 187 e **retirada na 188 a pedido da
   Fundação**, que preferiu a entrada só com e-mail e senha e o *esqueci minha senha*
   pelo e-mail. O código está no commit `5bff891`.
9. ~~**Um painel de saúde da implantação**~~ ✅ **Feito na 185** (§12.10). Quem vê,
   decidido em 05/10: Gestor Geral e Coordenação Geral.
10. **Teste com gente de verdade.** O axe mede contraste e rótulo; não mede se a
    educadora acha o botão. Uma hora com duas pessoas da Casa 03, com o roteiro e
    o cronômetro (quanto tempo para registrar uma dose, uma ocorrência), mede a
    condição de sucesso do §10: registrar aqui precisa ser mais rápido do que no
    aplicativo de conversa. E um passeio com leitor de tela (TalkBack) no celular.

### Grupo 1 — falta para o piloto: **NADA de código** ✅

*Esteve VAZIO da fase 100 até 20/09/2026, quando a chamada que não fecha o
ocupou por um dia. **Voltou a estar vazio na fase 127.** A frase que fica aqui é
a de sempre, e ela é a medida do piloto:* **tudo o que a educadora de plantão
precisa fazer às 23h tem porta.**

~~**A chamada não fecha quando alguém da casa está fora dela.**~~ ✅
**CORRIGIDO NA FASE 127.** A migração `1350` pôs num lugar só a resposta para "de
quem esta chamada trata" — `app_efetivo_da_chamada`, por DIA e não por agora —, e
as três funções do banco e o serviço passaram a perguntar a ela em vez de repetir
a regra cada um do seu jeito. As três `SECURITY DEFINER` ganharam o `search_path`
por extenso, e a suíte `quem-a-chamada-cobra.e2e.spec.ts` guarda o defeito com
cinco testes. O relato inteiro está no §2.

*E uma coisa que este item afirmava e não era verdade: **não eram três testes de
`conferencia-de-mesa` que guardavam o defeito.** Nenhuma suíte o guardava —
`hospitalization` e `family_stay` chegam vazias do seed, então nenhuma
encontrava alguém fora da casa. As três falhas eram o eco de um rascunho que
morava em `backend/test/` e deixava uma internação aberta no banco
compartilhado. O defeito era real; a prova de que ele existia, não.*

### Grupo 2 — o que esperava decisão de gente: **vazio** (as três caíram nas fases 134, 136 e 138)

Nenhuma está parada por falta de código.

1. **Leitura excepcional de relato** (`POST /statements/:id/exceptional-read`).
   ✅ **Metade resolvida na fase 128.** A regra já estava pronta: o Gestor Geral
   só abre uma narrativa pessoal declarando a finalidade, e o comando registra
   **antes** de devolver o conteúdo. O que travava era ele não ter como saber que
   o relato existe — e isso acabou: a resposta de 20/09 foi **só a contagem**, e
   o perfil da criança passou a dizer *"existem N relatos em área restrita"*.

   ✅ **A outra metade chegou em 21/09 e virou a fase 136:** *"gestor abrir o que
   quiser"* — o caminho **(b)**, N portas opacas, e não um botão que abrisse
   todas. Cada abertura leva a sua própria finalidade e o seu próprio registro; a
   porta não diz data, autor nem trecho; e **a ordem sai do identificador, não da
   data**, porque ordenar por data entregaria a cronologia sem abrir nada — e
   cronologia já é narrativa.
2. ~~**Fontes do acompanhamento**~~ ✅ **feito na fase 134.** A rota que gravava
   a referência existia desde a 0490 e pedia `entidade` e `entityId` digitados à
   mão; agora o `GET /followups/:id/sources` lista os candidatos do período — as
   três origens numa lista só, como a resposta §10.7 de 20/09 pediu — e a folha
   de escrever o acompanhamento passou a oferecê-los. **O conteúdo da ocorrência
   restrita não sai na lista**, só a referência: esta folha se imprime.
3. ~~**A correção da linha de uma casa na ATA Geral**~~ ✅ **feito na fase 138.**
   A resposta de 21/09 foi *"o educador líder, equipe técnica ou coordenador, tudo
   ficando registrado para esses 3"*. O que constava antes fica guardado por
   gatilho e aparece na folha, com quem corrigiu e por quê. **A §10.2 continua
   aberta para os OUTROS cargos** — esta fase respondeu só o que a decisão
   implica: quem corrige, lê.

### A medição que substituiu a pergunta "o que falta?" (fase 146)

*Com o §9 vazio dos dois lados, a pergunta deixou de ser "o que falta?" e passou a
ser **"o que nunca foi exercitado?"** — e essa tem resposta medível.*

**Como se mede, e por que a conta óbvia não serve.** Contar linhas depois da suíte
não distingue *"ninguém escreveu"* de *"a suíte limpou"*, e as suítes desta casa
limpam, porque o banco é um só. Quem separa os dois é o
`pg_stat_user_tables.n_tup_ins`, que conta as inserções da rodada **inclusive das
linhas apagadas depois**. Virou `scripts/superficies-sem-teste.mjs`, e ele roda
depois do `npm test`, na mesma rodada.

**A guarda dele é a parte mais importante.** O `globalSetup` do Jest recria o
schema a cada rodada e zera o contador — então rodá-lo depois de UMA suíte devolve
oitenta e três candidatas, todas falsas. Foi o que aconteceu na primeira vez. Ele
confere a proporção de tabelas tocadas e **se recusa a concluir** abaixo dela:
medidor que mente quando mal usado é pior do que medidor nenhum, porque a saída
dele tem a mesma cara nos dois casos.

**A última medição:** quatro tabelas vazias por decisão escrita — `work_schedule`
(MORTA), `medication_authorization` (dormente desde 08/09) e o
`medication_protocol` com o seu histórico, cujas rotas de escrita saíram naquela
decisão — e **nenhuma candidata**. Fora essas quatro, toda tabela do sistema é
exercitada por algum teste.

**Não é teste, e é a mesma decisão do `varredura-de-pontas.mjs`:** o resultado
precisa de julgamento, e um teste que reprovasse pelas quatro de decisão escrita
seria desligado na primeira pressa.

### As catorze rotas que continuam sem teste (medido na fase 147)

*O `scripts/rotas-sem-teste.mjs` mede, das 342 rotas do servidor, quais nenhum
teste chamou. A fase 147 fechou a família do vocabulário e os dois atos mais
sensíveis; estas catorze continuam abertas, e a lista está aqui para a próxima
sessão não ter de medir de novo.*

**Nenhuma delas trava o piloto** — são leituras e folhas —, e é por isso que a
fase 147 parou aqui em vez de escrever catorze testes de uma vez. A ordem abaixo é
a que eu escolheria:

1. ~~**`GET /audit/report/:id`**~~ ✅ **feita na fase 149, e ela achou o maior
   defeito desta sessão.** *E duas frases que eu escrevi aqui na 147 estavam
   erradas, as duas:* esta rota **não** é lida pela equipe técnica nem pelo Líder
   Diurno — quem a lê é a coordenação na própria casa, a gestão geral e a conta
   técnica (`LEEM` no serviço e a policy `audit_select`, os mesmos três) —, e ela
   **não** responde *"o que a Joana fez na terça"*: o controlador diz por extenso
   que a rota `/audit/actor/:id` NÃO existe, porque *"a mesma tabela que responde
   quem abriu o dossiê da Alice responderia tudo o que a Joana fez ontem, e a
   segunda pergunta é vigilância da equipe com outro nome"*. Entra-se pela CRIANÇA
   ou pelo REGISTRO, e por mais nada. **O defeito estava do outro lado da mesma
   linha da policy: 79 das 152 chamadas de `audit.log` gravavam sem casa, e linha
   sem casa é linha que a coordenação da casa não lê.** O relato está na 149.
2. ~~**`GET /medications/prn`**~~ ✅ **feita na fase 152, e ela tinha defeito** — o
   nome de quem deu a dose voltava NULO para a Enfermagem e o Líder Diurno, e o
   mesmo defeito estava no cargo de quem escreve cada linha da ATA. O relato está
   na 152.
3. ~~**`PATCH /shifts/general-night-line/:data/house/:houseId`**~~ ✅ **feita na
   fase 148, e ela tinha defeito.** *A frase que eu escrevi aqui ontem estava ao
   contrário:* não é "a escrita original sem teste" — esta É a correção da linha
   pela DATA (1440), criada para o identificador da folha das oito casas não sair
   do servidor, e a suíte da fase 138 exercita a OUTRA, a que leva o id. Ela nunca
   tinha sido chamada, e devolvia **500** para uma data que não é data.
4. ~~**`GET /timeline/all`** e **`GET /transfers/pending`**~~ ✅ **fase 153.** A
   primeira estava certa por dentro e ganhou teste; a leitura dela é que achou o
   defeito maior da fase — **dez `@Query('date')` sem conferência**, e quatro
   delas devolvendo 500 na chamada, no plantão, nas atividades e na grade do
   remédio. A segunda **saiu**: ninguém a chamava, e a frase que a justificava
   (*"contagem, para aviso"*) era falsa — ela devolvia a lista.
5. ~~**As cinco EXPORTAÇÕES** e as **três FOLHAS**~~ ✅ **fase 154, e elas
   tinham defeito.** A ficha de saúde e a trajetória gravavam a auditoria sem
   casa; a folha do remédio da ida gravava a casa que a tela mandava; sete
   exportações caíam com 500 por casa ou data inválida no corpo; e as folhas da
   cozinha diziam *"0 crianças com restrição"* a quem não alcança a casa. *A
   frase que estava aqui — "o caminho de exportar é testado noutras rotas, e o
   que falta é a garantia por rota" — era o raciocínio que deixa defeito passar:
   o caminho comum estava certo, e o erro morava no que cada rota passava a ele.*
6. ~~**`GET /medications/authorizations`**~~ ✅ **fase 154**, com a cobrança
   mínima: a tela da saúde ainda a lê, e ela responde. O comportamento da
   autorização nominal, dormente desde 08/09 (§8.6), não ganhou teste — testar
   o que a Fundação aposentou é guardar o passado.

**Com a 154, o `rotas-sem-teste.mjs` não aponta nenhuma candidata forte.**

### A conferência de 22/09 — item por item, e o que ela deixou aberto

*A Fundação pediu a conferência inteira: **"quero que você teste tudo para
arrumar tudo e ver se o sistema funciona, simule ser todos os membros e setores"**.
O que segue é o resultado medido, e ele tem três colunas de verdade: o que já
funciona, o que eu consertei na 141, e o que falta — com o nome de quem decide.*

**O que foi conferido e responde:** o perfil do acolhido com os cinco campos que
a política pública mede (fase 116), os documentos com versão e conferência, as
fotos por vivência (124) e a de identificação, os relatos com a área restrita, as
internações com diário e medicação do hospital, os lanches e as restrições
alimentares pela conferência de mesa e pelas três folhas da cozinha, as
atividades coletivas, os atendimentos individuais nas quatro origens, a auditoria
com **cento e oitenta e três ações** em vocabulário próprio, a leitura do que
cada educador fez (117), a vivência por períodos (1290), o cadastro de visitantes
com foto e CPF e a folha da portaria (1120), a escala com retirada e substituição
registradas, e as ATAS de dias anteriores no Arquivo.

**A confidencialidade do relato está como a Fundação descreveu** — quem escreveu,
mais equipe técnica, coordenação e Líder Diurno, cada um nas casas em que
trabalha; educador e Enfermagem ficam fora, e a regra está no banco
(`app_pode_ler_relato`), não na tela.

**O que as fases 141, 142 e 143 consertaram está no §2.** As três coisas que
faltavam foram feitas; o que sobra são as DUAS DECISÕES, no fim desta seção.

1. ~~**A portaria não tem DIA nem HORÁRIO de visita.**~~ ✅ **feito na fase 142.**
   Cada visitante autorizado tem os dias e a faixa de horário dele, e eles saem
   impressos na coluna *"Quando pode vir"* da folha da guarita. Quem ainda não
   combinou aparece com a instrução escrita, e não com um traço.
2. ~~**Retirar a autorização de visita não pede motivo.**~~ ✅ **feito na fase
   142.** O motivo é obrigatório, com dez caracteres, e vive em
   `contact_visit_change` — append-only, lido pelos três que respondem por quem
   entra, e fora do log, porque a frase conta algo sobre uma família.
3. ~~**O educador não alcança o Arquivo de ATAS.**~~ ✅ **feito na fase 143.** O
   dado já era dele — `ata_select` responde por casa e `note_select` já excluía a
   linha restrita —; o que o barrava era a lista de cargos na porta. A ATA Geral
   Noturna continua fora, porque a **§10.2** é da Fundação, e a tela diz isso em
   vez de só omitir.

**E as duas decisões que eram dela chegaram em 22/09 e viraram a fase 144:**

* ~~**Retirar alguém de um plantão FUTURO pede motivo?**~~ ✅ **respondido: sempre
  exigir.** O argumento da 1310 — *"mudar o futuro é organização"* — continua
  correto sobre o histórico e não era o único em jogo: quem pergunta *"por que eu
  fui tirado do plantão de sábado?"* pergunta na segunda, sobre um plantão que era
  futuro quando a mudança foi feita. Vale para a substituição também, e a frase da
  recusa muda com o tempo do plantão, porque o motivo é outro.
* ~~**O Líder Diurno lê ocorrência protegida?**~~ ✅ **respondido: incluir.** A
  assimetria era real — o relato restrito o incluía desde a 0730 e o bloco
  protegido não —, e eu não a desfiz sozinho porque ocorrência protegida é
  material mais pesado que relato. **E a leitura passou a deixar linha, para todos
  os cargos:** ampliar quem lê o material mais pesado do sistema sem rastro nenhum
  não se defende numa audiência, e a casa já tinha o precedente
  (`person.judicial_view`). Não é a porta com finalidade escrita, que ela recusou
  para este caso.

**E a §10.2 também foi respondida, em 22/09** — por um lado que eu não tinha
previsto. A 1510 deixou a ATA Geral fora de quem não a lia justamente para não
responder de carona uma pergunta da Fundação; ela respondeu: *"todos leem a ata
coletiva, seja manhã ou noite"*. A **fase 145** abriu a linha desta casa na Geral
para todo cargo que cuida dos acolhidos, e criou o que a segunda metade da frase
dela pedia — *"a pessoa pode solicitar ler alguma coisa, e cabe à equipe deixar ou
não"*.

**O §9 está vazio do lado da Fundação e do lado do código.** O que resta é
aplicar o roteiro com a Casa 03, que não se faz daqui.

### Grupo 2.5 — o que as respostas de 15/09 abriram, medido

*Ele descreveu como quer três coisas. Antes de construir, eu medi o que já
existe — e a maior parte existe. O que segue é só a diferença, com prova.*

**A escala (§8.4).** Funciona quase exatamente como ele descreveu: lançamento
por data e turno, repetição de padrão a cada 1 a 7 dias, até um ano à frente,
retirada que some do turno na hora, nada apagado, e a folha para a parede.
Faltam **três**:

| O que ele disse | O que existe | O que falta |
|---|---|---|
| *"a equipe técnica, o coordenador ou o educador líder"* lançam | só coordenação e gestão montavam | ✅ **fase 123** — os dois entraram, na RLS e na função |
| *"cada um com a sua cor diferente"* | a cor existia (`0990`) e era usada só **na ATA** | ✅ **fase 123** — a escala carrega e desenha, com o nome ao lado; o hash foi para `rotulos.ts`, para não haver duas cópias |
| *"a gente não vai deduzir a escala"* | caía para a escala semanal e depois para o vínculo da casa (`0960`), declarando a fonte | ✅ **fase 129** — a dedução saiu. Sem escala lançada, **ninguém é nomeado**, e a tela diz em vermelho que ninguém a lançou. Assinar continua aberto a quem esteve: a escala decide quem é **cobrado**, nunca quem **pode** |
| *"substituir"* num gesto | eram dois atos: Retirar, e depois Escalar alguém | ✅ **fase 123** — uma transação, com o parentesco guardado; *"deixar a menos"* continua sendo a retirada |

**As fotos e os documentos da criança.** O dossiê já guarda documento
digitalizado com prévia, aceite e abertura registrada; o álbum de vivências já
guarda fotos **sem limite de quantidade**, uma por vivência, com prévia antes
de confirmar. Faltam **três**:

| O que ele disse | O que existe | O que falta |
|---|---|---|
| *"tirar VÁRIAS fotos"* da criança | o **perfil** tem UMA foto de identificação, e a nova sobrescreve a anterior; o **álbum** aceitava quantas quisesse, mas **uma por vivência** | ✅ **fase 124** — `memory_photo`: uma vivência tem quantas fotos tiver, com prévia de todas antes de confirmar e a autorização por foto |
| *"poder visualizar a hora que quiserem e BAIXAR"* | o dossiê abria a prévia e **não oferecia baixar** | ✅ **fase 124** — por rota própria, que registra `document.download`: abrir é ler na tela, sair com o arquivo é outro ato |
| a foto de identificação | **não baixa, por decisão minha escrita** — *"a foto não é botão de download"* | é uma decisão dele desfazer, e vale perguntar em vez de presumir |

**A Enfermagem anexando no perfil.** Ela já alcança o perfil, escreve saúde
(condições, restrição alimentar, evolução) e pode anexar no dossiê. Falta
**uma coisa, e ela é a frase dele inteira**:

| O que ele disse | O que existe | O que falta |
|---|---|---|
| *"se quiserem botar alguma receita, que já caia direto no perfil da criança"* | a receita da prescrição vivia em `prescription_document`, presa à prescrição, na tela de Saúde — **não** criava linha em `document`, e o dossiê só lê `document` | ✅ **fase 125** — a receita e a **bula** chegam ao dossiê por espelho, apontando para o mesmo arquivo guardado, idempotente pela origem |
| *"gerenciar os dados dela"* | a Enfermagem **não** edita cadastro nem escola — só saúde | perguntar se ele quis dizer isso mesmo, ou só a parte de saúde |

*E o **anexo do diário de internação** não chegava ao perfil pelo mesmo motivo:
ele grava em `hospitalization_note`, tabela própria. ✅ **fase 125** — chega
também, e é o laudo que o hospital entregou.*

*Este levantamento dizia **"é o mesmo defeito, três vezes"**, contando a **nota
fiscal** do medicamento junto. Ao construir a fase 125 eu medi de novo, e ela
não entra: `medication_purchase` tem `house_id` e **não tem pessoa**. A nota
fiscal é uma compra da CASA — o remédio comprado serve a quem precisar dele —, e
espelhá-la no dossiê de uma criança seria inventar um vínculo que o dado não tem
e pôr uma despesa da casa no prontuário de alguém. **São duas vezes, não três**,
e um teste guarda a diferença.*

~~**O que a fase 137 deixou para a próxima**~~ ✅ **feito na fase 139:** o painel
conta o conceito, em **duas** caixas — quem está acompanhando e quem não está. A
função foi derrubada e recriada (colunas fixas), com o corpo copiado do arquivo da
1280 em vez de redigitado. A conta é pelo **bimestre que encosta na janela**, e só
o conceito vigente entra.

### Grupo 3 — as 10 rotas sem porta

O número **não é contagem à mão**: é o tamanho da lista de exceções do
`rotas-sem-porta.spec.ts`, onde cada linha traz o motivo por extenso. Eram 34 em
01/09. Doze são rota de máquina que não deve ter tela — geração das doses e do
dia, geração da agenda, o aviso de aniversário, escalonamento de dose vencida,
marcação de atividade não
confirmada, health check, `GET /medications/alert-offsets` e
`/can-administer` (o aparelho pergunta; quem decide continua sendo o servidor),
`GET /activities` e `GET /transfers/pending` (leituras cruas que a tela já
recebe juntas) e `GET /people/:id/admission` (a ficha inteira, para o documento
e para a migração da implantação).

**Subiu para 16 na fase 128 e voltou a 14 na 130, e a ida e a volta contam a
mesma história.** Na 128 o conferidor **parou de dar porta a quem não tinha**: o
`temPorta` aceitava que o `:x` de uma chamada da tela casasse com uma PALAVRA da
rota, e com isso qualquer chamada nova de três segmentos dava porta a qualquer
rota de três segmentos. Foi uma chamada nova daquela fase que revelou o defeito —
`/statements/person/:x` declarou que `POST /statements/:id/exceptional-read`
tinha ganhado tela, e ela não tinha. **Um conferidor que dá porta a quem não tem
é pior do que não existir:** ele apaga a única lista onde o motivo de uma rota
não ter tela está escrito.

As duas que apareceram ficaram declaradas como **LACUNAS**, com essa palavra
escrita, e não como decisão — e **as duas foram consertadas na fase 130**: a de
Educação virou chamada, a do dossiê virou remoção. *A lista voltou ao tamanho de
antes sem que nenhuma linha dela tenha sido afrouxada, que é o único jeito
honesto de uma lista de exceções encolher.*

### Achados de passagem, ainda sem conserto

~~**1. A tela de Educação inventa a própria lista.**~~ ✅ **CONSERTADO NA FASE
130.** O servidor oferecia `GET /nursing/education/kinds` com os serviços do
prontuário e **a tela não a pedia**: trazia `Fonoaudiologia` e `Psicopedagogia`
escritos no HTML, em `<option>`. Era a §12.2 ao contrário — *"a tela não inventa
a sua lista"* —, e o dia em que a Fundação acrescentasse um serviço o servidor
saberia e a tela não. Agora a lista vem do servidor, e **quando ela não chega a
tela DIZ isso** em vez de oferecer uma escrita à mão que pode já estar diferente.

~~**2. A leitura de UM documento do dossiê não tem quem a chame.**~~ ✅
**REMOVIDA NA FASE 130**, e o que ela provava mudou de lugar.
`GET /people/:id/documents/:docId` era **restolho de um plano que não
aconteceu**: devolvia metadado e anunciava
`download: { pronto: false, motivo: 'Armazenamento de objetos entra na Fase 3' }`
— e o baixar chegou na fase 124 por outra rota. Pior: **registrava
`document.open` sem nada ser aberto.** Nenhuma tela a chamava, e o servidor de
mentira nem a atendia.

*O que fez a decisão ser "sai" e não "ganha uso":* ela era o sujeito do **cenário
#24**, que prova a fronteira mais importante do dossiê — o educador levando 404
no documento judicial, idêntico a inexistente. Medi antes de remover: o `/file`,
que é por onde a tela passa, **segura a mesma fronteira** (RLS filtra, 404
idêntico, abertura auditada). Então o cenário mudou de rota, e a fronteira passou
a ser provada onde alguém de verdade passa. **Fronteira provada em rota que
ninguém abre é fronteira que ninguém confere.**

*E o cenário ficou mais honesto no caminho:* o documento de saúde do seed não tem
bytes, e o `/file` recusa por FALTA DE ARQUIVO antes de chegar à política — o
teste passaria por motivo errado. Agora ele anexa um documento com arquivo pela
via normal da tela, e só então cobra a fronteira.

*Fica um terceiro achado, pequeno, e anotado em vez de construído: o
`GET /nursing/education/kinds` oferece também os **modos** (presencial, online) e
a tela **não tem esse campo**. Não inventei um: campo que ninguém pediu é campo
que ninguém preenche, e o prontuário já tem catorze.*

*O risco de `user_session` e `login_attempt`, anotado aqui na fase 100, foi
fechado na 101: as operações viraram funções `SECURITY DEFINER` e a aplicação
perdeu o acesso direto às duas tabelas. A conferência prova isso pela conexão
da APLICAÇÃO, não pela de dono — com a de dono, tudo passaria e o teste diria o
contrário do que se quer saber.*

*Os dois achados que estavam aqui viraram conferência na fase 96 (§4.3 e
§4.10). Nenhum era defeito em operação: o que havia era garantia que ninguém
garantia — a fronteira de SQL não era lida por nada, e as colunas de fechamento
tinham sido lidas uma vez, à mão, na fase 91.*

*As quatro funções que gravavam só pelo id, anotadas aqui na fase 89, foram
provadas e consertadas na 90 (§6.11).*

### A varredura, agora medida por script (fase 140)

A varredura da fase 106 foi feita **à mão**, e valeu para o dia em que foi feita:
Vinte e sete migrações depois, ninguém tinha refeito a conta. Ela virou
`scripts/varredura-de-pontas.mjs`, e a última medição é esta:

| o que ele mediu | número |
|---|---|
| colunas conferidas | **1352** — todas as do banco, inclusive a tabela de controle das migrações |
| nomes distintos (fora `id` e `created_at`) | **539** |
| já declaradas MORTAS, guardadas por teste | 3 |
| candidatos novos | **0**, depois da 1460 |

**Ele não é teste, e isso é decisão escrita.** O resultado precisa de julgamento:
`synced_at` existe para o dia em que a fila offline falhar, e coluna de auditoria
que ninguém lê hoje é a que salva a instituição numa inspeção. Um teste que
reprovasse por isso seria desligado na primeira pressa — e aí a varredura pararia
de existir de novo. O que ele diz é **candidato**; quem confirma abre o caminho de
leitura e olha, porque `SELECT *` devolve a coluna sem nomeá-la.

*A fase 140 rodou-o e conferiu os cinco candidatos um a um: dois eram ponta
solta de verdade (ligadas), dois eram duplicata (declaradas MORTAS) e o quinto
— `prescribed_on` — era informação que a Enfermagem perdia todo dia.*

### A varredura de 14/09 (fase 106): o que não vai a lugar nenhum

*Pedido do Leonardo: procurar ponta solta, informação que não chega a lugar
nenhum, e coisa começada que não ficou ligada em nada. Feito por medição — três
varreduras sobre as tabelas de então (112), as 1236 colunas e as 102 colunas de autoria —,
e não por leitura de memória. **Nada foi consertado ainda**: cada item abaixo é
um achado com o caminho conferido.*

*O que a varredura NÃO achou também é resultado: das 102 colunas de autoria,
**100 chegam a uma tela com o nome escrito**. A regra 6 está de pé onde importa,
e as duas exceções estão listadas abaixo.*

**1. A auditoria inteira é escrita e não tem por onde ser lida.** ✅ **Resolvido
na fase 112.** Todo serviço
grava em `audit_event` — é o lastro do "toda ação tem autor e histórico" — e
**não existe rota**, em controller nenhum, que leia essa tabela. Só duas fatias
saem: quem abriu o **cofre** (migração 0560) e quem abriu os **benefícios**
(0830). Tudo o mais — cada exportação com a sua finalidade, cada abertura de
área restrita, cada escalonamento, cada correção — é gravado e não tem tela.
E a §7 promete a linha **"Auditoria (leitura)"** à coordenação na própria casa e
ao Gestor Geral: é uma capacidade da matriz **sem porta nenhuma**. O
`rotas-sem-porta.spec.ts` não pega isto, e não é defeito dele: ele confere rota
sem tela, e aqui não há nem rota.

**O que a fase 112 fez, e a decisão que a desenha.** `GET /audit/person/:id` e
`GET /audit/entity/:entidade/:id`, com o bloco **"Quem mexeu no registro desta
criança"** no perfil — que nem aparece para quem não alcança, porque oferecer
uma porta que o servidor vai recusar ensina a não confiar na tela.

**Duas entradas, e nenhuma terceira.** A diferença entre auditoria e vigilância
da equipe não é técnica: é a pergunta que a tela deixa fazer. *"Quem abriu o
dossiê da Alice"* protege a criança; *"tudo o que a Joana fez ontem"* mede a
pessoa — e as duas leem a mesma tabela. Por isso **não existe busca por ator**,
e não vai existir: entra-se pela criança ou pelo registro, e o nome de quem
agiu aparece na linha, como aparece em toda tela deste sistema, sem nunca ser o
filtro. **E não conta nada** — nem acessos, nem aberturas por pessoa, pela
mesma razão que proíbe somar plantão por nome (§7), pedido de lanche por
educador (§8.9.1) e movimento de armário por quem o fez (fase 109).

*Um teste guarda as duas coisas: que `/audit/actor/:id`, `/audit/user/:id` e
`?actorId=` devolvem 404, e que a resposta não tem nenhuma chave de total. É o
mesmo cuidado que guarda a pontuação de comportamento por expressão regular —
o que se quer impedir não é o defeito de hoje, é a refatoração distraída de
daqui a um ano.*

*O recorte é do BANCO:* a policy `audit_select` (0920) já dizia exatamente o
que a §7 promete. A fase acrescentou índices, e por um motivo que a própria
0920 escreveu: **uma tela de auditoria que demora é uma tela que não se
consulta** — e isso é a mesma coisa que não poder consultá-la, que era o
defeito. Os dois índices que existiam serviam a quem não vai perguntar: um por
**ator**, que é a busca recusada, e um por casa inteira, largo demais.

*Se a Fundação quiser a busca por pessoa — numa apuração formal —, isso é
decisão dela, e vira outro caminho: com finalidade escrita e registro da
própria consulta. Não se acrescenta um filtro desses numa tela que quarenta
pessoas abrem todo dia.*

**2. O histórico do armário não abre.** ✅ **Resolvido na fase 109.**
`medication_stock_movement` tinha três lugares que escreviam e **nenhum que
lia** — a rota `GET /medications/stock` devolve o saldo, não o movimento. A
fase 85 existiu para gravar o `consumo` que faltava, e o comentário da migração
1040 descrevia o sintoma com todas as letras: *"quem abrisse o movimento para
entender uma diferença veria as caixas chegando e nenhuma saindo"*. As caixas
passaram a sair no banco, e continuava sem existir o lugar de abrir. *Era o
exemplo mais limpo de dado certo em gaveta fechada: a suíte lê a tabela por SQL
de dono e passa, o que prova que a linha existe — nunca que alguém a vê.*

**O que a fase 109 fez:** `GET /medications/stock/:id/movements`, e um botão de
olho em cada item do armário. A lista é **cronológica e não conta por pessoa** —
cada linha traz o nome de quem a fez, porque toda ação tem autor (regra 6), e
somar movimento por educador é medir gente, que é o que o painel do plantão já
proíbe (§7). Ela abre para **quem alcança o armário**, e não só para quem o
movimenta: ver a história não é mexer nele, e quem confere a gaveta e acha dois
a menos nem sempre é quem dá entrada. Corta em 200 linhas **e diz que cortou**.
*No caminho, o servidor de mentira deixou de prometer o que não guardava: a
resposta dele já dizia "a diferença ficou no histórico, com o motivo e o seu
nome", e não havia histórico nenhum.*

**3. O Prontuário de Educação não tem por onde ser preenchido.** ✅ **Resolvido
na fase 111.**
`education_support` (sala de recursos, equipe multiprofissional, aprendizagem
profissional) e `education_evolution` (a evolução educacional datada, que o §8.12
diz que *"o educador também escreve, porque quem acompanha a tarefa de casa é
ele"*) são **lidos pelo relatório e não têm nenhuma rota de escrita**. O único
INSERT do repositório está dentro de um teste. No piloto, as duas nascem vazias e
ficam: o relatório de desenvolvimento e a audiência concentrada dirão "não há"
sobre escola e profissionalização **para sempre**, e ninguém vai entender por
quê — a seção existe, o texto sai, e o vazio se lê como ausência de trabalho
(§8.12, o motivo de as onze seções terem virado quatro).

**O que a fase 111 fez:** `GET/POST /nursing/education/:personId` e o bloco
**Educação** no perfil — o apoio (sala de recursos, equipe multiprofissional,
aprendizagem profissional) e a evolução datada. **Quem escreve não foi escolha
desta fase:** as políticas da 0530 já incluíam o educador, e o §8.12 diz por
quê. Duas recusas vêm do papel, não da tela: sala de recursos **exige o
motivo** — é ele que a escola e a audiência perguntam —, e aprendizagem
profissional exige o **nome do curso**. A evolução **não se edita**: correção é
registro novo, como no caderno, e a policy nem oferece UPDATE. Atualizar o
apoio **não apaga o anterior**: a linha antiga é desativada com autor e data,
porque mudar de escola é história da criança.

*Mora na partição `nursing` por acidente de história, e está escrito no
controlador: a 0530 trouxe as DUAS evoluções que a Fundação entregou no mesmo
dia — a de saúde e a de educação —, e as tabelas nasceram ali. Mover tabela
entre partições é migração destrutiva; o caminho da rota é o preço honesto de
não fazer isso.*

**4. A presença da criança não chega à vida dela.** ✅ **Resolvido na fase 110.**
`check_result` só era lido **dentro da própria chamada**. O provedor de linha do tempo das chamadas devolve
vazio na visão de um acolhido — com o comentário *"o registro dele está no
perfil"* — e **não está**: nem no perfil, nem no relatório, nem na trajetória.
Quem quiser saber se a Alice esteve no almoço de terça precisa abrir a chamada
daquele almoço. Junto disso, `check_result_amendment` — a correção de uma
chamada, guardada por gatilho com autor e com o que constava antes — **nunca
era lida por nada**, e `collective_check.confirmed_by` guarda quem fechou a
chamada sem que nenhuma tela diga o nome.

**O que a fase 110 fez:** `GET /checks/person/:personId` e o bloco **Presença**
no perfil, com os últimos catorze dias. A chamada continua coletiva — é assim
que ela é feita —, e o que faltava era o recorte pela vida da criança: a mesma
pergunta que o filtro "Por criança" do Dia responde para hoje, e ninguém
respondia para a semana passada.

Três escolhas, e nenhuma é de tela. **Só o que teve exceção aparece por
padrão**, com "ver tudo" ao lado: quatro refeições por dia viram paisagem, pelo
mesmo motivo que a lista de quem sai sozinho mostra só quem não está
simplesmente liberado (§8.7.2). **A exceção vem com o que foi escrito** —
"recusou" sozinho é um rótulo que atravessa meses, e o §8.14 inteiro é sobre
isso. E **a correção vem junto**, com o que constava antes e quem trocou, o que
finalmente dá leitura ao `check_result_amendment`.

**E ela não conta nada:** nem faltas, nem recusas, nem percentual de presença.
Um número desses na tela de uma criança de doze anos é o começo de uma ficha de
comportamento (regra 3). *Um teste guarda isso pela FORMA da resposta: se
alguém acrescentar `totalDeFaltas`, ele reprova — o mesmo cuidado que o teste
da pontuação de comportamento já tinha.*

~~*Fica de fora ainda o `collective_check.confirmed_by`: quem fechou a chamada
continua sem nome em tela.*~~ ✅ **Resolvido na fase 113**, junto com o
`created_by` da mesma tabela: a chamada diz **quem a abriu** e, depois de
fechada, **quem a fechou e a que horas**.

**4.1 E o que a varredura de 15/09 achou, fechado nas fases 116 a 118.** ✅ A
Fundação pediu a conferência do perfil e do cadastro, e ela achou **seis
coisas**: o motivo do ingresso urgente exigido e não gravado; cinco campos de
cadastro lidos por nada; a ficha de entrada sem tela; o ofício externo, a
convivência familiar e a internação sem caminho de volta à criança.

~~*Fica de fora, e por decisão: **os relatos** (`statement.person_id`, gravado e
nunca lido por pessoa).*~~ ✅ **FEITO NA FASE 128**, quando a resposta chegou.
Listar por criança tudo o que se escreveu **sobre** ela é a narrativa que o
§26.2 protege, e era o item 6 do §10 que travava. Com *"só a contagem"*
respondido, a lista pôde existir: **quem alcança lê, quem não alcança vê o
número** — e a migração `1360` pôs a regra de quem alcança num lugar só, com dois
leitores, a policy e a contagem. *O que eu me recusei a inventar por sete dias levou
uma frase para ser decidido, e é o argumento inteiro de perguntar em vez de
escolher.*

**5. Cinco começos que não ficaram ligados em nada — e quatro deles já foram fechados.**

*A `work_schedule` morreu de verdade nas fases 129 e 131; o "se necessário" ficou ligado na
132; e a fase 133 fechou as duas últimas — uma ligando, outra declarando morta. **Sobra UMA**, e
ela é dormência por decisão escrita, não por esquecimento.*

| O quê | Onde | O que se perde |
|---|---|---|
| `work_schedule` | migração **0010** | ~~Zero leitura e zero escrita, desde a fundação.~~ **A frase estava errada por DOIS leitores, e eu acertei um por vez.** A fase 129 achou a `0960` — que deduzia quem devia assinar a passagem —, tirou-a, e escreveu na tabela um `COMMENT` dizendo *"MORTA desde a 1370"*. **Errado:** o `app_staff_for_commitment` também a lia, e mora noutro módulo. A fase 131 tirou o segundo e corrigiu o comentário. **Agora há teste que cobra a afirmação pelo CATÁLOGO** (`arquivo-tem-saida.spec.ts`): nenhuma função do banco nomeia tabela declarada MORTA. Continua de pé: `DROP TABLE` é migração destrutiva, e não se faz de passagem |
| ~~`health_evolution.companion_name`~~ | 0530 | ✅ **Ligada na fase 133.** E ela não era duplicata do `accompanied_by`: esse é, pela política da 0210, **quem enviou a evolução**; esta é quem LEVOU a criança, que muitas vezes não tem conta no sistema. A pergunta na tela é um botão — nasce em "Fui eu" — e o nome vem ao lado de quem escreveu, nunca no lugar |
| ~~`medication_administration.prn_reason` / `prn_outcome`~~ | 0200 | ✅ **Ligadas na fase 132.** O que faltava não era leitura: era **porta de registro** — prescrição sem horário não gera dose, e a única confirmação que existia exigia uma dose já existente. Agora a dose nasce do ato, com o motivo obrigatório, e o desfecho se escreve depois sem prazo. A porta é no **Dia**, porque quem dá a dose das 2h é o educador |
| ~~`handover_receipt.opened_handover`~~ | 0310 | ✅ **Declarada MORTA na fase 133, e não apagada.** Medido: nenhum `INSERT` a nomeia, nenhum `SELECT` a lê, e o trigger da tabela proíbe `UPDATE` — é `true` em toda linha que existe e em toda que vier. Quem responde *"a pessoa leu a orientação?"* é o `read_guidance`, que nasce `false`. `DROP COLUMN` é migração destrutiva; o que mudou é que a afirmação virou **conferível por teste**, e a suíte reprova se alguém ligar um leitor sem tirar o comentário |
| `medication_authorization` | 0200 | Lida e nunca escrita, e **a frase "a consulta que a lê é peso morto" estava errada por um detalhe que importa:** ela É lida, pelo `medications.service.ts` — em TypeScript, que nenhuma consulta ao catálogo alcança. Medido na fase 132, e foi por isso que o guarda das tabelas MORTAS passou a olhar também as políticas de RLS, as visões e o código do servidor. A dormência em si continua sendo a do §8.6: a decisão de 08/09 trocou autorização de PESSOA por marcação de MEDICAMENTO, então num banco novo ela nasce vazia de propósito — **é dormência por decisão escrita, não por esquecimento**, e removê-la é migração destrutiva |

*E `export_log`: escrita uma vez, lida nunca. Aqui o dano é pequeno e vale
dizer por quê — as outras quinze rotas de exportação passam pelo kernel, que
grava a finalidade no `audit_event`. A finalidade não se perde; ela vai parar no
mesmo lugar do item 1.*

✅ **E as cinco cópias do acervo entraram no kernel na fase 114.** A varredura
as listou como dívida de arrumação — cinco serviços com a mesma linha de
`ARQUIVOS_DIR` — e **não era só arrumação**: ao juntá-las, as cinco não faziam
a mesma conferência. O dossiê aceitava 15 MB e seis tipos, com sha256; a nota
de internação e o marco de vida, 10 MB e três tipos, sem sha; a foto de
identificação, 4 MB e só imagem. **Nenhuma dessas diferenças era defeito**, e
nenhuma foi apagada: o que era acidente virou `RegraDoArquivo`, declarada ao
lado de cada método. **Uma diferença ERA defeito:** o dossiê dava `image/webp`
a qualquer arquivo começando com `RIFF` — que é o cabeçalho de um AVI também —
enquanto a cópia da foto conferia o 9º byte, como manda o formato. Ao juntar,
a correta ganhou, e um teste guarda o AVI recusado. *É o argumento da fase
inteira, e ele apareceu sozinho.*

**6. Os anexos, e a prévia antes de confirmar.** ✅ **Os quatro que guardavam
bytes sem prévia foram resolvidos na fase 107** — o que segue é o estado em que
a varredura os encontrou, e vale ler porque explica o desenho. Dez lugares
recebem documento.
**Três guardam uma referência de texto e não o arquivo** — o anexo da
**ocorrência** (que ao abrir mostra o caminho no Drive, e diz isso na tela), a
**receita** da prescrição e a **nota fiscal** do armário. Nesses três não há
prévia porque não há arquivo, e o §8.6 os descreve como *"digitalizada"*. Dos
sete que guardam bytes de verdade, três têm a prévia inteira — o **dossiê**
(👁 Abrir, e "Conferir agora" enquanto o aceite não saiu), as **memórias** e as
**folhas em Word** — e quatro não têm nenhuma: a **foto de identificação do
acolhido**, que é enviada **no instante em que o arquivo é escolhido**, sem
confirmação e sem ninguém ver o que subiu; a **foto 3×4 do visitante**, lida
para a memória e nunca desenhada; o **documento do hospital**, que só baixa; e o
**comprovante do marco**, idem. *As duas fotos são as que mais pesam: as duas
saem impressas na folha da guarita (§8.9.2), e a da criança é a que "não entra
em documento nenhum por padrão".*

**O que a fase 107 fez com isso.** `frontend/src/anexos.tsx` passou a ser o
lugar único das duas prévias — a de antes de enviar, que acontece **no
aparelho**, e a do arquivo guardado, que é o que o botão de olho abre. Os cinco
lugares agora se parecem: cinco prévias escritas cinco vezes divergiriam no
primeiro ajuste, e a pessoa aprenderia um gesto que não vale na tela ao lado.

- **a foto da criança não sobe mais sozinha**: escolher abre uma folha que
  mostra a imagem e pergunta as duas coisas que dão errado — *é esta foto, e é
  desta criança?* Só o "✓ É esta foto" envia. E a foto guardada abre em tamanho
  de olhar, **sem botão de baixar**: a decisão de tirar uma foto de criança do
  sistema é de quem pede, e fica com o nome dele;
- **a foto 3×4 do visitante** ganha prévia ao escolher e olho para ver a que já
  está lá — e ela abre **no lugar** da folha, não por cima: duas caixas
  empilhadas no celular fazem quem fecha uma fechar a errada;
- **o documento do hospital e o comprovante do marco** abrem na tela, e
  **baixar virou o segundo gesto**, de quem já olhou. Antes, para saber se era
  o documento certo era preciso tirar uma cópia do sistema — que é como
  documento de criança vai parar na pasta de downloads de alguém.

*Dois cuidados que a fase pagou.* O protótipo **não tinha foto nenhuma
guardada** — nem de criança, nem de visitante —, então os dois botões novos
nasceriam invisíveis no único arquivo que o Marcelo abre, pela quarta vez
(§6.19). Entrou um retrato fictício de 494 bytes, duas formas geométricas em
cinza. E o servidor de mentira **recusava** ler a foto do visitante, enquanto o
servidor de verdade a devolve: era o §6.14 ao contrário, e com o olho no lugar
a demonstração diria que o sistema não guarda o que ele guarda.

**E os três de referência, na fase 108: as duas formas, e a casa escolhe.**
Obrigar o arquivo apagaria o caso real de quem já tem o documento no Drive
institucional; obrigar a referência mantinha o defeito. Então o anexo da
**ocorrência**, a **receita** e a **nota fiscal** passaram a aceitar o papel
digitalizado *ou* o caminho — com **uma das duas obrigatória** no banco, que é
o que o `storage_ref NOT NULL` só fingia garantir: ele exigia um texto, e a
tela mandava `receita-${Date.now()}`, uma referência fabricada que não apontava
para lugar nenhum.

Três cuidados ficaram de pé no caminho dos bytes. **Abrir continua sendo um
ato**: os três saem pela função `SECURITY DEFINER` que registra ANTES de
devolver, e o registro agora diz por qual das duas formas — quem ler seis meses
depois precisa saber se a pessoa viu o documento ou um caminho de pasta. **A
chave do objeto não é legível por consulta**, como já não era a referência.
E a tela **diz qual das duas é antes do clique**, com uma pílula: um botão que
às vezes abre um PDF e às vezes devolve o endereço de uma pasta ensina a não
confiar nele.

*No caminho, `kernel/arquivos` virou o lugar único de guardar e ler documento —
eram cinco cópias da mesma linha, cada uma decodificando e conferindo
assinatura do seu jeito, e a fase precisava de mais três. Os cinco serviços
antigos continuam com a cópia deles: trocá-los é mexer em caminho de arquivo de
dado que já existe, e isso não se faz na mesma fase em que se constrói coisa
nova. Fica anotado aqui.*

### O que é meu e ficou pequeno

- **O prazo de triagem da Enfermagem** ~~será parâmetro, e ainda não tem
  valor~~. **Medido na fase 135: ele JÁ é parâmetro** —
  `NURSING_TRIAGE_SLA_HOURS`, lido do ambiente, com 24h de padrão. O que falta
  não é código: é a Fundação dizer se 24h é o prazo dela. Enquanto não disser, o
  valor é meu, e está escrito aqui para não passar por decisão dela.

### O que não é código, e vale mais que tudo acima

**O protótipo já foi aberto e usado pela Fundação** — aprovado em 28/08, e os
pedidos de 09/09 (§10.5) nasceram desse uso. *Até a fase 90 esta seção dizia
que ninguém de fora o tinha aberto; estava errado, e o próprio roteiro já dizia
o contrário na primeira linha. Corrigido em 10/09 a partir da palavra do dono
do projeto.*

O que ainda não foi visto por gente é o que veio **depois** desse uso: as dez
entregas da fila de 09/09 (fases 76–88), que só ficaram alcançáveis no
protótipo nas fases 87 e 89. **O roteiro aplicado cargo a cargo continua sendo
a medida que falta** — sete ensaios de navegador dizem que a porta existe, e
não medem onde uma pessoa hesita.

---

## 10. AS DECISÕES QUE SÃO DO MARCELO

Nenhuma é problema de código. Estão paradas esperando resposta — **responda pelo
número**.

1. ~~**Devolver um acompanhamento para correção não existe no servidor.**~~ ✅
   **RESPONDIDA em 30/09/2026: quem aprova devolve, com motivo** (fase 181). A
   coordenação e o Gestor Geral devolvem o que aguarda aprovação, nunca o próprio
   texto, com motivo de 15 caracteres; o acompanhamento volta a rascunho para
   quem redigiu, que é avisado sem o motivo no aviso, e a versão devolvida fica
   guardada em `followup_return`, legível como estava.
2. ~~**O recorte por casa deve valer para a ATA Geral do DIA CORRENTE?**~~ ✅
   **RESPONDIDA em 30/09/2026: só a linha da casa** (fase 181). A política das
   linhas (1639) entrega à coordenação e à técnica só a linha da casa delas,
   mesmo com o identificador da folha em mãos; a folha inteira fica com o Líder
   Noturno Geral, o Gestor Geral e a Coordenação Geral. Quem lê o recorte recebe
   a resposta marcada como recorte, sem o contador da noite. De dia, cada casa lê
   a linha dela pelo Arquivo.
3. ~~**"Concluí tudo até agora" na linha do dia.**~~ ✅ **RESPONDIDA em
   30/09/2026: só as atividades coletivas** (fase 181). O botão marca as
   coletivas pendentes até agora, depois de mostrar a lista; remédio, saúde,
   urgência e o que espera ciência ficam de fora. O ato tem registro próprio e
   imutável (`activity_bulk`, 1640), e cada execução aponta para ele.
4. ~~**O Arquivo das ATAS abre no mês de calendário**~~ ✅ **RESPONDIDA em
   28/09/2026: abre nos últimos 30 dias**, como as visitas. Dia, semana e mês
   continuam como opção (fase 178).
5. **A grade de medicação "para colar na parede"** saiu sem diagnóstico e com o
   aviso na própria folha. Se a casa quiser diferente, é decisão dela.
6. ~~**O que o Gestor Geral vê ANTES de abrir um relato restrito.**~~
   ✅ **RESPONDIDA em 20/09/2026: só a contagem.** Vale o mesmo precedente dos
   documentos — *"existem 2 relatos em área restrita"*, e nada mais. Ele sabe
   que há o que pedir; não sabe de quê nem de quando antes de escrever a
   finalidade. **Destrava duas telas:** a leitura excepcional
   (`POST /statements/:id/exceptional-read`) e a listagem por criança do
   `statement.person_id`, que o §9 mantinha fechada por esta pergunta.
7. ~~**De onde a equipe técnica escolhe as fontes de um acompanhamento**~~
   ✅ **RESPONDIDA em 20/09/2026: as três, numa lista só.** Linha do tempo,
   ocorrências e evoluções de saúde do período, numa lista única com filtro por
   tipo. É mais trabalho de uma vez, e é a única que não obriga a técnica a
   adivinhar em qual aba está o que ela lembra.
8. ~~**"Administrado com atraso"**~~ ✅ **RESPONDIDA em 28/09/2026: descrever o
   fato.** O rótulo passa a dizer a hora real e a prevista (*dada às 20h40,
   prevista para as 20h*), sem a palavra atraso (fase 178).
9. **O PIA — último e próximo.** A lista da casa traz duas colunas de data, e
   nas vinte crianças elas são iguais (18/06 e 18/09), o que sugere controle por
   uma data única na planilha, e não por criança. **A pergunta:** as datas são
   mesmo iguais para todo mundo, e o sistema deve avisar por criança quando o
   próximo PIA está chegando — 30 dias antes, na tela da técnica?
   ✅ **RESPONDIDA em 28/09/2026: sim, por criança, 30 dias antes** (fase 178).
10. ~~**As fontes do protótipo.**~~ **Resolvida na fase 97, medindo.** A
    pergunta existia por causa do custo — o documento estimava 300 KB. Com o
    subconjunto **latino** e só os pesos que o CSS usa (400/700 e o itálico na
    Atkinson; 600/700/800 na Jakarta), são 87 KB de arquivo e **116 KB** em
    base64, num protótipo que já tinha 1 MB. Diante disso os dois custos de não
    embutir não se sustentavam: offline a letra não era a que a equipe veria, e
    com internet cada abertura mandava o IP de quem abriu para um terceiro. O
    subconjunto é o latino INTEIRO, e não os caracteres das telas de hoje: o
    protótipo tem campos onde a pessoa digita, e um nome com Ñ sairia na letra
    errada. *Número estimado que trava uma decisão pede medição, não opinião.*
11. ✅ **CONFIRMADA em 30/09/2026: a Enfermagem continua vendo.** *O texto de antes:* **A Enfermagem vê a internação — decisão MINHA, a confirmar.** A resposta da
    coordenação em 03/09 listou equipe técnica, líder educador e coordenador, e
    disse que o educador social comum não vê. Incluí a Enfermagem porque
    internação é primeiro um fato de saúde, e é ela quem responde por medicação
    e retorno. *Ganhou apoio na resposta de 08/09: se a Enfermagem atende das 9h
    às 17h, é ela quem recebe a criança de volta na alta.* Desfaz-se numa linha
    em `app_pode_ver_internacao`.

12. ~~**A Enfermagem não baixa o relatório completo da internação.**~~ ✅
    **Respondido em 27/09: baixa** (fase 170). Ela entrou nas três cópias da
    lista (`QUEM_BAIXA` no servidor, `QUEM_BAIXA_INT` no protótipo e a da tela
    `Internacao.tsx`) e no mapa de alcance, com finalidade e registro como os
    demais.

### As respostas de 27/09/2026 — a fase 165

- **O PDF do hospital vira imagem no SERVIDOR**, e não no celular: vale para o
  PDF já anexado, e o aparelho da casa não faz esforço. Custa duas bibliotecas
  livres na instalação (`pdfjs-dist` e `@napi-rs/canvas`, cerca de 25 MB), que
  rodam num processo à parte com 30 segundos de limite.
- **O rascunho da escala só é visto por quem monta a escala.** A equipe vê o
  mês depois de publicado, e a passagem só cobra pela escala publicada.
- **Repetir o mês anterior copia o mesmo dia da semana**, quatro semanas antes
  (oito, se quatro caírem no próprio mês novo): a 12x36 continua alternando.

### As respostas de 20/09/2026 — a rodada que destravou três telas

*Quatro respostas, na noite em que o repositório ficou pronto no Code. Guardadas
com as palavras dele onde ele escreveu por extenso, porque a paráfrase é onde a
decisão se perde.*

| # | Pergunta | A resposta | Situação |
|---|---|---|---|
| §10.6 | **O que o Gestor Geral vê antes de abrir um relato restrito** | **Só a contagem** — o mesmo precedente dos documentos | **Destrava duas telas:** a leitura excepcional, e a listagem de relatos por criança |
| §10.7 | **De onde a técnica escolhe as fontes do acompanhamento** | **As três numa lista só** — linha do tempo, ocorrências e evoluções de saúde do período, com filtro por tipo | ✅ **Feito na fase 134.** `GET /followups/:id/sources` lista os candidatos do período, e o `POST` que existia desde a 0490 ganhou quem o chame. O conteúdo de ocorrência restrita não sai na lista — só a referência |
| §9 2.5 | **A dedução da escala** | *"na vida real as escalas já são montadas com antecedência, apenas irão cadastrar aqui, caso alguém não possa vir eles podem cancelar a pessoa da escala daquele plantão, podendo se quiser também incluir outro funcionário a qualquer momento, tudo fica em registro, mas **não cabe a nós deduzir**"* | **A dedução sai.** Ver o parágrafo abaixo: a consequência foi levantada e ele reafirmou |
| novo | **As notas escolares** — a métrica *"quantas crianças tiveram boas notas"* não tinha de onde sair | **Um conceito geral por período**, por bimestre, com espaço para o porquê. Não boletim com notas por disciplina | ✅ **Feito na fase 137**, com a resposta de 21/09 sobre quem digita (equipe técnica, coordenação e Líder Diurno). O motivo é obrigatório, corrigir não sobrescreve, e o painel do Gestor ainda não conta o conceito — está no §9 |

**A dedução da escala, e a consequência que fica registrada.** Hoje, sem escala
lançada, o sistema cai para a escala semanal e depois para o vínculo da casa
(`0960`), declarando a fonte. Tirando isso, **num dia sem escala lançada ninguém
é apontado para assinar a passagem de plantão**, e a cobrança de relato não sabe
a quem perguntar. A objeção foi levantada e ele reafirmou: a escala é a verdade,
e o sistema não inventa quem estava lá.

*O desenho que sai disso, e ele é reversível:* a escala do dia sem lançamento
fica **vazia e diz que ninguém lançou** — em vermelho, porque é uma pendência da
casa e não um estado normal. E a passagem passa a ser assinada por **quem está
ali** — quem abre o plantão —, com o registro guardando que não havia escala
lançada naquele dia. O sistema deixa de afirmar um nome que não foi escalado; a
educadora das 23h não fica sem poder assinar. *Preferir que a passagem também
trave é uma linha, e é decisão dele.*

### As respostas de 15/09/2026 — a rodada que destravou o piloto

*O Leonardo respondeu, de uma vez, as três perguntas que mais travavam (§2 do
`PARA-A-REUNIAO`) e quatro do roteiro. Está tudo aqui **com as palavras dele**,
porque a paráfrase é onde a decisão se perde. O que virou código está marcado;
o que ainda é decisão de construção está no §9.*

| # | Pergunta | A resposta dele | Situação |
|---|---|---|---|
| 1 | **O que o Gestor Geral precisa ver de cada casa** (aberta desde 09/09; eu tinha recusado adivinhar) | **Duas visões.** A inicial é *"quantitativa, com métricas […] só gráficos, dashboards, bem como aquele de pizza, bem bonitinho, colorido, profissional"*, para ele *"gerar os relatórios dele de impacto do Pão dos Pobres na vida das crianças"*. As métricas que ele nomeou: crianças que passaram de ano, crianças com boas notas, quais casas têm bom acompanhamento e bom desenvolvimento educacional, crianças por casa, reuniões por casa, pessoas na escala de cada casa, internações por casa, medicamentos saindo por casa, **preço total das notas fiscais**, alimentos e lanches por semana e por mês, gasto com cuidado médico. A segunda visão é o acesso total, casa por casa. | **Fase 120** |
| 1b | **E isso não é competição** — ele respondeu à minha objeção, por escrito | *"Não interessa se para ti parece uma competição. Ele precisa ter os dados reais. Qual é a casa que está dando mais resultado? Tem um motivo? Tem algum relatório? Tem alguma coisa que ele possa melhorar nas outras? […] não é uma competição entre elas, mas é uma forma de ele poder melhorar o acompanhamento das outras casas para as outras crianças que não atingiram o tamanho dos resultados."* | **Aceita.** A §7 mudou de texto na fase 119, e o painel da 120 nasce com o comparativo que ele pediu |
| 1c | **Por que o acesso total importa** | *"Caso algum coordenador saia, o gestor tem que ter acesso completo para montar uma nova equipe. Ou se ele quiser fazer uma casa nove — quem define isso? É o gestor. Se ele não tiver acesso total para entender o sistema, não vai conseguir abrir uma nova casa."* E: *"como o dia a dia é controlado pelos coordenadores, ele não vai querer que a tela inicial dele seja essa de controle total."* | **Fase 119** deu o acesso; a **120** dá a tela inicial certa |
| 2 | **A escala 12x36** (travava o aviso de fim de plantão desde 08/09) | *"Quando cadastrar com o coordenador quem é o quadro da equipe, quero que abra para ele a escala, onde ele possa lançar as pessoas, cada um com a sua cor diferente. Preparar semanas, meses antes. **A gente não vai deduzir a escala** — ela já vai ter sido lançada. Quando faltar alguém, eles só vão na escala e tiram aquela pessoa, e ela automaticamente já sai. Substituir ou deixar a menos."* | **Quase tudo já existe** (§8.4). Faltam três coisas, medidas e listadas no §9 |
| 2b | **Quem lança a escala** | *"pela equipe técnica, o coordenador ou o educador líder"* — hoje só a coordenação e a gestão montam | **Muda:** técnica e Líder Diurno passam a montar |
| 3 | **LGPD** (travava o piloto inteiro) | *"Como o sistema é interno para o Pão dos Pobres, a gente pode deixar os dados bem tranquilos para o pessoal poder ler. Porque tanto os educadores, equipe técnica, educador líder, coordenador ou gestor, eles estão ali para proteger as crianças e têm a guarda delas."* Fotos das crianças — no acolhimento e no perfil — **liberadas para a equipe**. *"Apenas os dados mais sigilosos é que têm esse olhar mais carinhoso entre o educador líder, o coordenador, a equipe técnica e o gestor: a questão judicial, acompanhamento socioeducativo, internação, questões comportamentais de agressividade, e a ocorrência grave, vermelha."* | **Destrava o dado real.** *E continua faltando o resto da LGPD: quem responde formalmente, por quanto tempo se guarda, e o que se apaga — ver §11* |

### As quatro do roteiro, respondidas no mesmo dia

| # | Pergunta | A resposta dele | Situação |
|---|---|---|---|
| R1 | **Como a casa quer receber os relatórios obrigatórios** | *"Acompanhamento semanal é um bom caminho: ver como foi a casa toda aquela semana, tipo uma ata geral de toda semana, tanto manhã quanto noite."* E o conteúdo: ocorrências, desorganização, **aumento de medicamentos**, quem não está comendo o quê, desenvolvimento, e *"as observações que os educadores botam têm que ser ponderadas para ser trazido coisas boas e negativas"*. **Período livre:** *"se é um dia, dois, três, uma semana, um mês, seis meses […] esse controle tem que ser livre para eles poderem brincar ali dentro"* | **Fase 121** ✅ |
| R1b | **A inteligência que ele quer no futuro** | *"A gente tem que criar uma inteligência dentro desse sistema que depois pode vir a ser uma inteligência artificial que ajude em tudo […] dar esse conhecimento lá dentro com uma pessoa que é um psicólogo, um pedagogo, um assistente social, para dar esse auxílio para as pessoas reais que têm esse diploma"* | **Anotado, não construído.** É desenho de produto novo, e a frase dele já diz o limite certo: **auxílio a quem tem o diploma**, não substituição |
| R2 | **O convite de primeiro acesso para 40 pessoas** | *"Pode botar ilimitado. A gente não precisa se preocupar com essa questão de número — o coordenador só vai cadastrando conforme as pessoas são contratadas."* E o primeiro acesso: *"todas elas vão sair como teste, e no primeiro acesso eles trocam. Ele vai poder mandar por e-mail, ou só manda o link, eles botam ali o institucional deles, e já sai funcionando."* | **Já é assim.** Não há limite de número em lugar nenhum; senha inicial trocada no primeiro acesso existe desde a fase 9. *Fica de pé só a pergunta do §11 item 13: 24 horas de validade do convite é pouco?* |
| R3 | **"Se houve alteração" na volta da família** | *"Esses dados são extremamente sensíveis e têm que ser armazenados. Se houve alguma alteração, sim, tem que ser notificado."* E a parte que muda o desenho: *"a criança, quando entrar de volta, tem que ter um relato com ela. Mesmo que não tenha sido preenchido no dia, porque a criança não quis falar, esse acompanhamento pode ficar ABERTO para ser preenchido por algum educador depois de uma semana."* E: *"que isso fique também registrado no perfil"* | **Fase 122** ✅ — e ele CORRIGIU o desenho em 16/09: *"acho mais fácil não dar um prazo […] dessa forma não haverá uma pressão para arrancar a informação da criança. Mas isso pode ser registrado quantas vezes for necessário, por qualquer educador"*. Sem prazo, sem estado, sem cobrança |
| R4 | **O que a equipe pediu a mais** | Portaria com foto e anexo ✅ (fase 92); **várias fotos da criança** no perfil, com prévia antes de confirmar; **documentos reais digitalizados** no perfil, para ver e **baixar**; e a Enfermagem podendo anexar **bula e receita** direto no perfil | **Parcialmente pronto** — o que falta está medido no §9 |
| R4b | **A frase que vale para o sistema inteiro** | *"Se a enfermagem já faz isso cair no perfil da criança, todos os outros lugares onde a gente preenche, seja almoço, seja outras coisas, os dados individuais de cada criança mesmo no coletivo, têm que ir individual para cada um no seu registro e vivência na casa."* | **É a regra que as fases 110, 116 e 118 vinham seguindo sem ter o nome.** Passa a ser regra escrita: *nada que é lançado no coletivo pode ficar só no coletivo* |

---

### As que já foram respondidas — e o que mudou

*Guardadas aqui para ninguém reabrir sem saber o que já foi decidido.*

| Data | Pergunta | Resposta, e o que virou código |
|---|---|---|
| 08/09 | **Quem dá o remédio** | Enfermagem 9h–17h; educador de plantão fora disso. O protocolo por período saiu; entrou a **exceção por medicamento**. Migração 0930 |
| 08/09 | **Onde o aparelho da casa recebe o código** | **A pergunta deixou de existir.** O sistema roda no celular de cada pessoa: não há mais aparelho único para ser a trava. Dose não se confirma sem sinal, em aparelho nenhum |
| 08/09 | **A medicação a qualquer horário** | O horário previsto EXISTE — o esquema traz duração, doses e horários da bula. Sobrou só a pergunta 8 acima |
| 28/08 | Limite de vagas por casa | 20 nas oito unidades, alterável pela coordenação com motivo registrado (`house.capacity` + `house_capacity_change`) |
| 28/08 | **Casa cheia bloqueia acolhimento?** | **Não.** Exige justificativa registrada (mínimo 15 caracteres) e marca `over_capacity`. Uma criança com guia na mão às 23h não pode esbarrar num CHECK. *Se a Fundação preferir bloqueio real, é uma condição a inverter — mas a escolha precisa ser consciente* |
| 28/08 | As senhas de gov.br, INSS, CTPS e banco | Ficam no sistema, com a coordenação de cada casa, cifradas em AES-256-GCM. Sem isso continuariam numa planilha compartilhada sem cifra nem registro |
| 28/08 | O conteúdo do cofre físico | **Não entra no sistema.** Nenhum campo criado |
| 28/08 | A comunicação operacional sai do WhatsApp | O diagnóstico do Leonardo é o que importa: *eles usam o WhatsApp porque ainda não têm um sistema.* **Condição de sucesso, não técnica:** registrar aqui precisa ser mais rápido do que digitar no aplicativo |
| 28/08 | Quem marca compromisso na linha do tempo | Líder Diurno, equipe técnica, coordenação e Enfermagem. O educador executa e confirma; marcar é de quem responde pelo planejamento |
| 28/08 | Compromisso com responsável nomeado ou "de quem estiver no plantão" | `commitment.responsible_mode`. Nomear alguém fora da escala **avisa e não bloqueia** — escala muda, troca de plantão existe, e a saída pode ter sido combinada assim |
| 28/08 | A agenda futura é **projetada**, não materializada | Marcar a consulta de outubro não cria sessenta linhas, e mudar o horário não reescreve o que já passou. Só o dia corrente vira `activity` |
| 28/08 | **Quem redige não aprova o próprio texto** | Acompanhamento mensal e relatório ao Judiciário. Vale inclusive quando a coordenação redige. Em casa com uma única técnica, ajusta-se quem aprova, não o fluxo |
| 28/08 | O motivo judicial é área restrita | `judicial_record` com policy própria: equipe técnica, coordenação e Gestor Geral. O educador não lê nem consultando o banco direto |
| 28/08 | Falha de arquivamento no Drive escala em três tentativas | `app_archive_transition` devolve `escalar` na terceira. Número ajustável sem tocar no fluxo |
| 27/08 | Nome e origem antes do aceite de transferência | Aparecem. Aceitar ou recusar uma criança sem saber quem ela é não é decisão, é sorteio. O perfil continua fechado até o aceite |
| 27/08 | As duas coordenações **conversam dentro do sistema** | `transfer_message`, restrita às duas casas, mensagens imutáveis. Substitui a ligação e o WhatsApp sem que ninguém entre na casa do outro |
| 27/08 | Recusa de transferência exige motivo | Mínimo 15 caracteres, registrada **nas duas casas** |
| 27/08 | O plantão noturno pertence ao **dia em que começou** (19h–7h) | Sem isso, quem abria às 23h50 e quem abria às 00h10 criavam dois plantões para a mesma noite, e o Líder Noturno não encontrava as ATAs |
| 27/08 | **Quem redige a comunicação externa não a aprova** | Gatilho `extcom_guard` recusa `approved_by = created_by` |
| 27/08 | A coordenação cadastra a equipe da casa; conta de alcance institucional é do Gestor Geral | Se a coordenação pudesse criar Gestor Geral, bastaria cadastrar alguém para enxergar as oito casas — o isolamento cairia por dentro |

---

## 10.5 A FILA DO MARCELO — o que ele pediu em 09/09/2026

Da conversa longa de 09/09: **catorze pedidos estão entregues** e **três estão
travados por resposta da casa**. A fila de código acabou. *Até a fase 88 esta
frase começava com "treze pedidos" e somava dezesseis desde a fase 86; ninguém
soube dizer de onde vinha o treze, e ele saiu daqui. O conferidor de números só
lê o §2 — número fora dele envelhece sem que nada reclame.*

### Entregues (fases 76–94)

| # | O quê | Fase |
|---|---|---|
| 1 | **Desmarcar uma ocorrência** do compromisso sem cancelar a série | 76 |
| 2 | **Hora de sair, hora de chegar e endereço** no compromisso | 76 |
| 3 | **Cor por categoria** na linha do tempo, com o estado na pílula | 77 |
| 4 | **Cor por pessoa**, escolhida e sem repetir na casa | 78 |
| 5 | **Cobrança de relato** em ocorrência grave, com "não presenciei" a um toque | 79 |
| 6 | **Acolhido em experiência familiar** — sai da grade, a vaga fica | 80 |
| 7 | **Sair sozinho** como estado, com motivo e prazo — nunca pontuação | 81 |
| 8 | **A cozinha**: pedidos de lanche e cesta, três folhas em Word, contabilização, cargo oculto, métrica no painel | 82–84 |
| 9 | **Estoque, nota fiscal e receita** + o remédio que vai com a criança | 85–86 |
| 10 | **O retorno da visita na ATA e na passagem**, com o que ela trouxe de casa | 88 |
| 11 | **A folha da portaria** — quem pode visitar, com CPF e foto 3×4 (§8.9.2) | 92 |
| 12 | **O que o plantão vê no perfil** — a coordenação liga e desliga, sobre lista fechada (§8.2.1) | 93 |
| 13 | **A pauta que o educador propõe**, com resposta obrigatória, e o decidido disparado a quem não estava (§8.2.2) | 94 |
| 14 | **O estatuto** — regras de convivência, por casa ou da instituição, com folha para a parede (§8.2.3) | 95 |

⚠️ **Entregue não era o mesmo que visível.** Até a fase 87, **cinco** dos nove
não apareciam — ou apareciam errados — no protótipo, que é a única coisa que o
Marcelo abre: a hora de sair (3), a cobrança de relato (5), o remédio que vai
junto (9), e o "sair sozinho" (7) mostrando um travessão no lugar do nome da
criança. O código estava certo nos quatro; o servidor de mentira é que não
tinha dado. Ver §6.14 e §6.19. **Se algum destes for demonstrado ao Marcelo,
vale abrir a tela antes** — foi a fase 87 que as tornou alcançáveis, e nenhuma
delas foi vista por gente ainda. *A décima repetiu o defeito: o retorno da
fase 88 só apareceu no protótipo na 89 (§6.14).*

### Esperam código — nenhuma

*A fila acabou: os três pedidos que esperavam código foram entregues nas fases
92, 93 e 94.*

*O estatuto, que a fase 94 deixou anotado aqui, foi construído na 95 (§8.2.3).*

### Travadas — esperam a casa, não código

| # | O que falta saber | Por que trava |
|---|---|---|
| 1 | **A escala 12x36 vigente da Casa 03** | Sem ela o sistema não sabe quando o plantão termina nem quem está nele — e o **aviso de meia hora antes do fim do plantão** (quem não preencheu a ATA) depende disso. **O aviso existe desde a fase 180** (a pessoa e o líder, decisão de 30/09): sem a escala lançada, ele não cobra ninguém. *Detalhe: o "horário de Brasília" que ele pediu já é o que o sistema usa; Porto Alegre é o mesmo fuso* |
| 2 | **O lembrete de prazo: vencendo o quê, e com quantos dias?** | Atividade, documento, PIA, receita? A antecedência muda o desenho |
| 3 | **O pente-fino: em que dia da semana?** | Ele o quer semanal; falta o dia |

*Sobre o aviso de meia hora, uma regra que vale desde já:* ele é do **turno
corrente e não acumula por pessoa**. O painel do plantão já proíbe contagem por
educador, e um histórico de "quem sempre atrasa a ATA" é medição de gente.

*E sobre a chamada:* fralda, mamadeira e chupeta serão **marcadores por criança**,
ligados e desligados pela equipe técnica — **nunca automáticos por idade**. Uma
criança de cinco anos pode usar fralda, e um sistema que decide isso pela data de
nascimento erra exatamente com quem já tem menos margem.

### O que eu recusei, e o que ofereci no lugar

**WhatsApp.** Ele pediu um botão para mandar o pedido de lanche por WhatsApp.
Regra 3, sem exceção — e ele mesmo recuou no meio da frase. O documento é
baixado e levado pelo canal que a instituição decidir. Um botão de WhatsApp
dentro do sistema desfaz, no primeiro clique, a decisão de 28/08 de tirar a
operação de lá.

**Pontuação de comportamento.** Ele descreveu pontos: "quebrou alguma coisa,
perde tantos pontos". Regra 3. O raciocínio dele é bom — confiança construída
merece registro —, mas o número viaja e o motivo fica para trás: daqui a seis
meses "40" continua na tela e "quebrou a porta três dias depois da visita da mãe
que não veio" não continua. Duas crianças com dois números na mesma lista já é
comparação. E o número tira o autor: *"o sistema tirou a saída dele"* no lugar de
*"eu decidi, e foi por isso"* — e é a segunda frase que sustenta a conversa com o
adolescente. **O que construí no lugar** (§8.7.2) dá a mesma frase que ele pediu,
com motivo, autor e prazo de revisão.

**Soma de pedidos por educador.** Ele pediu "quantos educadores solicitaram, qual
deles". O "qual deles" existe: cada pedido tem nome. O que não fiz foi **somar
por pessoa** — num painel de oito casas isso vira comparação entre equipes.
Ficou a contagem de pessoas **distintas**, que responde "a casa inteira usa isto
ou só duas?" sem apontar para ninguém.

---

## 11. O QUE DEPENDE DA FUNDAÇÃO

Nada aqui é código. Cada um está tratado como **configuração ou interface
desacoplada** — nenhuma pendência virou regra inventada.

| # | O que | Como está tratado |
|---|---|---|
| 1 | ~~**A escala 12x36 vigente da Casa 03**~~ ✅ **Respondida em 15/09** | A tela existe desde 08/09 e ele descreveu o funcionamento que quer — *"a gente não vai deduzir a escala"*, lançada semanas antes, cor por pessoa, retirar e substituir. **Quase tudo já existe** (§8.4); as três diferenças estão no §9. O conteúdo real — quem trabalha quando — continua sendo da casa, e entra na implantação |
| 2 | **A janela de acesso por plantão (T-10/T+10)** | **Não implementada.** Com a escala por data ela passou a ser possível; ligá-la é decidir que alguém fica sem abrir o sistema fora do horário |
| 3 | **Os códigos e nomes reais das oito unidades** | AI1–AI4 / ARM1–ARM4 são preliminares e aparecem em tela, relatório e nome de arquivo. Trocar é um `UPDATE` de `house.code` — os IDs internos são UUID |
| 4 | **O SMTP institucional** | Ver §12.8. Sem ele não há convite, e sem convite não há primeiro acesso para 40 pessoas sem distribuir senha por mensagem |
| 5 | **O prazo de triagem da Enfermagem** | Será parâmetro |
| 6 | ~~**O horário oficial do Líder Noturno Geral**~~ ✅ **Respondida em 25/09 (fase 157)** | *ATA diurna 08:00–20:00; noturna 20:01–07:59, da data em que começou.* A variável `NIGHT_SHIFT_END_HOUR` saiu: a regra mora no banco (`app_turno_de`, `app_janela_do_turno`) e o servidor e a tela a espelham, com teste que os obriga a concordar |
| 7 | **Relatórios obrigatórios no piloto** | Todos marcados como candidatos; seleção com o Marcelo |
| 8 | ~~**Permissões de fotos em memórias**~~ ✅ **Respondida em 15/09** | *"Fotos das crianças, tanto delas vivendo no acolhimento como no perfil — eles têm que ter esse acesso."* A equipe da casa vê; o upload deixa de esperar confirmação. *A autorização de imagem POR CRIANÇA continua sendo registrada por vivência (`photo_authorized`), que é outra coisa: ela não governa quem vê dentro da casa, e sim o que pode sair dela* |
| 9 | **Os dados de partida** | Equipe, acolhidos já na casa, e a decisão de quanto do histórico em papel entra no sistema |
| 10 | **LGPD** | ✅ **Metade respondida em 15/09**, e é a metade que destravava o piloto: *"como o sistema é interno para o Pão dos Pobres, a gente pode deixar os dados bem tranquilos para o pessoal poder ler […] eles estão ali para proteger as crianças e têm a guarda delas."* O círculo estreito fica com **judicial, socioeducativo, internação, comportamento e ocorrência grave** — educador líder, coordenação, técnica e gestão. **Continua faltando:** quem responde formalmente pela LGPD, por quanto tempo se guarda cada coisa, e o que se apaga. *Isso não trava mais o dado real; trava a resposta a um pedido de titular* |
| 11 | **Critérios de aceite do piloto e autoridade** | O §13 tem a proposta; falta a Fundação assinar embaixo |
| 12 | **A folha da portaria com CPF e foto impressos** | Decisão do Marcelo em 09/09, construída na fase 92. É dado pessoal de TERCEIRO (familiares) — CPF, telefone e, quando cadastrada, a foto 3×4 do visitante —, e a foto de identificação da criança, numa folha que fica na guarita, o lugar menos controlado da instituição. O DPO precisa ver antes do piloto, junto com a pergunta de uma segunda lista, de quem NÃO entra |
| 13 | ~~**O prazo do convite de primeiro acesso**~~ ✅ **Respondida em 08/10: continua 24 horas.** | *Convite parado é porta aberta.* Quem não abrir o e-mail no dia recebe outro; emitir convite novo embaralha a senha atual e derruba as sessões, e a implantação deve contar com isso ao convidar as quarenta pessoas |

### Os seis formulários de papel que ainda faltam

Recebidos em 28/08: livro ATA, ATA dos líderes noturnos, evolução de saúde,
prontuário de educação, audiência concentrada, dados bancários (§8.12). Faltam:

1. **A folha real de administração de medicamentos.** É a mais importante das
   seis: é o **único módulo ainda desenhado a partir do documento e não do papel
   que a casa usa**, e é onde o erro custa mais caro.
2. **A agenda / rotina real** (diária e semanal), para a rotina do sistema
   nascer igual à da casa.
3. **O formulário de ingresso / PIA.**
4. **O modelo de passagem individual.** Hoje a nossa é uma **proposta**: três
   campos (o que foi feito, o que fica pendente, o que o próximo turno precisa
   saber), assinatura individual e **complemento** para o que a pessoa lembra
   depois — ao lado da passagem, nunca por cima dela. É o desenho a conferir com
   o papel quando ele chegar.
5. **Os formulários de ocorrência e contenção.**
6. **Um exemplo de escala 12x36**, com os horários da técnica e da Enfermagem.

*Se algum não existir, desenhamos a partir dos requisitos e submetemos à
validação operacional antes de tornar definitivo — foi o que já aconteceu com a
passagem.*

⚠️ **A lista real das crianças da Casa 03** chegou por anexo em 03/09, com nome,
filiação, CPF, RG, SUS, processo e **chave de acesso ao processo** de vinte
crianças. Ela foi lida como **especificação de campos** e **nada dela entrou no
sistema**. Dado real só entra na implantação, com a LGPD decidida e autorização
expressa (regra 1). Se um anexo assim aparecer de novo, este parágrafo é o
lembrete.

---

## 12. IMPLANTAÇÃO

O que separa **protótipo aprovado** de **sistema rodando na casa**.

### 12.0 Do protótipo ao ar, em ordem (fase 227, pedido de 19/10)

*"Comece a transformar o protótipo e ver o que mais falta para o sistema ser real."*
O código do piloto está pronto desde a fase 139; o que separa o protótipo do sistema na
casa são decisões, uma máquina e pessoas. Em ordem, com quem faz e onde está escrito:

**Etapa 1. As decisões (Fundação).** Nada da máquina começa sem estas.

| # | O que | Quem | Onde |
|---|---|---|---|
| 1 | Onde roda (o servidor do Pão), o endereço (ex.: `rede.paodospobres.com.br`) e o certificado | Gestor Geral e TI | §12.8, pergunta 4; §12.9 |
| 2 | Os códigos e nomes reais das oito unidades | Gestor Geral | §11, item 3 |
| 3 | O SMTP institucional e um e-mail por pessoa (sem ele não há convite nem esqueci) | TI | §12.8 |
| 4 | A conta institucional do relógio | TI | §12.7 |
| 5 | Quem responde pela LGPD, por quanto tempo se guarda cada coisa, a folha da portaria, o ditado e a Acolhe+AI | DPO | §11, itens 10 e 12; §12.12 |
| 6 | Dois discos espelhados, a cópia fora da sala do servidor e quem roda o ensaio de restauração todo mês | TI e Gestor Geral | §12.4.1; PARA-A-REUNIAO §4.25 |
| 7 | Se a Acolhe+AI liga com a chave, e o aviso no celular com as chaves | Fundação e TI | §12.11, §12.12 (os dois são opcionais) |

**Etapa 2. A máquina (TI).** Tudo o que se faz daqui está pronto e ensaiado.

1. Node 20 ou mais novo, PostgreSQL 16 (com `pg_basebackup` e `pg_verifybackup`), `rsync`
   e Caddy (ou nginx); um usuário `rede-acolher`; as pastas em `/var/lib/rede-acolher`.
2. O banco com o `scripts/postgresql-do-servidor.conf` (arquivo contínuo ligado).
3. O `.env`, a partir do `.env.example` (§12.1).
4. `bash scripts/instalar.sh` até não faltar nada. Ele só confere (máquina, `.env`, banco,
   cron, serviço) e aponta a seção que explica cada item; não muda nada.
5. `bash scripts/instalar.sh --instalar`: constrói, migra e lista os comandos que mudam a
   máquina: o serviço (`scripts/servidor/rede-acolher.service`), o proxy
   (`scripts/servidor/Caddyfile`), o cron (`scripts/relogio.crontab` e as linhas do
   §12.4.1).
6. `npm run ensaio:restauracao` e `npm run ensaio:ponto-no-tempo`: a prova de que o que se
   guarda volta (§12.5, §12.4.1).

**Etapa 3. O treino, com o banco de demonstração (recomendado).** Antes de qualquer dado
real, a equipe treina num sistema de verdade com as oito casas fictícias e seis meses de
história, gerado pela simulação (`SIM_DUMP`, cabeçalho do `scripts/simulacao-da-casa.sh`).
O banco sai de um arquivo, num servidor ou banco **à parte** do de produção; as contas e
senhas fictícias saem no `contas.json` da simulação. É o mesmo sistema que vai para a casa,
e não o protótipo: o que a equipe registra no treino passa pelas regras de verdade. Os três
encontros curtos do §13.3 podem ser feitos nele.

**Etapa 4. Os dados da Casa 03 (Coordenação, equipe técnica, TI).** A equipe real com os
e-mails, a escala 12x36 vigente, os vinte perfis (§13.1 e §13.2) e a folha real de
medicamentos (§11, os formulários que faltam). **Dado real só entra depois do item 5 da
Etapa 1 e com o `CREDENTIAL_KEY` próprio**, e nunca no banco de demonstração.

**Etapa 5. O piloto.** Quatro semanas com o papel ao lado (§13.4), com os critérios do §13.5
assinados pela Fundação (§11, item 11). O que só se testa com gente: o roteiro da Casa 03
(`docs/roteiro-marcelo.md`) e as cinco tarefas num Android e num iPhone de verdade
(PARA-A-REUNIAO §4.27).

**O protótipo continua sendo o lugar de mostrar** (desde a fase 225 com as oito casas, e
desde a 226 com seis meses de história em cada uma): ele não guarda nada e não tem as
proteções do banco. O sistema de verdade é o da Etapa 2.

### 12.1 A configuração

Copie `.env.example` para `.env`. **Toda** variável lida pelo servidor está lá:
`implantacao.spec.ts` recusa a construção se alguém acrescentar uma e esquecer
de documentá-la — e recusa também o contrário, variável no exemplo que ninguém
lê, porque uma chave que não faz nada ensina a não confiar no arquivo inteiro.

Três valores decidem se o sistema é seguro, e nenhum tem padrão que sirva:

| Variável | O que acontece se ficar como está |
|---|---|
| `SESSION_PEPPER` | sessões assináveis por quem leu o repositório |
| `CREDENTIAL_KEY` | o cofre de credenciais dos acolhidos abre para quem leu o repositório |
| `DATABASE_APP_URL` | a aplicação roda como superusuário, e o RLS deixa de proteger |

**A senha do `rede_app`** (fase 291): a migração 0010 cria o papel com a senha de
desenvolvimento quando ele ainda não existe. O `instalar.sh` recusa a `DATABASE_APP_URL`
com a senha do exemplo e tenta entrar no banco como `rede_app` com ela; se entrar, a
instalação para até alguém rodar `ALTER ROLE rede_app PASSWORD '...'` e pôr a mesma
senha no `.env`.

**A trava das tentativas** (fase 291): cinco erros num e-mail em `LOGIN_LOCK_MINUTES`
fazem aquela conta esperar, e quando `LOGIN_MAX_POR_ENDERECO` contas diferentes erram a
partir do mesmo endereço (no IPv6, do mesmo bloco /64), a entrada inteira daquele endereço
espera. Conta as contas, e não os erros: a troca de turno de uma casa, que sai para a
internet por um endereço só, erra sempre nas mesmas poucas contas. A senha atual da troca
e da reautenticação soma na trava da conta. O servidor escuta só em `127.0.0.1` (`HOST`),
e atrás do Caddy o endereço de quem entra só existe com `TRUST_PROXY=loopback`, que o
instalador cobra; sem ele, todo mundo chega como o próprio servidor, e o próprio servidor
não trava, para um engano na instalação não travar as oito casas. Só inteiro maior que
zero vale nesses três números: vazio ou mal escrito usa o padrão.

### 12.2 Os dois acervos que vivem fora do banco

O banco **não** guarda os arquivos. São dois lugares, e o backup precisa dos
dois:

- **`ARQUIVOS_DIR`** — os objetos do dossiê do acolhido: certidão, foto, laudo,
  comprovante;
- **`ARQUIVO_DRIVE_DIR`** — as cópias documentais arquivadas.

*Até 02/09 o segundo se chamava `ARQUIVO_DIR`, uma letra de diferença do
primeiro. Quem configurasse um acreditando ter configurado os dois perderia
metade do acervo no primeiro backup — e descobriria isso no dia em que
precisasse restaurar, que é o pior dia possível para descobrir qualquer coisa.*

Perder um dos dois é perder documento de criança **sem que o banco acuse nada**:
ele continua dizendo que o arquivo existe.

**Quanto espaço as fotos pedem** (estimativa da fase 209, pedido de 12/10: *"oito casas
durante dez anos"*). A foto sai do aparelho reduzida, por volta de 500 KB (fase 175), e
leva junto uma miniatura de uns 25 KB, que é o que o álbum lista. Com dez fotos por
semana em cada casa, as oito casas guardam umas 4.200 fotos por ano: **cerca de 2,2 GB
por ano, uns 22 GB em dez anos**, mais o dossiê. No banco fica só a linha de cada foto
(alguns megabytes no total). É disco comum, e o que pesa é o **backup**: o
`ARQUIVOS_DIR` entra inteiro nele, e a cópia fora da máquina precisa caber esse
crescimento. Vídeo não entra no álbum: um minuto de vídeo de celular pesa como cem fotos.

### 12.3 Subir o sistema — e provar que ele sobe

```bash
npm run ensaio:producao
```

Constrói, cria um banco virgem, aplica as 352 migrações **pelo binário
compilado**, sobe o serviço e confere `/health`. Não publica nada e não toca no
banco de trabalho.

*Este ensaio existe porque o projeto passou 62 fases sem nunca rodar compilado, e
a primeira rodada encontrou duas coisas que teriam quebrado a implantação: o
`dist/` saía com **zero migrações** (os `.sql` vivem em `src/modules/…`, e o
`tsc` não copia `.sql`), e a migração dependia de `tsx`, que é dependência de
desenvolvimento. Quem implantasse só o `dist/` subiria o serviço, veria
`/health` responder "ok" e descobriria o banco vazio — o `/health` responde ok
porque o banco EXISTE; ele não sabe se as tabelas estão lá.*

A ordem na implantação:

```bash
npm ci                       # na raiz — é um workspace
npm run build -w backend     # compila e copia migrações e timbre
npm run build -w frontend    # o PWA
DATABASE_URL=…  npm run migrate:prod -w backend
DATABASE_APP_URL=… node backend/dist/main.js
```

`DATABASE_URL` é do **dono** do banco (migra); `DATABASE_APP_URL` é da
**aplicação** (`rede_app`, sem superusuário, com o RLS valendo).

**Trocar os dois desliga o RLS.** Desde a fase 64 o serviço confere isso ao subir
e **recusa arrancar**, dizendo qual variável está trocada, no log, antes de
aceitar qualquer requisição.

**Atualizar um sistema que já está no ar** (fase 393): reiniciar o serviço não corta quem está
gravando, porque ele termina o que recebeu antes de fechar (até vinte segundos). A tela aberta nos
aparelhos percebe a versão nova em até meia hora, ou ao voltar para ela, e pergunta: ninguém perde o que
está escrevendo. O `npm run ensaio:cabecalhos` com `ENSAIO_SO_VERSAO=1` prova o aviso e a compressão.
Desde a fase 395 a entrada desce primeiro e as telas vêm atrás; o `npm run ensaio:entrada -w frontend`
mede a abertura com sinal fraco e prova que tudo abre sem internet depois de guardado no aparelho.

### 12.4 Backup

```bash
bash scripts/backup.sh /var/backups/rede-acolher
```

Salva o banco (formato `custom`), os dois acervos, e um `SOMAS.txt` com o sha256
de cada arquivo. Rode por `cron`, diariamente, **fora do horário de troca de
turno**. Retenção padrão de 30 dias (`BACKUP_RETER_DIAS`).

**O que o backup NÃO leva, de propósito: a `CREDENTIAL_KEY`.** A intuição erra
nas duas direções:

- **sem a chave**, o backup restaura o cofre como bytes ilegíveis — as
  credenciais morrem com a chave, não com o servidor;
- **com a chave guardada junto**, o backup restaura o cofre **aberto** para quem
  encontrar a cópia. Uma pasta de backup extraviada passa a valer as senhas de
  gov.br e INSS de vinte crianças.

A chave vive em outro lugar, com outro dono, e quem responde por ela é a
Fundação. **Escreva onde ela está antes de precisar dela.**

### 12.4.1 Nada se perde no servidor do Pão (fases 219 e 220)

**Decisão da Fundação em 14/10:** *"não quero perder nada, tudo tem que ficar salvo; o Pão
tem um servidor próprio, e depois que o sistema estiver pronto colocamos lá."* O backup da
madrugada (§12.4) sozinho não cumpre isso: um disco que queima às 18h leva o dia inteiro de
plantão. No servidor do Pão, o banco e os arquivos ficam em **quatro camadas**, cada uma para
um tipo de perda:

| Camada | O que protege | Quanto se perde no pior caso | Como |
|---|---|---|---|
| **Dois discos espelhados** (RAID 1) | um disco que queima | nada | na compra ou montagem do servidor; o sistema não vê diferença |
| **Arquivo contínuo do banco** + **base semanal** | o servidor inteiro que para, ou algo apagado por engano | no máximo um minuto de banco | `postgresql-do-servidor.conf`, `arquivar-wal.sh`, `base-do-banco.sh` |
| **Cópia das fotos e documentos** | o servidor inteiro que para | no máximo cinco minutos de fotos | `copiar-arquivos.sh` |
| **Cópia fora do prédio** | incêndio, roubo, enchente | o intervalo da cópia | a pasta do segundo disco copiada, cifrada, para outro lugar (a decidir, PARA-A-REUNIAO §4.25) |

E dentro do sistema, o que já vale em qualquer servidor: toda gravação confirmada na tela já
está no disco do banco (`synchronous_commit = on`), e **a foto ou o documento enviado também**
(desde a 220 o arquivo é forçado ao disco antes de o registro existir; antes, uma queda de
energia logo depois do *salvo* podia levar a foto).

**A instalação, passo a passo** (as pastas supõem o segundo disco em `/var/lib/rede-acolher`):

1. Ao criar o banco, `initdb --data-checksums` (ou `pg_checksums --enable` com o banco parado):
   o Postgres passa a recusar um bloco corrompido pelo disco em vez de devolver dado errado.
2. Acrescente ao `postgresql.conf` o `scripts/postgresql-do-servidor.conf` e reinicie. Cada
   trecho do diário do banco passa a ir para `/var/lib/rede-acolher/wal`, no máximo um minuto
   depois. O `arquivar-wal.sh` nunca sobrescreve um trecho com conteúdo diferente e só dá o
   nome final depois de o trecho estar no disco; se ele falhar, o Postgres guarda o trecho e
   tenta de novo.
3. Crie o papel da cópia: `CREATE ROLE rede_copia LOGIN REPLICATION PASSWORD '…'` e uma
   linha `replication` no `pg_hba.conf` só para `127.0.0.1`.
4. As linhas do cron, além das do §12.7:
   ```
   # a base do banco, domingo às 3h30, conferida contra o manifesto
   30 3 * * 0  cd /opt/rede-acolher && BASE_DATABASE_URL=postgres://rede_copia@127.0.0.1/rede_acolher DATABASE_URL=… bash scripts/base-do-banco.sh
   # as fotos e documentos, de cinco em cinco minutos
   */5 * * * *  cd /opt/rede-acolher && DATABASE_URL=… bash scripts/copiar-arquivos.sh
   ```
5. Rode `npm run ensaio:ponto-no-tempo` no servidor, uma vez antes de abrir para a casa e
   depois uma vez por mês. Ele sobe um banco descartável com tudo isso ligado, grava, tira a
   base, marca um minuto, grava mais, **apaga a pasta do banco como um disco que queima** e
   restaura duas vezes: até o minuto marcado (voltam exatamente as 200 linhas de até ali) e até
   o fim (voltam as 300). Confere também que o arquivamento recusa sobrescrever e que a cópia
   das fotos só acrescenta. Rodou nesta sessão, todas as conferências verdes.

**A restauração de verdade**, se um dia for preciso:
`bash scripts/restaurar-ponto-no-tempo.sh <pasta-da-base> <pasta-nova> ["AAAA-MM-DD HH:MM:SS"]`.
Sem a hora, volta até o último trecho guardado (o disco que queimou). Com a hora de Porto
Alegre, para nela (algo apagado por engano às 15h12: restaura-se até 15h11 numa pasta à parte,
confere-se, e só então se troca). Ela nunca escreve por cima de banco nenhum.

**O que a saúde da implantação mostra** (§12.10): o arquivo contínuo, lido do próprio Postgres
(*parado* quando a última tentativa falhou: enquanto falhar, o que muda fica só no disco
principal, e ele vai enchendo), a base semanal e a cópia das fotos, cada um com o prazo dele.

**O que já mora no código desde a 219, e vale em qualquer servidor:** a conexão da aplicação
tem limite de tempo (consulta, linha travada, transação parada e espera por conexão, nas
variáveis `BANCO_*`), e a espera que acaba volta como *"o que você fez NÃO foi salvo, tente de
novo"*; a migração guarda a soma de cada arquivo aplicado e para se um deles mudar; e duas
migrações ao mesmo tempo esperam uma pela outra. O `o-banco-com-as-duas-travas.e2e.spec.ts`
cobra.

### 12.5 Restauração — e a prova de que ela funciona

```bash
npm run ensaio:restauracao   # o ciclo inteiro num banco descartável
```

Faz o backup, cria um banco descartável, restaura, confere as contagens das
tabelas que importam, **compara as permissões do papel da aplicação com as da
origem e lê as casas como ele** (fase 290: até a 289 o banco restaurado não
abria para ninguém, e o ensaio passava porque contava como dono) e **abre o cofre
com a chave do ambiente**. Sai com código
1 se qualquer coisa não bater. Rode pelo menos uma vez por mês, e sempre depois
de mudar qualquer coisa no servidor.

**Um backup que nunca foi restaurado não é backup: é uma esperança guardada em
disco.**

A restauração de verdade pede o nome do banco de destino **escrito à mão** antes
de sobrescrever, e **o servidor de destino precisa ter o papel `rede_app`** (as
permissões vêm no backup e o citam pelo nome; sem ele a restauração para antes de
começar). Num servidor novo, crie-o antes, com a senha que está na `DATABASE_APP_URL`:

```sql
CREATE ROLE rede_app LOGIN PASSWORD '<a senha do DATABASE_APP_URL>' NOSUPERUSER NOBYPASSRLS;
```

Restaure conectado como o **mesmo dono** da origem, um papel chamado `rede_admin` (o `--no-owner` dá os objetos a
quem restaura, e as funções `SECURITY DEFINER` passam a rodar como ele). No fim, a
restauração compara o destino com a lista do que protege o banco que o backup
guardou (`PERMISSOES.txt`) e reprova se for diferente. Nunca reaplique as
permissões à mão depois de restaurar: um GRANT em todas as tabelas desfaz as travas
das fases 288 e 289 sem aviso.

```bash
bash scripts/restaurar.sh /var/backups/rede-acolher/2026-09-02-0345 <URL-destino>
```

*O que o ensaio ensinou: a primeira lista de tabelas a conferir tinha dois nomes
que **nunca existiram**. O conferidor respondia "erro" nos dois lados, e dois
erros iguais se leem como acordo — a conferência passava sem conferir nada. E a
conferência do cofre foi provada **falhando**, com uma chave errada: um
conferidor que só foi visto dizendo "sim" não foi visto.*

### 12.6 As duas fontes de hora

Duas fontes de hora: o servidor e o banco. As migrações usam `app_hoje()`
justamente para não dependerem do relógio de quem executa — mas o serviço também
formata datas, e uma diferença de minutos aparece disfarçada de qualquer outra
coisa: dose "atrasada" que não está, plantão noturno que cai no dia errado, ATA
que abre duas vezes.

Isto foi medido: com o relógio do processo adiantado em relação ao do banco,
atravessando a meia-noite, **dezessete testes, em cinco suítes, caem** — `app_hoje()` no SQL
responde um dia e `hojeNaInstituicao()` no TypeScript responde outro. Não é
defeito do código; é requisito de implantação. Os números vão por extenso de propósito: escritos em algarismo, o conferidor os lê como afirmação sobre o tamanho da suíte — e está certo em ser burro. Fica escrito porque a falha,
quando vier, vai parecer qualquer outra coisa.

Ative NTP nos dois. Se só um puder ser confiável, que seja o **banco**.

### 12.7 O relógio — o que roda sozinho, e que não existia

*Não confundir com a §12.6, que é sobre as duas fontes de HORA. Esta é sobre
quem CHAMA o que roda sozinho.*

Seis rotas de máquina existem desde as primeiras fases, cada uma com o motivo
escrito de não ter tela: "roda por relógio, e não por alguém apertando um
botão". **Até a fase 103 não havia relógio.** Nenhum cron, nenhum script,
ninguém as chamava — nem em desenvolvimento, nem no roteiro de implantação.

No dia em que o piloto começasse, a Casa 03 abriria o sistema e encontraria o
dia **vazio**: sem as doses geradas a partir das prescrições assinadas, sem as
atividades da rotina, sem escalonamento de dose atrasada, sem aviso de
aniversário. Tudo funcionando, e nada acontecendo. *Nenhum teste pegava: cada
rota tem a sua suíte, e todas passam — chamadas pelo teste.*

**Como funciona agora:** `npm run relogio:prod` (o `dist/relogio.js`, compilado),
no servidor, uma vez ao dia. O `npm run relogio` é o de desenvolvimento, por
`tsx`, e não existe num servidor instalado sem as dependências de desenvolvimento:
a linha do cron chamava ele até a fase 179, e o `ensaio:producao` hoje roda o
relógio como o cron o chama. Ele roda as sete rotinas em todas as casas que a conta alcança, registra
`relogio.dia` na auditoria com o número de casas e de falhas, e sai com código
1 se alguma falhar. Uma casa que falha **não derruba as outras** — numa
instituição de oito, parar na segunda deixaria seis sem o dia gerado.

**Não é uma rota HTTP, e isso é decisão.** Uma rota exigiria guardar no
`crontab` uma credencial com alcance nas oito casas, capaz de gerar dose e
disparar aviso. Rodando no servidor, como o migrador, não há credencial: quem
consegue executar já está dentro.

**O que a Fundação precisa decidir antes do piloto:**

| # | Pergunta | Por que importa |
|---|---|---|
| 1 | **Qual conta é a do relógio** (`RELOGIO_USER_EMAIL`) | Tudo o que ele gera fica na auditoria com esse nome. **Não deve ser a conta de uma pessoa:** quem ler seis meses depois precisa distinguir "o sistema gerou" de "a enfermeira gerou". O sugerido é uma conta de serviço, com alcance nas oito casas |
| 2 | **Que horas** | O exemplo em `scripts/relogio.crontab` usa 05h00, com o motivo escrito: a virada do dia é o pior horário — equipe da noite trabalhando, backup rodando, ninguém acordado para ver um erro. Às 5h o plantão noturno ainda percebe se algo não veio |
| 3 | **Quem olha quando falha** | O comando sai com código 1 e o cron manda e-mail, se estiver configurado. Sem alguém para ler, o dia incompleto só aparece quando a casa disser que "o remédio sumiu da tela" |

**A segunda linha do cron** (fase 180) é o `npm run fim-do-plantao:prod`, de dez
em dez minutos: meia hora antes do fim de cada turno, avisa quem da escala não
assinou a passagem, e o líder do turno, uma vez por turno. Usa a mesma conta do
relógio, e o `ensaio:producao` a roda compilada.

**Confira o fuso da máquina.** O exemplo traz `CRON_TZ=America/Sao_Paulo`: num
servidor em UTC, 05h00 são 02h00 em Porto Alegre e o dia gerado é o errado.

### 12.8 O SMTP institucional

O `MailGateway` tem três modos (`EMAIL_MODO`). O padrão escreve numa **caixa
local** (`EMAIL_DIR`); o `smtp` **envia de verdade** (fase 179), com STARTTLS
exigido por padrão (`SMTP_EXIGIR_TLS`) e recusa em português (503) quando o
servidor não responde ou falta o remetente, provado contra um servidor de captura
em `o-envio-por-smtp.e2e.spec.ts`: o link que chega na caixa abre a conta, e o log
não leva o link nem a senha do SMTP. O padrão continua sendo a caixa local, de
propósito: um envio real ligado durante o desenvolvimento é exatamente
o caminho pelo qual um convite de teste chega na caixa de alguém da Fundação.
Trocar por envio real não muda nada em `InviteService` — o contrato é enviar.

**A mensagem vai em texto e com apresentação** (fase 317). O texto é o de sempre; ao
lado, a mesma mensagem em HTML (`mensagem-do-email.ts`), com o logo da Fundação dentro
da própria mensagem (`cid:`, `logo-do-email.ts`: é o `logo.png` da tela, e trocou lá,
roda o `node scripts/logo-do-email.mjs`), o botão, a validade em destaque e o endereço
por extenso. Nada é buscado de fora, não há script nem rastreio, e o nome de quem
recebe entra escapado. No modo arquivo, a última mensagem fica em
`EMAIL_DIR/ultima-mensagem.html`, para abrir e ver. **Não provado:** um Gmail e um
Outlook de verdade, onde o logo pode aparecer também como anexo.

**O mesmo caminho leva o *esqueci minha senha*** (fase 188): o link vai ao e-mail
CADASTRADO, vale uma hora e serve uma vez, e a resposta da tela é a mesma para
e-mail cadastrado ou não. Sem o SMTP ligado, quem esqueceu a senha não recebe
nada: até lá, quem administra a conta redefine pela Equipe, como antes.

**Regra que não se negocia:** o log registra que um e-mail saiu, para quem e por
quê — **nunca o corpo, nunca o link, nunca o token**. Token é credencial.

**O que precisamos saber:**

| # | Pergunta | Por que importa |
|---|---|---|
| 1 | Qual o **provedor de e-mail** do `paodospobres.com.br`? | define host, porta e autenticação |
| 2 | Qual o **endereço remetente**? | precisa existir como conta ou alias, e não pode ser a conta pessoal de ninguém |
| 3 | **Quem administra o DNS**? | SPF e DKIM se configuram lá; sem eles o convite cai em spam |
| 4 | **Onde o sistema vai rodar**, e qual o IP de saída? | alguns provedores exigem liberar o IP, e o link precisa de endereço acessível |
| 5 | A equipe abre o e-mail no **celular** ou só no computador? | se for só no computador, o primeiro acesso acontece lá — muda o roteiro do piloto |
| 6 | Existe **política de retenção** de e-mail enviado? | o convite é uma porta; não deve ficar arquivado para sempre |

**No domínio, antes do primeiro envio:** SPF (autoriza o servidor de saída),
DKIM (assina a mensagem — num sistema cujo e-mail contém link de acesso, isso
não é higiene, é segurança) e DMARC (comece em `p=none` e endureça depois de uma
semana lendo os relatórios).

**Decidido em 14/11 pelo dono do projeto** (fase 321): o domínio `paodospobres.com.br` é do Google
(Gmail), e **no piloto o convite e o esqueci saem da conta do próprio dono do projeto**, no domínio da
Fundação, pela senha de app. Fica anotado o custo da escolha, que é a pergunta 2 acima: os e-mails
saem com o nome dele e dependem da conta dele, e trocar por uma conta só do sistema depois é mudar
duas linhas do `.env` (`SMTP_USER` e `EMAIL_REMETENTE`) e gerar outra senha de app. **O que se faz na
máquina do 1.0**, e só quando o dono pedir:

1. na conta Google que envia, ligar a verificação em duas etapas e criar a senha de app (em
   *Conta Google → Segurança → Senhas de app*); se a opção não aparecer, quem administra o Google do
   Pão precisa permitir senhas de app;
2. no `.env` do servidor: `EMAIL_MODO=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`,
   `SMTP_USER` com o endereço da conta, `SMTP_PASS` com a senha de app **sem os espaços**,
   `EMAIL_REMETENTE=Rede Acolher <o mesmo endereço>` e `APP_BASE_URL` com o https do sistema. **O
   remetente é o mesmo endereço da conta**: o Gmail troca o remetente pela conta que entrou quando o
   endereço é outro, salvo se ele estiver em *Enviar e-mail como*; o `instalar.sh` avisa a diferença
   e recusa a senha vazia ou a do exemplo;
3. a ordem do teste é a de baixo: um envio para a caixa do dono, o esqueci do Marcelo com ele ao lado,
   e só depois os convites.

**O que já se viu num Gmail de verdade** (14/11): o e-mail do esqueci, montado pela mesma
`mensagem-do-email.ts`, com nome fictício e link que não abre, foi mandado pela conta do dono para a
caixa dele, pelo conector do Gmail desta sessão (não pelo SMTP do servidor, que esta sessão não
alcança). Como ele apareceu (o logo, o botão, a caixa de spam, o celular) é o dono quem diz.

**Variáveis:** `EMAIL_MODO=smtp`, `SMTP_HOST`, `SMTP_PORT` (587 com STARTTLS),
`SMTP_USER`, `SMTP_PASS` (**senha de aplicativo**, não a senha da conta),
`EMAIL_REMETENTE`, `SMTP_EXIGIR_TLS` (só `nao` num servidor de captura) e
`APP_BASE_URL` (https; o endereço do link do convite).

**Como validar sem incomodar ninguém**, nesta ordem e só depois da autorização:
caixa local → servidor de captura na rede interna (Mailpit/MailHog) → **um**
envio real para **uma** caixa de teste da própria Fundação → o primeiro convite
de verdade, para uma pessoa, com ela ao lado.

⚠️ **Nunca rodar um teste de envio com a lista real da equipe.** Quarenta
convites disparados por engano derrubam as sessões de quarenta pessoas e
embaralham as senhas de todas — no meio de um turno.

### 12.9 A porta para a internet

A tela e a API saem pelo **mesmo endereço**, atrás de um proxy que fala HTTPS: o
PWA (`frontend/dist`) como arquivo estático, e `/api/` repassado ao serviço, que
escuta só na própria máquina. Desde a fase 179 o serviço, por conta própria:

- responde a toda requisição com `Cache-Control: no-store` (o dossiê não sobra no
  cache do computador da sala), `X-Frame-Options: DENY`, `nosniff`,
  `Referrer-Policy: no-referrer` e uma CSP fechada, e sem `X-Powered-By`;
- manda HSTS quando o pedido chegou por HTTPS;
- recusa CORS de qualquer origem que não esteja em `CORS_ORIGIN` (vazio, o
  padrão, é nenhuma: a tela está no mesmo endereço e não precisa);
- aceita corpo de até 25 MB, o maior anexo (15 MB) em base64 com folga;
- confia no `X-Forwarded-For` só com `TRUST_PROXY` (atrás do Caddy da mesma máquina, `loopback`; desde a 291 o servidor escuta só em `127.0.0.1`).

O que é do proxy: o certificado, o redirecionamento de HTTP para HTTPS, e **o
mesmo limite de corpo** (sem ele o proxy recusa a foto antes de o serviço ver).
O exemplo, com Caddy, que busca e renova o certificado sozinho:

```
rede.paodospobres.com.br {
    request_body {
        max_size 30MB
    }
    handle /api/* {
        reverse_proxy 127.0.0.1:3000
    }
    handle {
        root * /opt/rede-acolher/frontend/dist
        try_files {path} /index.html
        file_server
    }
}
```

**Desde a fase 295, o proxy manda também os cabeçalhos da TELA** (o bloco
`cabecalhos_da_tela` do `scripts/servidor/Caddyfile`, que é o arquivo a copiar; o
exemplo acima é o esqueleto): CSP, HSTS, `frame-ancestors`, `Permissions-Policy`; o
cache certo (o arquivo da versão por um ano, a página conferida a cada abertura); e
**corpo de até 64 KB na entrada e em todo pedido sem sessão**, para ninguém fazer o
serviço ler 25 MB antes de saber quem é. Mudou o Caddyfile, rode o
`npm run ensaio:cabecalhos -w frontend` com o servidor no ar e a tela construída: ele
sobe o Caddy com o arquivo do repositório e percorre as telas, a câmera, a leitura do
papel e o PDF. O `instalar.sh` valida o arquivo no Caddy da máquina; **com nginx, os
cabeçalhos da tela não existem** até alguém copiar o bloco. **O HSTS vale para o nome
do sistema e os nomes abaixo dele**: se o endereço virar o domínio inteiro da
Fundação, tire o `includeSubDomains`, e nunca use `preload`. **O limite de pedidos
por volume não está no Caddy do pacote** (pede um Caddy compilado com módulo de
terceiros): é da TI, com o fail2ban sobre o log do Caddy ou o `hashlimit` do
nftables na porta 443; ligando o log, o filtro de consulta apaga o `convite` da URL.

Com nginx, o equivalente pede `client_max_body_size 30m;`, o
`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` e o
`proxy_set_header X-Forwarded-Proto $scheme;`. **O `PORT` do serviço não se abre no
firewall**: quem chega de fora chega pelo proxy. A suíte que cobra o lado do
serviço é a `a-porta-para-a-internet.e2e.spec.ts`; a escolha do endereço, do
certificado e de onde roda é do §12.8, pergunta 4.

### 12.10 A saúde da implantação — o que roda sozinho, à vista

Desde a fase 185, o relógio das 5h, o aviso de meia hora antes do fim do plantão,
o e-mail, o `backup.sh` e o `restaurar.sh --ensaio` **anotam como terminaram**
(`implantacao_evento`, só metadado), e a tela **Saúde da implantação**, no grupo
*Sistema*, mostra cada um como *em dia*, *atenção* ou *parado*, com a frase do que
fazer, junto da fila do Drive. Quem vê: Gestor Geral e Coordenação Geral
(decisão de 05/10). Os prazos: relógio e backup, 26 horas; o aviso de meia hora,
25 minutos (atenção até 2 horas); a restauração conferida, 35 dias; a fila do
Drive, um dia de espera ou qualquer falha.

**O que isto pede da implantação:** nada além do que já está aqui. O `backup.sh`
anota pela mesma `DATABASE_URL` que usa para o dump; o ensaio de restauração anota
no banco de trabalho e o backup descartável dele não se passa pelo da casa. **O que
o painel não faz:** avisar sozinho. Ele mostra quando alguém abre; o `MAILTO` do
cron (§12.7) continua sendo o aviso de quem cuida do servidor.

### 12.11 O aviso no celular

Desde a fase 189 os avisos do sino chegam ao celular de quem ligou o aviso na
Minha conta, mesmo com o sistema fechado, só com o título neutro (*Rede Acolher:
há um aviso para você na Casa 03*). **Desligado até a implantação fazer três
coisas:**

1. **Gerar as chaves uma vez** com `npm run push:chaves -w backend` e pôr as duas
   no ambiente (`PUSH_VAPID_PUBLICA`, `PUSH_VAPID_PRIVADA`), com o
   `PUSH_CONTATO` da TI. A privada é segredo, como a `CREDENTIAL_KEY`, e **não se
   troca**: chave nova desliga todos os aparelhos, e cada pessoa liga de novo.
2. **Servir o sistema em HTTPS** (§12.9). Sem HTTPS o navegador não oferece o
   aviso.
3. **Deixar o servidor falar com os serviços de push** pela internet:
   `fcm.googleapis.com` (Android e Chrome), `web.push.apple.com` (iPhone),
   `updates.push.services.mozilla.com` (Firefox) e `*.notify.windows.com` (Edge).
   Só esses: o servidor recusa ligar o aviso para qualquer outro endereço.

**No iPhone** o aviso só existe com o sistema aberto pelo ícone da tela de início
(no Safari, Compartilhar e Adicionar à Tela de Início), a partir do iOS 16.4. A
folha diz isso a quem estiver no navegador.

**A primeira conferência**, depois de ligado: uma pessoa da TI liga o aviso no
próprio celular, alguém cria um aviso para ela (uma pendência qualquer na casa de
teste), e ela confere que a tela bloqueada diz só o título neutro e que tocar nele
abre o sistema. **Isto não tem ensaio daqui**: o navegador do ensaio não tem
serviço de push, e a entrega só se confere com o servidor instalado e um
aparelho de verdade.

### 12.12 A Acolhe+AI

Desde a fase 192 a Acolhe+AI está em todas as telas, minimizada num botão no canto.
**Sem a chave ela funciona no modo guia**: explica as telas, leva até elas, lê a tela
em voz alta e anota sugestões de melhoria, sem mandar nada para fora do servidor. **Com
a chave** (`ANTHROPIC_API_KEY`, e `ACOLHE_AI_MODELO` se quiser outro modelo que não o
`claude-opus-5-5`), ela conversa com o modelo Claude.

**O que sai do servidor, e para onde:** o texto da conversa, o que ela leu para
responder (com o acesso de quem perguntou) e os arquivos que a pessoa anexou vão à
API da Anthropic. Nada da conversa fica guardado no servidor da Fundação nem no log;
a auditoria guarda só o uso (quantos turnos, que ferramentas, quantos tokens). **A
Fundação aprovou em 08/10**; o DPO deve ter o registro da decisão, a política de
retenção da Anthropic para a conta usada, e a orientação à equipe sobre o que não
dizer em voz alta (o microfone do navegador manda o áudio ao Google no Chrome).

**O que ela nunca faz, por construção:** ler o que o cargo de quem pergunta não lê
(toda leitura sai da tela da pessoa, pelas rotas de sempre), e gravar sem a pessoa
confirmar (a proposta é um cartão; a gravação sai no nome de quem confirmou, e a
auditoria anota *preparado com a assistente*).

**Relatório pela voz (fase 195).** Todo campo de texto longo tem o microfone, e a Acolhe+AI
organiza o que a pessoa falou num rascunho que ela edita, aprova, completa e leva à tela. O
ditado usa o reconhecimento do navegador: **no Chrome, o áudio vai ao Google**, o que entra no
registro do DPO junto com a decisão da 192. O aviso do primeiro uso diz isso.

**Dentro dos registros (fase 196).** O modo guia acha a criança nomeada no pedido, entre as da
casa aberta, e abre o perfil e o formulário dele. Para chegar a um formulário ela passa por
entrada e por aba, e só aperta o que a tela marcou: `data-acolhe-abre` (abre um formulário) e
`data-acolhe-entra` (entra num registro), as duas conferidas pelo mesmo teste, que exige que o
clique só mude estado. Botão de entrar que lia a API no clique passa a ler num efeito.

**Mexer na tela (fase 193).** Com a licença da pessoa, pedida uma vez por conversa e
anotada na auditoria, ela abre o formulário e escreve nos campos à vista, e o que ela
escreveu fica marcado até a pessoa mexer. Ela nunca salva: só aperta botão marcado como
de abrir (`data-acolhe-abre`) ou aba, e nunca vê campo de senha nem de arquivo. **Contas e
tabelas:** a conta sai de uma calculadora exata, à vista da pessoa, e a tabela baixa como
planilha; baixar fica na auditoria como exportação.

**Uma conversa que só cresce (fase 223).** O raciocínio do modelo vale só na conversa exata
em que nasceu. Por isso as instruções mandadas ao modelo são fixas durante a conversa (o guia,
quem conversa e as telas do cargo), e o que muda, a hora, o turno, a tela, a casa e a voz,
vai numa nota que a tela escreve no começo de cada pergunta (`assistente/momento.ts`). A tela
nunca edita o que já mandou: a pergunta que deu erro sai inteira, e a conversa longa recomeça
de um resumo, sem as fotos. Se algo mudar mesmo assim, o raciocínio que não vale é tirado e a
conversa segue; a auditoria conta quantos saíram (`raciocinioTirado`), e **número acima de zero
é defeito a procurar**. Quem mexer no `acolhe.tsx` não muda mensagem antiga da conversa, e
quem mexer no servidor não põe nas instruções nada que mude no meio dela.

**No computador do Pão (fases 239 a 241 e 247).** Com `ACOLHE_AI_MOTOR=local`, `ACOLHE_AI_LOCAL_URL`
(o endereço do computador, terminado em `/v1`) e `ACOLHE_AI_LOCAL_MODELO`, a conversa não sai da rede
da Fundação e ninguém paga por pergunta. O `bash scripts/instalar.sh` confere as três e pergunta à
máquina se ela responde e se tem o modelo; depois, `npm run prova-do-modelo -w backend` mede o modelo
com as frases do plantão. Sem o endereço ou sem o modelo, a Acolhe+AI fica no modo guia, e a
conferência reprova para isso não passar despercebido.

**Custo:** cada pergunta é uma ou mais chamadas ao modelo; há um teto de trinta por
pessoa a cada cinco minutos. A conversa anterior é lida do cache, que custa um décimo. A conta da Anthropic deve ter limite de gasto mensal.

**A primeira conferência**, ligada a chave: alguém da coordenação pergunta *"quem está
na casa hoje?"* e *"me leva para a escala"*, anexa uma foto de receita fictícia e
confere a proposta de guardar no dossiê; pede *"marca uma consulta amanhã às 14h"* e
confere que ela pede licença, abre a Agenda, preenche e para antes de salvar; pede o total
das notas do mês e confere a conta com a tela da Saúde; depois das 20h pergunta *"a dose
das 20h já passou?"* e confere que ela usa a hora certa; e um educador pergunta por algo que o cargo
dele não vê, para conferir que ela diz que não alcança. **Isto não tem ensaio daqui
com o modelo de verdade**: a suíte usa um modelo de mentira que devolve respostas
roteirizadas. Desde a fase 224, a simulação da casa abre a corrente inteira (a tela, o
servidor e um modelo de mentira local) e confere o que chega ao modelo, a leitura pela
sessão de quem pergunta e a auditoria; o que ela não prova é o que o modelo de verdade
responde.

---

### 12.13 O que derruba o sistema, e o que o segura (fase 404)

| O que pode acontecer | O que segura hoje | O que ainda depende de alguém |
|---|---|---|
| O serviço cai | o systemd o sobe em cinco segundos | |
| O serviço fica de pé sem responder | `scripts/vigia.sh`, de minuto em minuto: na terceira falha seguida reinicia, no máximo uma vez a cada quinze minutos | o e-mail da TI no `rede-acolher-vigia.cron` |
| Muita gente ao mesmo tempo | medido na 404: 160 pessoas entrando juntas em até 3,6 segundos, 80 gravações juntas em 0,15 segundo | |
| Muitas fotos grandes juntas | o teto de memória do serviço: cai só ele, nunca o banco | uma máquina com 8 GB ou mais |
| O disco enche | *O espaço em disco* na Saúde da implantação (atenção abaixo de 15%, parado abaixo de 5%), e os logs que giram | alguém abrir a tela toda semana |
| O banco reinicia | a conexão perdida não derruba o serviço (fase 194) | |
| A atualização no meio do plantão | o serviço termina o que recebeu (fase 393), e a tela avisa a versão nova | atualizar fora da troca de turno |
| A internet da casa cai | a chamada, a passagem, a linha da ATA e a ocorrência ficam no aparelho e sobem depois | a folha de remédio de papel |
| **A máquina, a energia ou a internet do Pão cai** | **nada dentro do sistema avisa: ele cai junto** | um aviso de fora: um serviço que abra `https://…/api/v1/health` de minuto em minuto e mande mensagem à TI; e o no-break |

**O que protege por dentro, desde a revisão de 23/12:** o corpo grande só é lido de quem entrou,
e o comprimido nunca; a página de PDF tem teto; em produção (`NODE_ENV=production`, no serviço)
o servidor recusa subir sem `SESSION_PEPPER` e `CREDENTIAL_KEY` próprias; o serviço não recebe a
senha do dono do banco; o `.env` fica `640`, do root e do grupo `rede-acolher`; a pasta
`/opt/rede-acolher` é do root; e toda cópia nasce fechada (`umask 077`). O `instalar.sh` confere.

**O que só alguém de fora dá:** o aviso externo de queda, o no-break, a cópia cifrada fora do
prédio, o limite de pedidos por endereço no proxy, a aprovação de quem manda código pelo GitHub
e um teste de invasão feito por terceiro antes de abrir para as oito casas (PARA-A-REUNIAO, A20).

A regra que nasceu da medida: **quem segura uma conexão com o banco não pede outra**. São dez
para o sistema inteiro, e treze lugares pediam a segunda para anotar a auditoria: com vinte
pessoas gravando juntas, tudo parava por quinze segundos. A suíte reprova o próximo
(`test/setup/uma-conexao-so.ts`).

## 13. O PILOTO DA CASA 03

O piloto não é "ligar o sistema na casa". É descobrir, **com uma casa só e com o
papel ainda funcionando ao lado**, o que o sistema errou — e ter tempo de
corrigir antes que oito casas dependam dele.

**O que já está pronto:** tudo do §8. **O que falta é o §11** — e o retorno do
roteiro.

### 13.1 Preparação — antes de qualquer acesso da equipe

| # | O que | Quem | Pré-condição |
|---|---|---|---|
| 1 | Confirmar códigos e nomes reais das oito unidades | Gestor Geral | AI1–AI4 / ARM1–ARM4 são preliminares |
| 2 | Cadastrar a equipe real da Casa 03 por setor | Coordenação | e-mails institucionais individuais criados, e o SMTP de pé (§12.7) |
| 3 | **Montar a escala 12x36 vigente** | Coordenação | a tela existe; falta o conteúdo. Sem ela, as pendências de passagem caem no vínculo da casa e o aviso de "fora da escala" não funciona. **É pré-requisito, não enfeite** |
| 4 | Conferir o limite de vagas da casa | Coordenação | 20 é o padrão; alterar exige motivo registrado |
| 5 | Definir a chave do cofre (`CREDENTIAL_KEY`) | TI | fora do código, no ambiente |
| 6 | Conta institucional aprovada para o Drive | TI + Gestor Geral | pasta compartilhada com as áreas separadas |
| 7 | Backup agendado e **restauração ensaiada uma vez** | TI | `npm run ensaio:restauracao` (§12.5) |

**Nada de dado real entra antes do item 5.** Um cofre de acessos sem chave
própria é um cofre com a fechadura do fabricante.

### 13.2 A migração dos vinte perfis

Feita **pela equipe técnica, pelo sistema** — não por importação de planilha. A
razão é operacional, não técnica: o cadastro completo tem campos que a planilha
atual não tem (motivo judicial estruturado, guia, referência familiar
autorizada, cuidados essenciais), e preenchê-los uma vez, lendo o prontuário, é
o que transforma a migração em **revisão de dados**.

Vinte cadastros, dois por dia, é uma semana e meia — e é a semana em que a
equipe aprende o sistema com as crianças que ela conhece.

Ordem por acolhido: cadastro completo (identificação, acolhimento, judicial) →
saúde (alergias, condições, restrições) → prescrições vigentes, conferidas com a
Enfermagem → escola e prontuário de educação → benefícios e acessos, pela
coordenação, com reautenticação → compromissos fixos na agenda.

**Ao fim de cada dia**, conferir na tela "os 20" se o que foi cadastrado bate com
o que a equipe sabe de cor. Divergência encontrada aqui é barata.

### 13.3 Treinamento — três encontros curtos

Não existe treinamento de sistema para quem trabalha em plantão de 12 horas.
Existe **treinamento de tarefa**: a pessoa faz o que ela já faz, na tela.

- **Educadores (1h, no início do plantão):** linha do tempo do dia, confirmar
  atividade, registrar exceção com justificativa, chamada, passagem individual
  no fim do turno, e o ⏮ turno anterior na ATA. Cada um faz a própria passagem.
- **Líder Diurno, técnica e coordenação (1h30):** agenda, ATA e fechamento com
  pendência, ocorrência, acompanhamentos, aprovações, transferência. Coordenação
  também: equipe, escala, limite da casa, benefícios e cofre.
- **Enfermagem (1h):** esquemas, grade de doses, confirmação, evolução com as
  duas assinaturas, triagem, Resumo de Saúde, e a **exceção por medicamento**.

Material: o próprio sistema, com dados fictícios. **Nada de apostila** — o que
não se aprende fazendo, não se lembra às 3h da manhã.

### 13.4 Operação em paralelo — quatro semanas

O papel continua. Não como plano B envergonhado: como **fonte de verdade** até a
última semana. Quem preenche os dois é a mesma pessoa, e é por isso que o
paralelo precisa ser curto.

| Semana | No sistema | No papel |
|---|---|---|
| 1 | linha do tempo, chamada, atividades | tudo o que já é papel hoje |
| 2 | + passagem individual e ATA | ATA em papel, para comparar |
| 3 | + medicação, ocorrência, agenda | folha de medicação em papel |
| 4 | tudo | papel só para conferência do dia |

**Ritual diário (10 minutos, no fim do turno diurno):** a coordenação compara a
ATA do sistema com a do papel e anota as diferenças. **A diferença é o dado mais
valioso do piloto inteiro** — cada uma é o sistema pedindo algo que a casa não
faz, ou deixando de perguntar algo que a casa faz.

### 13.5 O que decide se o piloto deu certo

Nenhum destes critérios é sobre "o sistema funcionou". Todos são sobre a casa.

| Critério | Como se mede | Meta |
|---|---|---|
| A passagem chega ao próximo turno | passagens assinadas / escalados no plantão | ≥ 90% na semana 4 |
| A ATA fecha no dia | ATAs fechadas no próprio dia | ≥ 90% |
| A medicação é confirmada na hora | doses confirmadas em até 30 min do horário | ≥ 95% |
| **O registro é mais rápido que o WhatsApp** | tempo medido, com cronômetro, em 5 passagens | ≤ 3 min por passagem |
| A equipe encontra o que procura | 5 tarefas cronometradas, sem ajuda | 4 de 5 sem travar |
| Nada se perde sem internet | operações offline aplicadas na reconexão | 100% |
| O documento chega ao Drive | itens verificados / itens fechados | ≥ 98% |

E um critério que não é número: **ao fim das quatro semanas, a equipe prefere o
sistema ao papel.** Se não preferir, o piloto não terminou — mesmo que todos os
números acima estejam verdes.

### 13.6 Os riscos, e o que fazer com cada um

**A equipe volta para o WhatsApp.** É o mais provável, e não se resolve com
proibição: se registrar aqui for mais lento, o aplicativo ganha. Medir o tempo
(critério 4) é o que transforma isso em problema visível na semana 1, e não em
fracasso silencioso na semana 4.

**A confirmação de dose exige sinal.** Desde 08/09 dose não se confirma offline
em aparelho nenhum, e a recusa vem na hora com a frase. Onde o sinal da casa for
ruim, isso vira fricção real num momento ruim. O piloto é onde se descobre se
dói — e a saída, se doer, é de rede, não de código.

**O paralelo cansa.** Preencher duas vezes gera resistência que parece rejeição
ao sistema. Por isso quatro semanas, com escopo crescente, e não "até
estabilizar".

**Cadastro incompleto vira débito.** O que entrar sem motivo judicial, sem
referência familiar ou sem cuidado essencial fica invisível — e reaparece na
primeira audiência. Conferência ao fim de cada dia de migração.

**A janela T-10/T+10 não está ligada** (§11.2). Ligá-la durante o piloto
bloquearia trabalho legítimo antes de alguém saber se a escala reflete a
realidade. Se for ligada, que comece **só observando**.

### 13.7 Expansão — depois, e só depois

Uma casa por vez, com duas semanas de intervalo, na ordem que a Fundação
escolher. Cada casa nova repete a preparação (equipe, escala, limite) e faz
**uma semana** de paralelo, não quatro: o que se aprende no piloto é justamente
o que encurta o resto.

A Casa 03 continua sendo a referência: mudança que der certo lá vale para as
outras; mudança pedida por uma casa só é conversa antes de virar código.

### O roteiro do Marcelo

`roteiro-marcelo.md` (e o `.docx` gerado dele) leva 56 tarefas do roteiro à Casa 03, cargo a
cargo — dez delas nasceram na fase 87, uma na 88 e uma na 89, para o roteiro alcançar as entregas de
09/09. **Ele ficou longo: aplique por cargo, e pare onde o tempo acabar.**
Como se aplica:

- **uma pessoa por vez**, com o protótipo aberto;
- **quem aplica não explica antes** — pede a tarefa e cala;
- o que interessa **não é a opinião sobre a tela; é onde a pessoa para**;
- anote três coisas por tarefa: achou? (sim / com ajuda / não), quanto tempo
  (10s / 30s / desistiu), e **a frase dela** — que é o dado mais valioso.
  *"Isso aqui é a passagem?" vale mais que "achei confuso".*

**O que não perguntar:** se ela "gostou" (vai dizer que sim); sugestão de layout
(peça a tarefa — onde ela parar é o layout falando); "achou fácil" (anote o que
ela fez e o tempo).

### O risco que decide o piloto

**A adoção sob carga real.** A comunicação operacional migra do WhatsApp para o
sistema — e a condição de sucesso não é técnica: **registrar aqui precisa ser
mais rápido do que digitar no aplicativo.** Se for mais lento, o WhatsApp volta
sem aviso. É isso que o piloto tem de medir.

---

## 14. COMO COMEÇAR UMA SESSÃO NOVA

**Desde 20/09/2026 o projeto mora num repositório git, aberto no Claude Code.**
O documento continua sendo este; o que mudou é que ele não viaja mais como
anexo, e o estado não é mais um zip — é o que o `git log` diz.

### No Claude Code (o caminho normal)

```bash
cd rede-acolher
claude
```

O `CLAUDE.md` da raiz é lido sozinho a cada sessão: ele tem as regras, o
preparo, o que se roda antes de entregar e o que nunca se faz. Não é um segundo
documento vivo — é um cartão de entrada, e aponta para cá.

**Na web, o ambiente já sobe pronto.** O `.claude/hooks/session-start.sh` roda
antes da sessão começar e deixa a máquina com dependências, PostgreSQL 16,
`faketime`, Chromium, o `fontes.css` gerado, e o banco migrado com a semente
FICTÍCIA — mais `DATABASE_URL`, `ARQUIVOS_DIR` e `ENSAIO_CHROMIUM` já na sessão.
Sete segundos em container aquecido. Ele não repete o trabalho: chama o mesmo
`scripts/preparar-ambiente.sh` que a pessoa roda na mão, porque dois lugares
dizendo a mesma coisa é como um deles fica errado. Ele só age no ambiente remoto
(`$CLAUDE_CODE_REMOTE`) — numa máquina da pessoa, quem decide subir banco é ela.

*Por que ele existe: o container é novo a cada sessão e cai inteiro no fim. Sem
o hook, a primeira coisa que qualquer sessão faz é descobrir, uma a uma, que
faltam dependências, que o PostgreSQL não é serviço, que o `faketime` não está
instalado e que o `fontes.css` não vem no repositório. A descoberta mais cara é
a do relógio, porque ela não falha: fica verde dizendo que passou onde nunca
esteve.*

Comece a sessão pedindo o que você quer. Se quiser dar o contexto de uma vez:

```
Leia o CLAUDE.md e o docs/REDE-ACOLHER.md antes de responder. Depois me diga em
até dez linhas o que você entendeu que falta, em ordem, e espere eu confirmar
antes de mexer em qualquer arquivo.

=== O QUE EU QUERO AGORA ===

[troque esta linha]
```

**O que muda em relação ao chat, e vale dizer em voz alta:**

- **`git status` responde "algum arquivo mudou?"** — a pergunta que em 20/09
  custou uma comparação arquivo por arquivo contra o zip, e que descobriu
  trabalho de outra conversa misturado ao repositório.
- **Trabalho começado vive em branch**, com autor e motivo, e não solto no
  disco.
- **O relógio é o de verdade.** A segunda rodada da suíte deixa de precisar de
  `faketime`: basta rodá-la depois das 21h. O `faketime` continua servindo para
  não esperar.
- **A suíte roda até o fim** — não há teto de cinco minutos por comando.
- **Uma sessão de cada vez sobre o mesmo repositório.** Duas conversas escrevendo
  no mesmo disco foi exatamente o acidente de 20/09.

### No chat (quando não houver máquina)

Anexe **este arquivo** e um zip do repositório, e diga que o estado é o do
`git log`. O bloco acima serve igual, trocando a primeira frase por "Anexei o
repositório e o documento único".

### As quatro cabeças, que não mudam com a ferramenta

```
Você é minha equipe digital no projeto REDE ACOLHER — plataforma interna de
gestão do acolhimento institucional da Fundação O Pão dos Pobres, em Porto
Alegre. 8 unidades, ~20 acolhidos cada, Casa 03 (código AI3) como piloto. O
contato na Fundação é o Marcelo Barbosa (mbarbosa@paodospobres.com.br), e é ele
quem abre e usa o protótipo.

Você atua com quatro cabeças ao mesmo tempo, e discorda de si mesmo quando elas
discordam:
- ENGENHEIRO SÊNIOR — corretude, isolamento, o que quebra em produção às 3h
- ANALISTA DE SISTEMAS — o dado certo, no lugar certo, com autoria e histórico
- COORDENADOR DE ACOLHIMENTO — a rotina real da casa, o plantão, a audiência
- PSICÓLOGO — o efeito do registro sobre a criança e sobre quem cuida dela
```

### A regra deste documento

**Ele é um só, e continua sendo um só.** Fase nova não cria arquivo novo: atualiza
a seção que mudou, e o §2 com os números saídos do código. Se alguma coisa
precisar virar história, ela vai para `docs/historico/` — não para um segundo
documento vivo.
