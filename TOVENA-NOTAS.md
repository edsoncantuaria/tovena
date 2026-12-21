# TOVENA — notas da renovação 7/42 (Kavren → Tovena)

Branch `renovacao-tovena` (a partir de `main` b7aa17f). Sem push, merge, deploy, domínio ou gasto.

## 1. Nome e evidência
- **Kavren** reprovado pelo agy (homônimos de tecnologia/IA; `kavren.com.br` registrado).
- **Tovena** (to-VE-na) aprovado pelo agy: cunhado; RDAP `tovena.com.br` 404 (aparentemente livre); busca rápida sem homônimo de software. **INPI não verificado.** Registro de domínio **não** feito.
- Renomeado: UI, landing, metadados, `package.json` (+lock), `wrangler.toml` (worker `tovena`, banco `tovena-db`), cookie `tovena_session`, prefixo MCP `tovena_mcp_`, global do widget `TovenaWidget`, prefixo de recibo `TV-`, e-mails, seed (`demo@tovena.test` / `demo-tovena-2026`), pacote Python `tovena_evals`, testes, e2e (`e2e/tovena.spec.ts`), docs, READMEs pt/en/es, `docs/assets/logo.svg`, `og.png`.

## 2. Referências (padrão traduzido, nada copiado)
| Fonte | Padrão usado | Onde | Observação |
|---|---|---|---|
| Refero Styles "Applied Labs" | fragmentos de conversa como motivo legível do produto; uma cor de pontuação escassa (lima); chrome tipográfico contido | leque da landing, painel lateral do login, ponto lima | sem o creme nem o cobalto dela |
| React Bits TextType + TrueFocus | digitação com cadência e palavra em foco | `TextType.tsx`, `FocoCanal.tsx` (código próprio) | nada copiado; cantos de foco por gradientes |
| Scrolltide "Visor" (parcial) | cartões em leque, tipo grande partido ao redor da prova | `Hero.tsx` + `landing.css` | parcial, nada pago |
| Landingfolio SaaS/chat com IA (parcial) | prova do produto como peça central | `Prova.tsx` | exemplo exato não acessível na busca |
| Navbar Gallery "Applore" | rail rotulado leve com filtro em flyout | filtro de canal em combobox na lista de Conversas e no Funil | adaptado a barra superior |
| CTA Gallery hero/outcome (parcial) | CTA verbo+objeto nomeando resultado, um primário por tela | "Ativar atendimento", "Novo lead", "Agendar atendimento", "Salvar alterações" | parcial |

## 3. Identidade, ícone e fontes
- Ameixa `#241433` (topo, hero, fecho), violeta `#6D28D9` (ação; branco sobre ela ≈ 7,1:1), lilás `#F1EDF5` (campo), traço `#DDD3E8`, lima `#B7E04A` só ponto de presença. Status por forma + cor (ok `#1F7A3D`, aguardando `#8A5100`, falha `#B42318`). Sem Inter, sem CTA preto, sem verde-âmbar.
- Fontes de pacote (`@fontsource-variable`, sem CDN, SIL OFL): Bricolage Grotesque (títulos), Hanken Grotesk (interface, peso máx. 600), Spline Sans Mono (horário/valor/código). Onest removida.
- Ícone: lucide `AudioLines` (ISC) branco em quadrado ameixa de canto 8 com ponto lima. Mesmo desenho em `web/public/favicon.svg`, `docs/assets/logo.svg`, `BrandLogo` (landing, login, app) e `og.png` regenerado (`scripts/og.mjs`). Ícones de UI vêm de `lucide-react` 1.94.0; `morphicons` removido; o `Icons.tsx` artesanal virou wrapper de lucide. Instagram usa `Camera` (o pacote 1.x não traz mais o ícone de marca).
- Licenças registradas nos READMEs (lucide ISC, fontes OFL, flag-icons MIT).

