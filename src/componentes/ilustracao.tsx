const SILOS = [470, 582, 694, 806];

/** A unidade em corte: caminhão no tombador, elevador e silos. */
export function IlustracaoUnidade({ className }: { className?: string }) {
  return (
    <svg
      viewBox="60 20 860 400"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {/* chão e moega */}
      <path d="M60 380H372M452 380H920" />
      <path d="M372 380l26 32h28l26-32" />
      <path d="M392 372v28" className="grao-caindo" strokeWidth="6" />

      {/* plataforma do tombador com o caminhão, articulada na traseira */}
      <g className="tombador-movel">
        <path d="M112 372H372" strokeWidth="7" />
        <path d="M186 290H368V350H186z" fill="var(--color-marinho)" />
        <path d="M222 290v60M258 290v60M295 290v60M332 290v60" strokeWidth="2" opacity=".55" />
        <path d="M176 350h-50v-34l14-30h36z" fill="var(--color-marinho)" />
        <path d="M134 314h26v-18h-18z" strokeWidth="2" />
        <path d="M126 350h242" />
        {[148, 212, 240, 312, 340].map((x) => (
          <circle key={x} cx={x} cy="358" r="11" fill="var(--color-marinho)" />
        ))}
      </g>
      <path d="M196 380l22-76" strokeWidth="6" />

      {/* elevador e transportador até os silos */}
      <path d="M424 400V66h22v314" fill="var(--color-marinho)" />
      <path d="M418 66l17-24 17 24z" fill="var(--color-marinho)" />
      <path d="M446 92H858v14H446z" fill="var(--color-marinho)" />

      {SILOS.map((x) => (
        <g key={x}>
          <path d={`M${x + 48} 106v28`} />
          <path d={`M${x} 178l48-44 48 44z`} fill="var(--color-marinho)" />
          <path d={`M${x} 178h96v202h-96z`} fill="var(--color-marinho)" />
          {[206, 234, 262, 290, 318, 346].map((y) => (
            <path key={y} d={`M${x} ${y}h96`} strokeWidth="1.5" opacity=".45" />
          ))}
        </g>
      ))}
    </svg>
  );
}
