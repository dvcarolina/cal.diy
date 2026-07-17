# Padrões de Projeto e Code Smells

## Code Smells Identificados

### 1. Long Method — `packages/lib/CalendarService.ts`

**Localização:** `packages/lib/CalendarService.ts` (~600 linhas no total; função `getAvailability` e `createCalendarObject` com mais de 80 linhas cada)

**Trecho de código original (simplificado):**
```typescript
// packages/lib/CalendarService.ts
// A classe CalendarService mistura: parsing iCal, manipulação de timezone,
// injeção de SCHEDULE-AGENT, folding de linhas RFC 5545 e comunicação CalDAV
// — tudo em um único arquivo de ~600 linhas.

async getAvailability(
  dateFrom: string,
  dateTo: string,
  selectedCalendars: IntegrationCalendar[]
): Promise<EventBusyDate[]> {
  // Autenticação CalDAV (20 linhas)
  const account = await createAccount({ ... });

  // Busca de objetos com lógica de expand opcional (30 linhas)
  const objects = await this.fetchObjectsWithOptionalExpand({ ... });

  // Parsing iCal de cada objeto (40 linhas com ICAL.js)
  const events = objects.map(obj => {
    const jcalData = ICAL.parse(obj.data);
    const vcalendar = new ICAL.Component(jcalData);
    // ... tratamento de recorrências, travel time, etc.
  });

  // Filtragem por intervalo de datas (15 linhas)
  return events.filter(e => e.start >= dateFrom && e.end <= dateTo);
}
```

**Problema identificado:**
O método `getAvailability` mistura responsabilidades de autenticação, comunicação de rede, parsing iCal, tratamento de recorrências e filtragem temporal em um único bloco. Com mais de 80 linhas, qualquer mudança em uma dessas responsabilidades exige compreender o método inteiro.

**Princípio SOLID violado:**
- **Single Responsibility Principle (SRP):** O método tem quatro motivos distintos para mudar.

**Solução proposta:**
```typescript
async getAvailability(dateFrom: string, dateTo: string, selectedCalendars: IntegrationCalendar[]) {
  const account = await this.authenticate();
  const rawObjects = await this.fetchCalendarObjects(account, selectedCalendars, dateFrom, dateTo);
  const events = this.parseICalObjects(rawObjects);
  return this.filterByDateRange(events, dateFrom, dateTo);
}

private async authenticate(): Promise<DAVAccount> { /* ... */ }
private async fetchCalendarObjects(...): Promise<DAVObject[]> { /* ... */ }
private parseICalObjects(objects: DAVObject[]): EventBusyDate[] { /* ... */ }
private filterByDateRange(events: EventBusyDate[], from: string, to: string): EventBusyDate[] { /* ... */ }
```

---

### 2. Long Method / God Function — `packages/lib/CalendarService.ts` (`injectScheduleAgent` + `buildVTimezone`)

**Localização:** `packages/lib/CalendarService.ts:145-330`

**Trecho de código original:**
```typescript
// Duas funções utilitárias de baixo nível vivem no mesmo arquivo
// que a classe principal CalendarService, sem relação direta com ela.

/** Injects SCHEDULE-AGENT=CLIENT into ORGANIZER and ATTENDEE properties. */
const injectScheduleAgent = (iCalString: string): string => {
  let result = iCalString.replace(/METHOD:[^\r\n]+[\r\n]+/g, "");
  result = result.replace(
    /^(ORGANIZER|ATTENDEE)((?:[^\r\n]|\r?\n[ \t])*)(\r?\n(?![ \t]))/gim,
    (match, property, rest, lineEnding) => { /* 20 linhas de regex */ }
  );
  return result;
};

/** Builds a VTIMEZONE component for the given IANA timezone. */
const buildVTimezone = (timezone: string, eventStart: string): string => {
  // ~80 linhas de cálculo de DST transitions, formatação RFC 5545
};
```

**Problema identificado:**
Funções utilitárias de manipulação iCal (`injectScheduleAgent`, `buildVTimezone`, `foldLine`, `findValueColon`) estão soltas como constantes no topo do arquivo `CalendarService.ts`. Elas não pertencem à classe `CalendarService`, violando o encapsulamento e dificultando reúso em outros contextos.

**Princípio SOLID violado:**
- **SRP:** `CalendarService.ts` tem duas responsabilidades: ser um serviço CalDAV e ser um utilitário de formatação iCal.

**Solução proposta:**
```typescript
// packages/lib/icalUtils.ts — módulo dedicado para utilitários iCal
export const foldLine = (line: string): string => { /* ... */ };
export const injectScheduleAgent = (iCalString: string): string => { /* ... */ };
export const buildVTimezone = (timezone: string, eventStart: string): string => { /* ... */ };

// CalendarService.ts passa a importar:
import { injectScheduleAgent, buildVTimezone } from "./icalUtils";
```

---

### 3. Duplicated Code — Lógica de disponibilidade

**Localização:**
- `packages/lib/availability.ts` — `getAvailabilityFromSchedule()`
- `apps/web/test/lib/getAvailabilityFromSchedule.test.ts` — testes que duplicam lógica de transformação
- `packages/lib/builders/CalendarEvent/builder.ts` — recalcula disponibilidade localmente

**Trecho de código:**
```typescript
// packages/lib/availability.ts
export function getAvailabilityFromSchedule(schedule: Schedule): Availability[] {
  return schedule.reduce((availability: Availability[], times: TimeRange[], day: number) => {
    const addNewTime = (time: TimeRange) => ({
      days: [day],
      startTime: time.start,
      endTime: time.end,
    }) as Availability;

    const filteredTimes = times.filter((time) => {
      let idx: number;
      if ((idx = availability.findIndex(
        (schedule) =>
          schedule.startTime.toString() === time.start.toString() &&
          schedule.endTime.toString() === time.end.toString()
      )) !== -1) {
        availability[idx].days.push(day);
        return false;
      }
      return true;
    });
    filteredTimes.forEach((time) => availability.push(addNewTime(time)));
    return availability;
  }, [] as Availability[]);
}
```

