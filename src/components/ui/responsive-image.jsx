import * as React from "react"

import { cn } from "@/lib/utils"
import { useResponsiveImage } from "@/components/ui/use-responsive-image"

/**
 * Responsive image that observes its container and picks the best src.
 * Falls back to a plain <img> when no parsed src is provided.
 */
const ResponsiveImage = React.forwardRef(
  (
    {
      src,
      alt = "",
      className,
      fittingType = "fill",
      focalPoint,
      quality,
      onLoad,
      onSourceChange,
      ...props
    },
    ref
  ) => {
    const noop = React.useCallback(() => {}, [])
    const parsed = React.useMemo(() => ({ baseUrl: src || "" }), [src])

    const { wrapperRef, imgRef, handleLoad } = useResponsiveImage(
      {
        parsed,
        fittingType,
        focalPoint,
        quality,
        className,
        onLoad,
        onSourceChange: onSourceChange || noop,
      },
      ref
    )

    return (
      <div ref={wrapperRef} className={cn("inline-block relative", className)}>
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          onLoad={handleLoad}
          className="w-full h-full object-cover"
          {...props} />
      </div>
    )
  }
)
ResponsiveImage.displayName = "ResponsiveImage"

export { ResponsiveImage }
