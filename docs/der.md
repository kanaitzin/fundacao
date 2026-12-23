# DER — Modelo de dados

## Fundação (implementado — migração 001)

```mermaid
erDiagram
  INSTITUTION ||--o{ HOUSE : possui
  INSTITUTION ||--o{ APP_USER : emprega
  APP_USER ||--o{ USER_HOUSE_ASSIGNMENT : "vínculo (histórico)"
  HOUSE ||--o{ USER_HOUSE_ASSIGNMENT : recebe
  APP_USER ||--o{ USER_SESSION : "sessões revogáveis"
  APP_USER ||--o{ WORK_SCHEDULE : "escala semanal"
  APP_USER ||--o{ AUDIT_EVENT : "atos auditados"
  HOUSE ||--o{ AUDIT_EVENT : escopo

  APP_USER {
    uuid id PK
    text email UK "e-mail institucional"
    text password_hash "scrypt; nunca em logs"
    role_code role
    bool active "desligado = desativado"
    bool todas_as_casas "Coordenação Geral (1634): coordenador que alcança as oito casas; só o gestor marca"
    bool email_a_confirmar "e-mail que veio da casa na promoção para todas as casas (1685): esqueci e convite esperam o Gestor ou a CG"
  }
  USER_HOUSE_ASSIGNMENT {
    timestamptz valid_from
    timestamptz valid_to "null = vigente"
  }
  APP_USER_COR {
    text line_color "tom da paleta para a borda das linhas desta pessoa na ATA"
    text _ "NULL = tom automático por hash. Único por casa entre ativos,"
    text __ "conferido em app_definir_cor_da_linha (0990), não por constraint:"
    text ___ "a unicidade é POR CASA e a casa vive em user_house_assignment."
  }
  FAMILY_STAY_MEDICATION {
    uuid family_stay_id UK "uma saída de medicamentos por ida, e não mais"
    jsonb itens "congelado no momento da saída: a prescrição muda depois,"
    text _ "e o papel que foi para a mão da família tem de continuar explicável"
    text __ "o movimento é saida_com_acolhido, nunca consumo: a casa não deu a dose"
  }
  MEDICATION_PURCHASE {
    text items "o que foi comprado, em texto: uma nota traz cinco linhas"
    integer total_cents "o gasto, para a prestação de contas mensal"
    text storage_ref "o caminho no Drive, quando o papel está lá"
    text storage_key "OU os bytes em ARQUIVOS_DIR (1230): a casa escolhe a forma"
    text _ "nenhuma das duas é obrigatória aqui: a compra pode ser lançada antes"
    text __ "de o papel aparecer, e é isso que o resumo conta como pendente"
    text ___ "sem validade: validade é assunto do armário, que já a tem"
  }
  PRESCRIPTION_DOCUMENT {
    text display_name "nome NEUTRO: CPF e diagnóstico nunca em nome de arquivo"
    text storage_ref "o caminho no Drive, quando o papel está lá"
    text storage_key "OU os bytes em ARQUIVOS_DIR (1230). UM DOS DOIS, sempre:"
    text _ "receita_tem_onde_estar. O NOT NULL antigo garantia um texto, e a tela"
    text __ "mandava receita-<timestamp> — uma referência que não apontava a nada"
    text ___ "documento médico: nasce restrito. O educador administra a dose,"
    text ____ "mas a receita traz CID e prescritor, e isso não muda o que ele faz"
  }
  KITCHEN_REQUEST {
    text kind "lanche | cesta_basica"
    uuid person_id FK "NULL = casa toda: a saída do grupo pede para todo mundo"
    text purpose "obrigatório: '1 lanche' sem finalidade obriga a cozinha a adivinhar"
    text status "aberto | cancelado. Cancelar NÃO apaga: a cozinha pode ter comprado"
  }
  OUTING_PERMISSION {
    text status "liberada | acompanhada | suspensa. AUSÊNCIA não é liberação"
    text reason "sempre obrigatório, inclusive para liberar"
    date review_on "obrigatório na suspensa: medida sem prazo vira permanente"
    timestamptz valid_to "decisão nova ENCERRA a anterior; nada se sobrescreve"
  }
  FAMILY_STAY {
    uuid contact_id FK "aponta para person_contact — nunca nome digitado à mão"
    timestamptz expected_return_at "é isto que o aviso lê: 1h antes e depois da hora"
    text return_note "COMO ela chegou, em fato observado — nunca rótulo sobre a criança"
    text brought_back "o que veio com ela: roupa, remédio, documento. Fato do turno seguinte"
    text _ "não há campo houve_alteracao: sim/não gruda, e o detalhe se perde (§8.14)"
    text status "em_andamento | encerrada. Uma aberta por criança"
  }
  USER_SESSION {
    text token_hash UK "sha256(token+pepper)"
    timestamptz expires_at
    timestamptz last_reauth_at "ações sensíveis"
    timestamptz revoked_at
  }
  AUDIT_EVENT {
    text action
    jsonb detail "metadados; sem conteúdo sensível"
    timestamptz at "append-only (trigger)"
  }
```

## Fase 2 — Perfil do Acolhido (implementado — migrações 002–005)

```mermaid
erDiagram
  PERSON ||--o{ CARE_EPISODE : "episódios (retorno = novo episódio)"
  CARE_EPISODE ||--o{ HOUSE_STAY : "permanências"
  HOUSE ||--o{ HOUSE_STAY : abriga
  PERSON ||--|| PROFILE_DETAIL : "dados estruturais"
  PERSON ||--o{ HEALTH_CONDITION : "alergias e condições"
  PERSON ||--o{ FOOD_RESTRICTION : "restrições alimentares"
  PERSON ||--o{ DOCUMENT : "por categoria"
  DOCUMENT ||--o{ DOCUMENT_VERSION : versões
  PERSON ||--o{ BENEFIT_RECORD : "área restrita"
  PERSON ||--o{ MEMORY_RECORD : "memórias autorizadas"
  PERSON ||--o{ TRANSFER_REQUEST : transferências

  PERSON {
    text cpf UK "único por instituição; mascarado na exibição"
    text social_name "nome social nas telas operacionais"
    bool cpf_pending "ingresso urgente"
    text rg "perguntado no cadastro desde a 1732; corrigido com motivo"
    text cns "cartão SUS, só os números; perguntado no cadastro desde a 1732"
    text filiation "um nome por linha, como na certidão; perguntado no cadastro desde a 1732"
  }
  HOUSE_STAY {
    text status "ativa | encerrada — define a visibilidade"
    text end_reason "transferencia | saida | encerramento_episodio"
  }
  TRANSFER_REQUEST {
    text status "solicitada | aceita | devolvida | cancelada"
  }
```

**A permanência ativa é a chave do isolamento.** `app_person_in_scope()` deriva a
visibilidade dela: sem permanência ativa o perfil está no Acervo Histórico, visível
apenas a quem já respondeu por ele. Transferir é encerrar uma permanência e abrir
outra — nada é apagado, e o acesso a benefícios acompanha a casa atual.

## Modelo completo planejado (§23 do Prompt Master)

O ciclo de vida do acolhido separa **pessoa → episódio → permanência → registros**:

```mermaid
erDiagram
  PERSON ||--o{ CARE_EPISODE : "episódios (retorno = novo episódio)"
  CARE_EPISODE ||--o{ HOUSE_STAY : "permanências em casas"
  HOUSE_STAY ||--o{ TIMELINE_EVENT : registros
  PERSON ||--|| PROFILE : "Perfil do Acolhido"
  PROFILE ||--o{ HEALTH_CONDITION : condicoes
  PROFILE ||--o{ FOOD_RESTRICTION : restricoes
  PROFILE ||--o{ PRESCRIPTION : prescricoes
  PRESCRIPTION ||--o{ MEDICATION_SCHEDULE : grade
  MEDICATION_SCHEDULE ||--o{ MEDICATION_ADMINISTRATION : "doses (1 confirmação = 1 autor)"
  PROFILE ||--o{ HEALTH_EVOLUTION : "evoluções (triagem Enfermagem)"
  PROFILE ||--o{ DOCUMENT : "documentos versionados"
  PROFILE ||--o{ BENEFIT_RECORD : "benefícios (restrito)"
  PROFILE ||--o{ MEMORY_RECORD : "memórias autorizadas"
  HOUSE_STAY ||--o{ INCIDENT : ocorrencias
  INCIDENT ||--o{ INDEPENDENT_STATEMENT : "relatos imutáveis"
  SHIFT ||--o{ STAFF_PASSAGE : "passagens individuais"
  SHIFT ||--|| SHIFT_ATA : "1 ATA por casa/plantão"
  TRANSFER_REQUEST }o--|| HOUSE_STAY : "muda casa só após aceite"
```

Grupos restantes do §23 (notificações/escalonamento, Drive, offline/sync, eliminação
excepcional) entram nas fases 3–6; requisitos transversais de todo agregado:
`institution_id` sempre, `house_id` quando operacional, IDs UUID não previsíveis,
autoria imutável, versão otimista, estados explícitos, classificação de sensibilidade,
CPF único normalizado e protegido, busca sem vazar existência entre casas.

O dicionário de dados completo será gerado por fase, junto de cada migração.

---

## Registros que existem para não perder autoria (fases 8–10)

Três tabelas nasceram de auditoria, não de requisito. Todas seguem a mesma
ideia: quando algo pode ser corrigido, o valor anterior não morre.

```mermaid
erDiagram
  CHECK_RESULT ||--o{ CHECK_RESULT_AMENDMENT : "o que constava antes"
  ACTIVITY ||--o{ ACTIVITY_EXECUTION : "cada registro é uma linha"
  APP_USER ||--o{ USER_INVITE : "primeiro acesso por convite"

  CHECK_RESULT_AMENDMENT {
    text option_code "o valor ANTERIOR"
    uuid recorded_by "quem havia marcado"
    uuid replaced_by "quem corrigiu"
    timestamptz replaced_at
  }
  ACTIVITY_EXECUTION {
    uuid user_id "quem OPEROU o sistema"
    uuid performed_by "quem REALIZOU, se outra pessoa"
    text proxy_reason "obrigatório quando performed_by existe"
    text client_op_id UK "idempotência offline"
  }
  USER_INVITE {
    text token_hash UK "sha256(token+pepper); o token nunca é guardado"
    timestamptz expires_at "24h"
    timestamptz used_at "uso único"
    uuid created_by "quem convidou"
  }
```

**`life_milestone` é O TRABALHO SOCIAL, e não o turno** (migração 0900). O
Gestor Geral responde pelas oito casas e não vai abrir a grade de medicação de
nenhuma; o que ele precisa é do que o acolhimento produziu — passou de ano,
terminou o Médio, entrou no curso, assinou a primeira carteira.

**O risco desta tabela está escrito na migração, antes de ela existir:** contar
conquistas por casa é a distância de um `ORDER BY` de virar ranking de casas,
que é proibido (regra 3). E a proibição não é burocracia — a casa que recebe
adolescentes com medida protetiva recente e a casa-lar com quatro crianças
pequenas não estão na mesma corrida, e o placar faz a primeira parecer pior no
momento em que ela faz o trabalho mais difícil.

Por isso: `app_panorama_das_casas` ordena por `code`, nunca por contagem; não
há média, meta, percentual nem "casa destaque"; e **ausência de marco não é
dado** — a criança sem linha aqui não fracassou.

Três decisões da tabela:

* **o marco é da CRIANÇA**; `house_id` guarda onde ela estava quando aconteceu,
  gravado na hora, porque ela muda de casa e o marco não muda de lugar junto;
* **todo mundo da casa lê**, inclusive o educador. É a parte boa da história, e
  escondê-la de quem acorda a criança todo dia seria transformar em relatório o
  que devia ser motivo de a casa inteira saber. Escrever é da técnica, da
  coordenação e do Gestor Geral;
* **marco não se apaga** — gatilho `app_marco_nao_e_apagado`. Um diploma que
  sumiu do sistema é um diploma que a instituição deixou de reconhecer.

**`hospitalization` é A CRIANÇA NO HOSPITAL, e não fora do acolhimento**
(migração 0890). Pedido da coordenação em 03/09/2026.

O que ela decide:

* **não é saída.** A criança continua da casa, na contagem e na vaga —
  `house_stay` não é tocada. Ela só sai do sistema quando a técnica ou a
  coordenação a removerem, com motivo, e aí é saída, que manda para o acervo;
* **ela sai da linha do dia.** `app_esta_internado(pessoa, dia)` é chamada pela
  chamada e pela grade de medicação. Cobrar da educadora de plantão a
  confirmação do café de uma criança que está no hospital é pedir que ela minta
  ou que ignore o alerta — e o que se ignora todo dia deixa de ser alerta;
* **o dia da alta é dia de casa.** Quem recebe alta às dez da manhã almoça
  aqui. O contrário, no dia da entrada, é assumido: a criança internada às três
  da tarde sai da lista do dia inteiro, e o que já foi registrado de manhã não
  some;
* **a dose que estava prevista não é apagada nem marcada como não
  administrada.** Ela sai da tela e fica no banco, sem juízo: o sistema não
  conclui o que não viu.

`hospitalization_medication` é a medicação dada NO HOSPITAL, em tabela
separada da grade da casa — e a separação é a regra inteira. A grade tem
receita assinada, horário previsto e o nome de quem da casa administrou; dose
de hospital não tem nada disso. Registrá-la lá faria a casa aparecer
administrando o que não administrou. Aqui há `recorded_by` (quem escreveu) e
**não há** `administered_by`, porque não seria verdade.

`hospitalization_companion` é uma LISTA com período, e não um campo na
internação: a criança fica três semanas e quem vai ao hospital muda a cada
plantão. Um campo único guardaria só o último, e "quem estava com ela no dia
12?" ficaria sem resposta.

`hospitalization_diary_reader` (fase 372, nursing/1778) é o educador que a técnica ou a
coordenação autorizaram a LER o diário de uma internação: `hospitalization_id`, `user_id`,
`granted_by`, `granted_at` e, ao tirar, `revoked_by`, `revoked_at` e `revoke_reason` (pelo
menos 5 letras). Uma autorização aberta por pessoa e internação; nada se apaga. Quem grava
são `app_autorizar_leitura_do_diario` e `app_tirar_leitura_do_diario`; a leitura do diário,
da medicação do hospital, dos anexos e dos acompanhantes passa pela `app_le_o_diario`, e a
gravação continua na `app_pode_ver_internacao`: autorizar é para ler. Desde a mesma fase, a
internação (e o resto do que é da criança) se lê também pela criança no alcance, e não só
pela casa da linha: na transferência, a casa nova vê tudo o que é da criança.

**`person_contact` são OS TELEFONES DE QUEM APARECE** (migração 0880). Vieram
da lista que a equipe técnica mantinha à mão: por criança, os contatos da
genitora, do padrinho, da tia e do vínculo comunitário, todos na mesma célula
de um documento de texto.

Três coisas que a tabela decide:

* **o vínculo é rótulo, não hierarquia.** Em várias dessas histórias quem
  aparece é a madrinha, e não a genitora. **Desde a fase 330 o vínculo vai no
  gênero da pessoa** (`irma`, `irmao_m`, `avo_f`, `avo_m`, `tia`, `tio_m`,
  people/1744, a lista de `people/vinculo.regra.ts`); os neutros de antes
  (`irmao`, `avo`, `tio`) continuam aceitos para o contato já cadastrado;
* **o educador LÊ** (decisão da coordenação, 03/09/2026): quem está com a
  criança precisa saber quem é a pessoa que apareceu no portão. Escrever
  continua sendo da técnica e da coordenação;
* **quando ele pode vir é dele, e não da casa** (migração 1500):
  `visit_weekdays`, `visit_from`, `visit_to` e `visit_note`. A avó que vem de
  ônibus de outra cidade vem no sábado de manhã; o padrinho que trabalha até as
  18h vem à noite. Uma regra única de horário de visita seria mais simples e
  estaria errada. **São opcionais no banco** — a mesma decisão da foto 3×4: travar
  a autorização em quem ainda não combinou deixaria o visitante de verdade do
  lado de fora. Quem cobra é a tela, no momento de autorizar, e a folha da guarita
  diz por extenso quando não há: *"sem dia combinado — confirme com a casa"*;
* **contato não se apaga, encerra-se com motivo** — gatilho
  `app_contato_nao_e_apagado`. O telefone que deixou de valer é informação:
  alguém tentou por ele e não conseguiu. E há a marca `restricted`, para o
  contato com aproximação suspensa, que exige motivo escrito — quem descobre
  isso às 23h descobre tarde.

**E, desde a migração 1120 (fase 92), quem pode visitar.** A folha da portaria
lê daqui:

* `visit_authorized`, com `visit_authorized_by` e `visit_authorized_at` — a
  marca explícita da técnica ou da coordenação. **Estar na tabela não é estar
  autorizado.** Duas restrições no banco: `contato_restrito_nao_visita` (restrito
  nunca autorizado) e `contato_encerrado_nao_visita`; encerrar um contato
  retira a marca na mesma escrita;
* `cpf`, normalizado em onze dígitos (`contato_cpf_normalizado`). É dado de
  terceiro: inteiro só para quem escreve no cadastro e na folha impressa;
* `photo_key`, `photo_mime`, `photo_at`, `photo_by` — a foto 3×4 do visitante,
  opcional, guardada como a do acolhido, e com saída declarada em
  `arquivo-tem-saida.spec.ts` (`contacts/:contactId/photo`).

**`house_field_permission` é O QUE O PLANTÃO VÊ** (migração 1130, fase 93).
Por casa, quais campos do perfil ficam à vista do educador em plantão —
escola, contatos, equipe de referência, cuidados essenciais.

* **a lista é fechada por CHECK.** Campo novo entra por migração, revisado. É
  ela que impede a coordenação de alcançar motivo judicial, narrativa restrita,
  cofre, benefícios e ocorrência restrita — os cinco que não são negociáveis. A
  mesma lista existe em `campos-do-perfil.ts` e no servidor de mentira, e dois
  testes cobram que as três não divirjam;
* **ausência de linha é LIGADO.** Nada mudou de comportamento quando a migração
  rodou, e nenhuma casa perdeu acesso sem alguém ter decidido;
* **vale só para o educador, e só na casa que decidiu.** A coordenação de uma
  casa não mexe no que a outra enxerga — é o mesmo motivo pelo qual a tela de
  alcance de cargo foi recusada em 27/08;
* **desligado não é invisível:** o perfil continua dizendo que o campo existe,
  quem desligou e por quê. Ausência que mente é pior do que recusa que explica.

**`person_correction` é o HISTÓRICO DA CORREÇÃO DE CADASTRO** (§6.2, migração
0810). Nome escrito errado às 23h, data de nascimento trocada porque a certidão
veio depois: sem uma porta para corrigir, a saída de quem usa é recadastrar — e
aí existem duas crianças e o histórico parte em dois. Corrigir sem histórico
seria pior: um nome que muda em silêncio faz toda passagem assinada e toda ATA
fechada passarem a falar de alguém que, nos papéis de antes, tinha outro nome.
A tabela guarda o que estava, o que passou a estar, quem, quando e por quê, uma
linha por campo, e não aceita UPDATE nem DELETE. Ela é tabela e não
`audit_event` de propósito: a auditoria é área restrita e responde "quem mexeu
no sistema"; esta responde a uma pergunta do CASO — "por que o nome dela mudou
em março?" — e é lida por quem cuida, na tela do perfil.

**`profile_detail_change` é a irmã dela para o que é DESCRIÇÃO** (§6.4, migração
0850): cuidados essenciais, escola, equipe de referência e observações. A rota
que altera esses campos existia desde a fase 2 e nunca teve tela — o perfil
mostrava tudo isso e ninguém conseguia escrever. Ao abrir a porta, o
antes-e-depois veio junto, porque "cuidados essenciais" é o bloco que se lê
antes de dar banho e antes de servir o prato: reescrevê-lo por cima do que a
Enfermagem orientou apagaria uma instrução de proteção sem rastro, já que a
auditoria guarda o NOME do campo e nunca o conteúdo (§20). A diferença para
`person_correction` é o motivo escrito: corrigir o nome exige um, atualizar a
série escolar não — em fevereiro a série muda mesmo, e cobrar justificativa ali
ensina a equipe a escrever "atualização" mil vezes até que ninguém mais leia o
campo. O que se cobra aqui é o rastro.

**`check_bulk` é a CONFERÊNCIA DE MESA** (§10, migração 0780). A regra escrita
é "sem marcação em lote SILENCIOSA", e a do banco é "nada que preencha o que
não foi olhado" — nenhuma proíbe registrar de uma vez o que foi olhado de uma
vez, desde que fique gravado que foi assim. Cada linha de `check_result` que
nasce de uma conferência de mesa aponta para ela por `bulk_id`; corrigir a
linha zera esse vínculo, porque alguém passou a olhar aquela criança. A tabela
não aceita UPDATE nem DELETE: o ato aconteceu. A chamada final do turno não a
aceita — ela existe para alguém contar as crianças uma a uma antes de dormir.

**`check_result_amendment` é preenchida por gatilho, não pelo serviço**
(`tg_check_result_amend`). Qualquer caminho que atualize a marcação da chamada
passa por ele — rota, correção manual, fila offline. Reenvio com o mesmo valor
não gera linha: histórico poluído é histórico que ninguém lê.

**`activity_execution` ganhou autoria dupla.** `user_id` continua significando
quem operou o sistema — não mudou de sentido, e nenhuma consulta antiga passou
a mentir. `performed_by` e `proxy_reason` andam juntos, garantidos por
`CHECK`: nome sem motivo seria assinatura em branco.

**`user_invite` não guarda o token.** Só o hash, como a sessão. Quem tiver o
banco na mão não entra no lugar de ninguém. Índice único parcial garante **um
convite ativo por pessoa**: emitir de novo cancela o anterior, porque dois
convites válidos são duas portas.

**`user_invite.motivo`** (identity/1644, fase 188): `convite` é o primeiro acesso,
`esqueci` é o link que a própria pessoa pede pela tela de entrada. O mesmo token
em hash, o mesmo uso único; o `esqueci` vale uma hora, é um a cada dois minutos
por conta, e o pedido novo anula o anterior. A tela do link e a auditoria leem o
motivo para dizer qual dos dois foi.

### Funções de tempo (fase 8)

`app_hoje()` e `app_fuso()` (migração 0630) são o gêmeo SQL de
`kernel/common/tempo.ts`. **`current_date` está proibido em migração nova:** em
servidor UTC ele vira o dia seguinte a partir das 21h de Porto Alegre, e foi
isso que fez dose de prescrição criada no plantão da noite não ser gerada.

---

# Fases 3 a 7 — o resto do banco (31/08/2026)

> Até aqui o DER cobria a fundação e a fase 2, e as outras 60 tabelas viviam só
> nas migrações. A lacuna não era de forma: quem chega no projeto precisa saber
> **por que** cada tabela existe, e essa resposta estava espalhada.
>
> A lista abaixo é conferida por teste (`documentacao.spec.ts`): toda tabela
> criada por uma migração precisa aparecer neste arquivo. Documentação que a
> máquina não cobra envelhece na primeira pressa.

## Fase 3 — a rotina, o dia e o que se combina

```mermaid
erDiagram
  HOUSE ||--o{ ROUTINE_VERSION : "rotina versionada"
  ROUTINE_VERSION ||--o{ ROUTINE_ITEM : "itens do dia"
  ROUTINE_ITEM ||--o{ ACTIVITY : "gera o dia"
  ACTIVITY ||--o{ ACTIVITY_ASSIGNMENT : "quem foi designado"
  ACTIVITY ||--o{ ACTIVITY_ACKNOWLEDGEMENT : "ciência de quem vai fazer"
  ACTIVITY ||--o{ ACTIVITY_EXECUTION : "cada registro é uma linha"
  ACTIVITY ||--o{ SUBSTITUTION_REQUEST : "quem sai pede substituição"
  HOUSE ||--o{ COMMITMENT : "agenda: consulta, visita, escola"

  ROUTINE_VERSION {
    int number "versão vigente por data, nunca sobrescrita"
    date valid_from
    date valid_to "null = vigente"
  }
  ACTIVITY {
    text kind
    text state "estado explícito; nunca deduzido do horário"
    bool requires_ack "designado não é o mesmo que avisado"
    bool urgent
    text urgent_reason "urgência sem motivo escrito vira rotina"
  }
  SUBSTITUTION_REQUEST {
    text status "solicitada | atribuida | recusada | cancelada"
    text decision_note "recusar também é decisão, e precisa de motivo"
    uuid substitute_id "quem assume toma ciência na atividade (activity_acknowledgement)"
    timestamptz acknowledged_at "sem uso desde a 0110 (comentário da 1667)"
  }
```

**A rotina é versionada, e a versão é por data.** Mudar o horário do jantar não
reescreve o mês passado: entra uma versão nova, com `valid_from`. Item só entra
em versão vigente da própria casa — foi um dos 12 defeitos.

**A atividade guarda o ESTADO, não o horário.** "Passou das 19h" não é
conclusão; quem conclui é gente. Por isso `state` é explícito e a execução é
uma linha por registro, com `performed_by` e `proxy_reason` quando o líder
registra pelo colega (§10).

## Fase 3 — chamada, linha do tempo, avisos e offline

```mermaid
erDiagram
  HOUSE ||--o{ COLLECTIVE_CHECK : "chamadas do dia"
  COLLECTIVE_CHECK ||--o{ CHECK_RESULT : "um resultado por acolhido"
  CHECK_RESULT ||--o{ CHECK_RESULT_AMENDMENT : "o valor anterior nunca some"
  APP_USER ||--o{ NOTIFICATION : "caixa de entrada"
  NOTIFICATION }o--|| ESCALATION : "o que subiu de nível"
  ESCALATION_LEVEL ||--o{ ESCALATION : "contrato genérico do kernel"
  APP_USER ||--o{ OFFLINE_OPERATION : "fila do aparelho"
  OFFLINE_OPERATION ||--o{ SYNC_CONFLICT : "quando dois registraram"

  COLLECTIVE_CHECK {
    text status
    int expected "quantos deveriam ser conferidos"
  }
  CHECK_RESULT {
    text option_code
    uuid recorded_by "quem OLHOU a criança — nunca por outro"
    timestamptz happened_at "hora real"
    timestamptz recorded_at "hora do registro; offline separa as duas"
  }
  NOTIFICATION {
    text safe_title "o que aparece na tela de bloqueio"
    text title "o título de dentro do app"
    text group_key "agrupa para não inundar o educador"
  }
  OFFLINE_OPERATION {
    text client_op_id UK "idempotência: reenvio não duplica"
    text status "na_fila | aplicada | conflito"
    bool institutional_device
  }
```

**`safe_title` existe porque a notificação aparece na tela de bloqueio.** O
aparelho da casa fica em cima da mesa; o nome de uma criança e o motivo não
podem ser lidos por quem passa.

**`client_op_id` é a chave da fila offline.** O aparelho fica sem sinal, a
educadora registra, o registro sobe depois — e subir duas vezes não pode criar
dois. Conflito não se resolve sozinho: vira linha em `sync_conflict`, para
alguém decidir.

## Fase 4 — medicamentos e enfermagem

```mermaid
erDiagram
  PERSON ||--o{ PRESCRIPTION : "prescrições"
  PRESCRIPTION ||--o{ MEDICATION_SCHEDULE : "horários"
  PRESCRIPTION ||--o{ MEDICATION_ADMINISTRATION : "uma dose = uma linha"
  HOUSE ||--o{ MEDICATION_STOCK : "armário da casa"
  MEDICATION_STOCK ||--o{ MEDICATION_STOCK_MOVEMENT : "entrada e ajuste"
  HOUSE ||--o{ MEDICATION_PROTOCOL : "quem administra em cada período"
  HOUSE ||--o{ MEDICATION_AUTHORIZATION : "educador autorizado, com prazo"
  PERSON ||--o{ HEALTH_ENCOUNTER : "consultas, exames, internações"
  PERSON ||--o{ HEALTH_EVOLUTION : "evolução escrita por quem acompanhou"
  HEALTH_EVOLUTION ||--o{ NURSING_TRIAGE : "a Enfermagem tria e assina"
  PERSON ||--o{ HEALTH_SUMMARY_ISSUE : "cada emissão, com finalidade"

  MEDICATION_ADMINISTRATION {
    text state "aguardando_confirmacao é ausência de registro, não recusa"
    uuid administered_by "só quem administrou confirma"
    bool institutional_device "offline, só o aparelho da casa"
    text note "obrigatória em atraso, recusa, ausência e incidente"
  }
  MEDICATION_STOCK {
    numeric quantity
    bool low_flag "sinalizado À MÃO: só a equipe sabe o que é pouco"
    uuid low_flagged_by
  }
  MEDICATION_STOCK_MOVEMENT {
    text kind "entrada = o que chegou | ajuste = a diferença da contagem"
    numeric quantity "na contagem, a diferença assinada — nunca o total"
  }
  HEALTH_SUMMARY_ISSUE {
    text purpose "finalidade obrigatória, registrada antes de o conteúdo sair"
  }
```

**A dose não tem estado "não administrada" automático.** Passou da hora e
ninguém confirmou? Continua `aguardando_confirmacao`, e o sistema ESCALONA. A
diferença entre "não temos registro" e "não foi dado" é a diferença entre
apurar e acusar.

**`medication_protocol` existia porque a instituição ainda não tinha decidido**
quem administra em cada período (pendência 33.4.1). Em vez de inventar uma
regra invisível, a decisão virou configuração por casa, com data e autor.

**A pendência foi respondida em 08/09/2026** (migração 0930): a Enfermagem
atende das 9h às 17h, e fora desse horário quem administra é o educador de
plantão, conforme a bula do acolhido. As duas tabelas do protocolo — e a da
autorização nominal — **deixaram de decidir, não de existir**: elas guardam o
que a casa decidiu enquanto ninguém sabia o horário da Enfermagem, e apagá-las
esconderia por que a casa operava daquele jeito (regra 6).

