# Contribuições Realizadas

## Caminho A — Manutenção Corretiva (Resolução de Issue)

### Issue Escolhida

**Link:** https://github.com/calcom/cal.diy/issues/29784

**Título:** Untranslated String: `oauth_scope_org_attributes_read_write`

**Labels:** `bug`

**Descrição do problema:**
Durante o fluxo de autorização OAuth (`/auth/oauth2/authorize`), a página de consentimento exibe uma lista de permissões que o aplicativo solicitará ao usuário. Um dos itens da lista — referente ao escopo de leitura e escrita de atributos organizacionais — estava sendo renderizado vazio, pois a chave de tradução `oauth_scope_org_attributes_read_write` não existia em nenhum arquivo de localização do projeto.

**Efeito no usuário:**
O usuário via um item de lista vazio na tela de autorização OAuth, sem entender a que permissão aquele checkbox se referia. Isso compromete a transparência e a confiança no fluxo OAuth.

**Passos para reproduzir (antes da correção):**
1. Iniciar o servidor: `yarn dev`
2. Criar um OAuth Client em `/settings/developer/oauth`
3. Acessar o fluxo de autorização: `/auth/oauth2/authorize?client_id=...&scope=ORG_ATTRIBUTES_READ,ORG_ATTRIBUTES_WRITE&...`
4. Observar a lista de permissões — um item aparece vazio

### Solução Implementada

**Branch:** `fix/issue-29784-untranslated-oauth-scope`

**Abordagem:**
1. Adicionada a chave de tradução `oauth_scope_org_attributes_read_write` com valor `"Read and write your organization's custom attributes"` no arquivo `packages/i18n/locales/en/common.json`
2. Corrigido o componente `apps/web/modules/auth/oauth2/authorize-view.tsx` para exibir `t("oauth_scope_org_attributes_read_write")` no item de lista que estava vazio

**Arquivos modificados:**
- `packages/i18n/locales/en/common.json` — adicionada chave de tradução na linha 3014
- `apps/web/modules/auth/oauth2/authorize-view.tsx` — item de lista corrigido (linha 218)

**Evidências da correção:**

| Estado | Descrição |
|--------|-----------|
| **Antes** | Item de lista vazio na página de consentimento OAuth |
| **Depois** | Item exibe: "Read and write your organization's custom attributes" |

**Pull Request:** https://github.com/dvcarolina/cal.diy/pull/6

---

## Caminho B — Engenharia de Qualidade e Refatoração

### Code Smells Refatorados

#### 1. Utilitários iCal soltos em `CalendarService.ts` (SRP)

**Localização:** `packages/lib/CalendarService.ts:50-173`

**Problema:** Funções utilitárias RFC 5545 (`foldLine`, `injectScheduleAgent`, `findValueColon`, `hasScheduleAgent`) estavam declaradas como constantes soltas no topo do arquivo `CalendarService.ts`, sem relação com a classe CalDAV principal.

**Solução aplicada:** Extração para `packages/lib/icalUtils.ts` — módulo dedicado com todas as funções exportadas individualmente e testáveis de forma isolada.

**Princípio SOLID aplicado:** SRP (Single Responsibility Principle)

#### 2. Ausência de Factory para Calendar Adapters (OCP)

**Localização:** Código disperso que instancia adaptadores de calendário diretamente

**Problema:** A criação de adaptadores de calendário (Google, Office365, Apple) estava espalhada em `if/else` sem um ponto centralizado de criação, violando o Open/Closed Principle — adicionar um novo provedor exigia modificar múltiplos arquivos.

**Solução aplicada:** Criação de `packages/lib/calendarAdapters/CalendarAdapterFactory.ts` — registro centralizado com mapa de factories por tipo de credencial. Adicionar novo provedor = registrar no mapa.

**Princípio SOLID aplicado:** OCP (Open/Closed Principle) + DIP (Dependency Inversion Principle)

### Padrões de Projeto Implementados

1. **Strategy Pattern** — Interface `Calendar` já existente em `@calcom/types/Calendar` formalizada com a Factory
2. **Factory Method** — `CalendarAdapterFactory` centraliza criação de adapters sem expor implementações concretas

**Pull Request:** https://github.com/dvcarolina/cal.diy/pull/3

---

## Lista de Pull Requests Criados

| PR | Branch | Título | Autor | Status |
|----|--------|--------|-------|--------|
| **PR1** | `docs/architecture` | `docs: add architecture documentation for cal.diy` | dvcarolina | [#1](https://github.com/dvcarolina/cal.diy/pull/1) |
| **PR2** | `docs/patterns-smells` | `docs: identify code smells and design patterns in cal.diy` | dvcarolina | [#2](https://github.com/dvcarolina/cal.diy/pull/2) |
| **PR3** | `refactor/solid-patterns` | `refactor: extract iCal utils and add CalendarAdapterFactory (SRP + OCP)` | dvcarolina | [#3](https://github.com/dvcarolina/cal.diy/pull/3) |
| **PR4** | `test/cypress-e2e` | `test: add Cypress E2E acceptance tests` | Brendameloliveira | [#4](https://github.com/dvcarolina/cal.diy/pull/4) |
| **PR5** | `ci/add-cypress-pipeline` | `ci: add Cypress E2E tests and security audit to pipeline` | Brendameloliveira | [#5](https://github.com/dvcarolina/cal.diy/pull/5) |
| **PR6** | `fix/issue-29784-untranslated-oauth-scope` | `fix: add missing translation for oauth_scope_org_attributes_read_write` | Brendameloliveira | [#6](https://github.com/dvcarolina/cal.diy/pull/6) |

---

## Divisão de Trabalho

### dvcarolina (Ana Carolina)
**Responsabilidades:**
- Análise e documentação da arquitetura do Cal.diy
- Identificação e documentação de code smells
- Implementação das refatorações com princípios SOLID
- PRs: 1, 2, 3

### Brendameloliveira (Brenda)
**Responsabilidades:**
- Resolução da issue real #29784 (Caminho A)
- Implementação dos testes Cypress E2E
- Melhorias no pipeline CI/CD
- PRs: 4, 5, 6

**Trabalho colaborativo:**
- Revisão mútua de todos os Pull Requests
- Discussão e validação das decisões técnicas
- Preparação conjunta da apresentação de 10 minutos
