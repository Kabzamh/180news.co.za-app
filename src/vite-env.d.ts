/** The built page shell, inlined into the story-meta function at build time. */
declare module '*.html' {
  const html: string
  export default html
}
