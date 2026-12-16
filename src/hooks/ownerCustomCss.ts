// Owner custom CSS is injected only on that gym's own pages. This is not a
// full stylesheet sanitiser. @import is removed because it can load another
// stylesheet. url() is replaced with none because it can fetch a remote
// image, font, or other resource. Other declarations are left as the owner
// wrote them.

const IMPORT_ARGUMENT = /url\s*\(\s*(?:[^()"']+|"[^"]*"|'[^']*')*\s*\)|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/i;
const IMPORT_RULE = new RegExp(`@import\\s*(?:${IMPORT_ARGUMENT.source})\\s*(?:[^;{]*;)?`, 'gi');
const URL_VALUE = /url\s*\(\s*(?:[^()"']+|"[^"]*"|'[^']*')*\s*\)/gi;

export function ownerCustomCss(css: string): string {
  return css.replace(IMPORT_RULE, '').replace(URL_VALUE, 'none');
}
