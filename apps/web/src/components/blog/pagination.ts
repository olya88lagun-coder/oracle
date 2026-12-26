// Первый материал вынесен из сетки только на первой странице.
export const PAGE_SIZE = 9;
export const pageCount = (total: number) => Math.max(1, Math.ceil((total - 1) / PAGE_SIZE));
export const catalogPath = (page: number) => page === 1 ? "/blog" : `/blog/page/${page}`;
