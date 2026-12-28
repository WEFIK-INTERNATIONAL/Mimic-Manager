/** The Wefik logo in one colour, from the outlines on wefik.in/legal/brand-assets. Used in the footer and struck into the ring. */
export const WEFIK = {
  width: 277.68,
  height: 100,
  mark: {
    path: 'M116.72,89.43l-1.61-0.92L75.3,65.68L37.2,86.14c-1.91,1.02-4.28,0.16-5.08-1.85L9.34,27.6L0.28,5.05C-1.11,1.59,3-1.46,5.91,0.86L60.8,44.65L82.4,61.87l32.83,26.37L116.72,89.43z M149.72,0.47c3.21-1.73,6.81,1.56,5.37,4.92l-13.3,31l-19.48,47.96c-0.99,2.44-4.08,3.19-6.08,1.48L91.49,64.67l-23.72-20.2L149.72,0.47z',
    x: 0,
    y: 19,
    scale: 0.69328
  },
  word: {
    path: 'M268 0 378-393H380L490 0H591L749-510H647L538-115H536L430-510H331L225-115H223L115-510H9L167 0Z M1256-266C1256-424 1169-526 1014-526C858-526 762-416 762-256C762-100 852 15 1014 15C1148 15 1223-59 1250-157H1150C1141-123 1106-65 1016-65C915-65 865-144 863-229H1255C1256-237 1256-252 1256-266ZM863-306C869-390 929-446 1011-446C1098-446 1154-386 1154-306Z M1502-640C1516-640 1524-639 1544-637V-716C1516-720 1501-722 1482-722C1399-722 1350-690 1350-572V-510H1280V-429H1350V0H1449V-429H1544V-510H1449V-574C1449-628 1461-640 1502-640Z M1686-601V-707H1575V-601ZM1679 0V-510H1581V0Z M2219 0 2002-323 2198-510H2085L1862-294V-715H1764V0H1862V-190L1936-261L2103 0Z',
    x: 133.154,
    y: 73.023,
    scale: 0.065129
  }
};

export function Wefik() {
  const { width, height, mark, word } = WEFIK;
  return (
    <svg className="wefik" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Wefik" fill="currentColor">
      {[mark, word].map(({ path, x, y, scale }) => (
        <path key={x} d={path} transform={`translate(${x} ${y}) scale(${scale})`} />
      ))}
    </svg>
  );
}
