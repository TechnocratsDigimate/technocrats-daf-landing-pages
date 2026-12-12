// The blog uses the TDX site chrome but stays outside the (site) route group: a chunk path that combines
// "(site)" with a "[slug]" segment is requested as %28site%29/…/%5Bslug%5D by browsers and is not served.
export { default } from "../(site)/layout";
