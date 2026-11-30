# 05 — Interface e idiomas

## Estilo (seguir o protótipo)
- Navegação: barra de ícones vertical à esquerda (no telemóvel passa para o fundo); topo com seletor de área (Construir / Serviços, com cadeado se sem acesso), idioma, ajuda e a pessoa com sessão iniciada.
- Cores: Construir = azul cobalto `#2343e8`; Serviços = coral `#f2552c`; ECO e crescimento = verde menta `#12a26b`. Fundo branco; tema escuro suportado.
- Tipografia: Unbounded (títulos) + Plus Jakarta Sans (texto).
- Cartões com cantos 20–22 px, contornos finos, sem sombras pesadas.
- **Imagens-assinatura** (SVG, componentes reutilizáveis na web e na app):
  - Casa que se constrói: uma camada por etapa paga da obra (estaleiro, fundações, estrutura, paredes e telhado, painéis e bomba de calor, janelas e porta, jardim e bandeira).
  - Casa em corte clicável para os Serviços (7 divisões).
- Acessibilidade: WCAG 2.1 AA, alvos de toque ≥ 44 px, foco visível, tudo usável por teclado.

## Web vs app
- **Web**: todas as áreas e papéis; administração e mediadora usam sobretudo a web.
- **App (Expo)**: cliente/família (procurar, marcar, acompanhar obra, mensagens, SOS), profissional (agenda, pedidos, a caminho/concluído), fiscal (vistorias com câmara e checklist). Notificações push para mudanças de estado, mensagens e vistorias.

## Idiomas
- Biblioteca de i18n (ex.: i18next) partilhada entre web e app.
- Ficheiros `locales/pt-PT.json` e `locales/en.json`; chaves por domínio (`services.rooms.kitchen`, `build.stages.foundations`, …).
- Catálogos da base de dados guardam chaves, não textos.
- Interpolação e plurais pela biblioteca (nunca concatenar frases).
- Números, moeda e datas com `Intl` conforme o idioma.
- Nomes de pessoas, empresas e localidades não se traduzem.
- Acrescentar uma língua = novo ficheiro de tradução + entrada na lista de idiomas, sem mexer no código.
- As traduções EN do protótipo podem servir de base (dicionário dentro do ficheiro do protótipo).
