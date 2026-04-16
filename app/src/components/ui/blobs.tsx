"use client"

import type React from "react"

/**
 * Exact replica of the original AnimatedBlobs — 4 blobs, same speeds,
 * same border-radius, same mask, same blur, same spin.
 * Only the colors are swapped to COCREATORS AI character palettes.
 */
export function AnimatedBlobs({ title = "Co-Creators", dark = true }: { title?: string; dark?: boolean }) {
  const blobStyle = {
    "--border-radius": "115% 140% 145% 110% / 125% 140% 110% 125%",
    "--border-width": "5vmin",
    aspectRatio: "1",
    display: "block",
    gridArea: "stack",
    backgroundSize: "calc(100% + var(--border-width) * 2)",
    backgroundRepeat: "no-repeat",
    backgroundPosition: "center",
    border: "var(--border-width) solid transparent",
    borderRadius: "var(--border-radius)",
    maskImage: "linear-gradient(transparent, transparent), linear-gradient(black, white)",
    maskClip: "padding-box, border-box",
    maskComposite: "intersect",
    mixBlendMode: (dark ? "screen" : "multiply") as React.CSSProperties["mixBlendMode"],
    height: "80vmin",
    filter: "blur(1vmin)",
  } as React.CSSProperties

  // 4 blobs — blauw+paars achter, lichtere tinten (groen+roze) voor
  const blobs = [
    {
      // Back: Alex blauw → lichte hemelsblauw tint
      backgroundColor: "#3BA7E0",
      backgroundImage: "linear-gradient(#3BA7E0, #A8DCEF, #3BA7E0)",
      transform: "rotate(30deg) scale(1.03)",
    },
    {
      // Back: Sanne paars → lichte lavendel tint
      backgroundColor: "#6D28D9",
      backgroundImage: "linear-gradient(#6D28D9, #C4B5FD, #6D28D9)",
      transform: "rotate(60deg) scale(0.95)",
    },
    {
      // Front: Linn groen → lichte mint tint
      backgroundColor: "#7ED957",
      backgroundImage: "linear-gradient(#7ED957, #BBF7D0, #7ED957)",
      transform: "rotate(90deg) scale(0.97)",
    },
    {
      // Front: Lisa roze → lichte zachtroze tint
      backgroundColor: "#EC4899",
      backgroundImage: "linear-gradient(#EC4899, #FBCFE8, #EC4899)",
      transform: "rotate(120deg) scale(1.02)",
    },
  ]

  return (
    <div className="min-h-screen w-full flex items-center justify-center overflow-hidden" style={{ background: dark ? '#000' : '#fff' }}>
      <span
        className="absolute pointer-events-none z-10 text-center leading-none font-semibold tracking-tighter whitespace-pre-wrap"
        style={{ fontSize: "6rem", color: dark ? "white" : "#0F172A" }}
      >
        {title}
      </span>
      <div className="grid" style={{ gridTemplateAreas: "'stack'" }}>
        <div
          className="grid relative"
          style={{
            gridTemplateAreas: "'stack'",
            gridArea: "stack",
            animation: "spin 5s linear infinite",
          }}
        >
          {blobs.map((blob, index) => (
            <span
              key={index}
              style={{
                ...blobStyle,
                ...blob,
              }}
            />
          ))}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}} />
    </div>
  )
}
