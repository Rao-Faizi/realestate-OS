"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface PremiumSelectOption {
  value: string;
  label: string;
}

interface PremiumSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: PremiumSelectOption[];
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  placeholder?: string;
}

import { INPUT_FIELD } from "@/lib/tokens/ui-tokens";

const DEFAULT_TRIGGER = `${INPUT_FIELD} flex w-full min-h-[2.75rem] items-center justify-between gap-2 px-3 py-2.5 text-left text-sm hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:border-slate-600`;

export function PremiumSelect({
  value,
  onChange,
  options,
  ariaLabel,
  disabled = false,
  className = "",
  triggerClassName,
  placeholder = "Select…",
}: PremiumSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function handleSelect(nextValue: string) {
    onChange(nextValue);
    setIsOpen(false);
  }

  return (
    <div ref={containerRef} className={`relative ${className}`.trim()}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((open) => !open)}
        className={triggerClassName ?? DEFAULT_TRIGGER}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
          aria-hidden
        />
      </button>

      {isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-purple-500/30 dark:bg-slate-950/95 dark:shadow-[0_10px_30px_rgba(0,0,0,0.7)] dark:backdrop-blur-xl"
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <li key={option.value} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(option.value)}
                  className={`m-1 flex w-[calc(100%-0.5rem)] cursor-pointer items-center justify-between gap-2 rounded-lg px-4 py-2.5 text-left text-sm text-slate-700 transition-all duration-150 hover:bg-purple-500/10 hover:font-medium hover:text-purple-700 dark:text-slate-300 dark:hover:bg-purple-500/15 dark:hover:text-purple-300 ${
                    isSelected ? "bg-purple-500/10 font-medium text-purple-700 dark:text-purple-400" : ""
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-purple-400" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