**`prescription_restriction_change` é o que ficou no lugar delas.** A regra
passou a ser aberta por padrão e a EXCEÇÃO é por medicamento — "este aqui só a
Enfermagem dá" —, marcada no próprio esquema (`prescription.nurse_only`), com
motivo obrigatório e o antes-e-depois nesta tabela, que não aceita UPDATE nem
DELETE. A exceção é por medicamento, e não por turno ou por pessoa, porque
injetável continua sendo injetável às 22h — e porque a autorização nominal
fazia a proteção depender de a coordenação lembrar de cadastrar cada educador
novo, com a dose da noite recusada quando ela esquecia.

**`medication_protocol_change` guarda cada decisão dessas** (migração 0860). A
rota que escreve o protocolo também nunca teve tela: a Saúde desenhava a tarja
"Sem definição" em cada período e não havia botão que definisse. Ao abrir a
porta, duas coisas mudaram de peso — a nota deixou de ser opcional, porque uma
decisão da instituição sem a linha que a explica não se revê; e o
`ON CONFLICT DO UPDATE` deixou de sobrescrever em silêncio, porque trocar
"educador autorizado pode dar remédio no turno noturno" de sim para não é a
decisão mais pesada que uma coordenação toma aqui. `NULL` nos campos "antes"
significa que não havia definição e valia o padrão protetivo — diferente de
`false`, que é uma decisão tomada de negar. Lê quem alcança a casa, e não só
quem decide: a educadora que vai (ou não vai) dar o remédio tem o direito de
saber quando isso mudou e sob qual decisão.

## Fase 5 — plantão, passagem, ATA e relatos

```mermaid
erDiagram
  HOUSE ||--o{ SHIFT : "plantões do dia"
  SHIFT ||--o{ HANDOVER : "passagem individual, assinada"
  SHIFT ||--o{ HANDOVER_RECEIPT : "quem recebeu o turno"
  SHIFT ||--o{ HANDOVER_NOTE : "complemento tardio, com hora real"
  SHIFT ||--|| ATA : "uma ATA por plantão"
  ATA ||--o{ ATA_ADDENDUM : "correção é adendo, nunca reescrita"
  ATA ||--o{ ATA_EPISODE : "episódios do turno"
  ATA_EPISODE ||--o{ ATA_EPISODE_ACK : "ciência de quem precisa saber"
  INSTITUTION ||--|| GENERAL_NIGHT_ATA : "ATA Geral Noturna"
  GENERAL_NIGHT_ATA ||--o{ GENERAL_NIGHT_HOUSE_ENTRY : "as oito casas, sempre"
  WITNESS_OPTION ||--o{ STATEMENT : "como a pessoa soube"

  HANDOVER {
    timestamptz signed_at "assinatura individual; ninguém assina por outro"
    timestamptz happened_at "hora real do turno"
    bool late "complemento depois do fechamento aparece marcado"
    text medication_note "o que houve com as doses sem resposta — não confirma nenhuma"
  }
  ATA {
    text status "aberta | fechada"
    int missing_signatures "fecha COM PENDÊNCIA — o sistema não assina por ninguém"
    text pendencies "a frase escrita É o registro"
    int version
  }
  GENERAL_NIGHT_HOUSE_ENTRY {
    bool had_contact "casa sem chamado também entra: ausência é registro"
    bool house_ata_confirmed
  }
  STATEMENT {
    text witness "presencial | ouviu de | encontrou depois"
    bool restricted "narrativa pessoal não circula pelo plantão"
    uuid supplements_id "complementa outro relato, sem apagá-lo"
  }
```

**Relatos que se contradizem continuam os dois.** `statement` não tem
atualização: quem quiser corrigir escreve outro, apontando para o primeiro em
`supplements_id`. Num caso de proteção, a versão de cada um é o dado.

**`handover.medication_note` (migração 0940)** é a resposta ao pedido do
Marcelo — "no fim da passagem alguém tem que dizer que deu o remédio" — na
única forma que não fere o §11.2. A passagem LÊ as doses do turno
(`app_doses_do_turno`) e exige a frase quando alguma ficou sem resposta; ela
não confirma dose nenhuma, porque a confirmação é individual, de quem
administrou. A cobrança é de quem assina PRIMEIRO: quatro pessoas no mesmo
turno responderiam quatro vezes sobre as mesmas doses, e a quarta escreveria
qualquer coisa para conseguir ir embora.

**`shift_assignment` é a escala POR DATA** (migração 0950), e nasceu porque a
`work_schedule` — semanal, desde a fundação — não descreve uma 12x36: o ciclo é
de 48 horas e anda pelo calendário, então "toda terça a Joana" é falso na terça
seguinte. As duas convivem: a semanal continua certa para quem tem horário fixo
(a Enfermagem das 9h às 17h), e a 0960 diz a ordem em que `app_missing_handovers`
as consulta — escala do dia, escala semanal, vínculo da casa —, declarando a
fonte na resposta.

Nada se apaga: tirar alguém de um plantão é revogar, com autor e horário, e o
banco recusa DELETE **inclusive do dono** — a pergunta que a tabela existe para
responder é "quem estava na casa naquela noite?". Retirar plantão de data já
passada exige motivo escrito. E não há contagem por pessoa em lugar nenhum:
somar plantões por nome é medição de gente com outro nome (§3.3).

**`ata_note` é a linha da ATA com dono** (migração 0970). O corpo do livro
(`ata.content`) descreve o TURNO e é escrito a várias mãos; a linha descreve um
fato e tem autor, horário e imutabilidade — "a Maria não dormiu bem e fez xixi à
noite" é o exemplo que a Fundação deu ao pedir. Corrigir é escrever outra linha.

**A linha escrita sem sinal** (fase 358, shifts/1764): `offline` diz que ela subiu
pela fila do aparelho, e `client_op_id` (único quando existe) é o identificador da
operação, para o reenvio encontrar a linha e não gravar outra. A ATA se ordena por
`happened_at`, a hora em que a linha foi escrita no aparelho; `created_at` é a hora
em que chegou. O gatilho `trg_hora_da_linha` recusa `happened_at` mais de cinco
minutos no futuro ou de mais de 72 horas, para quem tem sessão.

`restricted` fecha a linha para a coordenação, a equipe técnica e os líderes —
**no banco**, e não na tela: se ficasse na cor, a primeira tela nova mostraria
tudo (a lição da 0760). Quem não a alcança recebe a CONTAGEM por
`app_ata_restritas`, que é SECURITY DEFINER justamente porque precisa ver o que
a pessoa não vê — sumir por completo criaria a impressão de que não existe
(precedente do §13.7).

`app_ata_anterior` é a porta que faltava para "todos leem a ATA do turno
anterior": o último plantão que COMEÇOU antes deste, e não "ontem" — que erraria
toda manhã, quando o anterior é a noite que acabou de passar.

## Fase 5 — ocorrências e proteção

```mermaid
erDiagram
  HOUSE ||--o{ INCIDENT : "ocorrências da casa"
  INCIDENT ||--o{ INCIDENT_PERSON : "acolhidos envolvidos"
  INCIDENT ||--|| INCIDENT_PROTECTED : "fala espontânea — acesso próprio"
  INCIDENT ||--|| INCIDENT_RESTRAINT : "contenção, com campos próprios"
  INCIDENT ||--o{ INCIDENT_SYNTHESIS : "síntese técnica, registro NOVO"
  INCIDENT ||--o{ INCIDENT_ATTACHMENT : "anexos, com justificativa"
  INCIDENT ||--o{ EXTERNAL_COMMUNICATION : "entrega registrada — nunca envio"

  INCIDENT {
    text status "aberta | em_acompanhamento | encerrada_operacional | aguardando_revisao_tecnica | fechada | reaberta"
    text access_level "equipe | restrito — nasce da categoria"
    bool requires_technical_review "categoria que não fecha sem análise"
  }
  INCIDENT_ATTACHMENT {
    text display_name "nome NEUTRO: CPF e diagnóstico nunca em nome de arquivo"
    text storage_ref "o caminho no Drive, quando o papel está lá"
    text storage_key "OU os bytes em ARQUIVOS_DIR (1220). UM DOS DOIS, sempre:"
    text _ "anexo_tem_onde_estar. Nenhum dos dois é uma linha que promete"
    text __ "um documento que ninguém alcança, e era isso que o NOT NULL escondia"
    text ___ "as duas colunas NÃO são legíveis pela aplicação: os bytes saem por"
    text ____ "app_open_attachment, que REGISTRA antes de devolver"
  }
  INCIDENT_PROTECTED {
    text spontaneous_speech "transcrição; não é devolvida a quem não alcança"
    text observed_signs
  }
  EXTERNAL_COMMUNICATION {
    text organ "judiciário, conselho tutelar, MP, saúde, escola"
    text status "o sistema REGISTRA que alguém entregou; não envia nada"
  }
```

**Não existe rota de envio, e isso é a garantia.** `external_communication`
guarda que uma pessoa entregou um documento a um órgão — quem entregou, por
qual canal, quando. Procurar por um `POST` que despache é a forma mais rápida
de conferir o §13.6.

**A ordem dos estados é a regra:** a revisão técnica vem DEPOIS do
encerramento operacional, e caso de saúde, medicamento, contenção ou violência
não fecha sem síntese. O banco recusa, não só a tela.

## Fase 6 — acompanhamentos, relatórios e arquivo

```mermaid
erDiagram
  PERSON ||--o{ FOLLOWUP : "acompanhamento por eixos"
  FOLLOWUP ||--o{ FOLLOWUP_SOURCE : "de onde veio cada dado"
  PERSON ||--o{ REPORT_DOCUMENT : "relatórios que saem da casa"
  REPORT_DOCUMENT ||--o{ REPORT_DELIVERY : "entrega registrada"
  APP_USER ||--o{ EXPORT_LOG : "toda exportação deixa rastro"
  ARCHIVE_ITEM ||--o{ ARCHIVE_ATTEMPT : "cada tentativa de envio"
  PERSON ||--o{ EDUCATION_SUPPORT : "apoios e formação"
  PERSON ||--o{ EDUCATION_EVOLUTION : "evolução educacional"

  FOLLOWUP {
    text status "rascunho | em_aprovacao | aprovado"
    uuid written_by "quem redigiu"
    uuid approved_by "não pode ser a mesma pessoa"
    uuid supersedes_id "corrigir cria versão nova; a anterior fica"
  }
  REPORT_DOCUMENT {
    text purpose "finalidade da emissão"
    text checksum "o que saiu é o que foi aprovado"
    int version
  }
  ARCHIVE_ITEM {
    text caminho "sem nome, CPF ou diagnóstico (§3.3)"
    text filename "ata_2026-08-27_9f2c1a44_V1.pdf"
    text status "aguardando | enviando | salvo | verificado | falhou"
    bool area_restrita "outra raiz, outra permissão"
  }
```

**`checksum` responde a uma pergunta de audiência:** o documento que chegou ao
Juízo é o que a coordenação aprovou? Sem ele, "acho que sim".

**O arquivo verifica, não confia.** `salvo` é promessa da rede; `verificado` é
conferência do que chegou. A retentativa é idempotente — mesmo caminho e mesma
versão substituem o mesmo objeto, e um adendo é outra versão, com outro nome.

**`education_support` e `education_evolution` nasceram do relatório de
desenvolvimento** (fase 15): a criança não é só o que deu problema. Sala de
recursos, curso, aprendizagem e a evolução escrita pela equipe entram no
documento que segue para a audiência e para a escola.

### `education_concept`
**O conceito educacional do bimestre** (migração 1430, fase 137), da resposta da
Fundação em 20/09/2026 — *"um conceito geral por período, por bimestre, com
espaço para o porquê"* — e da de 21/09, que disse quem digita: **equipe técnica,
coordenação e Líder Diurno**.

| coluna | o que é |
|---|---|
| `ano`, `bimestre` | o período, **escrito** e não deduzido da data: o conceito do 3º bimestre pode ser digitado em novembro, quando a escola entregou o retorno atrasado |
| `conceito` | três estados — `acompanha`, `acompanha_com_apoio`, `nao_acompanha`. **Não é nota**: é estado do acompanhamento, e só o terceiro pede providência |
| `motivo` | obrigatório, dez caracteres no mínimo. Conceito sem o porquê atravessa meses e vira característica da pessoa — é o argumento que recusou a pontuação de comportamento |
| `substitui_id`, `substituido_em` | corrigir **não altera a linha**: insere outra, apontando para a anterior, que continua legível com o nome de quem a escreveu |

Índice único **parcial** em (`person_id`, `ano`, `bimestre`) onde
`substituido_em IS NULL`: um conceito vigente por criança e período, e as
versões substituídas continuam na tabela — são elas que provam que houve
correção. Lê quem alcança a criança, **o educador de plantão inclusive**: é ele
quem senta ao lado na lição de casa.

### `education_link`, `education_link_change`, `education_grade`, `education_link_notice`
**OS VÍNCULOS EDUCACIONAIS** (migração 1674, fase 282, avaliação de 05/11, módulo 07; decidido em
06/11): escola, SCFV, educação integral, aprendizagem, estágio e curso, como uma linha de contratos
na aba Educação do perfil, vários ao mesmo tempo (de manhã a escola, à tarde a aprendizagem).

| coluna | o que é |
|---|---|
| `kind`, `kind_other` | o tipo, da lista fechada; *outro* exige o nome |
| `institution`, `course`, `grade`, `class_group` | a instituição, o curso, a série ou ano e a turma |
| `shift`, `weekdays` | o turno e os dias da semana (1 segunda a 7 domingo), que a frequência vai ler |
| `training_unit`, `company`, `address` | a unidade de formação e a empresa, quando houver, e o endereço para quem leva e busca |
| `starts_on`, `expected_end`, `ended_on`, `end_reason` | o começo, a previsão de término e o encerramento de fato, com o motivo |

**Nada se apaga.** Corrigir e encerrar passam por funções que guardam o que constava antes em
`education_link_change` (o `before` em jsonb, o motivo, o nome e a hora), na mesma transação. A nota
da escola mora em `education_grade`, por período e disciplina, como a escola deu (número, letra ou
conceito); corrigir é outra linha com `replaces_id`, e a anterior ganha `replaced_at` e continua
legível. `education_link_notice` é a marca de já avisei do fim previsto, a 30 e a 7 dias, à técnica,
à coordenação e ao Líder Diurno (`app_vinculos_terminando`, pelo relógio do dia). Escreve a equipe do
Registro Educacional; lê quem alcança a casa.

### `health_confidential_change`
O SIGILO POR REGISTRO DE SAÚDE (fase 287, nursing/1678; decidido em 07/11). A consulta
(`health_encounter.confidential`) e o atendimento escrito por quem levou
(`health_evolution.confidential`) se marcam juntos como sigilosos: o conteúdo fica para a
Enfermagem, a equipe técnica e a coordenação (`app_le_sigilo_de_saude`), e os outros veem o
tipo, o dia e quem registrou. Marca quem registrou, a Enfermagem, a técnica e a coordenação;
tira só a técnica e a coordenação, com o motivo (`app_marcar_sigilo_de_saude`).

