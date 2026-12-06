# Melhorias para ponderar (06/12/2026)

Pedido do dono em 06/12: *procure e pondere melhorias em todos os setores, lugares, cargos, métodos
de uso, facilitadores, robustez, telas e botões; procure o que não pensamos também; traga para
ponderarmos.*

**Nada daqui virou código.** Cada item diz o que é, por que importa, o que custa e o que precisa de
decisão. Conferi no código (busca nas migrações, no servidor e nas telas) se a coisa já existe, e na
pauta (PARA-A-REUNIAO §F) se já foi perguntada; quando já estava lá, digo o número. O que é
palpite, e não medida, está dito.

## As cinco que eu faria primeiro

1. **Quem não entra, na portaria das oito casas** (é o F19, parado desde a fase 160). Hoje a
   portaria só sabe quem PODE entrar. Com a portaria única para as oito casas (354), um porteiro que
   não conhece a família de uma casa não tem como saber que o pai tem medida protetiva. Proposta: na
   ficha do contato, a técnica ou a coordenação marca *não pode entrar* com a validade (sem o
   motivo); a portaria vê nome e foto e o sistema recusa a entrada e a espera. **Decisão:** do dono
   e do DPO (nome e foto de quem não é acolhido). **Custo:** uma fase.
2. **A folha da noite: telefones e o que fazer na emergência.** Não existe no código nada de
   contato de emergência, incêndio ou evacuação. Às 3h, o educador sozinho precisa do telefone do
   Conselho Tutelar de plantão, do SAMU, do sobreaviso da técnica e da coordenação, e do que fazer
   se faltar luz ou água. Proposta: uma folha por casa, mantida pela coordenação, à vista no Dia
   durante a noite e impressa para a parede. **Decisão:** quem mantém e o que entra. **Custo:**
   pequeno.
3. **A linha da ATA e a ocorrência guardadas sem sinal.** Hoje a fila sem internet guarda a
   chamada, a passagem, as atividades e a evolução de saúde (`sync/tipos-offline.ts`); a linha da
   ATA e a ocorrência dizem *NÃO foi salvo* (fase 267). É o que mais se escreve à noite, quando o
   sinal costuma falhar. A dose fica de fora, de propósito: guardar a dose sem sinal pode dar dose
   dobrada. **Decisão:** técnica (a ordem com que chegam e a ocorrência grave que avisa atrasada).
   **Custo:** uma fase.
4. **Os pertences da criança, na chegada e na saída.** Não existe. Roupa, celular, documento,
   brinquedo, dinheiro que veio com ela: lista com foto, assinada por quem recebeu, conferida na
   saída. Protege a criança (o que é dela volta com ela) e a equipe (acusação de sumiço). **Decisão:**
   se a casa quer, e quem registra. **Custo:** uma fase.
5. **O dinheiro e os benefícios da criança.** O Financeiro (343) é o gasto da casa; não existe nada
   do que é DA criança: benefício (BPC, pensão), mesada, poupança para a saída, o que ela ganhou no
   aprendiz. **Decisão:** do dono e do DPO; pode ser que o Pão faça isso fora. **Custo:** médio.

## O que não pensamos (não existe no código)

- **Manutenção da casa.** Conserto, vazamento, risco (a tomada solta no quarto das crianças). Hoje
  vira linha de ATA e se perde. Uma lista simples por casa, com quem pediu, a foto e quando foi
  resolvido, lida pela coordenação e pela Subgerência.
- **Depois da saída.** As orientações técnicas do acolhimento pedem acompanhar a criança que saiu
  por um tempo (a família que recebeu, a escola). Hoje a criança sai e o sistema para nela. Um
  acompanhamento de egresso, só da técnica, com prazo.
- **Irmãos em casas diferentes** (perto do F28). Os encontros entre eles, marcados entre as duas
  casas, com transporte. Hoje cada casa só vê a sua criança.
- **Ausência da equipe.** Férias, atestado e licença não existem na escala: a coordenação escala
  quem está fora e só descobre na substituição. Um período de afastamento que a escala respeita.
- **O cuidado com quem cuida.** Depois de uma ocorrência grave ou de uma contenção, quem estava
  precisa de uma conversa. Um registro de que a conversa aconteceu (sem conteúdo, sem nota), visto
  pela coordenação. **Precisa de cuidado:** não pode virar avaliação da pessoa.
