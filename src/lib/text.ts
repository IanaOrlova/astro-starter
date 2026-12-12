/** Joins the filled parts of a text (e.g. title lines from Sanity) with spaces; '' if all are empty */
export const joinText = (...parts: (string | undefined | null)[]) =>
  parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
