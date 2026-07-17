describe("Gerenciamento de Tipos de Evento", () => {
  beforeEach(() => {
    cy.login("test@cal.diy", "P@ssword123");
    cy.visit("/event-types");
  });

  it("deve exibir a lista de tipos de evento existentes", () => {
    cy.get('[data-testid="event-types"]').should("exist");
  });

  it("deve criar um novo tipo de evento com sucesso", () => {
    cy.get('[data-testid="new-event-type"]').click();

    cy.get('[data-testid="event-type-title-input"]').type("Reunião de Alinhamento");
    cy.get('[data-testid="event-type-length-input"]').clear().type("30");
    cy.get('[data-testid="continue-button"]').click();

    cy.url().should("match", /\/event-types\/\d+/);
  });

  it("deve impedir criação de evento sem título", () => {
    cy.get('[data-testid="new-event-type"]').click();
    cy.get('[data-testid="continue-button"]').click();

    cy.url().should("not.match", /\/event-types\/\d+/);
  });

  it("deve exibir link de agendamento público para cada evento", () => {
    cy.get('[data-testid="event-type-list-item"]').first().within(() => {
      cy.get('[data-testid="copy-link-button"]').should("exist");
    });
  });
});