- **A voz da criança.** Conferir se o PIA e os atendimentos guardam o que a própria criança disse
  que quer (achei menções, não conferi o formulário inteiro). Se não guardam, um campo *o que ela
  disse*, com as palavras dela.

## Por setor e por cargo

- **Portaria (depois da 354 e 355).**
  - O visitante que vem ver dois irmãos entra uma vez só, e não uma por criança.
  - A busca pelo documento, para o visitante que volta toda semana.
  - Você contou que há salas de visita e o pátio. O limite poderia ser por lugar e não só por hora
    (*sala 1 ocupada*). Ponderar depois do primeiro mês de uso.
- **Educador e líderes.**
  - **Troca rápida de pessoa no tablet da casa.** O tablet é de todos; hoje trocar é sair e entrar
    de novo. A tela travada já tem o *Não sou* (335). Ponderar um PIN curto por pessoa, só no
    aparelho da casa. É troca de segurança por agilidade, e passa pelo auditor.
  - **Os avisos de um turno, juntos.** *Palpite, não medi:* com os níveis que acumularam (equipe,
    técnica e coordenação, líder noturno, Subgerência), o sino de quem trabalha à noite pode estar
    cheio. Antes de mudar, medir na simulação quantos avisos cada cargo recebe por turno.
- **Enfermagem.** Continua aberto o F10 (corrigir o cadastro ou só a saúde).
- **Coordenação e Subgerência.**
  - Atalhos de teclado no computador. Quase não existem (busca: cinco lugares). Quem passa o dia no
    computador ganharia, por exemplo, `/` para buscar e `N` para novo registro.
  - Quando a coordenação muda o limite da portaria e a Subgerência muda de novo, vale o último. A
    tela já diz quem mudou e o motivo. Basta assim, ou a Subgerência precisa ser avisada?
- **Gestor Geral.** Um aviso de fora quando o servidor parar de madrugada. O painel da implantação
  (185) só se vê com o sistema aberto. *A conferir* se o instalador já manda e-mail à TI; não achei.

## Robustez

- **O texto longo que se perde.** *A conferir:* se a aba fecha ou o celular reinicia no meio de uma
  ATA longa, o texto se perde. A trava por tempo parado (335) guarda, mas o fechar da aba eu não
  conferi. Um rascunho no aparelho, apagado ao gravar.
- **A cópia completa de uma criança.** Para a transferência a outra instituição ou para o pedido do
  titular (LGPD), tudo de uma criança num pacote, com a finalidade. Hoje há a folha da saída (270),
  que é um resumo.
- **Os ensaios que não rodam sozinhos.** O `ensaio:cabe`, o do celular e o `ensaio:acolhe` só rodam
  quando alguém pede, e cada fase esquece algum (a 354 esqueceu quatro). Um roteiro noturno que
  rode todos sobre o protótipo e deixe o resultado no repositório.

## Telas e botões

- **Botão que grava e botão que só abre.** Hoje a diferença está só na palavra. Um desenho igual
  para *abre uma folha* (por exemplo, a seta) ajudaria quem lê pouco. Ponderar com a direção visual
  (F42).
- **A Portaria em ordem de chegada** (é o F41) ficou mais importante com as oito casas: a lista
  inteira aberta agora tem oito vezes mais gente.
- **A tela de entrada de cada cargo.** O líder entra no Painel do plantão, o educador no Dia. O F33
  (juntar os dois) continua aberto, e eu juntaria.

## Método de uso e facilitadores

- **O primeiro dia de cada pessoa.** O Guia existe (231), mas ninguém é levado a ele. Um caminho de
  cinco telas, uma vez só, conforme o cargo, com *Pular*.
- **O treino antes do dado real.** O banco de demonstração existe (227). Um endereço de treino no
  servidor do Pão, separado e com faixa de *treino*, para quem chega depois do piloto aprender sem
  medo de errar no registro de verdade.
- **A folha da parede de cada casa.** Rotina, telefones (item 2 do alto) e chamadas do dia, numa
  folha A4 que a coordenação imprime toda segunda.

## O que eu NÃO faria

- **Reconhecimento de rosto, localização ou pontuação de comportamento:** continuam fora (§5).
- **Mais níveis de aviso** antes de medir o que já chega a cada pessoa.
- **Travar o acesso fora do horário** (F5): no piloto, trava trabalho de verdade.
