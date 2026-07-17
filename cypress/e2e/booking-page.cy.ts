describe("Página Pública de Agendamento", () => {
  it("deve exibir perfil e tipos de evento do usuário", () => {
    cy.visit("/testuser");

    cy.get("h1, [data-testid='profile-title']").should("be.visible");
    cy.get("[data-testid='event-type-link'], a[href*='/testuser/']").should("have.length.gte", 1);
  });

  it("deve exibir calendário com slots disponíveis ao selecionar tipo de evento", () => {
    cy.visit("/testuser/15min");

    cy.get("[data-testid='date-picker'], .react-calendar").should("be.visible");

    cy.get("[data-testid='day']:not([data-disabled='true']), button.available-day")
      .first()
      .click();

    cy.get("[data-testid='time-picker'], [data-testid='time-option']").should("exist");
  });

  it("deve exibir formulário de agendamento ao selecionar horário", () => {
    cy.visit("/testuser/15min");

    cy.get("[data-testid='day']:not([data-disabled='true'])").first().click();
    cy.get("[data-testid='time-option']").first().click();

    cy.get("input[name='name'], [data-testid='attendee-name-input']").should("be.visible");
    cy.get("input[name='email'], [data-testid='attendee-email-input']").should("be.visible");
  });

  it("deve retornar 404 para usuário que não existe", () => {
    cy.request({
      url: "/usuario-inexistente-xyzabc123",
      failOnStatusCode: false,
    })
      .its("status")
      .should("eq", 404);
  });
});
