# Testes e DevOps

## Testes Automatizados (Cypress E2E)

### Configuração do Ambiente de Testes

```bash
# Instalar Cypress
yarn add cypress --dev

# Executar testes em modo interativo
npx cypress open

# Executar testes headless (CI/CD)
npx cypress run --browser chrome
```

**Pré-requisitos:**
- Aplicação rodando em `http://localhost:3000` (`yarn dev`)
- Usuário de teste criado: `test@cal.diy` / `P@ssword123`
- Banco de dados configurado com `yarn db-seed`

---

### Teste 1: Fluxo de Login e Autenticação (`cypress/e2e/login.cy.ts`)

**Cenário (Gherkin):**
```gherkin
Feature: Autenticação de usuário
  Como um usuário registrado no Cal.diy
  Quero fazer login na plataforma
  Para acessar meu painel de agendamentos

  Scenario: Login com credenciais válidas
    Given estou na página "/auth/login"
    When preencho o campo "email" com "test@cal.diy"
    And preencho o campo "password" com "P@ssword123"
    And clico no botão "Sign In"
    Then devo ser redirecionado para "/event-types"
    And devo ver o menu do usuário no header

  Scenario: Login com senha inválida
    Given estou na página "/auth/login"
    When preencho credenciais incorretas
    And clico em "Sign In"
    Then devo ver "Incorrect password"
    And devo permanecer em "/auth/login"
```

**O que este teste cobre:**
- Autenticação com credenciais válidas e redirecionamento correto
- Tratamento de erro com credenciais inválidas
- Proteção de rotas autenticadas (middleware NextAuth)
- Validação HTML5 de campos obrigatórios

---

### Teste 2: Criação de Tipo de Evento (`cypress/e2e/event-types.cy.ts`)

**Cenário (Gherkin):**
```gherkin
Feature: Gerenciamento de tipos de evento
  Como um usuário autenticado
  Quero criar um novo tipo de evento
  Para disponibilizar slots de agendamento

  Scenario: Criar tipo de evento com sucesso
    Given estou autenticado e em "/event-types"
    When clico em "New event type"
    And preencho o título com "Reunião de Alinhamento"
    And defino a duração como "30" minutos
    And clico em "Continue"
    Then devo ser redirecionado para a página de edição do evento

  Scenario: Validar campos obrigatórios
    Given estou no modal de criação de evento
    When clico em "Continue" sem preencher o título
    Then devo permanecer no modal (URL não muda para /event-types/ID)
```

**O que este teste cobre:**
- Criação de evento com campos válidos
- Validação de campos obrigatórios no frontend
- Listagem de eventos e presença de link público

---

### Teste 3: Página Pública de Agendamento (`cypress/e2e/booking-page.cy.ts`)

**Cenário (Gherkin):**
```gherkin
Feature: Página pública de agendamento
  Como um visitante externo
  Quero visualizar a página de agendamento de um usuário
  Para selecionar um horário disponível

  Scenario: Acessar página de perfil de usuário existente
    When acesso "/testuser"
    Then devo ver o nome do usuário
    And devo ver ao menos um tipo de evento

  Scenario: Selecionar horário disponível
    Given estou em "/testuser/15min"
    When seleciono uma data disponível
    Then devo ver os slots de horário
    When clico em um slot
    Then devo ver o formulário de agendamento

  Scenario: Usuário inexistente retorna 404
    When faço GET para "/usuario-inexistente-xyzabc123"
    Then o status HTTP deve ser 404
```

**O que este teste cobre:**
- Renderização da página pública sem autenticação
- Navegação no calendário e slots disponíveis
- Formulário de agendamento após seleção de horário
- Tratamento de usuários inexistentes (404)

---

## DevOps e CI/CD

### Análise do Pipeline Atual

O repositório possui um pipeline robusto em `.github/workflows/` com múltiplos workflows especializados:

| Workflow | Propósito |
|----------|-----------|
| `lint.yml` | ESLint em todos os pacotes via Turborepo |
| `check-types.yml` | TypeScript type-check |
| `e2e.yml` | Testes E2E com Playwright (chamado via `workflow_call`) |
| `pr.yml` | Orquestrador principal de CI em PRs |
| `integration-tests.yml` | Testes de integração com banco real |
| `api-v2-unit-tests.yml` | Testes unitários da API NestJS |
| `nextjs-bundle-analysis.yml` | Análise de tamanho de bundle |
| `codeql.yml` | Análise de segurança estática |

**Pontos fortes identificados:**
- Pipeline orquestrado via `workflow_call` — reutilização entre workflows
- Cache de yarn e build com actions customizadas em `.github/actions/`
- Análise de bundle size a cada PR (`nextjs-bundle-analysis.yml`)
- CodeQL para análise de segurança já integrado
- Playwright E2E com sharding (múltiplos runners em paralelo)

**Pontos de melhoria identificados:**
1. **Testes E2E só rodam em PRs para `main`:** Bugs de integração não são detectados em PRs de feature branches para outras branches
2. **Sem threshold de cobertura de código:** O pipeline não falha se a cobertura de testes cair
3. **`npm audit` ausente:** Dependências com vulnerabilidades conhecidas podem ser mergeadas sem alerta explícito

---

### Melhoria Implementada

**Arquivo:** `.github/workflows/cypress-e2e.yml`

**Propósito:** Executar os testes Cypress a cada PR, complementando os testes Playwright existentes com uma suite de aceitação separada.

**Impacto:**
- Detecta regressões em fluxos críticos (login, criação de evento, página pública) antes do merge
- Feedback rápido para contribuidores em PRs de qualquer branch
- Screenshots automáticos em caso de falha para diagnóstico

### Propostas de Melhorias Futuras

| Melhoria | Impacto | Complexidade |
|----------|---------|--------------|
| Turborepo Remote Cache (Vercel) | Reduz tempo de CI em ~50% para PRs que não tocam todos os pacotes | Baixa |
| Threshold de cobertura no Vitest | Bloqueia PRs que reduzem cobertura abaixo do mínimo | Baixa |
| `npm audit` em PRs | Alerta sobre dependências com CVEs conhecidos | Baixa |
| Cypress Cloud para paralelização | Divide suite Cypress entre múltiplos runners | Alta |
