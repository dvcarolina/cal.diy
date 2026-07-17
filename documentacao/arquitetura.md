# Arquitetura do Cal.diy (Cal.com)

## Visão Geral

O Cal.diy é uma plataforma open source de agendamento (scheduling infrastructure) que permite a indivíduos e empresas gerenciar disponibilidade e reuniões de forma automatizada. O sistema é construído como um **monolito modular** organizado em um monorepo Turborepo, separando responsabilidades em pacotes independentes enquanto mantém uma única base de código.

## Tipo de Arquitetura

- **Arquitetura identificada:** Monolito Modular com separação em camadas (Layered Architecture)
- **Padrão de monorepo:** Turborepo com workspaces Yarn
- **Comunicação interna:** tRPC (type-safe Remote Procedure Call) + REST (API v2 via NestJS)
- **Justificativa:** A escolha pelo monolito modular permite que times diferentes trabalhem em partes isoladas (`apps/`, `packages/`) sem o overhead operacional de microsserviços, mantendo type-safety end-to-end via TypeScript + tRPC.

## Camadas Principais

### Camada de Apresentação — `apps/web`

- **Framework:** Next.js com App Router e Pages Router (migração em andamento)
- **Renderização:** Híbrido SSR (Server-Side Rendering) + CSR (Client-Side Rendering)
- **Estilização:** TailwindCSS + Radix UI (componentes acessíveis headless)
- **Estado global:** Jotai (atoms) + React Query (cache de servidor via tRPC)
- **Internacionalização:** next-i18next — suporte a múltiplos idiomas em `packages/i18n`

### Camada de API

- **API v1:** tRPC v10 — routers em `packages/trpc/server/routers/` com procedures tipadas
- **API v2:** NestJS em `apps/api/v2/` — REST com Swagger, para integrações externas
- **Validação:** Zod (schemas para input/output de todos os tRPC procedures)
- **Autenticação:** NextAuth.js (sessões, OAuth providers)

### Camada de Dados — Prisma ORM

- **ORM:** Prisma com PostgreSQL
- **Schema centralizado:** `packages/prisma/schema.prisma`
- **Migrações:** Prisma Migrate
- **Banco principal:** PostgreSQL (suporte a MySQL e SQLite para self-hosting)

### Pacotes Compartilhados (`packages/`)

| Pacote | Responsabilidade |
|--------|-----------------|
| `@calcom/ui` | Design system — componentes React reutilizáveis |
| `@calcom/lib` | Utilitários, helpers, lógica de negócio compartilhada |
| `@calcom/prisma` | Schema Prisma, cliente e tipos gerados |
| `@calcom/trpc` | Routers tRPC, middlewares, contexto |
| `@calcom/features` | Features encapsuladas (booking, teams, apps) |
| `@calcom/emails` | Templates de email com React Email |
| `@calcom/app-store` | Integrações externas (Google, Zoom, Stripe...) |
| `@calcom/dayjs` | Wrapper dayjs com plugins de timezone |
| `@calcom/testing` | Fixtures e helpers para testes (Vitest) |

## Diagrama de Componentes

```mermaid
graph TB
    subgraph "Frontend — apps/web (Next.js)"
        A[Pages / App Router]
        B[React Components]
        C[tRPC Client]
        D[React Query Cache]
    end

    subgraph "API Layer"
        E[tRPC Routers<br/>packages/trpc]
        E2[NestJS API v2<br/>apps/api/v2]
        F[Middlewares<br/>Auth / Rate-limit]
        G[Procedure Handlers]
    end

    subgraph "Business Logic — packages/features"
        H[Booking Logic]
        I[Availability Service]
        J[Teams Service]
        K[App Store / Integrations]
    end

    subgraph "Data Layer — packages/prisma"
        L[Prisma Client]
        M[(PostgreSQL)]
    end

    subgraph "External Services"
        N[Google Calendar API]
        O[Stripe API]
        P[Zoom / MS Teams]
        Q[Email SMTP / SendGrid]
    end

    A --> B
    B --> C
    C --> D
    C --> E
    E --> F
    F --> G
    G --> H
    G --> I
    G --> J
    H --> L
    I --> L
    J --> L
    L --> M
    K --> N
    K --> O
    K --> P
    H --> Q
    E2 --> L

    style A fill:#61dafb,color:#000
    style E fill:#ff6b6b,color:#fff
    style E2 fill:#e0234e,color:#fff
    style M fill:#336791,color:#fff
    style K fill:#f0a500,color:#000
```

