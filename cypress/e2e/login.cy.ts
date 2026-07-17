describe("Autenticação de Usuário", () => {
  beforeEach(() => {
    cy.visit("/auth/login");
  });

  it("deve fazer login com credenciais válidas e redirecionar para /event-types", () => {
    cy.get('input[name="email"]').type("test@cal.diy");
    cy.get('input[name="password"]').type("P@ssword123");
    cy.get('button[type="submit"]').click();

    cy.url().should("include", "/event-types");
    cy.get('[data-testid="user-dropdown-trigger"]').should("be.visible");
  });

  it("deve exibir mensagem de erro com senha incorreta", () => {
    cy.get('input[name="email"]').type("test@cal.diy");
    cy.get('input[name="password"]').type("senha-errada-123");
    cy.get('button[type="submit"]').click();

    cy.url().should("include", "/auth/login");
    cy.contains("Incorrect password").should("be.visible");
  });

  it("deve redirecionar para login ao acessar rota protegida sem autenticação", () => {
    cy.visit("/event-types");
    cy.url().should("include", "/auth/login");
  });

  it("deve exibir validação ao submeter formulário vazio", () => {
    cy.get('button[type="submit"]').click();
    cy.get('input[name="email"]:invalid').should("exist");
  });
});
