// Pictogramas próprios MedSync, desenhados em grade 24 × 24.
// Todos herdam currentColor e usam a mesma espessura da sidebar.
function Glyph({children, className, size=24, color='currentColor', strokeWidth=1.9, ...props}) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" {...props}>{children}</svg>
}
export function ConvenioCardIcon(props) {
  return <Glyph {...props}><rect x="2" y="4.5" width="20" height="15" rx="2.5"/><circle cx="7.5" cy="9.5" r="1.8"/><path d="M4.8 16c0-2 1.2-3.1 2.7-3.1s2.7 1.1 2.7 3.1M16.5 8v6m-3-3h6M13 16h6"/></Glyph>
}
export function GuiaAutorizadaIcon(props) {
  return <Glyph {...props}><path d="M12 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l5 5v3M13 3v5h5M7 9h3m-3 4h4m-4 4h3"/><circle cx="17.5" cy="17" r="5"/><path d="m15.1 17 1.6 1.7 3-3.3"/></Glyph>
}
export function GuiaFaturamentoIcon(props) {
  return <Glyph {...props}><path d="M12 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l5 5v3M13 3v5h5M8 8v6m-3-3h6"/><circle cx="17.5" cy="17" r="5"/><path d="M17.5 13.8v6.4m2-4.8h-2.8a1.1 1.1 0 0 0 0 2.2h1.6a1.1 1.1 0 0 1 0 2.2h-2.8"/></Glyph>
}
export function LoteGuiasIcon(props) {
  return <Glyph {...props}><path d="M7 4V3a1 1 0 0 1 1-1h8l5 5v10a1 1 0 0 1-1 1h-1M16 2v5h5"/><rect x="3" y="6" width="14" height="16" rx="2"/><path d="M10 9v5m-2.5-2.5h5M6.5 17h7m-7 2.5h5"/></Glyph>
}
export function RetornoTissIcon(props) {
  return <Glyph {...props}><path d="M13 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l5 5v3M13 3v5h5M7 10h5m-5 4h2M7 18h3M21 14h-6a3 3 0 0 0-3 3v2m3-2-3 3-3-3"/></Glyph>
}
export function ContratoConvenioIcon(props) {
  return <Glyph {...props}><path d="M11 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l5 5v4M13 3v5h5M7 10h5M7 14h3M7 18h3"/><path d="m13 17 3-3 3 1 3-1v5l-3 2-3-2-2 1-2-2z"/><path d="m16 14 2 3 1-1"/></Glyph>
}
export function TabelaTissIcon(props) {
  return <Glyph {...props}><rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M2.5 9h19M2.5 14.5h19M9 9v11M15 9v11M6 6.5h.1m4 0h7"/></Glyph>
}
export function AutomacaoTissIcon(props) {
  return <Glyph {...props}><rect x="8" y="2.5" width="8" height="6" rx="1.5"/><rect x="2.5" y="15.5" width="7" height="6" rx="1.5"/><rect x="14.5" y="15.5" width="7" height="6" rx="1.5"/><path d="M12 8.5v4M6 15.5v-3h12v3M11 5.5h2M5 18.5h2m10 0h2"/></Glyph>
}
export function GlosaGuiaIcon(props) {
  return <Glyph {...props}><path d="M12 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l5 5v3M13 3v5h5M7 10h4m-4 4h3m-3 4h3"/><circle cx="17.5" cy="17" r="5"/><path d="M17.5 14.3v3.1m0 2.1h.01"/></Glyph>
}