## 4. Validação da navegação
Casca "mesa de atendimento": barra superior ameixa de 56 px com marca, dois grupos de destinos (Funil · Conversas · Agenda │ Agente · Canais · Cobrança), busca global de conversa (→ `/conversas?q=`), CTA primário contextual registrado por cada tela (`useShellCta`), bandeiras e conta. Em Conversas: lista à esquerda com busca + combobox de canal + chips removíveis, fio no centro, contexto do lead/trajetória sob demanda à direita (abas Lead | Trajetória). Celular 390: barra inferior (Funil, Conversas, Agenda, Agente, Mais) e conversa em tela cheia com voltar; o CTA vira pílula fixa. Difere de rail sálvia (Velmia), barra grafite segmentada (Vekaro), índice de prédio (Habora), masthead (Mirton), sidebar de competência (Lelko), cabeçalho de despacho (Trunva) e da sidebar verde do Kavren. Justificativa: conversas multicanal pedem alternância rápida entre lista/fio e filtro por canal, e a barra superior libera a largura para as três colunas sob demanda.

### Fingerprint (6 dimensões) — registrado em `projeto.json` antes da implementação
Comparável mais próximo: **Bazex** (`~/projetos-nvme/_padrao/fingerprints.md`: ameixa `#2A1530`, marcador lima, rio de balões 18/4, sidebar ameixa). Tovena difere em layout, tipografia, forma, navegação e movimento (**5/6**); **cor/campo cai no mesmo território ameixa+lima** (paleta imposta pelo briefing) — risco real de "parecer irmão" do Bazex nas telas escuras; o corpo lilás claro e o violeta de ação mitigam. **Pendente (fora do repo):** acrescentar a linha do Tovena em `_padrao/fingerprints.md`.

## 5. Matriz de funcionalidades (nada removido)
Mantidas: widget, WhatsApp (WAHA/Meta), voz, Telegram, Instagram, funil de 5 etapas, RAG com fonte, extração de comprovante, passagem para humano, agendamento pela ferramenta do agente, cobrança (Pix, cartão 2–12× anual, metade/metade) só por webhook assinado, MCP com token. Persona/nome do agente: comportamento mantido (campo `agentName`, padrão agora "Tovena"; decisão de persona segue pendente do dono).
Acrescentadas: ver §6.

## 6. Dores corrigidas / completadas
| Dor | Correção |
|---|---|
| Agendamento só existia via ferramenta do agente | `src/appointments/service.ts` + `/api/appointments` (listar, disponibilidade, marcar, remarcar, cancelar, concluir) + página Agenda + painel do lead; conflito (409) compartilhado com a ferramenta do agente (que antes nem checava lead do tenant nem sobreposição) |
| Lead ficava "Agendada" sem horário | invariante: `agendada` ⇔ há horário futuro confirmado; cancelar/concluir o último devolve a "Em conversa" |
| Perder lead sem motivo / sem retomar | coluna `lost_reason` (migração 0004), modal com motivo obrigatório, "Retomar conversa" |
| Sem relatório / exportação / backup | `/api/reports/funnel`, CSV de leads/conversas/faturas, `backup.json` (sem hashes, tokens, config de canais, ref. de provedor); CSV neutraliza fórmulas |
| Cobrança sem cancelar / recibo só no cliente | `POST /invoices/:id/cancel` (preserva pago; parcial só perde o link) e `GET /invoices/:id/receipt` isolados por conta |
| Seed demo rodava em qualquer ambiente | `assertDemoSeedAllowed` (`TOVENA_ENV`/`NODE_ENV=production`) |
| Cookie sem `Secure` | `Secure` em https (URL ou `x-forwarded-proto`) |
| Interface interna só em português | dicionários tipados pt-BR/EN/ES por área (`web/src/i18n/app`), `useT()`; idioma lembrado em `localStorage`; datas/horas por idioma |
| Seletor de idioma com texto | só bandeiras SVG (nome só no rótulo acessível) |
| Revogar token MCP não existia na UI | botão + confirmação (rota já existia) |
| Estado vazio sem guia | "Primeiros passos" (base de conhecimento, canal, primeira conversa) |
| MCP `get_agenda` listava cancelados | filtra `confirmed` |
| UI nativa | nada de alert/confirm/prompt/select/file/date nativos; calendário próprio (`DataCampo`) |

