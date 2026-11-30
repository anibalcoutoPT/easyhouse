# 01 — Produto

## Visão
Ser o sítio onde uma família em Portugal constrói a sua casa com preço, prazo e qualidade garantidos, e onde encontra ajuda fiável para o dia a dia da casa. Destaque para habitação acessível e sustentável (ECO).

## Duas áreas

### Construir
- **Explorar construtores**: construtores verificados (alvará IMPIC, seguro), mapa por distrito, filtros (solução construtiva, ECO, preço €/m², disponibilidade), comparação até 3, perfil com portefólio (preço e prazo reais), avaliações, pedido de orçamento.
- **Simulador ECO**: custo estimado por solução (madeira, LSF, modular betão, tradicional, passiva), prazo, classe energética, energia por ano, apoios a que a família pode ser elegível.
- **Orçamentos normalizados**: 20 capítulos iguais para todos os construtores, cada um "Incluído / Não incluído / Opcional".
- **Mediadora**: cada família tem uma mediadora (pessoa) com percurso em 6 fases, tarefas (de quem e até quando), mensagens, marcações e documentos.
- **Casa Garantida**: obra em 7 etapas; cada etapa é paga ao construtor só depois de a fiscal independente aprovar a vistoria; caução; SOS Obra; garantia de conclusão; passaporte digital da casa.
- **Assistente IA**: explica etapas e apoios, analisa orçamentos, passa à mediadora quando não sabe.

### Serviços
- **Procurar**: casa em corte (telhado, quarto, casa de banho, sala, entrada, cozinha, jardim) → problemas típicos → profissionais certos; 12 profissões; filtros; perfis com serviços de preço fechado, vagas e avaliações.
- **Marcar**: escolher vaga, descrever o problema, fotos; preço total com deslocação e taxa de serviço; **pagamento protegido** (só é libertado quando o cliente confirma) e **garantia de 30 dias**.
- **Os meus serviços**: estados Pedido → Confirmado → A caminho → Feito → Pago; avaliar; usar a garantia.
- **Urgência**: o que fazer já (conselhos por problema) + quem pode ir agora.
- **Pedir orçamentos**: trabalhos maiores, até 3 propostas comparadas.
- **Manutenção da casa**: lembretes (revisão da bomba de calor, caleiras…) com marcação num toque.

## Papéis (ver `02-acessos.md`)
Construir: Família, Mediadora, Construtor, Fiscal, Administração.
Serviços: Cliente, Profissional, Administração.
Transversal: Direção (gere acessos e vê receita).

## Modelo de negócio (para métricas e cálculos)
- Construir: taxa de mediação paga pela família (por omissão 2% do valor da obra: 50% na adjudicação, 50% nas chaves) + taxa de sucesso paga pelo construtor (1,5%, cobrada em cada etapa paga).
- Serviços: comissão do profissional (12%) + taxa de serviço do cliente (3%) + Plano Pro (profissionais) + Casa Tranquila (famílias).
- Todos estes valores são **configuráveis** pela Direção (tabela de configuração), não fixos no código.

## Fora do MVP (não construir ainda)
Pesquisa de terrenos, construção em grupo, realidade aumentada, dados de mercado para câmaras, cobrança real de caução, integração bancária.
