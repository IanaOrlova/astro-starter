import type { StructureResolver } from 'sanity/structure';
import { LEAD_SETTINGS_ID } from '../sanity/env';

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
      // Lead recipients: a private document (the dot in the id keeps it out of the public API)
      S.listItem()
        .title('Заявки')
        .id('leadSettings')
        .child(S.document().schemaType('leadSettings').documentId(LEAD_SETTINGS_ID).title('Заявки')),
    ]);
