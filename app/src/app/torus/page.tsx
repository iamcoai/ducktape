"use client"

import { useState } from "react"
import { AnimatedBlobs } from "@/components/ui/blobs"

export default function TorusPage() {
  const [dark, setDark] = useState(true)

  return (
    <div className="relative">
      <AnimatedBlobs title="Co-Creators" dark={dark} />
      <button
        onClick={() => setDark(!dark)}
        className="absolute top-[1.5rem] right-[1.5rem] z-20 px-[1rem] py-[0.5rem] rounded-[0.5rem] text-[0.8125rem] font-bold uppercase tracking-[0.06em] transition-all"
        style={{
          background: dark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.08)',
          color: dark ? 'white' : '#0F172A',
          border: dark ? '1px solid rgba(255,255,255,0.2)' : '1px solid rgba(0,0,0,0.1)',
        }}
      >
        {dark ? 'Bright Mode' : 'Dark Mode'}
      </button>
    </div>
  )
}
