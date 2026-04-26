import * as React from "react"
import { Slider as SliderPrimitive } from "@base-ui/react/slider"

import { cn } from "@/lib/utils"

const Slider = React.forwardRef<
  HTMLDivElement,
  SliderPrimitive.Root.Props
>(({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  ...props
}, ref) => {
  const _values = Array.isArray(value)
    ? value
    : Array.isArray(defaultValue)
      ? defaultValue
      : [min, max]

  return (
    <SliderPrimitive.Root
      ref={ref}
      className={cn("data-horizontal:w-full data-vertical:h-full", className)}
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full touch-none items-center select-none data-disabled:opacity-50 data-vertical:h-full data-vertical:min-h-40 data-vertical:w-auto data-vertical:flex-col">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative grow overflow-hidden rounded-full bg-white/20 select-none data-horizontal:h-1.5 data-horizontal:w-full data-vertical:h-full data-vertical:w-1.5 group-hover:data-horizontal:h-2 transition-all"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="bg-orange-600 select-none data-horizontal:h-full data-vertical:w-full"
          />
        </SliderPrimitive.Track>
        {Array.from({ length: _values.length }, (_, index) => (
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            key={index}
            className="group/thumb relative block size-8 shrink-0 transition-transform select-none focus-visible:outline-none active:scale-110 disabled:pointer-events-none data-[dragging]:scale-125 touch-none z-20"
          >
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="size-8 rounded-full bg-white shadow-lg flex items-center justify-center border border-orange-200">
                <svg 
                  viewBox="0 0 100 100" 
                  className={cn(
                    "size-7 text-orange-600 pointer-events-none",
                    "group-hover/thumb:text-orange-500 transition-colors animate-[spin_10s_linear_infinite]",
                    "group-active/thumb:animate-[spin_2s_linear_infinite]"
                  )}
                >
                  <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="2" />
                  <circle cx="50" cy="50" r="8" fill="currentColor" />
                  {Array.from({ length: 24 }).map((_, i) => (
                    <line
                      key={i}
                      x1="50"
                      y1="50"
                      x2={50 + 40 * Math.cos((i * 15 * Math.PI) / 180)}
                      y2={50 + 40 * Math.sin((i * 15 * Math.PI) / 180)}
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>
              </div>
            </div>
          </SliderPrimitive.Thumb>
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
})
Slider.displayName = "Slider"

export { Slider }
