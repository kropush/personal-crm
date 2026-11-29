export const CONTACT_LIMITS = {
  name: 120,
  about: 200,
  howWeMet: 500,
  phone: 40,
  email: 254,
} as const;

export const NOTE_MAX_LENGTH = 5000;

// Also shown by the browser when a request does not reach the server at all
export const SAVE_FAILED_MESSAGE =
  "Не удалось сохранить. Проверьте, что база данных запущена, и попробуйте ещё раз.";
