import TemplatePage from '../../../components/TemplatePage';
import { templateMetadata } from '../../../lib/template';

const meta = templateMetadata('fiber-check');
export const metadata = meta.metadata;
export const viewport = meta.viewport;

export default function Page() {
  return <TemplatePage name="fiber-check" />;
}
