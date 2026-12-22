/** Etiqueta de situação; a cor vem da situação (styles/portal.css). */
export default function Selo({ situacao, children }: { situacao: string; children: React.ReactNode }) {
  return <span className={`selo selo-${situacao}`}>{children}</span>;
}