## Diagrama de Fluxo de Agendamento

```mermaid
sequenceDiagram
    participant Visitante
    participant Next.js
    participant tRPC
    participant AvailabilityService
    participant Prisma
    participant CalendarAPI
    participant Email

    Visitante->>Next.js: GET /username/event-type
    Next.js->>tRPC: publicViewer.event (event.handler.ts)
    tRPC->>AvailabilityService: calcularDisponibilidade()
    AvailabilityService->>Prisma: buscar slots ocupados
    AvailabilityService->>CalendarAPI: buscar eventos externos
    AvailabilityService-->>tRPC: slots disponíveis
    tRPC-->>Next.js: resposta com slots
    Next.js-->>Visitante: página de agendamento

    Visitante->>Next.js: POST /api/book (formulário)
    Next.js->>tRPC: createBooking()
    tRPC->>Prisma: salvar agendamento
    tRPC->>CalendarAPI: criar evento (CalendarService.ts)
    tRPC->>Email: enviar confirmação (packages/emails)
    tRPC-->>Next.js: booking confirmado
    Next.js-->>Visitante: página de confirmação
```

## Padrões Arquiteturais Identificados

### 1. Repository Pattern (via Prisma)
O Prisma Client (`packages/prisma`) atua como repositório, abstraindo o acesso ao banco de dados. Nenhuma query SQL direta ocorre fora de arquivos que usam `prisma.*`.

### 2. Adapter Pattern (CalendarService + App Store)
`packages/lib/CalendarService.ts` implementa um adapter CalDAV genérico. Cada integração no `app-store` implementa a interface `Calendar` de `@calcom/types/Calendar`, permitindo que novos provedores sejam adicionados sem modificar o core.

### 3. Middleware Chain (tRPC)
Os procedures tRPC usam middlewares encadeados (`packages/trpc/server/middlewares/`) para autenticação, performance logging e rate limiting, separando cross-cutting concerns da lógica de negócio.

### 4. Builder Pattern (CalendarEvent)
`packages/lib/builders/CalendarEvent/` implementa um Builder + Director para construção de eventos de calendário complexos, separando a construção passo a passo da representação final.

### 5. Feature Flags
Routers em `packages/trpc/server/routers/features/` implementam flags de funcionalidades, permitindo ativar/desativar features por usuário ou organização.

## Análise Crítica

### Pontos Fortes
- **Type-safety end-to-end:** TypeScript + tRPC + Zod eliminam discrepâncias entre frontend e backend em todos os endpoints internos
- **Separação de responsabilidades clara:** Cada `packages/` tem escopo bem definido — `lib` para utilitários, `features` para lógica de domínio, `ui` para apresentação
- **Extensibilidade real:** O modelo de App Store com interface `Calendar` permite integrações sem tocar no core
- **Developer Experience:** Turborepo com cache de build local e remoto reduz tempo de CI/CD
- **Cobertura de testes:** `packages/testing` oferece fixtures e helpers robustos para testes de booking (`bookingScenario`)

### Pontos de Melhoria
- **Migração incompleta para App Router:** A base de código mistura Pages Router (`apps/web/pages/`) e App Router (`apps/web/app/`), gerando inconsistências nas convenções de roteamento
- **Tamanho de alguns módulos:** `packages/lib/CalendarService.ts` possui ~600 linhas misturando lógica CalDAV, parsing iCal e manipulação de timezones (oportunidade de extração)
- **Dois sistemas de API:** A coexistência de tRPC (API v1) e NestJS REST (API v2) aumenta a complexidade de manutenção e onboarding de novos contribuidores
- **Dependências cruzadas entre packages:** Alguns `packages/features` importam diretamente de `apps/web`, quebrando o isolamento esperado do monorepo
