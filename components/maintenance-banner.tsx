"use client";

import { useState, useRef } from "react";
import { X } from "lucide-react";

export function MaintenanceBanner() {
  const [isOpen, setIsOpen] = useState(true);
  // Ubah nilai awal x dan y menjadi 0 agar pas di pojokan
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const dragRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault(); 
    
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  if (!isOpen) return null;

  return (
    <div
      ref={dragRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      className={`fixed z-50 transition-transform duration-75 select-none ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      style={{
        transform: `translate(${position.x}px, ${position.y}px)`,
        // Ganti top dan left dengan bottom dan right
        bottom: "24px",
        right: "24px",
      }}
    >
      {/* Banner Container */}
      <div className="relative w-96 bg-zinc-900/95 backdrop-blur-md rounded-2xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.8)] border border-zinc-800 overflow-hidden group text-zinc-100">
        
        {/* Top Red Accent Bar */}
        <div className="absolute top-0 left-0 w-full h-1.5 bg-red-600 shadow-[0_0_15px_rgba(220,38,38,0.6)]" />

        {/* Decorative Tech Dots */}
        <div className="absolute top-5 left-5 flex gap-1.5">
          <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
          <div className="w-2 h-2 rounded-full bg-zinc-700" />
        </div>

        {/* Close Button */}
        <button
          onClick={() => setIsOpen(false)}
          className="absolute top-3 right-3 p-2 text-zinc-500 hover:text-red-500 hover:bg-red-500/10 rounded-full transition-all duration-200"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Main Content */}
        <div className="p-6 pt-10 pb-5">
          <div className="text-center">
            {/* Title with Japanese Accent */}
            <div className="flex items-center justify-center gap-2 mb-2">
              <span className="text-red-500 text-sm font-black tracking-widest uppercase">
                警告
              </span>
              <h2 className="text-xl font-black tracking-wider uppercase">
                Maintenance
              </h2>
            </div>
            
            <div className="h-px w-16 bg-zinc-800 mx-auto my-4" />

            {/* Subtitle */}
            <p className="text-[15px] font-medium text-zinc-300 tracking-wide mb-1">
              これはプロトタイプです
            </p>
            <p className="text-xs text-zinc-500 font-mono">
              SYS.PROTOTYPE_MODE = TRUE
            </p>
          </div>
        </div>

        {/* Footer / Drag Hint */}
        <div className="bg-zinc-950 px-5 py-3 border-t border-zinc-800/50 flex justify-between items-center text-[10px] text-zinc-500 font-mono uppercase tracking-widest">
          <span className="flex items-center gap-2">
            <span className="w-1 h-1 bg-zinc-600 rounded-full" />
            Drag to move
          </span>
          <span className="opacity-50">UI_STS: ACTIVE</span>
        </div>
      </div>
    </div>
  );
}