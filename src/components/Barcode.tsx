import { useEffect, useRef } from 'react'
import JsBarcode from 'jsbarcode'

export function isValidEan13(value: string) {
  if (!/^\d{13}$/.test(value)) return false
  const sum = value.slice(0, 12).split('').reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0)
  return (10 - sum % 10) % 10 === Number(value[12])
}

export function Barcode({ value, height = 46, showValue = true }: { value: string; height?: number; showValue?: boolean }) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (!ref.current || !value) return
    try {
      JsBarcode(ref.current, value, {
        format: isValidEan13(value) ? 'EAN13' : 'CODE128',
        height,
        width: 1.6,
        margin: 0,
        displayValue: showValue,
        fontSize: 10,
        background: '#ffffff',
        lineColor: '#111827',
      })
    } catch {
      ref.current.innerHTML = ''
    }
  }, [value, height, showValue])
  return <svg ref={ref} className="barcode-svg" aria-label={`Barcode ${value}`} />
}