`health_confidential_change` — uma linha por marca ou retirada: `encounter_id`,
`evolution_id`, `person_id`, `house_id`, `confidential` (o estado novo), `reason` (obrigatório
ao tirar), `created_by`, `created_at`. Só cresce; lida no histórico de saúde do perfil.

**O sigilo também no banco (fase 297, nursing/1691 a 1693 e 1695, sync/1694).** A aplicação lê direto em
`health_encounter`, `health_evolution` e `nursing_triage` só as colunas que dizem que o registro
existe (a criança, a casa, o tipo, o dia, a situação, quem registrou, a data do retorno da consulta);
o conteúdo se lê pelas visões `health_encounter_legivel`, `health_evolution_legivel` e
`nursing_triage_legivel`, do dono das tabelas, com `security_barrier`, com as linhas da política de
leitura e o conteúdo vazio no sigiloso para quem não o lê. A aplicação não escreve nessas tabelas: o
registro é o `app_submit_evolution`, a triagem é o `app_triar_evolucao`, e a casa do atendimento tem
de ser uma casa em que a criança esteve. O retorno de uma consulta sigilosa nasce sigiloso
(`trg_retorno_herda_o_sigilo`), e o histórico do sigilo só se lê com o sigilo. A fila sem internet
(`offline_operation`) se lê só por quem a mandou, e o conflito (`sync_conflict`) só pela técnica,
pela coordenação e pelo Gestor Geral; o de um atendimento sigiloso, só por quem lê o sigilo.

### `education_attendance`
**A FREQUÊNCIA ESCOLAR** (migração 1675, fase 283; decidido em 06/11: o educador marca no Dia da Casa, e a
técnica e a coordenação corrigem com o motivo e o comprovante). Uma marca por vínculo e dia de aula:
`presente`, `ausente` (com o motivo informado, `reason`) ou `sem_aula` (feriado, recesso, suspensão, com o
motivo). **Falta não existe como estado**: o dia de aula sem marca é *ainda não verificado*. Corrigir é outra
linha com `replaces_id` e `correction_reason`, e a anterior ganha `replaced_at` (o índice único parcial deixa
uma viva por vínculo e dia). O comprovante (foto ou PDF) fica no armazenamento, com `proof_key`, `proof_sha256`,
`proof_mime`, `proof_name` e `proof_size`, todos juntos ou nenhum. Escreve só `app_marcar_frequencia`: o
plantão marca hoje e ontem e não corrige; a técnica e a coordenação marcam qualquer dia do vínculo e corrigem.
O dia precisa ser dia de aula do vínculo (`weekdays`), dentro do começo e do encerramento.

### `general_night_house_amendment`
**O que constava ANTES numa linha da ATA Geral** (migração 1440, fase 138), da
decisão da Fundação em 21/09/2026: *"quem corrige a ata é o educador líder,
equipe técnica ou coordenador, tudo ficando registrado para esses 3"*.

É o mesmo desenho da `check_result_amendment` (0670), na linha da casa: o
`INSERT` é de **gatilho**, e `UPDATE`/`DELETE` são revogados do papel da
aplicação — o passado não se edita nem se apaga. Guarda os campos que a folha
mostra (situação, contato, chegada, saída, motivo, pessoas, ação, categoria,
pendências, evento de saúde), mais **quem corrigiu, quando e por quê**.

Duas regras moram no gatilho, e não na aplicação: **enquanto a ATA é rascunho não
há histórico** — é o autor montando a própria folha, e guardar cada tecla encheria
a ATA de *"antes constava"* sobre algo que ninguém leu —, e **reenvio idêntico não
é correção**, para que quem abrir daqui a um ano distinga "corrigido três vezes"
de "alguém clicou três vezes". Depois de assinada, o **motivo é obrigatório**.

### `statement_request`
A cobrança de relato aberta quando uma ocorrência grave nasce. Guarda
entity/entity_id genéricos como o próprio relato — é isso que permite remover
`incidents` sem levar as cobranças junto.

| Coluna | Tipo | Observação |
|---|---|---|
| `user_id` | uuid | de quem se cobra |
| `prompt` | text | a pergunta objetiva que a pessoa lê; **não descreve o fato** |
| `origem` | text | `escala` ou `vinculo` — de onde saiu a lista. Sem escala montada, o sistema DIZ que caiu no vínculo em vez de fingir que sabe |
| `answered_at` / `statement_id` | | atendida por GATILHO no insert do relato, porque o relato entra também pela fila offline |

Índice único por `(entity, entity_id, user_id)`: reabrir a ocorrência não
duplica a cobrança de quem já respondeu.

## Reuniões, combinados e pauta — a partição `alignments`

**`team_meeting` e `team_agreement`** (migração 0840) respondem à pergunta que
alguém faz toda semana: *"o que ficou combinado?"*. O corpo do combinado é
imutável e não se apaga — o que muda é a SITUAÇÃO (vigente, cumprido,
revogado, substituído), com motivo e autor em `agreement_change`. Combinado
reescrito por cima apagaria o que a equipe tinha acertado antes, e é
exatamente isso que alguém vai querer ler seis meses depois.

**`meeting_agenda_item` é A PAUTA QUE QUEM TRABALHA NA CASA PROPÕE** (migração
1140, fase 94, pedido do Marcelo em 09/09). Ela nasce SEM reunião: é para a
próxima, que ainda não existe.

* **recusar e adiar exigem resposta escrita** (`ck_pauta_recusa_responde`), e
  isso está no banco porque é a garantia, não a mensagem. A frase do pedido é
  a razão da tabela existir: *"uma pauta recusada sem resposta é pior do que
  não poder propor"*. Adiar conta como recusar — "fica para a próxima" sem uma
  palavra é recusa com outro nome;
* **decisão sem autor não é decisão** (`ck_pauta_decisao_tem_autor`): é um
  estado que apareceu sozinho;
* **o texto proposto é imutável**, como o do combinado, e não se apaga. Sem
  isso, "mas eu propus outra coisa" volta a ser discussão de memória;
* **propor é de qualquer pessoa da casa**, inclusive o educador e a
  enfermagem; **responder** é da técnica, da liderança de turno e da
  coordenação; **ler é de toda a casa** — resposta que só a coordenação
  enxerga é a mesma coisa que resposta nenhuma;
* **`app_responder_pauta` põe o estado no `UPDATE`** (regra 11): duas pessoas
  respondendo ao mesmo tempo não se sobrescrevem.

**`house_statute` é O ESTATUTO — as regras de convivência** (migração 1150,
fase 95). Permanente, ao contrário do combinado, que é operacional e datado:
"ninguém entra no quarto sem bater" vale para quem chegar depois, e na mesma
lista de "a saída para a fono passa a ser com a educadora da tarde"
envelheceria.

* **dois alcances.** `house_id` nulo é a regra da INSTITUIÇÃO — vale para as
  oito casas e só o Gestor Geral escreve; com casa, é a regra daquela casa, da
  coordenação. Sem isso, ou cada casa reescreve a regra da Fundação com
  palavras diferentes, ou a Fundação decide o horário do silêncio de oito
  casas com rotinas diferentes;
* **`audience`** — todos, equipe, acolhidos. É o que permite afixar na parede
  só o que é das crianças: uma folha com "não se fala do processo judicial na
  frente da criança" pregada no corredor é o oposto do que ela existe para
  fazer;
* **o texto é imutável**, e mudar é escrever outra que substitui
  (`replaces_id`). A anterior fica 'substituida' e legível — quem foi
  advertido em março tem direito a ler a regra de março. Revogar exige motivo
  (`ck_estatuto_revoga_explica`); nada se apaga;
* **`since`**: "a partir de segunda" é como uma casa combina regra nova, e sem
  data a regra valeria desde sempre, inclusive para trás;
* **`app_mudar_estatuto` é `SECURITY DEFINER`, e por isso confere cargo e
  alcance por dentro** — sem esse bloco a coordenação de uma casa revogava
  regra da instituição, passando por cima da policy. Achado pela suíte, na
  fase 95.

**O que a tabela NÃO guarda, e não vai guardar:** quem descumpriu, contagem de
descumprimento, consequência prevista. O sistema já tem onde registrar o que
aconteceu — a ocorrência, com revisão técnica. Um histórico de "quantas vezes a
Alice quebrou a regra 4" é exatamente o documento que ninguém deveria poder
gerar sobre uma criança de 12 anos.

**`pia_aviso` é O PIA QUE JÁ FOI AVISADO** (migração 1636, fase 178). Uma linha
por PIA do dossiê, gravada quando o relógio do dia avisa a técnica e a coordenação
de que ele vence em até trinta dias (decisão de 28/09): `document_id`, a
`valid_until` que foi avisada e `avisado_em`. É ela que faz o aviso sair uma vez só.
Mora no `people`, e não no escalonamento, porque o módulo de avisos é removível.

**`reavaliacao_aviso` é O PRAZO DA REAVALIAÇÃO QUE JÁ FOI AVISADO** (migração 1668,
fase 269). Uma linha por criança e por prazo (`person_id`, `proximo_ate`, `avisado_em`),
gravada quando o relógio do dia avisa a técnica e a coordenação de que o relatório de
reavaliação ao Juízo vence em até quinze dias (ECA, art. 19). O prazo conta do último
documento `relatorio_reavaliacao` do dossiê ou, sem ele, do ingresso da ficha de entrada
(`app_reavaliacao_base`). Só a função `app_reavaliacao_chegando` lê e escreve aqui.

**`birthday_ack` é A CIÊNCIA DO ANIVERSÁRIO** (migração 1160, fase 98). Uma
linha por criança e por ano, quando alguém da casa diz "estamos cientes".

* **é o que faz o aviso PARAR.** Sem ela, ou o sistema repete até o dia — e
  vira ruído, que ensina a ignorar aviso —, ou para sozinho e ninguém sabe se
  alguém viu;
* **a data de nascimento já existia** no perfil desde a 0010. O que faltava era
  a casa saber ANTES: até aqui o aniversário só aparecia DEPOIS, como memória
  no álbum, que é o registro da festa que já houve;
* **`app_aniversarios_proximos` atravessa a virada do ano** — em 28/12, a lista
  de sete dias inclui quem nasceu em 3/1 — e trata 29/02 como 28/02 **só em ano
  comum**; no bissexto, o aniversário é no próprio dia 29;
* **quem dá ciência é a casa, inclusive o educador:** quem prepara aniversário
  na prática é quem está com a criança.

**O que a tabela NÃO guarda:** se a festa aconteceu. O sistema não cobra festa
de ninguém — uma casa com crianças pequenas e uma de adolescentes fazem isso de
formas diferentes, e "fez festa" como campo é o primeiro passo para alguém
cobrar o número depois. O que se registra depois, se a casa quiser, é a memória
no álbum, que é da criança.

**`contact_visit_change` é POR QUE ALGUÉM ENTROU NA FOLHA DA PORTARIA, E POR QUE
SAIU** (migração 1500). Pedido da Fundação em 22/09: *"caso alguém seja removido
que tenha motivos para tal escrito para registro"*.

Antes dela, retirar alguém da folha registrava QUEM retirou e QUANDO — na
auditoria — e nada mais. Seis meses depois a família chega ao portão, ouve *"não
está na folha"*, e não há ninguém na casa que saiba responder por quê.

Três coisas que ela decide:

* **é tabela, e não coluna.** Uma coluna em `person_contact` guardaria só a
  última retirada, e um contato pode ser retirado, reautorizado e retirado de
  novo — a segunda apagaria a primeira, que é justamente a que explica a
  história. Append-only: a aplicação insere e lê, e não altera nem apaga;
* **o motivo não é metadado, e por isso não vai para o log.** *"A genitora
  apareceu alterada na última visita"* conta algo sobre uma família, e log nunca
  copia conteúdo sensível (§5). Ele vive aqui, com RLS própria;
* **autorizar não pede justificativa; retirar pede, com dez caracteres.** A
  autorização já é o ato, e a 1120 guarda quem a deu. A retirada é a que alguém
  vai perguntar depois — e *"mudou"* não socorre quem está no portão.

**Quem lê são os três que respondem por quem entra** — equipe técnica,
coordenação e Gestor Geral. O educador continua lendo a LISTA de contatos, porque
precisa saber quem é a madrinha que aparece no portão; o que ele não lê é o juízo
sobre por que um familiar saiu dela. Espalhar essa frase pelo plantão inteiro
muda o que a técnica se sente à vontade para escrever, e frase que não se escreve
não protege ninguém.

**`ata_write_request` é O PEDIDO PARA ESCREVER NA ATA DE OUTRO TURNO** (migração 1673, fase 281,
decisão de 06/11): quem não está na escala do turno pede com o motivo (`request_reason`), e o líder do turno
ou a coordenação autoriza ou recusa (`granted`, `decided_by`, `decided_at`, `decision_reason`). A regra de
quem escreve mora em `app_pode_escrever_na_ata`, e o gatilho da `ata_note` recusa a linha de quem não pode.
Nada se apaga.

**`ata_read_request` é O PEDIDO PARA LER A OBSERVAÇÃO RESTRITA** (migração 1540).
Decisão da Fundação em 22/09: *"todos leem a ata coletiva, seja manhã ou noite,
para consultar informações de como os atendidos estavam — menos as restritas, que
são apenas para quem tem autorização. A pessoa pode solicitar ler alguma coisa, e
cabe à equipe deixar ou não."*

Quatro coisas que ela decide:

* **o pedido é pela ATA, e não pela linha.** Quem não alcança a linha restrita
  **não sabe qual linha é** — a tela lhe diz apenas *"há N observações
  restritas"*. Oferecer uma lista de linhas para escolher seria o vazamento que a
  restrição existe para impedir;
* **a liberação é por ATA e por pessoa, e é REVOGÁVEL.** Liberação que não se
  retira é ampliação permanente de acesso pela porta dos fundos: seis meses depois
  aquela pessoa continua lendo, e ninguém decidiu isso;
* **as duas respostas pedem motivo**, com dez caracteres. Negar é o que a pessoa
  vai perguntar; **liberar é o que alguém vai perguntar pela criança** — quem
  abriu o registro dela, e por quê. E **ninguém libera o próprio pedido**;
* **nada se sobrescreve.** O pedido fica com a liberação, a retirada e os três
  motivos; depois de uma retirada, pedir de novo cria uma linha nova, porque a
  situação muda.

**A aplicação não escreve nesta tabela:** `INSERT`, `UPDATE` e `DELETE` são
revogados de `rede_app`, e os três atos passam por função com guarda. Um `UPDATE`
solto liberaria leitura sem motivo, sem autor e sem registro.

**Os motivos não vão para o log.** Eles dizem o que alguém precisa saber sobre uma
criança, e log não copia conteúdo sensível (§5). A auditoria guarda o ato —
`ata.leitura.pedida`, `liberada`, `negada`, `revogada` — e quem o fez.

**Quem lê a linha do pedido** são quem o fez e quem decide (equipe técnica,
coordenação, Líder Diurno). Mais ninguém: a lista de quem pediu para ler o quê é,
ela mesma, informação sobre o caso.

### O aviso no celular (notifications/1645, fase 189)

