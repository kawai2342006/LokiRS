// Shared sacred timeline. A continuous spine stays aligned with the daily
// chapter buttons. Secondary forks are ornament, not additional market data.
export function branchDiagram(split = true, amplitude = 10) {
  const rise = 14 + amplitude * .55;
  const paths = [
    ['spine', 'M0 32H1200'],
    ['jade', `M110 32C166 32 169 ${32-rise} 225 ${32-rise}H347C411 ${32-rise} 418 32 495 32`],
    ['brass', 'M206 32C247 32 254 54 306 54H468Q504 54 535 60'],
    ['jade', 'M420 32C479 32 477 43 535 43H661C722 43 747 32 795 32'],
    ['brass', 'M539 32C605 32 590 6 673 6H845Q874 6 919 2'],
    ['jade', 'M638 32C702 32 698 19 754 19H915C960 19 970 32 1018 32'],
    ['brass', 'M800 32C865 32 855 54 916 54H1000C1055 54 1071 32 1136 32'],
    ['jade', 'M930 32C1006 32 984 11 1058 11H1200']
  ];
  if (split) paths.push(
    ['twig', `M267 54Q317 54 352 45H394M272 ${32-rise}Q308 ${32-rise} 339 4H408`],
    ['twig', 'M557 43C601 43 605 58 665 58H749M1052 46Q1099 57 1157 57']
  );
  return `<svg class="time-forks" viewBox="0 0 1200 64" preserveAspectRatio="none" data-enhanced="true" aria-hidden="true">
    <path class="time-guides" d="M0 3H1200M0 61H1200"/>
    ${paths.map(([style, d], i) => `<g class="fork-${style}">
      <path d="${d}"/>
      ${style !== 'twig' ? `<path class="time-charge" pathLength="100" style="--delay:-${i * 1.27}s" d="${d}"/>` : ''}
    </g>`).join('')}
  </svg>`;
}
