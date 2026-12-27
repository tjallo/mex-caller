<script lang="ts">
  import type { Snippet } from 'svelte';

  /** The picture of a camera with the throwing area: the part that the app reads. */
  interface Props {
    stream: MediaStream;
    /** Gets the playing video, and null when it stops. */
    onvideo?: (video: HTMLVideoElement | null) => void;
    /** Drawn over the throwing area. */
    overlay?: Snippet;
  }
  const { stream, onvideo, overlay }: Props = $props();

  let isWide = $state(true);

  const show = (source: MediaStream) => (video: HTMLVideoElement) => {
    video.srcObject = source;
    void video.play().catch(() => {}); // the browser may wait for a tap
    onvideo?.(video);
    return () => onvideo?.(null);
  };
</script>

<div class="view">
  <video
    {@attach show(stream)}
    class={{ wide: isWide }}
    onresize={({ currentTarget: { videoWidth, videoHeight } }) =>
      (isWide = videoWidth >= videoHeight)}
    autoplay
    playsinline
    muted
  ></video>
  <div class="area">{@render overlay?.()}</div>
</div>

<style>
  .view {
    position: relative;
    flex: 1;
    width: 100%;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    border-radius: 0.375rem;
    container-type: size;
  }

  video,
  .area {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 100cqmin;
    height: auto;
    translate: -50% -50%;
  }

  video.wide {
    width: auto;
    height: 100cqmin;
  }

  /* The largest square in the middle of the picture. */
  .area {
    height: 100cqmin;
    outline: 3px solid var(--yellow);
    outline-offset: -3px;
    box-shadow: 0 0 0 100vmax rgb(0 0 0 / 55%);
  }
</style>