**`push_subscription`** — um aparelho em que a pessoa ligou o aviso: `endpoint`
(o endereço que o serviço de push do navegador entregou), `p256dh` e `auth` (as
chaves do aparelho para cifrar o texto), `created_at`, e `revoked_at` com
`revoked_reason` (`desligado`, `saiu_do_sistema`, `renovado`,
`outra_pessoa_no_aparelho`, `aparelho_recusou`). **Um aparelho, uma pessoa**
(índice único parcial no `endpoint`): no tablet da casa, quem liga por último é
quem recebe. **`notification_push`** — o que saiu, para não sair duas vezes: o
aviso, a vez em que ele subiu (`raised_at`, porque o escalonamento renova o
`created_at`), o aparelho, quando foi reservado e enviado e o `http_status` do
serviço de push. Só metadado: o texto não fica guardado, e nem é preciso, porque
é sempre o mesmo título neutro.

**`notification_push.tentativas`** (notifications/1646, fase 190): de 1 a 5. A
reserva parada há dois minutos (o servidor caiu entre reservar e mandar) e a
falha passageira com um minuto (sem resposta, 429, 5xx) voltam à fila enquanto o
aviso tiver menos de trinta minutos, não tiver sido lido e o aparelho seguir
ligado. É o `claimed_at` que diz há quanto tempo a reserva está parada.

**As duas fechadas para a aplicação**, como a sessão (1190): `REVOKE ALL` e RLS
sem política. Tudo passa pelas cinco funções `app_push_*`. O endereço do aparelho
é uma porta para a tela dele: o log nunca o copia.

### A receita e a vacinação que vencem (people/1647, fase 191)

**`document_due_notice`** — o aviso de vencimento que já saiu, um por documento:
`document_id`, `checklist_key` (`receita` ou `caderneta_vacinacao`), a
`valid_until` que valia quando o aviso saiu e `notified_at`. É a `pia_aviso` (1636)
para os outros documentos com validade: o relógio do dia pergunta pela função
`app_documentos_vencendo`, que é a única que lê e escreve aqui. Fechada para a
aplicação.

### As sugestões da Acolhe+AI (assistente/1648, fase 192)

**`assistant_suggestion`** — a sugestão de melhoria que a equipe deixa com a
Acolhe+AI: `author_id` (quem sugeriu; ninguém é anônimo), `house_id` (a casa, só se
quem sugeriu a alcança), `body` (de 10 a 4000 caracteres), `screen` (a tela em que
estava) e `created_at`. Nada se apaga. **Quem lê** (decisão de 08/10): quem sugeriu, a
coordenação da casa, a Coordenação Geral, o Gestor Geral e a TI (`admin_tecnico`). A
conversa com a assistente **não** é tabela: ela vive na tela de quem conversa, e o uso
fica na auditoria (`assistente.conversa`, só metadado).

### As palavras que a equipe ensina (assistente/1663, fase 244)

**`assistant_word`** — a palavra ou o jeito de dizer que alguém da equipe ensinou à
Acolhe+AI: `author_id` (quem ensinou), `house_id` (a casa de quem ensinou, só se a
alcança), `says` (de 2 a 60 caracteres), `means` (o que quer dizer, de 2 a 160) e
`created_at`. **`assistant_word_decision`** — cada decisão sobre ela, numa linha nova:
`word_id`, `decided_by`, `decision` (`aprovada`, `recusada` ou `retirada`), `reason` (o
motivo, obrigatório para recusar e retirar) e `created_at`. A situação é a última decisão
(`app_palavra_aprovada`). **Quem decide:** a coordenação da casa da palavra, a
Coordenação Geral e o Gestor Geral (`app_decide_palavra`). **Quem lê a proposta:** quem
ensinou, quem decide e a TI; **a palavra aprovada**, todos, porque é ela que a Acolhe+AI
de todos entende. Nada se apaga nem se reescreve: aprovar e recusar só o que espera,
retirar só o aprovado (gatilho `app_ordem_da_decisao_da_palavra`).

## Inventário — 178 tabelas por partição

| Partição | Tabelas |
|---|---|
| identity (22) | institution, house, app_user, user_house_assignment, work_schedule, shift_assignment, user_session, login_attempt, audit_event, institutional_device, staff_role_grant, house_capacity_change, user_invite, house_shift_hours, app_user_role_period, shift_draft, shift_draft_item, auth_segredo, reset_request, house_night_sheet, evento_a_sair, user_favorite_screens |
| people (44) | person, care_episode, house_stay, profile_detail, health_condition, food_restriction, document, document_version, benefit_record, memory_record, memory_photo, transfer_request, transfer_message, admission_record, judicial_record, person_credential, person_correction, profile_detail_change, person_contact, family_stay, family_stay_note, outing_permission, kitchen_request, house_field_permission, birthday_ack, contact_visit_change, visit, visit_correction, kitchen_request_change, pia_aviso, document_due_notice, child_outing, memory_photo_person, person_contact_change, technical_session, technical_session_attachment, document_text, reavaliacao_aviso, photo_change, cadastro_nao_se_aplica, encontro_ou_visita, house_visit_limit, visit_wait, contact_bar |
| shifts (16) | shift, handover, handover_receipt, handover_note, ata, ata_note, ata_note_attachment, ata_addendum, ata_episode, ata_episode_ack, general_night_ata, general_night_house_entry, general_night_house_amendment, ata_read_request, ata_write_request, shift_fim_aviso |
| incidents (9) | incident, incident_person, incident_protected, incident_restraint, incident_synthesis, external_communication, incident_attachment, incident_notice_pending, incident_notice_sent |
| medications (18) | prescription, medication_schedule, medication_administration, medication_stock, medication_stock_movement, medication_protocol, medication_authorization, medication_protocol_change, prescription_restriction_change, medication_purchase, medication_purchase_item, medication_purchase_change, medication_purchase_document, house_expense_kind, house_closing_day, house_closing, prescription_document, family_stay_medication |
| activities (9) | activity, activity_assignment, activity_acknowledgement, activity_execution, substitution_request, commitment, commitment_exception, commitment_house_change, activity_bulk |
| nursing (19) | health_encounter, health_evolution, health_confidential_change, nursing_triage, health_summary_issue, education_support, education_evolution, education_concept, education_link, education_link_change, education_grade, education_link_notice, education_attendance, hospitalization, hospitalization_note, hospitalization_note_attachment, hospitalization_medication, hospitalization_companion, hospitalization_diary_reader |
| reports (7) | followup, followup_source, report_document, report_delivery, export_log, life_milestone, followup_return |
| checks (6) | collective_check, check_result, check_result_amendment, check_bulk, house_check_model, check_result_addendum |
| notifications (5) | notification, escalation, escalation_level, push_subscription, notification_push |
| archive (2) | archive_item, archive_attempt |
| alignments (9) | team_meeting, team_agreement, agreement_change, meeting_agenda_item, house_statute, staff_alignment, staff_alignment_reply, staff_alignment_addendum, staff_of_month |
| routine (3) | routine_version, routine_item, routine_from_transfer |
| assistente (3) | assistant_suggestion, assistant_word, assistant_word_decision |
| statements (3) | witness_option, statement, statement_request |
| sync (2) | offline_operation, sync_conflict |
| relogio (1) | implantacao_evento |

Cada partição guarda as próprias migrações. Remover um módulo é remover a
pasta dele — e é por isso que a lista acima é por partição, e não por assunto.

### `prescription.suspended_at` e `suspended_by` — quando o remédio foi suspenso (fase 186, medications/1642)
O INSTANTE E O AUTOR DA SUSPENSÃO, na própria prescrição: antes só existiam na
auditoria, que o educador não lê. Grava a suspensão (`medications.service`); as
anteriores à migração receberam o que a auditoria registrou. Lê a folha *o que
mudou desde o meu último plantão* (`reports/o-que-mudou.service.ts`).

### `implantacao_evento` — a saúde da implantação (fase 185, relogio/1641)
O QUE RODA SOZINHO DEIXA DITO QUE RODOU: `tipo` (`backup`, `restauracao`,
`relogio`, `fim_do_plantao`, `email`, e desde a fase 220, relogio/1657, `base`
 e `copia_arquivos`), `ok`, `em` e `detalhe` (jsonb, só
metadado: números e códigos, nunca endereço, nome ou caminho; acima de 1000
caracteres é recusado). Escreve `app_anotar_implantacao`, chamada pelo relógio,
pelo aviso de meia hora, pelo `MailGateway` e, pelo `psql`, pelo `backup.sh` e
pelo `restaurar.sh --ensaio`. Imutável (gatilho recusa UPDATE e DELETE). Ninguém
lê nem escreve direto: `app_saude_da_implantacao` devolve, por tipo, o último
evento, o último que deu certo e as falhas de sete dias, e a fila do Drive em
contagens; só para Gestor Geral, Coordenação Geral e conta técnica.

### `auth_segredo` — o segredo do sal falso da entrada
UMA LINHA SÓ (fase 293, identity/1687): `valor`, 32 bytes sorteados na instalação. A
`auth_sal` tira dele, com o e-mail, o sal falso e fixo de quem não tem conta, para a
resposta da entrada não contar quais e-mails existem. Ninguém da aplicação lê nem
escreve: só as funções `auth_*`. A senha é conferida dentro do banco (`auth_entrar`,
`auth_trocar_minha_senha`, `auth_reautenticar`, `auth_concluir_convite`), e o papel da
aplicação não lê a coluna `app_user.password_hash`.

### `reset_request` — os pedidos do esqueci minha senha
CADA PEDIDO, PELO BLOCO DO ENDEREÇO (fase 296, identity/1689 e 1690): `user_id` (a
conta, nula quando o e-mail não tem conta), `bloco` (o endereço como a trava o conta:
`app_bloco_do_endereco`, o /64 no IPv6), `enviado` e `segurado` (`endereco` ou `teto`).
Nunca o que foi digitado. Quem escreve e lê é só a `auth_pedir_nova_senha`: dez pedidos
por hora do mesmo bloco (o segurado é anotado uma vez por janela), e acima de sessenta
e-mails por hora na instituição segura só quem já recebeu um na hora. Acima do teto, a
auditoria anota `auth.reset_teto` uma vez por hora, sem autor (é da instituição, não da
conta), e a saúde da implantação anota o e-mail que não saiu. Pedido da própria máquina
não conta por endereço e só deixa linha quando sai e-mail. RLS ligado e nenhum acesso da
aplicação, como a `login_attempt`; sem prazo de guarda até a decisão do DPO
(PARA-A-REUNIAO §0 C1).

### `app_user.profissao` — a profissão de quem é da equipe técnica
UMA COLUNA DA CONTA (fase 322, identity/1722): `assistente_social`, `psicologa`,
`psicologo`, `psicopedagoga` ou `psicopedagogo`, a lista de `identity/profissao.regra.ts`.
Só existe para o cargo `equipe_tecnica` (CHECK), e o gatilho `trg_profissao_segue_o_cargo`
a tira quando o cargo muda. Quem a grava é `app_definir_profissao`, com a mesma conferência
da edição da conta; a aplicação só lê, e o nome de outra pessoa sai por
`app_user_profissao(pessoa)`. Ela aparece na etiqueta ao lado do nome, no lugar de *Equipe
técnica*, e não muda o que a pessoa faz no sistema.

### `app_user_role_period` — o cargo da época
O CARGO DE CADA PESSOA, POR PERÍODO (fase 165, identity/1620): `user_id`,
`role`, `from_at`, `to_at` (nulo no período vigente), `changed_by`. Quem
escreve é o gatilho `trg_cargo_da_epoca` de `app_user`, em qualquer caminho que
troque o cargo: o período anterior é fechado, e um novo começa. Antes da
migração não havia histórico, e o cargo conhecido vale desde `-infinity`.
Quem lê é `app_user_cargo_em(pessoa, instante)`: a linha da ATA, o pedido de
leitura, a escala, o trabalho da equipe e o relatório da internação mostram o
cargo de QUANDO o registro foi feito. RLS ligado e nenhuma política: só as
funções leem.

### `followup_return` — a devolução do acompanhamento (fase 181, reports/1638)
QUEM APROVA DEVOLVE, COM MOTIVO: `followup_id`, `house_id`, `eixos` (jsonb com os
quatro eixos como estavam quando foram devolvidos), `written_by` (quem os
redigiu), `reason` (mínimo 15 caracteres), `returned_by` e `returned_at`. Escreve
`app_return_followup`, que confere o alcance, o cargo (coordenação e Gestor
Geral), a situação (aguardando aprovação) e que quem devolve não é quem redigiu;
o acompanhamento volta a rascunho. Lê quem lê o acompanhamento (a política
pergunta à de `followup`).

### `activity_bulk` — "concluí as coletivas até agora" (fase 181, activities/1640)
O ATO DECLARADO, COM NOME: `house_id`, `quantos`, `declared_by`, `declared_at`.
Imutável (gatilho recusa UPDATE e DELETE). Cada `activity_execution` marcada pelo
ato leva o `bulk_id`. Só entram as atividades coletivas pendentes com horário até
agora, fora remédio, saúde, urgência e o que espera ciência.

### `shift_fim_aviso` — a meia hora antes do fim do plantão (fase 180, shifts/1637)
A MARCA DE QUE O TURNO JÁ FOI AVISADO: `id` (a chave do aviso ao líder),
`house_id`, `on_date`, `period` e `avisado_em`, com a chave primária em
casa, dia e período. **Não guarda quem foi avisado, de propósito** (§10.5: o aviso
é do turno corrente e não acumula por pessoa). Quem escreve e lê é
`app_plantao_terminando(casa, minutos, instante)`, que o `fim-do-plantao` chama
de dez em dez minutos: na primeira passada dentro da meia hora final ela põe a
marca e devolve quem da escala (educador e Líder Diurno) ainda não assinou a
passagem; nas seguintes, nada. RLS ligado e nenhuma política.

### `shift_draft` e `shift_draft_item` — o mês como rascunho
REPETIR A ESCALA DO MÊS ANTERIOR (fase 165, identity/1621). `shift_draft`: a
casa, o `month` (primeiro dia), quem criou, e `published_*` ou `discarded_*`
(com `discard_reason`); um rascunho aberto por casa e mês. `shift_draft_item`:
`user_id`, `on_date`, `period`, horários, `note`, `source_assignment_id` (o
plantão copiado; nulo quando incluído à mão), `added_by`, e `removed_*` (retirar
marca, não apaga). Mora FORA de `shift_assignment` de propósito: nove funções
leem a escala, e nenhuma delas pode cobrar um plantão que ainda é rascunho.
Cada dia copia o mesmo dia da semana 28 dias antes (56, se cair no próprio mês).
Só quem monta a escala vê e edita; publicar leva as linhas vivas para
`shift_assignment`. Funções: `app_repetir_escala`, `app_rascunho_da_escala`,
`app_rascunho_incluir`, `app_rascunho_retirar`, `app_publicar_rascunho`,
`app_descartar_rascunho`.

### `hospitalization_note` — o anexo da internação (fase 165, nursing/1622)
Ganhou `doc_category` (receita, atestado, relatório médico, exame,
encaminhamento, foto de documento, outro; só onde há anexo), `sha256` e
`size_bytes`. O mesmo arquivo duas vezes na mesma internação é recusado
(`uq_anexo_da_internacao`), conferido antes de gravar no disco.

