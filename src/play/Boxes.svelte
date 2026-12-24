<script lang="ts">
  import type { Die } from '../lib/detector/types';

  const { dice }: { dice: Die[] } = $props();
  const percent = (part: number) => `${(part * 100).toFixed(1)}%`;
</script>

{#each dice as { box, face, confidence }, index (index)}
  <div
    class="box"
    style:left={percent(box.x)}
    style:top={percent(box.y)}
    style:width={percent(box.w)}
    style:height={percent(box.h)}
  >
    <span>{face} ({Math.round(confidence * 100)}%)</span>
  </div>
{/each}

<style>
  .box {
    position: absolute;
    outline: 2px solid #4cd964;
  }

  span {
    position: absolute;
    top: 100%;
    left: 0;
    padding: 0 0.2rem;
    background: rgb(0 0 0 / 70%);
    color: #4cd964;
    font-size: 0.9rem;
    white-space: nowrap;
  }
</style>