**Problema identificado:**
A lógica de comparação de `startTime.toString() === time.start.toString()` para encontrar disponibilidades equivalentes aparece em múltiplos pontos do codebase, com pequenas variações. Qualquer mudança na forma como os horários são armazenados exige atualização em vários lugares.

**Princípio violado:** DRY (Don't Repeat Yourself) — mesma lógica de comparação espalhada.

**Solução proposta:**
```typescript
// Extrair função de comparação como helper testável e reutilizável
function isSameTimeRange(a: Availability, b: TimeRange): boolean {
  return a.startTime.toString() === b.start.toString()
      && a.endTime.toString() === b.end.toString();
}
```

---

### 4. Feature Envy — Handlers tRPC com lógica de apresentação

**Localização:** `packages/trpc/server/routers/publicViewer/event.handler.ts`

**Problema identificado:**
Handlers tRPC do `publicViewer` calculam e formatam dados de exibição (labels, URLs públicas, configurações de UI) que deveriam ser responsabilidade do componente React que os consome. O handler deveria retornar dados brutos e deixar a formatação para a camada de apresentação.

**Princípio violado:** Separation of Concerns — mistura de camada de API com camada de apresentação.

**Solução proposta:** Handlers retornam dados brutos; constantes de formatação de UI ficam nos componentes React ou em `packages/lib/` como mapas de constantes.

---

## Padrões de Projeto

### 1. Strategy Pattern — Calendar Adapters

**Onde foi identificado e aplicado:**
`packages/lib/CalendarService.ts` + `packages/app-store/` (GoogleCalendar, Office365Calendar, AppleCalendar)

**Contexto:**
O Cal.diy suporta múltiplos provedores de calendário (Google, Microsoft Outlook, Apple iCloud, CalDAV genérico). Cada provedor tem uma API diferente, mas o sistema precisa de uma interface uniforme para criar, atualizar e deletar eventos.

**Interface existente (`@calcom/types/Calendar`):**
```typescript
// packages/types/Calendar.d.ts — já existe como Strategy interface
export interface Calendar {
  createEvent(event: CalendarEvent, credentialId: number): Promise<NewCalendarEventType>;
  updateEvent(uid: string, event: CalendarEvent, externalCalendarId?: string): Promise<NewCalendarEventType | NewCalendarEventType[]>;
  deleteEvent(uid: string, event: CalendarEvent, externalCalendarId?: string): Promise<unknown>;
  getAvailability(dateFrom: string, dateTo: string, selectedCalendars: IntegrationCalendar[]): Promise<EventBusyDate[]>;
}
```

**Implementação no projeto:**
```typescript
// packages/lib/CalendarService.ts — Concrete Strategy genérica (CalDAV)
export default class CalendarService implements Calendar {
  async createEvent(event: CalendarEvent) { /* implementação CalDAV */ }
  async getAvailability(dateFrom, dateTo, calendars) { /* implementação CalDAV */ }
}

// packages/app-store/googlecalendar/lib/CalendarService.ts — Concrete Strategy Google
export default class GoogleCalendarService implements Calendar {
  async createEvent(event: CalendarEvent) { /* implementação Google API */ }
}
```

**Aplicação/melhoria proposta:**
Formalizar o uso do Strategy através de uma `CalendarServiceFactory` que instancia o adapter correto com base no tipo de credencial do usuário, eliminando `if/else` espalhados:
```typescript
class CalendarServiceFactory {
  static create(credential: CredentialPayload): Calendar {
    const factories: Record<string, () => Calendar> = {
      "google_calendar":    () => new GoogleCalendarService(credential),
      "office365_calendar": () => new Office365CalendarService(credential),
      "apple_calendar":     () => new AppleCalendarService(credential),
    };
    return factories[credential.type]?.() ?? new CalendarService(credential);
  }
}
```

**Justificativa:**
- **Open/Closed Principle:** Novos provedores = nova classe, sem modificar existentes
- **Dependency Inversion:** Código de alto nível depende da abstração `Calendar`, não das implementações

---

### 2. Builder Pattern — CalendarEvent

**Onde foi identificado:**
`packages/lib/builders/CalendarEvent/` — já implementado no projeto

**Estrutura existente:**
```typescript
// packages/lib/builders/CalendarEvent/builder.ts
export class CalendarEventBuilder {
  // Construção passo a passo de um CalendarEvent complexo
  setTitle(title: string): this { this.event.title = title; return this; }
  setStartTime(start: string): this { this.event.startTime = start; return this; }
  setAttendees(attendees: Person[]): this { this.event.attendees = attendees; return this; }
  build(): CalendarEvent { return this.event; }
}

// packages/lib/builders/CalendarEvent/director.ts
export class CalendarEventDirector {
  // Orquestra a construção para diferentes cenários (new booking, reschedule, etc.)
  buildNewBookingEvent(booking: Booking): CalendarEvent {
    return this.builder
      .setTitle(booking.title)
      .setStartTime(booking.startTime)
      .setAttendees(booking.attendees)
      .build();
  }
}
```

**Justificativa do padrão:**
- Objetos `CalendarEvent` possuem muitos campos opcionais (localização, organizer, guests, recorrência, etc.)
- O Builder evita construtores com dezenas de parâmetros
- O Director encapsula a lógica de construção para cenários específicos (novo agendamento, reagendamento, cancelamento)
- **Identificado como bom uso:** Este padrão já existe no projeto e é um exemplo positivo de design pattern aplicado corretamente