### `health_condition` e `food_restriction` — a porta que faltava (fase 166, people/1623)
As duas tabelas existiam desde a 0020 e só a semente de dados as escrevia.
Ganharam `ended_at`, `ended_by` e `end_reason`: encerrar é marcar, com quem e
por quê, e a linha continua no banco. Quem escreve é
`SaudeDoPerfilService` (`POST /people/:id/health-conditions`,
`POST /people/:id/food-restrictions` e os dois `.../end`), para Enfermagem,
equipe técnica, coordenação e gestão; as políticas `hc_insert`/`fr_insert`
passaram a conferir também `app_person_in_scope` (antes só o cargo).

**O laudo junto do registro (fase 217, people/1654).** O `document` ganhou
`health_condition_id` e `food_restriction_id`: o laudo ou a receita entra na
pasta da saúde já dizendo a que alergia, condição ou restrição responde. No
máximo uma das duas, só na categoria `saude`, e da mesma criança (gatilho
`document_registro_de_saude`, que também recusa mudar a ligação depois). O
perfil traz `documentos` em cada registro. E a política `doc_insert` passou a
conferir a casa (antes só o cargo; quem recusava a outra casa era o
`RETURNING` do serviço, que passa a linha nova pela política de leitura).

### `house_shift_hours`
O horário dos turnos de CADA CASA (fase 159, identity/1580). A casa diz o
**diurno**; o noturno é o resto do dia, e é isso que impede buraco e
sobreposição entre os dois. Quem não configurou nada fica no padrão da
Fundação (08:00–20:00), e a regra inteira — `app_turno_de`,
`app_janela_do_turno`, `app_periodo_da_hora` — pergunta por aqui, com a casa.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `house_id` | uuid | |
| `diurno_de` / `diurno_ate` | time | minuto cheio; `00:00 < de < ate < 23:59` |
| `valid_from` | date | sempre o dia SEGUINTE ao da mudança: ATA que passou não muda |
| `reason` | text | opcional |
| `set_by` / `set_at` | | quem mudou e quando |

Só cresce: cada mudança é uma linha, e a que vale num dia é a de maior
`valid_from` até ele — no empate, a mais recente. Quem grava é
`app_definir_horario_da_casa` (coordenação, Líder Diurno e equipe técnica da
casa), que também escreve a auditoria com a casa.

### `house_night_sheet` — a folha da noite da casa
Os telefones e o que fazer em cada situação, para quem está no plantão (fase 357,
identity/1763). Cada casa escreve a sua, sem lista fixa; cada gravação é uma linha nova,
vale a mais nova, e nada se apaga.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `house_id` | uuid | a casa |
| `phones` | jsonb | lista de `{nome, numero, nota?}`, até 40 (a folha inteira até 200000 bytes) |
| `guidance` | jsonb | lista de `{titulo, texto}`, até 20 |
| `written_by` / `written_at` | | quem escreveu e quando |

A aplicação não lê nem escreve a tabela: lê pela `app_folha_da_noite` (quem está ativo e
alcança a casa) e grava pela `app_gravar_folha_da_noite` (equipe técnica e coordenação ativas
na casa, a Subgerência incluída), que confere cada campo e audita `house.folha_da_noite` com as
contagens, nunca os números nem os textos. A gravação diz a versão que a pessoa abriu
(`p_base`), trava a casa (`pg_advisory_xact_lock`) e recusa com `folha_mudou` (409) quando outra
pessoa gravou depois; um gatilho (`trg_folha_da_noite_nao_muda`) recusa UPDATE e DELETE de qualquer
papel. As versões antigas são só de guarda: nenhuma tela as lê, e a pergunta de quanto tempo guardar
o celular pessoal de sobreaviso está com o DPO (PARA-A-REUNIAO C14).

### `user_favorite_screens` — os favoritos de cada pessoa
As até cinco telas que a pessoa escolheu para a barra de baixo do celular e o alto da coluna
do computador (fase 390, identity/1802). Ficam com a pessoa, e valem em qualquer aparelho em
que ela entrar. Cada escolha é uma linha nova, vale a mais nova, e nada se apaga.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `user_id` | uuid | a pessoa |
| `telas` | text[] | as chaves das telas, na ordem da barra, de 1 a 5; nulo é voltar ao padrão do cargo |
| `saved_at` | timestamptz | quando escolheu |

A aplicação não lê nem escreve a tabela: lê pela `app_meus_favoritos` e grava pela
`app_gravar_favoritos`, as duas só para a própria conta ativa. O servidor confere antes, pela
`favoritos.regra.ts` (a mesma do protótipo), que cada tela é do cargo de quem escolhe.

### `kitchen_request_change` — e o que a fase 162 mudou na cozinha
O HISTÓRICO DE CADA PEDIDO EDITADO (people/1610): `request_id`, `house_id`,
`before` e `after` (jsonb com data, quantidade, finalidade, observação e a quem
entregar), `reason` (mínimo 5 caracteres), `changed_by`, `changed_at`. Só cresce.
Quem grava é `app_editar_pedido_cozinha` — quem pediu, a coordenação, a técnica
e o líder, enquanto o pedido estiver aberto e a data dele não tiver passado
(decisão de 26/09); depois do dia, só cancelar. A mesma função escreve a
auditoria com a casa.

E `kitchen_request.batch_id`: o "Selecionar todos" grava UM PEDIDO POR CRIANÇA
(decisão de 26/09), juntos e tudo-ou-nada, por `app_pedir_a_cozinha_em_lote`; o
`batch_id` liga os pedidos do mesmo gesto. Cancelar um não mexe nos outros.

### `medication_purchase_item` — e o que a fase 161 mudou no armário
OS ITENS DA NOTA FISCAL (medications/1600): `purchase_id`, `house_id`,
`medication`, `quantity` (> 0), `unit`, `unit_cents` (valor unitário, em
centavos), `lot`, `expires_on`. Só cresce, como a nota. Sem total informado, o
total da nota é a soma dos itens com valor; com os dois, a diferença é AVISADA
(frete, desconto) e não recusada. **A nota é separada do armário** (decisão de
26/09): lançar a nota não dá entrada em nada.

Na mesma migração:
* `medication_purchase.supplier_cnpj` — 14 dígitos, conferidos pelos dígitos
  verificadores no serviço. Com o número da nota (`invoice_ref`, sem caixa nem
  espaço), é a chave de **nota repetida**: `uq_nota_da_casa` recusa a segunda na
  mesma casa, e `app_registrar_nota_de_compra` recusa antes, dizendo quando e por
  quem a primeira entrou. A versão de 13 argumentos da função antiga saiu.
* `medication_stock_movement` ganhou `lot`, `lot_expires_on` e `origin` (compra,
  doação, farmácia pública, família, hospital, outro) — só na entrada — e dois
  tipos: `perda` e `devolucao`, ao lado do `descarte`. Cada saída que não é dose
  tem motivo de pelo menos 10 caracteres e não tira mais do que há.
* **O saldo pode ficar NEGATIVO** (decisão de 26/09): a dose confirmada tirava 1
  com `greatest(quantidade - 1, 0)`, e com o armário em zero o saldo ficava em 0
  enquanto o movimento `consumo` era gravado — duas contas que discordavam sem
  ninguém saber. Agora o saldo desce, e a tela diz *"saiu mais do que havia
  registrado — conferir o armário"*. A dose nunca é bloqueada.
* As políticas `mov_insert` e `stock_update` eram `WITH CHECK (true)`: a chave
  estrangeira não confere alcance, e uma consulta direta escrevia movimento no
  armário de outra casa. As duas passam a conferir a casa.

### `medication_purchase_change` e `medication_purchase_document` — a nota que se completa, se corrige e se retira
Decidido pelo dono em 02/12 (fase 342, medications/1753): *quero que seja possível alterar,
remover e adicionar novos custos*, e *quantas fotos quiserem das notas e comprovantes e DACTEs ou
DANFEs*.

`medication_purchase_change` — o que mudou numa nota: `purchase_id`, `house_id`, `changed_by`,
`changed_at`, `kind` (`completada`, `corrigida`, `retirada`, `devolvida`, `papel_tirado`), `reason`
(obrigatório quando um valor já lançado é trocado, na retirada, na devolução e no papel tirado),
`before_data` e `after_data` (jsonb, só os campos que mudaram). Só cresce; a aplicação não escreve
nela por fora das funções (`WITH CHECK (false)`).

`medication_purchase_document` — os papéis da nota, quantos forem: `kind` (`nota`, `danfe`,
`dacte`, `comprovante`), `display_name`, `storage_key` (não concedida ao `rede_app`: sai só pela
`app_abrir_papel_da_nota`, que registra a abertura), `mime`, `size_bytes`, `sha256`, `added_by`,
`added_at`, e `removed_at`, `removed_by`, `remove_reason` para o papel tirado por engano: ele sai da
nota e da prestação, e o arquivo fica. O papel que estava guardado na própria nota
(`medication_purchase.storage_key`) virou o primeiro papel dela na migração; a nota nova não
grava mais papel na própria linha.

Na mesma migração:
* `medication_purchase.access_key` — a chave de acesso do DANFE ou do DACTE, 44 caracteres (as
  posições do CNPJ podem ter letras), conferida pelo dígito no servidor
  (`kernel/common/chave-da-nota.regra.ts`); opcional. Com ela, o CNPJ e o número escritos têm de
  ser os que ela diz, e o que ficou em branco se completa por ela. `uq_chave_da_nota_na_casa`.
* `medication_purchase.withdrawn_at`, `withdrawn_by`, `withdraw_reason` — a nota retirada por
  engano: sai das somas (a lista, o Word, as métricas e o ranking das casas) e fica na lista.
  `uq_nota_da_casa` e `uq_chave_da_nota_na_casa` valem só entre as que contam, para a certa
  entrar depois da retirada; a devolução recusa a nota que já está lançada de novo.
* `medication_purchase_item.replaced_at` (o item trocado numa correção fica, marcado) e
  `added_at` (a ordem do papel).
* A mesma nota noutra casa da instituição avisa e não trava (`app_nota_noutra_casa`): a pessoa
  confirma que a compra foi dividida e segue. O aviso não diz nada da outra casa.

### `house_expense_kind`, `house_closing_day` e `house_closing` — o financeiro da casa
Decidido pelo dono em 02/12 (fase 343, medications/1754): *o gasto não é por criança, é a soma de
todo o coletivo da casa*; os oito tipos da Fundação e mais os da casa, *cada um com sua realidade*;
o fechamento mensal *nas datas que cada casa quiser*.

`house_expense_kind` — os tipos de gasto: os oito da Fundação (`house_id` nulo, `code`:
`medicamentos`, `alimentacao`, `limpeza`, `reparos`, `escolar`, `vestuario`, `transporte`, `outros`)
e os da casa, criados pela técnica e pela coordenação (`created_by`). O da casa se arquiva
(`archived_at`, `archived_by`) e o que já foi lançado nele continua nele; o da Fundação, a casa não
arquiva: a Fundação o aposenta por migração, com `archived_at` e o motivo em `retired_reason`, sem
`archived_by` (fase 346, medications/1755: o `alimentacao` saiu, porque a comida das casas é comprada
pelo Pão e fica com as cozinhas). O nome de um tipo aposentado da Fundação não volta como tipo da casa. `medication_purchase.kind_id` diz o tipo de cada nota: a tabela é a nota da casa, e o nome
vem de quando só havia remédio.

`house_closing_day` — o dia em que a casa fecha o mês: 0 é o último dia do mês, de 1 a 28 aquele
dia. Vale o último escolhido (`set_by`, `set_at`); só cresce. O período que contém um dia sai de
`app_periodo_da_casa`.

`house_closing` — o fechamento: `period_start`, `period_end`, `closed_by`, `closed_at` e o `summary`
(o resumo daquele instante: o gasto por tipo e o que estava a conferir). Fechado, o período não
recebe nota nova, correção, retirada nem papel: a trava é o gatilho `app_trava_da_nota`, na nota,
nos itens e nos papéis, e vale para todo caminho. Reabrir é da coordenação, com o motivo
(`reopened_at`, `reopened_by`, `reopen_reason`); a linha fica, e o fechamento seguinte é outra. O
mesmo gatilho diz quem mexe em que nota: a técnica, o Líder Diurno e a coordenação em todas; a
Enfermagem e o Gestor Geral, só na de remédio.

### `visit` e `visit_correction`
QUEM VISITOU, e não só quem podia (fase 160, people/1592). Até aqui o sistema
sabia quem estava autorizado (1120, 1500) e não sabia quem veio.

`visit` — uma linha por visita: `house_id`, `person_id`, `contact_id` (o
visitante autorizado, nunca nome digitado), `document_checked` (que documento
foi conferido no portão — obrigatório), `started_at`/`started_by`,
`start_note`, `exception_reason` (preenchido só quando a entrada foi fora do
combinado, com o motivo de quem abriu a exceção), `ended_at`/`ended_by`,
`end_note`. Índice único parcial por `contact_id WHERE ended_at IS NULL`: uma
visita aberta por visitante — o toque duplo no portão não conta duas.

`visit_correction` — a visita esquecida aberta, ou com a hora errada:
`before_start`/`before_end`, `after_start`/`after_end`, `reason` (mínimo 10
caracteres), `corrected_by`/`corrected_at`. Só cresce.

Quem grava são as funções `app_iniciar_visita`, `app_encerrar_visita` e
`app_corrigir_visita`, e todas escrevem a auditoria com a casa. Fora do dia, da
hora ou da **validade** (`person_contact.visit_valid_from`/`visit_valid_to`,
também da 1592, junto com `rg` e `social_name`), ou com a criança fora da casa,
a entrada é recusada — salvo exceção com motivo da coordenação, da técnica ou
do líder (`app_abre_excecao_de_visita`). A PORTARIA registra só na casa em que
tem vínculo (`app_registra_visita`), e não lê `visit` pela tabela:
`app_house_in_scope` responde NÃO a ela (identity/1591), e o que ela vê vem de
`app_portaria_da_casa`. A contagem por criança existe só no perfil dela
(decisão de 26/09): nenhuma consulta compara crianças.

### `child_outing`
QUEM SAIU PELO PORTÃO, e não só quem podia (fase 207, people/1650). A 1020 dizia
se a criança pode sair sozinha; esta tabela diz quando ela saiu e voltou.

`child_outing` — uma linha por saída: `house_id`, `person_id`, `alone` (saiu
sozinha), `with_whom` (com quem, obrigatório quando não foi sozinha),
`destination`, `expected_back_at` (a hora combinada de volta, no relógio da
instituição), `left_at`/`left_by`/`left_note`, e a volta, preenchida uma vez:
`returned_at`/`returned_by`, `returned_registered_at` (quando a volta foi
registrada, que pode ser depois) e `return_note` (obrigatória quando a volta é
registrada mais de quinze minutos depois). Índice único parcial por `person_id
WHERE returned_at IS NULL`: uma saída aberta por criança.

