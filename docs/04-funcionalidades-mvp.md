# 04 — Funcionalidades do MVP e critérios de aceitação

Formato curto "dado / quando / então". Cada fase só fica concluída quando todos os critérios da fase passam em teste.

## Base (todas as fases)
- Registo e entrada por email (link mágico ou palavra-passe) e Google. Um utilizador sem papel numa área vê a área bloqueada.
- Troca de idioma PT/EN em qualquer ecrã; a escolha fica guardada no perfil.
- Botão "Precisa de ajuda?" em todos os ecrãs: linha de apoio + "peçam-me para ligar" (cria caso de apoio).

## Serviços
1. **Procurar** — a casa em corte é clicável e acessível por teclado; cada divisão mostra os seus problemas; escolher um problema filtra a lista pela profissão e preenche a descrição da marcação. Filtros por distrito, ordenação (avaliação, preço, resposta), "disponível hoje".
2. **Perfil do profissional** — serviços de preço fechado, preço/hora, deslocação, vagas, avaliações, selos (identidade e seguro verificados, garantia 30 dias, urgências).
3. **Marcação** — não é possível confirmar sem vaga e sem descrição (mín. 8 caracteres). O resumo mostra serviço + deslocação + taxa de serviço = total. Pagamento Stripe (teste) com o dinheiro retido até confirmação.
4. **Estados** — o profissional aceita/recusa, marca "a caminho" e "concluído"; o cliente vê cada mudança em tempo real e recebe notificação. Só o cliente liberta o pagamento.
5. **Avaliação** — só após pagamento; 4 critérios + comentário; a média do profissional é recalculada; o profissional pode responder uma vez.
6. **Garantia** — durante 30 dias após o pagamento o cliente pode abrir reclamação; a Administração ativa a garantia (regresso sem custo) ou reembolsa.
7. **Urgência** — 5 problemas com conselhos imediatos; lista só profissionais com urgências ativas, ordenados por tempo de resposta; "Chamar agora" cria marcação urgente.
8. **Pedir orçamentos** — enviado aos 3 profissionais mais bem avaliados da categoria; propostas comparadas lado a lado; escolher uma cria a marcação.
9. **Manutenção** — lembretes; "Marcar agora" abre a procura filtrada pela profissão.
10. **Profissional** — agenda, pedidos novos, propostas, perfil e preços, ganhos (bruto, comissão, líquido).
11. **Admin Serviços** — verificação de profissionais (checklist obrigatória), reclamações, métricas.

## Construir
12. **Explorar construtores** — só aparecem construtores verificados; mapa por distrito; comparação até 3; perfil com portefólio e avaliações; pedido de orçamento.
13. **Simulador ECO** — entradas: área, distrito, solução, acabamento; saídas: intervalo de custo, prazo, classe, energia/ano, barras para as 5 soluções, apoios elegíveis (com fonte e data de verificação). Mostra sempre "estimativa, não substitui orçamento".
14. **Orçamento normalizado** — o construtor não consegue enviar com capítulos por classificar; o total chave na mão só aparece com tudo classificado; a família vê claramente o que não está incluído.
15. **Início da família** — percurso de 6 fases, tarefas (as da família podem ser marcadas; as da mediadora não), marcações, resumo do dinheiro da obra, mediadora com mensagem e marcar chamada.
16. **Mediadora** — carteira de famílias com fase, próxima ação e alertas; criar tarefas que a família vê de imediato; avançar fase; mensagens (não lidas contadas); agenda.
17. **Casa Garantida** — 7 etapas; o construtor pede vistoria; a fiscal só aprova com a checklist completa; ao aprovar, a etapa fica paga (caução simulada), a seguinte fica "em curso" e a família recebe mensagem. Correções pedidas voltam ao construtor.
18. **SOS Obra** — cria caso com SLA (contacto 4 h úteis, mediação 48 h) e alerta na carteira da mediadora.
19. **Ofertas ECO** — o construtor só submete com pré-certificado, checklist e 2 soluções ecológicas; a Administração atribui ECO/ECO+ ou rejeita com motivo.
20. **Admin Construir** — verificação de construtores, validação ECO, casos de apoio, moderação de avaliações, métricas.

## Direção
21. **Utilizadores e acessos** — mudar o papel de qualquer pessoa em cada área ou retirar acesso; não pode alterar o próprio; tudo registado em auditoria.
22. **Receita** — Construir e Serviços, com hipóteses editáveis (tabela `settings`) e valores realizados a partir dos dados.

## Assistente IA (fase própria)
23. Responde sobre etapas, apoios (com fonte) e soluções; analisa um orçamento normalizado (capítulos em falta, €/m² vs. intervalo do distrito); não dá parecer jurídico/estrutural nem recomenda um construtor; passa à mediadora/equipa com o histórico.
