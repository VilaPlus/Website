import type { CSSProperties } from 'react';
import styles from './Logo.module.css';

/**
 * Logótipo em vetor (mesma geometria do PNG original), com cada disco do halter separado
 * para poder animar: ao passar o rato, os discos são "carregados" na barra.
 */
const LEFT = ['M17 475h60v138H17z', 'M105 412h60v263h-60z', 'M194 327h59v433h-59z'];
const RIGHT = ['M1614 475h60v138h-60z', 'M1525 412h60v263h-60z', 'M1437 327h59v433h-59z'];
const NAVY_CORE = 'M282 262h59v357h815v59H341v148h-59z';
const GREY_CORE = 'M1348 262h59v564h-59V574H519V273h596v177h-59V333H579v180h769z';
const NAVY_WORD =
  'M285 924L336 1059L388 1059L438 924L394 924L361 1015L330 925ZM462 925L462 1059L504 1059L504 925ZM533 925L533 1059L638 1059L638 1028L575 1028L575 925ZM710 924L660 1059L703 1059L710 1044L761 1044L767 1059L811 1059L760 924ZM735 970L750 1013L720 1013Z';
const GREY_WORD =
  'M826 925L826 1059L868 1059L868 959L914 959L918 963L918 982L914 987L880 987L880 1018L945 1018L960 1004L960 940L946 925ZM989 925L989 1059L1093 1059L1093 1028L1030 1028L1030 925ZM1120 925L1120 1046L1132 1059L1241 1059L1253 1046L1253 925L1211 925L1211 1024L1207 1028L1166 1028L1162 1024L1162 925ZM1296 925L1281 940L1281 996L1297 1010L1359 1010L1363 1014L1363 1024L1359 1028L1282 1028L1282 1059L1391 1059L1405 1047L1405 991L1389 977L1327 977L1323 973L1323 963L1328 958L1404 958L1404 925Z';

const from = (side: -1 | 1) => ({ '--from': side }) as CSSProperties;

export function Logo({ variant = 'color', className }: { variant?: 'color' | 'white'; className?: string }) {
  return (
    <svg
      viewBox="17 262 1657 798"
      role="img"
      aria-label="Vila Plus"
      data-variant={variant}
      className={className ? `${styles.logo} ${className}` : styles.logo}
    >
      <g className={styles.navy} style={from(-1)}>
        {LEFT.map((d) => (
          <path key={d} d={d} className={styles.plate} />
        ))}
        <path d={NAVY_CORE} />
        <path d={NAVY_WORD} fillRule="evenodd" />
      </g>
      <g className={styles.grey} style={from(1)}>
        {RIGHT.map((d) => (
          <path key={d} d={d} className={styles.plate} />
        ))}
        <path d={GREY_CORE} />
        <path d={GREY_WORD} fillRule="evenodd" />
      </g>
    </svg>
  );
}