Quem grava são `app_registrar_saida_acolhido` e `app_registrar_volta_acolhido`,
pela portaria (na casa em que tem vínculo) e pela equipe da casa
(`app_registra_visita`). **Sozinha, só sai quem tem a autorização vigente como
liberada**: sem registro é sem autorização, e quem não pode sair sozinha sai com
o nome de quem vai junto. O portão lê pela `app_portaria_acolhidos`, que devolve o
que vale, quem decidiu e desde quando, **e nunca o motivo**. Na mesma migração, a
`app_definir_saida_sozinho` passa a aceitar a decisão do educador, do líder, da
equipe técnica e da coordenação (pedido de 12/10).

### `memory_photo_person` (e a miniatura em `memory_photo`)
QUEM APARECE NA FOTO (fase 209, people/1651). O pedido de 12/10 foi reconhecer o
rosto da criança nas fotos; não entrou, porque é dado biométrico de criança, e o
que entrou é a pessoa marcar quem aparece.

`memory_photo_person` — uma linha por criança marcada numa foto: `photo_id`,
`person_id`, `house_id` (a casa da criança marcada, copiada para a política),
`image_authorized` (a autorização de imagem é de cada criança que aparece),
`tagged_by`/`tagged_at`, e a retirada: `removed_at`/`removed_by`/`removed_reason`
(motivo obrigatório). Índice único parcial por (`photo_id`, `person_id`) enquanto a
marca vale. Quem grava são `app_marcar_na_foto` (só criança da MESMA casa da foto,
e só a equipe da casa) e `app_desmarcar_da_foto`; quem lê o álbum da criança marcada
é `app_fotos_em_que_aparece`.

`memory_photo.thumb_key`/`thumb_mime` — a miniatura feita no aparelho (por volta de
320 px), que a lista do álbum usa; a foto inteira abre no toque e vai à auditoria, a
miniatura não.

### `house_check_model`
AS CHAMADAS DA CASA (fase 211, checks/1652). O pedido de 12/10: o café, o almoço,
a janta e a ceia definidos uma vez, com o nome, o horário, quantas pessoas costumam
estar e uma cor, para a Chamada mostrar o dia já montado.

`house_check_model` — uma linha por chamada da casa: `house_id`, `kind` (o tipo do
enum `check_type`), `title` (3 a 60 letras), `at_time`, `people_count` (1 a 200, ou
em branco), `color` (o código de uma cor de `frontend/src/cores-da-casa.ts`), quem
criou e quando, e o fim: `ended_at`/`ended_by`. **Mudar é encerrar e abrir outra**,
com `replaces` apontando para a de antes; nunca se reescreve. A chamada feita guarda
o nome que tinha no dia (`collective_check.title`), e o modelo de hoje não muda o
passado. Quem grava são `app_salvar_modelo_de_chamada` e
`app_encerrar_modelo_de_chamada`, só pela coordenação, a equipe técnica e o Líder
Diurno (`app_define_chamadas_da_casa`); quem lê é a equipe da casa, pela política.
A cor diz QUAL chamada é, e nunca se a chamada foi bem.

### `photo_change`
A FOTO QUE NÃO SE APAGA (fase 274, people/1669). A foto de identificação da criança e a 3×4 do
familiar se trocavam por cima, e o banco esquecia a de antes. Agora cada troca e cada retirada
guardam uma linha: `person_id`, `contact_id` (nulo quando a foto é da própria criança),
`action` (`trocada` ou `retirada`), `previous_key`, `previous_mime`, `previous_at` e
`previous_by` (a foto de antes e quem a pôs), `changed_by`, `changed_at` e `reason`
(obrigatório na retirada). O arquivo continua no armazenamento. Lê quem alcança a criança;
escreve só a equipe técnica e a coordenação (`QUEM_POE_FOTO`), conferido também na política.

### `person_contact_change`
O CONTATO CORRIGIDO (fase 215, people/1653). Antes só se acrescentava e encerrava
contato; o telefone que mudou obrigava a encerrar e cadastrar de novo, e o contato novo
perdia a marca de visita e a foto.

`person_contact_change` — uma linha por correção: `contact_id`, `person_id`,
`changed_by`, `changed_at`, `reason` (obrigatório) e, em `before`/`after` (jsonb),
só os campos que mudaram (`name`, `bond`, `bond_other`, `phone`, `note`, `cpf`).
Escrevem a equipe técnica e a coordenação, como no cadastro; lê quem alcança a criança.
A aproximação restrita não se corrige por aqui.

### `technical_session` e `technical_session_attachment`
O ATENDIMENTO DA EQUIPE TÉCNICA (fase 218, people/1655). A psicóloga, a psicopedagoga
e a assistente social registram o atendimento da criança, com os arquivos (o desenho
fotografado, a folha da atividade, o relatório digitalizado).

`technical_session` — `person_id`, `area` (`psicologia`, `psicopedagogia`,
`servico_social`, `pedagogia`, `outra`), `area_other` (obrigatório quando `outra`),
`happened_on` (nunca depois de `app_hoje()`), `happened_time` (a hora em que aconteceu, desde a fase 275,
people/1670; nula nos de antes), `summary` (o que foi trabalhado), `setting` (`interno` ou `externo`),
`place` (o local) e `professional` (quem atendeu, quando não é quem registrou), os três desde a fase 284
(people/1676; nulos nos de antes; a área `servico_social` se lê *Assistência Social*),
`form` (`individual`, `familiar` ou `coletivo`) e `group_id` (o mesmo em todos os registros de um atendimento com mais de
uma criança da casa), os dois desde a fase 309 (people/1716; nulos nos de antes),
`created_by`, `created_at`. `technical_session_attachment` — `session_id`, `person_id`,
`storage_key`, `sha256`, `mime`, `file_name`, `size_bytes`, `caption`, `created_by`,
`created_at`. Escrevem a equipe técnica e a coordenação; leem as duas e a gestão
(`atendimento-tecnico.regra.ts`). Sem UPDATE nem DELETE para o aplicativo. O nome da
área sai de `app_rotulo_da_area_do_atendimento`, que a lista de fontes do acompanhamento
usa, e o atendimento entra lá como fonte restrita, sem o que foi trabalhado.

### `document_text`
O TEXTO CONFERIDO DO PAPEL (fase 234, people/1662). A leitura do texto da foto ou do PDF
acontece no aparelho (`frontend/src/ocr.ts`, Tesseract com o português embutido, sem mandar
a imagem para fora), e o servidor guarda só o que a pessoa conferiu com o papel.

`document_text` — `document_id`, `version` (corrigir acrescenta; a anterior continua),
`texto` (até 20 mil letras), `origem` (`leitura_no_aparelho` ou `digitado`), `created_by`,
`created_at`. Lê quem lê o documento (a política passa pela de `document`, que esconde a
categoria que o cargo não alcança); guarda quem pode anexar documento ao perfil
(`app_can_edit_profile` ou `app_can_edit_health`). Sem UPDATE nem DELETE para o aplicativo.
A auditoria (`document.texto`) leva a versão, a origem e o tamanho, nunca o texto.

### `ata_note_attachment` e `hospitalization_note_attachment`
OS ANEXOS DA MENSAGEM (fase 233, shifts/1660 e nursing/1661). Pedido de 22/10: até dez
anexos por mensagem, na linha da ATA, no diário da internação, na ocorrência, no
atendimento técnico e na conversa da Acolhe+AI (`anexos-da-mensagem.regra.ts`, com o total
de 15 MB por envio).

`ata_note_attachment` — `note_id`, `house_id`, `storage_key`, `sha256`, `mime`,
`file_name` (neutro: `foto-1.jpg`, `documento-2.pdf`; o nome do aparelho não entra),
`size_bytes`, `position` (1 a 10), `created_by`, `created_at`. Lê quem lê a linha (a
política pergunta pela própria `ata_note`, a restrita inclusive); grava quem escreveu a
linha, na casa dela, na mesma transação. `hospitalization_note_attachment` — `note_id`,
`hospitalization_id`, `storage_key`, `sha256`, `mime`, `file_name`, `size_bytes`,
`doc_category`, `position`, `created_by`, `created_at`; lê quem lê a internação, e cada
anexo cai no dossiê da criança. O registro de antes da 233 continua com o anexo nas
colunas da própria `hospitalization_note`, e a leitura junta os dois. Sem UPDATE nem
DELETE para o aplicativo. A ocorrência e o atendimento técnico já guardavam um anexo por
linha (`incident_attachment`, `technical_session_attachment`) e só passaram a receber até
dez de uma vez.

### `commitment_exception`
Uma ocorrência desmarcada de um compromisso que continua valendo. Por DATA, com
motivo e autor. Não apaga nada: a agenda continua mostrando o dia, marcado.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `commitment_id` | uuid | o compromisso que continua vigente |
| `house_id` | uuid | |
| `on_date` | date | o dia desmarcado |
| `reason` | text | mínimo 5 caracteres — quem abrir a agenda depois precisa saber |
| `created_at` / `created_by` | | |
| `undone_at` / `undone_by` | | desfazer não apaga a linha: encerra-a |

Índice único parcial por `(commitment_id, on_date) WHERE undone_at IS NULL`:
uma exceção vigente por data, e o histórico das anteriores fica.

### `commitment_house_change`
A mudança de casa de um compromisso, quando a criança é transferida (fase 398, 1807). O
compromisso passa para a casa nova (`commitment.house_id`), e a data anterior à mudança
continua sendo da casa de antes na agenda. Só o banco escreve, pelo gatilho da `house_stay`
(`app_transferencia_leva_os_compromissos`); as duas casas leem.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `commitment_id` | uuid | o compromisso que mudou de casa |
| `from_house_id` / `to_house_id` | uuid | a casa de antes e a casa nova |
| `former_responsible_id` | uuid | quem respondia pelo compromisso e não trabalha na casa nova |
| `changed_at` / `changed_by` | | o instante da mudança, que é o corte da agenda, e quem aceitou |


### `routine_from_transfer`
O que era só da criança na rotina da casa de antes, copiado na transferência para a casa nova
decidir (fase 402, 1809; quem dispensou e quando fica escrito mesmo que o item entre depois, `dismissed_by` e `dismissed_at`, 1811). É cópia, e não ponta: a casa nova não lê a rotina de lá. Só o banco
escreve, pelo gatilho da `house_stay` (`app_transferencia_conta_a_rotina_dela`) e pela
`app_decide_a_rotina_que_chegou`; lê a casa nova.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `person_id` | uuid | a criança |
| `from_house_id` / `to_house_id` | uuid | a casa de antes e a casa nova |
| `kind`, `title`, `start_time`, `end_time`, `weekdays`, `instructions`, `transport` | | o item como estava no dia da mudança |
| `arrived_at` / `arrived_by` | | quando chegou e quem aceitou a transferência |
| `decision` | text | `entrou` ou `dispensado`; vazio enquanto ninguém decidiu |
| `routine_item_id` | uuid | o item que nasceu na rotina da casa nova, quando entrou |
| `decided_at` / `decided_by` | | quando e quem decidiu |

### `family_stay_note`
O relato da convivência familiar. **Uma tabela de linhas, e não de colunas em
`family_stay`** — e a diferença é a decisão inteira da fase 122.

A Fundação corrigiu o desenho antes de ele existir. O pedido de 15/09 era um
acompanhamento que *"fica aberto para ser preenchido por algum educador depois
de uma semana"*, e isso ia virar uma pendência com prazo. Em 16/09 ele voltou:

> *"Acho mais fácil não dar um prazo, mas deixar em aberto para ser registrado
> quando de fato tivermos uma informação. Assim, quando o jovem sair para a
> visita em casa, se abre essa pergunta para ser respondida depois — dessa
> forma não haverá uma pressão para arrancar a informação da criança. Mas isso
> pode ser registrado quantas vezes for necessário, por qualquer educador, tudo
> ficando no perfil do jovem."*

Uma coluna só aceita a última versão, e a última versão apaga a primeira. O que
ela contou na terça não substitui o que se observou no domingo: **soma**.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `family_stay_id` | uuid | a ida a que o relato pertence |
| `house_id` / `person_id` | uuid | copiados da saída, para a RLS desta tabela ser lida sozinha |
| `narrative` | text | mínimo 10 caracteres. Fato observado, nunca rótulo (§8.14) |
| `changed` | boolean | *"se houve alguma alteração, sim, tem que ser notificado"* — o único gatilho de aviso |
| `created_at` / `created_by` | | quem ouviu, e quando |

**O que a tabela NÃO tem, e é o ponto:** `status`, `prazo`, `vence_em`,
`fechado_por`. Não há como fechar um relato. Um campo de prazo viraria cobrança
sobre o educador, e o educador só teria uma forma de baixar uma cobrança dessas
— perguntar de novo para a criança.

**Quem escreve:** qualquer pessoa da equipe da casa, o educador inclusive.
`app_relatar_convivencia` não confere cargo, e isso está escrito lá dentro: a
criança conta para quem ela confia, e quem ela confia quase nunca é quem tem o
cargo mais alto. Exigir a técnica faria o educador contar para a técnica, que
escreveria — e o registro perderia o nome de quem ouviu.

**UPDATE e DELETE revogados.** Escreveu errado, escreve de novo: a linha nova
fica ao lado da antiga, com a hora das duas.

**O aviso sai do SERVIÇO, pelo barramento**, e não de dentro da função. A
partição `people` não pode depender de `notifications`, que é removível — sem o
módulo de avisos, ninguém é avisado, e o registro sobre a criança continua
funcionando.


### `memory_photo`
As fotos de uma vivência — **quantas forem**. Antes, `memory_record` guardava um
`storage_key`, e a educadora que voltava da festa com seis fotos registrava seis
vivências: seis vezes a mesma data, seis vezes a mesma descrição, e o álbum da
criança contando a festa seis vezes.

> *"Eles querem também ter foto das crianças no perfil […] podendo previamente
> visualizar o que está sendo hospedado e confirmar."*

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `memory_id` | uuid | a vivência a que a foto pertence |
| `person_id` | uuid | copiado da vivência, para a RLS desta tabela ser resolvida sozinha |
| `storage_key` / `mime` / `sha256` / `file_name` | | o objeto guardado |
| `photo_authorized` | boolean | **por foto**, e não por vivência: a festa pode ter uma foto com uma criança de outra casa, e a autorização dela é outra conversa |
| `position` | int | a ordem em que a educadora escolheu. Sem ela, seis fotos saem embaralhadas a cada consulta, e a primeira — que costuma ser a que ela escolheria para mostrar — deixa de ser a primeira |
| `created_at` / `created_by` | | |

**As fotos que já existiam MUDARAM DE LUGAR.** A migração 1320 move cada
`memory_record` com foto para uma linha desta tabela; as colunas antigas ficam
onde estão, com um `COMMENT` dizendo que são origem histórica e não são mais
lidas. Guardar o mesmo fato em dois lugares é como duas versões da verdade
começam.

**`UPDATE` e `DELETE` revogados.** Foto do álbum de uma criança não se apaga nem
se troca por outra (regra 3).

**Sem contador gravado.** Quantas fotos a vivência tem sai de `app_fotos_da_vivencia`
e de um `count` na leitura: um contador em coluna precisaria de gatilho para
ficar em dia, e um contador errado é pior do que contador nenhum — a tela diria
"3 fotos" e abriria duas.


