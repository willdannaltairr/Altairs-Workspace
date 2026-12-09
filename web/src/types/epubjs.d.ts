declare module "epub.js/build/epub.js" {
  const ePub: (url: string) => {
    renderTo: (el: HTMLElement, opts: Record<string, unknown>) => { display: () => Promise<void>; on: (name: string, cb: (loc: unknown) => void) => void; destroy?: () => void };
  };
  export default ePub;
}
