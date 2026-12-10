// Site settings content: menu, contacts, socials, SEO defaults, popup, 404 and lead form texts.
// Texts in the project's language (from the Figma design).
// sanity:start
// With Sanity: used only while the settings document is missing (scripts/sanity-seed.mjs uploads the same content).
// sanity:end
// static:start
// This is the site's content, edited by the developer.
// static:end
import type { SettingsData } from '../lib/types';

export const settings = {
  siteTitle: 'Project',
  metaDescription: 'Короткий опис сайту для пошукових систем і соцмереж — до 160 символів.',
  nav: [{ label: 'Про нас', href: '#intro' }],
  menuButton: { text: 'Залишити заявку', href: '#request' },
  address: '',
  phone: '',
  email: '',
  footerNav: [{ label: 'Про нас', href: '#intro' }],
  facebook: '',
  instagram: '',
  youtube: '',
  requestPopup: {
    title: 'Залиште заявку',
    text: 'Ми зв’яжемося з вами найближчим часом.',
  },
  notFound: {
    title: 'Ой, схоже такої сторінки не існує',
    text: 'Скоріш за все, сторінка видалена або переміщена на іншу адресу. Радимо перейти на головну сторінку сайту.',
    buttonText: 'На головну',
  },
  leadForm: {
    namePlaceholder: 'Ім’я',
    phonePlaceholder: 'Телефон',
    emailPlaceholder: 'Email',
    commentPlaceholder: 'Коментар',
    formatLabel: '',
    formatOptions: [],
    submitText: 'Надіслати заявку',
    waitingText: 'Надсилаємо…',
    errorName: 'Введіть ім’я',
    errorPhone: 'Введіть телефон',
    errorEmailEmpty: 'Введіть email',
    errorEmail: 'Вкажіть коректний email',
    successTitle: 'Дякуємо! Заявку отримано',
    successText: 'Ми зв’яжемося з вами найближчим часом.',
    failText: 'Не вдалося надіслати заявку. Перевірте з’єднання з інтернетом і спробуйте ще раз.',
  },
} satisfies SettingsData;
