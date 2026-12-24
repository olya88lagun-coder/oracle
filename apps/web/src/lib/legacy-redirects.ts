// Сохраняем входящие ссылки со старых адресов страниц арканов.
// Канонические URL строятся по схеме /matrica-sudby/arkan-N-slug.
export const LEGACY_REDIRECTS = [
  {
    source: "/matrica-sudby/7-kolesnica",
    destination: "/matrica-sudby/arkan-7-kolesnica",
    statusCode: 301,
  },
] as const;
