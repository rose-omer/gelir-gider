import {
  ArrowLeftRight, Award, Building2, Droplet, Ellipsis, Flame, Fuel, Gamepad2, Gift, HandCoins,
  House, Landmark, type LucideIcon, Pill, Plus, Repeat, Shirt, ShoppingCart, Ticket, TramFront,
  Utensils, Wallet, Wifi, Zap,
} from 'lucide-react'

const IKON: Record<string, LucideIcon> = {
  market: ShoppingCart,
  yemek: Utensils,
  yakit: Fuel,
  ulasim: TramFront,
  kira: House,
  aidat: Building2,
  elektrik: Zap,
  dogalgaz: Flame,
  su: Droplet,
  internet: Wifi,
  saglik: Pill,
  abonelik: Repeat,
  giyim: Shirt,
  eglence: Gamepad2,
  hediye: Gift,
  banka: Landmark,
  emanet: HandCoins,
  diger: Ellipsis,
  maas: Wallet,
  yemekkarti: Ticket,
  prim: Award,
  ekgelir: Plus,
  transfer: ArrowLeftRight,
}

export function Ikon({ ad, boyut = 20 }: { ad: string; boyut?: number }) {
  const C = IKON[ad] ?? Ellipsis
  return <C size={boyut} strokeWidth={1.75} aria-hidden="true" />
}
