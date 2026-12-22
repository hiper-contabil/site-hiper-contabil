// Ícone nas ilhas React: <Ico d={whatsapp} />, com o desenho vindo de lib/icones.
export default function Ico({ d }: { d: string }) {
  return <svg className="ico" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;
}
