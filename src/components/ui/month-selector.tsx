'use client'

import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { format, addMonths, subMonths, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

export function MonthSelector({ currentMonth }: { currentMonth: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const date = parseISO(`${currentMonth}-01`)

  function navigate(newDate: Date) {
    const params = new URLSearchParams(searchParams.toString())
    params.set('month', format(newDate, 'yyyy-MM'))
    router.push(`${pathname}?${params.toString()}`)
  }

  const isCurrentMonth = currentMonth === format(new Date(), 'yyyy-MM')

  const label = format(date, 'MMMM yyyy', { locale: es })
  const labelCapitalized = label.charAt(0).toUpperCase() + label.slice(1)

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => navigate(subMonths(date, 1))}
        className="h-8 w-8 rounded-md border border-border flex items-center justify-center hover:bg-accent/10 transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <span className="text-sm font-semibold text-foreground min-w-[140px] text-center">
        {labelCapitalized}
      </span>

      <button
        onClick={() => navigate(addMonths(date, 1))}
        disabled={isCurrentMonth}
        className="h-8 w-8 rounded-md border border-border flex items-center justify-center hover:bg-accent/10 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}
