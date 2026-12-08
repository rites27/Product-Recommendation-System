import {
  BookOpen,
  BriefcaseBusiness,
  Camera,
  Coffee,
  Cpu,
  Droplets,
  Dumbbell,
  Footprints,
  Gamepad2,
  Glasses,
  HardDrive,
  Headphones,
  House,
  Keyboard,
  Lamp,
  Laptop,
  Mouse,
  Package,
  PenTool,
  Puzzle,
  Shirt,
  ShoppingBag,
  Sparkles,
  Speaker,
  Utensils,
  Watch,
} from 'lucide-react'

export const CATEGORY_VISUALS = {
  'Beauty & Personal Care': {
    icon: Sparkles,
    bgClass: 'bg-rose-50',
    iconClass: 'text-rose-600',
  },
  Books: {
    icon: BookOpen,
    bgClass: 'bg-amber-50',
    iconClass: 'text-amber-600',
  },
  Electronics: {
    icon: Laptop,
    bgClass: 'bg-indigo-50',
    iconClass: 'text-indigo-600',
  },
  Fashion: {
    icon: Shirt,
    bgClass: 'bg-fuchsia-50',
    iconClass: 'text-fuchsia-600',
  },
  'Home & Kitchen': {
    icon: House,
    bgClass: 'bg-emerald-50',
    iconClass: 'text-emerald-600',
  },
  'Office & Stationery': {
    icon: BriefcaseBusiness,
    bgClass: 'bg-slate-100',
    iconClass: 'text-slate-700',
  },
  'Sports & Outdoors': {
    icon: Dumbbell,
    bgClass: 'bg-sky-50',
    iconClass: 'text-sky-600',
  },
  'Toys & Games': {
    icon: Gamepad2,
    bgClass: 'bg-violet-50',
    iconClass: 'text-violet-600',
  },
}

const KEYWORD_ICONS = [
  [/earbud|headphone/i, Headphones],
  [/speaker/i, Speaker],
  [/smartwatch|watch/i, Watch],
  [/keyboard/i, Keyboard],
  [/mouse/i, Mouse],
  [/webcam|camera/i, Camera],
  [/ssd|power bank|usb-c|hub/i, HardDrive],
  [/smart plug|robotics|presenter/i, Cpu],
  [/espresso|coffee|kettle|mug|french press/i, Coffee],
  [/knife|skillet|air fryer|cutting board|sealer/i, Utensils],
  [/sneaker|shoe/i, Footprints],
  [/sunglasses/i, Glasses],
  [/backpack|bag|pack/i, ShoppingBag],
  [/lantern|light|diffuser/i, Lamp],
  [/pen|notebook|planner|whiteboard/i, PenTool],
  [/puzzle|chess|board game|card game|tiles/i, Puzzle],
  [/serum|moisturizer|cleanser|sunscreen|cream|oil|mask/i, Droplets],
]

export function getCategoryVisual(category) {
  return (
    CATEGORY_VISUALS[category] || {
      icon: Package,
      bgClass: 'bg-slate-100',
      iconClass: 'text-slate-600',
    }
  )
}

export function getProductVisual(product) {
  const base = getCategoryVisual(product?.category)
  const name = product?.name || ''
  for (const [pattern, icon] of KEYWORD_ICONS) {
    if (pattern.test(name)) {
      return { ...base, icon }
    }
  }
  return base
}
