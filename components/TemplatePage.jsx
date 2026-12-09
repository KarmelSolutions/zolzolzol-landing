import { preconnect } from 'react-dom';
import { loadTemplate } from '../lib/template';
import RunScripts from './RunScripts';

export default function TemplatePage({ name }) {
  const t = loadTemplate(name);
  t.preconnects.forEach((href) => preconnect(href, { crossOrigin: 'anonymous' }));
  return (
    <>
      {t.stylesheets.map((href) => <link key={href} rel="stylesheet" href={href} precedence="default" />)}
      <style dangerouslySetInnerHTML={{ __html: t.css }} />
      {t.noscript && <noscript dangerouslySetInnerHTML={{ __html: t.noscript }} />}
      {/* display:contents keeps the page's own layout as if this wrapper were <body> */}
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: t.markup }} />
      <RunScripts scripts={t.scripts} />
    </>
  );
}
