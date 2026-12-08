/**
 * English-only enforcement for the chat and voice assistants.
 *
 * The prompts tell the model to use English only; this is the hard check
 * behind that rule. It flags text in another script (Arabic, Urdu, Hindi,
 * Chinese, Cyrillic...) and common Latin-script languages (Spanish, French,
 * German, Portuguese, Italian, Roman Urdu/Hindi) using distinctive function
 * words, so product names like "calacatta" or "a la carte" never trip it.
 *
 * Keep in sync with backend/src/modules/kitchenRooms/lib/ai/english-only.ts.
 */

/** What the assistant says when the user (or the model) used another language. */
export const ENGLISH_ONLY_REPLY =
  "Sorry, I can only help in English. Could you please say that again in English?";

// Distinctive words of other languages that are not English words or common
// design terms. Avoid short ambiguous ones ("a", "de", "la", "to", "me", "so").
const FOREIGN_WORDS = new Set(
  [
    // Spanish
    "el", "los", "las", "que", "por", "para", "una", "está", "esta", "quiero", "puedes",
    "cocina", "muestra", "agrega", "añade", "gracias", "hola", "cómo", "como", "también", "pero", "muy",
    // French
    "les", "des", "je", "vous", "pour", "avec", "une", "dans", "cuisine", "merci",
    "bonjour", "voudrais", "montre", "ajoute",
    // German
    "der", "das", "und", "ist", "ich", "nicht", "mit", "bitte", "küche", "zeig", "danke", "eine",
    // Portuguese / Italian
    "você", "obrigado", "cozinha", "não", "uma", "voglio", "cucina", "grazie", "della", "sono",
    // Roman Urdu / Hindi
    "hai", "hain", "aap", "kya", "mein", "mujhe", "nahi", "nahin", "karo", "kar", "kardo",
    "karein", "dikhao", "dikha", "lagao", "lagado", "chahiye", "acha", "achha", "theek", "thik",
    "bhai", "yeh", "woh", "kaise", "kaisa", "wala", "wali", "aur", "bhi",
  ].map((w) => w.toLowerCase()),
);

// Common English function words and verbs (not design nouns, which other
// languages borrow), so a mixed sentence with one foreign-looking token passes.
const ENGLISH_WORDS = new Set([
  "the", "a", "an", "and", "is", "are", "to", "of", "in", "on", "for", "with", "it", "this", "that",
  "i", "you", "me", "my", "please", "can", "add", "show", "make", "put", "place", "remove", "delete",
  "move", "change", "what", "how", "why", "which", "where", "do", "does", "want", "like", "some",
  "generate", "create", "apply", "yes", "no", "hi", "hello", "thanks", "thank", "be", "was", "will",
  "would", "could", "should", "have", "has", "there", "here", "your", "we", "they", "not", "all",
]);

const LETTER = /\p{L}/gu;
const LATIN_LETTER = /\p{Script=Latin}/gu;

/**
 * True when `text` is clearly not English. Short or empty text, numbers and
 * catalog ids are treated as English (never block on a guess).
 */
export function isNonEnglish(text: string | null | undefined): boolean {
  const s = String(text ?? "").normalize("NFC");
  const letters = s.match(LETTER)?.length ?? 0;
  if (letters < 2) return false;

  // Another writing system (Urdu, Arabic, Hindi, Chinese, Russian...).
  const latin = s.match(LATIN_LETTER)?.length ?? 0;
  if ((letters - latin) / letters > 0.3) return true;

  const words = s.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  let foreign = 0;
  let english = 0;
  for (const w of words) {
    if (FOREIGN_WORDS.has(w)) foreign++;
    else if (ENGLISH_WORDS.has(w)) english++;
  }
  return foreign >= 2 && foreign >= english;
}
