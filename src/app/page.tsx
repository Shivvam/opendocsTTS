import { EditorWorkspace } from '../components/EditorWorkspace';
import { JsonLd } from '../components/JsonLd';
import {
  buildFaqLd,
  buildPageMetadata,
  buildSoftwareApplicationLd,
  HOME_HIGHLIGHT_FAQS,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
} from '../lib/seo';

export const metadata = buildPageMetadata({
  title: `${SITE_NAME} — ${SITE_TAGLINE}`,
  description: SITE_DESCRIPTION,
  path: '/',
  type: 'website',
});

export default function HomePage() {
  return (
    <>
      <JsonLd data={[buildSoftwareApplicationLd(), buildFaqLd(HOME_HIGHLIGHT_FAQS)]} />
      <EditorWorkspace />
    </>
  );
}
