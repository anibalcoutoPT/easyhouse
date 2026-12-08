# 08 — Ecrãs do protótipo (especificação para reproduzir fielmente)

Fonte da verdade visual e de comportamento: **`docs/easyhouse-prototipo.html`**.
Cada ecrã do protótipo é uma função `V.<area>_<papel>_<separador>` dentro desse ficheiro
(ex.: `V.serv_cliente_procurar`). Para construir um ecrã: **abrir essa função, ler o HTML e o CSS que ela usa,
e reproduzir a mesma estrutura, textos, estados e interações** em Next.js (web) e, quando indicado, em Expo (app).

Procurar no ficheiro: `grep -n "V.serv_cliente_procurar=" docs/easyhouse-prototipo.html`.
Outras peças partilhadas no ficheiro: `houseSVG(stages)` (casa em corte que se constrói por etapas),
`roomsSVG(sel)` (planta da casa com divisões clicáveis), `ROOMS` (problemas por divisão → profissão),
`TABS` (separadores por papel), `USERS0` (contas de demonstração), `SUPER_ONLY` (separadores só da Direção),
`RX`/`I18N.en` (traduções), CSS no `<style>` do topo.

---

## 1. Sistema visual (copiar do `<style>` do protótipo v2)

Direção: "caderno de obra". Papel branco, linhas finas, casa desenhada como alçado técnico sobre papel quadriculado. Sem blocos de cor cheios, sem pílulas, sem sombras grandes.

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--bg` | #ffffff | #121614 | fundo |
| `--ink` | #1b2420 | #eceeea | texto (granito) |
| `--mut` | #59645e | #a3ada7 | texto secundário |
| `--line` / `--line2` | #e2e5e0 / #cfd4cd | #2a302c / #3a413c | linhas e bordas de campos |
| `--pan` | #f5f6f3 | #191e1b | painéis, papel quadriculado (`--grid` #eceee9) |
| `--acc` | **#1f4fb8 (azul-azulejo) em Construir**, **#a35f00 (ocre) em Serviços** | #5d86e6 / #e09a2e | cor da área ativa; `--acct` é o tom claro para selecionados |
| `--mint` / `--eco` / `--ecob` | #2f7d4a / #276b3e / #e9f4ec | | ECO, sucesso, passos concluídos |
| `--warn` / `--warnb` · `--bad` | #8a5300 / #fbf2e1 · #b3261e | | avisos · erros |

- Letra: **Schibsted Grotesk** em tudo (títulos 700 com tracking -0.025em; texto 15.5px/1.55; números tabulares).
- Raios: 8px (botões, campos, chips), 12px (cartões, painéis, listas), 14px (hero, modal). Bordas de 1px.
- Listas e tabelas como blocos únicos com separadores (não cartões soltos). Estatísticas numa faixa com divisórias.
- Barra lateral branca com ícone + nome do separador; ativo com fundo `--acct` e texto na cor da área. Em <760px passa a barra inferior.
- Modo claro e escuro (`light-dark()`), responsivo a 390px, foco visível.

## 2. Estrutura geral (todas as páginas autenticadas)

- **Rail** (barra lateral à esquerda; em mobile, barra inferior): logótipo, separadores do papel atual (`TABS`),
  com badge de contagem (função `cnt` do protótipo).
- **Topo**: seletor de área **Construir | Serviços** (área sem acesso mostra cadeado e abre o ecrã "sem acesso"
  com botão "Pedir acesso"), seletor de idioma PT/EN, utilizador atual (`WHO`) e "Trocar de utilizador" (só demo).
- **Linha de apoio**: "Estamos aqui para ajudar — Fale com uma pessoa da equipa, todos os dias das 8h às 22h."
- **Login** (`loginHTML()`): à esquerda, sobre papel quadriculado, marca + frase "Construir e cuidar da casa, com alguém do vosso lado." + casa completa em `houseSVG`; à direita o bloco **"Novo na EasyHouse? → Criar conta"** e a lista das contas de demonstração (em produção: email + palavra-passe).

### Registo de conta (`regHTML()`, 3 passos — rota `/registo`)

| Passo | O que tem |
|---|---|
| 1. Tipo de conta | 5 opções (`RTYPES`): **Cliente** e **Família** (acesso imediato), **Profissional de serviços** (validação 2 dias úteis), **Empresa de construção** e **Fiscal independente** (3 dias úteis). Nota: mediadoras e equipa entram por convite. |
| 2. Dados e documentos | Comuns: nome, email, telemóvel, distrito, palavra-passe (≥8). Por tipo: profissional (profissão, NIF, anos de experiência, atividade aberta), construtor (empresa, NIF, n.º alvará IMPIC, classe), fiscal (inscrição OE/OET, NIF), família (concelho, terreno), cliente (concelho). Documentos (`RDOCS`) por upload. Aceitar termos/RGPD. Validações com mensagem clara (`regSubmit()`). |
| 3. Validação | Para tipos com validação: "Pedido enviado", linha temporal (Conta criada → Documentos em análise → Conta ativa) e **Entrar e ver o estado**. Cliente/Família entram logo. |

### Estado da conta em validação (`regStatus(u)`)

Quem tem conta por validar vê só este ecrã: linha temporal, documentos enviados/em falta (com upload do que falta), mensagem da equipa quando pediram mais informação, ou motivo de recusa com contacto da linha de apoio. No topo: "Conta em validação".

## 3. Rotas (web) e onde aparece cada ecrã

Convenção: `/<area>/<papel>/<separador>`; backoffice em `/admin/<area>/<separador>`.
Coluna **App** = também na app Expo (perfis de uso no terreno).

### Construir (`build`)

| Papel | Separador | Rota web | Função no protótipo | App | O que tem (resumo) |
|---|---|---|---|---|---|
| Família | Início | `/construir/familia/inicio` | `V.casa_familia_inicio` | ✓ | Hero "A vossa casa em …" com `houseSVG` e % construída; "X de 7 etapas feitas. A seguir: …"; cartão da mediadora (resposta média 2 h, **Marcar chamada**); "O vosso percurso" (6 fases); "Próximos passos" (tarefas da família, marcar feito); agenda; "Dinheiro da obra" (pago / caução / por depositar) e **Ver a obra** |
| Família | Construtores | `/construir/familia/construtores` | `V.casa_familia_explorar` | ✓ | Filtros (distrito, solução, **Só ofertas ECO**, próximo início, obras em curso); cartões com €/m², avaliações, fiabilidade, selo ECO, **Ver perfil**, **Pedir opinião à Helena**; mapa esquemático de distritos (toque filtra); perfil em modal (equipa, €/h estimado, prazo previsto vs real, portefólio, avaliações) com **Pedir orçamento** (formulário: solução, m², anexo T0, orçamento total → **Enviar pedido**); CTA "Registe a empresa" |
| Família | Simulador ECO | `/construir/familia/simulador` | `V.casa_familia_simulador` | ✓ | "Quanto custa a vossa casa ECO": estimativa por solução (projeto, licenças e ligações incluídos), prazo, classe energética, energia/ano; "Apoios a que podem ser elegíveis" (garantia pública jovens ≤35, isenção IMT/IS, IVA construção, crédito por tranches, programas municipais) com perguntas (idade, primeira habitação, crédito); tabela de todas as soluções; **Ver construtores**; nota "valores de exemplo" |
| Família | Orçamentos | `/construir/familia/orcamentos` | `V.casa_familia_pedidos` | ✓ | Pedidos e orçamentos recebidos (preço chave na mão s/ IVA, semanas, validade); **Ver os 20 capítulos** (orçamento normalizado); **Rever com a Helena**; **Avaliar o construtor**; **Análise rápida do assistente** (o que não inclui, renováveis opcionais, comparação com o distrito) |
| Família | A minha obra | `/construir/familia/obra` | `V.casa_familia_obra` | ✓ | `houseSVG` grande + linha das 7 etapas (estado de cada uma); "O construtor só recebe cada etapa depois de a fiscal independente a validar."; valor do contrato / pago / caução / por depositar; relatórios da fiscal; **SOS Obra** (resposta 4 h úteis, mediação 48 h) e **Falar com a Helena**; **Trabalhos a mais** (Aprovar / Recusar) e **Diário da obra** partilhado pelo construtor (nunca custos internos) |
| Família | Documentos | `/construir/familia/documentos` | `V.casa_familia_documentos` | ✓ | Lista de documentos (passaporte digital da casa); **Carregar um documento** (Supabase Storage privado) |
| Família | Mediadora | `/construir/familia/mediadora` | `V.casa_familia_mediadora` | ✓ | Conversa com a Helena (mensagens em tempo real, Supabase Realtime); **Marcar chamada** |
| Família | Assistente IA | `/construir/familia/assistente` | `V.casa_familia_assistente` | ✓ | Chat; quando não sabe: "Quer que passe a pergunta à Helena?" → **Passar à Helena** (cria caso) |
| Mediadora | Famílias | `/construir/mediadora/familias` | `V.casa_mediador_carteira` | ✓ | Carteira: cada família com fase atual, alertas, próxima ação; **Nova tarefa**, **Avançar fase**, **Marcar alerta tratado** |
| Mediadora | Mensagens | `/construir/mediadora/mensagens` | `V.casa_mediador_caixa` | ✓ | Caixa por família, objetivo de resposta < 2 h |
| Mediadora | Agenda | `/construir/mediadora/agenda` | `V.casa_mediador_agenda` | ✓ | Chamadas, visitas e vistorias |
| Construtor | Painel | `/construir/construtor/painel` | `V.casa_construtor_painel` | ✓ | "Bom dia, …"; pedidos novos, taxa de resposta, avaliação média; obra Casa Garantida com **Pedir vistoria: <etapa>**; documentos (alvará IMPIC válido, seguro RC a expirar em N dias) |
| Construtor | Pedidos recebidos | `/construir/construtor/pedidos` | `V.casa_construtor_recebidos` | | Só da sua zona/soluções/capacidade; **Fazer orçamento** → orçamento normalizado de 20 capítulos (cada capítulo: valor ou "Não incluído") → **Enviar orçamento** |
| Construtor | Perfil e capacidade | `/construir/construtor/perfil` | `V.casa_construtor_perfil` | | Próxima data de início, obras em curso, equipa própria (atualizar a cada 60 dias); pré-visualização "Como as famílias o veem" |
| Construtor | Ofertas ECO | `/construir/construtor/ofertas-eco` | `V.casa_construtor_ofertas` | | Lista de ofertas (€/m² chave na mão); **Nova oferta ECO** com checklist (pré-certificado A/A+, lista incluído/não incluído, ≥2 soluções ecológicas) → **Submeter para validação** (SLA 5 dias) |
| Fiscal | Vistorias | `/construir/fiscal/vistorias` | `V.casa_fiscal_vistorias` | ✓ | Vistorias pedidas; "Libertação ao aprovar: X €"; checklist; fotos da visita; **Aprovar etapa** / **Pedir correções** |
| Fiscal | Relatórios | `/construir/fiscal/relatorios` | `V.casa_fiscal_historico` | ✓ | Relatórios emitidos |
| Fiscal | Obras | `/construir/fiscal/obras` | — (gestão da obra) | ✓ | Trabalhos a mais e diário partilhado das obras que fiscaliza (só leitura, sem custos) |
| Mediadora | Obras | `/construir/mediadora/obras` | — (gestão da obra) | ✓ | Trabalhos a mais e diário partilhado das obras das suas famílias; alerta "Sem resposta há 3+ dias" |
| Construtor | Gestão da obra | `/construir/construtor/gestao` | — (gestão da obra, ecrãs 7–9) | ✓ | Lista das obras (semáforo, casa pequena, Recebido/Gasto/Falta receber, alerta por capítulo); obra `/gestao/<obra>` com Resumo (orçamentado vs real em barras HTML/CSS) e Hoje na obra · Despesas (filtros, CSV Pro) · Mão de obra · Trabalhos a mais · Diário; **Registar despesa**; `/gestao/equipa` (A minha equipa, PIN); `/gestao/nova` (obra externa, Pro). App: `gestao`, `hoje`, `extra`, `equipa` |
| Construtor | Plano | `/construir/construtor/plano` | — (Plano Pro, ecrã 6) | ✓ | Gratuito/Pro, o que inclui, **Experimentar 30 dias grátis** / **Gerir subscrição** (Stripe) ou **Ativar Pro (teste)** sem chaves |
| Equipa de obra | Obra de hoje | `/construir/equipa/hoje` (só app) | — (ecrã 1) | ✓ | Entrada "Sou da equipa de obra" (código do construtor + PIN); obra e tarefa do dia; **Cheguei/Saí**, **Foto da obra**, **Falta material**, **Há um problema** (botões ≥ 64 px); enviado hoje e "por enviar" (sem rede) |

### Backoffice Construir (`/admin/construir`, papel admin de `build`)

| Separador | Rota | Função | O que tem |
|---|---|---|---|
| **Novas contas** | `/admin/construir/novas-contas` | `V.casa_admin_registos` | Fila de registos de **construtores e fiscais**: dados, documentos (abrir; em falta), checklist por tipo (`RCHK`), **Tipo de conta a atribuir**, **Aprovar conta** / **Pedir informação** (mensagem ao utilizador) / **Recusar** (motivo). Filtros Por validar · Mais informação · Aprovadas · Recusadas, estatísticas e registo de decisões |
| Verificação | `/admin/construir/verificacao` | `V.casa_admin_verificacao` | Fila de construtores (SLA 3 dias úteis): alvará IMPIC, seguro RC, NIF = nome, chamada feita → **Aprovar e publicar** |
| Validação ECO | `/admin/construir/eco` | `V.casa_admin_ecoval` | Ofertas a validar (SLA 5 dias, perito energético) → **Atribuir ECO** / **Atribuir ECO+** |
| Casos de apoio | `/admin/construir/casos` | `V.casa_admin_casos` | Do assistente, SOS Obra e contactos → **Marcar resolvido** |
| Obras | `/admin/construir/obras` | — (gestão da obra, ecrã 12) | Obras EasyHouse por risco: semáforo, construtor, família, etapa, atraso (dias), desvio (%), trabalhos a mais pendentes, problemas abertos. Só indicadores, nunca faturas nem custos linha a linha; obras externas dos Pro não aparecem |
| Moderação | `/admin/construir/moderacao` | `V.casa_admin_moderacao` | Denúncias (48 h) → **Remover avaliação** |
| Métricas | `/admin/construir/metricas` | `V.casa_admin_metricas` | KPIs (verificados, com ECO, famílias, casos abertos) + construtores por distrito |
| Receita ★ | `/admin/direcao/receita-construir` | `V.casa_admin_receita` | Receita/ano; por obra; por mediadora; 2% mediação (50/50) + 1,5% por etapa paga; atualiza quando a fiscal aprova; bloco **Plano Pro** (Pro ativos, em teste, em atraso, cancelados, receita mensal recorrente; preço editável) |
| Utilizadores ★ | `/admin/acessos` | `V.casa_admin_acessos` | Ver secção 4 |

### Serviços (`services`)

| Papel | Separador | Rota web | Função | App | O que tem |
|---|---|---|---|---|---|
| Cliente | Procurar | `/servicos/cliente/procurar` | `V.serv_cliente_procurar` | ✓ | Hero "Olá …" com **`roomsSVG`** ("Toque na divisão onde está o problema"); ao tocar numa divisão, lista de problemas (`ROOMS`) → profissão; ordenar (melhor avaliados, preço/hora, resposta mais rápida, disponível hoje); cartões de profissionais (responde em, hora/deslocação, serviços com preço fechado); **Marcar visita** → vagas → "Descreva o problema" → **Confirmar marcação**; linha de estado (Pedido enviado → Trabalho feito → Pago e concluído) |
| Cliente | Urgência | `/servicos/cliente/urgencia` | `V.serv_cliente_urgencia` | ✓ | "Urgência em casa": o que fazer já (enquanto espera; perigo → 112); disponíveis agora (chega em ~N min, €/h + deslocação) → **Chamar agora**; sem ninguém → linha de apoio |
| Cliente | Os meus serviços | `/servicos/cliente/servicos` | `V.serv_cliente_marcacoes` | ✓ | Marcações com estado; **Cancelar sem custo**; **Confirmar e libertar pagamento**; **Algo correu mal → Usar a garantia** (30 dias); avaliar |
| Cliente | Pedir orçamentos | `/servicos/cliente/orcamentos` | `V.serv_cliente_orcamentos` | ✓ | **Novo pedido** ("O que precisa", fotos, profissões) enviado a vários; propostas recebidas lado a lado |
| Cliente | Manutenção da casa | `/servicos/cliente/manutencao` | `V.serv_cliente_casa` | ✓ | Lembretes sazonais (caldeira, caleiras…) → **Marcar agora**; CTA "Casa construída com a EasyHouse?" → área Construir |
| Profissional | Agenda | `/servicos/profissional/agenda` | `V.serv_profissional_agenda` | ✓ | Marcações do dia → **Estou a caminho** → **Trabalho concluído** |
| Profissional | Pedidos novos | `/servicos/profissional/pedidos` | `V.serv_profissional_novos` | ✓ | Marcações a aceitar; pedidos de orçamento → "O que inclui" → **Enviar proposta** |
| Profissional | Perfil e preços | `/servicos/profissional/perfil` | `V.serv_profissional_perfilp` | ✓ | €/h, deslocação, preços fechados, **Aceito urgências hoje**; "Como os clientes o veem" |
| Profissional | Ganhos | `/servicos/profissional/ganhos` | `V.serv_profissional_ganhos` | ✓ | Trabalhos do mês, pedidos aceites, pagamentos recentes (líquido após 12%) |

### Backoffice Serviços (`/admin/servicos`, papel admin de `services`)

| Separador | Rota | Função | O que tem |
|---|---|---|---|
| **Novas contas** | `/admin/servicos/novas-contas` | `V.serv_admin_registos` | Igual, para **profissionais de serviços** (e histórico de clientes criados automaticamente) |
| Verificação | `/admin/servicos/verificacao` | `V.serv_admin_profs` | Fila (SLA 2 dias): identidade, atividade nas Finanças, seguro RC → aprovar |
| Reclamações | `/admin/servicos/reclamacoes` | `V.serv_admin_reclamacoes` | Resposta em 24 h; **Ativar garantia** (profissional volta sem custo) |
| Métricas | `/admin/servicos/metricas` | `V.serv_admin_metricas` | Profissionais ativos, avaliação média, reclamações abertas, por categoria |
| Receita ★ | `/admin/direcao/receita-servicos` | `V.serv_admin_receita` | Hipóteses mensais editáveis; por mês/ano; valor transacionado; 12% + 3%; realizado |
| Utilizadores ★ | `/admin/acessos` | `V.serv_admin_acessos` | Igual a `casa_admin_acessos` |

★ = só Direção (`SUPER_ONLY`: receita e acessos). Admins de uma só área (João, Marta) não veem.

## 4. Utilizadores e acessos (`V.casa_admin_acessos`)

- Tabela de todos os utilizadores com um seletor por área (Construir / Serviços: sem acesso ou papel).
- "Não pode alterar os seus próprios acessos. As alterações ficam registadas." (já garantido na BD).
- **Entrar como** (só em local/staging, para testar).
- Pedidos de acesso pendentes ("Pede acesso à área …", responder em 24 h).
- Bloco "Como testar" com o guião de demonstração (copiar do protótipo).

## 5. Fluxos entre perfis que TÊM de funcionar (testes de aceitação)

1. **Serviços:** Carla → Procurar → Cozinha → Torneira a pingar → Miguel → Marcar → Miguel aceita → Estou a caminho → Trabalho concluído → Carla confirma e paga → avalia → aparece nos Ganhos do Miguel e na Receita da Direção.
2. **Bloqueio de área:** Carla tenta abrir Construir → cadeado + "Pedir acesso" → pedido aparece em Utilizadores.
3. **Orçamento de construção:** Ana → Construtores → Ribeiro & Filhos → Pedir orçamento → Paulo vê em Pedidos recebidos → orçamento de 20 capítulos → Ana vê em Orçamentos → análise do assistente → Rever com a Helena (mensagem à mediadora).
4. **Casa Garantida:** Paulo → Pedir vistoria → Sofia aprova → etapa paga → `houseSVG` da Ana ganha a camada seguinte → mensagem automática "Boas notícias: a etapa … foi aprovada…" → Receita Construir sobe.
5. **Mediadora:** Helena cria tarefa para a Ana → aparece em Próximos passos e no badge do Início.
6. **Acessos:** Inês dá à Carla o papel Família em Construir → Carla passa a ver a área.
7. **Registo com validação:** Criar conta → Profissional → enviar → entrar e ver "em validação" → Marta (ou Inês) em Novas contas → marca a checklist → Aprovar → o profissional passa a entrar como Profissional em Serviços. Variante: Pedir informação → utilizador envia o documento → volta a "Por validar". Variante: Recusar com motivo.
8. **Registo imediato:** Criar conta → Cliente → entra logo em Serviços; aparece em Novas contas → Aprovadas como "Automático".
9. **Gestão da obra:** Tiago entra (RIB-4821 + PIN 123456) → **Cheguei** → **Falta material** → Paulo recebe push e o sino, resolve em **Hoje na obra** → **Registar despesa** por foto (leitura da fatura) → Gasto sobe → cria **Trabalho a mais** → Ana **Aprova** → contrato, prazo e plano de custos atualizam → João vê a obra em **Obras** com o desvio, sem faturas. (E2E: `apps/web/e2e/fluxo-9-gestao-obra.spec.ts`.)
10. **Plano Pro:** Nuno (Porto Steel Homes, Gratuito) atinge o limite (4.ª pessoa na equipa) → **Passar a Pro** → Checkout (ou **Ativar Pro (teste)** sem chaves) → passa a Pro em teste → cria **Nova obra externa** → Direção vê a subscrição em **Receita** (bloco Plano Pro). (E2E: `apps/web/e2e/fluxo-10-plano-pro.spec.ts`.)

## 6. Ordem de construção recomendada

1. Sistema visual + layout (barra lateral, topo, seletor de área com cadeado, idioma) + login + **registo (3 passos) + estado da conta em validação** + `HouseSvg` + `RoomsSvg` como componentes.
2. Serviços: cliente (procurar, marcações) e profissional (pedidos, agenda) → fluxo 1.
3. Backoffice Serviços + **Novas contas** (Serviços e Construir) + Utilizadores e acessos → fluxos 2, 6, 7 e 8.
4. Construir: construtores, simulador, orçamentos (família e construtor) → fluxo 3.
5. Casa Garantida (obra, fiscal, construtor) → fluxo 4. Mediadora → fluxo 5.
6. Backoffice Construir e Receita.
7. App Expo com os ecrãs marcados ✓, mesmo visual (barra inferior em vez de rail).
8. Assistente IA.
