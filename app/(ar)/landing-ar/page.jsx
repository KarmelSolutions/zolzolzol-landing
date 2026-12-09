import TemplatePage from '../../../components/TemplatePage';
import { templateMetadata } from '../../../lib/template';

const meta = templateMetadata('landing-ar');
export const metadata = meta.metadata;
export const viewport = meta.viewport;

export default function Page() {
  return <TemplatePage name="landing-ar" />;
}
