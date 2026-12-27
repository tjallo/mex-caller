<script lang="ts">
  const BED = ['#171816', '#d8cfb4'];
  const RING = ['#c51f27', '#0f8a45'];
  const RINGS = [
    { inner: 8, outer: 58, colors: BED },
    { inner: 58, outer: 64, colors: RING },
    { inner: 64, outer: 94, colors: BED },
    { inner: 94, outer: 100, colors: RING },
  ];

  const at = (radius: number, angle: number) =>
    `${(radius * Math.sin(angle)).toFixed(2)} ${(-radius * Math.cos(angle)).toFixed(2)}`;
  const segments = RINGS.flatMap(({ inner, outer, colors }) =>
    Array.from({ length: 20 }, (_, index) => {
      const from = ((index - 0.5) * Math.PI) / 10;
      const to = from + Math.PI / 10;
      return {
        color: colors[index % 2],
        path:
          `M${at(inner, from)}L${at(outer, from)}A${outer} ${outer} 0 0 1 ${at(outer, to)}` +
          `L${at(inner, to)}A${inner} ${inner} 0 0 0 ${at(inner, from)}`,
      };
    }),
  );
</script>

<svg viewBox="-110 -110 220 220" aria-hidden="true">
  <circle r="110" fill="#050505" />
  <g stroke="#8d8f88" stroke-width=".5">
    {#each segments as { color, path } (path)}<path fill={color} d={path} />{/each}
    <circle r="8" fill="#0f8a45" />
    <circle r="3.6" fill="#c51f27" />
  </g>
</svg>

<style>
  svg {
    display: block;
    width: 100%;
  }
</style>
