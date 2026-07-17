import type { Calendar } from "@calcom/types/Calendar";
import type { CredentialPayload } from "@calcom/types/Credential";

/**
 * Factory for instantiating the correct Calendar adapter based on credential type.
 *
 * Applies the Strategy + Factory patterns:
 * - Each calendar integration implements the Calendar interface (Strategy)
 * - This factory centralizes the creation logic (Factory Method / OCP)
 *
 * Adding a new calendar provider = add one entry to the map below.
 * No existing code needs to change (Open/Closed Principle).
 */
export class CalendarAdapterFactory {
  private static registry = new Map<string, (credential: CredentialPayload) => Promise<Calendar>>();

  static register(type: string, factory: (credential: CredentialPayload) => Promise<Calendar>): void {
    this.registry.set(type, factory);
  }

  static async create(credential: CredentialPayload): Promise<Calendar> {
    const factory = this.registry.get(credential.type);

    if (!factory) {
      // Fallback to generic CalDAV service
      const { default: CalendarService } = await import("@calcom/lib/CalendarService");
      return new CalendarService(credential);
    }

    return factory(credential);
  }
}

// Registration of known adapters — each app-store integration self-registers
// by calling CalendarAdapterFactory.register() in its own module.
// This avoids a central if/else that would violate OCP.