## 7. Checklist sistêmico com evidência
| Item | Evidência |
|---|---|
| landing → cadastro → onboarding → operação → cobrança → relatório/exportação → conta/sair/voltar | e2e "full SaaS flow", "journey in the UI", "phone…signs out"; `tests/journey.test.ts` |
| catálogo criado aparece e é citado na conversa; lead do widget cria lead com canal de origem | `journey.test.ts` (doc → widget → lead `widget` → fio com `sourceAnchor`) |
| equipe responde, avança, agenda, concluir venda, perder com motivo, retomar | `journey.test.ts` + e2e journey |
| agendar/listar/remarcar/cancelar/concluir com conflito; volta a Em conversa | `journey.test.ts` (409, PATCH, cancel, lead `em-conversa`) + e2e |
| fatura parcial, recibo, cancelar sem apagar pago, 503 de provedor | `exports-and-billing-state.test.ts`, `api-integration.test.ts` (503) |
| exportação/backup isolados | `journey.test.ts`, `exports-and-billing-state.test.ts` |
| relatório | `buildFunnelReport` testado; `ReportModal` no Funil |
| isolamento (404/401, agenda, exportação, recibo, cancelar fatura) | testes acima |
| erro de formulário mantém o digitado | modais mantêm estado em erro (agendamento 409, documento, lead) |
| mobile 390 sem rolagem horizontal | e2e overflow em 390/768/1366/1440 (landing e funil); capturas olhadas |
| i18n pt/EN/ES | e2e percorre as telas em EN e confere ausência de rótulos PT na cobrança; dicionários com chaves idênticas (typecheck) |
| env documentada / seed barrado / cookie Secure / provedores só por env | `.env.example`, READMEs, testes |

## 8. QA (rodado em 2026-12-21)
`npm run format:check` ok · `npm run check` (tsc + tsc web + eslint) ok · `npm test`: **6 arquivos, 20 testes** passam (antes 4/14) · `npm run build` ok (worker 511 KiB / 105 KiB gzip) · `npm run test:e2e`: **8 passam** (antes 6; 2 novos, nenhuma asserção afrouxada — só locators ajustados: botão "Novo lead" sem "+", fechar gaveta por rótulo, menuitem "Sair", `.filtro-humano`) · `python`: ruff ok, 2 testes ok · `npm run screenshots` regenerou `capturas/` (390/768/1366/1440 × landing, funil, conversas, agenda, agente, canais, cobrança) e `docs/screenshots/` (landing, funil, conversas, agenda, conversas-mobile); olhei landing 1440/390, funil 1440/390, conversas, agenda e a conversa no celular.

## 9. Pendências e ressalvas honestas
- **Mensagens de erro do servidor continuam em português** (ex.: 409 de horário ocupado, validação Zod) e aparecem assim na UI em EN/ES. Textos da interface estão completos; o catálogo de erros do servidor fica para o próximo passo.
- Fuso: horários de agenda são locais "naive"; "futuro" compara com o relógio UTC do servidor (decisão em `docs/decisions.md`).
- `FunnelPage.tsx` tem 574 linhas (já tinha 568; padrão pede ≤ 500) — refatorar em subcomponentes é pendência.
- Capturas do README de EN/ES reusam as mesmas imagens em pt-BR.
- Não olhei capturas de 768/1366 de todas as telas uma a uma; Canais/Cobrança/Agente foram verificados por e2e e por captura em 1440/390 só parcialmente.
- Cor/campo próxima do Bazex (ver §4). INPI não verificado. Domínio não registrado. CI só `.yml` (cota de Actions esgotada, não é gate).
- O pacote `@fontsource-variable/*` fixado em versão exata; `npm install-scripts` do npm avisa de esbuild/workerd (aviso de ambiente, não do projeto).

## 10. Resíduos internos de "Kavren"/"Pronto"
Nenhum identificador interno ficou. Menções restantes são **apenas históricas**: `CHANGELOG.md` (linha da renomeação), `docs/decisions.md`, `projeto.json` (campo `antes`) e este arquivo. Migração `0001` teve o default do `agent_name` trocado para `Tovena` (banco nunca foi publicado, sem deploy). `python/.venv` (ignorado) ainda tem o nome do pacote antigo até recriar o venv.
