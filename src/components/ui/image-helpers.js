/**
 * Default width used when no container size is available yet.
 */
export const DEFAULT_TRANSFORM_WIDTH = 800

/**
 * Returns src unchanged. Accepts an optional options object for future
 * transform parameters (width, height, crop, focalPoint, quality).
 */
export function getImageSrc(src, _options) {
  return src || ""
}

/**
 * Returns alt text unchanged.
 */
export function getImageAlt(alt) {
  return alt || ""
}

/**
 * Builds a className string for the image preview state.
 * Used by useResponsiveImage to merge wrapper and image classes.
 */
export function getImagePreviewClassName(imageClassName, wrapperClassName, fallback) {
  return imageClassName || wrapperClassName || fallback || ""
}
