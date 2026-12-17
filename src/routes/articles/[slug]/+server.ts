import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { LEGACY_ARTICLE_TO_DOCUMENT_SLUG } from '../../../content/documents';

export const GET: RequestHandler = ({ params }) => {
  const migratedDocumentSlug = LEGACY_ARTICLE_TO_DOCUMENT_SLUG.get(params.slug);
  if (migratedDocumentSlug) {
    redirect(301, `/documents/${migratedDocumentSlug}`);
  }
  redirect(301, `/guides/${params.slug}`);
};
