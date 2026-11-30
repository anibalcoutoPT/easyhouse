# 06 — Pagamentos e integrações

## Stripe (Serviços) — modo de teste no MVP
- Stripe Connect: cada profissional tem conta ligada (onboarding Express).
- Métodos: cartão, MB WAY, Multibanco (o MB WAY não suporta captura manual; usar "cobrar e reter na plataforma, transferir depois").
- Fluxo: cliente paga ao marcar → valor fica na plataforma → cliente confirma "trabalho feito" → transferência para o profissional menos comissão; a taxa de serviço fica na plataforma.
- Reembolsos (garantia) e disputas tratados pela Administração.
- Webhooks do Stripe atualizam o estado da marcação; nunca confiar só no frontend.

## Caução Casa Garantida — simulada no MVP
- `escrow_movements` regista depósitos, libertações e taxas, sem dinheiro real.
- Interface preparada para, mais tarde, ligar a um banco/instituição de pagamento parceiro (não usar Stripe para estes montantes).

## Assistente IA
- Chamadas à API de um modelo de linguagem a partir do backend (chave em Secrets).
- Base de conhecimento própria: guias, apoios (com fonte oficial e data de verificação), critérios ECO, capítulos do orçamento.
- Limite de gasto mensal configurável; registo das conversas associado ao utilizador; botão para passar a uma pessoa (cria caso de apoio com o histórico).

## Outras
- Email transacional e push (Expo Notifications) para mudanças de estado.
- Armazenamento de ficheiros (fotos, documentos) com acesso controlado pelo backend (URLs temporários).
- Mapa: começar com o mapa esquemático do protótipo (SVG); mapa real mais tarde.

## RGPD
- Consentimento explícito no registo; exportar e apagar conta; morada exata só partilhada após aceitação; registo de atividades de tratamento.
- Publicação na geografia Europe (EU).
