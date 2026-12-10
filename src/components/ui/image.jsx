import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Simple <img> wrapper that forwards className and all other props.
 */
const Image = React.forwardRef(({ className, alt = "", ...props }, ref) => (
  <img
    ref={ref}
    alt={alt}
    className={cn(className)}
    {...props} />
))
Image.displayName = "Image"

export { Image }
