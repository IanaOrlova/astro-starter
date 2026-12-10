import type { StructureResolver } from 'sanity/structure';

/** Studio menu for the client: only the home page and settings */
export const structure: StructureResolver = (S) =>
  S.list()
    .title('Контент')
    .items([
      S.listItem()
        .title('Головна сторінка')
        .id('homePage')
        .child(S.document().schemaType('homePage').documentId('homePage').title('Головна сторінка')),
      S.divider(),
      S.listItem()
        .title('Налаштування сайту')
        .id('settings')
        .child(S.document().schemaType('settings').documentId('settings').title('Налаштування сайту')),
    ]);