### `check_result_addendum`
O adendo da chamada confirmada (fase 320, checks/1719, decidido pelo dono em 13/11). Confirmada a
chamada, a marcação não muda mais; a equipe técnica ou a coordenação escreve ao lado **o que de fato
aconteceu** com uma criança (`option_code`, uma das opções do tipo da chamada, conferida pelo servidor)
e o **motivo** (`note`, de 10 a 2.000 letras), com `written_by` e `written_at`. Guarda também a
`house_id` da chamada, para a política perguntar o alcance como conjunto.

**O adendo não troca a marcação.** A `check_result` fica como foi registrada, com quem marcou; um
segundo adendo é outra linha. A aplicação não escreve na tabela: só a `app_adendo_da_chamada`, que
recusa quem não é técnica nem coordenação, a chamada ainda aberta, a criança que não é da chamada e o
motivo curto. Ninguém atualiza nem apaga.

### `staff_alignment`, `staff_alignment_reply` e `staff_alignment_addendum` — o encontro de alinhamento
O encontro de alinhamento com quem trabalha (fase 322, alignments/1721, pedido e decisões do dono em 14/11).
A **`staff_alignment`** guarda um encontro: com quem (`subject_id`) e o cargo dela no dia (`subject_role`, alignments/1734: é ele que decide se a coordenação da casa lê), a casa da pessoa no dia
(`house_id`, nula para quem atende todas as casas), se é mensal, trimestral, semestral ou anual
(`periodicity`), o dia (`met_on`, nunca depois de hoje), os pontos positivos (`positives`, de 10 a 4.000
letras), o que podemos melhorar e os combinados (`to_improve`, `agreements`, opcionais), o próximo
encontro (`next_on`, depois do dia) e quando o relógio avisou quem registrou que ele chegou
(`next_noticed_at`, uma vez só), com `written_by` e `written_at`. **Não há nota nem pontuação.**
A **`staff_alignment_reply`** é a ciência da pessoa, uma por encontro, com o comentário dela (`note`,
opcional). A **`staff_alignment_addendum`** é o adendo de quem registrou (`note`, de 10 a 4.000 letras):
a correção que não apaga. Desde a fase 330 (alignments/1742) a própria pessoa também escreve nela, a
qualquer tempo, como resposta com o nome dela, e quem registrou é avisado. Quando quem registrou saiu, o
aviso do próximo encontro vai à coordenação da casa da pessoa (alignments/1743).

**Quem registra:** só a coordenação da casa, com quem trabalha na casa dela (menos outra coordenação), e a
Coordenação Geral, com todos abaixo dela (`app_alinha_com`). **Quem lê:** a pessoa, quem registrou, a
coordenação da casa (menos o encontro de outra coordenação) e a Coordenação Geral
(`app_le_o_alinhamento`, na política de leitura das três). A aplicação não escreve nelas: só as funções
`app_registrar_alinhamento`, `app_responder_alinhamento` e `app_adendo_do_alinhamento`, e o relógio marca o
aviso do próximo encontro pela `app_alinhamentos_que_chegam`. Ninguém atualiza nem apaga o que foi escrito.


### `staff_of_month` — o funcionário do mês
O funcionário do mês (fase 324, alignments/1728, pedido e decidido pelo dono em 14/11). Uma linha é uma
escolha: a casa (`house_id`, nula para o da Fundação), o mês (`month`, sempre o primeiro dia; o corrente ou o
anterior), a pessoa (`person_id`, nunca quem escolhe nem o Gestor Geral; na casa, quem trabalha nela) e o
porquê (`reason`, de 20 a 2.000 letras), com `chosen_by` e `chosen_at`. **Trocar é uma linha nova**: aponta
para a de antes (`replaces_id`, única) com o motivo (`change_reason`, de 10 a 2.000 letras), e a de antes
continua; vale a última da corrente. Uma escolha original por casa (ou pela Fundação) e mês. **Não há nota,
ponto nem ordem entre pessoas.** **Quem escolhe:** a coordenação da casa, o da casa; a Coordenação Geral, o da
Fundação (`app_escolhe_o_do_mes`). **Quem lê:** o da casa, quem trabalha na casa, a Coordenação Geral e o
Gestor Geral; o da Fundação, toda conta ativa da instituição (`app_le_o_do_mes`, na política de leitura). A
aplicação não escreve na tabela: só a `app_escolher_o_do_mes`. **Desde a fase 330**, o serviço mostra o
histórico e o motivo de cada troca só a quem escolhe e à gestão; a pessoa vê o que é dela, quem foi trocada
lê o motivo e é avisada, e o resto vê só quem vale no mês de agora.

### `cadastro_nao_se_aplica` — o que não se aplica no cadastro
O item do cartão *Para completar o cadastro* que não se aplica à criança (fase 330, people/1745): o RG ou o
cartão SUS do bebê, a família de quem não tem família cadastrável, a escola de quem não está em idade
escolar. Uma linha é a criança (`person_id`), a casa no dia (`house_id`), o item (`item`: `rg`, `cns`,
`familia` ou `escola`, a lista de `ITENS_QUE_NAO_SE_APLICAM`), o porquê (`reason`, com pelo menos 10
letras), `written_by` e `written_at`. **Quem grava:** a técnica, a coordenação e a gestão, pela
`app_cadastro_nao_se_aplica`; a aplicação não escreve direto, e nada se apaga. **Quem lê:** quem alcança a
criança, pelo perfil.

### `encontro_ou_visita` — os encontros e as visitas da criança
O encontro com a família, a visita familiar e a visita institucional (fase 352, people/1758, pedido do dono em
05/12), na aba Família e visitas do perfil. Uma linha é a criança (`person_id`), a casa no dia (`house_id`), o
tipo (`tipo`: `encontro_familiar`, `visita_familiar` ou `visita_institucional`), onde foi (`local`: `na_casa` ou
`fora`; na institucional, se o órgão veio à casa ou a criança foi a ele), o órgão (`orgao`, só e sempre na
institucional), quem esteve (`quem`), o dia (`ocorreu_em`, nunca futuro), o relato (`relato`, de 10 a 4.000
letras), `written_by` e `written_at`. **Quem grava:** quem acompanhou, a técnica, a coordenação, a gestão, os
líderes e os educadores, pela `app_registrar_encontro_ou_visita`; a aplicação não escreve direto, e nada se
apaga. **Quem lê:** quem cuida da criança e a Enfermagem; a portaria e a cozinha não.

### `house_visit_limit` — quantas visitas entram por hora em cada casa
O limite de entradas por hora de cada casa (fase 354, people/1760, pedido do dono em 05/12). Uma linha é a casa
(`house_id`), o limite (`per_hour`, de 1 a 60; NULL tira o limite), o porquê (`reason`), `set_by` e `set_at`;
vale a linha mais nova (`app_limite_de_visitas`). A hora é a do relógio da instituição (das 14h às 15h).
**Quem grava:** o Gestor Geral e a Subgerência, pela `app_definir_limite_de_visitas`; a aplicação não escreve
direto, e nada se apaga. **Quem lê:** quem registra visita na casa (a portaria e a equipe da casa).

### `visit_wait` — a visita que aguarda a casa no portão
Com a hora cheia, a portaria registra que a pessoa aguarda (fase 354, people/1760). Uma linha é a casa
(`house_id`), a criança (`person_id`), o visitante (`contact_id`), o documento conferido (`document_checked`), a
nota (`note`), `arrived_at` e `arrived_by`; a resposta da casa (`decision`: `liberada` ou `nao_liberada`, com
`decided_at`, `decided_by` e `decision_note`, obrigatória para não liberar); e o que aconteceu (`outcome`:
`entrou` ou `foi_embora`, com `outcome_at`, `outcome_by`, `outcome_note` e, se entrou, a `visit_id`). Uma espera
aberta por visitante. **Quem grava:** a portaria (`app_visita_aguardar`, `app_visita_desfecho`) e a equipe da
casa (`app_visita_decidir`: educador, líderes, técnica e coordenação); a aplicação não escreve direto, e nada se
apaga. **Quem lê:** a portaria pelo portão (`app_esperas_do_portao`) e quem alcança a casa.

### `contact_bar` — quem não pode entrar na casa
A equipe técnica ou a coordenação marca, no contato da criança, que a pessoa não pode entrar (fase 356,
people/1762, escolhido pelo dono em 06/12; era o F19). Uma linha é o contato (`contact_id`), a criança
(`person_id`), a casa em que ela estava (`house_id`), até quando (`valid_to`, NULL sem data), o motivo (`reason`,
de 10 a 500 caracteres), `created_by` e `created_at`; e o fim (`ended_at`, `ended_by`, `end_reason`, os três juntos).
Um impedimento aberto por contato; o vencido deixa de valer sozinho e fecha quando outro é marcado. Vale também para a mesma pessoa cadastrada como contato de outra criança da mesma casa, pelo CPF (`app_contato_impedido`, que a aplicação pergunta para a folha em papel), e marcar fecha a espera aberta dela como *foi embora*. **Quem grava:**
técnica e coordenação ativas, com a criança no alcance (`app_impedir_contato`, `app_encerrar_impedimento`); a
aplicação não lê nem escreve a tabela, e nada se apaga. **Quem lê:** no perfil, quem lê os contatos vê a marca e até
quando, e o motivo só a técnica, a coordenação e a gestão (`app_impedimentos_da_crianca`); no portão, só o nome, a
foto e até quando, sem a criança e sem o motivo (`app_quem_nao_entra`). Um gatilho na `visit` e na `visit_wait`
recusa a entrada e a espera do contato impedido (`nao_pode_entrar`), também pela exceção da casa.

### `incident_notice_pending` e `incident_notice_sent` — o aviso da ocorrência por sair
A ocorrência é gravada numa transação e o aviso sai depois (fase 364, incidents/1767 e 1768). **`incident_notice_pending`:**
uma linha por ocorrência (`incident_id`, a chave), com a casa (`house_id`), quando nasceu (`created_at`), quando o aviso
terminou de sair (`sent_at`), até quando uma varredura a reservou (`claimed_until`), quando a varredura desistiu, três dias
sem sair (`gave_up_at`), e quantas vezes tentou (`attempts`). **`incident_notice_sent`:** cada destinatário que recebeu,
uma linha por ocorrência, tipo (`kind`: `relato` para a pessoa que teve o relato pedido, `nivel` para o nível do
escalonamento) e alvo (`target`: o identificador da pessoa ou o nome do nível), com `sent_at`. Nada do fato nas duas.
**Quem grava:** a pendência nasce só na transação que abriu a ocorrência, pela pessoa que abriu
(`app_ocorrencia_a_avisar`); as marcas e o fim, por ela logo depois de avisar ou pela varredura do servidor
(`app_ocorrencia_avisada`, `app_ocorrencia_concluida`). **Quem lê:** quem avisa, para saber o que falta
(`app_aviso_da_ocorrencia`), e a varredura, sem identidade, de minuto em minuto (`app_ocorrencias_por_avisar`). A
aplicação não lê nem escreve as tabelas.


### `evento_a_sair` — o evento do barramento guardado até sair
O barramento é do processo, e o ouvinte que falhava levava o aviso junto (fase 365, identity/1769). Hoje os três
eventos que têm ouvinte (`escalation.requested`, `notice.requested` e `document.closed`, a lista
`EVENTOS_GUARDADOS` do `event-bus.service.ts`, a mesma do CHECK) são guardados antes da entrega: uma linha por evento,
com o nome (`nome`), o corpo (`corpo`: identificadores, o título e o texto do aviso, que pode ter o nome da criança, como o da receita que vence; até 64 KB), a casa
(`house_id`), quem publicou (`actor_id`), quando nasceu (`criado_em`), quando saiu (`saiu_em`), quantas vezes a
varredura tentou (`tentativas`), até quando uma varredura o reservou (`reservado_ate`, cinco minutos) e quando ela
desistiu, três dias sem sair (`desistido_em`). Quando sai, ou quando a varredura desiste, **o corpo vai embora** e fica
só o metadado. **Quem grava e lê:** só o servidor, sem identidade (`app_guardar_evento`, `app_evento_saiu`,
`app_eventos_por_reenviar`); numa transação de usuário as três recusam, e a aplicação não lê nem escreve a tabela. Quem
já guarda o próprio aviso (a ocorrência, acima) publica com `guardar: false`. **`notification.evento_id`** (notifications/1770): o evento que fez o aviso direto, único, para a segunda entrega do mesmo evento não gravar outro aviso; e o escalonamento passa a levar o dia do evento (`app_emit_escalation(..., p_quando)`). As linhas da fila ficam depois de sair, só com o metadado (uns 180 bytes cada).

### `document.mirror_of` e `prescription_document.kind` — o espelho no dossiê
Nenhuma tabela nova: a fase 125 é **uma coluna em cada lado** e uma função.

> *"Se elas quiserem botar alguma bula, alguma receita, alguma coisa ali pela
> enfermagem, que já caia direto no perfil da criança."*

| Coluna | Tipo | Observação |
|---|---|---|
| `document.mirror_of` | text | de onde este documento foi espelhado, no formato `"tabela:id"`. **Nulo na maioria** — quase tudo é anexado direto no dossiê. Índice único parcial: **um espelho por origem** |
| `prescription_document.kind` | text | `receita` ou `bula`. `CHECK` com dois valores |

**`app_espelhar_no_dossie` aponta para o MESMO objeto guardado** — mesmo
`storage_key`, mesmo sha. Não há cópia do arquivo: duas cópias divergem no dia
em que alguém substituir uma delas, e a segunda continuaria parecendo verdadeira.

**A idempotência é `mirror_of`, e não é detalhe.** Sem ela, uma fila offline
reenviada ou um clique duplo no fim de um turno de doze horas criaria um
documento novo, e a pasta da criança encheria de receitas repetidas que ninguém
distingue.

**O espelho chega CONFERIDO.** Quem anexou na tela de origem olhou o arquivo, e
a prescrição já é de uma criança nomeada — o *"é desta criança"* está garantido
pela estrutura. Deixá-lo aguardando faria o contador de "falta conferir" subir
sozinho a cada prescrição, e contador que sobe sozinho é contador que a equipe
aprende a ignorar.

**A função não confere cargo, e está escrito lá dentro:** ela é chamada DEPOIS
de a tela de origem ter conferido quem pode anexar. Repetir a conferência
obrigaria esta função a conhecer as regras das outras telas, e é assim que duas
listas de cargos começam a divergir. O que ela confere é o **alcance da
criança**, que é dela mesma.

**A bula mora na mesma tabela da receita** porque é o mesmo fato: um papel
digitalizado preso a uma prescrição. Uma `prescription_leaflet` idêntica com
outro nome seria a mesma coisa escrita duas vezes, e a segunda esqueceria a
correção que a primeira recebesse. Ela segue a política restrita da receita por
razão prática: **o sigilo não está no papel, está no vínculo** — saber QUE bula
alguém guardou é saber qual remédio a criança toma.

**`medication_purchase` fica de fora.** Ela tem `house_id` e **não tem pessoa**:
a nota fiscal é compra da CASA, e o remédio serve a quem precisar dele.
