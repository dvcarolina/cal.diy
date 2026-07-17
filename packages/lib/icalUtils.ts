/**
 * Utility functions for iCal string manipulation.
 * Extracted from CalendarService.ts to satisfy SRP — CalendarService should
 * focus on CalDAV communication, not on RFC 5545 string formatting.
 */

/** Folds lines per RFC 5545 (max 75 octets, UTF-8 aware) */
export const foldLine = (line: string): string => {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const result: string[] = [];
  let segment = "";
  let byteCount = 0;

  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    const limit = result.length === 0 ? 75 : 74;

    if (byteCount + charBytes > limit) {
      result.push(segment);
      segment = char;
      byteCount = charBytes;
    } else {
      segment += char;
      byteCount += charBytes;
    }
  }
  if (segment) result.push(segment);
  return result.join("\r\n ");
};

/** Finds the value separator colon, skipping colons inside quoted strings */
export const findValueColon = (str: string): number => {
  let inQuotes = false;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '"') inQuotes = !inQuotes;
    if (str[i] === ":" && !inQuotes) return i;
  }
  return -1;
};

/** Checks if SCHEDULE-AGENT parameter exists in the params portion */
export const hasScheduleAgent = (params: string): boolean =>
  /;SCHEDULE-AGENT=/i.test(params) || /^SCHEDULE-AGENT=/i.test(params);

/**
 * Injects SCHEDULE-AGENT=CLIENT into ORGANIZER and ATTENDEE properties.
 * Prevents CalDAV servers from sending duplicate invitation emails (RFC 6638).
 */
export const injectScheduleAgent = (iCalString: string): string => {
  let result = iCalString.replace(/METHOD:[^\r\n]+[\r\n]+/g, "");

  result = result.replace(
    /^(ORGANIZER|ATTENDEE)((?:[^\r\n]|\r?\n[ \t])*)(\r?\n(?![ \t]))/gim,
    (match, property, rest, lineEnding) => {
      const unfolded = rest.replace(/\r?\n[ \t]/g, "");

      const valueMatch = unfolded.match(/:(mailto:|http:|https:|urn:)/i);
      const colonIndex = valueMatch?.index ?? findValueColon(unfolded);

      if (colonIndex === -1) return match;

      const params = unfolded.slice(0, colonIndex);
      const value = unfolded.slice(colonIndex);

      if (hasScheduleAgent(params)) {
        return foldLine(property + unfolded) + lineEnding;
      }

      return foldLine(property + params + ";SCHEDULE-AGENT=CLIENT" + value) + lineEnding;
    }
  );

  return result;
};
