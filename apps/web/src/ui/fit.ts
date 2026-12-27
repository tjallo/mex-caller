/**
 * Makes the text as wide as its container allows: sets `--fit` to the font size, for a container
 * with `container-type`. The CSS may choose a smaller size, for example because of the height.
 */
export const fit = (text: string) => (element: HTMLElement) => {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return;
  const measure = () => {
    const { fontFamily, fontWeight } = getComputedStyle(element);
    context.font = `${fontWeight} 100px ${fontFamily}`;
    // At least two digits wide, so all scores have about the same size.
    const width = Math.max(100, context.measureText(text).width);
    element.style.setProperty('--fit', `${(9000 / width).toFixed(1)}cqw`);
  };
  measure();
  // The first time, the font may still be loading.
  void document.fonts.ready.then(measure);
};
